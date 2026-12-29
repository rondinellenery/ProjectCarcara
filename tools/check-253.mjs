import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
const dir = mkdtempSync(join(tmpdir(), "carcara253-"));
process.env.LOCALAPPDATA = dir;
const { decode253 } = await import("./skills253.mjs");
const { readSave, openStore, snapshot } = await import("./game.mjs");
const { career, visible } = await import("./career.mjs");
const acc = await import("./accounts.mjs");
// Reconstituição apenas dos dois blocos informados. O restante do BLOB não foi enviado.
const chase = Buffer.from(
  "000000060008537472656e6774684783ef8000094c69676874666f6f743f4000000009537072696e74696e67429b000000074669746e6573734783df800003417865429600000005536e65616b3fa00000000000040009537072696e74696e670000000100074669746e657373000000060003417865000000010008537472656e6774680000000600000000",
  "hex",
);
const lucius = Buffer.from(
  "000000040009537072696e74696e674296000000074669746e6573734783d6000003417865429600000008537472656e6774684783d600000000040009537072696e74696e670000000100074669746e657373000000060003417865000000010008537472656e6774680000000600000000",
  "hex",
);
test("posições, XP e níveis dos trechos recebidos", () => {
  assert.equal(chase.indexOf("Fitness") + 3000, 3050);
  assert.equal(lucius.lastIndexOf("Strength") + 3884, 3982);
  for (const data of [chase, lucius])
    assert.deepEqual(decode253(data, 253).levels, {
      Corrida: 1,
      Machado: 1,
      Força: 6,
      Condicionamento: 6,
    });
  assert.deepEqual(decode253(chase, 253).xp, {
    Força: 67551,
    "Passos leves": 0.75,
    Corrida: 77.5,
    Condicionamento: 67519,
    Machado: 75,
    Furtividade: 1.25,
  });
  assert.deepEqual(decode253(lucius, 253).xp, {
    Corrida: 75,
    Condicionamento: 67500,
    Machado: 75,
    Força: 67500,
  });
});
test("recusa ambiguidade, outra versão e truncamento", () => {
  assert.equal(decode253(chase, 252), null);
  assert.equal(decode253(Buffer.concat([chase, lucius]), 253), null);
  assert.equal(decode253(chase.subarray(0, -6), 253), null);
});
test("integração por SteamID inteiro e privacidade", () => {
  const f = join(dir, "players.db"),
    db = new DatabaseSync(f),
    store = openStore(":memory:");
  db.exec(
    "CREATE TABLE networkPlayers(steamid STRING,name STRING,username TEXT,isDead BOOLEAN,worldversion INTEGER,data BLOB)",
  );
  db.prepare("INSERT INTO networkPlayers VALUES(76561198000000001,'Chase','a',1,253,?)").run(chase);
  store.exec("INSERT INTO links VALUES('a','76561198000000001',0)");
  const sheet = snapshot(store, "a", f),
    p = career(store, "a", sheet.players).lives[0];
  assert.equal(p.native253.levels.Força, 6);
  assert.equal(p.dead, true);
  assert(!visible(p).native253);
  assert(!JSON.stringify(sheet.history).includes("native253"));
  assert(!JSON.stringify(sheet).includes("bytes"));
  assert.equal(readSave(f, "76561198000000002").length, 0);
  store.close();
  db.close();
  acc.db.close();
  rmSync(dir, { recursive: true });
});
