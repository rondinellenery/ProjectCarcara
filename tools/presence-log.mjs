import { logTree } from "./log-tree.mjs";
import { readdirSync, statSync, readFileSync } from "node:fs";
import { join } from "node:path";
export function fromLine(line) {
  const stamp = line.match(/^\[?(\d{2})[-/](\d{2})[-/](\d{2}|\d{4})\s+(\d\d):(\d\d):(\d\d)/);
  const id = line.match(/\[(\d{17})\]/);
  if (
    !stamp ||
    !id ||
    !/\bfully[- ]connected\b/i.test(line) ||
    /disconnected|chat|whisper/i.test(line)
  )
    return;
  const [d, m, y, h, min, s] = stamp.slice(1).map(Number);
  const date = new Date(y < 100 ? 2000 + y : y, m - 1, d, h, min, s);
  if (
    date.getMonth() !== m - 1 ||
    date.getDate() !== d ||
    date.getHours() !== h ||
    date.getMinutes() !== min
  )
    return;
  return { sid: id[1], at: date.getTime() };
}
let last = 0,
  history = new Map();
export function accessLog(dir, now = Date.now()) {
  if (now - last < 60000) return history;
  last = now;
  const map = new Map();
  try {
    let budget = 24 * 1024 * 1024;
    const logs = logTree(dir)
      .files.filter((f) => f.kind === "user")
      .map((st) => ({ f: st.file, st }));
    for (const { f, st } of logs) {
      if (st.size > budget) continue;
      budget -= st.size;
      for (const l of readFileSync(f, "utf8").split(/\r?\n/)) {
        const e = fromLine(l);
        if (!e || e.at > now + 30000) continue;
        const old = map.get(e.sid) || { first: e.at, last: e.at };
        map.set(e.sid, { first: Math.min(old.first, e.at), last: Math.max(old.last, e.at) });
      }
    }
    history = map;
  } catch {}
  return history;
}
