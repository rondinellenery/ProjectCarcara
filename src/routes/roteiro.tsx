import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/RouteStates";

export const Route = createFileRoute("/roteiro")({
  head: () => ({
    meta: [
      { title: "Próximas fases — Carcará do Sertão" },
      { name: "description", content: "O que já está pronto e o que vem a seguir no portal Carcará do Sertão." },
      { property: "og:title", content: "Próximas fases — Carcará do Sertão" },
      { property: "og:description", content: "O que já está pronto e o que vem a seguir no portal Carcará do Sertão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader code="Plano de operações" title="Próximas fases">
        O portal está sendo construído por etapas. A fundação já tem recursos disponíveis e ainda passa por verificações finais; as demais áreas abrem conforme ficarem prontas.
      </PageHeader>
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <section>
          <h2 className="text-2xl font-semibold">Fase 1 — Fundação (verificações finais)</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Identidade visual, página inicial e navegação.</li>
            <li>Cadastro, login e área do sobrevivente.</li>
            <li>Painel administrativo com notícias, manutenções e níveis de acesso.</li>
            <li>Tutorial em cinco etapas, regras editáveis e checklist salva na conta.</li>
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">Pendências: validação com Google e links reais de e-mail, convite do Discord, revisão das regras e documentos pelo proprietário e teste da abertura do jogo no Windows. Vínculo Steam verificado não é oferecido na configuração atual.</p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Fase 2 — Integração</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Status real do servidor e jogadores online.</li>
            <li>Histórico de disponibilidade e de ocupação.</li>
            <li>Leitura de complementos da sessão local.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Fase 3 — Comunidade</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Perfis completos, eventos, promoções, suporte e facções.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Fase 4 — Gamificação</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Mural de Missões, Hall dos Sobreviventes, patentes, medalhas e Rondi Coins.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Fase 5 — Expansão</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Mapa interativo, integração com o Discord, notificações e aplicativo instalável.</li>
          </ul>
        </section>
      </div>
    </>
  );
}
