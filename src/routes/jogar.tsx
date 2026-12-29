import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Gamepad2, Wifi, CircleHelp } from "lucide-react";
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

const STEPS = ["Instalar o jogo", "Conferir a versão", "Adicionar o servidor", "Conectar e instalar mods", "Primeiros passos"] as const;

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

function CopyField({ label, value, empty = "Ainda não divulgado pela administração" }: { label: string; value: string | null; empty?: string }) {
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
        <p className={cn("break-all font-mono", !value && "text-muted-foreground")}>
          {value || empty}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={() => void copy()} disabled={!value} aria-label={`Copiar ${label}`}>
        <Copy aria-hidden="true" /> Copiar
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

  const currentContent = portal.content.find((c) => c.kind === "tutorial" && c.id === `tutorial-${step}`);
  const stepTitle = (i: number) => STEPS[i];
  const password = settings.public_join_password || null;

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
      <div className="mx-auto max-w-5xl px-4 py-10">
        <section className="panel mb-8 overflow-hidden" aria-labelledby="dados-acesso">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card p-5">
            <div>
              <p className="field-label text-ops"><Wifi className="mr-1 inline size-4" aria-hidden="true" /> Acesso ao servidor</p>
              <h2 id="dados-acesso" className="mt-1 text-2xl font-bold">{settings.server_name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{settings.game} · {settings.build}</p>
            </div>
            <Button onClick={() => { setStep(2); document.getElementById("primeiros-passos")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><Gamepad2 aria-hidden="true" /> Ver como conectar</Button>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            <CopyField label="Nome do servidor" value={settings.server_name} />
            <CopyField label="IP / endereço público" value={settings.server_address} />
            <CopyField label="Porta do jogo" value={String(settings.steam_port)} />
            <CopyField label="Senha do servidor" value={password} empty="Consulte a administração antes de conectar" />
            <p className="text-sm text-muted-foreground sm:col-span-2">A senha do servidor é compartilhada. O usuário e a senha pessoais são criados dentro do jogo e não são os dados de login do portal ou da Steam.</p>
          </div>
        </section>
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


          {step < 4 && <figure className="mt-6"><img src={tutorialImage} alt="Esquema: instalar o jogo, escolher a versão e conectar pelos favoritos" width={2160} height={720} className="aspect-[3/1] w-full object-contain" /><figcaption className="mt-1 text-xs text-muted-foreground">Ilustração esquemática produzida para o Carcará do Sertão — não é uma captura da Steam ou do jogo.</figcaption></figure>}
          {step === 0 && (
            <div className="mt-4 space-y-4 text-muted-foreground">
              <ol className="list-decimal space-y-2 pl-5">
                <li>Abra a Steam no computador e entre na sua conta.</li>
                <li>Na Biblioteca, procure Project Zomboid. Se ainda não o possui, abra a página oficial e adquira o jogo.</li>
                <li>Clique em Instalar e aguarde o download.</li>
              </ol>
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
              <ol className="list-decimal space-y-2 pl-5">
                <li>Na Biblioteca Steam, clique com o botão direito em Project Zomboid e abra Propriedades.</li>
                <li>Confira a seção Betas / Versões do jogo. Use o ramo compatível com a versão confirmada pela administração; a Build 42 não é necessariamente o ramo Unstable.</li>
                <li>Aguarde qualquer atualização e confira a versão exibida no menu principal do jogo.</li>
              </ol>
              <p>Se a versão acima não mostrar a subversão exata, confirme com a equipe antes de trocar de ramo ou fazer downgrade.</p>
              <a className="text-ops underline" href="https://projectzomboid.com/blog/news/2025/12/unstable-42-mp-released/" target="_blank" rel="noreferrer">Orientação oficial da Build 42 (publicada em dezembro de 2025)</a>
            </div>
          )}

          {step === 2 && (
            <div className="mt-4 space-y-4">
              <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
                <li>Abra Project Zomboid pela Steam. No menu principal, selecione Entrar / Join.</li>
                <li>Abra Favoritos / Favorites e use o formulário de servidor manual.</li>
                <li>Preencha os campos de conexão abaixo. Use o endereço público, não o IP local do computador do servidor.</li>
              </ol>
              <div className="grid gap-3 sm:grid-cols-2">
                <CopyField label="Nome (favorito)" value={settings.server_name} />
                <CopyField label="IP" value={settings.server_address} />
                <CopyField label="Porta" value={String(settings.steam_port)} />
                <CopyField label="Senha do servidor" value={password} empty="Consulte a administração" />
              </div>
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="border border-border p-3"><dt className="font-semibold">Usuário / Account username</dt><dd className="mt-1 text-sm text-muted-foreground">Escolha um nome para sua conta do jogo. Ao retornar, use o mesmo nome para recuperar o acesso.</dd></div>
                <div className="border border-border p-3"><dt className="font-semibold">Senha da conta / Account password</dt><dd className="mt-1 text-sm text-muted-foreground">Crie uma senha pessoal exclusiva. Não use a senha da Steam, do portal ou a senha compartilhada do servidor.</dd></div>
              </dl>
              <p className="text-muted-foreground">Clique em Adicionar / Add para salvar o favorito. Selecione-o e clique em Entrar / Join. Se o servidor bloquear novas contas, solicite liberação à administração.</p>
              <Button asChild variant="secondary"><a href="steam://run/108600">Abrir Project Zomboid pela Steam <ExternalLink aria-hidden="true" /></a></Button>
              <p className="text-xs text-muted-foreground">O botão abre o jogo; você ainda precisará selecionar o servidor dentro dele.</p>
            </div>
          )}

          {step === 3 && (
            <div className="mt-4 space-y-4">
              <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
                <li>Se o jogo mostrar mods da Oficina obrigatórios, autorize a instalação dos itens solicitados pelo servidor.</li>
                <li>Aguarde os downloads na Steam. Se o jogo pedir, reinicie e selecione novamente o favorito.</li>
                <li>Não ative complementos extras por conta própria. Se houver incompatibilidade, confira os mods e a versão com a administração.</li>
                <li>Ao conectar, escolha a localização inicial, profissão e características disponíveis e crie seu personagem.</li>
              </ol>
              <Link className="text-ops underline" to="/servidor">Consultar status e mods do servidor</Link>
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

          {currentContent?.body && (
            <details className="mt-6 border border-border p-3">
              <summary className="cursor-pointer font-medium">Orientações adicionais da administração</summary>
              <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{currentContent.body}</p>
              {currentContent.image_url && <img src={currentContent.image_url} alt={currentContent.image_alt} width={960} height={540} loading="lazy" className="mt-3 aspect-video w-full object-contain" />}
            </details>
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
        <section className="panel mt-8 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-xl font-semibold"><CircleHelp aria-hidden="true" /> Não conseguiu entrar?</h2>
          <div className="mt-3 divide-y divide-border">
            {[
              ["Servidor não aparece ou tempo limite", "Confira o endereço e a porta do guia, o status na Central de Operações e sua conexão. O servidor e o túnel precisam estar ativos."],
              ["Versão incompatível", "Confirme a subversão e o ramo com a equipe. Atualize ou selecione o ramo compatível e reinicie o jogo."],
              ["Senha incorreta", "Confira se você preencheu a senha compartilhada no campo do servidor e a sua senha pessoal no campo da conta. Copie sem espaços extras."],
              ["Mods não baixam ou estão diferentes", "Abra Downloads na Steam, aguarde terminar os itens da Oficina solicitados, reinicie o jogo e tente novamente. Não apague seus salvamentos."],
              ["Usuário inválido ou acesso recusado", "Use o usuário e a senha pessoais criados anteriormente. Se houver lista de acesso ou conflito de conta, peça ajuda à administração."],
            ].map(([q, a]) => <details key={q} className="py-3"><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</p></details>)}
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild variant="outline"><Link to="/servidor">Ver status do servidor</Link></Button>
            {settings.discord_url && <Button asChild variant="outline"><a href={settings.discord_url} target="_blank" rel="noreferrer">Pedir ajuda no Discord <ExternalLink aria-hidden="true" /></a></Button>}
          </div>
        </section>
      </div>
    </>
  );
}
