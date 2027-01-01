import { db, cloud } from "./accounts.mjs";
import { randomBytes } from "node:crypto";
import { quantity } from "../src/lib/measurements.ts";
const clock = (hours) => {
  const s = Math.round(hours * 3600),
    h = Math.floor(s / 3600),
    m = Math.floor(s / 60) % 60;
  return [h ? h + " h" : "", m ? m + " min" : "", !h && !m ? (s % 60) + " s" : ""]
    .filter(Boolean)
    .join(" ");
};
export function setupInvites() {
  db.exec(`
 CREATE TABLE IF NOT EXISTS gameplay_invites(code TEXT PRIMARY KEY,uid TEXT,life TEXT,expires INTEGER,precise INTEGER,card TEXT);
 CREATE INDEX IF NOT EXISTS invite_expiry ON gameplay_invites(expires);
 CREATE INDEX IF NOT EXISTS invite_owner ON gameplay_invites(uid,life);
 CREATE TRIGGER IF NOT EXISTS forget_invites AFTER DELETE ON bridge_links BEGIN DELETE FROM gameplay_invites WHERE uid=OLD.uid; END;
 CREATE TRIGGER IF NOT EXISTS hide_invites AFTER INSERT ON bridge_hidden BEGIN DELETE FROM gameplay_invites WHERE life=NEW.id; END;
 `);
  prune();
  setInterval(prune, 600000).unref();
}
function prune() {
  db.prepare("DELETE FROM gameplay_invites WHERE expires<=?").run(Date.now());
}
export function revoke(uid, life) {
  return db.prepare("DELETE FROM gameplay_invites WHERE uid=? AND life=?").run(uid, life).changes;
}
export function forgetPoints(uid) {
  db.prepare("DELETE FROM gameplay_invites WHERE uid=? AND precise=1").run(uid);
}
const time = (at) =>
  new Date(at).toLocaleString("pt-BR", {
    timeZone: "America/Fortaleza",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
const sector = (a) =>
  Array.isArray(a) &&
  a.length === 2 &&
  a.every((v) => Number.isSafeInteger(v) && v >= 500 && v <= 150500 && v % 1000 === 500);
export function issue(uid, p, c, status) {
  if (
    !p?.id ||
    !c ||
    !["none", "area", "exact", "meeting"].includes(c.mode) ||
    !["today", "week", "life"].includes(c.period) ||
    typeof c.stats !== "boolean" ||
    typeof c.note !== "string" ||
    c.note.length > 58
  )
    return null;
  const precise = c.mode === "exact";
  let place = "";
  if (precise) {
    const q = p.point;
    if (!q || q.x !== c.x || q.y !== c.y || q.z !== c.z) return null;
    place =
      "X " +
      q.x +
      " · Y " +
      q.y +
      (q.z == null ? "" : " · Z " + q.z) +
      " · " +
      (q.source === "live" ? "amostra" : "salvamento consultado") +
      " " +
      time(q.at) +
      " BRT";
  } else if (c.mode !== "none") {
    const area = c.mode === "meeting" ? c.area : p.area;
    if (!sector(area) || JSON.stringify(area) !== JSON.stringify(c.area)) return null;
    place = c.mode === "meeting" ? "Área de encontro · 1 km²" : "Região aproximada · 1 km²";
  }
  prune();
  if (db.prepare("SELECT COUNT(*) AS n FROM gameplay_invites WHERE uid=?").get(uid).n >= 100)
    return null;
  const created = Date.now(),
    expires = created + (precise ? 3600000 : 604800000),
    code = randomBytes(18).toString("base64url");
  const state = p.dead
    ? "Memorial"
    : p.archived
      ? "Vida arquivada"
      : p.online
        ? "Em jogo"
        : "Última ficha";
  const card = { name: p.character || "Sobrevivente", state, place, note: c.note.trim(), created };
  if (precise) card.geo = { kind: "exact", x: p.point.x, y: p.point.y };
  else if (c.mode !== "none") card.geo = { kind: c.mode, x: c.area[0], y: c.area[1] };
  if (c.stats) {
    const d = p.recap?.[c.period],
      best = Object.entries(p.native253?.levels || {})
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])[0];
    card.profession = p.profession || "";
    card.stats = [
      [Number.isFinite(p.kills) ? quantity(p.kills) : "—", "Zumbis abatidos"],
      [Number.isFinite(p.hours) ? clock(p.hours) : "—", "Tempo no jogo"],
      c.period === "life"
        ? best
          ? ["Nível " + best[1], best[0]]
          : [state, "Personagem"]
        : [
            d?.xp ? "+" + quantity(d.xp) + " XP" : "—",
            c.period === "today" ? "Hoje" : "Últimos 7 dias",
          ],
    ];
    if (c.period !== "life") {
      const changes = [
        d?.kills ? "+" + quantity(d.kills) + " abates" : "",
        d?.hours ? "+" + clock(d.hours) + " no jogo" : "",
        d?.xp ? "+" + quantity(d.xp) + " XP" : "",
      ].filter(Boolean);
      if (changes.length)
        card.story =
          (c.period === "today" ? "Hoje" : "Últimos 7 dias") + " · " + changes.join(" / ");
    }
  }
  db.prepare("INSERT INTO gameplay_invites VALUES(?,?,?,?,?,?)").run(
    code,
    uid,
    p.id,
    expires,
    Number(precise),
    JSON.stringify(card),
  );
  return {
    card,
    link: cloud + "/convite/" + code,
    expires,
    server: status ? status.players + "/" + status.max : null,
  };
}
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
function active(code) {
  const row =
    /^[\w-]{24}$/.test(code) &&
    db
      .prepare("SELECT card,expires FROM gameplay_invites WHERE code=? AND expires>?")
      .get(code, Date.now());
  return row;
}
export function hasInviteMap(code) {
  const row = active(code);
  return !!(row && JSON.parse(row.card).geo);
}
export function landing(code, status) {
  const row = active(code),
    c = row && JSON.parse(row.card);
  const map = c?.geo
    ? '<carcara-mapa base="/convite/' +
      code +
      '/base" x="' +
      escape(c.geo.x) +
      '" y="' +
      escape(c.geo.y) +
      '" kind="' +
      escape(c.geo.kind) +
      '"></carcara-mapa><script defer src="/mapa.js?v=net12"></script>'
    : "";

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>Convite • Carcará do Sertão</title><meta name="robots" content="noindex,nofollow,noarchive">
 <meta property="og:title" content="Bora jogar comigo? • Carcará do Sertão">
 <meta property="og:description" content="Project Zomboid • Build 42 • PC. Conheça o grupo e veja como entrar no servidor.">
 <meta property="og:image" content="${escape(cloud)}/gameplay.webp">
 <style>@font-face{font-family:Carcara;src:url(/Oswald_700Bold.ttf)}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top,#313620,#090c09 72%);color:#fff7de;font:16px/1.4 system-ui;min-height:100vh;padding:3vh 10px}main{background:#12160f;max-width:630px;margin:auto;box-shadow:0 12px 50px #0009;border:1px solid #50503b}header{padding:14px 4%;display:flex;justify-content:space-between;font:clamp(14px,3.6vw,19px) Carcara}header span{color:#bedd8e}section{background:linear-gradient(transparent 35%,#11150eff),url(/gameplay.webp) center 60%/cover;aspect-ratio:2;display:flex;align-items:end}h1,h2,p{margin:0}h1{padding:0 4%;font:clamp(28px,9.4vw,60px) Carcara}em{color:#ffc227;font-style:normal}article{padding:12px 4% 24px}h2{font:28px Carcara;text-transform:uppercase;overflow-wrap:anywhere}p{margin:10px 0;overflow-wrap:anywhere}aside{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#49442a;border-block:1px solid #877849;margin:16px 0}aside div{background:#191e13;padding:12px 4px;min-width:0;text-align:center;font:12px Carcara;text-transform:uppercase;overflow-wrap:anywhere}b{display:block;color:#ffcb40;font:clamp(16px,4.6vw,26px) Carcara;text-transform:none}small{color:#c0c7ad}a{display:block;text-align:center;background:#ffc227;color:#15190f;padding:13px;font:22px Carcara;text-decoration:none;margin:18px 0 8px}a:hover{background:#ffdd70}</style></head><body>
 <main><header>CARCARÁ DO SERTÃO <span>${status ? "● ONLINE " + status.players + "/" + status.max : "STATUS PENDENTE"}</span></header>
 <section><h1>BORA JOGAR <em>COMIGO?</em></h1></section><article>
 ${
   c
     ? `<small>CONVITE DE JOGADOR · ${time(c.created)} BRT</small>
 <h2>${escape(c.name)}${c.profession ? " / " + escape(c.profession) : ""}</h2>
 <small>${escape(c.state)} na hora do convite</small>
 <p>${escape(c.note)}</p>
 ${c.stats ? "<aside>" + c.stats.map(([value, key]) => "<div><b>" + escape(value) + "</b>" + escape(key) + "</div>").join("") + "</aside>" : ""}
 ${c.story ? "<p>" + escape(c.story) + "</p>" : ""}
 ${c.place ? "<p><em>" + escape(c.place) + "</em></p>" : ""}
 ${map}
 <small>Convite válido até ${time(row.expires)} BRT</small>`
     : "<h2>Convite expirado ou indisponível</h2><p>Você ainda pode entrar no servidor pelo guia.</p>"
 }
 <a href="/jogar">QUERO JOGAR AGORA ↗</a>
 <small>Project Zomboid · Build 42 · PC · Guia de conexão e instalação</small></article></main></body></html>`;
  return new Response(html, {
    status: c ? 200 : 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'self'; connect-src 'self'; frame-src https://projectzomboidmap.net; img-src 'self'; font-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}
