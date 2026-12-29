import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
const dir = mkdtempSync(join(tmpdir(), "carcara-cloud-"));
const origin = "https://portal.example.invalid";
process.env.CARCARA_PUBLIC_ORIGIN = origin;
process.env.CARCARA_DATA_DIR = dir;
process.env.CARCARA_GOOGLE_CLIENT_ID = "test.apps.googleusercontent.com";
process.env.CARCARA_GOOGLE_CLIENT_SECRET = "test-only";
let challenge;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (url === "https://oauth2.googleapis.com/token") {
    assert.equal(options.body.get("redirect_uri"), origin + "/api/conta/google/retorno");
    assert.equal(createHash("sha256").update(options.body.get("code_verifier")).digest("base64url"), challenge);
    return Response.json({ access_token: "test" });
  }
  assert.equal(url, "https://openidconnect.googleapis.com/v1/userinfo");
  return Response.json({ sub: "test-sub", email: "test@example.invalid", email_verified: true });
};
const { handleCloudApi } = await import("./http-api.mjs");
const { db } = await import("./accounts.mjs");
after(() => { globalThis.fetch = realFetch; db.close(); rmSync(dir, { recursive: true, force: true }); });
const get = (path, opts = {}) => handleCloudApi(new Request(origin + path, opts));
const post = (path, cookie = "", source = origin, body) => get(path, {
  method: "POST", headers: { origin: source, cookie, ...(body ? {"content-type":"application/json"} : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
test("status de login, OAuth HTTPS, sessão persistente, isolamento e logout", async () => {
  assert.equal((await handleCloudApi(new Request("https://wrong.example.invalid/api/conta/eu"))).status, 403);
  assert.deepEqual(await (await get("/api/conta/eu")).json(), {user:null, configured:true});
  assert.equal((await post("/api/conta/google","","https://wrong.example.invalid")).status,403);
  const start = await post("/api/conta/google");
  assert.equal(start.status,303);
  const url = new URL(start.headers.get("location"));
  assert.equal(url.origin,"https://accounts.google.com");
  assert.equal(url.searchParams.get("redirect_uri"), origin + "/api/conta/google/retorno");
  challenge = url.searchParams.get("code_challenge");
  const flow = start.headers.getSetCookie()[0];
  assert.match(flow,/; Secure/);
  assert.match(flow,/; HttpOnly/);
  const cookie = flow.split(";")[0];
  const callback = "/api/conta/google/retorno?code=test&state=" + url.searchParams.get("state");
  assert.equal((await get(callback)).headers.get("location"),"/auth?erro=sessao");
  const ret = await get(callback,{headers:{cookie}});
  assert.equal(ret.headers.get("location"),"/meu-jogo");
  const session = ret.headers.getSetCookie().find(c=>c.startsWith("carcara="));
  assert.match(session,/; Secure/);
  assert.match(session,/; HttpOnly/);
  const sid = session.split(";")[0];
  assert.equal((await get(callback,{headers:{cookie}})).headers.get("location"),"/auth?erro=sessao");
  const {user} = await (await get("/api/conta/eu",{headers:{cookie:sid}})).json();
  assert.equal(user.email,"test@example.invalid");
  assert.equal(user.admin,false);
  const profiles = await post("/api/dados", sid, origin, {t:"profiles"});
  assert.equal(profiles.status,200);
  assert.equal((await profiles.json()).data[0].id,user.id);
  assert.equal((await post("/api/dados", sid,"https://wrong.example.invalid",{t:"profiles"})).status,403);
  assert.equal((await post("/api/dados", sid,origin,{t:"user_roles"})).status,400);
  await post("/api/conta/sair",sid);
  assert.equal((await (await get("/api/conta/eu",{headers:{cookie:sid}})).json()).user,null);
});
