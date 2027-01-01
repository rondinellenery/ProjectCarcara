import {hasInviteMap} from "./invitations.mjs";
import {setupInvites,landing,issue,revoke,forgetPoints} from "./invitations.mjs";
import {startMonitor,protect,review,monitorStatus,pending} from "./monitor.mjs";
import {worldImage} from "./world-image.mjs";
import {extra} from "./character-fields.mjs";
import {restoreDetails} from "./restore-details.mjs";
import {audit,auditReport} from "./sheet-audit.mjs";
import { randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { db, cloud, who } from "./accounts.mjs";
import {tracking,recordTrip,trip} from "./expeditions.mjs";
import { basic, privateDetail, buildCareer, privateSample } from "./cloud-career.mjs";
import { recoverCounters, archive, ensureArchive, recordLives, clearArchive, sharing, saveSharing, visitFriend, stopTime, setHidden } from "./life-archive.mjs";
const endpoint = "https://steamcommunity.com/openid/login";
const ns = "http://specs.openid.net/auth/2.0";
const maxAge = 50000;
const token = () => randomBytes(32).toString("hex");
const sidValid = (v) => typeof v === "string" && /^7656\d{13}$/.test(v);
const digest = (v) => createHash("sha256").update(v).digest();
const eqToken = (v, expected) => typeof v === "string" && v.length <= 256 && timingSafeEqual(digest(v), digest(expected));
const json = (data, status = 200) => Response.json(data, {status, headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
const redirect = (location, cookie) => new Response(null,{status:303,headers:{Location:location,"Cache-Control":"no-store","Referrer-Policy":"no-referrer",...(cookie?{"Set-Cookie":cookie}:{})}});
const flowCookie = (v, age) => "carcara_cloud_steam="+v+"; Path=/api/meu-jogo/voltar; HttpOnly; Secure; SameSite=Lax; Max-Age="+age;
const strings=(a,max,n)=>Array.isArray(a)&&a.length<=max&&a.every(v=>typeof v==="string"&&v.trim()&&v.length<=n);

db.exec(`
CREATE TABLE IF NOT EXISTS bridge_world(id INTEGER PRIMARY KEY,bounds TEXT NOT NULL,image BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS bridge_status(id INTEGER PRIMARY KEY CHECK(id=1),body TEXT,received INTEGER);
CREATE TABLE IF NOT EXISTS bridge_links(uid TEXT PRIMARY KEY,sid TEXT UNIQUE NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bridge_sheet(sid TEXT PRIMARY KEY,body TEXT,received INTEGER);
CREATE TABLE IF NOT EXISTS bridge_aliases(sid TEXT PRIMARY KEY,body TEXT NOT NULL,received INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bridge_roster(name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS bridge_history(id INTEGER PRIMARY KEY, sid TEXT NOT NULL,body TEXT NOT NULL,at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bridge_flow(state TEXT PRIMARY KEY,browser TEXT NOT NULL,uid TEXT NOT NULL,until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bridge_notes(id INTEGER PRIMARY KEY,uid TEXT NOT NULL,body TEXT NOT NULL,at INTEGER NOT NULL,actor TEXT);
`);

db.exec("CREATE TRIGGER IF NOT EXISTS forget_trips AFTER DELETE ON bridge_links BEGIN DELETE FROM trips WHERE sid=OLD.sid; END");
setupInvites();
startMonitor();
function normalizedReading(r, now) {
  if (r===null) return null;
  if (!r||!Number.isSafeInteger(r.players)||!Number.isSafeInteger(r.max)||r.players<0||r.max<1||r.max>500||r.players>r.max||!Number.isFinite(r.at)||r.at>now+5000||now-r.at>=maxAge) return null;
  return {players:r.players,max:r.max,at:r.at,
    ...(strings(r.names,500,120)&&r.names.length===r.players?{names:r.names}:{}),
    ...(strings(r.mods,3000,180)?{mods:[...new Set(r.mods)]}:{})};
}
function playersValid(p) {
  return p===null||Array.isArray(p)&&p.length<=100&&p.every(x=>x&&typeof x.username==="string"&&x.username.length<=120&&(x.character===null||typeof x.character==="string"&&x.character.length<=180)&&[true,false,null].includes(x.dead)&&(x.slot===undefined||typeof x.slot==="string"&&/^[0-9]{1,20}$/.test(x.slot)));
}
async function body(req,max) {
  if (Number(req.headers.get("content-length")||0)>max) throw Error("body");
  const reader=req.body?.getReader();
  if(!reader)throw Error("body");
  const pieces=[];let n=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error("body");}pieces.push(Buffer.from(value));}}finally{reader.releaseLock();}
  return JSON.parse(Buffer.concat(pieces).toString("utf8"));
}
function readStatus() {
  const r=db.prepare("SELECT body,received FROM bridge_status WHERE id=1").get();
  return r&&Date.now()-r.received<maxAge?normalizedReading(JSON.parse(r.body),Date.now()):null;
}
function sheet(uid) {
  const link=db.prepare("SELECT sid,created FROM bridge_links WHERE uid=?").get(uid);
  const journal=db.prepare("SELECT id,body,at,actor FROM bridge_notes WHERE uid=? ORDER BY id DESC LIMIT 100").all(uid);
  const status=readStatus();
  if(!link)return {journal,diagnostic:[status?"Servidor conectado ao coletor.":"Aguardando leitura recente do coletor.","Vincule sua Steam para localizar os personagens."]};
  const r=db.prepare("SELECT body,received FROM bridge_sheet WHERE sid=?").get(link.sid);
  const fresh=r&&Date.now()-r.received<120000;
  const records=fresh?JSON.parse(r.body):null;
  const allLives=archive(link.sid,true);
  const lives=allLives.filter(p=>!p.hidden);
  const hiddenPlayers=allLives.filter(p=>p.hidden).map(p=>({id:p.id,username:p.username,character:p.character,dead:p.dead,archived:p.archived}));
  const players=allLives.length?lives.map(p=>({username:p.username,character:p.character,dead:p.dead,id:p.id,firstSeen:p.firstSeen,lastSeen:p.lastSeen,archived:p.archived})):records?.map(basic)??null;
  const career=buildCareer(lives);
  const aliases=status?.names&&fresh?JSON.parse(db.prepare("SELECT body FROM bridge_aliases WHERE sid=?").get(link.sid)?.body||"[]"):[];
  const trackingEnabled=tracking(link.sid);
  for(const l of career?.lives||[]){
    Object.assign(l,trip(link.sid,l.id));
    if(trackingEnabled&&!l.point){
      const row=records?.find(p=>p.username===l.username&&p.character===l.character&&p.dead===l.dead);
      l.pointNotice=l.archived||l.dead?"Esta vida terminou sem um ponto exato confirmado.":
        !fresh?"Sem envio recente do coletor. Confira se o coletor está em execução no PC do servidor.":
        !records?"O coletor não conseguiu ler o banco de personagens.":
        !row?"O personagem não veio na última leitura do servidor.":
        row.mapIssue==="alias"?"O jogo ainda não confirmou um vínculo único entre este usuário e a Steam.":
        row.mapIssue==="missing"?"O coletor enviou a ficha sem coordenadas. Confira a instalação do coletor e do CarcaraLeitura no servidor.":
        "Aguardando a primeira posição confirmada desta vida.";
    }
    if(!l.archived&&l.dead===false&&aliases.includes(l.username)&&status?.names?.includes(l.username)&&
       records?.filter(p=>p.username===l.username&&p.dead===false).length===1&&
       records.some(p=>p.username===l.username&&p.character===l.character&&p.dead===false))l.online=true;
  }
  const visibleNames=new Set(lives.map(p=>JSON.stringify([p.username,p.character])));
  const hiddenNames=new Set(hiddenPlayers.map(p=>JSON.stringify([p.username,p.character])));
  const history=db.prepare("SELECT body,at FROM bridge_history WHERE sid=? ORDER BY id DESC LIMIT 30").all(link.sid).map(r=>({at:r.at,players:JSON.parse(r.body).filter(p=>{const k=JSON.stringify([p.username,p.character]);return !hiddenNames.has(k)||visibleNames.has(k);})}));
  return {syncAudit:{...auditReport(lives,r?.received,!!r&&r.body!=="null",!!status),monitor:monitorStatus(link.sid)},journal,ending:link.sid.slice(-4),created:link.created,players,history,career,hiddenPlayers,sharing:sharing(uid),diagnostic:[
    status?"Servidor conectado ao coletor.":"Aguardando leitura recente do coletor.",
    players===null?"Aguardando leitura do salvamento para esta Steam.":players.length+" personagem(ns) preservado(s) no histórico desta Steam.",
    career ? career.lives.filter(p=>p.native253).length+" personagem(ns) com leitura experimental de XP e níveis do salvamento 253. Outros dados dependem da leitura disponível." : "Aguardando leitura detalhada compatível do salvamento. Ficha básica disponível.",
    ...(career?[career.lives.filter(x=>Number.isFinite(x.hours)&&Number.isFinite(x.kills)).length+" de "+career.lives.length+" fichas com tempo de jogo e abates."]:[]),
    fresh&&records?"Salvamento recebido recentemente.":"Exibindo a última leitura preservada. O estado atual do jogo pode ter mudado."
  ]};
}
async function verifySteam(q, expected, send) {
  const get=k=>q.get("openid."+k);
  if(new Set(q.keys()).size!==q.size||get("ns")!==ns||get("mode")!=="id_res"||get("op_endpoint")!==endpoint||get("return_to")!==expected||get("identity")!==get("claimed_id"))return;
  const id=/^https:\/\/steamcommunity\.com\/openid\/id\/(7656\d{13})$/.exec(get("claimed_id"))?.[1];
  const signed=(get("signed")||"").split(",");
  const stamp=Date.parse((get("response_nonce")||"").slice(0,20));
  if(!id||!Number.isFinite(stamp)||Math.abs(Date.now()-stamp)>300000||!get("sig")||!["op_endpoint","claimed_id","identity","return_to","response_nonce","assoc_handle"].every(k=>signed.includes(k)&&get(k)))return;
  const payload=new URLSearchParams([...q].filter(([k])=>k.startsWith("openid.")));
  payload.set("openid.mode","check_authentication");
  const r=await send(endpoint,{method:"POST",body:payload,redirect:"error",signal:AbortSignal.timeout(8000)});
  if(r.ok&&/^is_valid:true\r?$/m.test(await r.text()))return id;
}
db.exec("CREATE TABLE IF NOT EXISTS point_requests(uid TEXT PRIMARY KEY,until INTEGER); CREATE TRIGGER IF NOT EXISTS remove_point_requests AFTER DELETE ON bridge_links BEGIN DELETE FROM point_requests WHERE uid=OLD.uid; END;");
function worldMap(path){
      const bounds=path.endsWith("/bounds");
      const map=db.prepare(bounds?"SELECT bounds FROM bridge_world WHERE id=1":"SELECT image FROM bridge_world WHERE id=1").get();
      if(!map)return json({},404);
      return bounds?json(JSON.parse(map.bounds)):new Response(map.image,{headers:{"Content-Type":"image/png","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
export async function handleBridge(req,send=fetch) {
  const url=new URL(req.url), path=url.pathname;
  if(!path.startsWith("/convite/")&&!["/api/carcara-local","/api/coleta","/api/meu-jogo","/api/meu-jogo/voltar","/api/mapa-mundo","/api/mapa-mundo/bounds"].includes(path))return null;
  if(!cloud)return json({error:"Integração online não configurada."},503);
  if(url.host!==new URL(cloud).host)return json({},403);
  try{
    const shared=/^\/convite\/([\w-]{24})\/base(?:\/bounds)?$/.exec(path);
    if(shared)return req.method==="GET"&&hasInviteMap(shared[1])?worldMap(path):json({},404);
    if(path.startsWith("/convite/"))return req.method==="GET"?landing(path.slice(9),readStatus()):json({},405);
    if(path==="/api/carcara-local"){
      if(req.method!=="GET")return json({},405);
      const reading=readStatus();
      return json({port:52500,reading,readingAgeMs:reading?Math.max(0,Date.now()-reading.at):null});
    }
    if(path==="/api/coleta"){
      const secret=process.env.CARCARA_COLLECTOR_TOKEN;
      if(!secret||!/^([a-f0-9]{64})$/i.test(secret))return json({error:"Coletor não configurado."},503);
      if(!eqToken(req.headers.get("authorization"),"Bearer "+secret))return json({},403);
      if(req.method==="GET"){
        if(url.searchParams.get("monitor")==="1"){
          const row=db.prepare("SELECT 1 FROM monitor_queue m JOIN bridge_links b ON b.sid=m.sid WHERE due>0 AND due<=? LIMIT 1").get(Date.now());
          return json({retry:!!row||!!db.prepare("SELECT 1 FROM point_requests WHERE until>? LIMIT 1").get(Date.now())});
        }
        const after=url.searchParams.get("after")||"";
        if(after&&!sidValid(after))return json({},400);
        const sids=db.prepare("SELECT sid FROM bridge_links WHERE sid>? ORDER BY sid LIMIT 50").all(after).map(r=>r.sid);
        const tracked=sids.filter(tracking);
        return json({sids,...(tracked.length?{tracking:tracked}:{}),retry:pending(sids),next:sids.length===50?sids.at(-1):null});
      }
      if(req.method!=="POST")return json({},405);
      if(!req.headers.get("content-type")?.startsWith("application/json"))return json({},415);
      const payload=await body(req,url.searchParams.get("map")==="1"?4200000:1048576),now=Date.now();
      if(url.searchParams.get("map")==="1"){
        let img;
        try{img=worldImage(payload)}catch{return json({error:"Mapa inválido."},400)}
        db.prepare("INSERT OR REPLACE INTO bridge_world VALUES(1,?,?)").run(JSON.stringify(payload.bounds),img);
        return json({map:true});
      }
      if(!payload||!Array.isArray(payload.sheets)||payload.sheets.length>50)return json({error:"Formato inválido de fichas."},400);
      // O coletor autentica a leitura e calcula sua idade no computador de origem.
      // Rebase para o relógio do servidor, não para uma hora absoluta fornecida pelo cliente.
      const age=payload.readingAgeMs;
      if(payload.reading!==null && age!==undefined &&
         (!Number.isSafeInteger(age)||age<0||age>=maxAge))
        return json({error:"Idade da leitura inválida ou vencida."},400);
      const source=payload.reading!==null&&payload.reading&&age!==undefined
        ? {...payload.reading,at:now-age}:payload.reading;
      const normalized=normalizedReading(source,now);
      if(payload.reading!==null&&!normalized)return json({error:"Leitura inválida ou vencida. Confira capacidade e relógio do coletor."},400);
      if(payload.roster!==undefined&&!strings(payload.roster,500,120))return json({error:"Diretório de jogadores inválido."},400);
      const seen=new Set();
      for(const s of payload.sheets)if(!s||!sidValid(s.sid)||seen.has(s.sid)||!playersValid(s.players)||(s.verifiedAliases!==undefined&&(!strings(s.verifiedAliases,100,120)||!s.players||!s.verifiedAliases.every(n=>s.players.some(p=>p.username===n)))))return json({error:"Ficha de sobrevivente inválida."},400);else seen.add(s.sid);
      const receipt={lives:0,hours:0,kills:0,deaths:0};
      db.exec("BEGIN IMMEDIATE");
      try {
        db.prepare("INSERT OR REPLACE INTO bridge_status VALUES(1,?,?)").run(JSON.stringify(normalized),now);
        const addName=db.prepare("INSERT OR IGNORE INTO bridge_roster(name) VALUES(?)");
        for(const name of payload.roster||[])addName.run(name);
        for(const name of normalized?.names||[])addName.run(name);
        for(const {sid,players,verifiedAliases,counters,events,recovery} of payload.sheets){
          if(!db.prepare("SELECT 1 FROM bridge_links WHERE sid=?").get(sid))continue;
          ensureArchive(sid);
          const restored=protect(sid);
          const p=players===null?null:players.map(x=>({...basic(x),...extra(x),...(["version","empty","user","layout","range","ambiguous","saved","live"].includes(x.nutritionStatus)?{nutritionStatus:x.nutritionStatus}:{}),...(Array.isArray(x.area)&&x.area.length===2&&x.area.every(v=>Number.isSafeInteger(v)&&v>=500&&v<=150500&&v%1000===500)?{area:x.area}:{}),...(Number.isSafeInteger(x.gameKills)&&x.gameKills>=0&&x.gameKills<=1e7?{gameKills:x.gameKills}:{}),detail:privateDetail(x.detail),...(Number.isFinite(x.gameHours)&&x.gameHours>=0&&x.gameHours<=1e6&&["live","save"].includes(x.worldTimeSource)?{gameHours:x.gameHours,worldTimeSource:x.worldTimeSource}:{})}));
          if(p)for(const [i,item] of p.entries()){
            const x=players[i];
            if(!x.sample||item.dead!==false||!item.character||!verifiedAliases?.includes(item.username))continue;
            const elapsed=(payload.sentAt??now)-x.liveStamp;
            if(!Number.isSafeInteger(x.liveStamp)||!Number.isSafeInteger(elapsed)||elapsed < -5000||elapsed>60000)continue;
            const sample=privateSample(x.sample);
            if(sample)item.sample={...sample,at:now-Math.max(0,elapsed)};
          }
          if(p&&tracking(sid))for(const [i,item] of p.entries()){
            const sourcePlayer=players[i];
            if(!verifiedAliases?.includes(item.username))item.mapIssue="alias";
            else if(!sourcePlayer.point)item.mapIssue="missing";
            // A Lua file time and the send time share the collector's clock.
            const sent=payload.sentAt??(Number.isFinite(payload.reading?.at)&&Number.isSafeInteger(age)?Math.round(payload.reading.at+age):null);
            if(sourcePlayer.point?.source==="live"&&Number.isSafeInteger(sent)&&Number.isSafeInteger(sourcePlayer.liveStamp)&&Math.abs(sent-now)>5000){
              const elapsed=sent-sourcePlayer.liveStamp;
              sourcePlayer.liveStamp=elapsed>=-1000&&elapsed<=45000?now-Math.max(0,elapsed):null;
            }
          }
          const raw=JSON.stringify(p);
          db.prepare("INSERT OR REPLACE INTO bridge_sheet VALUES(?,?,?)").run(sid,raw,now);
          if(verifiedAliases)db.prepare("INSERT OR REPLACE INTO bridge_aliases VALUES(?,?,?)").run(sid,JSON.stringify([...new Set(verifiedAliases)]),now);
          // Uma falha temporária ou coletor antigo não apaga o último vínculo comprovado.
          if(verifiedAliases)for(const name of verifiedAliases)addName.run(name);
          if(p===null){stopTime(sid);review(sid,now,restored,payload.retry===true);continue;}
          const live=new Map();
          players.forEach((x,i)=>{
            if(Number.isSafeInteger(x.liveStamp)&&x.liveStamp<=now+5000&&x.liveStamp>=now-45000&&verifiedAliases?.includes(x.username)&&p[i].character)live.set(p[i],x.liveStamp);
          });
          const presence=verifiedAliases&&(normalized?.names||live.size)?{names:normalized?.names||[],aliases:verifiedAliases,stamp:payload.reading?.at,at:normalized?.at,live}:null;
          const before=archive(sid),evidence=new Map();
          const ids=recordLives(sid,p,now,presence);
          recoverCounters(sid,counters,now,evidence,events,recovery);
          restoreDetails(sid,events,now,evidence);
          const after=archive(sid);
          recordTrip(sid,ids,players,after,now,verifiedAliases);
          if(players.some(p=>p.dead===false&&p.point?.source==="live"&&verifiedAliases?.includes(p.username)&&Number.isSafeInteger(p.liveStamp)&&Math.abs(now-p.liveStamp)<=45000))db.prepare("DELETE FROM point_requests WHERE uid IN (SELECT uid FROM bridge_links WHERE sid=?)").run(sid);
          audit(before,after,p,ids,evidence,now);
          const filled=after.some(l=>{
            const b=before.find(v=>v.id===l.id);
            return b&&["gameHours","gameKills","observed","sex","profession","detail","nutrition","learning","area"].some(k=>b[k]==null&&l[k]!=null);
          });
          review(sid,now,restored||filled,payload.retry===true,recovery);
          if(payload.report===true){
            for(const x of archive(sid)){
              receipt.lives++;
              if(events){
                const d=receipt.details??={profissao:0,nutricao:0,causa:0,criacao:0,entradaZero:0};
                if(x.profession||x.detail?.facts?.profession)d.profissao++;
                if(x.nutrition||x.detail?.facts?.nutrition)d.nutricao++;
                if(x.cause)d.causa++;if(x.birth)d.criacao++;if(x.zeroAt)d.entradaZero++;
              }
              if(Number.isFinite(x.gameHours??x.detail?.facts?.hours))receipt.hours++;
              if(Number.isFinite(x.gameKills??x.detail?.facts?.kills))receipt.kills++;
              if(x.worldTimeSource==="death"||x.killSource==="death")receipt.deaths++;
            }
          }
          const historyRaw=JSON.stringify(p.map(basic));
          const last=db.prepare("SELECT body FROM bridge_history WHERE sid=? ORDER BY id DESC LIMIT 1").get(sid);
          if(last?.body!==historyRaw){
            db.prepare("INSERT INTO bridge_history(sid,body,at) VALUES(?,?,?)") .run(sid,historyRaw,now);
            db.prepare("DELETE FROM bridge_history WHERE sid=? AND id NOT IN (SELECT id FROM bridge_history WHERE sid=? ORDER BY id DESC LIMIT 30)").run(sid,sid);
          }
        }
        db.exec("COMMIT");
      }catch(e){db.exec("ROLLBACK");throw e;}
      const partial=payload.sheets.some(s=>monitorStatus(s.sid)?.reason);
      return json({ok:true,partial,...(payload.report===true?{receipt}:{})});
    }
    const user=who({headers:Object.fromEntries(req.headers.entries())});
    if(!user)return json({},403);
    if(path.startsWith("/api/mapa-mundo")){
      if(req.method!=="GET")return json({},405);
      if(!db.prepare("SELECT 1 FROM bridge_links WHERE uid=?").get(user.id))return json({},403);
      return worldMap(path);
    }
    db.prepare("DELETE FROM bridge_flow WHERE until<=?").run(Date.now());
    if(path.endsWith("/voltar")){
      if(req.method!=="GET")return json({},405);
      const state=url.searchParams.get("state");
      const browser=req.headers.get("cookie")?.match(/(?:^|; *)carcara_cloud_steam=([a-f0-9]{64})(?:;|$)/)?.[1];
      if(!state||!browser)return redirect("/meu-jogo?steam=erro",flowCookie("",0));
      const flow=db.prepare("DELETE FROM bridge_flow WHERE state=? AND browser=? AND uid=? AND until>? RETURNING uid").get(state,browser,user.id,Date.now());
      if(!flow)return redirect("/meu-jogo?steam=erro",flowCookie("",0));
      const id=await verifySteam(url.searchParams,cloud+"/api/meu-jogo/voltar?state="+state,send);
      if(!id)return redirect("/meu-jogo?steam=erro",flowCookie("",0));
      db.prepare("INSERT OR IGNORE INTO bridge_links VALUES(?,?,?)").run(user.id,id,Date.now());
      const linked=db.prepare("SELECT sid FROM bridge_links WHERE uid=?").get(user.id)?.sid===id;
      return redirect("/meu-jogo?steam="+(linked?"ok":"conflito"),flowCookie("",0));
    }
    if(req.method!=="POST"||req.headers.get("origin")!==cloud||req.headers.get("x-conta")!==user.id||!req.headers.get("content-type")?.startsWith("application/json"))return json({},403);
    const {action,note,id,actor,target,config}=await body(req,65536);
    if(action==="requestPoint"){
      const sid=db.prepare("SELECT sid FROM bridge_links WHERE uid=?").get(user.id)?.sid;
      if(!sid||!tracking(sid))return json({},403);
      if(!archive(sid).some(p=>p.id===target&&!p.archived&&!p.hidden&&p.dead===false))return json({},404);
      // O coletor em espera consulta a fila. Solicitar uma leitura sem alterar o consentimento.
      db.prepare("INSERT OR REPLACE INTO point_requests VALUES(?,?)").run(user.id,Date.now()+180000);
      return json({requested:true});
    }
    if(action==="revokeInvites"&&typeof target==="string")return json({removed:revoke(user.id,target)});
    if(action==="invite"){
      const p=sheet(user.id).career?.lives.find(x=>x.id===target);
      const result=issue(user.id,p,config,readStatus());
      return result?json(result):json({error:"Confira os dados ou reabra o convite para atualizar a posição. Limite de 100 links ativos por conta."},400);
    }
    if(action==="visit"){const result=visitFriend(user.id,target);return result?json({sharedProfile:result}):json({error:"Ficha disponível apenas a amigos aceitos."},403);}
    if(action==="hideLife"||action==="restoreLife"){if(!setHidden(user.id,target,action==="hideLife"))return json({error:"Personagem indisponível."},404);return json(sheet(user.id));}
    if(action==="sharing"){if(!saveSharing(user.id,config))return json({error:"Configuração de compartilhamento inválida."},400);if(!config.track){forgetPoints(user.id);db.prepare("DELETE FROM point_requests WHERE uid=?").run(user.id);}
      else db.prepare("INSERT OR REPLACE INTO point_requests VALUES(?,?)").run(user.id,Date.now()+180000);
      return json(sheet(user.id));}
    if(action==="link"){
      if(db.prepare("SELECT 1 FROM bridge_links WHERE uid=?").get(user.id))return json({},409);
      if(db.prepare("SELECT count(*) AS n FROM bridge_flow").get().n>=2000)return json({},429);
      const state=token(),browser=token();
      db.prepare("INSERT INTO bridge_flow VALUES(?,?,?,?)").run(state,browser,user.id,Date.now()+600000);
      const q=new URLSearchParams({"openid.ns":ns,"openid.mode":"checkid_setup","openid.return_to":cloud+"/api/meu-jogo/voltar?state="+state,"openid.realm":cloud+"/","openid.identity":ns+"/identifier_select","openid.claimed_id":ns+"/identifier_select"});
      const reply=json({url:endpoint+"?"+q});
      reply.headers.append("Set-Cookie",flowCookie(browser,600));
      return reply;
    }
    if(action==="unlink"){
      db.exec("BEGIN IMMEDIATE");
      try{const prev=db.prepare("SELECT sid FROM bridge_links WHERE uid=?").get(user.id);
      if(prev){db.prepare("DELETE FROM bridge_audit WHERE id IN (SELECT id FROM bridge_lives WHERE sid=?)").run(prev.sid);clearArchive(user.id,prev.sid);db.prepare("DELETE FROM bridge_aliases WHERE sid=?").run(prev.sid);db.prepare("DELETE FROM bridge_history WHERE sid=?").run(prev.sid);db.prepare("DELETE FROM bridge_sheet WHERE sid=?").run(prev.sid);}
      db.prepare("DELETE FROM bridge_links WHERE uid=?").run(user.id);db.prepare("DELETE FROM bridge_flow WHERE uid=?").run(user.id);
      db.exec("COMMIT");}catch(e){db.exec("ROLLBACK");throw e;}
    }else if(action==="add"||action==="edit"){
      if(typeof note!=="string"||!note.trim()||note.length>600)return json({},400);
      const target=actor||null,s=sheet(user.id);
      if(target!==null&&(![...(s.players||[]),...(s.history||[]).flatMap(h=>h.players)].some(p=>JSON.stringify([p.username,p.character])===target)&&!s.journal.some(n=>n.id===id&&n.actor===target)))return json({},400);
      if(action==="add")db.prepare("INSERT INTO bridge_notes(uid,body,at,actor) VALUES(?,?,?,?)").run(user.id,note.trim(),Date.now(),target);
      else if(!Number.isSafeInteger(id)||!db.prepare("UPDATE bridge_notes SET body=?,actor=? WHERE uid=? AND id=?").run(note.trim(),target,user.id,id).changes)return json({},404);
    }else if(action==="remove"&&Number.isSafeInteger(id))db.prepare("DELETE FROM bridge_notes WHERE uid=? AND id=?").run(user.id,id);
    else if(action!=="read")return json({error:"Ação ainda não disponível na homologação."},400);
    return json(sheet(user.id));
  }catch(e){
    if(path.endsWith("/voltar"))return redirect("/meu-jogo?steam=erro",flowCookie("",0));
    return json({error:"Leitura ou operação indisponível."},503);
  }
}
