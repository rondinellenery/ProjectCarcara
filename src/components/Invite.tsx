import React, { useEffect, useRef, useState } from "react";
import type { Life } from "./Career";
import { coordinate, stamp } from "./Region";
import { gameDuration, quantity } from "../lib/measurements";
import { matrix, target } from "./tutorial-qr";
import "./invite.css";

type Gain = { hours?: number; kills?: number; xp?: number };
export type Recap = { start: number; today: Gain; week: Gain };
type MapBase = { image: HTMLImageElement; bounds: [number, number, number, number] };
const picture = async (url: string) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};
function Poster({ life: p, close }: { life: Life; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [period, choose] = useState<"life" | "today" | "week">("life"),
    [mode, locate] = useState("none"),
    [stats, show] = useState(true),
    [note, write] = useState("Bora formar uma dupla no sertão?");
  const [ready, setReady] = useState(false),
    [base, setBase] = useState<MapBase>(),
    [notice, say] = useState("");
  const [art, setArt] = useState<HTMLImageElement>();
  const [now] = useState(() => stamp(Date.now()));
  const point = mode === "exact" ? p.point : undefined;
  const [meeting, pick] = useState<[number, number]>();
  const area = mode === "meeting" ? meeting : mode !== "none" ? p.area : undefined;
  const needsMap = mode !== "none";
  const place = point
    ? coordinate(point) +
      " · " +
      (point.source === "live" ? "amostra" : "salvamento consultado") +
      " " +
      stamp(point.at) +
      " BRT"
    : area
      ? (mode === "meeting" ? "Encontro · setor " : "Setor ") +
        (Math.floor(area[0] / 1000) + 1) +
        " / " +
        (Math.floor(area[1] / 1000) + 1) +
        " · área de 1 km²"
      : "";
  const link = window.location.origin + "/jogar";
  const name = p.character || "Sobrevivente";
  const label = period === "life" ? "Nesta vida" : period === "week" ? "Últimos 7 dias" : "Hoje";
  const delta = period === "life" ? undefined : p.recap?.[period];
  const totals = [
    p.kills != null ? quantity(p.kills) + " zumbis abatidos" : "",
    p.hours != null ? gameDuration(p.hours) + " no jogo" : "",
  ].filter(Boolean);
  const progress = [
    delta?.kills ? "+" + quantity(delta.kills) + " abates" : "",
    delta?.hours ? "+" + gameDuration(delta.hours) + " no jogo" : "",
    delta?.xp ? "+" + quantity(delta.xp) + " XP" : "",
  ].filter(Boolean);
  const strongest = Object.entries(p.native253?.levels || {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])[0];
  const headline =
    period === "life"
      ? strongest
        ? strongest[0] + " · nível " + strongest[1]
        : p.dead
          ? "Uma vida no memorial"
          : "Em busca de aliados"
      : progress.join("   /   ") || "Sem avanço medido neste período";
  const status = p.dead
    ? "Memorial"
    : p.archived
      ? "Vida arquivada"
      : p.online
        ? "Em jogo"
        : "Última ficha";
  const message = [
    "🦅 Carcará do Sertão • Project Zomboid B42",
    note.trim(),
    status + " • " + name + (stats && p.profession ? " · " + p.profession : ""),
    stats && totals.length ? "Nesta vida • " + totals.join(" · ") : "",
    stats && (period !== "life" || strongest) ? label + " • " + headline : "",
    place ? "📍 " + place : "",
    "Como entrar no servidor 👇",
    link,
  ]
    .filter(Boolean)
    .join("\n");
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    Promise.all([picture("/sertao.webp"), document.fonts.load("40px Carcara").catch(() => [])])
      .then(([img]) => setArt(img))
      .catch(() => say("A ilustração não carregou. Você ainda pode enviar o texto."));
    return () => {
      d.close();
    };
  }, []);
  useEffect(() => {
    if (!needsMap || base) return;
    let active = true;
    fetch("/api/mapa-mundo/bounds", { cache: "no-store" })
      .then((r) => r.json())
      .then(async (bounds) => {
        if (
          Array.isArray(bounds) &&
          bounds.length === 4 &&
          bounds.every(Number.isFinite) &&
          bounds[2] > 0 &&
          bounds[3] > 0
        ) {
          const image = await picture("/api/mapa-mundo");
          if (active) setBase({ bounds: bounds as MapBase["bounds"], image });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [needsMap]);
  React.useLayoutEffect(() => {
    say("");
    setReady(false);
    if (!art) return;
    const c = canvas.current!.getContext("2d");
    if (!c) return;
    const gold = "#ffc354",
      paper = "#fff5db",
      ink = "#111910",
      muted = "#b6c2a8";
    function box(x: number, y: number, w: number, h: number, color: string) {
      c!.fillStyle = color;
      c!.fillRect(x, y, w, h);
    }
    function line(
      t: string,
      x: number,
      y: number,
      size: number,
      color = paper,
      width = 940,
      font = "Carcara, sans-serif",
    ) {
      c!.fillStyle = color;
      c!.font = size + "px " + font;
      c!.fillText(t, x, y, width);
    }
    box(0, 0, 1080, 1350, ink);
    const sw = Math.min(art.width, art.height * 1.65);
    c.drawImage(art, Math.max(0, art.width * 0.737 - sw), 0, sw, art.height, 0, 0, 1080, 660);
    const shade = c.createLinearGradient(0, 0, 0, 655);
    shade.addColorStop(0, "#0b120bf0");
    shade.addColorStop(0.44, "#101a1014");
    shade.addColorStop(1, ink);
    c.fillStyle = shade;
    c.fillRect(0, 0, 1080, 660);
    box(60, 58, 10, 44, gold);
    line("CARCARÁ DO SERTÃO", 87, 94, 40, paper);
    line("PROJECT ZOMBOID   /   B42", 672, 91, 24, gold, 350, "monospace");
    line("VEM PRO", 58, 257, 108);
    line("SERTÃO", 55, 396, 146, gold);
    box(60, 512, 960, 2, "#ffdc9088");
    line(status.toUpperCase() + "    /    " + now + " BRT", 60, 568, 27, gold, 940, "monospace");
    line(name.toUpperCase(), 56, 672, 96, paper, area ? 640 : 965);
    line(
      stats && p.profession ? p.profession : "Carcará do Sertão",
      62,
      725,
      35,
      muted,
      640,
      "Arial",
    );
    if (area && base) {
      const {
        bounds: [x, y, w, h],
        image,
      } = base;
      const cx = point ? point.x + 0.5 : area[0],
        cy = point ? point.y + 0.5 : area[1];
      if (cx >= x && cy >= y && cx < x + w && cy < y + h) {
        const size = point ? 550 : 1750;
        box(720, 548, 300, 216, gold);
        box(723, 551, 294, 210, ink);
        c.drawImage(
          image,
          ((cx - x - size * 0.7) * image.width) / w,
          ((cy - y - size * 0.5) * image.height) / h,
          (size * 1.4 * image.width) / w,
          (size * image.height) / h,
          723,
          551,
          294,
          210,
        );
        c.strokeStyle = paper;
        c.lineWidth = 4;
        if (point) {
          c.beginPath();
          c.arc(870, 656, 11, 0, Math.PI * 2);
          c.fillStyle = "#ef4328";
          c.fill();
          c.stroke();
        } else c.strokeRect(810, 596, 120, 120);
      }
    }
    if (place) line(place, 60, 801, 29, gold, 960, "monospace");
    box(60, 830, 960, 152, "#212d20");
    box(60, 830, 7, 152, gold);
    line(
      stats ? totals.join("   /   ") || "Carcará do Sertão" : "PROJECT ZOMBOID   /   MULTIJOGADOR",
      90,
      891,
      39,
      paper,
      890,
    );
    line(
      stats
        ? (period === "life" ? "" : label + "   ·   ") + headline
        : "Junte-se à nossa comunidade",
      90,
      948,
      30,
      gold,
      890,
      "Arial",
    );
    line(note.trim() || "Vamos jogar juntos?", 60, 1060, 46, paper, 958);
    box(0, 1110, 1080, 240, gold);
    line("ENTRE NO SERVIDOR", 59, 1202, 60, ink, 732);
    line("Confira o passo a passo para jogar", 61, 1252, 32, ink, 730, "Arial");
    line(new URL(link).host + "/jogar", 62, 1300, 24, ink, 740, "monospace");
    if (link === target) {
      box(821, 1128, 205, 205, "white");
      matrix.forEach((row, j) =>
        [...row].forEach((b, i) => {
          if (b === "1") box(841 + i * 5, 1148 + j * 5, 5, 5, "black");
        }),
      );
    }
    setReady(true);
  }, [art, base, message, stats, period, mode]);
  function file() {
    const bin = atob(canvas.current!.toDataURL("image/png").split(",")[1]!);
    return new File([Uint8Array.from(bin, (v) => v.charCodeAt(0))], "Carcara.png", {
      type: "image/png",
    });
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file());
    a.download = "Carcara.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function share() {
    try {
      const files = [file()];
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files, text: message });
        return;
      }
      download();
      say("Cartão baixado. Abra o WhatsApp pelo botão de texto e anexe o PNG à conversa.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") say("Baixe a imagem e anexe à conversa no WhatsApp.");
    }
  }
  return (
    <dialog className="expedition" ref={dialog} aria-label="Criar convite" onCancel={close}>
      <div className="ex-grid">
        <div className="ex-preview">
          <canvas width={1080} height={1350} ref={canvas} aria-label={message} />
        </div>
        <div className="ex-controls">
          <button className="ex-close" onClick={close} aria-label="Fechar convite">
            ×
          </button>
          <small>CARCARÁ / CONVITE</small>
          <h2>Chame sua turma</h2>
          <label>
            Sua chamada
            <input maxLength={58} value={note} onChange={(e) => write(e.target.value)} />
          </label>
          <label>
            <input type="checkbox" checked={stats} onChange={(e) => show(e.target.checked)} />{" "}
            Mostrar profissão e desempenho
          </label>
          {stats && (
            <>
              <label>
                Resumo
                <select value={period} onChange={(e) => choose(e.target.value as typeof period)}>
                  <option value="life">Nesta vida</option>
                  <option value="today">Hoje</option>
                  <option value="week">Últimos 7 dias</option>
                </select>
              </label>
              <p>
                Totais da vida e ganhos registrados por dia em Fortaleza
                {p.recap ? " desde " + stamp(p.recap.start) : " a partir da primeira coleta"}. A
                semana inclui hoje.
              </p>
            </>
          )}
          <label>
            Localização neste convite
            <select value={mode} onChange={(e) => locate(e.target.value)}>
              <option value="none">Ocultar localização</option>
              <option value="area" disabled={!p.area}>
                Só o setor de 1 km
              </option>
              <option value="exact" disabled={!p.point}>
                Ponto exato registrado
              </option>
              <option value="meeting">Escolher setor de encontro</option>
            </select>
          </label>
          {mode === "meeting" && (
            <>
              <p>Toque em um setor para combinar o encontro. Sua posição fica oculta.</p>
              {base ? (
                <div
                  style={{ position: "relative", cursor: "crosshair" }}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect(),
                      [x, y, w, h] = base.bounds;
                    const a = x + ((e.clientX - r.left) * w) / r.width,
                      b = y + ((e.clientY - r.top) * h) / r.height;
                    if (a >= 0 && b >= 0)
                      pick([Math.floor(a / 1000) * 1000 + 500, Math.floor(b / 1000) * 1000 + 500]);
                  }}
                >
                  <img
                    src={base.image.src}
                    alt="Mapa do encontro"
                    style={{
                      width: "100%",
                      display: "block",
                      aspectRatio: base.bounds[2] / base.bounds[3],
                    }}
                  />
                  {meeting && (
                    <span
                      style={{
                        position: "absolute",
                        pointerEvents: "none",
                        border: "2px solid #ffd05c",
                        background: "#ffb54177",
                        left: (100 * (meeting[0] - 500 - base.bounds[0])) / base.bounds[2] + "%",
                        top: (100 * (meeting[1] - 500 - base.bounds[1])) / base.bounds[3] + "%",
                        width: 100000 / base.bounds[2] + "%",
                        height: 100000 / base.bounds[3] + "%",
                      }}
                    />
                  )}
                </div>
              ) : (
                <p>Sem mapa disponível por enquanto. Você pode enviar sem localização.</p>
              )}
            </>
          )}
          <p>
            {place
              ? "O cartão mostra uma posição fixa. Quem receber poderá encaminhá-la."
              : mode === "meeting"
                ? "Nenhum setor escolhido."
                : p.point
                  ? "Este convite não altera o acesso dos amigos à ficha."
                  : "Para habilitar o ponto, ative a posição exata no painel de compartilhamento e aguarde uma leitura."}
          </p>
          <details>
            <summary>Conferir texto do WhatsApp</summary>
            <p style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{message}</p>
          </details>
          <button className="ex-gold" disabled={!ready} onClick={share}>
            Compartilhar cartão
          </button>
          <div className="ex-row">
            <a
              href={"https://wa.me/?text=" + encodeURIComponent(message)}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp · texto
            </a>
            <button disabled={!ready} onClick={download}>
              Baixar PNG
            </button>
          </div>
          <p role="status">
            {notice ||
              "No celular, escolha WhatsApp ao compartilhar. No PC, anexe a imagem baixada à conversa."}
          </p>
        </div>
      </div>
    </dialog>
  );
}
export function Invite({ life, map }: { life: Life; map: () => void }) {
  const [snap, set] = useState<Life>();
  return (
    <div className="ex-bar">
      <button className="ex-gold" onClick={() => set(life)}>
        Convidar para jogar ↗
      </button>
      <button onClick={map}>Meu mapa</button>
      {snap && <Poster life={snap} close={() => set(undefined)} />}
    </div>
  );
}
