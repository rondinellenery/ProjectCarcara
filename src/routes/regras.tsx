import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { portalQuery } from "@/lib/portal.queries";
import { PageHeader, RouteError, RouteNotFound } from "@/components/RouteStates";

export const Route = createFileRoute("/regras")({
  loader: ({ context }) => context.queryClient.ensureQueryData(portalQuery),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  head: () => ({
    meta: [
      { title: "Regras — Carcará do Sertão" },
      { name: "description", content: "Regras de convivência do servidor Carcará do Sertão de Project Zomboid." },
      { property: "og:title", content: "Regras — Carcará do Sertão" },
      { property: "og:description", content: "Regras de convivência do servidor Carcará do Sertão de Project Zomboid." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { data } = useSuspenseQuery(portalQuery);
  const rules = data.content.filter((c) => c.kind === "regra");
  return (
    <>
      <PageHeader code="Setor 06 · Código de conduta" title="Regras">
        Regras básicas de convivência. A administração pode atualizá-las; mudanças são avisadas nas notícias.
      </PageHeader>
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        {rules.length === 0 && <p className="text-muted-foreground">Nenhuma seção de regras publicada. Consulte a administração antes de jogar.</p>}
        {rules.map((rule) => <section key={rule.id}>
          <h2 className="text-2xl font-semibold">{rule.title}</h2>
          <p className="mt-3 whitespace-pre-wrap text-muted-foreground">{rule.body}</p>
          {rule.image_url && <img src={rule.image_url} alt={rule.image_alt} width={960} height={540} loading="lazy" className="mt-4 aspect-video w-full object-contain" />}
        </section>)}
      </div>
    </>
  );
}
