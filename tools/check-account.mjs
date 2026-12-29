import { test, after } from "node:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const dir = mkdtempSync(join(tmpdir(), "check-login-"));
process.env.LOCALAPPDATA = dir;
const { home, accounts, who, signIn, db, origin, redirect } = await import("./accounts.mjs");
const { run } = await import("./data.mjs");
after(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});
const google = { sub: "id-da-conta-a", email: "teste@example.invalid", email_verified: true };
let handle, challenge;
accounts({ middlewares: { use: (_, fn) => (handle = fn) } }, async (url, opts) => {
  if (url === "https://oauth2.googleapis.com/token") {
    assert.equal(opts.body.get("redirect_uri"), redirect);
    assert.equal(
      createHash("sha256").update(opts.body.get("code_verifier")).digest("base64url"),
      challenge,
    );
    return Response.json({ access_token: "test" });
  }
  assert.equal(url, "https://openidconnect.googleapis.com/v1/userinfo");
  assert.equal(opts.headers.Authorization, "Bearer test");
  return Response.json(google);
});
async function request(method, url, cookie = "", source = origin) {
  const res = {
    setHeader(k, v) {
      this[k] = v;
    },
    writeHead(status, h) {
      this.status = status;
      Object.assign(this, h);
    },
    end(s) {
      this.data = s && JSON.parse(s);
    },
  };
  await handle(
    {
      method,
      url,
      socket: { remoteAddress: "127.0.0.1" },
      headers: { host: "127.0.0.1:8080", origin: source, cookie },
    },
    res,
  );
  return res;
}
test("sem credencial o login não redireciona para outro serviço", async () => {
  assert.equal((await request("GET", "/eu")).data.configured, false);
  assert.equal((await request("POST", "/google")).Location, "/auth?erro=credencial");
});
test("login, estado não reutilizável, vínculo com navegador, logout e rejeição de origem externa", async () => {
  writeFileSync(
    join(home, "google.json"),
    JSON.stringify({
      web: {
        client_id: "test.apps.googleusercontent.com",
        client_secret: "test-only",
        redirect_uris: [redirect],
      },
    }),
  );
  assert.equal((await request("POST", "/google", "", "https://example.invalid")).status, 403);
  const first = await request("POST", "/google");
  const url = new URL(first.Location),
    cookie = first["Set-Cookie"].split(";")[0];
  assert.equal(url.origin, "https://accounts.google.com");
  assert.ok(!first.Location.includes("test-only"));
  challenge = url.searchParams.get("code_challenge");
  const path = "/google/retorno?code=abc&state=" + url.searchParams.get("state");
  assert.equal((await request("GET", path)).Location, "/auth?erro=sessao");
  const ret = await request("GET", path, cookie);
  assert.equal(ret.Location, "/meu-jogo");
  assert.equal((await request("GET", path, cookie)).Location, "/auth?erro=sessao");
  const session = ret["Set-Cookie"][1].split(";")[0];
  const user = (await request("GET", "/eu", session)).data.user;
  assert.equal(user.email, google.email);
  assert.equal(user.admin, false);
  await request("POST", "/sair", session);
  assert.equal((await request("GET", "/eu", session)).data.user, null);
});
test("identidade Google estável e e-mail verificado", () => {
  const id = (p) => who({ headers: { cookie: "carcara=" + signIn(p) } }).id;
  assert.throws(() => id({ ...google, email_verified: false }));
  assert.equal(id(google), id({ ...google, email: "novo@example.invalid" }));
  assert.notEqual(id(google), id({ ...google, sub: "segundo" }));
});
test("perfis isolados, administração protegida e aceite exclusivo do destinatário", () => {
  const actor = (sub) => who({ headers: { cookie: "carcara=" + signIn({ ...google, sub }) } });
  const a = actor("aa"),
    b = actor("bb");
  assert.equal(run(a, { t: "profiles" }).data.length, 1);
  assert.throws(() =>
    run(a, { t: "profiles", action: "update", eq: { id: b.id }, value: { nickname: "fake" } }),
  );
  for (const t of ["content_drafts", "system", "user_roles", "audit_logs"])
    assert.throws(() => run(a, { t }));
  for (const u of [a, b])
    run(u, { action: "upsert", t: "carcara_cards", value: { id: u.id, nick: u.id } });
  const pair = { sender: a.id, recipient: b.id },
    t = "carcara_friends";
  run(a, { t, action: "insert", value: pair });
  const accept = { t, action: "update", value: { accepted: true }, eq: pair };
  assert.throws(() => run(a, accept));
  run(b, accept);
  assert.equal(run(a, { t }).data[0].accepted, true);
});

test("senha de entrada é pública somente quando configurada por administrador", async () => {
  const { portal } = await import("./public.mjs");
  const u = who({ headers: { cookie: "carcara=" + signIn({ ...google, sub: "join-test" }) } });
  const update = { t: "server_settings", action: "update", eq: { id: true } };
  assert.equal(portal().settings.public_join_password, null);
  assert.throws(() => run(u, { ...update, value: { public_join_password: "test-player-password" } }));
  const admin = { ...u, admin: true };
  assert.throws(() => run(admin, { ...update, value: { public_join_password: "a".repeat(129) } }));
  assert.throws(() => run(admin, { ...update, value: { public_join_password: 123 } }));
  run(admin, { ...update, value: { public_join_password: "test-player-password" } });
  assert.equal(portal().settings.public_join_password, "test-player-password");
  run(admin, { ...update, value: { server_name: "Updated server" } });
  assert.equal(portal().settings.public_join_password, "test-player-password");
  run(admin, { ...update, value: { public_join_password: null } });
  assert.equal(portal().settings.public_join_password, null);
});
