import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowUpRight,
  Clock,
  Puzzle,
  Radio,
  UserRound,
  Users,
  UserPlus,
} from "lucide-react";
import { freshReading } from "@/lib/live-status";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useNow } from "@/hooks/use-now";
import type { Portal } from "@/lib/portal.queries";
import { occupancyLevel, type OccupancyLevel } from "@/lib/schedule";

const BAR_COLOR: Record<OccupancyLevel, string> = {
  green: "bg-ops",
  yellow: "bg-alert",
  red: "bg-destructive",
  full: "bg-destructive",
};

/** Occupancy bar. `players` is null until the Rondi42 Bridge reports a real reading. */
export function OccupancyBar({
  players,
  maxPlayers,
}: {
  players: number | null;
  maxPlayers: number;
}) {
  if (players === null) {
    return (
      <div>
        <div className="h-3 border border-dashed border-border" aria-hidden="true" />
        <p className="mt-2 font-mono text-xs text-muted-foreground">
          Ocupação indisponível: aguardando a telemetria do servidor.
        </p>
      </div>
    );
  }
  const level = occupancyLevel(players, maxPlayers);
  const pct = Math.min(100, Math.round((players / maxPlayers) * 100));
  return (
    <div>
      <div
        className="h-3 border border-border bg-muted"
        role="progressbar"
        aria-valuenow={Math.min(players, maxPlayers)}
        aria-valuemin={0}
        aria-valuemax={maxPlayers}
        aria-label="Ocupação do servidor"
      >
        <div
          className={cn("h-full transition-all", BAR_COLOR[level])}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 font-mono text-xs text-muted-foreground">
        {level === "full" ? "Servidor lotado" : `${pct}% das vagas ocupadas`}
      </p>
    </div>
  );
}

