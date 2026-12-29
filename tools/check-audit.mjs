import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fromLine } from "./presence-log.mjs";
const tmp = mkdtempSync(join(tmpdir(), "map-"));
process.env.LOCALAPPDATA = tmp;
const { renderWorld } = await import("./cartography.mjs");
test("datas de entrada apenas com assinatura do log e conta", () => {
  assert.equal(
    fromLine("[28-12-26 12:32:05.100] [76561198000000001][A][fully-connected]")?.sid,
    "76561198000000001",
  );
  assert.equal(fromLine("[28-12-26 12:32:05.100] [76561198000000001][A][disconnected]"), undefined);
  assert.equal(fromLine("[28-12-26 12:32:05.100] [A][fully-connected]"), undefined);
});
test("escala de mapa e geometria sem texto externo", async () => {
  const path = join(tmp, "worldmap.xml");
  writeFileSync(
    path,
    '<world><cell x="5" y="7"><feature><point x="256" y="0"/><point x="4" y="8"/><property name="highway" value="x"/><script/></feature></cell></world>',
  );
  const { bounds, svg } = await renderWorld(path);
  assert.equal(bounds[0], 1028);
  assert(!svg.includes("script"));
  writeFileSync(path, "<world/>");
  await assert.rejects(renderWorld(path));
});
