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
        Posição exata ativada. Aguardando o coletor confirmar as coordenadas deste personagem. A
        ficha atualiza automaticamente. Enquanto isso, a área amarela indica apenas a região.
      </p>
    );
  if (!activate) return null;
  return (
    <div>
      <p>
        Permita ao portal guardar a última posição de cada personagem. Só você a verá até escolher
        compartilhar.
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
export function WorldMap({
  point,
  area,
  meeting = false,
  owner = false,
}: {
  point?: Point | undefined;
  area: [number, number];
  meeting?: boolean;
  owner?: boolean;
}) {
  useEffect(() => {
    if (!document.querySelector('script[src="/mapa.js?v=pos15"]')) {
      const js = document.createElement("script");
      js.src = "/mapa.js?v=pos15";
      document.head.appendChild(js);
    }
  }, []);
  return createElement("carcara-mapa", {
    x: point?.x ?? area[0],
    y: point?.y ?? area[1],
    kind: point ? "exact" : owner ? "pending" : meeting ? "meeting" : "area",
  });
}
export function Region({
  area,
  dead,
  owner = false,
  point,
}: {
  point?: Point | undefined;
  area: [number, number];
  dead: boolean | null;
  owner?: boolean;
}) {
  const [now, clock] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => clock(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);
  const age = point ? Math.max(0, Math.floor((now - point.at) / 1000)) : 0;
  return (
    <>
      <p>
        {point ? (
          <>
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
          </>
        ) : dead ? (
          "Última região salva do personagem falecido. O local exato da morte não foi confirmado."
        ) : (
          "Região aproximada de 1 km². O centro da área não indica onde o personagem está."
        )}
      </p>
      <WorldMap area={area} point={point} owner={owner} />
      <p>Verde indica mata, azul indica água, bege indica vias e dourado indica edificações.</p>
    </>
  );
}
