import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "carcara-"));
process.env.LOCALAPPDATA = dir;
const { openStore, snapshot } = await import("./game.mjs");
const { observe, career } = await import("./career.mjs");
const { put, db: account } = await import("./accounts.mjs");
test("presença, intervalos, publicação, privacidade e revogação", () => {
  const db = openStore(":memory:"),
    file = join(dir, "game.db"),
    game = new DatabaseSync(file);
  game.exec(
    "create table networkPlayers(username,name,isDead,steamid);insert into networkPlayers values('a','A',0,'1')",
  );
  db.exec("insert into links values('me','1',0)");
  const own = snapshot(db, "me", file);
  for (const at of [10000, 25000, 150000]) observe(db, file, { names: ["a"], at });
  const life = career(db, "me", own.players).lives[0];
  assert.equal(life.observed, 15);
  assert.equal(life.segments, 2);
  put("carcara_cards", "me", { id: "me", nick: "Eu" });
  assert.equal(career(db, "other", []).visitors.length, 0);
  db.exec("insert into exposure values('me')");
  const v = career(db, "other", []).visitors[0].lives[0];
  assert.equal(v.character, "A");
  for (const k of ["sid", "username", "observed", "health", "killer", "region", "seenFirst"])
    assert(!(k in v));
  db.exec("delete from exposure");
  assert.equal(career(db, "other", []).visitors.length, 0);
  game.close();
  db.close();
  account.close();
  rmSync(dir, { recursive: true });
});
test("importação de leituras parciais e rejeição de arquivo truncado", async () => {
  const { parse } = await import("./samples.mjs");
  const file =
    "CARCARA1\nP\ta\tNome A\nhours\t28.5\nskill.Axe\t5\nHunger\t0.43\nWeight\t71\nkills\t0\nx\t51\n";
  assert.deepEqual(parse(file), []);
  const [p] = parse(file + "END\n");
  assert.equal(p.hours, 28.5);
  assert.equal(p.kills, 0);
  assert.equal(p.skills.Machado, 5);
  assert.equal(p.status.Fome, 43);
  assert.equal(p.nutrition["Peso (kg)"], 71);
  assert(!("x" in p));
});