function Metric({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="min-w-0 rounded-sm border border-border bg-background/40 p-3 sm:p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums leading-none">{value}</p>
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

export function ServerPanel({ portal }: { portal: Portal }) {
  const { settings, maintenances } = portal;
  const now = useNow();
  const status = useQuery({
    queryKey: ["carcara-local"],
    enabled: !!now,
    refetchInterval: 15000,
    retry: false,
    queryFn: async () => {
      const res = await fetch("/api/carcara-local", {
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) throw new Error("Consulta do servidor indisponível");
      const data = (await res.json()) as { port: number; reading: unknown; readingAgeMs?: number | null };
      // A idade reportada pelo portal é independente do fuso/relógio do navegador.
      if (data.reading && typeof data.reading === "object" &&
          typeof data.readingAgeMs === "number" &&
          Number.isFinite(data.readingAgeMs) && data.readingAgeMs >= 0) {
        data.reading = { ...data.reading, at: Date.now() - data.readingAgeMs };
      }
      return data;
    },
  });
  const live = status.isError ? null : freshReading(status.data?.reading, now?.getTime() ?? null);
  const capacity = live?.max ?? settings.max_players;
  const running = maintenances.find((m) => m.status === "em_andamento");
  const next = maintenances.find((m) => m.status === "agendada");
  const state = running ? "Manutenção" : live ? "Online" : "Sem comunicação";
  const updated = live
    ? new Date(live.at).toLocaleTimeString("pt-BR", { timeZone: settings.timezone })
    : null;
  const nextMaintenance = running
    ? "Em andamento"
    : next
      ? new Date(next.starts_at).toLocaleString("pt-BR", {
          timeZone: settings.timezone,
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Nenhuma programada";

  return (
    <div className="space-y-4">
      <div className="grid items-start gap-4 lg:grid-cols-[1.15fr_1fr]">
        <section className="panel min-w-0 rounded-sm" aria-labelledby="painel-titulo">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
            <h2 id="painel-titulo" className="flex items-center gap-2 text-lg font-semibold">
              <Radio className="size-5 text-ops" aria-hidden="true" /> Painel do servidor
            </h2>
            <span
              className={cn(
                "inline-flex items-center gap-2 rounded-sm border px-3 py-1 text-xs font-semibold",
                running
                  ? "border-alert/50 bg-alert/10 text-alert"
                  : live
                    ? "border-ops/50 bg-ops/10 text-ops"
                    : "border-border bg-muted/50 text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  running ? "bg-alert" : live ? "bg-ops" : "border border-current",
                )}
                aria-hidden="true"
              />
              {state}
            </span>
          </div>
          <div className="space-y-4 p-4">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Metric
                label="Jogadores"
                value={
                  <>
                    {live?.players ?? "—"}
                    <span className="text-lg text-muted-foreground">/{capacity}</span>
                  </>
                }
                note={live?.names ? "Console" : live ? "Steam" : "Sem leitura"}
              />
              <Metric
                label="Vagas livres"
                value={live ? Math.max(0, capacity - live.players) : "—"}
                note={live ? "Estimativa" : "Não confirmadas"}
              />
              <Metric
                label="Versão"
                value={<span className="break-words text-xl sm:text-2xl">{settings.build}</span>}
                note="Configurada"
              />
            </div>
            <OccupancyBar players={live?.players ?? null} maxPlayers={capacity} />
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <Activity className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {live
                ? live.names
                  ? "Leitura do console local · atualização a cada 30 s."
                  : "Leitura Steam · pode não incluir todos os administradores."
                : !import.meta.env.DEV
                  ? "Aguardando integração externa com o jogo."
                  : status.isFetching
                    ? "Consultando o servidor neste computador…"
                    : "Sem resposta recente do servidor. Isso não confirma que ele esteja offline."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
            <div>
              <span className="flex items-center gap-1.5">
                <Clock className="size-3.5" aria-hidden="true" /> Última leitura
              </span>
              <strong className="mt-1 block font-mono font-medium text-foreground">
                {updated ?? "Sem leitura"}
              </strong>
            </div>
            <div>
              <span>Próxima manutenção</span>
              <strong className="mt-1 block font-medium text-foreground">{nextMaintenance}</strong>
            </div>
          </div>
        </section>

        <section className="panel min-w-0 rounded-sm" aria-labelledby="online-titulo">
          <div className="flex items-center justify-between gap-3 border-b border-border p-4">
            <h2 id="online-titulo" className="flex items-center gap-2 text-lg font-semibold">
              <Users className="size-5 text-ops" aria-hidden="true" /> Sobreviventes online
            </h2>
            <span className="font-mono text-sm text-ops">{live?.players ?? "—"}</span>
          </div>
          {live?.names && live.names.length > 0 ? (
            <ul
              className="max-h-56 divide-y divide-border overflow-y-auto px-4"
              aria-label="Jogadores confirmados pelo console"
            >
              {live.names.map((name, i) => (
                <li key={`${name}-${i}`} className="flex min-w-0 items-center gap-3 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-olive/70 text-ops">
                    <UserRound className="size-4" aria-hidden="true" />
                  </span>
                  <a href={`/meu-jogo?amigo=${encodeURIComponent(name)}#amigos`} className="min-w-0 flex-1 break-words font-medium hover:text-ops hover:underline" aria-label={`Encontrar ${name} na área de amigos`}>{name}</a>
                  <a href={`/meu-jogo?amigo=${encodeURIComponent(name)}#amigos`} className="grid size-8 shrink-0 place-items-center rounded border border-ops/40 text-ops hover:bg-ops/20" title="Encontrar jogador" aria-label={`Adicionar ou encontrar ${name}`}><UserPlus className="size-4" aria-hidden="true" /></a>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-ops">
                    <span className="size-1.5 rounded-full bg-ops" aria-hidden="true" /> Online
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex min-h-32 flex-col items-center justify-center gap-2 p-5 text-center">
              <Users className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium">
                {live?.names?.length === 0
                  ? "Nenhum jogador conectado"
                  : "Lista de jogadores indisponível"}
              </p>
              {!live?.names && (
                <p className="max-w-xs text-xs text-muted-foreground">
                  Aguardando leitura do Console Manual para confirmar os nomes.
                </p>
              )}
            </div>
          )}
          <div className="border-t border-border p-4">
            <Link
              to="/jogadores"
              className="flex min-h-10 items-center justify-between gap-3 rounded-sm border border-ops/40 bg-ops/10 px-3 text-sm font-medium text-ops transition-colors hover:bg-ops/20"
            >
              <span className="flex items-center gap-2">
                <UserPlus className="size-4" aria-hidden="true" /> Fichas e amizades
              </span>
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
            <p className="mt-2 text-xs text-muted-foreground">
              Clique no nome ou no ícone de amizade para procurar o jogador no portal.
            </p>
          </div>
        </section>
      </div>

      <section
        id="mods-ativos"
        className="panel scroll-mt-24 rounded-sm p-4"
        aria-labelledby="mods-titulo"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="mods-titulo" className="flex items-center gap-2 text-lg font-semibold">
            <Puzzle className="size-5 text-alert" aria-hidden="true" /> Mods ativos
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            {live?.mods ? `${live.mods.length} confirmados no log` : "Sem confirmação"}
          </span>
        </div>
        {live?.mods?.length ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {live.mods.map((m) => (
              <li
                key={m}
                className="max-w-full break-all rounded-sm border border-border bg-background/50 px-3 py-1.5 text-sm"
              >
                {m}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            {live?.mods
              ? "Nenhum mod identificado no log desta sessão."
              : "A lista depende de uma leitura recente do Console Manual; nenhum catálogo fixo é exibido."}
          </p>
        )}
      </section>
    </div>
  );
}
