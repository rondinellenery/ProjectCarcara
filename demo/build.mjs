import { build } from "esbuild";
import fs from "node:fs";
const js = (
  await build({
    entryPoints: ["demo/sample.jsx"],
    write: false,
    minify: true,
    bundle: true,
    define: { "process.env.NODE_ENV": '"production"' },
  })
).outputFiles[0].text;
const css = fs
  .readFileSync("src/components/career.css", "utf8")
  .replace(
    /url\(\/([\w.]+)\)/g,
    (_, f) =>
      "url(data:" +
      (f.endsWith("ttf") ? "font/ttf" : "image/webp") +
      ";base64," +
      fs.readFileSync("public/" + f).toString("base64") +
      ")",
  );
fs.writeFileSync(
  "Carcara-Ficha.html",
  '<!doctype html><html lang="pt-BR"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Carcará • Ficha interativa</title><style>body{background:#10140f;margin:0 auto;padding:0 3% 60px}' +
    css +
    "</style><div id=root></div><script>" +
    js.replaceAll("</script", "<\\/script") +
    "</script></html>",
);
