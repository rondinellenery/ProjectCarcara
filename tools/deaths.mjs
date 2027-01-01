import {modFile} from "./mod-storage.mjs";
import { logTree } from "./log-tree.mjs";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
// Somente eventos explícitos com data e identidade. Nunca usa chat, endereço ou posição.
const causes = new Map([
  ["zombies", "Ataque de zumbis"],
  ["zombie", "Ataque de zumbis"],
  ["infection", "Infecção"],
  ["bleeding", "Sangramento"],
  ["starvation", "Fome"],
  ["hypothermia", "Hipotermia"],
  ["poisoning", "Envenenamento"],
  ["dehydration", "Desidratação"],
  ["bite", "Mordida"],
  ["fall", "Queda"],
  ["fire", "Fogo"],
]);
export function parseDeath(line) {
  if (line.length > 1500 || /chat|whisper|say:|message:/i.test(line)) return;
  const m = line.match(
    /^\[?(\d\d)[\/-](\d\d)[\/-](\d{4}|\d\d) (\d\d):(\d\d):(\d\d)(?:[.,]\d+)?\]?\s*:?\s*(.+)$/,
  );
  if (!m) return;
  const [d, mo, y, h, min, s] = m.slice(1, 7).map(Number);
  const stamp = new Date(y < 100 ? 2000 + y : y, mo - 1, d, h, min, s);
  if (
    stamp.getMonth() !== mo - 1 ||
    stamp.getDate() !== d ||
    stamp.getHours() !== h ||
    min > 59 ||
    s > 59
  )
    return;
  const duel = m[7].match(
    /^\[(\d{17})\]\[([^\[\]]{1,64})\]\[([^\[\]]{1,64})\]\s+was killed by\s+\[(\d{17})\]\[([^\[\]]{1,64})\]\[([^\[\]]{1,64})\]\.?$/i,
  );
  if (duel && duel[1] !== duel[4])
    return {
      at: stamp.getTime(),
      sid: duel[1],
      user: duel[2],
      name: duel[3],
      ksid: duel[4],
      ku: duel[5],
      kn: duel[6],
      cause: "Jogador",
    };
  const source = m[7]
    .replace(/\[(died|death) at \([\d., -]+\)\]/i, "[$1]")
    .replace(/\[([\d., -]+)\]\[death\](?:\[[\d., -]+\])*\.?$/i, "[death]");
  const match = source.match(
    /^\[(\d{17})\]\s*\[([^\[\]]{1,64})\]\s*(?:\[([^\[\]]{1,64})\]\s*)?\[?(death|died|was killed)(?:\s+(?:of|by|from|cause=)\s*(?:a |an )?([a-z]+))?\]?(?:\s+at\s+\(\s*[\d., -]+\))?\.?$/i,
  );
  if (!match) return;
  return {
    at: stamp.getTime(),
    sid: match[1],
    user: match[2],
    name: match[3],
    cause: causes.get(match[5]?.toLowerCase()),
  };
}
export function eventLine(line) {
  const [kind, time, sid, user, name, cause, ksid, ku, kn, ...rest] = line.split("\t");
  if (
    kind !== "D1" ||
    rest.length ||
    !/^\d{13}$/.test(time) ||
    !/^\d{17}$/.test(sid) ||
    !user ||
    !name ||
    line.length > 600
  )
    return;
  const e = { at: Number(time), sid, user, name, cause: causes.get(cause) };
  if (cause === "player" && /^\d{17}$/.test(ksid) && ksid !== sid && ku && kn)
    Object.assign(e, { cause: "Jogador", ksid, ku, kn });
  return e;
}
let last = 0,
  cache = [];
export function readEvents(root, now = Date.now()) {
  if (now - last < 15000) return cache;
  last = now;
  const events = [];
  const files = [modFile(root, "carcara-obitos.tsv")];
  const dir = join(root, "Logs");
  for (const f of logTree(dir).files)
    if (["user", "perklog", "perklogs", "pvp", "death", "server"].includes(f.kind))
      files.push(f.file);
  let budget = 32 * 1024 * 1024;
  for (const f of files)
    try {
      const size = statSync(f).size;
      if (size > budget) continue;
      budget -= size;
      for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
        const e = f === files[0] ? eventLine(line) : parseDeath(line); if(e && f === files[0]) e.estimated=true;
        if (e && e.at <= now + 5000) events.push(e);
      }
    } catch {}
  return (cache = events);
}
export function combineDeaths(index, events) {
  const map = new Map();
  for (const e of events) {
    const match = index.filter(
      (r) => r.sid === e.sid && r.username === e.user && (!e.name || r.character === e.name),
    );
    if (match.length !== 1 || !match[0].dead) continue;
    const v = match[0];
    const group = map.get(v) || [];
    group.push(e);
    map.set(v, group);
  }
  for (const [v, group] of map) {
    if (group.some((e) => Math.abs(e.at - group[0].at) > 10000)) continue;
    const causes = new Set(group.map((e) => e.cause).filter(Boolean));
    if (causes.size > 1) continue;
    const e = group.find((e) => e.ksid) || group.find((e) => e.cause) || group[0];
    v.died = new Date(e.at).toISOString();
    if (e.cause) v.cause = e.cause;
    if (
      !e.ksid ||
      group.some((r) => r.ksid && (r.ksid !== e.ksid || r.ku !== e.ku || r.kn !== e.kn))
    )
      continue;
    const killers = index.filter(
      (r) => r.sid === e.ksid && r.username === e.ku && r.character === e.kn,
    );
    if (killers.length !== 1) continue;
    const k = killers[0];
    v.killer = k.character;
    (k.victims ??= []).push({ name: v.character, at: v.died });
    k.survivors = Math.max(k.survivors || 0, k.victims.length);
  }
}
