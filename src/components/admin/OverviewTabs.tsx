import { useQuery } from "@tanstack/react-query";
import { store } from "@/lib/local";
import { ListState, fmtDateTime } from "./shared";

async function count(table: "profiles" | "news" | "maintenances", filter?: [string, string | boolean]) {
  let q = store.from(table).select("id", { count: "exact", head: true });
  if (filter) q = q.eq(filter[0], filter[1]);
  const { count: n, error } = await q;
  if (error) throw error;
  return n ?? 0;
}

export function DashboardTab() {
  const stats = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 86400000).toISOString();
      const [users, published, drafts, scheduled, recent] = await Promise.all([
        count("profiles"),
        count("news", ["published", true]),
        count("news", ["published", false]),
        count("maintenances", ["status", "agendada"]),
        store.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", since),
      ]);
      if (recent.error) throw recent.error;
      return { users, published, drafts, scheduled, recent: recent.count ?? 0 };
    },
  });
  const s = stats.data;
  const cards: [string, string, string?][] = s
    ? [
        ["Usuários cadastrados", String(s.users)],
        ["Novos cadastros (7 dias)", String(s.recent)],
        ["Notícias publicadas", String(s.published)],
        ["Rascunhos de notícia", String(s.drafts)],
        ["Manutenções agendadas", String(s.scheduled)],
        ["Jogadores online", "—", "Aguardando a Fase 2"],
        ["Saúde da integração", "Pendente", "Ponte de leitura não instalada"],
      ]
    : [];
  return (
    <ListState loading={stats.isLoading} error={stats.isError} empty={false} retry={() => void stats.refetch()}>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([label, value, note]) => (
          <li key={label} className="panel p-4">
            <p className="field-label">{label}</p>
            <p className="mt-1 font-display text-3xl">{value}</p>
            {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">
        Eventos, missões, chamados e promoções entram neste painel quando as fases 3 e 4 forem construídas.
      </p>
    </ListState>
  );
}

const ACTION: Record<string, string> = { INSERT: "Criou", UPDATE: "Alterou", DELETE: "Excluiu" };
const ENTITY: Record<string, string> = {
  server_settings: "configurações",
  server_mods: "mod",
  news: "notícia",
  maintenances: "manutenção",
  user_roles: "nível de acesso",
};

export function AuditTab() {
  const logs = useQuery({
    queryKey: ["admin", "audit"],
    queryFn: async () => {
      const { data, error } = await store.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      const ids = [...new Set(data.map((l) => l.actor_id).filter((x): x is string => !!x))];
      const { data: names } = ids.length ? await store.from("profiles").select("id, nickname").in("id", ids) : { data: [] };
      const byId = new Map((names ?? []).map((n) => [n.id, n.nickname]));
      return data.map((l) => ({ ...l, actor: l.actor_id ? (byId.get(l.actor_id) ?? "Conta removida") : "Sistema" }));
    },
  });
  return (
    <ListState loading={logs.isLoading} error={logs.isError} empty={logs.data?.length === 0 && "Nenhuma ação administrativa registrada ainda."} retry={() => void logs.refetch()}>
      <ul className="panel divide-y divide-border">
        {logs.data?.map((l) => (
          <li key={l.id} className="grid gap-1 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <p className="min-w-0 text-sm">
              <span className="font-display uppercase text-ops">{l.actor}</span> · {ACTION[l.action] ?? l.action} {ENTITY[l.entity] ?? l.entity}
              {l.summary ? `: ${l.summary}` : ""}
            </p>
            <p className="font-mono text-xs text-muted-foreground">{fmtDateTime(l.created_at)}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">Últimas 100 ações.</p>
    </ListState>
  );
}
