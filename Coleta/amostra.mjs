import { DatabaseSync } from "node:sqlite";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { writeFileSync } from "node:fs";
const file = join(
  process.env.LOCALAPPDATA,
  "CarcarasDoSertao70",
  "Dados-Principal",
  "Saves",
  "Multiplayer",
  "Carcaras70",
  "players.db",
);
const db = new DatabaseSync(file, { readOnly: true });
try {
  db.exec("PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=2000");
  const rows = db
    .prepare(
      "select id,name,worldversion,isdead,data from networkPlayers where ((id=1 and name='Chase Jacobs') or (id=2 and name='Lucius Casey')) and typeof(data)='blob' and length(data) between 1 and 524288 order by id limit 2",
    )
    .all();
  if (!rows.length) throw Error("Nenhum dos dois registros esperados. Use EXAMINAR.cmd.");
  const out = join(
    dirname(fileURLToPath(import.meta.url)),
    "Carcara-Amostra-" + Date.now() + ".json",
  );
  writeFileSync(
    out,
    JSON.stringify(
      {
        at: new Date().toISOString(),
        personagens: rows.map(({ data, ...meta }) => ({
          ...meta,
          blobBase64: Buffer.from(data).toString("base64"),
        })),
      },
      null,
      2,
    ),
    { flag: "wx" },
  );
  console.log("Amostra privada criada. Registros:", rows.length, out);
} finally {
  db.close();
}
