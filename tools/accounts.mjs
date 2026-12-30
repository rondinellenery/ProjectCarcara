import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join, isAbsolute } from "node:path";
import { homedir } from "node:os";
const configuredOrigin = process.env.CARCARA_PUBLIC_ORIGIN?.trim();
function publicOrigin(value) {
  if (!value) return null;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.origin !== value || url.username || url.password)
    throw Error("CARCARA_PUBLIC_ORIGIN deve ser uma origem HTTPS sem barra final.");
  return url.origin;
}
export const cloud = publicOrigin(configuredOrigin);
const cloudDir = process.env.CARCARA_DATA_DIR?.trim();
if (cloudDir && !isAbsolute(cloudDir)) throw Error("CARCARA_DATA_DIR deve ser absoluto.");
export const home = cloud && cloudDir ? cloudDir : join(
  process.env.LOCALAPPDATA || homedir(),
  "CarcarasDoSertao70",
  cloud ? "PortalOnline" : "PortalGoogle",
);
export const origin = cloud || "http://127.0.0.1:8080";
export const redirect = origin + "/api/conta/google/retorno";
export const cloudRequest = Symbol("internal cloud request");
const random = () => randomBytes(32).toString("base64url");
const hash = (v) => createHash("sha256").update(v).digest("base64url");
const cookie = (r, key) =>
  r.headers.cookie
    ?.split(/; */)
    .find((s) => s.startsWith(key + "="))
    ?.slice(key.length + 1);
