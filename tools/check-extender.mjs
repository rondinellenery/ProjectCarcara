import assert from "node:assert/strict";
import { test } from "node:test";
import { sample } from "./extender.mjs";
test("Leitura isolada sem coordenadas, identidade, inventário ou causa inferida", () => {
  const s =
    '[02-02-26 13:01:00.120] 76561198000000001 "demo" death perks={"Axe":0} traits=[] stats={"kills":2,"hours":3} health={"health":0,"infected":true} safehouse owner=(123,456)';
  const r = sample(s);
  assert.equal(r.reading.kind, "Morte");
  assert.equal(r.reading.infected, true);
  assert(!r.reading.cause && !r.reading.sid && !r.reading.username);
  assert(!sample(s.replace("true", "null")));
});
