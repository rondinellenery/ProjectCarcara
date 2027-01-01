import { db } from "./accounts.mjs";
const day = (at) => Math.floor((at - 10800000) / 86400000); // dates in Fortaleza
db.exec(
  "CREATE TABLE IF NOT EXISTS trips(sid TEXT,id TEXT,history TEXT,point TEXT,PRIMARY KEY(sid,id))",
);
export function tracking(sid) {
  const r = db
    .prepare("SELECT body FROM bridge_sharing JOIN bridge_links USING(uid) WHERE sid=?")
    .get(sid);
  return r && JSON.parse(r.body).track === true;
}
export function recordTrip(sid, ids, players, lives, now, aliases) {
  const enabled = tracking(sid),
    today = day(now);
  const get = db.prepare("SELECT history,point FROM trips WHERE sid=? AND id=?");
  const put = db.prepare("INSERT OR REPLACE INTO trips VALUES(?,?,?,?)");
  ids.forEach((id, i) => {
    const life = lives.find((l) => l.id === id),
      p = players[i];
    if (!life || life.character !== p.character || p.username !== life.username) return;
    const row = get.get(sid, id);
    const history = row ? JSON.parse(row.history) : { start: now, peak: {}, days: {} };
    for (const d of Object.keys(history.days)) if (+d < today - 6) delete history.days[d];
    const delta = (history.days[today] ??= {});
    const gains = Object.values(life.gains || {});
    for (const [key, v] of Object.entries({
      kills: life.gameKills,
      hours: life.gameHours,
      xp: gains.length ? gains.reduce((a, b) => a + b, 0) : 0,
    })) {
      if (!Number.isFinite(v)) continue;
      const old = history.peak[key];
      if (old != null && v > old) delta[key] = (delta[key] || 0) + v - old;
      history.peak[key] = Math.max(v, old ?? v);
    }
    const t = p.point;
    let point = enabled ? row?.point : null;
    if (
      enabled &&
      aliases?.includes(p.username) &&
      life.character &&
      t &&
      [t.x, t.y].every((n) => Number.isSafeInteger(n) && n >= 0 && n < 151000)
    ) {
      const live =
        t.source === "live" &&
        Number.isSafeInteger(p.liveStamp) &&
        p.liveStamp <= now + 5000 &&
        now - p.liveStamp <= 45000 &&
        p.dead === false;
      const at = live ? p.liveStamp : now;
      const last = point && JSON.parse(point);
      const z = Number.isInteger(t.z) && t.z >= -32 && t.z <= 64 ? t.z : undefined;
      const hours =
        Number.isFinite(p.gameHours) && p.gameHours >= 0 && p.gameHours <= 1e6 ? p.gameHours : null;
      // Reading SQLite again is not evidence that its coordinates are newer.
      const progressed =
        hours != null &&
        history.positionHours != null &&
        hours > history.positionHours &&
        p.worldTimeSource === "save";
      const same = last && last.x === t.x && last.y === t.y && last.z === z;
      const usableSave =
        t.source === "save" &&
        (!last ||
          (last.source === "live"
            ? p.dead === true || (now - last.at >= 60000 && progressed)
            : !same &&
              (history.positionHours == null || hours == null || hours >= history.positionHours)));
      if ((live && (!last || last.source === "save" || at > last.at)) || usableSave) {
        history.positionHours = hours;
        point = JSON.stringify({ x: t.x, y: t.y, z, source: live ? "live" : "save", at });
      }
    }
    put.run(sid, id, JSON.stringify(history), point || null);
  });
}
export function trip(sid, id) {
  const r = db.prepare("SELECT history,point FROM trips WHERE sid=? AND id=?").get(sid, id);
  if (!r) return {};
  const { start, days } = JSON.parse(r.history),
    today = day(Date.now());
  const week = {};
  for (const [d, values] of Object.entries(days))
    if (+d >= today - 6 && +d <= today)
      for (const [key, v] of Object.entries(values)) week[key] = (week[key] || 0) + v;
  const point = r.point && JSON.parse(r.point);
  return {
    recap: { start, today: days[today] || {}, week },
    ...(point
      ? { point, area: [point.x, point.y].map((n) => Math.floor(n / 1000) * 1000 + 500) }
      : {}),
  };
}
