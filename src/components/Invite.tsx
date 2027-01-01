import React, { useEffect, useRef, useState } from "react";
import type { Life } from "./Career";
import { EnablePoint, WorldMap, type Consent, coordinate, stamp } from "./Region";
import { quantity } from "../lib/measurements";
import QRCode from "qrcode-terminal/vendor/QRCode/index.js";
import "./invite.css";

const clock = (hours: number) => {
  const s = Math.round(hours * 3600),
    h = Math.floor(s / 3600),
    m = Math.floor(s / 60) % 60;
  return [h ? h + " h" : "", m ? m + " min" : "", !h && !m ? (s % 60) + " s" : ""]
    .filter(Boolean)
    .join(" ");
};
type Gain = { hours?: number; kills?: number; xp?: number };
export type Recap = { start: number; today: Gain; week: Gain };
type MapBase = { image: HTMLImageElement; bounds: [number, number, number, number] };
const picture = async (url: string) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};
type Ticket = {
  link: string;
  expires: number;
  server: string | null;
  card: {
    created: number;
    name: string;
    profession?: string;
    state: string;
    stats?: string[][];
    note: string;
    place: string;
    story?: string;
  };
};
function Poster({
  life,
  close,
  uid,
  tracking,
  activate,
}: Consent & { life: Life; close: () => void; uid: string }) {
  const [ticket, setTicket] = useState<Ticket & { snapshot: Life }>();
  const p = ticket?.snapshot ?? life;
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [period, choose] = useState<"life" | "today" | "week">("week"),
    [mode, locate] = useState("none"),
    [stats, show] = useState(true),
    [note, write] = useState("Bora jogar comigo?");
  const [ready, setReady] = useState(false),
    [base, setBase] = useState<MapBase>(),
    [notice, say] = useState("");
  const [art, setArt] = useState<HTMLImageElement>();

  const point = mode === "exact" ? p.point : undefined;
  const [meeting, pick] = useState<[number, number]>();
  const area = mode === "meeting" ? meeting : mode === "area" || point ? p.area : undefined;
  const needsMap = mode !== "none";
  const place = point
    ? coordinate(point) +
      " · " +
      (point.source === "live" ? "amostra" : "posição salva observada") +
      " " +
      stamp(point.at) +
      " BRT"
    : area
      ? mode === "meeting"
        ? "Área de encontro · 1 km²"
        : "Região aproximada · 1 km²"
      : "";

  const [busy, wait] = useState(false);
  const [population, pop] = useState<string>();
  useEffect(() => {
    fetch("/api/carcara-local", { cache: "no-store" })
      .then((r) => r.json())
      .then(({ reading: r }) => {
        if (r) pop(r.players + "/" + r.max);
      })
      .catch(() => {});
  }, []);
  async function request(revoke = false) {
    wait(true);
    say("");
    try {
      const res = await fetch("/api/meu-jogo", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Conta": uid },
        body: JSON.stringify({
          action: revoke ? "revokeInvites" : "invite",
          target: p.id,
          config: revoke
            ? undefined
            : { note, period, stats, mode, area, x: point?.x, y: point?.y, z: point?.z },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        say(data.error || "Reabra a ficha e confira sua sessão.");
        return;
      }
      if (revoke) {
        setTicket(undefined);
        say("Links desativados para este personagem.");
        return;
      }
      if (!data.link?.startsWith(location.origin + "/convite/")) throw Error();
      setTicket({ ...data, snapshot: p });
    } catch {
      say("Não foi possível confirmar a operação. Confira a conexão e tente novamente.");
    } finally {
      wait(false);
    }
  }
  const link = ticket?.link;
  const card = ticket?.card;
  const name = p.character || "Sobrevivente";
  const label = period === "life" ? "Nesta vida" : period === "week" ? "Últimos 7 dias" : "Hoje";
  const delta = period === "life" ? undefined : p.recap?.[period];
  const totals = [
    p.kills != null ? quantity(p.kills) + " zumbis abatidos" : "",
    p.hours != null ? clock(p.hours) + " no jogo" : "",
  ].filter(Boolean);
  const progress = [
    delta?.kills ? "+" + quantity(delta.kills) + " abates" : "",
    delta?.hours ? "+" + clock(delta.hours) + " no jogo" : "",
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
  const message = card
    ? [
        "🦅 Carcará do Sertão • Project Zomboid B42",
        card.note,
        card.state + " • " + card.name + (card.profession ? " · " + card.profession : ""),
        card.stats
          ?.slice(0, 2)
          .filter(([v]) => v !== "—")
          .map(([v, k]) => v + " " + k?.toLowerCase())
          .join(" · "),
        card.story,
        card.place ? "📍 " + card.place : "",
        "Abra o convite e veja como entrar 👇",
        link,
      ]
        .filter(Boolean)
        .join("\n")
    : [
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
    Promise.all([picture("/gameplay.webp"), document.fonts.load("40px Carcara").catch(() => [])])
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
    setReady(false);
    if (!art) return;
    const c = canvas.current!.getContext("2d");
    if (!c) return;
    const gold = "#ffc354",
      paper = "#fff5db",
      ink = "#111910";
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
    box(0, 0, 1080, 1350, "#0e100a");
    c.drawImage(art, 0, 66, 1080, 687);
    const shade = c.createLinearGradient(0, 0, 0, 780);
    shade.addColorStop(0, "#080a04");
    shade.addColorStop(0.08, "#080a04");
    shade.addColorStop(0.3, "#080a0400");
    shade.addColorStop(0.68, "#080a0400");
    shade.addColorStop(1, "#0e100a");
    c.fillStyle = shade;
    c.fillRect(0, 0, 1080, 780);
    c.save();
    c.translate(60, 57);
    c.strokeStyle = gold;
    c.lineWidth = 5;
    for (const r of [16, 29])
      for (const t of [0, Math.PI]) {
        c.beginPath();
        c.arc(0, -7, r, t - 0.85, t + 0.85);
        c.stroke();
      }
    c.beginPath();
    c.moveTo(-13, 27);
    c.lineTo(0, -7);
    c.lineTo(13, 27);
    c.moveTo(-9, 16);
    c.lineTo(9, 16);
    c.stroke();
    c.restore();
    line("CARCARÁ DO SERTÃO", 112, 76, 48, paper, 530);
    const online = ticket ? ticket.server : population;
    if (online) {
      c.beginPath();
      c.arc(771, 56, 10, 0, Math.PI * 2);
      c.fillStyle = "#84fa46";
      c.fill();
      line("ONLINE   " + online, 797, 72, 39, paper, 250);
    } else line("PROJECT ZOMBOID", 730, 72, 36, paper, 310);
    c.shadowColor = "#000d";
    c.shadowBlur = 16;
    line("BORA JOGAR", 30, 802, 131, paper, 560);
    line("COMIGO?", 605, 802, 131, "#ffcc25", 442);
    c.shadowBlur = 0;
    const job = stats ? (card?.profession ?? p.profession) : "";
    c.save();
    c.translate(68, 872);
    c.strokeStyle = gold;
    c.lineWidth = 6;
    c.lineJoin = "round";
    c.stroke(new Path2D("M-15 15L-9 -5L16 -18L10 5ZM-3 0L4 -3"));
    c.restore();
    line((name + (job ? "    /    " + job : "")).toUpperCase(), 115, 892, 51, paper, 920);
    box(38, 917, 1004, 2, "#ae924b");
    const items = card?.stats ?? [
      [p.kills != null ? quantity(p.kills) : "—", "Zumbis abatidos"],
      [p.hours != null ? clock(p.hours) : "—", "Tempo no jogo"],
      period === "life"
        ? strongest
          ? ["Nível " + strongest[1], strongest[0]]
          : [status, "Personagem"]
        : [delta?.xp ? "+" + quantity(delta.xp) + " XP" : "—", label],
    ];
    c.textAlign = "center";
    if (stats) {
      items.forEach(([value, key], i) => {
        const x = 200 + i * 340;
        c.save();
        c.translate(x - 128, 968);
        c.strokeStyle = gold;
        c.lineWidth = 5;
        c.lineJoin = "round";
        c.lineCap = "round";
        const icon = [
          "M-13 19V11 A20 20 0 1 1 13 11V19H-13ZM-9 -2H-6M6 -2H9M-4 19V13M4 19V13",
          "M0 -21A21 21 0 1 1 -0.1 -21ZM0 -12V0L10 6",
          "M-19 16L0 2L19 16M-19 -3L0 -17L19 -3",
        ][i];
        if (icon) c.stroke(new Path2D(icon));
        c.restore();
        line(value || "—", x + 22, 989, 56, paper, 232);
        line((key || "").toUpperCase(), x, 1035, 29, gold, 300);
        if (i) box(x - 170, 948, 2, 82, "#806b34");
      });
    } else line("CARCARÁ DO SERTÃO   /   MULTIJOGADOR", 540, 1000, 48, gold, 975);
    c.textAlign = "left";
    if (area && base) {
      c.save();
      c.translate(0, -400);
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
          c.fillStyle = "#f21b21";
          c.fill();
          c.stroke();
        } else c.strokeRect(810, 596, 120, 120);
      }
      c.restore();
    }
    const where = card?.place ?? place;
    line(
      where ||
        (note.trim() && note.trim() !== "Bora jogar comigo?"
          ? note.trim()
          : card?.story || (stats ? headline : "Junte-se ao grupo")),
      40,
      1097,
      33,
      paper,
      990,
      "Arial",
    );
    box(38, 1135, link ? 775 : 1004, 116, "#ffc219");
    c.textAlign = "center";
    line("ENTRE PARA O GRUPO", link ? 389 : 500, 1215, 65, "#111308", 590);
    c.save();
    c.translate(link ? 728 : 843, 1192);
    c.strokeStyle = "#141609";
    c.lineWidth = 9;
    c.stroke(new Path2D("M-20 20L20 -20M-18 -20H20V18"));
    c.restore();
    line(
      "PROJECT ZOMBOID   •   BUILD 42   •   PC",
      link ? 425 : 540,
      1310,
      30,
      paper,
      756,
      "monospace",
    );
    c.textAlign = "left";
    if (link) {
      const qr = new QRCode(-1, 0);
      qr.addData(link);
      qr.make();
      const count = qr.modules.length,
        scale = Math.floor(216 / (count + 8)),
        edge = Math.floor((216 - count * scale) / 2);
      box(830, 1117, 216, 216, "white");
      qr.modules.forEach((row, y) =>
        row.forEach((bit, x) => {
          if (bit) box(830 + edge + x * scale, 1117 + edge + y * scale, scale, scale, "black");
        }),
      );
    }
    setReady(true);
  }, [art, base, message, stats, period, mode, ticket, population, area, point]);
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
          <fieldset disabled={busy || !!ticket} style={{ minWidth: 0, border: 0, padding: 0 }}>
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
                  Região aproximada · 1 km²
                </option>
                <option value="exact">Última posição registrada · ponto vermelho (1 hora)</option>
                <option value="meeting">Escolher área de encontro</option>
              </select>
            </label>
            {mode === "exact" && !point && <EnablePoint tracking={tracking} activate={activate} />}
            {point&&<p>{coordinate(point)} · {stamp(point.at)} · {point.source==="save"?"Salvamento, sem confirmação ao vivo":"Última leitura do jogo"}</p>}
            {area && <WorldMap area={area} point={point} meeting={mode === "meeting"} />}
            {mode === "meeting" && (
              <>
                <p>Toque em uma área para combinar o encontro. Sua posição fica oculta.</p>
                {base ? (
                  <div
                    style={{ position: "relative", cursor: "crosshair" }}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect(),
                        [x, y, w, h] = base.bounds;
                      const a = x + ((e.clientX - r.left) * w) / r.width,
                        b = y + ((e.clientY - r.top) * h) / r.height;
                      if (a >= 0 && b >= 0)
                        pick([
                          Math.floor(a / 1000) * 1000 + 500,
                          Math.floor(b / 1000) * 1000 + 500,
                        ]);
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
                  ? "Nenhuma área escolhida."
                  : "Este convite não altera o acesso dos amigos à ficha."}
            </p>
          </fieldset>
          {!ticket ? (
            <>
              <p>
                Quem tiver o link verá os dados escolhidos por{" "}
                {mode === "exact" ? "1 hora" : "7 dias"}. O QR Code aparecerá no cartão ao criar o
                link.
              </p>
              <button
                className="ex-gold"
                disabled={busy || (needsMap && !area) || (mode === "exact" && !point)}
                onClick={() => request()}
              >
                {busy ? "Aguarde…" : "Criar link e QR Code"}
              </button>
            </>
          ) : (
            <>
              <p>
                Válido até {stamp(ticket.expires)} BRT. Ao editar, o link anterior continua válido
                até vencer ou ser revogado.
              </p>
              <div className="ex-row">
                <a href={ticket.link} target="_blank" rel="noreferrer">
                  Ver convite ↗
                </a>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(ticket.link);
                      say("Link copiado.");
                    } catch {
                      say(ticket.link);
                    }
                  }}
                >
                  Copiar link
                </button>
              </div>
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
              <button
                onClick={() => {
                  setTicket(undefined);
                  say("");
                }}
              >
                Editar e criar outro
              </button>
            </>
          )}
          <details>
            <summary>Gerenciar links deste personagem</summary>
            <p>
              Desativa todos os links desta vida. As imagens e mensagens já enviadas continuam nos
              aparelhos.
            </p>
            <button
              disabled={busy}
              onClick={() => {
                if (confirm("Desativar todos os links deste personagem?")) void request(true);
              }}
            >
              Revogar todos os links
            </button>
          </details>
          <p role="status" style={{ overflowWrap: "anywhere" }}>
            {notice ||
              "No celular, escolha WhatsApp ao compartilhar. No PC, anexe a imagem baixada à conversa."}
          </p>
        </div>
      </div>
    </dialog>
  );
}
export function Invite({
  life,
  map,
  uid,
  tracking,
  activate,
}: Consent & { life: Life; map: () => void; uid: string }) {
  const [snap, set] = useState<Life>();
  return (
    <div className="ex-bar">
      <button className="ex-gold" onClick={() => set(life)}>
        Convidar para jogar ↗
      </button>
      <button onClick={map}>Meu mapa</button>
      {snap && (
        <Poster
          uid={uid}
          life={life}
          tracking={tracking}
          activate={activate}
          close={() => set(undefined)}
        />
      )}
    </div>
  );
}
