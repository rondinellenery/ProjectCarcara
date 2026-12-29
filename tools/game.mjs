import { sourceInfo } from "./samples.mjs";
import { decode253 } from "./skills253.mjs";
import { local } from "./session.mjs";
import { init, poll, career } from "./career.mjs";
import { who, home } from "./accounts.mjs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { homedir } from "node:os";
import { mkdirSync, existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const endpoint = "https://steamcommunity.com/openid/login",
  ns = "http://specs.openid.net/auth/2.0";
const origin = "http://127.0.0.1:8080",
  callback = origin + "/api/meu-jogo/voltar";
const root = join(process.env.LOCALAPPDATA || homedir(), "CarcarasDoSertao70");
const folder = home;
const save = join(root, "Dados-Principal", "Saves", "Multiplayer", "Carcaras70", "players.db");
const token = () => randomBytes(32).toString("hex");
export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS links(uid TEXT PRIMARY KEY,sid TEXT UNIQUE,created INTEGER);
 CREATE TABLE IF NOT EXISTS journal(id INTEGER PRIMARY KEY,uid TEXT,body TEXT,at INTEGER);
 CREATE TABLE IF NOT EXISTS changes(id INTEGER PRIMARY KEY,uid TEXT,sid TEXT,body TEXT,at INTEGER);`);
  if (
    !db
      .prepare("PRAGMA table_info(journal)")
      .all()
      .some((c) => c.name === "actor")
  )
    db.exec("ALTER TABLE journal ADD COLUMN actor TEXT");
  init(db);
  return db;
}
export function readSave(file, sid) {
  if (!existsSync(file)) return null;
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const cols = db
      .prepare("PRAGMA table_info(networkPlayers)")
      .all()
      .map((r) => r.name.toLowerCase());
    if (!["steamid", "username", "isdead"].every((k) => cols.includes(k))) return null;
    const name = cols.includes("name") ? "name" : "NULL";
    const blob =
      cols.includes("worldversion") && cols.includes("data")
        ? ", worldversion, CASE WHEN worldversion=253 AND length(data)<=524288 THEN data END AS bytes"
        : "";
    return db
      .prepare(
        "SELECT username, " +
          name +
          " AS character, isDead AS dead " +
          blob +
          " FROM networkPlayers WHERE CAST(steamid AS TEXT)=? ORDER BY username,character,dead LIMIT 100",
      )
      .all(sid)
      .map((r) => ({
        native253: decode253(r.bytes, r.worldversion),
        username: String(r.username || ""),
        character: r.character || null,
        dead: r.dead === 1 ? true : r.dead === 0 ? false : null,
      }));
  } finally {
    db.close();
  }
}
export function snapshot(db, uid, file = save) {
  const link = db.prepare("SELECT sid,created FROM links WHERE uid=?").get(uid);
  const journal = db
    .prepare("SELECT id,body,at,actor FROM journal WHERE uid=? ORDER BY id DESC LIMIT 100")
    .all(uid);
  if (!link) return { journal };
  let players = null;
  try {
    players = readSave(file, link.sid);
  } catch {}
  if (players?.length) {
    const body = JSON.stringify(players.map(({ native253, ...rest }) => rest));
    const last = db
      .prepare("SELECT body FROM changes WHERE uid=? AND sid=? ORDER BY id DESC LIMIT 1")
      .get(uid, link.sid);
    if (last?.body !== body)
      db.prepare("INSERT INTO changes(uid,sid,body,at) VALUES(?,?,?,?)").run(
        uid,
        link.sid,
        body,
        Date.now(),
      );
  }
  const history = db
    .prepare("SELECT body,at FROM changes WHERE uid=? AND sid=? ORDER BY id DESC LIMIT 30")
    .all(uid, link.sid)
    .map((r) => ({ at: r.at, players: JSON.parse(r.body) }));
  return { journal, players, history, created: link.created, ending: link.sid.slice(-4) };
}
export async function verify(q, expected, send = fetch) {
  const get = (k) => q.get("openid." + k);
  if (
    new Set(q.keys()).size !== q.size ||
    get("ns") !== ns ||
    get("mode") !== "id_res" ||
    get("op_endpoint") !== endpoint ||
    get("return_to") !== expected ||
    get("identity") !== get("claimed_id")
  )
    return;
  const id = /^https:\/\/steamcommunity\.com\/openid\/id\/(7656\d{13})$/.exec(
    get("claimed_id"),
  )?.[1];
  const signed = (get("signed") || "").split(",");
  const stamp = Date.parse((get("response_nonce") || "").slice(0, 20));
  if (
    !id ||
    !Number.isFinite(stamp) ||
    Math.abs(Date.now() - stamp) > 300000 ||
    !get("sig") ||
    !["op_endpoint", "claimed_id", "identity", "return_to", "response_nonce", "assoc_handle"].every(
      (k) => signed.includes(k) && get(k),
    )
  )
    return;
  const body = new URLSearchParams([...q].filter(([k]) => k.startsWith("openid.")));
  body.set("openid.mode", "check_authentication");
  const res = await send(endpoint, {
    method: "POST",
    body,
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (res.ok && /^is_valid:true\r?$/m.test(await res.text())) return id;
}
export function gameApi(server, port) {
  const pending = new Map();
  const store = () => {
    mkdirSync(folder, { recursive: true });
    return openStore(join(folder, "fichas.sqlite"));
  };
  if (port) poll(store, save, port, server);
  server.middlewares.use("/api/meu-jogo", async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    const reply = (code, data) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    const back = (status) => {
      res.writeHead(303, { Location: "/meu-jogo?steam=" + status });
      res.end();
    };
    const cookie = (v, age) =>
      res.setHeader(
        "Set-Cookie",
        "carcara_steam=" +
          v +
          "; Path=/api/meu-jogo/voltar; HttpOnly; SameSite=Lax; Max-Age=" +
          age,
      );
    if (
      req.headers.host !== "127.0.0.1:8080" ||
      !["127.0.0.1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
    )
      return reply(403, {});
    let db;
    const url = new URL(req.url, origin);
    const returning = url.pathname === "/voltar" && req.method === "GET";
    try {
      for (const [k, v] of pending) if (v.until < Date.now()) pending.delete(k);
      if (returning) {
        const state = url.searchParams.get("state"),
          flow = pending.get(state);
        const browser = req.headers.cookie?.match(
          /(?:^|; *)carcara_steam=([a-f0-9]{64})(?:;|$)/,
        )?.[1];
        if (!flow || flow.browser !== browser || who(req)?.id !== flow.uid) return back("erro");
        pending.delete(state);
        cookie("", 0);
        const sid = await verify(url.searchParams, callback + "?state=" + state);
        if (!sid) return back("erro");
        db = store();
        db.prepare("INSERT OR IGNORE INTO links VALUES(?,?,?)").run(flow.uid, sid, Date.now());
        return back(
          db.prepare("SELECT sid FROM links WHERE uid=?").get(flow.uid)?.sid === sid
            ? "ok"
            : "conflito",
        );
      }
      if (
        req.method !== "POST" ||
        req.headers.origin !== origin ||
        req.headers["content-type"] !== "application/json" ||
        !who(req) ||
        who(req).id !== req.headers["x-conta"]
      )
        return reply(403, {});
      const uid = who(req).id;
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) return reply(413, {});
      }
      const { action, note, id, actor } = JSON.parse(body);
      db = store();
      if (action === "link") {
        if (db.prepare("SELECT 1 FROM links WHERE uid=?").get(uid)) return reply(409, {});
        const state = token(),
          browser = token();
        pending.set(state, { browser, uid, until: Date.now() + 600000 });
        cookie(browser, 600);
        const query = new URLSearchParams({
          "openid.ns": ns,
          "openid.mode": "checkid_setup",
          "openid.return_to": callback + "?state=" + state,
          "openid.realm": origin + "/",
          "openid.identity": ns + "/identifier_select",
          "openid.claimed_id": ns + "/identifier_select",
        });
        return reply(200, { url: endpoint + "?" + query });
      }
      if (action === "unlink") {
        for (const [k, v] of pending) if (v.uid === uid) pending.delete(k);
        db.exec("BEGIN IMMEDIATE");
        db.prepare("DELETE FROM regions WHERE uid=?").run(uid);
        db.prepare("DELETE FROM trail WHERE uid=?").run(uid);
        db.prepare("DELETE FROM observations WHERE uid=?").run(uid);
        db.prepare("DELETE FROM exposure WHERE uid=?").run(uid);
        db.prepare("DELETE FROM visits WHERE uid=?").run(uid);
        db.prepare("DELETE FROM changes WHERE uid=?").run(uid);
        db.prepare("DELETE FROM links WHERE uid=?").run(uid);
        db.exec("COMMIT");
      } else if (
        (action === "add" || action === "edit") &&
        typeof note === "string" &&
        note.trim() &&
        note.length <= 600
      ) {
        const target = actor || null;
        if (target !== null) {
          const own = snapshot(db, uid);
          const choices = [
            ...(own.players || []),
            ...(own.history || []).flatMap((r) => r.players),
          ];
          const old =
            action === "edit" &&
            db.prepare("SELECT actor FROM journal WHERE uid=? AND id=?").get(uid, id);
          if (
            !choices.some((p) => JSON.stringify([p.username, p.character]) === target) &&
            old?.actor !== target
          )
            return reply(400, {});
        }
        if (action === "add")
          db.prepare("INSERT INTO journal(uid,body,at,actor) VALUES(?,?,?,?)").run(
            uid,
            note.trim(),
            Date.now(),
            target,
          );
        else if (
          !Number.isSafeInteger(id) ||
          !db
            .prepare("UPDATE journal SET body=?,actor=? WHERE id=? AND uid=?")
            .run(note.trim(), target, id, uid).changes
        )
          return reply(404, {});
      } else if (action === "remove" && Number.isSafeInteger(id)) {
        db.prepare("DELETE FROM journal WHERE uid=? AND id=?").run(uid, id);
      } else if (action === "publish" && db.prepare("select 1 from links where uid=?").get(uid)) {
        db.prepare("insert or ignore into exposure values(?)").run(uid);
      } else if (
        action === "showArea" &&
        db.prepare("SELECT uid FROM exposure WHERE uid=?").get(uid)
      ) {
        db.prepare("insert or ignore into regions values(?)").run(uid);
      } else if (action === "hideArea") {
        db.prepare("delete from regions where uid=?").run(uid);
      } else if (action === "private") {
        db.prepare("delete from regions where uid=?").run(uid);
        db.prepare("delete from exposure where uid=?").run(uid);
      } else if (action !== "read") return reply(400, {});
      const sheet = snapshot(db, uid);
      const current = career(db, uid, sheet.players);
      const names = local(52500)?.names;
      const diagnostic = [
        !sheet.ending
          ? "Vincule sua Steam abaixo para localizar as vidas."
          : !existsSync(save)
            ? "Salvamento do mundo Carcaras70 não encontrado."
            : sheet.players == null
              ? "Não foi possível ler networkPlayers. Rode DIAGNOSTICO.cmd."
              : !sheet.players.length
                ? "Steam vinculada, mas sem personagem correspondente neste mundo."
                : "Steam vinculada · " + sheet.players.length + " registro(s) no mundo.",
        !names
          ? "Sem lista recente do gerenciador."
          : names.length === 0
            ? "Gerenciador conectado · ninguém online."
            : sheet.players?.some((p) => !p.dead && names.includes(p.username))
              ? "Presença localizada na lista do jogo."
              : "Lista recebida, sem seu usuário ativo identificado.",
        current.lives.some((p) => p.native253)
          ? "Habilidades lidas do salvamento 253."
          : "Sem bloco de habilidades compatível com a versão 253.",
        sourceInfo(sheet.players),
      ];
      reply(200, { ...sheet, diagnostic, career: current });
    } catch {
      if (returning) return back("erro");
      reply(503, {});
    } finally {
      db?.close();
    }
  });
}
