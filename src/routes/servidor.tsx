import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader, RouteError, RouteNotFound } from "@/components/RouteStates";
import { ServerPanel } from "@/components/ServerPanel";
import { portalQuery } from "@/lib/portal.queries";

export const Route = createFileRoute("/servidor")({
  loader: ({ context }) => context.queryClient.ensureQueryData(portalQuery),
  head: () => ({
    meta: [
      { title: "Central de Operações — Carcará do Sertão" },
      {
        name: "description",
        content:
          "Versão, capacidade e manutenções do servidor Carcará do Sertão de Project Zomboid.",
      },
      { property: "og:title", content: "Central de Operações — Carcará do Sertão" },
      {
        property: "og:description",
        content: "Acompanhe o servidor Carcará do Sertão: versão, ocupação e manutenções.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Servidor,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const STATES = [
  ["bg-ops", "Online"],
  ["bg-alert", "Inicializando"],
  ["bg-alert", "Manutenção programada"],
  ["bg-destructive", "Offline"],
  ["bg-foreground", "Evento especial"],
  ["border border-muted-foreground", "Comunicação indisponível"],
] as const;

const KIND: Record<string, string> = { programada: "Programada", emergencial: "Emergencial" };
const STATUS: Record<string, string> = { agendada: "Agendada", em_andamento: "Em andamento" };

function Servidor() {
  const { data: portal } = useSuspenseQuery(portalQuery);
  const { settings, maintenances } = portal;
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("pt-BR", {
      timeZone: settings.timezone,
      dateStyle: "short",
      timeStyle: "short",
    });

  const rows: [string, string][] = [
    ["Nome do servidor", settings.server_name],
    ["Jogo", settings.game],
    ["Versão", settings.build],
    ["Capacidade", `${settings.max_players} vagas configuradas (sem teste de carga)`],
    ["Endereço", settings.server_address ?? "Ainda não divulgado pela administração"],
    ["Porta de conexão", String(settings.steam_port)],
    ["Porta UDP", String(settings.udp_port)],
    ["Fuso horário", settings.timezone],
  ];

  return (
    <>
      <PageHeader code="Setor 02 · Monitoramento" title="Central de Operações">
        Consulte a conexão e os jogadores online. A ocupação depende de uma resposta recente do
        servidor.
      </PageHeader>
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-12">
        <ServerPanel portal={portal} />
        <Link to="/jogar" className="inline-flex border border-ops bg-olive px-5 py-3 font-semibold text-foreground hover:border-foreground">Como entrar no servidor — tutorial completo</Link>

        <div className="grid gap-8 lg:grid-cols-2">
          <section className="panel" aria-labelledby="ficha">
            <h2 id="ficha" className="border-b border-border px-4 py-3 text-lg font-semibold">
              Ficha do servidor
            </h2>
            <dl>
              {rows.map(([k, v]) => (
                <div
                  key={k}
                  className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 border-b border-border px-4 py-3 last:border-b-0"
                >
                  <dt className="field-label self-center">{k}</dt>
                  <dd className="min-w-0 break-words font-mono text-sm">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="panel" aria-labelledby="estados">
            <h2 id="estados" className="border-b border-border px-4 py-3 text-lg font-semibold">
              Estados possíveis
            </h2>
            <ul className="space-y-3 p-4">
              {STATES.map(([color, label]) => (
                <li key={label} className="flex items-center gap-3 text-sm">
                  <span className={`size-3 shrink-0 rounded-full ${color}`} aria-hidden="true" />{" "}
                  {label}
                </li>
              ))}
            </ul>
            <p className="border-t border-border p-4 text-sm text-muted-foreground">
              O painel local mostra leituras recentes do jogo. O histórico de disponibilidade e de
              ocupação ainda está em preparação. Ausência de resposta não comprova que o servidor
              esteja desligado.
            </p>
          </section>
        </div>

        <section aria-labelledby="manutencoes">
          <h2 id="manutencoes" className="text-3xl font-bold">
            Manutenções
          </h2>
          {maintenances.length === 0 ? (
            <p className="panel mt-6 p-6 text-muted-foreground">Nenhuma manutenção programada.</p>
          ) : (
            <ul className="mt-6 space-y-3">
              {maintenances.map((m) => (
                <li key={m.id} className="panel p-5">
                  <p className="field-label text-alert">
                    {KIND[m.kind] ?? m.kind} · {STATUS[m.status] ?? m.status}
                  </p>
                  <h3 className="mt-1 text-xl font-semibold">{m.title}</h3>
                  {m.reason && <p className="mt-1 text-sm text-muted-foreground">{m.reason}</p>}
                  <p className="mt-2 font-mono text-xs text-muted-foreground">
                    Início: {fmt(m.starts_at)}
                    {m.expected_return_at
                      ? ` · Previsão de retorno: ${fmt(m.expected_return_at)}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
