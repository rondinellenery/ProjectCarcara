import { Career, type CareerData } from "./Career";
import type { DirectoryMember } from "@/lib/local";
import { matchesFriendName } from "@/lib/friend-search";
import "./career.css";
import { useEffect, useState, useRef } from "react";
import {
  BookOpen,
  Users,
  ShieldCheck,
  ArrowUpRight,
  CircleUserRound,
  NotebookPen,
  RefreshCw,
  Check,
  Radio,
  X,
  Trash2,
  Pencil,
  Settings2,
  HeartPulse,
  Fingerprint,
  Clock3,
  Activity,
  Search,
  UserPlus,
  ArrowRight,
  ChevronDown,
  LockKeyhole,
} from "lucide-react";
import banner from "@/assets/carcara-sertao.jpg";
import "./survivor.css";
type Player = { username: string; character: string | null; dead: boolean | null };
type Entry = { id: number; body: string; at: number; actor?: string | null };
export type Sheet = {
  diagnostic?: string[];
  career?: CareerData;
  ending?: string;
  created?: number;
  players?: Player[] | null;
  history?: { at: number; players: Player[] }[];
  journal: Entry[];
  url?: string;
};
export type RequestData = {
  action:
    | "showArea"
    | "hideArea"
    | "publish"
    | "private"
    | "link"
    | "unlink"
    | "add"
    | "edit"
    | "remove"
    | "read";
  id?: number;
  note?: string;
  actor?: string;
};
type Card = { id: string; nick: string; stage: string; skill: string };
type Pair = { sender: string; recipient: string; accepted: boolean };
type Props = {
  uid: string;
  email: string;
  admin: boolean;
  profile: { created_at: string; nickname: string } | undefined;
  data: Sheet | undefined;
  friends: Pair[] | undefined;
  cards: Card[] | undefined;
  directory?: DirectoryMember[];
  status: string | null;
  busy: boolean;
  loading: boolean;
  error: string | undefined;
  socialError: boolean;
  refresh: () => void;
  save: (r: RequestData) => Promise<boolean>;
  social: (a: "accept" | "invite" | "share" | "hide" | "remove", c: Card) => Promise<boolean>;
  preview?: boolean;
};
export const actorKey = (p: Player) => JSON.stringify([p.username, p.character]);
const label = (p: Player) => p.character || p.username || "Sem nome";
function actorName(value: string) {
  try {
    const [user, char] = JSON.parse(value);
    return char || user;
  } catch {
    return "Personagem arquivado";
  }
}
const date = (t: number) =>
  new Date(t).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/Fortaleza",
  });
const time = (t: number) =>
  new Date(t).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Fortaleza",
  });
