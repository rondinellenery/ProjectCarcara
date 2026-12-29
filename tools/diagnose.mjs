import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { existsSync, readdirSync } from "node:fs";
import { local } from "./session.mjs";
const root = join(process.env.LOCALAPPDATA, "CarcarasDoSertao70", "Dados-Principal");
const file = join(root, "Saves", "Multiplayer", "Carcaras70", "players.db");
console.log("Carcaras70 | diagnostico de leitura");
console.log("Lista recente de jogadores:", local(52500) ? "sim" : "ausente ou expirada");
console.log("Pasta de logs:", existsSync(join(root, "Logs")) ? "sim" : "nao");
console.log(
  "Amostras opcionais:",
  existsSync(join(root, "Lua", "carcara-observado.txt")) ? "sim" : "nao",
);
if (!existsSync(file)) {
  console.log("players.db nao encontrado");
  process.exit(1);
}
const db = new DatabaseSync(file, { readOnly: true });
try {
  console.table(
    db
      .prepare("PRAGMA table_info(networkPlayers)")
      .all()
      .map(({ name, type }) => ({ campo: name, tipo: type })),
  );
  console.log("Registros:", db.prepare("SELECT count(*) AS n from networkPlayers").get().n);
} finally {
  db.close();
}
