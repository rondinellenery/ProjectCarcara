import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { decode253 } from "./skills253.mjs";
let db;
try {
  db = new DatabaseSync(
    join(
      process.env.LOCALAPPDATA,
      "CarcarasDoSertao70",
      "Dados-Principal",
      "Saves",
      "Multiplayer",
      "Carcaras70",
      "players.db",
    ),
    { readOnly: true },
  );
  const rows = db
    .prepare(
      "SELECT id,worldversion,isDead,case when length(data)<=524288 then data end as bytes FROM networkPlayers limit 100",
    )
    .all();
  console.table(
    rows.map((r) => {
      const sample = decode253(r.bytes, r.worldversion);
      return {
        registro: r.id,
        versao: r.worldversion,
        estado: r.isDead === 1 ? "morto" : r.isDead === 0 ? "vivo" : "?",
        minutos: sample?.facts?.hours != null ? Math.round(sample.facts.hours * 60) : "?",
        zumbis: sample?.facts?.kills ?? "?",
        peso: sample?.facts?.nutrition?.["Peso (kg)"] ?? "?",
        regioes: Object.keys(sample?.facts?.regions || {}).length,
        leitura: sample ? "blocos encontrados" : "sem leitura segura",
        niveis: sample ? Object.keys(sample.levels).length : "-",
        xp: sample ? Object.keys(sample.xp).length : "-",
      };
    }),
  );
} catch {
  console.log("Falha na leitura. Verifique a pasta do mundo e execute DIAGNOSTICO.cmd.");
} finally {
  db?.close();
}
