import { home, redirect } from "./accounts.mjs";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
try {
  const c = JSON.parse(readFileSync(process.argv[2], "utf8").replace(/^\uFEFF/, "")).web;
  if (!c?.client_id?.endsWith(".apps.googleusercontent.com") || !c.client_secret) throw Error();
  if (!c.redirect_uris?.includes(redirect)) {
    console.error("Adicione o retorno exato no cliente Web e baixe o JSON novamente.\n" + redirect);
    process.exit(1);
  }
  const path = join(home, "google.json");
  writeFileSync(
    path + ".tmp",
    JSON.stringify({
      web: { client_id: c.client_id, client_secret: c.client_secret, redirect_uris: [redirect] },
    }),
    { mode: 0o600 },
  );
  renameSync(path + ".tmp", path);
  console.log("Configuracao gravada. Abra ABRIR-PORTAL.cmd ou recarregue a pagina de login.");
} catch {
  console.error(
    "Confira o arquivo JSON de cliente OAuth de aplicativo da Web e a permissao da pasta.",
  );
  process.exitCode = 1;
}
