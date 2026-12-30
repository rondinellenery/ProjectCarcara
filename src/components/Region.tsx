import { useEffect, useState, useRef } from "react";
export function Region({ area, dead }: { area: [number, number]; dead: boolean | null }) {
  const [bounds, load] = useState<number[] | null>();
  useEffect(() => {
    let active = true;
    let retry: ReturnType<typeof setTimeout>;
    const lookup = () => { void fetch("/api/mapa-mundo/bounds",{cache:"no-store"})
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (!active) return;
        if(Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>0&&b[3]>0)load(b);
        else {load(null); retry=setTimeout(lookup,60000);}
      })
      .catch(() => {
        if (active) {load(null);retry=setTimeout(lookup,60000);}
      });
    };
    lookup();
    return () => {
      clearTimeout(retry);
      active = false;
    };
  }, []);
  const [x, y, w, h] = bounds || [];
  const ready =
    x != null &&
    y != null &&
    w &&
    h &&
    area[0] >= x &&
    area[0] < x + w &&
    area[1] >= y &&
    area[1] < y + h;
  const modal = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const drag = useRef<[number, number] | null>(null);
  function focus(z: number) {
    z = Math.max(1, Math.min(16, z));
    setZoom(z);
    requestAnimationFrame(() => {
      const v = viewport.current;
      if (!v || x == null || y == null || !w || !h) return;
      v.scrollLeft = ((area[0] - x) / w) * v.scrollWidth - v.clientWidth / 2;
      v.scrollTop = ((area[1] - y) / h) * v.scrollHeight - v.clientHeight / 2;
    });
  }
  const map = ready ? (
    <div style={{ position: "relative", overflow: "hidden", aspectRatio: w / h }}>
      <img
        draggable={false}
        style={{ width: "100%", height: "100%", display: "block" }}
        onError={() => load(null)}
        src="/api/mapa-mundo"
        alt="Mapa gerado com os arquivos locais do mundo"
      />
      <div
        style={{
          position: "absolute",
          border: "3px solid #ffcc41",
          background: "#ffbf263d",
          left: ((area[0] - x - 500) * 100) / w + "%",
          top: ((area[1] - y - 500) * 100) / h + "%",
          width: 100000 / w + "%",
          height: 100000 / h + "%",
        }}
      />
    </div>
  ) : null;
  return (
    <>
      <p>
        {dead
          ? "Última região salva do personagem falecido. O local exato da morte não foi confirmado."
          : "Região do último salvamento. A posição pode ter mudado."}
      </p>
      <p>Setor aproximado · coluna {Math.floor(area[0]/1000)+1}, linha {Math.floor(area[1]/1000)+1} · grade de 1 km</p>
      {ready ? (
        <>
          <button
            aria-label="Ampliar mapa"
            style={{ display: "block", width: "100%", padding: 0, cursor: "zoom-in" }}
            onClick={() => {
              modal.current?.showModal();
              focus(2);
            }}
          >
            {map}
          </button>
          <button
            onClick={() => {
              modal.current?.showModal();
              focus(2);
            }}
          >
            Ampliar mapa ↗
          </button>
          <dialog ref={modal} className="cr-map-dialog" aria-label="Mapa da região">
            <div className="cr-actions">
              <button aria-label="Reduzir" onClick={() => focus(zoom / 1.5)}>
                −
              </button>
              <button onClick={() => focus(1)}>Mapa inteiro</button>
              <button onClick={() => focus(4)}>Região</button>
              <button aria-label="Aproximar" onClick={() => focus(zoom * 1.5)}>
                +
              </button>
              <button autoFocus onClick={() => modal.current?.close()}>
                Fechar ×
              </button>
            </div>
            <p>Arraste para mover · Use + e − para ampliar ou reduzir · Quadrado de 1 km</p>
            <div
              ref={viewport}
              style={{
                overflow: "auto",
                height: "70dvh",
                cursor: "grab",
                touchAction: "none",
                userSelect: "none",
              }}
              onPointerDown={(e) => {
                const v = e.currentTarget;
                v.setPointerCapture(e.pointerId);
                drag.current = [e.clientX + v.scrollLeft, e.clientY + v.scrollTop];
              }}
              onPointerMove={(e) => {
                if (drag.current) {
                  e.currentTarget.scrollLeft = drag.current[0] - e.clientX;
                  e.currentTarget.scrollTop = drag.current[1] - e.clientY;
                }
              }}
              onLostPointerCapture={() => (drag.current = null)}
              onWheel={(e) => {
                if (!e.ctrlKey) focus(zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2));
              }}
            >
              <div style={{ width: zoom * 100 + "%" }}>{map}</div>
            </div>
          </dialog>
        </>
      ) : (
        <p>
          {bounds === undefined
            ? "Lendo o mapa instalado…"
            : "Base cartográfica indisponível ou região fora dos limites do mapa."}
        </p>
      )}
      <p>
        Quadrado aproximado de 1 km de lado. O marcador não revela a posição exata.{" "}
        <a href="https://map.projectzomboid.com/" target="_blank" rel="noreferrer">
          Consultar mapa do jogo ↗
        </a>
      </p>
    </>
  );
}
