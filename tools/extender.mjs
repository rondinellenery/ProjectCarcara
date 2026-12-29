import { logTree } from "./log-tree.mjs";
// Formato de _player.txt documentado em https://github.com/openzomboid/log-extender
import fs from "node:fs";
import path from "node:path";
export function sample(line) {
  if (line.length > 16000) return;
  const m = line.match(
    /^\[(\d\d)-(\d\d)-(\d\d|\d{4}) (\d\d):(\d\d):(\d\d)(?:\.\d+)?\]\s+(\d{17}) "[^"\r\n]{1,64}" (connected|death|levelup|tick) perks=\{[^{}]*\} traits=\[[^\]]*\] stats=(\{[^{}]*\}) health=(\{[^{}]*\})(?: |\.|$)/,
  );
  if (!m) return;
  const [d, mo, y, h, min, s] = m.slice(1, 7).map(Number);
  const t = new Date(y < 100 ? 2000 + y : y, mo - 1, d, h, min, s);
  if (t.getMonth() !== mo - 1 || t.getDate() !== d || h > 23 || min > 59 || s > 59) return;
  try {
    const { kills, hours } = JSON.parse(m[9]),
      { health, infected } = JSON.parse(m[10]);
    if (
      !Number.isSafeInteger(kills) ||
      kills < 0 ||
      !Number.isFinite(hours) ||
      hours < 0 ||
      !Number.isFinite(health) ||
      health < 0 ||
      health > 100 ||
      typeof infected !== "boolean"
    )
      return;
    return {
      sid: m[7],
      reading: {
        at: t.getTime(),
        kind: {
          connected: "Entrada",
          death: "Morte",
          levelup: "Subida de nível",
          tick: "Atualização",
        }[m[8]],
        kills,
        hours,
        health,
        infected,
      },
    };
  } catch {
    return;
  }
}
let last = 0,
  cache = new Map();
export function extender(dir, sid, now = Date.now()) {
  if (!sid) return;
  if (now - last < 30000) return cache.get(sid);
  const next = new Map();
  try {
    const files = logTree(dir).files.filter((f) => f.kind === "player");
    let left = 4 * 1024 * 1024;
    for (const f of files) {
      if (!left) break;
      const len = Math.min(f.size, left),
        buf = Buffer.alloc(len),
        fd = fs.openSync(f.file, "r");
      try {
        fs.readSync(fd, buf, 0, len, f.size - len);
      } finally {
        fs.closeSync(fd);
      }
      left -= len;
      for (const line of buf.toString().split(/\r?\n/)) {
        const r = sample(line);
        if (!r || r.reading.at > now + 5000) continue;
        const arr = next.get(r.sid) || [];
        arr.push(r.reading);
        arr.sort((a, b) => b.at - a.at);
        next.set(r.sid, arr.slice(0, 5));
      }
    }
  } catch {}
  last = now;
  cache = next;
  return cache.get(sid);
}
