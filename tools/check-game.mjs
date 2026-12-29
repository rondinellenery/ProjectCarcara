import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
const dir = mkdtempSync(join(tmpdir(), "carcara-test-"));
process.env.LOCALAPPDATA = dir;

const { db, signIn, who } = await import("./accounts.mjs");
const tokens = Object.fromEntries(
  ["a", "b"].map((u) => [u, signIn({ sub: u, email: u + "@example.com", email_verified: true })]),
);
const { gameApi, openStore, snapshot, verify } = await import("./game.mjs");
const sid = "76561198000000001";
const endpoint = "https://steamcommunity.com/openid/login";
function answer(url) {
  const q = new URL(url).searchParams;
  const id = "https://steamcommunity.com/openid/id/" + sid;
  const fields = {
    ns: "http://specs.openid.net/auth/2.0",
    mode: "id_res",
    op_endpoint: endpoint,
    identity: id,
    claimed_id: id,
    return_to: url,
    response_nonce: new Date().toISOString().slice(0, 19) + "Zabc",
    assoc_handle: "assoc",
    signed: "op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle",
    sig: "simulated",
  };
  for (const [k, v] of Object.entries(fields)) q.set("openid." + k, v);
  return q;
}
test("leitura por SteamID, histórico sem duplicação e isolamento", () => {
  const db = openStore(":memory:"),
    file = join(dir, "players.db"),
    game = new DatabaseSync(file);
  db.prepare("INSERT INTO links VALUES(?,?,1)").run("a", sid);
  game.exec(
    "CREATE TABLE networkPlayers(username TEXT, steamid TEXT,name TEXT,isDead INTEGER);INSERT INTO networkPlayers VALUES('a','76561198000000001','A',0),('b','76561198000000002','B',0)",
  );
  assert.equal(snapshot(db, "a", file).players.length, 1);
  assert.equal(snapshot(db, "a", file).history.length, 1);
  assert.equal(snapshot(db, "b", file).players, undefined);
  game.exec("UPDATE networkPlayers SET isDead=1");
  assert.equal(snapshot(db, "a", file).history.length, 2);
  assert.equal(snapshot(db, "a", file + "missing").players, null);
  game.close();
  db.close();
});
test("recusa assinatura, retorno e identidade inválidos", async () => {
  const url = "http://127.0.0.1:8080/api/meu-jogo/voltar?state=test",
    q = answer(url);
  const ok = async () => new Response("is_valid:true\n");
  assert.equal(await verify(q, url, async () => new Response("is_valid:false")), undefined);
  assert.equal(await verify(q, url + "x", ok), undefined);
  q.set("openid.identity", "unknown");
  assert.equal(await verify(q, url, ok), undefined);
});
test("fluxo simulado, bloqueio de repetição, notas isoladas e desvinculação", async () => {
  let handler;
  gameApi({ middlewares: { use: (_, h) => (handler = h) } });
  const old = global.fetch;
  global.fetch = async (url, opt) =>
    url === endpoint
      ? new Response("is_valid:true\n")
      : Response.json({ id: opt.headers.authorization, email_confirmed_at: "yes" });
  async function call(input, user = "a", cookie = "") {
    const req = Readable.from([JSON.stringify(input)]);
    Object.assign(req, {
      socket: { remoteAddress: "127.0.0.1" },
      url: typeof input === "string" ? input : "/",
      method: typeof input === "string" ? "GET" : "POST",
      headers: {
        host: "127.0.0.1:8080",
        origin: "http://127.0.0.1:8080",
        "content-type": "application/json",
        "x-conta": who({ headers: { cookie: "carcara=" + tokens[user] } }).id,
        cookie: "carcara=" + tokens[user] + "; " + cookie,
      },
    });
    const out = {
      setHeader(k, v) {
        this[k] = v;
      },
      writeHead(code, h) {
        Object.assign(this, h, { code });
      },
      end(s) {
        this.data = s && JSON.parse(s);
      },
    };
    await handler(req, out);
    return out;
  }
  try {
    const r = await call({ action: "link" }),
      cookie = r["Set-Cookie"].split(";")[0];
    const url = "/voltar?" + answer(new URL(r.data.url).searchParams.get("openid.return_to"));
    assert.match((await call(url)).Location, /erro$/);
    assert.match((await call(url, "a", cookie)).Location, /ok$/);
    assert.match((await call(url, "a", cookie)).Location, /erro$/);
    assert.equal((await call({ action: "add", note: "test" })).data.ending, "0001");
    assert.equal((await call({ action: "remove", id: 1 }, "b")).data.journal.length, 0);
    assert.equal((await call({ action: "edit", id: 1, note: "intruso" }, "b")).code, 404);
    assert.equal(
      (await call({ action: "edit", id: 1, note: "atualizado" })).data.journal[0].body,
      "atualizado",
    );
    assert.equal(
      (await call({ action: "add", note: "x", actor: '["unknown","unknown"]' })).code,
      400,
    );
    const cleared = (await call({ action: "unlink" })).data;
    assert.equal(cleared.journal.length, 1);
    assert.equal(cleared.ending, undefined);
  } finally {
    global.fetch = old;
    db.close();
    rmSync(dir, { force: true, recursive: true });
  }
});

test("migração preserva anotações sem personagem em base existente", () => {
  const f = mkdtempSync(join(tmpdir(), "old-db-")),
    path = join(f, "fichas.sqlite");
  const old = new DatabaseSync(path);
  old.exec(
    "CREATE TABLE journal(id INTEGER PRIMARY KEY,uid TEXT,body TEXT,at INTEGER);INSERT INTO journal VALUES(1,'original','anterior',1000)",
  );
  old.close();
  for (let i = 0; i < 2; i++) {
    const next = openStore(path);
    const row = snapshot(next, "original").journal[0];
    assert.equal(row.actor, null);
    assert.equal(row.body, "anterior");
    assert.equal(row.at, 1000);
    next.close();
  }
  rmSync(f, { recursive: true, force: true });
});
