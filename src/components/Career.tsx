import { dailyZombieAverage, durationSeconds, gameDuration, quantity, nutrientUnit } from "@/lib/measurements";
import { Region } from "./Region";
import { Progress, progress } from "./Progress";
import { Portrait } from "./Portrait";
import React, { useState, useEffect } from "react";
import {
  Skull,
  Clock3,
  Crosshair,
  HeartPulse,
  Trophy,
  Compass,
  BookOpen,
  Users,
  Eye,
  Lock,
  Activity,
  Shield,
  Flame,
  ArrowLeft,
  ChevronRight,
  BicepsFlexed,
  Footprints,
  Hammer,
  Apple,
  Radio,
} from "lucide-react";
type Stats = Record<string, number>;
export type Life = {
  id?: string;
  archived?: boolean;
  firstSeen?: number;
  lastSeen?: number;
  character: string | null;
  username?: string;
  dead: boolean | null;
  online?: boolean;
  portrait?: number;
  hours?: number;
  worldTimeSource?: "live" | "save" | "log" | "death";
  killSource?:string;
  kills?: number;
  survivors?: number;
  sex?: string;
  profession?: string;
  positive?: string[];
  negative?: string[];
  created?: string;
  zeroAt?: number;
  died?: string;
  cause?: string;
  killer?: string;
  seenFirst?: number;
  seenLast?: number;
  observed?: number;
  segments?: number;
  skills?: Stats;
  native253?: { xp: Stats; levels: Stats } | null;
  activities?: Stats;
  weapons?: Stats;
  victims?: { name: string; at: string }[];
  detected?: number;
  areaAt?: number;
  areaLog?: boolean;
  trackedXp?: Stats;
  regions?: Stats;
  experimental?: boolean;
  health?: number;
  injuries?: string[];
  status?: Stats;
  nutrition?: Stats;
  nutritionStatus?: string;
  nutritionAt?: number;
  weights?: number[];
  foods?: string[];
  gains?: Stats;
  trackedLevels?: Stats;
  area?: [number, number];
  firstRead?: number;
  lastRead?: number;
  trips?: number;
  trailEvents?: string[];
  distance?: number;
  region?: string;
  sampled?: string;
  events?: string[];
};
type Person = { id: string; nick: string; lives: Life[] };
export type CareerData = {
  privateOnly?: boolean;
  extension?: {
    at: number;
    kind: string;
    kills: number;
    hours: number;
    health: number;
    infected: boolean;
  }[];
  accountActions?: { counts: Stats; end: number; partial: boolean };
  lastLogin?: number;
  access?: { first: number; last: number };
  areaShared?: boolean;
  shared: boolean;
  lives: Life[];
  visitors: Person[];
};
export const skills = [
  ["Físicas", "Força", "Condicionamento", "Corrida", "Passos leves", "Agilidade", "Furtividade"],
  [
    "Combate",
    "Machado",
    "Contundentes longas",
    "Contundentes curtas",
    "Lâminas longas",
    "Lâminas curtas",
    "Lanças",
    "Manutenção",
    "Pontaria",
    "Recarga",
  ],
  [
    "Profissões e fabricação",
    "Carpintaria",
    "Culinária",
    "Agricultura",
    "Primeiros socorros",
    "Eletricidade",
    "Mecânica",
    "Costura",
    "Soldagem",
    "Ferraria",
    "Fundição",
    "Alvenaria",
    "Cerâmica",
    "Vidro",
    "Entalhe",
    "Lascamento de pedras",
    "Açougue",
    "Criação de animais",
  ],
  ["Sobrevivência", "Pesca", "Armadilhas", "Coleta", "Rastreamento"],
];
export const tasks = [
  [
    "Obras e oficina",
    "Objetos fabricados",
    "Construções",
    "Paredes",
    "Barricadas",
    "Desmontagens",
    "Árvores derrubadas",
    "Reparos",
    "Geradores conectados",
    "Geradores reparados",
    "Veículos reparados",
  ],
  [
    "Comida e campo",
    "Refeições preparadas",
    "Plantações",
    "Colheitas",
    "Peixes pescados",
    "Animais capturados",
    "Animais abatidos",
    "Armadilhas instaladas",
  ],
  [
    "Conhecimento e ajuda",
    "Livros lidos",
    "Receitas aprendidas",
    "Medicamentos usados",
    "Ferimentos tratados em outros jogadores",
  ],
];
const number = (v?: number) => typeof v === "number" && Number.isFinite(v);
const fmt = (v?: number) =>
  number(v) ? v!.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) : "0*";
