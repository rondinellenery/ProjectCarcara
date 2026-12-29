import fs from "node:fs";
import path from "node:path";
// Descend only through normal directories in the requested profile. No junctions or archive extraction.
export function logTree(root) {
  const files = [];
  let folders = 0,
    skipped = 0,
    archives = 0,
    other = 0;
  function walk(dir, depth) {
    if (depth > 6 || folders >= 1024 || files.length >= 10000) {
      skipped++;
      return;
    }
    let entries;
    try {
      const stat = fs.lstatSync(dir);
      if (stat.isSymbolicLink() || !stat.isDirectory()) {
        skipped++;
        return;
      }
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      skipped++;
      return;
    }
    folders++;
    for (const e of entries) {
      if (files.length >= 10000) {
        skipped++;
        break;
      }
      const file = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(file, depth + 1);
        continue;
      }
      if (!e.isFile()) continue;
      if (/\.(zip|gz|7z|rar)$/i.test(e.name)) {
        archives++;
        continue;
      }
      if (
        !/\.(txt|log)$/i.test(e.name) ||
        /chat|whisper|password|rcon/i.test(e.name)
      )
        continue;
      const kind = e.name
        .match(
          /(?:^|[_ .-])(client[ _-]?action[ _-]?logs?|clientactions?|actions?|player|cmd|map|perklogs?|user|pvp|death|server|damage|items?|vehicles?|logextender|connection|combat|zombie|kill)(?=[_. -])/i,
        )?.[1]
        ?.toLowerCase()
        .replace(/[ _-]/g, "");
      if (!kind) {
        other++;
        continue;
      }
      try {
        const { size, mtimeMs } = fs.statSync(file);
        files.push({ file, kind, depth, size, mtimeMs });
      } catch {
        skipped++;
      }
    }
  }
  walk(root, 0);
  return {
    files: files.sort((a, b) => b.mtimeMs - a.mtimeMs),
    folders,
    skipped,
    archives,
    other,
  };
}
