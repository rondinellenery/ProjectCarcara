import { dailyZombieAverage, durationSeconds, gameDuration, quantity, nutrientUnit } from "@/lib/measurements";
import { Invite, type Recap } from "./Invite";
import { Region, EnablePoint, RequestPoint, type Consent, type Point } from "./Region";
import { Progress, progress } from "./Progress";
import { Portrait, HeroPortrait } from "./Portrait";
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
  Apple,
  Radio,
} from "lucide-react";
type Stats = Record<string, number>;
export type Life = {
  pointNotice?:string; point?:Point; recap?:Recap;
  id?: string;
  learning?: { reading?:string[]; videos?:string[]; recipes?:string[]; known?:number };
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
const number = (v?: number) => typeof v === "number" && Number.isFinite(v);
const fmt = (v?: number) =>
  number(v) ? v!.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) : "Sem leitura";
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
  "Mapa",
  "Carreira",
  "Ranking",
];
const privateTabs = [1, 2, 5, 7];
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
      {Object.entries(items).filter(([,v]) => v !== "Sem data").map(([k, v]) => (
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
              {unit==="%" && v>0 && v<0.01 ? "< 0,01" : unit==="%" ? quantity(v,"",2) : fmt(v)}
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
export function Career({
  tracking, activate,
  data,
  uid,
  nick,
  friends,
  share,
  demo = false,
  card,
  selectedLifeId,
}: Consent & {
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
    const known = { ...l.trackedLevels, ...l.native253?.levels, ...l.skills };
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
  const levels = { ...p?.trackedLevels, ...native?.levels, ...p?.skills };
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
            <HeroPortrait key={user.id+":"+ident(p)} {...(own && !demo ? {storage:"carcara:foto:"+uid+":"+ident(p)} : {})} {...(p.sex ? {sex:p.sex} : {})} name={p.character} {...(demo && p.portrait!=null ? {demo:p.portrait} : {})} />
            <div>
              <small>
                <span className={p.dead ? "fallen" : ""}>{tag(p)}</span>　
                {own && p.online ? "● Online · " : ""}
                {user.nick}{p.profession && "　/　"+p.profession}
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
      {p&&own&&!demo&&<Invite tracking={tracking} activate={activate} uid={uid} key={ident(p)} life={p} map={()=>go(6)}/>}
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
                  ...(p.sex ? {Sexo:p.sex} : {}),
                  ...(p.profession ? {Profissão:p.profession} : {}),
                  ...(own && p.positive?.length ? {"Traços positivos":p.positive.join(", ")} : {}),
                  ...(own && p.negative?.length ? {"Traços negativos":p.negative.join(", ")} : {}),
                  ...(own && number(p.health) ? {"Saúde geral":quantity(p.health,"%")} : {}),
                  ...(own && p.learning?.known!=null ? {"Receitas conhecidas":fmt(p.learning.known)} : {}),
                  "Tempo de vida no mundo": dur(p.hours),
                  ...(own
                    ? {
                        "Primeira conexão registrada": date(p.seenFirst),
                        "Última conexão registrada": date(p.seenLast),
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
            {p.status && Object.keys(p.status).length>0 && (
              <Panel icon={Activity} title="Condições do personagem">
                {p.sampled && <p>Última leitura em {date(p.sampled)}</p>}
                <Bars items={p.status} max={100} unit="%" />
              </Panel>
            )}
            <Panel icon={HeartPulse} title="Saúde e lesões">
              {number(p.health) ? (
                <Bars items={{ Saúde: p.health! }} max={100} unit="%" />
              ) : (
                <p>Saúde global sem medição.</p>
              )}
              {p.sampled && !p.status && <p>Última leitura em {date(p.sampled)}</p>}
              {p.injuries && <h3>Ferimentos e curativos</h3>}
              {p.injuries?.map(t=><div className="cr-line" key={t}>{t}</div>)}
              {p.injuries?.length===0 && <p>Nenhuma lesão na última verificação.</p>}
              {p.regions && (
                <>
                  <p>
                    Integridade estimada por região no último salvamento. A escala vai até 100. A
                    leitura não identifica o tipo de ferimento ou a causa da morte.
                  </p>
                  <Bars items={p.regions} max={100} unit="%" />
                </>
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
                  ...Object.fromEntries(
                    Object.entries(p.nutrition || {}).map(([k, v]) => [
                      k==="Calorias"?"Calorias (kcal)":k,
                      quantity(v,nutrientUnit(k)),
                    ]),
                  ),
                }}
              />
            </Panel>
            {!!p.weights?.length && <Panel icon={Activity} title="Histórico de peso">
              <Lines items={{
                "Último peso":quantity(p.weights.at(-1),"kg"),
                ...(p.weights.length>1 ? {
                  "Menor peso":quantity(Math.min(...p.weights),"kg"),
                  "Maior peso":quantity(Math.max(...p.weights),"kg"),
                } : {})
              }} />
              {p.weights.length>1 && <details><summary>Ver {p.weights.length} registros em ordem cronológica</summary>
                <ol className="cr-learning">{p.weights.map((kg,i)=><li key={i}>{quantity(kg,"kg")}</li>)}</ol>
              </details>}
            </Panel>}
          </>
        )}
        {p &&
          chosen === 3 &&
          skills.filter(g=>g.slice(1).some(k=>number(levels[k]))).map((g) => (
            <Panel key={g[0]} icon={BicepsFlexed} title={g[0]!}>
              <Progress names={g.slice(1).filter(k=>number(levels[k]))} levels={levels} xp={native?.xp} />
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
        {p && own && chosen === 5 && (
          <>
            {([["reading","Livros e revistas"],["videos","Fitas VHS · trechos reconhecidos"],["recipes","Receitas conhecidas"]] as const).map(([key,title])=>{
              const entries=p.learning?.[key];
              if (!entries?.length && !(key==="recipes" && p.learning?.known!=null)) return null;
              return <Panel key={key} icon={BookOpen} title={title}>
                {key==="recipes" && p.learning?.known!=null && <p>{fmt(p.learning.known)} conhecidas, incluindo as iniciais.</p>}
                <ul className="cr-learning">{entries?.map(t=><li key={t}>{t}</li>)}</ul>
              </Panel>;
            })}
            {!!Object.keys(p.gains||{}).length && <Panel icon={Activity} title="Progresso observado nesta vida">
              <Bars items={p.gains} sort unit=" XP" />
            </Panel>}
            {!p.learning?.reading?.length && !p.learning?.videos?.length &&
             !p.learning?.recipes?.length && p.learning?.known==null && !Object.keys(p.gains||{}).length &&
             <Panel icon={BookOpen} title="Aprendizado">
               <p>{p.learning ? "Ainda não há leituras, fitas ou ganhos de XP identificados nesta vida." : "O servidor ainda não enviou o histórico de leitura e de fitas desta vida."}</p>
               <button onClick={()=>go(3)}>Ver habilidades atuais <ChevronRight /></button>
             </Panel>}
          </>
        )}
        {p && chosen === 6 && (
          <>
            <Panel icon={Compass} title="Mapa do personagem">
              {own && !demo && tracking && p.id && !p.archived && p.dead===false &&
                (!p.point || p.point.source==="save" || Date.now()-p.point.at>45000) &&
                <RequestPoint key={p.id} uid={uid} life={p.id} />}
              {own && p.point ? (
                <Region key={ident(p)} dead={p.dead} point={p.point} />
              ) : own && !demo ? (
                <div role="status">
                  {p.archived || p.dead ? <p>Esta vida terminou sem posição exata registrada.</p> : (
                    <>
                      <EnablePoint tracking={tracking} activate={activate}/>
                      {tracking && p.pointNotice && <p>{p.pointNotice}</p>}
                    </>
                  )}
                  <button disabled className="sv-btn">Abrir posição no mapa B42 · sem coordenadas</button>
                </div>
              ) : <p>Posição privada ou indisponível.</p>}
              {own && !demo && <p><a href="#compartilhar">Configurar localização e privacidade</a></p>}
            </Panel>
          </>
        )}
        {chosen === 7 && (
          <>
            <Panel icon={Clock3} title="Vidas registradas">
              <Lines
                items={{
                  "Personagens conhecidos": list.length,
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
                  "Tempo real conectado (medido)": durationSeconds(real),
                  "Tempo total no mundo": dur(hours),
                  "Sessões observadas": fmt(total("segments")),
                  "Zumbis no total": fmt(kills),
                  "Média de zumbis abatidos":
                    list.every((l) => number(l.hours) && l.hours! > 0 && number(l.kills))
                      ? dailyZombieAverage(kills,hours)
                      : "Sem leitura",
                  "Sobrevivência média":
                    hours != null ? dur(hours / list.filter((l) => number(l.hours)).length) : "Sem leitura",
                  "Maior sobrevivência": best("hours")
                    ? best("hours")?.character + " · " + dur(best("hours")?.hours)
                    : "Sem registro",
                  "Recorde de abates": best("kills")
                    ? best("kills")?.character + " · " + fmt(best("kills")?.kills)
                    : "Sem leitura",
                }}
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
                Maior valor primeiro. Empates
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