const nutritionInfo:Record<string,string>={
 saved:"Leitura experimental do salvamento 253.",
 live:"Dados recebidos durante a partida.",
 log:"Amostra do registro do servidor.",
 version:"Versão do salvamento sem leitor nutricional compatível.",
 empty:"O registro do jogador veio sem um bloco de dados utilizável.",
 user:"O leitor não encontrou a identificação esperada junto aos nutrientes.",
 layout:"O formato da nutrição difere das amostras conhecidas.",
 range:"O bloco foi descartado porque há valores fora do intervalo esperado.",
 ambiguous:"Mais de um bloco possível. A leitura ficou pendente."
};
const dur = gameDuration;
const date = (v?: number | string) =>
  v
    ? new Date(v).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Fortaleza",
      })
    : "Sem data";
const tabs = [
  "Resumo",
  "Saúde",
  "Nutrição",
  "Habilidades",
  "Combate",
  "Atividades",
  "Exploração",
  "Carreira",
  "Ranking",
];
const privateTabs = [1, 2, 7];
function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Skull;
  children: React.ReactNode;
}) {
  return (
    <section className="cr-panel">
      <h3>
        <Icon size={18} />
        {title}
      </h3>
      {children}
    </section>
  );
}
function Lines({ items }: { items: Record<string, React.ReactNode> }) {
  return (
    <>
      {Object.entries(items).map(([k, v]) => (
        <div key={k} className="cr-line">
          <span>{k}</span>
          <b>{v ?? "Sem registro"}</b>
        </div>
      ))}
    </>
  );
}
function Bars({
  items = {},
  max,
  limit = 100,
  unit = "",
  sort = false,
}: {
  items?: Stats | undefined;
  max?: number;
  limit?: number;
  unit?: string;
  sort?: boolean;
}) {
  const a = Object.entries(items);
  if (sort)
    a.sort((a, b) => (Number.isFinite(b[1]) ? b[1] : -1) - (Number.isFinite(a[1]) ? a[1] : -1));
  const m = max || Math.max(...Object.values(items).filter(Number.isFinite), 1);
  return (
    <>
      {a.length ? (
        a.slice(0, limit).map(([k, v]) => (
          <div className="cr-bar" key={k}>
            <span>{k}</span>
            <i>
              <em style={{ width: number(v) ? Math.min(100, (100 * v) / m) + "%" : 0 }} />
            </i>
            <b>
              {fmt(v)}
              {number(v) && unit}
            </b>
          </div>
        ))
      ) : (
        <p>Sem registros nesta vida.</p>
      )}
    </>
  );
}
function counts(a: string[]) {
  const map = new Map<string, number>();
  for (const k of a) map.set(k, (map.get(k) || 0) + 1);
  return Object.fromEntries(map);
}
export function Career({
  data,
  uid,
  nick,
  friends,
  share,
  demo = false,
  card,
  selectedLifeId,
}: {
  data: CareerData;
  uid: string;
  nick: string;
  friends: string[];
  shareArea?: (v: boolean) => void;
  share: (v: boolean) => void;
  demo?: boolean;
  card: boolean;
  selectedLifeId?: string;
}) {
  const [sel, set] = useState(""),
    [view, visit] = useState(""),
    [tab, go] = useState(0),
    [scope, filter] = useState(0),
    [metric, order] = useState<"kills" | "hours" | "power">("power");
  useEffect(() => { if (selectedLifeId) { set(selectedLifeId); visit(""); go(0); } }, [selectedLifeId]);
  const me = { id: uid, nick, lives: data.lives },
    all = [me, ...data.visitors],
    user = all.find((u) => u.id === view) || me,
    own = user === me;
  const list = user.lives,
    ident = (p: Life) => p.id || JSON.stringify([p.username, p.character, p.dead]);
  const p = list.find((x) => ident(x) === sel) || list[0],
    dead = list.filter((l) => l.dead),
    alive = list.filter((l) => l.dead === false && !l.archived);
  const jump = (u: Person, x?: Life) => {
    visit(u.id);
    set(x ? ident(x) : "");
    go(0);
    document.getElementById("cr")?.scrollIntoView({ behavior: "smooth" });
  };
  const audience = all.filter((u) =>
    scope === 0 ? u === me : scope === 1 ? u !== me && friends.includes(u.id) : u !== me,
  );
  const score = (l: Life) => {
    if (metric !== "power") return l[metric];
    const known = { ...l.trackedLevels, ...l.skills, ...l.native253?.levels };
    const xp = l.native253?.xp || l.trackedXp || {};
    const n = Object.values(known).reduce((n, v) => n + v, 0);
    const partial = Object.entries(xp).reduce(
      (total, [key, v]) =>
        total +
        ((known[key] ?? 0) >= 10 ? 0 : (progress(key, known[key] ?? 0, v)?.percent ?? 0) / 100),
      0,
    );
    return Object.keys(known).length || number(l.hours) || number(l.kills)
      ? Math.round((n + partial + (l.hours ?? 0) * 2 + (l.kills ?? 0) * 3) * 100) / 100
      : undefined;
  };
  const ranking = audience
    .flatMap((u) => u.lives.map((l) => ({ u, l, value: score(l) })))
    .filter((r) => number(r.value))
    .sort(
      (a, b) => b.value! - a.value! || (a.l.character || "").localeCompare(b.l.character || ""),
    );
  const total = (k: "hours" | "kills" | "segments" | "observed") =>
    list.some((l) => number(l[k])) ? list.reduce((n, l) => n + (l[k] ?? 0), 0) : undefined;
  const hours = total("hours"),
    kills = total("kills");
  const real = total("observed");
  const best = (k: "hours" | "kills") =>
    list.filter((l) => number(l[k])).sort((a, b) => b[k]! - a[k]!)[0];
  const native = own ? p?.native253 : null;
  const levels = { ...p?.trackedLevels, ...p?.skills, ...native?.levels };
  const combat = {
    Zumbis: fmt(p?.kills),
    Sobreviventes: p?.survivors == null ? "Sem leitura" : fmt(p.survivors),
  };
  const chosen = !own && privateTabs.includes(tab) ? 0 : tab;
  const tag = (l: Life) => (l.dead ? "Memorial" : l.archived ? "Arquivado" : l.dead == null ? "Sem leitura" : "Vivo");
  const age = (l: Life) => (number(l.hours) ? dur(l.hours) : tag(l));
  const picture = (l: Life) =>
    demo && number(l.portrait) ? (
      <i
        className="cr-face"
        style={{
          backgroundPosition:
            (l.portrait! % 2) * 100 + "% " + Math.floor(l.portrait! / 2) * 100 + "%",
        }}
      />
    ) : (
      <i className="cr-face blank">{l.character?.[0] || "?"}</i>
    );

  return (
    <div className="cr" id="cr">
      <div className="cr-top">
        <span>
          <Radio size={15} /> CARCARÁS DO SERTÃO　 /　{" "}
          {own ? "MINHA FICHA" : "VISITANDO " + user.nick.toUpperCase()}
        </span>
        {demo && !own && <strong>Demonstração · dados fictícios</strong>}
        {!own ? (
          <button onClick={() => jump(me)}>
            <ArrowLeft />
            Voltar à minha ficha
          </button>
        ) : demo ? (
          <strong>Demonstração · dados fictícios</strong>
        ) : data.privateOnly ? (
          <strong>Ficha pessoal</strong>
        ) : (
          <button
            onClick={() =>
              data.shared
                ? share(false)
                : card
                  ? confirm(
                      "Exibir os nomes, estado de vida, profissão, sexo, datas de criação e morte, causa, habilidades, distância e estatísticas de jogo para outros membros do portal?",
                    ) && share(true)
                  : document.getElementById("amigos")?.scrollIntoView()
            }
          >
            {data.shared ? <Eye /> : <Lock />}
            {data.shared ? "Ocultar ficha" : card ? "Publicar ficha" : "Criar cartão para publicar"}
          </button>
        )}
      </div>
      {p ? (
        <>
          <div className="cr-hero">
            <div>
              <small>
                <span className={p.dead ? "fallen" : ""}>{tag(p)}</span>　
                {own && p.online ? "● Online · " : ""}
                {user.nick}　/　{p.profession || "Profissão sem leitura"}
              </small>
              <h2>{p.character || "Sem nome"}</h2>
              <div className="cr-traits">
                {p.sex && <b>{p.sex}</b>}
                {own && p.positive?.map((t) => <b key={t}>+ {t}</b>)}
                {own &&
                  p.negative?.map((t) => (
                    <b className="bad" key={t}>
                      − {t}
                    </b>
                  ))}
              </div>
              <div className="cr-select">
                {list.map((l) => (
                  <button key={ident(l)} aria-pressed={l === p} onClick={() => set(ident(l))}>
                    {picture(l)}
                    <span>
                      {l.character || "Sem nome"}
                      <small>
                        {tag(l)} · {age(l) === tag(l) ? "tempo pendente" : age(l)}{l.archived && l.lastSeen ? " · última leitura " + new Date(l.lastSeen).toLocaleDateString("pt-BR") : ""}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <label>{demo ? "Arte ilustrativa • não é uma captura" : "Ilustração do portal"}</label>
          </div>
          <div className="cr-kpis">
            {(
              [
                [Clock3, "Tempo de vida no jogo", dur(p.hours)],
                [Clock3, "Tempo real conectado", durationSeconds(p.observed)],
                [Skull, "Zumbis abatidos", number(p.kills)?fmt(p.kills):"Sem leitura"],
                [Crosshair, "Sobreviventes abatidos", fmt(p.survivors)],
                [
                  Flame,
                  "Média de zumbis abatidos",
                  dailyZombieAverage(p.kills,p.hours),
                ],
              ] as const
            ).map(([I, k, v]) => (
              <div key={k}>
                <I />
                <span>
                  {k}
                  <b>{v}</b>
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p>Nenhuma vida registrada nesta conta.</p>
      )}
      <nav>
        {tabs.map(
          (t, i) =>
            (own || !privateTabs.includes(i)) && (
              <button key={t} aria-pressed={chosen === i} onClick={() => go(i)}>
                {t}
              </button>
            ),
        )}
      </nav>
      {!demo && (
        <p className="cr-hint">
          A média de zumbis abatidos usa 24 horas do mundo do jogo. Se o personagem viveu menos de um dia, o valor é uma projeção. O total real aparece em “Zumbis abatidos”.{" "}
          0* indica dado não medido. Tempo no jogo vem do personagem; tempo real soma somente conexões observadas desde a coleta, sem estimar períodos ausentes.{" "}
          {own ? "Totais parciais consideram só as leituras disponíveis. " : ""}
          {native
            ? "Leitura experimental do salvamento 253. "
            : ""}
          {p?.sampled
            ? "Última amostra em " + date(p.sampled)
            : native
              ? ""
              : "Sem amostra avançada."}
        </p>
      )}
      {chosen === 3 && (
        <p className="cr-hint">
          {native
            ? "A barra representa a evolução total de 0 a 10, incluindo níveis iniciais da profissão e a fração de XP rumo ao próximo nível, quando disponível. Metas estimadas pela tabela padrão."
            : "A barra mostra a evolução de 0 a 10 pelos níveis disponíveis. Sem XP, mostra apenas os níveis já registrados."}
        </p>
      )}
      <div className="cr-grid" key={chosen}>
        {p && chosen === 0 && (
          <>
            <Panel icon={Shield} title="Ficha da vida">
              {own && <Portrait key={ident(p)} storage={"carcara:foto:" + uid + ":" + ident(p)} />}
              <Lines
                items={{
                  Personagem: p.character,
                  Criação: p.created?date(p.created):"Sem evento confirmado",
                  ...(!p.created&&p.zeroAt?{"Entrada registrada com 0 h de jogo":date(p.zeroAt)}:{}),
                  "Tempo de vida no mundo": dur(p.hours),
                  "Fonte dos abates":p.killSource==="death"?"Registro da morte":p.killSource==="log"?"Registro do servidor":p.killSource==="live"?"Leitura do jogo":number(p.kills)?"Último salvamento":"Sem leitura",
                  "Fonte do tempo no jogo": p.worldTimeSource==="death"?"Registro da morte":p.worldTimeSource==="log"?"Registro do servidor":p.worldTimeSource==="live"?"Leitura do jogo":p.worldTimeSource==="save"?"Último salvamento":"Sem fonte confirmada",
                  ...(own
                    ? {
                        "Primeira conexão registrada": date(p.seenFirst),
                        "Primeiro registro da ficha": date(p.firstRead ?? p.firstSeen),
                        "Última conexão registrada": date(p.seenLast),
                        "Última leitura da ficha": date(p.lastRead ?? p.lastSeen),
                        "Tempo real conectado (medido)": durationSeconds(p.observed),
                        "Sessões observadas": fmt(p.segments),
                      }
                    : {}),
                  ...(p.dead ? { ...(p.died?{"Morte registrada pelo jogo":date(p.died)}:{"Morte detectada pelo portal":date(p.detected)}), Causa: p.cause || "Sem causa confirmada" } : {}),
                }}
              />
            </Panel>
            <Panel icon={BicepsFlexed} title="Habilidades em destaque">
              <Bars items={levels} sort max={10} limit={5} unit="/10" />
              <button onClick={() => go(3)}>
                Todas as habilidades <ChevronRight />
              </button>
            </Panel>
            <Panel icon={Crosshair} title="Eliminações">
              <Lines items={combat} />
              <button onClick={() => go(4)}>
                Ver combate <ChevronRight />
              </button>
            </Panel>
            <Panel icon={Trophy} title="Sobrevivência entre amigos">
              {!data.visitors.some(
                (u) => friends.includes(u.id) && u.lives.some((l) => number(l.hours)),
              ) && <p>Nenhum amigo compartilhou tempo de sobrevivência.</p>}
              {all
                .filter((u) => u !== me && friends.includes(u.id))
                .flatMap((u) => u.lives.map((l) => ({ u, l })))
                .filter((r) => number(r.l.hours))
                .sort((a, b) => b.l.hours! - a.l.hours!)
                .slice(0, 4)
                .map(({ u, l }, i) => (
                  <button className="cr-row" key={u.id + ident(l)} onClick={() => jump(u, l)}>
                    {i + 1}º{picture(l)}
                    <span>
                      {l.character}
                      <small>{u.nick}</small>
                    </span>
                    <b>{dur(l.hours)}</b>
                  </button>
                ))}
              <button
                onClick={() => {
                  filter(1);
                  order("hours");
                  go(8);
                }}
              >
                Abrir ranking e perfis <ChevronRight />
              </button>
            </Panel>
          </>
        )}
        {p && chosen === 1 && (
          <>
            <Panel icon={HeartPulse} title="Saúde e lesões">
              {number(p.health) ? (
                <Bars items={{ Saúde: p.health! }} max={100} unit="%" />
              ) : (
                <p>Saúde global sem medição.</p>
              )}
              <p>
                {p.sampled
                  ? date(p.sampled) + " · Último estado recebido"
                  : "Sem diagnóstico detalhado do jogo."}
              </p>
              {p.regions && (
                <>
                  <p>
                    Integridade estimada por região no último salvamento. A escala vai até 100. A
                    leitura não identifica o tipo de ferimento ou a causa da morte.
                  </p>
                  <Bars items={p.regions} max={100} unit="%" />
                </>
              )}
              {p.injuries?.length ? (
                p.injuries.map((t, i) => (
                  <div className="cr-line" key={i}>
                    {t}
                  </div>
                ))
              ) : (
                <p>{p.injuries ? "Nenhuma lesão registrada." : "Tipo de lesão indisponível."}</p>
              )}
            </Panel>
            <Panel icon={Activity} title="Condições da última leitura">
              {p.status && Object.keys(p.status).length ? (
                <>
                  <p>
                    Quanto maior a barra de fome, sede, cansaço, estresse, dor ou pânico, mais
                    intensa a condição. Resistência indica a reserva disponível.
                  </p>
                  <Bars items={p.status} max={100} unit="%" />
                  <p>
                    {p.sampled ? date(p.sampled) : "Leitura disponível"} · Uma amostra anterior pode
                    não refletir o instante da morte.
                  </p>
                </>
              ) : (
                <p>
                  Sem leitura de fome, sede, cansaço, estresse, dor e pânico. O salvamento não
                  permite confirmar que estavam em zero.
                </p>
              )}
            </Panel>
          </>
        )}
        {p && chosen === 2 && (
          <>
            <Panel icon={Apple} title="Nutrição">
              <p>{nutritionInfo[p.nutritionStatus || ""] || (p.nutrition?"Última leitura disponível.":"O coletor ainda não enviou o diagnóstico nutricional desta vida.")}
                {p.nutritionAt ? " · Última leitura recebida em "+date(p.nutritionAt) : ""}
              </p>
              <p>
                {p.nutrition
                  ? "O jogo mantém saldos de nutrientes. Um saldo de −4 representa 4 abaixo da referência zero. Não indica quanto você comeu."
                  : "Nenhuma amostra nutricional confirmada para esta vida."}
              </p>
              <Lines
                items={{
                  "Peso (kg)": "Sem leitura",
                  "Calorias (kcal)": "Sem leitura",
                  "Proteínas (g)": "Sem leitura",
                  "Carboidratos (g)": "Sem leitura",
                  "Gorduras (g)": "Sem leitura",
                  ...Object.fromEntries(
                    Object.entries(p.nutrition || {}).map(([k, v]) => [
                      k==="Calorias"?"Calorias (kcal)":k,
                      quantity(v,nutrientUnit(k)),
                    ]),
                  ),
                }}
              />
            </Panel>
            <Panel icon={Activity} title="Peso e alimentação">
              {p.weights && p.weights.length > 1 && (
                <>
                  <p>
                    {p.weights.map(w=>quantity(w,"kg")).join(" → ")} ·{" "}
                    {p.weights.at(-1)! > p.weights.at(-2)!
                      ? "Ganhando"
                      : p.weights.at(-1) === p.weights.at(-2)
                        ? "Estável"
                        : "Perdendo"}
                  </p>
                  <svg viewBox="0 0 320 65" width="100%">
                    <polyline
                      fill="none"
                      stroke="#b4d77c"
                      strokeWidth="2"
                      points={p.weights
                        .map((w, i) =>
                          [
                            5 + (310 * i) / (p.weights!.length - 1),
                            58 -
                              (50 * (w - Math.min(...p.weights!))) /
                                (Math.max(...p.weights!) - Math.min(...p.weights!) || 1),
                          ].join(","),
                        )
                        .join(" ")}
                    />
                  </svg>
                </>
              )}
              {p.foods?.map((f, i) => (
                <div key={i} className="cr-line">
                  {f}
                </div>
              )) || <p>Sem histórico de consumo.</p>}
            </Panel>
          </>
        )}
        {p &&
          chosen === 3 &&
          skills.map((g) => (
            <Panel key={g[0]} icon={BicepsFlexed} title={g[0]!}>
              <Progress names={g.slice(1)} levels={levels} xp={native?.xp} />
            </Panel>
          ))}
        {p && chosen === 4 && (
          <>
            <Panel icon={Crosshair} title="Eliminações">
              <Lines items={combat} />
              {own && p.victims?.length ? (
                <>
                  <h3>Sobreviventes eliminados</h3>
                  {p.victims.map((v) => (
                    <div key={v.at + v.name} className="cr-line">
                      {v.name} · {date(v.at)}
                    </div>
                  ))}
                  <p>
                    A lista inclui apenas confrontos confirmados entre personagens vinculados. O
                    total pode ser parcial.
                  </p>
                </>
              ) : null}
            </Panel>
            <Panel icon={Skull} title="Desfecho desta vida">
              <Lines
                items={{
                  Estado: tag(p),
                  ...(p.dead
                    ? {
                        "Causa da morte": p.cause || "Ainda não confirmada",
                        ...(p.died
                          ? { "Data da morte": date(p.died) }
                          : p.detected
                            ? { "Morte detectada pelo portal": date(p.detected) }
                            : { "Data da morte": "Sem data confirmada" }),
                        ...(own && p.killer ? { "Agressor registrado": p.killer } : {}),
                      }
                    : {}),
                }}
              />
              {own && (
                <button onClick={() => go(7)}>
                  Histórico de mortes <ChevronRight />
                </button>
              )}
            </Panel>
          </>
        )}
        {p && chosen === 5 && (
          <>
            {own && (
              <Panel icon={BookOpen} title="Ações registradas pela conta">
                <p>
                  Todos os personagens da sua Steam no mundo principal. Cada linha reconhecida conta
                  uma ação registrada. Ela pode representar uma tentativa, sem comprovar o resultado
                  ou a quantidade de itens.
                </p>
                {data.accountActions?.end ? (
                  <>
                    <Bars items={data.accountActions.counts} sort />
                    <p>Última ação · {date(data.accountActions.end)}</p>
                  </>
                ) : (
                  <p>
                    Nenhuma ação associada à conta nos arquivos lidos. No gerenciador, abra Coleta
                    de atividades e clique em Conferir logs.
                  </p>
                )}
                <p>
                  {data.accountActions?.partial ? "Leitura parcial · " : ""}Janela de até 8 MiB dos
                  arquivos recentes, com limite de 30 mil registros reconhecidos. Pode mudar quando
                  os arquivos giram.
                </p>
              </Panel>
            )}
            {own && data.extension?.length ? (
              <Panel icon={BookOpen} title="Log Extender · últimas leituras da conta">
                <p>
                  Eventos da conta, sem atribuição automática à vida selecionada. Infecção indica
                  uma condição registrada. A causa de morte exige confirmação separada.
                </p>
                {data.extension.map((r, i) => (
                  <div key={i}>
                    <strong>
                      {r.kind} · {date(r.at)}
                    </strong>
                    <Lines
                      items={{
                        Saúde: fmt(r.health) + "%",
                        Infecção: r.infected ? "Sim" : "Não",
                        Sobrevivência: dur(r.hours),
                        Zumbis: fmt(r.kills),
                      }}
                    />
                  </div>
                ))}
              </Panel>
            ) : null}
            <Panel icon={Activity} title="XP ganho desde o início da coleta">
              <p>
                O histórico acompanha ganhos de XP e deslocamentos desde a primeira leitura. Ações
                exatas exigem registro próprio. Um ganho em carpintaria não confirma que uma parede
                foi construída.
              </p>
              {own && <Bars items={p.gains} sort unit=" XP" />}
            </Panel>
            {tasks.map((g) => (
              <Panel key={g[0]} icon={Hammer} title={g[0]!}>
                <Lines items={groupToText(g, p.activities)} />
              </Panel>
            ))}
            {own && (
              <Panel icon={BookOpen} title="Últimos acontecimentos">
                {!p.events?.length && !p.trailEvents?.length && (
                  <p>0 eventos registrados. Aguardando mudanças do salvamento.</p>
                )}
                {[...(p.trailEvents || []), ...(p.events || [])].map((t, i) => (
                  <div key={i} className="cr-line">
                    {t}
                  </div>
                ))}
              </Panel>
            )}
          </>
        )}
        {p && chosen === 6 && (
          <>
            <Panel icon={Compass} title="Região aproximada">
              {own && p.area ? (
                <>
                  <Region area={p.area} dead={p.dead} />
                  <p>
                    {p.areaLog?"Região do registro de morte":"Leitura do salvamento"} · {date(p.areaAt)} · Visível apenas para você.
                  </p>
                </>
              ) : (
                <p>
                  {own
                    ? "Nenhuma região recebida para esta vida. A posição depende de um salvamento com coordenadas válidas."
                    : "Região privada ou indisponível."}
                </p>
              )}
            </Panel>
            {own && (
              <Panel icon={Footprints} title="Deslocamento registrado">
                <p>
                  Somamos a distância em linha reta entre posições gravadas. Não dá para separar
                  caminhada e veículo nem recuperar caminhos anteriores à coleta.
                </p>
                <Lines
                  items={{
                    "Quilômetros estimados":
                      number(p.distance) ? quantity(p.distance,"km") : "Sem trajeto medido",
                    "Trechos registrados": fmt(p.trips),
                    "Primeira leitura do portal": date(p.firstRead ?? p.firstSeen),
                    "Última leitura do portal": date(p.lastRead ?? p.lastSeen),
                  }}
                />
                <p>
                  Um trecho novo começa quando há movimento após cinco minutos de pausa. Intervalos
                  sem leitura e grandes saltos são descartados.
                </p>
              </Panel>
            )}
          </>
        )}
        {chosen === 7 && (
          <>
            <Panel icon={Clock3} title="Vidas registradas">
              <p>
                As entradas vêm dos registros de conexão preservados. As leituras do portal só
                indicam quando o site consultou o salvamento.
              </p>
              <Lines
                items={{
                  "Personagens conhecidos": list.length,
                  "Último acesso da conta no banco": date(data.lastLogin),
                  "Primeira entrada nos logs da conta": date(data.access?.first),
                  "Última entrada nos logs da conta": date(data.access?.last),
                  Vivos: alive.length,
                  "Primeira presença observada": date(
                    list
                      .map((x) => x.seenFirst)
                      .filter(Boolean)
                      .sort()[0],
                  ),
                  "Última presença observada": date(
                    list
                      .map((x) => x.seenLast)
                      .filter(Boolean)
                      .sort()
                      .at(-1),
                  ),
                  "Mortes registradas": dead.length,
                  "Primeiro registro no portal": date(
                    list
                      .map((l) => l.firstRead)
                      .filter(Boolean)
                      .sort()[0],
                  ),
                  "Última leitura no portal": date(
                    list
                      .map((l) => l.lastRead)
                      .filter(Boolean)
                      .sort()
                      .at(-1),
                  ),
                  "Tempo real conectado (medido)": durationSeconds(real),
                  "Tempo total no mundo": dur(hours),
                  "Sessões observadas": fmt(total("segments")),
                  "Zumbis no total": fmt(kills),
                  "Média de zumbis abatidos":
                    list.every((l) => number(l.hours) && l.hours! > 0 && number(l.kills))
                      ? dailyZombieAverage(kills,hours)
                      : "Sem leitura",
                  "Sobrevivência média":
                    hours != null ? dur(hours / list.filter((l) => number(l.hours)).length) : "0*",
                  "Maior sobrevivência": best("hours")
                    ? best("hours")?.character + " · " + dur(best("hours")?.hours)
                    : "Sem registro",
                  "Recorde de abates": best("kills")
                    ? best("kills")?.character + " · " + fmt(best("kills")?.kills)
                    : "0*",
                }}
              />
            </Panel>
            <Panel icon={Skull} title="Mortes por causa">
              {dead.some((l) => l.cause) ? (
                <Bars items={counts(dead.flatMap((l) => (l.cause ? [l.cause] : [])))} sort />
              ) : (
                <p>Nenhuma causa confirmada.</p>
              )}
              <h3>Agressões fatais registradas</h3>
              <Bars
                items={counts(
                  dead.filter((l) => l.cause === "Jogador" && l.killer).map((l) => l.killer!),
                )}
                sort
              />
            </Panel>
            <Panel icon={BookOpen} title="Memorial">
              {dead.length ? (
                dead.map((l) => (
                  <button className="cr-row" key={ident(l)} onClick={() => jump(me, l)}>
                    {picture(l)}
                    <span>
                      {l.character}
                      <small>
                        {l.cause || "Causa ainda não confirmada"} {l.killer}
                      </small>
                    </span>
                    {dur(l.hours)}
                  </button>
                ))
              ) : (
                <p>Nenhuma morte registrada.</p>
              )}
            </Panel>
          </>
        )}
        {chosen === 8 && (
          <>
            <Panel icon={Trophy} title="Ranking de personagens">
              <div className="cr-actions">
                {["Meus", "Amigos", "Outros jogadores"].map((v, i) => (
                  <button key={v} aria-pressed={scope === i} onClick={() => filter(i)}>
                    {v}
                  </button>
                ))}
              </div>
              <div className="cr-actions">
                <button aria-pressed={metric === "power"} onClick={() => order("power")}>
                  Pontuação geral
                </button>
                <button aria-pressed={metric === "hours"} onClick={() => order("hours")}>
                  Sobrevivência
                </button>
                <button aria-pressed={metric === "kills"} onClick={() => order("kills")}>
                  Zumbis
                </button>
              </div>
              <p>
                {metric === "power"
                  ? "Pontos do portal = soma dos níveis (inclui iniciais) + frações de nível por XP + 2 por hora de jogo + 3 por zumbi. Exemplo: 50% rumo ao próximo nível soma 0,5 ponto. Dados ausentes não somam pontos. PvP não dá bônus."
                  : metric === "hours"
                    ? "Dias e horas vividos no relógio do jogo. Tempo de conexão não entra na soma."
                    : "Total de zumbis eliminados pelo personagem nessa vida. Exige o contador do jogo."}{" "}
                Pode incluir leituras experimentais do salvamento 253. Maior valor primeiro. Empates
                dividem a posição. Inclui vivos e mortos.
              </p>
              {ranking.length ? (
                ranking.map(({ u, l, value }, i) => (
                  <button key={u.id + ident(l)} className="cr-row" onClick={() => jump(u, l)}>
                    {ranking.findIndex((r) => r.value === value) + 1}º{picture(l)}
                    <span>
                      {l.character}
                      <small>
                        {u.nick} · {tag(l)}
                      </small>
                    </span>
                    <b>
                      {metric === "hours"
                        ? dur(l.hours)
                        : fmt(value) + (metric === "kills" ? " abates" : " pts")}
                    </b>
                  </button>
                ))
              ) : (
                <p>
                  {!audience.length
                    ? scope === 1
                      ? "Nenhum amigo compartilhou uma ficha."
                      : "Nenhum outro jogador publicou uma ficha."
                    : "Nenhum personagem com medição para este filtro."}
                </p>
              )}
            </Panel>
            <Panel icon={Users} title="Visitar sobreviventes">
              {audience.map((u) => (
                <button className="cr-row" key={u.id} onClick={() => jump(u)}>
                  {u.lives[0] && picture(u.lives[0])}
                  <span>
                    {u.nick}
                    <small>
                      {u === me ? "Minha ficha" : friends.includes(u.id) ? "Amigo" : "Comunidade"}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
              <p>Somente perfis compartilhados aparecem para outros membros.</p>
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}
function groupToText(g: string[], s?: Stats) {
  return Object.fromEntries(g.slice(1).map((k) => [k, fmt(s?.[k])]));
}
