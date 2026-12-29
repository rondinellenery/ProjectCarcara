import { decode253 } from "./skills253.mjs";
export function tables(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS trail(uid TEXT,actor TEXT,body TEXT, PRIMARY KEY(uid,actor))",
  );
}
export function track(db, g, now = Date.now()) {
  const cols = g
    .prepare("pragma table_info(networkPlayers)")
    .all()
    .map((c) => c.name.toLowerCase());
  if (
    !["x", "y", "name", "username", "steamid", "isdead", "worldversion", "data"].every((k) =>
      cols.includes(k),
    )
  )
    return;
  const read = g.prepare(
    "select username,name,x,y,isDead as dead,worldversion,case when length(data)<=524288 then data end as bytes from networkPlayers where cast(steamid as text)=? limit 100",
  );
  const prev = db.prepare("select body from trail where uid=? and actor=?");
  const put = db.prepare("insert or replace into trail values(?,?,?)");
  for (const { uid, sid } of db.prepare("select uid,sid from links").all()) {
    const rows = read.all(sid);
    for (const p of rows) {
      if (rows.filter((q) => q.name === p.name && q.username === p.username).length !== 1) continue;
      const id = JSON.stringify([p.username, p.name || null]);
      const old = prev.get(uid, id);
      const t = old ? JSON.parse(old.body) : { km: 0, trips: 0, events: [] };
      if (t.dead === 1 && p.dead === 0) {
        put.run(uid, id, JSON.stringify({ km: 0, trips: 0, events: [] }));
        continue;
      }
      function note(msg) {
        t.events.unshift(
          new Date(now).toLocaleString("pt-BR", {
            dateStyle: "short",
            timeStyle: "short",
            timeZone: "America/Fortaleza",
          }) +
            " · " +
            msg,
        );
        t.events = t.events.slice(0, 35);
      }
      if (t.dead === 0 && p.dead === 1) note("Morte detectada no salvamento. Causa não informada.");
      t.dead = p.dead;
      t.firstRead ??= now;
      t.lastRead = now;
      if (p.dead === 1 && old && JSON.parse(old.body).dead === 0) t.detected = now;
      const a = decode253(p.bytes, p.worldversion);
      const facts = a?.facts;
      if (facts) {
        if (Number.isFinite(t.facts?.kills) && facts.kills > t.facts.kills)
          note("Contador de zumbis · +" + (facts.kills - t.facts.kills));
        const kg = facts.nutrition?.["Peso (kg)"];
        if (Number.isFinite(kg) && kg !== t.weights?.at(-1))
          t.weights = [...(t.weights || []), kg].slice(-30);
      }
      t.facts = facts;
      if (a) {
        if (t.xp)
          for (const [k, v] of Object.entries(a.xp)) {
            const d = v - (t.xp[k] ?? 0);
            if (d > 0) {
              t.gains ??= {};
              t.gains[k] = (t.gains[k] ?? 0) + d;
              note(k + " · +" + d.toLocaleString("pt-BR", { maximumFractionDigits: 4 }) + " XP");
            }
          }
        t.xp = a.xp;
        t.levels = a.levels;
      }
      const x = p.x,
        y = p.y;
      if (Number.isFinite(x) && Number.isFinite(y) && x > 0 && y > 0) {
        if (t.x != null && t.y != null && p.dead === 0) {
          const d = Math.hypot(x - t.x, y - t.y);
          if (d >= 1 && d <= 500 && now > t.at && now - t.at < 65000) {
            if (!t.move || now - t.move > 300000) {
              t.trips++;
              note("Início de deslocamento observado");
            }
            t.move = now;
            t.km += d / 1000;
          }
        }
        t.x = x;
        t.y = y;
        t.at = now;
        // Grade aproximada de 3 x 3, apenas no perfil do dono.
        if (!t.areaAt || now - t.areaAt >= 180000 || t.areaDead !== p.dead) {
          t.cell = [Math.floor(x / 1000) * 1000 + 500, Math.floor(y / 1000) * 1000 + 500];
          t.areaAt = now;
          t.areaDead = p.dead;
        }
        t.sector = Math.floor(x / 3000) + 1 + " / " + (Math.floor(y / 3000) + 1);
        t.region = [
          "Noroeste",
          "Norte",
          "Nordeste",
          "Oeste",
          "Centro",
          "Leste",
          "Sudoeste",
          "Sul",
          "Sudeste",
        ][(y < 6000 ? 0 : y < 10000 ? 3 : 6) + (x < 7000 ? 0 : x < 11000 ? 1 : 2)];
      }
      put.run(uid, id, JSON.stringify(t));
    }
  }
}
export function details(db, uid, id) {
  const r = db.prepare("select body from trail where uid=? and actor=?").get(uid, id);
  if (!r) return {};
  const t = JSON.parse(r.body);
  return {
    savedFacts: t.facts,
    weights: t.weights,
    gains: t.gains,
    region: t.region,
    area: t.cell,
    areaAt: t.areaAt,
    detected: t.detected,
    trackedXp: t.xp,
    firstRead: t.firstRead,
    lastRead: t.lastRead,
    distance: t.sector ? t.km : undefined,
    trips: t.trips,
    trailEvents: t.events,
    trackedLevels: t.levels,
  };
}
