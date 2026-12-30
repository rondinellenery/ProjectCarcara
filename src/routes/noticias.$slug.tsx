import { Cover, EventDate } from "@/components/Bulletin";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { newsQuery } from "@/lib/portal.queries";

export const Route = createFileRoute("/noticias/$slug")({
  loader: async ({ context, params }) => {
    const item = await context.queryClient.ensureQueryData(newsQuery(params.slug));
    if (!item) throw notFound();
    return { title: item.title, excerpt: item.excerpt };
  },
  head: ({ loaderData }) =>
    loaderData
      ? {
          meta: [
            { title: `${loaderData.title} — Carcará do Sertão` },
            { name: "description", content: loaderData.excerpt || "Comunicado da comunidade Carcará do Sertão." },
            { property: "og:title", content: loaderData.title },
            { property: "og:description", content: loaderData.excerpt || "Comunicado da comunidade Carcará do Sertão." },
            { property: "og:type", content: "article" },
            { name: "twitter:card", content: "summary" },
          ],
        }
      : { meta: [{ title: "Notícia — Carcará do Sertão" }, { name: "robots", content: "noindex" }] },
  component: Noticia,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Noticia() {
  const { slug } = Route.useParams();
  const { data: item } = useSuspenseQuery(newsQuery(slug));
  if (!item) return <RouteNotFound />;
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <Link hash={item.category==="Eventos"?"eventos":"noticias"} to="/noticias" className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-widest text-ops hover:underline">
        <ArrowLeft className="size-3" aria-hidden="true" /> {item.category==="Eventos"?"Todos os eventos":"Todas as notícias"}
      </Link>
      <p className="field-label mt-6 text-alert">
        {item.category}
        {item.published_at && (
          <span className="text-muted-foreground">
            {" "}· {new Date(item.published_at).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "long" })}
          </span>
        )}
      </p>
      <h1 className="mt-2 text-4xl font-bold sm:text-5xl">{item.title}</h1>
      <EventDate item={item}/><Cover item={item} full/>
      {item.excerpt && <p className="mt-4 text-lg text-muted-foreground">{item.excerpt}</p>}
      <div className="mt-8 whitespace-pre-wrap border-t border-border pt-8 leading-relaxed">{item.body}</div>
    </article>
  );
}