mkdirSync(home, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(join(home, "carcara.sqlite"));
db.exec(`PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,sub TEXT UNIQUE NOT NULL,email TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS docs(t TEXT,k TEXT,body TEXT,PRIMARY KEY(t,k));
CREATE TABLE IF NOT EXISTS pictures(name TEXT PRIMARY KEY,mime TEXT,bytes BLOB);
CREATE TABLE IF NOT EXISTS oauth_pending(state TEXT PRIMARY KEY,browser TEXT NOT NULL,verifier TEXT NOT NULL,until INTEGER NOT NULL);`);
export function all(t) {
  return db
    .prepare("SELECT body FROM docs WHERE t=?")
    .all(t)
    .map((r) => JSON.parse(r.body));
}
export function get(t, k) {
  const r = db.prepare("SELECT body FROM docs WHERE t=? AND k=?").get(t, String(k));
  return r && JSON.parse(r.body);
}
export function put(t, k, data) {
  db.prepare("INSERT OR REPLACE INTO docs VALUES(?,?,?)").run(t, String(k), JSON.stringify(data));
}
export function del(t, k) {
  db.prepare("DELETE FROM docs WHERE t=? AND k=?").run(t, String(k));
}
export function config() {
  if (cloud) {
    const client_id = process.env.CARCARA_GOOGLE_CLIENT_ID?.trim();
    const client_secret = process.env.CARCARA_GOOGLE_CLIENT_SECRET?.trim();
    return client_id?.endsWith(".apps.googleusercontent.com") && client_secret
      ? { client_id, client_secret, redirect_uris: [redirect] } : null;
  }
  try {
    const c = JSON.parse(
      readFileSync(join(home, "google.json"), "utf8").replace(/^\uFEFF/, ""),
    ).web;
    if (
      c?.client_id?.endsWith(".apps.googleusercontent.com") &&
      c.client_secret &&
      c.redirect_uris?.includes(redirect)
    )
      return c;
  } catch {}
  return null;
}
export function who(req) {
  const sid = cookie(req, "carcara");
  if (!sid) return null;
  const u = db
    .prepare(
      "SELECT users.* FROM sessions JOIN users ON users.id=sessions.uid WHERE digest=? AND expires>?",
    )
    .get(hash(sid), Date.now());
  if (!u) return null;
  const owner = get("system", "owner")?.id === u.id || get("system","google-owner")?.id === u.id;
  const access=get("access",u.id)||{};
  if(access.blocked&&!owner)return null;
  if(!access.seen || Date.now()-access.seen>60000)put("access",u.id,{...access,seen:Date.now()});
  const roles = [
    "player",
    ...all("user_roles")
      .filter((r) => r.user_id === u.id)
      .map((r) => r.role),
  ];
  if (owner) roles.push("owner");
  return { id: u.id, email: u.email, roles, owner, admin: owner || roles.includes("admin") };
}
export function signIn(profile) {
  if (
    profile?.email_verified !== true ||
    typeof profile.email !== "string" ||
    !profile.email.includes("@") ||
    typeof profile.sub !== "string" ||
    !profile.sub ||
    profile.sub.length > 255
  )
    throw Error("Conta inválida");
  const uid = db.prepare("SELECT id FROM users WHERE sub=?").get(profile.sub)?.id || randomUUID();
  db.prepare(
    "INSERT INTO users VALUES(?,?,?) ON CONFLICT(sub) DO UPDATE SET email=excluded.email",
  ).run(uid, profile.sub, profile.email);
  if (!get("profiles", uid))
    put("profiles", uid, {
      id: uid,
      nickname: "Sobrevivente " + uid.slice(0, 6),
      character_name: null,
      created_at: new Date().toISOString(),
      preparation_checklist: [],
    });
  if(profile.email.trim().toLowerCase()==="rondipaper@gmail.com"){
    const pinned=get("system","google-owner");
    if(!pinned)put("system","google-owner",{id:uid});
    else if(pinned.id!==uid)throw Error("Identidade Google divergente");
  }
  const access=get("access",uid)||{};
  if(access.blocked && !["owner","google-owner"].some(k=>get("system",k)?.id===uid))throw Error("Acesso suspenso");
  put("access",uid,{...access,seen:Date.now(),login:Date.now(),logins:[Date.now(),...(access.logins||[])].slice(0,10)});
  const sid = random();
  db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
  db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(hash(sid), uid, Date.now() + 43200000);
  return sid;
}
export function json(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}
export function local(req) {
  if (cloud) return req[cloudRequest] === true && req.headers.host === new URL(cloud).host;
  return (
    req.headers.host === "127.0.0.1:8080" &&
    ["127.0.0.1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
  );
}
export function accounts(server, send = fetch) {
  server.middlewares.use("/api/conta", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    if (!local(req)) return json(res, 403, {});
    const url = new URL(req.url, origin),
      c = config();
    const go = (Location) => {
      res.writeHead(303, { Location });
      res.end();
    };
    const set = (key, value, age) =>
      key + "=" + value + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + age + (cloud ? "; Secure" : "");
    const session = cookie(req, "carcara");
    db.prepare("DELETE FROM oauth_pending WHERE until<=?").run(Date.now());
    try {
      if (req.method === "GET" && url.pathname === "/eu")
        return json(res, 200, { user: who(req), configured: !!c });
      if (req.method === "GET" && url.pathname === "/google/retorno") {
        const state = url.searchParams.get("state"),
          browser = cookie(req, "fluxo");
        if (!c || !state || !browser) return go("/auth?erro=sessao");
        const f = db.prepare("DELETE FROM oauth_pending WHERE state=? AND browser=? AND until>? RETURNING verifier").get(state, browser, Date.now());
        if (!f) return go("/auth?erro=sessao");
        res.setHeader("Set-Cookie", set("fluxo", "", 0));
        const code = url.searchParams.get("code");
        if (!code) return go("/auth?erro=cancelado");
        const response = await send("https://oauth2.googleapis.com/token", {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(12000),
          body: new URLSearchParams({
            code,
            client_id: c.client_id,
            client_secret: c.client_secret,
            redirect_uri: redirect,
            grant_type: "authorization_code",
            code_verifier: f.verifier,
          }),
        });
        if (!response.ok) return go("/auth?erro=credencial");
        const { access_token } = await response.json();
        if (!access_token) throw Error();
        const info = await send("https://openidconnect.googleapis.com/v1/userinfo", {
          headers: { Authorization: "Bearer " + access_token },
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        });
        if (!info.ok) throw Error();
        const sid = signIn(await info.json());
        if (session) db.prepare("DELETE FROM sessions WHERE digest=?").run(hash(session));
        res.setHeader("Set-Cookie", [set("fluxo", "", 0), set("carcara", sid, 43200)]);
        return go("/meu-jogo");
      }
      if (req.method !== "POST" || req.headers.origin !== origin) return json(res, 403, {});
      if (url.pathname === "/sair") {
        if (session) db.prepare("DELETE FROM sessions WHERE digest=?").run(hash(session));
        res.setHeader("Set-Cookie", [set("carcara", "", 0), set("fluxo", "", 0)]);
        return json(res, 200, { ok: true });
      }
      if (url.pathname !== "/google" || !c) return go("/auth?erro=credencial");
      const state = random(),
        verifier = random(),
        browser = random();
      if (db.prepare("SELECT count(*) AS n FROM oauth_pending").get().n >= 2000)
        return json(res, 429, { error: "Tente novamente mais tarde." });
      db.prepare("INSERT INTO oauth_pending VALUES(?,?,?,?)").run(state, browser, verifier, Date.now() + 600000);
      res.setHeader("Set-Cookie", set("fluxo", browser, 600));
      const query = new URLSearchParams({
        client_id: c.client_id,
        redirect_uri: redirect,
        response_type: "code",
        scope: "openid email",
        prompt: "select_account",
        state,
        code_challenge: hash(verifier),
        code_challenge_method: "S256",
      });
      go("https://accounts.google.com/o/oauth2/v2/auth?" + query);
    } catch {
      return go("/auth?erro=google");
    }
  });
}

