import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Copy,
  Download,
  ExternalLink,
  Gamepad2,
  Globe,
  KeyRound,
  Monitor,
  Play,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { Button } from "@/components/ui/button";
import { PreparationChecklist } from "@/components/PreparationChecklist";
import worldImage from "@/assets/carcara-sertao.jpg";
import { portalQuery } from "@/lib/portal.queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/jogar")({
  loader: ({ context }) => context.queryClient.ensureQueryData(portalQuery),
  head: () => ({
    meta: [
      { title: "Tutorial de conexão — Carcará do Sertão" },
      {
        name: "description",
        content:
          "Aprenda a instalar o Project Zomboid, configurar a versão, conectar ao servidor e vincular sua Steam ao portal do Carcará.",
      },
    ],
  }),
  component: Jogar,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const STEPS = [
  { title: "Instalar o jogo", subtitle: "Steam e requisitos", icon: Download },
  { title: "Conferir a versão", subtitle: "Build e mods", icon: Monitor },
  { title: "Adicionar o servidor", subtitle: "Endereço e porta", icon: Globe },
  { title: "Criar seu acesso", subtitle: "Usuário, senha e conexão", icon: KeyRound },
  { title: "Entrar no mundo", subtitle: "Personagem e ficha", icon: Gamepad2 },
] as const;
const PROGRESS_KEY = "carcara-tutorial-v1";
const FAQ = [
  [
    "O servidor não aparece na lista pública",
    "Adicione-o manualmente aos favoritos com o endereço e a porta exibidos neste tutorial. Não é necessário encontrá-lo na lista pública.",
  ],
  [
    "Mensagem de versão incompatível",
    "Feche o jogo. Compare a versão exibida no menu principal com a versão informada pela administração. Na Steam, confira Propriedades > Versões do jogo e betas. Aguarde o download e abra novamente.",
  ],
  [
    "Senha incorreta ou usuário inválido",
    "Confira se a senha do servidor foi inserida no campo de senha do servidor e a senha pessoal no campo de senha da conta. Se já jogou, use exatamente o mesmo usuário e a mesma senha pessoal. Peça ajuda à administração para recuperar o acesso.",
  ],
  [
    "Conexão expirou ou falhou",
    "Confira endereço e porta, veja a Central de Operações e tente novamente após alguns minutos. Se o erro persistir, envie à administração a mensagem de erro e seu nome de jogador — nunca sua senha.",
  ],
  [
    "O jogo pede mods da Oficina",
    "Aceite o download dos mods exigidos pelo servidor. Aguarde a Steam concluir a instalação e, se necessário, reinicie o jogo. Evite ativar mods extras que não foram autorizados.",
  ],
  [
    "Meus personagens não aparecem no portal",
    "Entre no portal com o Google e vincule sua Steam pela Área do Sobrevivente. Jogue usando a mesma conta Steam vinculada. A ficha depende de dados coletados e salvos pelo servidor; pode não atualizar imediatamente.",
  ],
] as const;
const SURVIVAL = [
  [
    "Comida e água",
    "Procure alimentos e recipientes de água nas casas; priorize suprimentos seguros.",
  ],
  ["Segurança", "Evite correr entre grupos de zumbis. Procure abrigo e planeje uma rota de fuga."],
  ["Saúde", "Confira o painel de saúde do personagem, trate ferimentos e troque ataduras sujas."],
  ["Amigos", "Combine pontos de encontro pelo chat ou Discord e marque locais conhecidos no mapa."],
] as const;

function CopyField({ label, value }: { label: string; value: string | null }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copiado`);
    } catch {
      toast.error("Selecione o texto e copie manualmente.");
    }
  };
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 border border-border bg-background/60 p-3">
      <div className="min-w-0">
        <p className="field-label">{label}</p>
        <p className="mt-1 select-all break-all font-mono text-sm text-foreground">
          {value || "Não informado"}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!value}
        onClick={() => void copy()}
        aria-label={`Copiar ${label}`}
        className="shrink-0"
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? "Copiado" : "Copiar"}
      </Button>
    </div>
  );
}

function StepsList({ items }: { items: string[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, i) => (
        <li key={item} className="flex items-start gap-3 text-sm leading-relaxed">
          <span className="grid size-7 shrink-0 place-items-center border border-border bg-background font-mono text-xs text-alert">
            {i + 1}
          </span>
          <span className="pt-1">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function Jogar() {
  const { data: portal } = useSuspenseQuery(portalQuery);
  const { settings } = portal;
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "[]");
      if (Array.isArray(saved))
        setDone([
          ...new Set(
            saved.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < STEPS.length),
          ),
        ]);
    } catch {
      /* storage may be blocked */
    }
    if (window.location.hash === "#primeiros-passos") setStep(4);
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(done));
      } catch {
        /* progress remains in session */
      }
    }
  }, [done, ready]);

  // Existing content records are usually one-based; support older zero-based installations.
  const tutorials = portal.content.filter((c) => c.kind === "tutorial");
  const zeroBased = tutorials.some((c) => c.step === 0);
  const note = tutorials.find((c) => c.step === step + (zeroBased ? 0 : 1));
  const confirmedDefaults = [
    "Confira a versão do cliente antes de entrar.",
    "Veja os requisitos antes de conectar.",
    "Na tela Entrar, salve o endereço e a porta nos favoritos.",
    "Crie um usuário e uma senha exclusivos para o jogo.",
    "Conecte e escolha seu personagem.",
  ];
  const showNote =
    note && (note.image_url || (note.body.trim() && !confirmedDefaults.includes(note.body.trim())));
  const navigateStep = (next: number) => {
    setStep(next);
    requestAnimationFrame(() => {
      document.getElementById("tutorial-etapa")?.focus({ preventScroll: true });
      document
        .getElementById("primeiros-passos")
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  };
  const markAndAdvance = () => {
    setDone((prev) => (prev.includes(step) ? prev : [...prev, step]));
    if (step < STEPS.length - 1) navigateStep(step + 1);
  };
  const currentStep = STEPS[step] ?? STEPS[0];
  const StepIcon = currentStep.icon;
  return (
    <>
      <div className="relative isolate overflow-hidden border-b border-border">
        <img
          src={worldImage}
          alt=""
          width={1672}
          height={941}
          fetchPriority="high"
          className="absolute inset-0 -z-20 size-full object-cover object-[right_40%]"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-background via-background/95 to-background/30" />
        <header className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-ops"
          >
            <ArrowLeft className="size-3.5" /> Início
          </Link>
          <p className="mt-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-alert">
            <BookOpen className="size-4" /> Guia do sobrevivente
          </p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight sm:text-6xl">
            Seu primeiro acesso
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-foreground/85 sm:text-base">
            Do download à primeira partida no Carcará do Sertão. Siga as cinco etapas e entre no
            servidor com seus amigos.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => navigateStep(2)} variant="outline" className="bg-background/80">
              <Globe /> Já tenho o jogo
            </Button>
            <Button asChild variant="secondary">
              <Link to="/servidor">
                Ver status do servidor <ArrowRight />
              </Link>
            </Button>
          </div>
        </header>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-5 sm:py-10">
        <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="space-y-3 lg:sticky lg:top-24">
            <div className="panel p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Seu progresso</h2>
                <span className="font-mono text-xs text-ops">
                  {done.length}/{STEPS.length}
                </span>
              </div>
              <div
                className="mt-3 h-2 bg-background"
                role="progressbar"
                aria-label="Etapas concluídas"
                aria-valuenow={done.length}
                aria-valuemax={STEPS.length}
                aria-valuemin={0}
              >
                <div
                  className="h-full bg-ops transition-all"
                  style={{ width: `${(done.length / STEPS.length) * 100}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Salvo neste navegador quando permitido.
              </p>
            </div>
            <ol
              className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1"
              aria-label="Etapas do tutorial"
            >
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <button
                    type="button"
                    aria-current={step === i ? "step" : undefined}
                    onClick={() => navigateStep(i)}
                    className={cn(
                      "flex w-full min-w-0 cursor-pointer items-center gap-3 border p-3 text-left transition-colors",
                      step === i
                        ? "border-ops bg-olive/70"
                        : "border-border bg-card hover:border-ops",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center border font-mono text-sm",
                        done.includes(i)
                          ? "border-ops bg-ops/15 text-ops"
                          : "border-border bg-background text-alert",
                      )}
                    >
                      {done.includes(i) ? (
                        <Check className="size-4" aria-label="Concluída" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{s.title}</span>
                      <span className="block text-xs text-muted-foreground">{s.subtitle}</span>
                    </span>
                    {step === i && <ChevronRight className="size-4 shrink-0 text-ops" />}
                  </button>
                </li>
              ))}
            </ol>
            {done.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDone([]);
                  setStep(0);
                }}
              >
                Reiniciar tutorial
              </Button>
            )}
          </aside>
          <div className="min-w-0 space-y-5">
            <section
              className="panel scroll-mt-24 overflow-hidden"
              aria-labelledby="tutorial-etapa"
              id="primeiros-passos"
            >
              <div className="border-b border-border px-5 py-5 sm:px-7">
                <p className="field-label text-alert">
                  Etapa {step + 1} de {STEPS.length}
                </p>
                <h2
                  id="tutorial-etapa"
                  tabIndex={-1}
                  className="mt-2 flex items-center gap-3 text-2xl font-bold sm:text-3xl"
                >
                  <StepIcon className="size-6 shrink-0 text-alert" aria-hidden="true" />
                  {currentStep.title}
                </h2>
              </div>
              <div className="space-y-5 p-5 sm:p-7">
                {step === 0 && (
                  <>
                    <p className="text-muted-foreground">
                      Você precisa de uma cópia de{" "}
                      <strong className="text-foreground">
                        Project Zomboid para PC pela Steam
                      </strong>{" "}
                      e acesso à internet.
                    </p>
                    <StepsList
                      items={[
                        "Abra a Steam e entre na sua própria conta.",
                        "Procure Project Zomboid na loja e adquira o jogo, se ainda não estiver na biblioteca.",
                        "Na Biblioteca, selecione Project Zomboid e clique em Instalar. Aguarde o download.",
                        "Abra o jogo pela Steam para confirmar que ele inicia normalmente.",
                      ]}
                    />
                    <Button asChild>
                      <a
                        href="https://store.steampowered.com/app/108600/Project_Zomboid/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Abrir página na Steam <ExternalLink />
                      </a>
                    </Button>
                  </>
                )}
                {step === 1 && (
                  <>
                    <div className="border border-ops/40 bg-ops/10 p-4">
                      <p className="field-label text-ops">Versão configurada no Carcará</p>
                      <p className="mt-1 font-display text-3xl font-bold">{settings.build}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        A subversão do seu cliente deve coincidir com a do servidor.
                      </p>
                    </div>
                    <StepsList
                      items={[
                        "Na Biblioteca da Steam, clique com o botão direito em Project Zomboid e abra Propriedades.",
                        "Entre em Versões do jogo e betas (Game Versions & Betas). A opção estável/padrão é a indicada quando corresponde à versão do servidor; não selecione uma beta sem confirmar.",
                        "Se a administração indicar outra versão, escolha o ramo correspondente e aguarde a atualização.",
                        "Abra o jogo e confira o número da versão no menu principal. Se houver incompatibilidade, consulte a administração antes de continuar.",
                      ]}
                    />
                    <div className="border-l-2 border-alert bg-background/50 p-3 text-sm">
                      <strong className="text-alert">Atenção aos mods.</strong> Aceite apenas os
                      exigidos pelo Carcará; o jogo pode solicitar o download pela Oficina na
                      primeira conexão.
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button asChild variant="outline">
                        <Link to="/" hash="mods-ativos">
                          Conferir mods ativos <ArrowRight />
                        </Link>
                      </Button>
                      <a
                        className="self-center text-sm text-ops underline"
                        href="https://projectzomboid.com/blog/news/2026/10/moving-on-up-42-22-pre-release/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Orientação oficial sobre versões
                      </a>
                    </div>
                  </>
                )}
                {step === 2 && (
                  <>
                    <p className="text-muted-foreground">
                      No menu principal do Project Zomboid, abra{" "}
                      <strong className="text-foreground">Entrar (Join)</strong>. Procure a opção de
                      adicionar um servidor aos favoritos e use os dados abaixo.
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <CopyField label="Nome do favorito" value={settings.server_name} />
                      </div>
                      <CopyField label="IP ou endereço" value={settings.server_address} />
                      <CopyField label="Porta" value={String(settings.steam_port)} />
                    </div>
                    <div className="border border-border bg-background/40 p-4">
                      <h3 className="text-base font-semibold">Onde preencher</h3>
                      <dl className="mt-2 divide-y divide-border text-sm">
                        <div className="grid grid-cols-[1fr_1fr] gap-3 py-2">
                          <dt className="text-muted-foreground">Nome / Favorite name</dt>
                          <dd>Carcará do Sertão</dd>
                        </div>
                        <div className="grid grid-cols-[1fr_1fr] gap-3 py-2">
                          <dt className="text-muted-foreground">IP / Address</dt>
                          <dd className="break-all">
                            {settings.server_address || "Solicite o endereço"}
                          </dd>
                        </div>
                        <div className="grid grid-cols-[1fr_1fr] gap-3 py-2">
                          <dt className="text-muted-foreground">Port / Porta</dt>
                          <dd className="font-mono">{settings.steam_port}</dd>
                        </div>
                      </dl>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Referência dos campos, não uma captura do jogo. Os nomes podem variar
                        conforme o idioma.
                      </p>
                    </div>
                    <Button asChild variant="secondary">
                      <a href="steam://run/108600">
                        <Play /> Abrir Project Zomboid
                      </a>
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      O botão abre o jogo se a Steam estiver instalada. Ele não conecta
                      automaticamente ao servidor.
                    </p>
                  </>
                )}
                {step === 3 && (
                  <>
                    <p className="text-muted-foreground">
                      No favorito que você está configurando, complete os três campos de acesso.
                      Eles têm finalidades diferentes:
                    </p>
                    <div className="space-y-2">
                      {[
                        [
                          "Senha do servidor / Server Password",
                          "Senha compartilhada pela administração. Solicite por um canal privado antes de conectar.",
                        ],
                        [
                          "Nome de usuário / Account Username",
                          "Escolha um nome exclusivo na primeira entrada. Nas próximas partidas, use exatamente o mesmo usuário.",
                        ],
                        [
                          "Senha da conta / Account Password",
                          "Crie uma senha pessoal exclusiva para o jogo. Não é sua senha do Google nem da Steam.",
                        ],
                      ].map(([title, body]) => (
                        <div key={title} className="border border-border bg-background/50 p-4">
                          <p className="font-semibold text-sm text-alert">{title}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{body}</p>
                        </div>
                      ))}
                    </div>
                    <StepsList
                      items={[
                        "Salve o favorito com os dados de conexão e as credenciais.",
                        "Selecione o servidor salvo e clique em Entrar/Join.",
                        "Se for solicitado, autorize o download de mods da Oficina e aguarde. Caso apareça erro, confira a seção de ajuda abaixo.",
                      ]}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button asChild variant="outline">
                        <Link to="/regras">
                          <ShieldCheck /> Ler regras do servidor
                        </Link>
                      </Button>
                      {settings.discord_url && (
                        <Button asChild variant="outline">
                          <a href={settings.discord_url} target="_blank" rel="noreferrer">
                            Falar com a comunidade <ExternalLink />
                          </a>
                        </Button>
                      )}
                    </div>
                  </>
                )}
                {step === 4 && (
                  <>
                    <StepsList
                      items={[
                        "Na primeira conexão bem-sucedida, escolha a região de início disponível, profissão, características e aparência do personagem.",
                        "Conclua a criação e entre no mundo. Leia as regras antes de explorar e jogar com amigos.",
                        "Para consultar seu histórico, entre neste portal pelo Google. Abra Minha área e vincule sua Steam usando a mesma conta utilizada para jogar.",
                        "Volte à sua ficha após jogar. Os dados aparecem conforme o servidor os registra e o portal os coleta.",
                      ]}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button asChild>
                        <Link to="/meu-jogo">
                          <UserRound /> Minha área do sobrevivente
                        </Link>
                      </Button>
                      <Button asChild variant="outline">
                        <Link to="/regras">Ler regras</Link>
                      </Button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {SURVIVAL.map(([title, body]) => (
                        <div key={title} className="border border-border bg-background/40 p-3">
                          <p className="font-semibold text-sm">{title}</p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {body}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {showNote && (
                  <div className="border border-border bg-background/40 p-4">
                    <p className="field-label text-alert">Orientação da administração</p>
                    <p className="mt-2 font-semibold">{note.title}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                      {note.body}
                    </p>
                    {note.image_url && (
                      <img
                        src={note.image_url}
                        alt={note.image_alt}
                        loading="lazy"
                        className="mt-3 max-h-80 w-full object-contain"
                      />
                    )}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-4 sm:px-7">
                <Button
                  variant="outline"
                  disabled={step === 0}
                  onClick={() => navigateStep(step - 1)}
                >
                  <ArrowLeft /> Anterior
                </Button>
                {step === 4 && done.includes(4) ? (
                  <Button variant="secondary" asChild>
                    <Link to="/meu-jogo">
                      <Check /> Abrir minha ficha
                    </Link>
                  </Button>
                ) : (
                  <Button onClick={markAndAdvance}>
                    {step === 4 ? "Concluir tutorial" : "Concluir e avançar"}
                    {step === 4 ? <Check /> : <ArrowRight />}
                  </Button>
                )}
              </div>
            </section>
            {done.length === STEPS.length && (
              <div
                role="status"
                className="flex items-center gap-3 border border-ops/60 bg-ops/10 p-4 text-sm"
              >
                <Check className="size-5 shrink-0 text-ops" /> Tutorial concluído! A conexão é
                confirmada dentro do jogo.
              </div>
            )}
            <section className="panel p-5 sm:p-6">
              <PreparationChecklist />
            </section>
            <section className="panel p-5 sm:p-6" aria-labelledby="duvidas">
              <h2 id="duvidas" className="flex items-center gap-2 text-xl font-semibold">
                <CircleHelp className="size-5 text-alert" /> Está com dificuldade?
              </h2>
              <div className="mt-4 divide-y divide-border">
                {FAQ.map(([q, a]) => (
                  <details key={q} className="group py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium hover:text-ops">
                      {q}
                      <ChevronRight className="size-4 shrink-0 text-ops transition-transform group-open:rotate-90" />
                    </summary>
                    <p className="mt-3 pr-5 text-sm leading-relaxed text-muted-foreground">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
