import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bulletin } from "@/components/Bulletin";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { newsListQuery } from "@/lib/portal.queries";

export const Route = createFileRoute("/noticias/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(newsListQuery),
  head: () => ({
    meta: [
      { title: "Notícias e eventos — Carcará do Sertão" },
      { name: "description", content: "Atualizações, manutenções, comunicados da comunidade Carcará do Sertão." },
      { property: "og:title", content: "Notícias e eventos — Carcará do Sertão" },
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
  return <main className="mx-auto max-w-6xl space-y-10 px-5 py-10">
    <nav className="flex gap-6 font-semibold text-ops"><a href="#noticias">Notícias</a><a href="#eventos">Eventos</a></nav>
    <Bulletin posts={news}/></main>;
}
