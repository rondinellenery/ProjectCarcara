import { Bulletin } from "@/components/Bulletin";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {ChevronRight,Play,Radio,UserRound} from "lucide-react";
import heroAsset from "@/assets/carcara-sertao.jpg";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { ServerPanel } from "@/components/ServerPanel";
import { Button } from "@/components/ui/button";
import { newsListQuery, portalQuery } from "@/lib/portal.queries";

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
  const { settings } = portal;
  const {data:posts}=useSuspenseQuery(newsListQuery);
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
            Primeira vez no Carcará do Sertão? Veja qual versão instalar e onde preencher o endereço, a porta e a senha.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              asChild
              size="lg"
              className="bg-alert px-5 font-semibold text-alert-foreground hover:bg-alert/90"
            >
              <Link to="/jogar">
                <Play aria-hidden="true" /> Como entrar no servidor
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

      <ol className="grid divide-y divide-border border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {["Instale o jogo na Steam","Confira a versão "+settings.build,"Adicione o servidor aos favoritos"].map((title,i)=><li key={title}><Link to="/jogar" hash={"etapa-"+(i+1)} className="flex items-center gap-3 p-5 hover:bg-olive"><span className="font-display text-3xl text-alert">{i+1}</span><span className="font-semibold">{title}</span><ChevronRight className="ml-auto size-4"/></Link></li>)}
      </ol>
      <ServerPanel portal={portal} />
      <Bulletin posts={posts} compact/>
    </div>
  );
}
