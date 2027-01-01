import { useEffect, useState, createElement } from "react";
export type Point = { x: number; y: number; z?: number; at: number; source: "live" | "save" };
export const coordinate = (p: Point) =>
  "X " + p.x + " · Y " + p.y + (p.z != null ? " · Z " + p.z : "");
export const stamp = (at: number) =>
  new Date(at).toLocaleString("pt-BR", {
    timeZone: "America/Fortaleza",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

export type Consent = {
  tracking?: boolean | undefined;
  activate?: (() => Promise<boolean>) | undefined;
};
export function EnablePoint({ tracking, activate }: Consent) {
  const [state, set] = useState("");
  if (tracking)
    return (
      <p>
        Posição exata ativada. O mapa e o link aparecerão juntos quando o servidor confirmar o ponto.
      </p>
    );
  if (!activate) return null;
  return (
    <div>
      <p>
        Ative uma vez para o mapa acompanhar automaticamente seus personagens. O portal guarda a última posição e só a compartilha se você autorizar.
      </p>
      <button
        type="button"
        className="ex-gold"
        disabled={state === "Aguarde…"}
        onClick={async () => {
          set("Aguarde…");
          set((await activate()) ? "" : "Não foi possível ativar. Confira sua sessão.");
        }}
      >
        Ativar minha posição exata
      </button>
      <span role="status">{state}</span>
    </div>
  );
}
export function RequestPoint({uid,life}:{uid:string;life:string}) {
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    setFailed(false);
    fetch("/api/meu-jogo",{
      method:"POST",signal:ctrl.signal,cache:"no-store",
      headers:{"Content-Type":"application/json","X-Conta":uid},
      body:JSON.stringify({action:"requestPoint",target:life})
    }).then(res=>{if(!res.ok&&!ctrl.signal.aborted)setFailed(true)})
      .catch(()=>{if(!ctrl.signal.aborted)setFailed(true)});
    return ()=>ctrl.abort();
  },[uid,life]);
  return failed?<p role="alert">Não foi possível solicitar uma nova posição. A ficha continuará consultando o portal.</p>:null;
}
export function WorldMap({ point }: { point: Point }) {
  useEffect(() => {
    if (!document.querySelector('script[src="/mapa.js?v=exact17"]')) {
      const js = document.createElement("script");
      js.src = "/mapa.js?v=exact17";
      document.head.appendChild(js);
    }
  }, []);
  return createElement("carcara-mapa", {
    x: point.x,
    y: point.y,
    kind: "exact",
    "aria-label": "Mapa do jogo · "+coordinate(point),
  });
}
export function Region({ point, dead }: { point: Point; dead: boolean | null }) {
  const [now, clock] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => clock(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);
  const age = Math.max(0, Math.floor((now - point.at) / 1000));
  return (
    <>
      <p>
        <b>{coordinate(point)}</b> ·{" "}
        {point.source === "save" ? "Posição do salvamento observada" : "Leitura do jogo"} em{" "}
        {stamp(point.at)} (Fortaleza).{" "}
        {dead
          ? "Posição anterior ou próxima à morte."
          : point.source === "save"
            ? "Sem confirmação ao vivo. O salvamento pode estar atrasado."
            : age > 45
              ? "Sinal atrasado. Este é o último ponto confirmado."
              : "Recebida há " + age + " s."}
      </p>
      <WorldMap point={point} />
      <p>Verde indica mata, azul indica água, bege indica vias e dourado indica edificações.</p>
    </>
  );
}
