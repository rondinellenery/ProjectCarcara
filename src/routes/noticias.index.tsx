import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Pin } from "lucide-react";
import { PageHeader, RouteError, RouteNotFound } from "@/components/RouteStates";
import { newsListQuery } from "@/lib/portal.queries";

export const Route = createFileRoute("/noticias/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(newsListQuery),
  head: () => ({
    meta: [
      { title: "Notícias e comunicados — Carcará do Sertão" },
      { name: "description", content: "Atualizações, manutenções, comunicados da comunidade Carcará do Sertão." },
      { property: "og:title", content: "Notícias e comunicados — Carcará do Sertão" },
      { property: "og:description", content: "Tudo o que acontece no servidor Carcará do Sertão de Project Zomboid." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Noticias,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Noticias() {
  const { data: news } = useSuspenseQuery(newsListQuery);
  return (
    <>
      <PageHeader code="Setor 05 · Boletins" title="Notícias e comunicados">
        Atualizações, alterações nas regras, manutenções e avisos urgentes.
      </PageHeader>
      <div className="mx-auto max-w-4xl px-4 py-12">
        {news.length === 0 ? (
          <p className="panel p-6 text-muted-foreground">Nenhuma notícia publicada ainda.</p>
        ) : (
          <ul className="space-y-4">
            {news.map((n) => (
              <li key={n.id} className="panel p-5">
                <p className="field-label flex items-center gap-2 text-alert">
                  {n.pinned && <Pin className="size-3" aria-label="Fixado" />}
                  {n.category}
                  {n.published_at && (
                    <span className="text-muted-foreground">
                      · {new Date(n.published_at).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" })}
                    </span>
                  )}
                </p>
                <h2 className="mt-2 text-2xl font-semibold">
                  <Link to="/noticias/$slug" params={{ slug: n.slug }} className="hover:text-ops">
                    {n.title}
                  </Link>
                </h2>
                {n.excerpt && <p className="mt-2 text-muted-foreground">{n.excerpt}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
