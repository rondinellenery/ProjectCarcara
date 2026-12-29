import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const d = mkdtempSync(join(tmpdir(), "trail-"));
process.env.LOCALAPPDATA = d;
const { track, details, tables } = await import("./trail.mjs");
const { visible } = await import("./career.mjs");
test("deslocamento privado, sem duplicação, salto e morte", () => {
  const g = new DatabaseSync(":memory:"),
    db = new DatabaseSync(":memory:");
  db.exec("create table links(uid,sid);insert into links values('a','11')");
  tables(db);
  g.exec(
    "create table networkPlayers(username,name,steamid,isdead,x,y,worldversion,data);insert into networkPlayers values('user','C','11',0,7200,8000,253,null)",
  );
  track(db, g, 100);
  g.exec("update networkPlayers set x=x+100");
  track(db, g, 15100);
  track(db, g, 30100);
  g.exec("update networkPlayers set x=12000");
  track(db, g, 45100);
  g.exec("update networkPlayers set isdead=1");
  track(db, g, 60100);
  const t = details(db, "a", '["user","C"]');
  assert.equal(t.distance, 0.1);
  assert.equal(t.trips, 1);
  assert.equal(t.region, "Leste");
  assert.equal(t.trailEvents.length, 2);
  assert(!("x" in t));
  assert(!("region" in visible(t)));
  assert.deepEqual(details(db, "b", '["user","C"]'), {});
  db.close();
  g.close();
});
