import { gameDuration, durationSeconds, quantity, nutrientUnit } from "@/lib/measurements";
import { Region } from "./Region";
import { Career, type CareerData, type Life } from "./Career";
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
type Player = { username: string; character: string | null; dead: boolean | null; id?: string; archived?: boolean; firstSeen?: number; lastSeen?: number };
export type ShareField = "traits" | "progress" | "health" | "nutrition";
export type Sharing = { track?:boolean|undefined; location?:"area"|"exact"|undefined; enabled: boolean; allCharacters: boolean; lifeIds: string[]; fields: ShareField[] };
export type SharedProfile = { nick: string; shared: boolean; lives: Life[]; fields: ShareField[] };
type Entry = { id: number; body: string; at: number; actor?: string | null };
export type Sheet = {
  diagnostic?: string[];
  sharing?: Sharing;
  hiddenPlayers?: Player[];
  sharedProfile?: SharedProfile;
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
    | "read"
    | "hideLife"
    | "restoreLife"
    | "sharing"
    | "visit";
  config?: Sharing;
  target?: string;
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
const life = (p: Player) => (p.dead ? "Morto" : p.archived ? "Arquivado" : p.dead === null ? "Sem leitura" : "Vivo");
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
  const [selectedLifeId, setSelectedLifeId] = useState("");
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
  const alive = players?.filter((p) => p.dead === false && !p.archived).length;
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
      {data?.sharing && !preview && <SharingPanel config={data.sharing} lives={data.career?.lives || []} busy={busy} save={save} />}
      {data?.career && (
        <Career
          tracking={!!data?.sharing?.track}
          activate={async()=>data?.sharing?save({action:"sharing",config:{...data.sharing,track:true}}):false}
          uid={uid}
          nick={name || "Sobrevivente"}
          card={!!props.cards?.some((c) => c.id === uid)}
          friends={(props.friends || [])
            .filter((f) => f.accepted)
            .map((f) => (f.sender === uid ? f.recipient : f.sender))}
          data={data.career}
          selectedLifeId={selectedLifeId}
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
                    "Desvincular a Steam e apagar as fichas e o histórico preservado? O compartilhamento será revogado. As notas serão mantidas.",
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
              <h2>Meus personagens · histórico permanente</h2>
              <button className={"sv-small " + (!actor ? "on" : "")} onClick={() => pick("")}>
                Todos
              </button>
            </div>
            {players?.length ? (
              <div className="sv-roster">
                {players.map((p, i) => {
                  const k = actorKey(p);
                  return (
                    <div className="sv-life-row" key={p.id || k + i}><button
                      aria-pressed={actor === k}
                      className={
                        "sv-card " + (p.dead === false ? "live" : p.dead ? "dead" : "unknown")
                      }
                      onClick={() => { pick(k === actor ? "" : k); if(p.id && data?.career){setSelectedLifeId(p.id);document.getElementById("cr")?.scrollIntoView({behavior:"smooth",block:"start"});} }}
                    >
                      <Emblem p={p} />
                      <span className="sv-info">
                        <span className="sv-state">
                          <i />
                          {life(p)}
                        </span>
                        <strong>{label(p)}</strong>
                        <small>{p.username}{p.archived && " · vida arquivada"}</small>
                      </span>
                      <ArrowRight className="sv-arrow" />
                    </button>
                    {!preview&&p.id&&<button type="button" className="sv-btn sv-trash" aria-label={`Remover ${label(p)} da ficha`} title="Mover para lixeira" disabled={busy} onClick={async()=>{if(confirm("Remover este personagem da ficha e da visualização dos amigos? Pode restaurá-lo na lixeira.")){if(await save({action:"hideLife",target:p.id})){pick("");setSelectedLifeId("");}}}}><Trash2 size={17}/></button>}
                    </div>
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
            {!!data?.hiddenPlayers?.length&&!preview&&<details className="sv-box sv-bin"><summary><Trash2 size={16}/> Lixeira ({data.hiddenPlayers.length})</summary><p className="sv-help">Personagens removidos da ficha e do compartilhamento. Restaure se mudar de ideia.</p>{data.hiddenPlayers.map(p=><div className="sv-member" key={p.id}><b>{label(p)}</b><button className="sv-btn" disabled={busy} onClick={()=>void save({action:"restoreLife",target:p.id})}>Restaurar</button></div>)}</details>}
            <p className="sv-help">
              Cada vida é preservada separadamente. Arquivado não significa necessariamente morto; o estado corresponde à última leitura disponível.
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
              Horário da leitura do coletor. As fichas arquivadas permanecem disponíveis mesmo após a substituição do slot.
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
                      <><span>Amigo</span><a className="sv-btn" href={`/meu-jogo?visita=${encodeURIComponent(target.id)}`}>Visitar ficha <ArrowUpRight size={14} /></a></>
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


const SHARE_FIELDS: {id:ShareField; label:string; description:string}[] = [
  {id:"traits",label:"Características",description:"Profissão e traços identificados"},
  {id:"progress",label:"Carreira e habilidades",description:"XP, níveis, abates, tempo no jogo e tempo real medido"},
  {id:"health",label:"Saúde",description:"Último estado corporal disponível"},
  {id:"nutrition",label:"Nutrição",description:"Peso e nutrientes disponíveis"},
];

function SharingPanel({config,lives,busy,save}:{config:Sharing;lives:Life[];busy:boolean;save:Props["save"]}){
  const [draft,setDraft]=useState(config);
  const [message,setMessage]=useState("");
  useEffect(()=>{setDraft(config)},[JSON.stringify(config)]);
  const allFields=SHARE_FIELDS.map(f=>f.id);
  return <section className="sv-box sv-sharing" id="compartilhar">
    <div className="sv-title"><h2><LockKeyhole/> Compartilhamento com amigos</h2><span className="sv-kicker">{config.enabled?"Compartilhamento ativo":"Ficha privada"}</span></div>
    <label style={{display:"flex",gap:10,alignItems:"center",marginBlock:12}}><input type="checkbox" checked={!!draft.track} onChange={e=>setDraft({...draft,track:e.target.checked,location:undefined})}/> Receber no meu mapa a posição exata dos meus personagens</label>
    <p className="sv-help">O portal guarda só o último ponto por vida. Desmarque e salve para apagar os pontos. O convite tem uma escolha separada.</p>
    <p>Escolha quais personagens e características seus amigos aceitos poderão consultar. Seu diário e seus dados de conta não são compartilhados.</p>
    <div className="sv-actions">
      <button className="sv-btn" disabled={busy} onClick={()=>{setDraft({...draft,enabled:false,location:undefined});setMessage("");}}>Manter privado</button>
      <button className="sv-btn gold" disabled={busy} onClick={()=>{setDraft({track:draft.track,enabled:true,allCharacters:true,lifeIds:[],fields:allFields});setMessage("");}}>Todos os dados sem localização</button>
      <button className="sv-btn" disabled={busy} onClick={()=>{setDraft({...draft,enabled:true,allCharacters:false});setMessage("");}}>Escolher personagens e localização</button>
    </div>
    {draft.enabled&&<div className="sv-share-options">
      <fieldset><legend>Localização na ficha dos amigos</legend>
        <select aria-label="Localização na ficha dos amigos" value={draft.location||""} onChange={e=>setDraft({...draft,track:e.target.value==="exact"||!!draft.track,location:(e.target.value||undefined) as Sharing["location"]})}>
          <option value="">Oculta</option><option value="area">Região aproximada · 1 km²</option>
          <option value="exact">Posição exata · ativa a coleta</option>
        </select>
        <p className="sv-help">Vale para todos os personagens selecionados. Seus amigos poderão acompanhar as próximas leituras enquanto a opção estiver ativa.</p>
      </fieldset>
      <fieldset><legend>Personagens</legend>
        <label><input type="checkbox" checked={draft.allCharacters} onChange={e=>setDraft({...draft,allCharacters:e.target.checked})}/> Todos, incluindo vidas futuras</label>
        {!draft.allCharacters&&lives.map(p=>p.id&&<label key={p.id}><input type="checkbox" checked={draft.lifeIds.includes(p.id)} onChange={e=>setDraft({...draft,lifeIds:e.target.checked?[...draft.lifeIds,p.id!]:draft.lifeIds.filter(id=>id!==p.id)})}/> {p.character||"Sem nome"} {p.archived?"· Arquivado":p.dead?"· Morto":""}</label>)}
      </fieldset>
      <fieldset><legend>Dados compartilhados</legend>
        <p className="sv-help">Nome, estado registrado e datas de leitura acompanham os personagens escolhidos.</p>
        {SHARE_FIELDS.map(f=><label key={f.id}><input type="checkbox" checked={draft.fields.includes(f.id)} onChange={e=>setDraft({...draft,fields:e.target.checked?[...draft.fields,f.id]:draft.fields.filter(v=>v!==f.id)})}/><span>{f.label}<small>{f.description}</small></span></label>)}
      </fieldset>
    </div>}
    <div className="sv-actions">
      <button className="sv-btn gold" disabled={busy} onClick={async()=>setMessage(await save({action:"sharing",config:draft})?"Preferências salvas.":"Não foi possível salvar as preferências.")}>Salvar compartilhamento</button>
      {config.enabled&&<button className="sv-btn" disabled={busy} onClick={async()=>{const next={...draft,enabled:false};setDraft(next);setMessage(await save({action:"sharing",config:next})?"Ficha privada novamente.":"Não foi possível revogar o acesso.");}}>Revogar acesso agora</button>}
    </div>
    {message&&<p role="status" className="sv-help">{message}</p>}
  </section>;
}

export function FriendProfile({profile,loading,error}:{profile?:SharedProfile;loading:boolean;error?:string}){
  const [selected,select]=useState("");
  const p=profile?.lives.find(l=>l.id===selected)||profile?.lives[0];
  const stat=(label:string,n:unknown,unit="")=><div className="sv-share-stat" key={label}><span>{label}</span><b>{typeof n==="string"?n:quantity(typeof n==="number"?n:undefined,unit)}</b></div>;
  const values=(data:Record<string,number>|undefined,health=false)=>data&&Object.keys(data).length?Object.entries(data).map(([k,v])=>stat(k,v,health?"%":nutrientUnit(k))):<p className="sv-help">Nenhuma medição disponível.</p>;
  return <main className="surv">
    <a className="sv-btn" href="/meu-jogo#amigos">← Voltar aos meus amigos</a>
    <header className="sv-box"><p className="sv-kicker">Ficha compartilhada</p><h1>{profile?.nick||"Sobrevivente"}</h1><p>Visualização exclusiva para amizades aceitas.</p></header>
    {loading?<p>Carregando ficha…</p>:error?<p role="alert" className="sv-box">{error}</p>:!profile?.shared?<p className="sv-box">Este amigo mantém a ficha privada.</p>:<>
      <section className="sv-box"><div className="sv-title"><h2>Personagens compartilhados</h2><span>{profile.lives.length}</span></div>
        {!profile.lives.length?<p>Nenhum personagem compartilhado.</p>:<div className="sv-roster">{profile.lives.map(l=><button key={l.id} className={"sv-card "+(l.dead?"dead":l.archived?"unknown":"live")} aria-pressed={p?.id===l.id} onClick={()=>select(l.id||"")}><span className="sv-info"><strong>{l.character||"Sem nome"}</strong><small>{l.dead?"Morto":l.archived?"Arquivado":l.dead===false?"Vivo na última leitura":"Sem leitura"}</small></span><ArrowRight/></button>)}</div>}
      </section>
      {p&&<><section className="sv-box"><h2>{p.character||"Sem nome"}</h2><p className="sv-help">{p.firstSeen?"Primeiro registro: "+date(p.firstSeen):""}{p.lastSeen?" · Última leitura: "+date(p.lastSeen):""}</p>
        {p.area&&<Region area={p.area} point={p.point} dead={p.dead}/>}
        {profile.fields.includes("traits")&&<><h3>Características</h3><p>{p.profession||"Profissão sem leitura"}</p><p>{[...(p.positive||[]),...(p.negative||[])].join(" · ")||"Traços sem leitura"}</p></>}
        {profile.fields.includes("progress")&&<><h3>Carreira</h3><div className="sv-share-grid">{stat("Tempo de vida no jogo",gameDuration(p.hours))}{stat("Tempo real conectado (medido)",durationSeconds(p.observed))}{stat("Sessões observadas",p.segments)}{stat("Zumbis eliminados",p.kills)}</div><h3>Níveis de habilidades e XP</h3><div className="sv-share-grid">{p.native253?Object.entries(p.native253.xp).map(([k,v])=><div key={k} className="sv-share-stat"><span>{k}</span><b>Nível {p.native253?.levels[k]??"—"} · {v.toLocaleString("pt-BR",{maximumFractionDigits:2})} XP</b></div>):<p>Sem leitura de habilidades.</p>}</div></>}
        {profile.fields.includes("health")&&<><h3>Saúde corporal (última leitura)</h3><div className="sv-share-grid">{values(p.regions,true)}</div></>}
        {profile.fields.includes("nutrition")&&<><h3>Nutrição</h3><div className="sv-share-grid">{values(p.nutrition)}</div></>}
        {!profile.fields.length&&<p>Este amigo compartilhou apenas a identificação dos personagens.</p>}
      </section></>}
    </>}
  </main>;
}
