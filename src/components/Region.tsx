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
        Aguardando coordenadas do coletor. A ficha atualiza automaticamente. Se a vida já terminou,
        pode não existir uma posição exata.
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
}: {
  point?: Point | undefined;
  area: [number, number];
  meeting?: boolean;
}) {
  useEffect(() => {
    if (!document.querySelector('script[src="/mapa.js?v=net12"]')) {
      const js = document.createElement("script");
      js.src = "/mapa.js?v=net12";
      document.head.appendChild(js);
    }
  }, []);
  return createElement("carcara-mapa", {
    x: point?.x ?? area[0],
    y: point?.y ?? area[1],
    kind: point ? "exact" : meeting ? "meeting" : "area",
  });
}
export function Region({
  area,
  dead,
  point,
}: {
  point?: Point | undefined;
  area: [number, number];
  dead: boolean | null;
}) {
  return (
    <>
      <p>
        {point ? (
          <>
            <b>{coordinate(point)}</b> ·{" "}
            {point.source === "save" ? "Salvamento consultado" : "Última amostra do jogador"} em{" "}
            {stamp(point.at)} (Fortaleza).{" "}
            {dead ? "Posição anterior ou próxima à morte." : "A posição pode ter mudado."}
          </>
        ) : dead ? (
          "Última região salva do personagem falecido. O local exato da morte não foi confirmado."
        ) : (
          "Região do último salvamento. A posição pode ter mudado."
        )}
      </p>
      <WorldMap area={area} point={point} />
      <p>Verde indica mata, azul indica água, bege indica vias e dourado indica edificações.</p>
    </>
  );
}
