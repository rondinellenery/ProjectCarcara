import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDeath, eventLine, combineDeaths } from "./deaths.mjs";
const a = "76561198000000001",
  b = "76561198000000002";
test("confronto em duas fichas, sem duplicar", () => {
  const p = { username: "u", character: "V", dead: true, sid: a },
    k = { username: "q", character: "K", dead: false, sid: b };
  const e = eventLine(["D1", "1798489528220", a, "u", "V", "player", b, "q", "K"].join("\t"));
  combineDeaths([p, k], [e, e]);
  assert.equal(p.killer, "K");
  assert.equal(k.survivors, 1);
  assert.equal(k.victims[0].name, "V");
  assert(p.died);
});
test("rejeita chat, ambiguidades e causas inferidas", () => {
  const line = "[28-12-26 12:20:09.123] [" + a + "][u][died at (2,3,0)].";
  const e = parseDeath(line);
  assert(e.at && !e.cause);
  assert(!parseDeath(line + " chat"));
  const p = { username: "u", character: "V", dead: true, sid: a };
  combineDeaths([p, { ...p, character: "B" }], [e]);
  assert(!p.died);
  assert.equal(
    parseDeath("[28-12-26 12:20:09] [" + a + "][u][died from hypothermia]").cause,
    "Hipotermia",
  );
});
