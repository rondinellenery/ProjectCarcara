import { logTree } from "./log-tree.mjs";
import { readdirSync, statSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseDeath } from "./deaths.mjs";
const dir = join(process.env.LOCALAPPDATA, "CarcarasDoSertao70", "Dados-Principal", "Logs");
const known = new Set(
  "death died was killed from by of zombie zombies player a infection hypothermia at bleeding poisoning bite starvation cause pvp kill dead".split(
    " ",
  ),
);
const shapes = new Map();
let left = 32 * 1024 * 1024;
for (const { file, kind, size } of logTree(dir).files) {
  if (!["user", "death", "perklog", "server", "pvp"].includes(kind)) continue;
  if (size > left) continue;
  left -= size;
  for (const l of readFileSync(file, "utf8").split(/\r?\n/)) {
    if (l.length > 1500 || !/\b(death|died|killed|kill)\b/i.test(l) || /chat|say:|whisper/i.test(l))
      continue;
    const shape = l
      .toLowerCase()
      .replace(/\b\d{17}\b/g, "@")
      .replace(/[a-z0-9_]+/g, (s) => (known.has(s) ? s : /^\d+$/.test(s) ? "#" : "?"))
      .replace(/[^a-z@#? [\]().,:=\/-]/g, "?")
      .slice(0, 230);
    const key = kind + " | " + (parseDeath(l) ? "reconhecido" : "revisar") + " | " + shape;
    if (shapes.size < 150 || shapes.has(key)) shapes.set(key, (shapes.get(key) || 0) + 1);
  }
}
writeFileSync(
  "Carcara-Formatos.txt",
  [
    "Estruturas de eventos. @ = identificador, # = número, ? = texto oculto.",
    ...Array.from(shapes, ([s, n]) => n + " x " + s),
  ].join("\r\n"),
);
console.log("Confira Carcara-Formatos.txt nesta pasta.");
