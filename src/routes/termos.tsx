import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/RouteStates";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de uso — Carcará do Sertão" },
      { name: "description", content: "Condições para usar o portal e o servidor Carcará do Sertão." },
      { property: "og:title", content: "Termos de uso — Carcará do Sertão" },
      { property: "og:description", content: "Condições para usar o portal e o servidor Carcará do Sertão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader code="Documento · Uso do portal" title="Termos de uso">
        Ao criar uma conta ou jogar no servidor, você concorda com estas condições.
      </PageHeader>
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <section>
          <h2 className="text-2xl font-semibold">O portal</h2>
          <p className="mt-3 text-muted-foreground">Carcará do Sertão é um projeto de fãs, sem vínculo com a The Indie Stone. Project Zomboid é marca dos seus respectivos donos. Para jogar é preciso ter uma cópia legítima do jogo.</p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Sua conta</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Você é responsável por manter sua senha em segurança.</li>
            <li>Cada pessoa deve usar a própria conta.</li>
            <li>Descumprimentos serão analisados pela administração conforme as regras publicadas. O portal não aplica punições automáticas no jogo.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Disponibilidade</h2>
          <p className="mt-3 text-muted-foreground">O servidor e o portal são oferecidos como estão, sem garantia de funcionamento ininterrupto. Manutenções são avisadas sempre que possível.</p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Pontos e recompensas</h2>
          <p className="mt-3 text-muted-foreground">Pontos, medalhas e Rondi Coins são recursos previstos para fases futuras e ainda não estão disponíveis. Quando forem oferecidos, os pontos virtuais não terão valor financeiro nem poderão ser trocados por dinheiro.</p>
        </section>
        <section><h2 className="text-2xl font-semibold">Contato e revisão</h2><p className="mt-3 text-muted-foreground">Dúvidas e solicitações: <a className="text-ops underline" href="mailto:rondipaper@gmail.com">rondipaper@gmail.com</a>. Texto inicial sujeito à revisão e aprovação do proprietário.</p></section>
      </div>
    </>
  );
}
