import { join } from "node:path";
import { existsSync, createReadStream } from "node:fs";
import { home, who } from "./accounts.mjs";
const attr = (tag, k) => new RegExp("\\b" + k + "\\s*=\\s*[\"']([^\"']+)[\"']", "i").exec(tag)?.[1];
async function* cells(file) {
  let buf = "";
  for await (const chunk of createReadStream(file, { encoding: "utf8" })) {
    buf += chunk;
    let end;
    while ((end = buf.indexOf("</cell>")) !== -1) {
      const row = buf.slice(0, end);
      buf = buf.slice(end + 7);
      const start = row.lastIndexOf("<cell ");
      if (start >= 0) yield row.slice(start);
    }
    if (buf.length > 16000000) throw Error("Célula não reconhecida");
  }
}
export async function renderWorld(file) {
  const shapes = [[], [], [], []],
    edges = { 256: 0, 300: 0 };
  let high = 0,
    points = 0;
  for await (const row of cells(file)) {
    const tag = row.slice(0, row.indexOf(">")),
      x = Number(attr(tag, "x")),
      y = Number(attr(tag, "y"));
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > 500 || y > 500)
      continue;
    for (const [f] of row.matchAll(/<feature\b[^>]*>[\s\S]*?<\/feature>/g)) {
      const type = /water|river|lake/i.test(f)
        ? 1
        : /highway|road|street/i.test(f)
          ? 2
          : /building/i.test(f)
            ? 3
            : /forest|wood/i.test(f)
              ? 0
              : null;
      if (type === null) continue;
      const pairs = [];
      for (const [pt] of f.matchAll(/<point\b[^>]*>/g)) {
        const a = Number(attr(pt, "x")),
          b = Number(attr(pt, "y"));
        if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0 || a > 300 || b > 300)
          continue;
        for (const v of [a, b]) {
          if (v === 256 || v === 300) edges[v]++;
          high = Math.max(high, v);
        }
        pairs.push([a, b]);
        points++;
        if (points > 5000000) throw Error("Mapa grande demais");
      }
      if (pairs.length >= 2) shapes[type].push([x, y, pairs]);
    }
  }
  const size = edges[300] > 0 ? 300 : edges[256] > 0 && high <= 256 ? 256 : 0;
  if (!size || !points) throw Error("Escala não reconhecida");
  let x1 = Infinity,
    x2 = 0,
    y1 = Infinity,
    y2 = 0;
  const body = shapes
    .map((set, i) => {
      const parts = [];
      for (const [x, y, pairs] of set) {
        const pts = pairs.map(([a, b]) => {
          const u = Math.round(x * size + a),
            v = Math.round(y * size + b);
          x1 = Math.min(x1, u);
          x2 = Math.max(x2, u);
          y1 = Math.min(y1, v);
          y2 = Math.max(y2, v);
          return u + "," + v;
        });
        parts.push("M" + pts.join(" ") + (i === 2 ? "" : "Z"));
      }
      return (
        '<path fill="' +
        ["#3f5941", "#37627a", "none", "#d5b983"][i] +
        '" ' +
        (i === 2 ? 'stroke="#b7aa86" stroke-width="9"' : "") +
        ' d="' +
        parts.join("") +
        '"/>'
      );
    })
    .join("");
  const w = x2 - x1 + 2 * size,
    h = y2 - y1 + 2 * size;
  const bounds = [x1 - size, y1 - size, w, h];
  return {
    bounds,
    svg:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
      bounds.join(" ") +
      '"><rect x="' +
      bounds[0] +
      '" y="' +
      bounds[1] +
      '" width="' +
      w +
      '" height="' +
      h +
      '" fill="#242f22"/>' +
      body +
      "</svg>",
  };
}
export function cartography(server) {
  const file = join(home, "..", "Jogo-Principal", "media", "maps", "Muldraugh, KY", "worldmap.xml");
  let loaded;
  server.middlewares.use("/api/mapa-mundo", async (req, res) => {
    res.setHeader("Cache-Control", "private,no-store");
    if (req.method !== "GET" || req.headers.host !== "127.0.0.1:8080" || !who(req)) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (!existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    try {
      loaded ??= renderWorld(file);
      const map = await loaded;
      if (req.url === "/bounds") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(map.bounds));
      } else {
        res.writeHead(200, {
          "Content-Type": "image/svg+xml",
          "Content-Security-Policy": "default-src 'none'",
        });
        res.end(map.svg);
      }
    } catch {
      loaded = null;
      res.writeHead(422);
      res.end();
    }
  });
}
