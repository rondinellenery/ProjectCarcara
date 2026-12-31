import { db, all, get, put, del, local, who, origin, json } from "./accounts.mjs";
import { randomUUID } from "node:crypto";
import { directory, canInvite, inviteLabel } from "./friend-directory.mjs";
const allowed = [
  "content_drafts",
  "portal_content",
  "news",
  "maintenances",
  "server_settings",
  "user_roles",
  "audit_logs",
  "profiles",
  "carcara_cards",
  "carcara_friends",
];
const check = (b) => {
  if (!b) throw Error("Operação indisponível");
};
const text = (s, n) => {
  check(typeof s === "string" && s.length <= n);
  return s.trim();
};
const pair = (a, b) => [a, b].sort().join("|");
export function run(
  u,
  { t, action = "read", value: v = {}, eq = {}, order = [], filters = [], limit = 1000, one, rpc },
) {
  const uid = u.id,
    now = new Date().toISOString();
  if(["accounts","manage_account"].includes(rpc)){
    check(u.owner);
    const protectedId=id=>["owner","google-owner"].some(k=>get("system",k)?.id===id);
    if(rpc==="accounts"){
      const active=new Set(db.prepare("SELECT DISTINCT uid FROM sessions WHERE expires>?").all(Date.now()).map(x=>x.uid));
      const roles=all("user_roles");
      const monitor=new Map();
      if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='monitor_queue'").get())
        for(const {sid,...state} of db.prepare("SELECT * FROM monitor_queue").all())monitor.set(sid,state);
      const links=new Map();
      if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='bridge_links'").get())
        for(const r of db.prepare("SELECT uid,sid FROM bridge_links").all())links.set(r.uid,r.sid);
      return {data:db.prepare("SELECT id,email FROM users").all().map(({id,email})=>{
        const a=get("access",id)||{},sid=links.get(id);
        return {id,email,...get("profiles",id),card:get("carcara_cards",id),owner:protectedId(id),
          roles:roles.filter(r=>r.user_id===id).map(r=>r.role),active:active.has(id),blocked:!!a.blocked,
          seen:a.seen||0,logins:a.logins||[],steam:sid?.slice(-4),monitor:monitor.get(sid),
          players:sid?db.prepare("SELECT body FROM bridge_lives WHERE sid=? AND id NOT IN (SELECT id FROM bridge_hidden) ORDER BY lastSeen DESC").all(sid).map(row=>{
            const x=JSON.parse(row.body);return {name:x.character,user:x.username,dead:x.dead};
          }):[]};
      }).sort((a,b)=>b.seen-a.seen)};
    }
    const id=text(v.id,90),profile=get("profiles",id);
    check(profile && (!protectedId(id)||id===uid));
    if(v.op==="edit"){
      const nickname=text(v.nickname,40),character_name=text(v.character_name||"",60);
      check(nickname.length>=2);
      const card=get("carcara_cards",id);
      if(card){
        const nick=text(v.nick,60);
        check(nick.length>=2&&!all("carcara_cards").some(c=>c.id!==id&&c.nick.toLowerCase()===nick.toLowerCase()));
        put("carcara_cards",id,{id,nick,skill:text(v.skill||"",180),stage:text(v.stage||"",100)});
      }
      put("profiles",id,{...profile,nickname,character_name:character_name||null});
    }else{
      check(!protectedId(id)&&id!==uid&&["block","restore","logout"].includes(v.op));
      if(v.op!=="logout")put("access",id,{...get("access",id),blocked:v.op==="block"});
      if(v.op!=="restore")db.prepare("DELETE FROM sessions WHERE uid=?").run(id);
    }
    const key=randomUUID();
    put("audit_logs",key,{id:key,actor_id:uid,action:v.op,entity:"Conta "+id,created_at:now});
    return {data:true};
  }
  if (rpc === "is_admin") return { data: u.admin };
  if (rpc === "has_role") return { data: u.roles.includes(v._role) };
  if (rpc === "publish_content") {
    check(u.admin);
    const d = get("content_drafts", v.draft_id);
    check(d);
    if (v.make_public) put("portal_content", d.id, d);
    else del("portal_content", d.id);
    return { data: true };
  }
  if(t==="carcara_directory"){
    check(action==="read");
    return {data:directory(uid)};
  }
  check(allowed.includes(t));
  const personal = t === "profiles",
    card = t === "carcara_cards",
    friends = t === "carcara_friends";
  check(u.admin || personal || card || friends);
  if (action === "read") {
    let rows = all(t);
    if (personal && !u.admin) rows = rows.filter((r) => r.id === uid);
    if (friends) rows = rows.filter((r) => r.sender === uid || r.recipient === uid);
    for (const [k, val] of Object.entries(eq)) rows = rows.filter((r) => r[k] === val);
    for (const [op, k, val] of filters)
      rows = rows.filter((r) =>
        op === "in"
          ? val.includes(r[k])
          : op === "gte"
            ? r[k] >= val
            : String(r[k]).toLowerCase().includes(val.slice(1, -1).toLowerCase()),
      );
    for (const [key, asc] of order.reverse())
      rows.sort((a, b) => (a[key] === b[key] ? 0 : a[key] < b[key] ? -1 : 1) * (asc ? 1 : -1));
    return { count: rows.length, data: one ? rows[0] || null : rows.slice(0, limit) };
  }
  if (personal) {
    check(action === "update" && eq.id === uid);
    const p = get(t, uid);
    if (v.nickname !== undefined) {
      p.nickname = text(v.nickname, 40);
      check(p.nickname.length >= 2);
      p.character_name = text(v.character_name ?? "", 60) || null;
    }
    if (v.preparation_checklist !== undefined) {
      check(Array.isArray(v.preparation_checklist) && v.preparation_checklist.length <= 20);
      p.preparation_checklist = v.preparation_checklist.map((s) => text(s, 250));
    }
    put(t, uid, p);
    return { data: p };
  }
  if (card) {
    if (action === "delete") {
      check(eq.id === uid);
      del(t, uid);
      for (const f of all("carcara_friends"))
        if ([f.sender, f.recipient].includes(uid))
          del("carcara_friends", pair(f.sender, f.recipient));
    } else {
      check(action === "upsert" && v.id === uid);
      const nick = text(v.nick, 60);
      check(
        nick.length > 1 &&
          !all(t).some((r) => r.id !== uid && r.nick.toLowerCase() === nick.toLowerCase()),
      );
      put(t, uid, {
        id: uid,
        nick,
        skill: text(v.skill || "", 180),
        stage: text(v.stage || "", 100),
      });
    }
    return { data: true };
  }
  if (friends) {
    const { sender, recipient } = action === "insert" ? v : eq;
    check(typeof sender==="string" && typeof recipient==="string" && sender !== recipient && [sender, recipient].includes(uid));
    const key = pair(sender, recipient),
      old = get(t, key);
    if (action === "insert") {
      check(
        !old && sender === uid && canInvite(sender,recipient),
      );
      put(t, key, { sender, recipient, accepted: false, senderNick:inviteLabel(sender), recipientNick:inviteLabel(recipient) });
    } else {
      check(old && old.sender === sender && old.recipient === recipient);
      if (action === "delete") del(t, key);
      else {
        check(action === "update" && recipient === uid && v.accepted === true);
        put(t, key, { ...old, accepted: true });
      }
    }
    return { data: true };
  }
  check(
    u.admin &&
      ["user_roles", "server_settings", "content_drafts", "news", "maintenances"].includes(t),
  );
  if (t === "user_roles") {
    const { user_id, role } = action === "insert" ? v : eq;
    check(
      u.owner &&
        ["admin", "organizer", "moderator"].includes(role) &&
        get("profiles", user_id) &&
        ["insert", "delete"].includes(action),
    );
    const k = user_id + "|" + role;
    if (action === "delete") del(t, k);
    else put(t, k, { user_id, role });
  } else {
    const id = action === "insert" ? randomUUID() : action === "upsert" ? v.id : eq.id;
    check(
      t === "server_settings"
        ? id === true && action === "update"
        : typeof id === "string" && id.length > 0 && id.length < 90,
    );
    const before = get(t, id);
    if (action === "delete") {
      del(t, id);
      if (t === "content_drafts") del("portal_content", id);
    } else {
      check(action === "insert" || action === "upsert" || (action === "update" && before));
      const row = { ...before, ...v, id, created_at: before?.created_at || now, updated_at: now };
      if (t === "server_settings") {
        check(!row.discord_url || /^https:\/\/(discord\.com|discord\.gg)\//.test(row.discord_url));
        row.timezone = "America/Fortaleza";
        row.game = "Project Zomboid";
        for (const field of ["server_name", "build"]) text(row[field], 120);
        if (row.public_join_password != null) {
          check(typeof row.public_join_password === "string" && row.public_join_password.length <= 128 && !/[\x00-\x1f\x7f]/.test(row.public_join_password));
          if (!row.public_join_password) row.public_join_password = null;
        }
      } else {
        if(t==="news"){
          check(!row.image_path||db.prepare("SELECT 1 FROM pictures WHERE name=?").get(row.image_path));
          if(row.image_alt)text(row.image_alt,300);
          if(row.category==="Eventos"&&row.event_at)check(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(row.event_at)&&Number.isFinite(Date.parse(row.event_at+"-03:00")));
          else row.event_at=null;
          check(typeof row.published==="boolean"&&typeof row.pinned==="boolean"&&text(row.title,140)&&text(row.body,20000));
        }
        text(row.title, 250);
        if (t !== "maintenances") text(row.body, 30000);
      }
      put(t, id, row);
    }
  }
  const key = randomUUID();
  put("audit_logs", key, { id: key, actor_id: uid, action, entity: t, created_at: now });
  return { data: true };
}
export function dataApi(server) {
  server.middlewares.use("/api/dados", async (req, res) => {
    if (!local(req)) return json(res, 403, {});
    try {
      const u = who(req),
        url = new URL(req.url, origin);
      if (req.method === "GET" && url.pathname === "/imagem") {
        const name = url.searchParams.get("nome");
        check(u?.admin || all("portal_content").some((r) => r.image_path === name) || all("news").some(r=>r.published===true&&r.image_path===name));
        const pic = db.prepare("SELECT * FROM pictures WHERE name=?").get(name);
        check(pic);
        res.writeHead(200, {
          "Content-Type": pic.mime,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
          "Content-Security-Policy": "default-src 'none'",
        });
        res.end(pic.bytes);
        return;
      }
      if (!u || req.method !== "POST" || req.headers.origin !== origin) return json(res, 403, {});
      const image = url.pathname === "/imagem",
        chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        check(length <= (image ? 5242880 : 64000));
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      if (image) {
        const name = url.searchParams.get("nome"),
          mime = req.headers["content-type"];
        check(
          u.admin &&
            /^images\/[0-9a-f-]+\.(jpg|png|webp)$/.test(name) &&
            ["image/png", "image/jpeg", "image/webp"].includes(mime),
        );
        db.prepare("INSERT INTO pictures VALUES(?,?,?)").run(name, mime, body);
        return json(res, 200, { data: true });
      }
      check(req.headers["content-type"] === "application/json");
      return json(res, 200, run(u, JSON.parse(body.toString())));
    } catch {
      return json(res, 400, { error: "Operação indisponível" });
    }
  });
}

