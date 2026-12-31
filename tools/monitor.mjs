import {createHash} from "node:crypto";
import { db, cloud } from "./accounts.mjs";
import { archive } from "./life-archive.mjs";
import { auditReport, verifyView } from "./sheet-audit.mjs";

function startTables() {
  db.exec(`
 CREATE TABLE IF NOT EXISTS monitor_scan(sid TEXT PRIMARY KEY, fingerprint TEXT, checked INTEGER, sessions INTEGER, points INTEGER);
 CREATE TABLE IF NOT EXISTS monitor_copy(id TEXT PRIMARY KEY,sid TEXT,body TEXT,timing TEXT);
 CREATE TABLE IF NOT EXISTS monitor_queue(sid TEXT PRIMARY KEY, checked INTEGER, since INTEGER, due INTEGER, attempts INTEGER, recovered INTEGER, reason TEXT);
`);
}
export function startMonitor() {
  db.exec(`
 CREATE TRIGGER IF NOT EXISTS monitor_drop_scan AFTER DELETE ON bridge_links BEGIN DELETE FROM monitor_scan WHERE sid=OLD.sid; END;
 CREATE TRIGGER IF NOT EXISTS monitor_drop_life AFTER DELETE ON bridge_lives BEGIN
 DELETE FROM monitor_copy WHERE id=OLD.id;
 DELETE FROM bridge_audit WHERE id=OLD.id;
 END;
 CREATE TRIGGER IF NOT EXISTS monitor_drop_link AFTER DELETE ON bridge_links BEGIN
 DELETE FROM monitor_queue WHERE sid=OLD.sid;
 DELETE FROM monitor_copy WHERE sid=OLD.sid;
 END;
`);
}
startTables();
const copy = db.prepare("SELECT * FROM monitor_copy WHERE id=? AND sid=?");
const write = db.prepare("INSERT OR REPLACE INTO monitor_copy VALUES(?,?,?,?)");
const clock = db.prepare("SELECT * FROM bridge_life_time WHERE id=?");
const state = db.prepare("SELECT * FROM monitor_queue WHERE sid=?");
const save = db.prepare(
  "INSERT OR REPLACE INTO monitor_queue VALUES(?,?,?,?,?,?,?)",
);
const object = (v) => v && typeof v === "object" && !Array.isArray(v);
function fill(dest, src) {
  for (const [key, v] of Object.entries(src)) {
    if (["__proto__", "constructor", "prototype"].includes(key) || v == null)
      continue;
    if (dest[key] == null) dest[key] = v;
    else if (object(v) && object(dest[key])) fill(dest[key], v);
  }
}
// Never infer identity across slots. Conflicts in evidence intentionally clear fields.
export function protect(sid) {
  let restored = false;
  for (const row of db
    .prepare("SELECT id,body FROM bridge_lives WHERE sid=?")
    .all(sid)) {
    const old = copy.get(row.id, sid);
    if (!old) continue;
    const p = JSON.parse(row.body),
      prior = JSON.parse(old.body);
    if (p.username !== prior.username || p.character !== prior.character)
      continue;
    if (p.deathConflict)
      for (const k of ["deathEvent", "area", "areaAt", "areaLog"])
        delete prior[k];
    if (p.causeConflict) {
      delete prior.cause;
      delete prior.causeEstimated;
    }
    if (p.birthConflict) delete prior.birth;
    if (p.area && !prior.area?.every((v, i) => p.area[i] === v))
      delete prior.areaLog;
    fill(p, prior);
    for (const k of ["gameHours", "gameKills", "survivors"])
      if (prior[k] > p[k]) p[k] = prior[k];
    if (JSON.stringify(p) !== row.body) {
      db.prepare("UPDATE bridge_lives SET body=? WHERE id=? AND sid=?").run(
        JSON.stringify(p),
        row.id,
        sid,
      );
      restored = true;
    }
    const t = old.timing && JSON.parse(old.timing),
      current = clock.get(row.id);
    if (t && (!current || current.millis < t.millis)) {
      db.prepare(
        "INSERT OR REPLACE INTO bridge_life_time VALUES(?,?,?,?,?,?,0)",
      ).run(row.id, t.millis, t.segments, t.first, t.last, t.sample);
      restored = true;
    }
  }
  return restored;
}
export function review(sid, now, restored = false, ack = false, scan) {
  const raw = db
    .prepare("SELECT body,received FROM bridge_sheet WHERE sid=?")
    .get(sid);
  const lives = archive(sid, true);
  for (const life of lives) {
    verifyView(life);
    const row = db
      .prepare("SELECT body FROM bridge_lives WHERE id=?")
      .get(life.id);
    const t = clock.get(life.id),
      timing = t ? JSON.stringify(t) : null,
      prev = copy.get(life.id, sid);
    if (prev?.body !== row.body || prev.timing !== timing)
      write.run(life.id, sid, row.body, timing);
  }
  const report = auditReport(
    lives.filter((x) => !x.hidden),
    raw?.received,
    raw?.body && raw.body !== "null",
    true,
  );
  const issues = report.rows.filter(
    (x) =>
      !x.archived &&
      (x.pending.length || !x.checked || x.checked !== raw?.received),
  );
  const reason = !report.available
    ? "Banco sem leitura"
    : report.stale
      ? "Envio atrasado"
      : issues.length
        ? "Leitura parcial"
        : "";
  const old = state.get(sid);
  const fingerprint=createHash("sha256").update(JSON.stringify([raw?.body,issues.map(i=>[i.id,i.pending])])).digest("hex");
  const prior=db.prepare("SELECT fingerprint FROM monitor_scan WHERE sid=?").get(sid);
  const complete=scan?.complete===true&&Array.isArray(scan.sessions)&&Array.isArray(scan.points);
  if(complete)db.prepare("INSERT OR REPLACE INTO monitor_scan VALUES(?,?,?,?,?)").run(sid,fingerprint,now,Math.min(100,scan.sessions.length),Math.min(300,scan.points.length));
  const paused=reason==="Leitura parcial"&&(complete||prior?.fingerprint===fingerprint);
  const attempts = reason ? (old?.attempts || 0) + (ack ? 1 : 0) : 0;
  const due = !reason || paused
    ? 0
    : ack
      ? now + Math.min(900000, 30000 * 2 ** Math.min(attempts, 5))
      : (old?.due || now);
  save.run(
    sid,
    now,
    reason ? old?.since || now : 0,
    due,
    attempts,
    restored ? now : old?.recovered || 0,
    reason,
  );
}
export function monitorStatus(sid) {
  const r = state.get(sid);
  if (!r) return null;
  const { checked, since, due, attempts, recovered, reason } = r;
  const scan=db.prepare("SELECT checked,sessions,points FROM monitor_scan WHERE sid=?").get(sid);
  return { checked, since, due, attempts, recovered, reason,scan };
}
export function pending(sids, now = Date.now()) {
  return sids.filter((sid) => {
    const r = state.get(sid);
    return r?.due > 0 && r.due <= now;
  });
}
export function sweep(now = Date.now()) {
  for (const { sid } of db.prepare("SELECT sid FROM bridge_links").all()) {
    try {
      db.exec("BEGIN IMMEDIATE");
      const restored = protect(sid);
      review(sid, now, restored);
      db.exec("COMMIT");
    } catch {
      try {
        db.exec("ROLLBACK");
      } catch {}
      console.error(
        "Monitor de fichas: falha na verificação, nova tentativa no próximo ciclo.",
      );
    }
  }
}
if (cloud && !process.env.NODE_TEST_CONTEXT) {
  const tick = () => {
    try {
      sweep();
    } catch {
      console.error("Monitor de fichas: banco indisponível.");
    }
  };
  setInterval(tick, 30000).unref();
}
