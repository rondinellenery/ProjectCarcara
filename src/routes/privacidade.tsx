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
            <li>Guardamos o identificador da conta Google e o e-mail confirmado no computador do servidor. A senha do Google fica com o Google. A sessão do portal expira em 12 horas.</li>
            <li>Apelido, nome do personagem e progresso da checklist que você informar na sua conta.</li>
            <li>Ao vincular a Steam, guardamos no PC do servidor seu SteamID, a associação à conta e mudanças observadas nos personagens. Desvincular remove o vínculo e esse histórico. O diário fica separado e permite apagar notas. A administração da máquina tem acesso aos arquivos locais.</li>
            <li>Registros das ações feitas pela equipe no painel administrativo.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Para que usamos</h2>
          <p className="mt-3 text-muted-foreground">Usamos esses dados apenas para identificar sua conta, mostrar seu perfil de sobrevivente e administrar a comunidade. Não vendemos nem compartilhamos seus dados para publicidade.</p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">O que fica público</h2>
          <p className="mt-3 text-muted-foreground">Ao publicar a ficha, outros membros podem consultar nomes de personagens, profissão, estado de vida, datas, causa de morte, habilidades e estatísticas de jogo no ranking. Você pode ocultá-la novamente. Saúde, nutrição e diário ficam na área privada. O portal guarda a última posição lida no computador do servidor para estimar distância e mostrar uma região aproximada ao próprio jogador. Regras, tutoriais, notícias, configurações públicas e imagens publicadas pela administração podem ser vistos por visitantes. Se ativar o compartilhamento de região, membros autenticados verão um quadrado aproximado de 1 km por personagem a cada três minutos, inclusive a última região de personagens mortos. Você pode desativar essa opção.</p>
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
