import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const d = mkdtempSync(join(tmpdir(), "test-samples-"));
process.env.LOCALAPPDATA = d;
const { collect, sourceInfo } = await import("./samples.mjs");
const { openStore } = await import("./game.mjs");
test("amostras de saúde, nutrição, atividade e abates sem duplicação", () => {
  const players = [{ username: "u", character: "C", dead: false }];
  assert.match(sourceInfo(players), /Sem arquivo/);
  const path = join(d, "CarcarasDoSertao70", "Dados-Principal", "Lua");
  mkdirSync(path, { recursive: true });
  const file = join(path, "carcara-observado.txt"),
    db = openStore(":memory:"),
    g = new DatabaseSync(":memory:");
  db.exec("insert into links values('j','123',1)");
  g.exec(
    "create table networkPlayers(username,name,isdead,steamid);insert into networkPlayers values('u','C',0,123)",
  );
  for (let i = 0; i <= 1; i++) {
    writeFileSync(
      file,
      "CARCARA1\nP\tu\tC\nhealth\t" +
        (93 - i * 3) +
        "\nWeight\t" +
        (71 + i) +
        "\nrecipes\t" +
        (20 + i) +
        "\nkills\t" +
        4 * i +
        "\nEND\n",
    );
    const t = new Date(Date.now() - 10000 + i * 5000);
    utimesSync(file, t, t);
    collect(db, g);
    collect(db, g);
  }
  const p = JSON.parse(db.prepare("select body from observations").get().body);
  assert.equal(p.health, 90);
  assert.deepEqual(p.weights, [71, 72]);
  assert.equal(p.events.length, 3);
  assert.equal(p.kills, 4);
  assert(!p.weapons);
  assert.match(sourceInfo(players), /Saúde disponível/);
  assert.match(sourceInfo(players, Date.now() + 200000), /sem atualização/);
  db.close();
  g.close();
});