const life = (p: Player) => (p.dead === null ? "Sem leitura" : p.dead ? "Morto" : "Vivo");
export function events(history: NonNullable<Sheet["history"]>) {
  return history.flatMap((h, i) =>
    h.players.flatMap((p) => {
      const prev = history[i + 1]?.players.find((prev) => actorKey(prev) === actorKey(p));
      if (prev && prev.dead === p.dead) return [];
      const what = prev
        ? p.dead === true
          ? "Morte registrada"
          : p.dead === false
            ? "Registrado como vivo"
            : "Estado indisponível"
        : "Primeiro registro visível · " + life(p);
      return [{ at: h.at, actor: actorKey(p), name: label(p), what, dead: p.dead }];
    }),
  );
}
function Emblem({ p }: { p: Player }) {
  const initials = label(p)
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
  return (
    <span className="seal" aria-hidden="true">
      <svg viewBox="0 0 84 94" fill="none" stroke="currentColor">
        <path fill="currentColor" fillOpacity=".09" d="M42 2 80 15v38q0 18-38 38Q4 71 4 53V15Z" />
        <path d="M42 8 74 19v34q0 14-32 31Q10 67 10 53V19Z" strokeDasharray="2 2" />
        <path strokeWidth="2" d="M21 30h11m20 0h11M25 60l17 9 17-9m-26 9 9 5 9-5" />
        <path fill="currentColor" d="m42 16 2 5 5 1-4 4 1 5-4-3-4 3 1-5-4-4 5-1Z" />
      </svg>
      <strong>{initials}</strong>
    </span>
  );
}
export function Survivor(props: Props) {
  const { data, uid, save, busy, refresh, profile, preview } = props;
  const [actor, select] = useState("");
  const [text, write] = useState("");
  const [target, assign] = useState("");
  const [editing, edit] = useState<number | null>(null);
  const [settings, toggle] = useState(false);
  const [notice, say] = useState("");
  const [more, expand] = useState(false);
  const [allNotes, showNotes] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const players = data?.players;
  const journal = data?.journal ?? [];
  const history = data?.history ?? [];
  const options = new Map<string, string>();
  for (const p of [...(players ?? []), ...history.flatMap((h) => h.players)])
    options.set(actorKey(p), label(p) + " · " + p.username);
  for (const n of journal)
    if (n.actor && !options.has(n.actor)) options.set(n.actor, actorName(n.actor));
  const notes = journal.filter((n) => !actor || n.actor === actor);
  const logs = events(history).filter((e) => !actor || actor === e.actor);
  const count = props.friends?.filter((f) => f.accepted).length;
  const alive = players?.filter((p) => p.dead === false).length;
  const known = players?.filter((p) => p.dead !== null).length;
  const pick = (id: string) => {
    select(id);
    expand(false);
    showNotes(false);
    if (!text && !editing) assign(id);
  };
  const focus = () => {
    field.current?.focus();
    field.current?.scrollIntoView({ block: "center" });
  };
  const clear = () => {
    write("");
    assign(actor);
    edit(null);
  };
  const name = props.cards?.find((c) => c.id === uid)?.nick || profile?.nickname;
  useEffect(() => {
    if (location.hash === "#amigos") document.getElementById("amigos")?.scrollIntoView();
  }, []);
  return (
    <div className="surv">
      {data?.diagnostic && (
        <section className="sv-box">
          <h2>Conexão com o jogo</h2>
          {data.diagnostic.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      )}
      {data?.career && (
        <Career
          uid={uid}
          nick={name || "Sobrevivente"}
          card={!!props.cards?.some((c) => c.id === uid)}
          friends={(props.friends || [])
            .filter((f) => f.accepted)
            .map((f) => (f.sender === uid ? f.recipient : f.sender))}
          data={data.career}
          shareArea={data.career.privateOnly ? undefined : (enabled) => void save({ action: enabled ? "showArea" : "hideArea" })}
          share={(enabled) => void save({ action: enabled ? "publish" : "private" })}
        />
      )}
      <header className={data?.career ? "sv-box" : "sv-banner"}>
        {!data?.career && <img className="sv-landscape" src={banner} alt="" />}
        <div className="sv-tag">
          <Radio /> Carcarás do Sertão <i /> Principal
        </div>
        <h1>{data?.career ? "Diário e comunidade" : "Área do sobrevivente"}</h1>
        <div className="sv-tags">
          <span>
            <Fingerprint />
            {name || "Ficha pessoal"}
          </span>
          {data?.ending && (
            <span>
              <ShieldCheck />
              Steam verificada · ••••{data.ending}
            </span>
          )}
        </div>
        <div className="sv-actions">
          <button className="sv-btn gold" onClick={focus}>
            <NotebookPen />
            Escrever no diário
          </button>
          {!preview && (
            <>
              <button className="sv-btn" disabled={props.loading} onClick={refresh}>
                <RefreshCw size={15} />
                {props.loading ? "Consultando…" : "Atualizar"}
              </button>
              <button
                className="sv-btn"
                aria-label="Configurações da conta"
                aria-expanded={settings}
                onClick={() => toggle(!settings)}
              >
                <Settings2 />
              </button>
            </>
          )}
        </div>
      </header>
      {settings && (
        <div className="sv-box sv-account">
          <div>
            <b>{props.email}</b>
            <p>
              {props.admin ? "Administração" : "Jogador"}{" "}
              {profile && " · Cadastro em " + date(Date.parse(profile.created_at))}
            </p>
          </div>
          {data?.ending && (
            <button
              className="sv-btn"
              disabled={busy}
              onClick={async () => {
                if (
                  confirm(
                    "Desvincular a Steam e apagar as leituras do histórico? As notas serão mantidas.",
                  )
                ) {
                  if (await save({ action: "unlink" })) {
                    pick("");
                    toggle(false);
                  }
                }
              }}
            >
              Desvincular Steam
            </button>
          )}
        </div>
      )}
      {props.status && (
        <div role="status" className="sv-message">
          {props.status === "ok"
            ? "Vínculo Steam confirmado."
            : props.status === "conflito"
              ? "Esta conta já possui um vínculo."
              : "A Steam não confirmou o vínculo. Tente novamente."}
        </div>
      )}
      {props.error && (
        <div role="alert" className="sv-message">
          {props.error}
        </div>
      )}
      {data && !data.ending && (
        <div className="sv-box sv-account">
          <p>Vincule a Steam uma vez para localizar seus personagens no Carcaras70.</p>
          <button disabled={busy} className="sv-btn gold" onClick={() => save({ action: "link" })}>
            Vincular Steam <ArrowUpRight />
          </button>
        </div>
      )}
      <nav className="sv-totals" aria-label="Atalhos da ficha">
        {(
          [
            [CircleUserRound, "Personagens", players?.length, "personagens"],
            [HeartPulse, "Vivos", known === players?.length ? alive : undefined, "personagens"],
            [Users, "Amigos", count, "amigos"],
            [BookOpen, "Notas", data ? journal.length : undefined, "diario"],
          ] as const
        ).map(([Icon, title, n, id]) => (
          <a href={"#" + id} key={title}>
            <Icon />
            <strong>{n ?? "0*"}</strong>
            <span>{title}</span>
          </a>
        ))}
      </nav>
      <div className="sv-main">
        <div className="sv-col">
          <section id="personagens">
            <div className="sv-title">
              <h2>Meus personagens</h2>
              <button className={"sv-small " + (!actor ? "on" : "")} onClick={() => pick("")}>
                Todos
              </button>
            </div>
            {players?.length ? (
              <div className="sv-roster">
                {players.map((p, i) => {
                  const k = actorKey(p);
                  return (
                    <button
                      key={k + i}
                      aria-pressed={actor === k}
                      className={
                        "sv-card " + (p.dead === false ? "live" : p.dead ? "dead" : "unknown")
                      }
                      onClick={() => pick(k === actor ? "" : k)}
                    >
                      <Emblem p={p} />
                      <span className="sv-info">
                        <span className="sv-state">
                          <i />
                          {life(p)}
                        </span>
                        <strong>{label(p)}</strong>
                        <small>{p.username}</small>
                      </span>
                      <ArrowRight className="sv-arrow" />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="sv-box">
                <p>
                  {!data
                    ? "Aguardando a ficha…"
                    : !data.ending
                      ? "Aguardando vínculo Steam."
                      : players == null
                        ? "O salvamento do mundo está indisponível. O histórico anterior continua abaixo."
                        : "Nenhum personagem encontrado para essa Steam."}
                </p>
              </div>
            )}
            <p className="sv-help">
              Estado do último salvamento. Um personagem vivo pode estar desconectado.
            </p>
          </section>
          <section className="sv-box" id="historico">
            <div className="sv-title">
              <h2>
                <Activity />
                Histórico
              </h2>
              <span className="sv-kicker">Servidor</span>
            </div>
            {options.size > 0 && (
              <select
                aria-label="Filtrar histórico e diário"
                className="sv-select"
                value={actor}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">Todos os personagens</option>
                {Array.from(options, ([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            )}
            <div className="sv-line">
              {logs.slice(0, more ? undefined : 5).map((e, i) => (
                <div className="sv-event" key={i}>
                  <i className={e.dead ? "fallen" : ""} />
                  <div>
                    <b>{e.name}</b>
                    <p>{e.what}</p>
                  </div>
                  <time>
                    {date(e.at)}
                    <br />
                    {time(e.at)}
                  </time>
                </div>
              ))}
            </div>
            {!logs.length && <p>Nenhuma mudança observada para esta seleção.</p>}
            {logs.length > 5 && (
              <button className="sv-link" onClick={() => expand(!more)}>
                {more ? "Mostrar menos" : "Mostrar mais"}
              </button>
            )}
            <p className="sv-help">
              <Clock3 />
              Horário da leitura. O portal compara os salvamentos enquanto a área está aberta.
            </p>
          </section>
          <Community {...props} />
        </div>
        <aside className="sv-col">
          <section className="sv-box sv-diary" id="diario">
            <div className="sv-title">
              <h2>
                <BookOpen />
                Diário de campo
              </h2>
              <span className="sv-kicker">
                <LockKeyhole />
                Privado
              </span>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!text.trim() || busy) return;
                const ok = await save({
                  action: editing === null ? "add" : "edit",
                  ...(editing === null ? {} : { id: editing }),
                  note: text,
                  actor: target,
                });
                if (ok) {
                  say(editing ? "Anotação atualizada." : "Anotação salva.");
                  select(target);
                  clear();
                  assign(target);
                }
              }}
            >
              <label htmlFor="sv-target">Registrar em</label>
              <select
                id="sv-target"
                className="sv-select"
                disabled={busy}
                value={target}
                onChange={(e) => assign(e.target.value)}
              >
                <option value="">Diário geral</option>
                {Array.from(options, ([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <textarea
                ref={field}
                disabled={busy}
                aria-label="Texto da anotação"
                value={text}
                placeholder="O que aconteceu na última partida?"
                maxLength={600}
                onChange={(e) => {
                  write(e.target.value);
                  say("");
                }}
              />
              <div className="sv-actions">
                <button className="sv-btn gold" disabled={!data || !text.trim() || busy}>
                  <Check />
                  {editing ? "Salvar edição" : "Salvar nota"}
                </button>
                {editing && (
                  <button type="button" className="sv-link" onClick={clear}>
                    Cancelar
                  </button>
                )}
                <small>{text.length}/600</small>
              </div>
            </form>
            <span role="status" className="sv-notice">
              {notice}
            </span>
            <div className="sv-title">
              <h3>{actor ? actorName(actor) : "Últimas notas"}</h3>
              <span className="sv-kicker">{notes.length}</span>
            </div>
            {!notes.length && (
              <p>
                {actor
                  ? "Ainda não há notas deste personagem. Selecione Todos para ver o diário geral."
                  : "Sua primeira anotação aparecerá aqui."}
              </p>
            )}
            {notes.slice(0, allNotes ? undefined : 5).map((n) => (
              <article className="sv-note" key={n.id}>
                <div className="sv-actions">
                  <time>
                    {date(n.at)} · {time(n.at)}
                  </time>
                  <button
                    aria-label="Editar anotação"
                    disabled={busy}
                    onClick={() => {
                      if (text && !confirm("Substituir o rascunho atual?")) return;
                      edit(n.id);
                      write(n.body);
                      assign(n.actor || "");
                      say("");
                      focus();
                    }}
                  >
                    <Pencil />
                  </button>
                  <button
                    disabled={busy}
                    aria-label="Apagar anotação"
                    onClick={async () => {
                      if (
                        confirm("Apagar esta anotação?") &&
                        (await save({ action: "remove", id: n.id }))
                      ) {
                        if (editing === n.id) clear();
                        say("Anotação apagada.");
                      }
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
                <b>{n.actor ? actorName(n.actor) : "Geral"}</b>
                <p>{n.body}</p>
              </article>
            ))}
            {notes.length > 5 && (
              <button className="sv-link" onClick={() => showNotes(!allNotes)}>
                {allNotes ? "Mostrar menos" : "Ver mais notas"}
              </button>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
function Community({ uid, cards, friends, social, socialError, preview, directory, data }: Props) {
  const [query, setQuery] = useState(() => typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("amigo") || "");
  const [discover, show] = useState(() => typeof window !== "undefined" && (window.location.hash === "#amigos" || new URLSearchParams(window.location.search).has("amigo")));
  const [busy, lock] = useState(false);
  const [edit, setEdit] = useState(false);
  const me = cards?.find((c) => c.id === uid);
  const pair = (id: string) => friends?.find((f) => f.sender === id || f.recipient === id);
  const eligible = !!me || !!data?.ending;
  const pending = (id: string | null) => !!id && pair(id)?.recipient === uid && !pair(id)?.accepted;
  const source: DirectoryMember[] = directory ?? (cards || []).map(c => ({ ...c, key:c.id, aliases:[], online:false, publicCard:true }));
  const rows = source
    .filter(c => c.id !== uid && (discover || (c.id && pair(c.id))) &&
      matchesFriendName(query,c.nick,c.aliases))
    .sort((a,b) => Number(pending(b.id))-Number(pending(a.id)) || Number(b.online)-Number(a.online) || a.nick.localeCompare(b.nick,"pt-BR"));
  async function act(action: Parameters<Props["social"]>[0], c: Card) {
    lock(true);
    try {
      if (await social(action, c)) setEdit(false);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="sv-box" id="amigos">
      <div className="sv-title">
        <h2>
          <Users />
          Amigos
        </h2>
        {!preview && (
          <button
            className="sv-link"
            onClick={() => {
              show(!discover);
              setQuery("");
            }}
          >
            {discover ? <X /> : <UserPlus />}
            {discover ? "Voltar" : "Encontrar"}
          </button>
        )}
      </div>
      {preview ? (
        <p>Amizades e pedidos aparecem aqui quando você abre o portal com sua conta.</p>
      ) : socialError ? (
        <p>Não foi possível carregar a comunidade.</p>
      ) : !cards || !friends ? (
        <p>Carregando amizades…</p>
      ) : (
        <>
          <button className="sv-link" onClick={() => setEdit(!edit)}>
            {me ? "Editar cartão público" : "Criar cartão público (opcional)"} <ChevronDown />
          </button>
          {edit && (
            <form
              className="sv-public"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                void act("share", {
                  id: uid,
                  nick: String(d.get("nick")).trim(),
                  stage: String(d.get("stage")),
                  skill: String(d.get("skill")).trim(),
                });
              }}
            >
              <p>
                Cartão opcional para outros membros. Nomes online verificados podem ser encontrados mesmo sem cartão. Seus dados de personagem e diário continuam privados.
              </p>
              <label>
                Apelido público
                <input required minLength={2} maxLength={32} name="nick" defaultValue={me?.nick} />
              </label>
              <label>
                Experiência declarada
                <select name="stage" defaultValue={me?.stage}>
                  {["Iniciante", "Intermediário", "Avançado"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Especialidade
                <input maxLength={80} name="skill" defaultValue={me?.skill} />
              </label>
              <div className="sv-actions">
                <button className="sv-btn" disabled={busy}>
                  {me ? "Salvar" : "Publicar cartão"}
                </button>
                {me && (
                  <button
                    type="button"
                    className="sv-link"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Remover o cartão público, os pedidos e as amizades?"))
                        void act("hide", me);
                    }}
                  >
                    Remover cartão
                  </button>
                )}
              </div>
            </form>
          )}
          <label className="sv-search">
            <Search aria-hidden="true" />
            <input
              aria-label="Buscar jogador pelo nome"
              placeholder="Buscar nome do jogo ou apelido (ex.: Joy)"
              value={query}
              onChange={(e) => { setQuery(e.target.value); show(true); }}
            />
            {query && <button type="button" className="sv-link" aria-label="Limpar busca" onClick={() => setQuery("")}><X /></button>}
          </label>
          {discover && <p className="sv-help">{rows.length} resultado(s) · Jogadores online e offline que já passaram pelo servidor. Escolha o nome para enviar um pedido, mesmo que esteja offline.</p>}
          {discover && !eligible && <p className="sv-help">Vincule sua Steam na área do sobrevivente ou publique um cartão para enviar pedidos.</p>}
          {!rows?.length && (
            <p className="sv-help">
              {discover
                ? "Nenhum jogador encontrado. Tente apenas uma parte do nome."
                : "Ainda não há amigos ou pedidos. Use Encontrar ou digite um nome."}
            </p>
          )}
          {rows?.map((c) => {
            const f = c.id ? pair(c.id) : undefined;
            const target: Card | null = c.id ? {id:c.id,nick:c.nick,stage:c.stage,skill:c.skill} : null;
            return (
              <div className="sv-member" key={c.key}>
                <div>
                  <b>{c.nick}</b>
                  {c.online ? <small className="sv-online">● Online no jogo</small> : <small className="sv-offline">{c.presenceKnown ? "● Offline" : "Status do jogo não confirmado"}</small>}
                  {c.aliases.filter(n=>n!==c.nick).length>0 && <p>No jogo: {c.aliases.filter(n=>n!==c.nick).join(", ")}</p>}
                  {(c.stage || c.skill) && <p>{[c.stage,c.skill].filter(Boolean).join(" · ")}</p>}
                </div>
                {!target ? (
                  <small className="sv-help">Aguardando vínculo Steam no portal</small>
                ) : !f ? (
                  <button className="sv-btn" disabled={busy || !eligible} onClick={() => act("invite", target)}>
                    <UserPlus /> Adicionar
                  </button>
                ) : (
                  <>
                    {f.accepted ? (
                      <span>Amigo</span>
                    ) : f.sender === uid ? (
                      <span>Enviado</span>
                    ) : (
                      <button
                        className="sv-btn gold"
                        disabled={busy}
                        onClick={() => act("accept", target)}
                      >
                        Aceitar
                      </button>
                    )}
                    <button
                      className="sv-link"
                      disabled={busy}
                      onClick={() => {
                        if (!f.accepted || confirm("Desfazer amizade?")) void act("remove", target);
                      }}
                    >
                      {f.accepted ? "Desfazer" : f.sender === uid ? "Cancelar" : "Recusar"}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
