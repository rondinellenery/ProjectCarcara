import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  MessageSquare,
  Play,
  Radio,
  ShieldCheck,
  Trophy,
  UserRound,
} from "lucide-react";
import heroAsset from "@/assets/carcara-sertao.jpg";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { ServerPanel } from "@/components/ServerPanel";
import { Button } from "@/components/ui/button";
import { portalQuery } from "@/lib/portal.queries";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(portalQuery),
  head: () => ({
    meta: [
      { title: "Carcará do Sertão — Portal de Sobreviventes de Project Zomboid" },
      {
        name: "description",
        content:
          "Carcará do Sertão: comunidade brasileira de Project Zomboid. Confira o servidor e encontre outros sobreviventes.",
      },
      { property: "og:title", content: "Carcará do Sertão — Portal de Sobreviventes" },
      { property: "og:description", content: "O mundo caiu. A resistência tem nome." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Index() {
  const { data: portal } = useSuspenseQuery(portalQuery);
  const { settings, pinnedNews } = portal;
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
      <section
        className="cinematic-intro relative isolate flex flex-col overflow-hidden md:flex-row md:items-center rounded-sm border border-border"
        aria-labelledby="home-title"
      >
        <div className="relative -z-20 aspect-[2/1] w-full md:absolute md:inset-y-0 md:right-0 md:aspect-[2.6/1] md:h-full md:w-auto md:max-w-full">
          <img
            src={heroAsset}
            alt=""
            fetchPriority="high"
            width={1672}
            height={941}
            className="absolute inset-0 -z-20 size-full object-cover object-[right_42%]"
          />
          <div className="absolute inset-0 hidden bg-linear-to-r from-background via-background/35 to-transparent md:block" />
          <div className="absolute inset-0 bg-linear-to-t from-background via-transparent to-transparent md:from-background/50" />
        </div>
        <div className="relative w-full max-w-2xl px-5 pb-6 pt-1 sm:px-8 md:py-7">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-alert">
            <Radio className="size-4" aria-hidden="true" /> PROJECT ZOMBOID{" "}
            <span className="text-foreground/60">/</span> {settings.build}
          </p>
          <h1
            id="home-title"
            className="mt-3 font-display text-[clamp(2rem,4.2vw,3.8rem)] font-bold leading-[1.08] tracking-tight"
          >
            O mundo caiu.
            <br />
            <span className="text-alert">Você, ainda não.</span>
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-foreground/85 sm:text-base">
            Encontre sobreviventes e prepare-se para jogar no Carcará do Sertão.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              asChild
              size="lg"
              className="bg-alert px-5 font-semibold text-alert-foreground hover:bg-alert/90"
            >
              <Link to="/jogar">
                <Play aria-hidden="true" /> Jogar agora
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-background/65 px-4">
              <Link to="/meu-jogo">
                <UserRound aria-hidden="true" /> Minha área
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <ServerPanel portal={portal} />

      <div className="grid items-start gap-4 lg:grid-cols-[1.15fr_1fr]">
        <section className="panel rounded-sm p-4" aria-labelledby="ranking-titulo">
          <div className="flex items-center justify-between gap-3">
            <h2 id="ranking-titulo" className="flex items-center gap-2 text-lg font-semibold">
              <Trophy className="size-5 text-alert" aria-hidden="true" /> Ranking da temporada
            </h2>
            <span className="rounded-sm border border-border px-2 py-1 text-xs text-muted-foreground">
              Em preparação
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Níveis, XP e abates ainda não são enviados pelo jogo. O ranking será exibido quando essa
            integração estiver disponível.
          </p>
          <Link
            to="/roteiro"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-ops hover:underline"
          >
            Acompanhar o desenvolvimento <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>

        <section className="panel rounded-sm p-4" aria-labelledby="atalhos-titulo">
          <h2 id="atalhos-titulo" className="text-lg font-semibold">
            Central do jogador
          </h2>
          <div className="mt-2 divide-y divide-border">
            <Link
              to="/jogar"
              hash="primeiros-passos"
              className="flex items-center gap-3 py-2.5 text-sm hover:text-ops"
            >
              <BookOpen className="size-4 text-ops" aria-hidden="true" />
              <span className="flex-1">Guia para iniciantes</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
            <Link to="/regras" className="flex items-center gap-3 py-2.5 text-sm hover:text-ops">
              <ShieldCheck className="size-4 text-ops" aria-hidden="true" />
              <span className="flex-1">Regras do servidor</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
            <Link to="/servidor" className="flex items-center gap-3 py-2.5 text-sm hover:text-ops">
              <Radio className="size-4 text-ops" aria-hidden="true" />
              <span className="flex-1">Detalhes e manutenções</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
            {settings.discord_url && (
              <a
                href={settings.discord_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 py-2.5 text-sm hover:text-ops"
              >
                <MessageSquare className="size-4 text-ops" aria-hidden="true" />
                <span className="flex-1">Entrar no Discord</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </section>
      </div>

      <section className="panel rounded-sm p-4 sm:p-5" aria-labelledby="comunicados">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="comunicados" className="text-lg font-semibold">
            Comunicados fixados
          </h2>
          <Link
            to="/noticias"
            className="inline-flex items-center gap-2 text-sm font-medium text-ops hover:underline"
          >
            Todas as notícias <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        {pinnedNews.length === 0 ? (
          <p className="mt-3 border-t border-border pt-3 text-sm text-muted-foreground">
            Nenhum comunicado fixado no momento.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {pinnedNews.map((n) => (
              <li
                key={n.id}
                className="min-w-0 rounded-sm border border-border bg-background/40 p-4"
              >
                <p className="text-xs font-medium text-alert">{n.category}</p>
                <h3 className="mt-2 break-words text-lg font-semibold">
                  <Link to="/noticias/$slug" params={{ slug: n.slug }} className="hover:text-ops">
                    {n.title}
                  </Link>
                </h3>
                <p className="mt-2 break-words text-sm text-muted-foreground">{n.excerpt}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
