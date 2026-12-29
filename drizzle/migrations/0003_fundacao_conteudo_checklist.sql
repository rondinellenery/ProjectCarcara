CREATE TABLE public.content_drafts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL CHECK (kind IN ('regra','tutorial')), step integer CHECK (step BETWEEN 0 AND 4), title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120), body text NOT NULL DEFAULT '' CHECK (char_length(body)<=12000), sort_order integer NOT NULL DEFAULT 0, image_path text, image_alt text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now(), CHECK ((kind='tutorial' AND step IS NOT NULL) OR (kind='regra' AND step IS NULL)), UNIQUE(kind,step));
CREATE TABLE public.portal_content (id uuid PRIMARY KEY REFERENCES public.content_drafts(id) ON DELETE CASCADE, kind text NOT NULL, step integer, title text NOT NULL, body text NOT NULL DEFAULT '', sort_order integer NOT NULL DEFAULT 0, image_path text, image_alt text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX portal_content_kind_order_idx ON public.portal_content(kind,sort_order,id);
CREATE INDEX portal_content_image_idx ON public.portal_content(image_path) WHERE image_path IS NOT NULL;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.content_drafts,public.portal_content TO authenticated;
GRANT SELECT ON public.portal_content TO anon;
GRANT ALL ON public.content_drafts,public.portal_content TO service_role;
ALTER TABLE public.content_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin reads drafts" ON public.content_drafts FOR SELECT TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admin inserts drafts" ON public.content_drafts FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admin updates drafts" ON public.content_drafts FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admin deletes drafts" ON public.content_drafts FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Public reads published content" ON public.portal_content FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "Admin inserts content" ON public.portal_content FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admin updates content" ON public.portal_content FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admin deletes content" ON public.portal_content FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE TRIGGER content_drafts_updated BEFORE UPDATE ON public.content_drafts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER content_drafts_audit AFTER INSERT OR UPDATE OR DELETE ON public.content_drafts FOR EACH ROW EXECUTE FUNCTION public.log_audit();
CREATE TRIGGER portal_content_audit AFTER INSERT OR UPDATE OR DELETE ON public.portal_content FOR EACH ROW EXECUTE FUNCTION public.log_audit();
CREATE FUNCTION public.publish_content(draft_id uuid, make_public boolean) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ BEGIN
IF NOT (select public.is_admin((select auth.uid()))) THEN RAISE EXCEPTION 'Acesso negado'; END IF;
IF make_public THEN
INSERT INTO public.portal_content(id,kind,step,title,body,sort_order,image_path,image_alt,updated_at) SELECT id,kind,step,title,body,sort_order,image_path,image_alt,now() FROM public.content_drafts WHERE id=draft_id ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,step=excluded.step,title=excluded.title,body=excluded.body,sort_order=excluded.sort_order,image_path=excluded.image_path,image_alt=excluded.image_alt,updated_at=excluded.updated_at;
IF NOT FOUND THEN RAISE EXCEPTION 'Rascunho não encontrado'; END IF;
ELSE DELETE FROM public.portal_content WHERE id=draft_id; END IF;
END $$;
REVOKE ALL ON FUNCTION public.publish_content(uuid,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.publish_content(uuid,boolean) TO authenticated;
ALTER TABLE public.profiles ADD COLUMN preparation_checklist text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.server_mods ADD COLUMN image_path text, ADD COLUMN image_alt text NOT NULL DEFAULT '';
CREATE POLICY "Read referenced portal images" ON storage.objects FOR SELECT TO anon USING (bucket_id='portal-images' AND (EXISTS (SELECT 1 FROM public.portal_content WHERE image_path=name) OR EXISTS (SELECT 1 FROM public.server_mods WHERE active AND image_path=name)));
CREATE POLICY "Read portal images as member" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='portal-images' AND ((select public.is_admin((select auth.uid()))) OR EXISTS (SELECT 1 FROM public.portal_content WHERE image_path=name) OR EXISTS (SELECT 1 FROM public.server_mods WHERE active AND image_path=name)));
CREATE POLICY "Admin uploads portal images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='portal-images' AND (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admin updates portal images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id='portal-images' AND (select public.is_admin((select auth.uid())))) WITH CHECK (bucket_id='portal-images' AND (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admin deletes portal images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='portal-images' AND (select public.is_admin((select auth.uid()))));
INSERT INTO public.content_drafts(kind,step,title,body,sort_order) VALUES
('regra',null,'Convivência',E'Respeite os outros sobreviventes: nada de ofensas, preconceito ou assédio.\nSem spam, propaganda ou divulgação de outros servidores no chat.\nDiscussões se resolvem com a administração, não no chat global.',0),
('regra',null,'Jogo limpo',E'É proibido usar trapaças, programas externos ou explorar falhas do jogo.\nEncontrou um bug? Avise a administração em vez de se aproveitar dele.\nNão destrua nem saqueie bases de outros jogadores fora de eventos que permitam isso.',1),
('regra',null,'Servidor',E'O servidor funciona todos os dias das 07h00 às 00h00 (horário de Fortaleza).\nO mundo é salvo automaticamente antes do encerramento; saia com segurança quando receber o aviso.\nUse somente os mods listados na Central de Operações.',2),
('regra',null,'Punições','Conforme a gravidade, a administração pode advertir, suspender ou banir a conta. Decisões podem ser contestadas com a equipe.',3),
('tutorial',0,'Verificar o jogo',E'Você precisa do Project Zomboid comprado e instalado pela Steam.\nAbra a Steam e procure por Project Zomboid na sua Biblioteca.\nSe o jogo não estiver instalado, clique em Instalar e aguarde o download.\nPara ver a versão, abra o jogo: ela aparece no canto inferior da tela inicial.',0),
('tutorial',1,'Configurar a versão',E'Na Biblioteca da Steam, clique com o botão direito em Project Zomboid e escolha Propriedades.\nAbra a aba Betas (ou Versões de teste) e escolha a opção correspondente à versão informada pela administração.\nAguarde a atualização e confira a versão na tela inicial.\nDeu erro de versão? Verifique a versão exata com a administração e use Arquivos instalados → Verificar integridade dos arquivos.',1),
('tutorial',2,'Instalar os mods','Abra cada mod da lista cadastrada e clique em Inscrever-se na Steam Workshop. Confirme com a administração a compatibilidade com a versão do servidor; a lista ainda não é uma detecção dos mods carregados.',2),
('tutorial',3,'Conectar ao servidor',E'No menu do jogo, clique em Entrar (Join).\nAbra a aba Favoritos e preencha o IP e a porta informados nesta página.\nCrie um nome de usuário e uma senha para o personagem neste servidor e guarde os dois. Esses dados são diferentes da conta do portal.\nClique em Salvar e depois em Entrar no servidor.\nCrie o personagem escolhendo profissão e características.',3),
('tutorial',4,'Primeiros passos','Leia as orientações de sobrevivência e use a checklist abaixo antes de entrar. A administração pode acrescentar recomendações específicas do Rondi42 nesta etapa.',4);
INSERT INTO public.portal_content(id,kind,step,title,body,sort_order,image_path,image_alt) SELECT id,kind,step,title,body,sort_order,image_path,image_alt FROM public.content_drafts;