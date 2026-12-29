import { extender } from "./extender.mjs";
import { history as actionHistory } from "./actions.mjs";
import { combineDeaths, readEvents } from "./deaths.mjs";
import { accessLog } from "./presence-log.mjs";
import { track, tables, details } from "./trail.mjs";
import { collect } from "./samples.mjs";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { home, all } from "./accounts.mjs";
import { local } from "./session.mjs";
export function init(db) {
  tables(db);
  db.exec("create table if not exists regions(uid text primary key)");
  db.exec(`CREATE TABLE IF NOT EXISTS observations(uid TEXT,actor TEXT,at REAL,body TEXT,PRIMARY KEY(uid,actor));CREATE TABLE IF NOT EXISTS exposure(uid TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS visits(uid TEXT,actor TEXT,first INTEGER,last INTEGER,seconds INTEGER,n INTEGER,active INTEGER,PRIMARY KEY(uid,actor));`);
}
export function observe(db, file, s) {
  if (!s || !s.names.every((n) => typeof n === "string")) return;
  const game = new DatabaseSync(file, { readOnly: true });
  try {
    const col = game
      .prepare("pragma table_info(networkPlayers)")
      .all()
      .some((r) => r.name.toLowerCase() === "name");
    const rows = game
      .prepare(
        "select username, " +
          (col ? "name" : "NULL") +
          " as person,cast(steamid as text) as sid from networkPlayers where isdead=0",
      )
      .all();
    const users = new Map(
      db
        .prepare("select uid,sid from links")
        .all()
        .map((r) => [r.sid, r.uid]),
    );
    const present = new Set(s.names);
    const prev = db.prepare("select * from visits where uid=? and actor=?");
    const write = db.prepare("insert or replace into visits values(?,?,?,?,?,?,?)");
    for (const row of rows) {
      const uid = users.get(row.sid);
      if (!uid || rows.filter((r) => r.username === row.username).length !== 1) continue;
      const key = JSON.stringify([row.username, row.person || null]),
        old = prev.get(uid, key),
        on = present.has(row.username);
      if (!on) {
        if (old?.active)
          db.prepare("update visits set active=0 where uid=? and actor=?").run(uid, key);
        continue;
      }
      const gap = s.at - (old?.last ?? 0);
      if (gap <= 0) continue;
      const same = old?.active && gap <= 65000;
      write.run(
        uid,
        key,
        old?.first ?? s.at,
        s.at,
        (old?.seconds ?? 0) + (same ? gap / 1000 : 0),
        (old?.n ?? 0) + (same ? 0 : 1),
        1,
      );
    }
  } finally {
    game.close();
  }
}
export function poll(store, file, port, server) {
  const tick = () => {
    let db;
    try {
      const s = local(port);
      db = store();
      if (s) observe(db, file, s);
      const g = new DatabaseSync(file, { readOnly: true });
      try {
        const names = g
          .prepare("pragma table_info(networkPlayers)")
          .all()
          .map((r) => r.name.toLowerCase());
        if (names.includes("name")) {
          const read = g.prepare(
            "SELECT username,name AS character,isDead AS dead FROM networkPlayers WHERE CAST(steamid AS TEXT)=? ORDER BY username,character,dead LIMIT 100",
          );
          const last = db.prepare(
            "SELECT body FROM changes WHERE uid=? AND sid=? ORDER BY id DESC LIMIT 1",
          );
          for (const { uid, sid } of db.prepare("SELECT uid,sid FROM links").all()) {
            const rows = read.all(sid).map((r) => ({
              username: String(r.username || ""),
              character: r.character || null,
              dead: r.dead === 1 ? true : r.dead === 0 ? false : null,
            }));
            if (!rows.length) continue;
            const body = JSON.stringify(rows);
            if (last.get(uid, sid)?.body !== body)
              db.prepare("insert into changes(uid,sid,body,at) values(?,?,?,?)").run(
                uid,
                sid,
                body,
                Date.now(),
              );
          }
        }
        track(db, g);
        collect(db, g);
      } finally {
        g.close();
      }
    } catch {
    } finally {
      db?.close();
    }
  };
  tick();
  const timer = setInterval(tick, 15000);
  timer.unref();
  server.httpServer?.once("close", () => clearInterval(timer));
}
export function extra(sid) {
  if (!/^\d{17}$/.test(sid)) return [];
  try {
    const path = join(home, "Telemetria", sid + ".json");
    if (statSync(path).size > 2000000) return [];
    const value = JSON.parse(readFileSync(path, "utf8"));
    if (
      value.world !== "Carcaras70" ||
      value.steamId !== sid ||
      !Array.isArray(value.lives) ||
      value.lives.length > 500
    )
      return [];
    const ids = new Set();
    return value.lives.filter((p) => {
      if (
        !p ||
        typeof p.id !== "string" ||
        !p.id ||
        ids.has(p.id) ||
        typeof p.character !== "string" ||
        typeof p.username !== "string" ||
        typeof p.dead !== "boolean"
      )
        return false;
      ids.add(p.id);
      return true;
    });
  } catch {
    return [];
  }
}
const key = (p) => JSON.stringify([p.username, p.character]);
export function lives(db, uid, sid, players) {
  const ext = extra(sid);
  const entries = db
    .prepare("select body from changes where uid=? and sid=? order by id desc")
    .all(uid, sid);
  const old = new Map();
  for (const e of entries)
    for (const p of JSON.parse(e.body)) if (p.dead === true) old.set(key(p), p);
  const records = players ?? (entries.length ? JSON.parse(entries[0].body) : []);
  const list = [...ext];
  for (const p of [...records, ...old.values()])
    if (!list.some((x) => key(x) === key(p) && x.dead === p.dead)) list.push(p);
  const seen = db.prepare("select * from visits where uid=?");
  const visits = seen.all(uid);
  return list.map((p) => {
    const v = visits.find((v) => v.actor === key(p));
    const unambiguous = list.filter((x) => key(x) === key(p)).length === 1;
    const sample =
      unambiguous &&
      db.prepare("select body from observations where uid=? and actor=?").get(uid, key(p));
    const { savedFacts, ...history } = unambiguous ? details(db, uid, key(p)) : {};
    const facts = Object.hasOwn(p, "native253") ? p.native253?.facts : savedFacts;
    return {
      ...history,
      ...facts,
      experimental: !!facts,
      ...(sample ? JSON.parse(sample.body) : {}),
      ...p,
      ...(v && unambiguous
        ? {
            seenFirst: v.first,
            seenLast: v.last,
            observed: v.seconds,
            segments: v.n,
            online: !p.dead && !!v.active && Date.now() - v.last < 50000 ? true : null,
          }
        : {}),
    };
  });
}
export function visible(p) {
  const out = {};
  for (const k of [
    "character",
    "dead",
    "profession",
    "sex",
    "hours",
    "kills",
    "survivors",
    "cause",
    "created",
    "died",
    "distance",
  ]) {
    const v = p[k];
    if ((typeof v === "string" && v.length <= 80) || typeof v === "boolean" || Number.isFinite(v))
      out[k] = v;
  }
  for (const k of ["skills", "activities"])
    out[k] = Object.fromEntries(
      Object.entries(p[k] || {}).filter(([a, v]) => a.length < 60 && Number.isFinite(v) && v >= 0),
    );
  if (p.trackedLevels) out.skills = { ...p.trackedLevels, ...out.skills };
  if (p.trackedXp) out.trackedXp = p.trackedXp;
  return out;
}
export function career(db, uid, players) {
  const shares = db.prepare("select exposure.uid,sid from exposure join links using(uid)").all();
  const link = db.prepare("select sid from links where uid=?").get(uid);
  const cards = all("carcara_cards");
  const visitors = [];
  const enabled = new Set(
    db
      .prepare("select uid from regions")
      .all()
      .map((r) => r.uid),
  );
  const records = new Map();
  for (const row of db.prepare("select uid,sid from links").all()) {
    records.set(
      row.uid,
      lives(db, row.uid, row.sid, row.uid === uid ? players : null).map((l) => ({
        ...l,
        sid: row.sid,
      })),
    );
  }
  combineDeaths([...records.values()].flat(), readEvents(join(home, "..", "Dados-Principal")));
  for (const row of shares) {
    const card = cards.find((c) => c.id === row.uid);
    if (row.uid !== uid && card)
      visitors.push({
        id: row.uid,
        nick: card.nick,
        lives: (records.get(row.uid) || []).map((p) => {
          const v = visible(p);
          if (enabled.has(row.uid) && p.area && p.areaAt && Date.now() - p.areaAt < 240000) {
            v.area = p.area;
            v.areaAt = p.areaAt;
          }
          return v;
        }),
      });
  }
  return {
    extension: link ? extender(join(home, "..", "Dados-Principal", "Logs"), link.sid) : undefined,
    accountActions: link
      ? actionHistory(join(home, "..", "Dados-Principal", "Logs"), link.sid)
      : undefined,
    lastLogin: link ? accountLogin(link.sid) : undefined,
    access: link ? accessLog(join(home, "..", "Dados-Principal", "Logs")).get(link.sid) : undefined,
    lives: (records.get(uid) || []).map(({ sid, ...l }) => l),
    areaShared: enabled.has(uid),
    shared: shares.some((s) => s.uid === uid),
    visitors,
  };
}

function accountLogin(sid) {
  let db;
  try {
    db = new DatabaseSync(join(home, "..", "Dados-Principal", "db", "Carcaras70.db"), {
      readOnly: true,
    });
    const rows = db
      .prepare(
        "SELECT lastConnection AS stamp FROM whitelist WHERE CAST(steamid AS TEXT)=? LIMIT 100",
      )
      .all(sid);
    const times = rows.flatMap(({ stamp }) => {
      if (
        typeof stamp !== "string" ||
        !/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(stamp)
      )
        return [];
      const t = Date.parse(stamp.replace(" ", "T"));
      return t > 0 && t <= Date.now() + 60000 ? [t] : [];
    });
    if (times.length) return Math.max(...times);
  } catch {
  } finally {
    db?.close();
  }
}
