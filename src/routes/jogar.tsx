import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { Button } from "@/components/ui/button";
import { PreparationChecklist } from "@/components/PreparationChecklist";
import tutorialImage from "@/assets/tutorial-esquema.png";
import worldImage from "@/assets/carcara-sertao.jpg";
import { portalQuery } from "@/lib/portal.queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/jogar")({
  loader: ({ context }) => context.queryClient.ensureQueryData(portalQuery),
  head: () => ({
    meta: [
      { title: "Jogar agora — como entrar no servidor Carcará do Sertão" },
      { name: "description", content: "Passo a passo para entrar no servidor Carcará do Sertão de Project Zomboid: versão, preparação, conexão e primeiros passos." },
      { property: "og:title", content: "Jogar agora — Carcará do Sertão" },
      { property: "og:description", content: "Entre no servidor Carcará do Sertão em cinco passos, mesmo sem experiência." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Jogar,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const STEPS = ["Verificar o jogo", "Configurar a versão", "Preparar o acesso", "Conectar ao servidor", "Primeiros passos"] as const;

const SURVIVAL: [string, string][] = [
  ["Como encontrar comida", "Comece pelas cozinhas das casas. Coma primeiro o que estraga (frutas, carnes) e guarde os enlatados."],
  ["Como conseguir água", "Encha garrafas e panelas nas torneiras enquanto ainda há água encanada. Depois, colete água da chuva e ferva antes de beber."],
  ["Como tratar ferimentos", "Abra o painel de saúde, desinfete o ferimento e aplique uma atadura limpa. Troque a atadura quando ficar suja."],
  ["Como evitar zumbis", "Ande agachado, evite correr e não faça barulho. Feche cortinas e portas. Nunca enfrente um grupo cercado."],
  ["Como encontrar amigos", "Combine um ponto de encontro pelo chat ou pelo Discord e use o mapa para marcar o local."],
  ["Como utilizar o mapa", "Abra o mapa com a tecla M. Você pode fazer anotações e marcar lugares que já visitou."],
  ["Como construir uma base", "Escolha uma casa de dois andares longe do centro, barrique as janelas do térreo e guarde suprimentos no andar de cima."],
  ["Como dormir", "Durma quando o cansaço aparecer, em uma cama e com as portas fechadas. Em servidores o sono pode ser opcional."],
  ["Como utilizar veículos", "Procure a chave no carro, no chão ou em casas próximas. Verifique combustível e bateria antes de sair."],
  ["Como pedir ajuda à administração", "Chame a equipe pelo Discord da comunidade ou pelo chat do jogo, dizendo seu apelido e o que aconteceu."],
];

function CopyField({ label, value }: { label: string; value: string | null }) {
  const copy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copiado`);
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border border-border bg-background p-3">
      <div className="min-w-0">
        <p className="field-label">{label}</p>
        <p className={cn("truncate font-mono", !value && "text-muted-foreground")}>
          {value ?? "Ainda não divulgado pela administração"}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={() => void copy()} disabled={!value}>
        <Copy aria-hidden="true" /> Copiar {label.toLowerCase()}
      </Button>
    </div>
  );
}

function Jogar() {
  const { data: portal } = useSuspenseQuery(portalQuery);
  const { settings } = portal;
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (window.location.hash === "#primeiros-passos") setStep(4);
  }, []);

  const currentContent = portal.content.find((c) => c.kind === "tutorial" && c.step === step);
  const stepTitle = (i: number) => portal.content.find((c) => c.kind === "tutorial" && c.step === i)?.title ?? STEPS[i];

  return (
    <>
      <div className="relative isolate overflow-hidden border-b border-border">
        <img src={worldImage} alt="" width={1672} height={941} fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover object-[65%_center]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-background/95 via-background/85 to-background/40" />
        <header className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <p className="field-label text-alert">Seu primeiro dia · Guia do sobrevivente</p>
          <h1 className="mt-4 text-5xl font-bold sm:text-7xl">Jogar agora</h1>
          <p className="mt-5 max-w-xl leading-relaxed text-foreground/80">Cinco passos para sair do zero e entrar no servidor {settings.server_name}, mesmo que você nunca tenha jogado online.</p>
        </header>
      </div>
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ol className="grid gap-2 sm:grid-cols-5" aria-label="Etapas">
          {STEPS.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={step === i ? "step" : undefined}
                className={cn(
                  "w-full cursor-pointer border px-3 py-2 text-left transition-colors",
                  step === i ? "border-ops bg-olive" : "border-border bg-card hover:border-ops",
                )}
              >
                <span className="field-label block">Etapa {i + 1}</span>
                <span className="font-display text-sm uppercase tracking-wide">{stepTitle(i)}</span>
              </button>
            </li>
          ))}
        </ol>

        <section className="panel mt-6 p-6" aria-live="polite" id="primeiros-passos">
          <h2 className="text-2xl font-semibold">
            Etapa {step + 1} — {stepTitle(step)}
          </h2>

          {currentContent && <div className="mt-4 space-y-3"><p className="whitespace-pre-wrap text-muted-foreground">{currentContent.body}</p>{currentContent.image_url && <img src={currentContent.image_url} alt={currentContent.image_alt} width={960} height={540} loading="lazy" className="aspect-video w-full object-contain" />}</div>}
          {step < 4 && <figure className="mt-6"><img src={tutorialImage} alt="Esquema: instalar o jogo, escolher a versão e conectar pelos favoritos" width={2160} height={720} className="aspect-[3/1] w-full object-contain" /><figcaption className="mt-1 text-xs text-muted-foreground">Ilustração esquemática produzida para o Carcará do Sertão — não é uma captura da Steam ou do jogo.</figcaption></figure>}
          {step === 0 && (
            <div className="mt-4 space-y-4 text-muted-foreground">
              <Button asChild variant="outline">
                <a href="https://store.steampowered.com/app/108600/Project_Zomboid/" target="_blank" rel="noreferrer">
                  Página oficial na Steam <ExternalLink aria-hidden="true" />
                </a>
              </Button>
            </div>
          )}

          {step === 1 && (
            <div className="mt-4 space-y-4 text-muted-foreground">
              <p>
                O servidor usa a versão <strong className="text-foreground">{settings.build}</strong>. O seu jogo precisa estar
                na mesma versão.
              </p>
              <p>A subversão exata da B42 ainda não foi comprovada pelos arquivos enviados. Use o mesmo ramo e a mesma versão do servidor; não atualize só porque uma análise menciona a 42.23.</p>
              <a className="text-ops underline" href="https://projectzomboid.com/blog/news/2025/12/unstable-42-mp-released/" target="_blank" rel="noreferrer">Orientação oficial da Build 42 (publicada em dezembro de 2025)</a>
            </div>
          )}

          {step === 2 && <div className="mt-4"><p>Em Entrar, abra Favoritos e crie um acesso com seu nome de jogador e uma senha exclusiva. Confira os complementos confirmados na Central de Operações antes de entrar.</p><Link className="text-ops underline" to="/servidor">Ver painel do servidor</Link></div>}
          {step === 3 && (
            <div className="mt-4 space-y-4">
              <CopyField label="Nome do servidor" value={settings.server_name} />
              <CopyField label="IP" value={settings.server_address} />
              <CopyField label="Porta" value={String(settings.steam_port)} />
              <div className="space-y-2 text-muted-foreground">
                <p className="font-display uppercase text-foreground">Conexão manual</p>
                <p>Procure pelo nome público Carcará do Sertão. Um favorito antigo pode manter seu apelido local; IP e porta não mudam por causa do nome.</p>
                 <p>Se o servidor exigir senha de entrada, peça à administração por um canal privado. Ela não é publicada neste portal.</p>
                 <p>A conta deste portal não é a credencial do seu personagem no servidor. Guarde o nome de usuário e a senha criados dentro do jogo.</p>
              </div>
              <div className="border border-border bg-background p-3">
                <Button asChild variant="secondary">
                  <a href="steam://run/108600">Abrir o Project Zomboid pela Steam</a>
                </Button>
                <p className="mt-2 text-sm text-muted-foreground">
                  Este botão apenas abre o jogo, se a Steam estiver instalada neste computador. A conexão ao servidor é feita
                  pelos passos manuais acima.
                </p>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="mt-4 space-y-6">
              <dl className="grid gap-3 sm:grid-cols-2">
                {SURVIVAL.map(([q, a]) => (
                  <div key={q} className="border border-border bg-background p-3">
                    <dt className="font-display uppercase">{q}</dt>
                    <dd className="mt-1 text-sm text-muted-foreground">{a}</dd>
                  </div>
                ))}
              </dl>
              <PreparationChecklist />
              <p className="text-sm text-muted-foreground">
                Antes de entrar, leia as <Link to="/regras" className="text-ops underline">regras do servidor</Link>.
              </p>
            </div>
          )}

          <div className="mt-8 flex justify-between gap-3 border-t border-border pt-4">
            <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              Etapa anterior
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>Próxima etapa</Button>
            ) : (
              <Button asChild>
                <Link to="/servidor">
                  <Check aria-hidden="true" /> Ver o servidor
                </Link>
              </Button>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
