import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/RouteStates";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de privacidade — Carcará do Sertão" },
      { name: "description", content: "Como o portal Carcará do Sertão trata os dados de quem se cadastra." },
      { property: "og:title", content: "Política de privacidade — Carcará do Sertão" },
      { property: "og:description", content: "Como o portal Carcará do Sertão trata os dados de quem se cadastra." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader code="Documento · LGPD" title="Política de privacidade">
        Como tratamos os dados de quem usa o portal Carcará do Sertão.
      </PageHeader>
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <section>
          <h2 className="text-2xl font-semibold">Dados que coletamos</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Guardamos o identificador da conta Google e o e-mail confirmado na hospedagem do portal. A senha do Google fica com o Google. A sessão do portal expira em 12 horas.</li>
            <li>Apelido, nome do personagem e progresso da checklist que você informar na sua conta.</li>
            <li>Ao vincular a Steam, guardamos no portal seu SteamID, a associação à conta e mudanças observadas nos personagens. Desvincular remove o vínculo e esse histórico. O diário fica separado e permite apagar notas. A administração da máquina tem acesso aos arquivos locais.</li>
            <li>O proprietário pode consultar seu e-mail, seus dez últimos logins, a última atividade autenticada, sessões válidas e nomes dos personagens vinculados. Pode editar seu perfil e cartão, encerrar sessões e suspender o acesso ao portal.</li>
            <li>O servidor lê a posição no jogo para atualizar a região. Com sua autorização, o portal recebe o último ponto exato por vida. Desative e salve para apagá-lo. Você decide se os amigos veem a região aproximada ou o ponto exato. Ao abrir o mapa B42 em outra aba, o projectzomboidmap.net recebe as coordenadas indicadas no botão. A região aproximada usa apenas o centro da área. A visão geral abre sem enviar coordenadas. Os resumos usam diferenças observadas nos contadores durante até sete dias.</li>
            <li>Ao criar um link, você permite que qualquer pessoa com o link consulte uma cópia dos dados escolhidos por sete dias ou uma hora com posição exata. Você pode invalidar os links do personagem no painel de convites. Imagens e mensagens enviadas podem ser encaminhadas e não são apagadas ao revogar o compartilhamento da ficha.</li>
            <li>Registros das ações feitas pela equipe no painel administrativo.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Para que usamos</h2>
          <p className="mt-3 text-muted-foreground">Usamos esses dados apenas para identificar sua conta, mostrar seu perfil de sobrevivente e administrar a comunidade. Não vendemos nem compartilhamos seus dados para publicidade.</p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">O que fica público</h2>
          <p className="mt-3 text-muted-foreground">Os nomes dos jogadores conectados podem aparecer na página inicial. Membros podem buscar apelidos e nomes já vistos no servidor. Amigos podem consultar os dados que você escolher compartilhar. O diário não é exibido na gestão de contas. Notícias, eventos, tutoriais e imagens publicados ficam acessíveis aos visitantes.</p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Seus direitos</h2>
          <p className="mt-3 text-muted-foreground">Você pode corrigir seus dados na Área do sobrevivente. Para solicitar acesso, correção ou exclusão da conta, entre em contato com a administração pelo e-mail abaixo. Os registros administrativos podem precisar ser preservados para segurança e apuração; o prazo e as condições serão informados pela administração.</p>
        </section>
        <section><h2 className="text-2xl font-semibold">Contato e revisão</h2><p className="mt-3 text-muted-foreground">Responsável pelo portal: Rondinelle Nery. Contato: <a className="text-ops underline" href="mailto:rondipaper@gmail.com">rondipaper@gmail.com</a>.</p><p className="mt-3 text-sm text-muted-foreground">Texto inicial em revisão pelo proprietário. Este documento descreve os recursos atuais, não certifica conformidade jurídica.</p></section>
      </div>
    </>
  );
}

