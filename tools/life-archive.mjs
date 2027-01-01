import {trip} from "./expeditions.mjs";
import {combineLearning} from "./character-fields.mjs";
import { randomUUID } from "node:crypto";
import { db, get } from "./accounts.mjs";
import { privateDetail } from "./cloud-career.mjs";
import { inviteLabel } from "./friend-directory.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS bridge_lives(id TEXT PRIMARY KEY,sid TEXT NOT NULL,slot TEXT NOT NULL,body TEXT NOT NULL,firstSeen INTEGER NOT NULL,lastSeen INTEGER NOT NULL,archived INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS bridge_lives_sid ON bridge_lives(sid);
CREATE TABLE IF NOT EXISTS bridge_archive_initialized(sid TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS bridge_sharing(uid TEXT PRIMARY KEY,body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bridge_life_time(id TEXT PRIMARY KEY, millis INTEGER NOT NULL, segments INTEGER NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL, sample REAL NOT NULL, active INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bridge_hidden(id TEXT PRIMARY KEY);
`);
const parse=s=>JSON.parse(s);
const identity=p=>JSON.stringify([p.username,p.character]);
const slot=p=>JSON.stringify([p.username,p.slot??p.character,p.slot==null?"legacy":"slot"]);
const rows=sid=>db.prepare("SELECT * FROM bridge_lives WHERE sid=? ORDER BY firstSeen DESC,rowid DESC").all(sid);
const rowPlayer=r=>{
  const time=db.prepare("SELECT * FROM bridge_life_time WHERE id=?").get(r.id);
  return {...parse(r.body),id:r.id,firstSeen:r.firstSeen,lastSeen:r.lastSeen,archived:!!r.archived,...(time?{observed:time.millis/1000,segments:time.segments,seenFirst:time.first,seenLast:time.last}:{}),hidden:!!db.prepare("SELECT 1 FROM bridge_hidden WHERE id=?").get(r.id)};
};
const close=id=>db.prepare("UPDATE bridge_life_time SET active=0 WHERE id=?").run(id);
export function stopTime(sid){db.prepare("UPDATE bridge_life_time SET active=0 WHERE id IN (SELECT id FROM bridge_lives WHERE sid=?)").run(sid);}
function observeLife(id,p,players,presence){
  if(presence===undefined)return; // historic migration is not a connection observation
  if(!presence||p.dead!==false||!presence.names.includes(p.username)||!presence.aliases.includes(p.username)||players.filter(x=>x.username===p.username&&x.dead===false).length!==1){close(id);return;}
  const old=db.prepare("SELECT * FROM bridge_life_time WHERE id=?").get(id);
  if(old&&presence.stamp<=old.sample)return;
  const gap=old?presence.stamp-old.sample:0;
  const continuous=!!old?.active&&gap>0&&gap<=65000;
  db.prepare("INSERT OR REPLACE INTO bridge_life_time VALUES(?,?,?,?,?,?,1)").run(id,(old?.millis||0)+(continuous?Math.round(gap):0),(old?.segments||0)+(continuous?0:1),old?.first??presence.at,Math.max(old?.last||0,presence.at),presence.stamp);
}
const merge=(before,after)=>{
  const {id,firstSeen,lastSeen,archived,...clean}=after;
  const d=privateDetail(after.detail);
  const old=privateDetail(before?.detail);
  const h=Number.isFinite(after.gameHours)?after.gameHours:d?.facts?.hours;
  const prior=Number.isFinite(before?.gameHours)?before.gameHours:old?.facts?.hours;
  const oldKills=before?.gameKills??old?.facts?.kills;
  const newKills=after.gameKills??d?.facts?.kills;
  const fresh=Number.isFinite(newKills)&&(!Number.isFinite(oldKills)||newKills>oldKills);
  return {gameKills:fresh?newKills:oldKills,killSource:fresh?(after.gameKills!=null?"live":"save"):before?.killSource,
    ...Object.fromEntries(["causeEstimated","birth","birthConflict","cause","causeConflict","zeroAt","sampleTime"].filter(k=>before?.[k]!=null).map(k=>[k,before[k]])),
    ...(before?.area?{area:before.area,areaAt:before.areaAt,areaLog:before.areaLog}:{}),
    positive:after.positive??d?.facts?.positive??before?.positive,negative:after.negative??d?.facts?.negative??before?.negative,profileAt:before?.profileAt,learningAt:before?.learningAt,
    sample:(after.sample?.at??0)>(before?.sample?.at??0)?after.sample:before?.sample,
    health:after.health??before?.health,
    survivors:after.survivors==null?before?.survivors:Math.max(after.survivors,before?.survivors??0),
    sex:after.sex??before?.sex,
    profession:after.profession??before?.profession,
    nutrition:after.nutrition||before?.nutrition||d?.facts?.nutrition?{...old?.facts?.nutrition,...before?.nutrition,...d?.facts?.nutrition,...after.nutrition}:undefined,
    nutritionStatus:after.nutritionStatus,nutritionAt:before?.nutritionAt,weights:before?.weights,
    diedAt:before?.diedAt,deathEvent:before?.deathEvent,deathConflict:before?.deathConflict,username:clean.username,character:clean.character,...(Number.isFinite(h)&&(!Number.isFinite(prior)||h>prior)?{gameHours:h,worldTimeSource:after.worldTimeSource||"save"}:Number.isFinite(prior)?{gameHours:prior,worldTimeSource:before?.worldTimeSource||"save"}:{}),dead:clean.dead===null&&before?.dead!=null?before.dead:clean.dead, ...(clean.slot!=null?{slot:clean.slot}:{}),detail:d?{
      xp:{...old?.xp,...d.xp},levels:{...old?.levels,...d.levels},
      facts:{...old?.facts,...d.facts,...(d.facts.nutrition?{nutrition:{...old?.facts?.nutrition,...d.facts.nutrition}}:{})}
    }:old};
};
export function recordLives(sid,players,at,presence){
  if(!Array.isArray(players))return;
  const prior=rows(sid),used=new Set();
  const active=prior.filter(r=>!r.archived);
  for(const p of players){
    const k=slot(p);
    const same=active.filter(r=>!used.has(r.id)&&r.slot===k&&identity(parse(r.body))===identity(p));
    const fallback=active.filter(r=>!used.has(r.id)&&identity(parse(r.body))===identity(p)&&parse(r.body).slot==null);
    let match=same.length===1?same[0]:p.slot!=null&&fallback.length===1?fallback[0]:null;
    // Reappearing name after a missing snapshot can reuse its life only if no
    // newer identity occupied that slot; dead -> alive always starts a new life.
    if(!match){
      const last=prior.find(r=>r.slot===k);
      if(last&&last.archived&&!used.has(last.id)&&identity(parse(last.body))===identity(p))match=last;
    }
    if(match&&parse(match.body).dead===true&&p.dead===false)match=null;
    const id=match?.id||randomUUID();
    const before=match?parse(match.body):null;
    const merged=merge(before,p);
    merged.learning=combineLearning(before?.learning,p.learning);
    // A first observation is a baseline. Replays and regressions cannot earn XP twice.
    const peak={...before?.detail?.xp,...before?.xpPeak},gains={...before?.gains};
    for(const [key,value] of Object.entries(merged.detail?.xp||{})){
      if(Number.isFinite(peak[key])&&value>peak[key])gains[key]=(gains[key]||0)+value-peak[key];
      peak[key]=Math.max(peak[key]??0,value);
    }
    if(Object.keys(peak).length)merged.xpPeak=peak;
    if(Object.keys(gains).length)merged.gains=gains;
    if(p.nutrition||p.detail?.facts?.nutrition){
      merged.nutritionAt=at;
      const kg=merged.nutrition?.["Peso (kg)"];
      if(Number.isFinite(kg)&&merged.weights?.at(-1)!==kg)merged.weights=[...(merged.weights||[]),kg].slice(-30);
    }
    if(p.area&&(!merged.area||!merged.diedAt)){
      merged.area=p.area;merged.areaAt=at;
    }
    if(merged.dead===true&&!merged.diedAt)merged.diedAt=at;
    const body=JSON.stringify(merged);
    if(match)db.prepare("UPDATE bridge_lives SET slot=?,body=?,lastSeen=?,archived=0 WHERE id=?").run(k,body,Math.max(at,match.lastSeen),id);
    else db.prepare("INSERT INTO bridge_lives VALUES(?,?,?,?,?,?,0)").run(id,sid,k,body,at,at);
    used.add(id);
    const live=presence?.live?.get(p);
    observeLife(id,p,players,live&&!presence.names.includes(p.username)?{...presence,stamp:live,at:live,names:[p.username]}:presence);
  }
  for(const r of active)if(!used.has(r.id)){db.prepare("UPDATE bridge_lives SET archived=1 WHERE id=?").run(r.id);close(r.id);}
  return [...used];
}
export function ensureArchive(sid){
  if(db.prepare("SELECT 1 FROM bridge_archive_initialized WHERE sid=?").get(sid))return;
  for(const r of db.prepare("SELECT body,at FROM bridge_history WHERE sid=? ORDER BY id").all(sid)){
    recordLives(sid,parse(r.body),r.at);
  }
  const latest=db.prepare("SELECT body,received FROM bridge_sheet WHERE sid=?").get(sid);
  if(latest)recordLives(sid,parse(latest.body),latest.received);
  db.prepare("INSERT OR IGNORE INTO bridge_archive_initialized VALUES(?)").run(sid);
}
export function archive(sid,includeHidden=false){ensureArchive(sid);return rows(sid).map(rowPlayer).filter(p=>includeHidden||!p.hidden);}
export function setHidden(uid,id,hidden){
  const link=db.prepare("SELECT sid FROM bridge_links WHERE uid=?").get(uid);
  if(!link||typeof id!=="string"||!archive(link.sid,true).some(p=>p.id===id))return false;
  if(hidden)db.prepare("INSERT OR IGNORE INTO bridge_hidden VALUES(?)").run(id);
  else db.prepare("DELETE FROM bridge_hidden WHERE id=?").run(id);
  return true;
}
export function clearArchive(uid,sid){
  db.prepare("DELETE FROM bridge_life_time WHERE id IN (SELECT id FROM bridge_lives WHERE sid=?)").run(sid);
  db.prepare("DELETE FROM bridge_hidden WHERE id IN (SELECT id FROM bridge_lives WHERE sid=?)").run(sid);
  db.prepare("DELETE FROM bridge_lives WHERE sid=?").run(sid);
  db.prepare("DELETE FROM bridge_archive_initialized WHERE sid=?").run(sid);
  db.prepare("DELETE FROM bridge_sharing WHERE uid=?").run(uid);
}
export const groups=["traits","progress","health","nutrition"];
export function sharing(uid){
  const r=db.prepare("SELECT body FROM bridge_sharing WHERE uid=?").get(uid);
  const config=r?parse(r.body):{enabled:false,allCharacters:true,lifeIds:[],fields:[]};
  if(config.location!=="exact"||!config.track)delete config.location;
  return config;
}
export function saveSharing(uid,config){
  const link=db.prepare("SELECT sid FROM bridge_links WHERE uid=?").get(uid);
  if(!link||!config||typeof config.enabled!=="boolean"||typeof config.allCharacters!=="boolean"||!Array.isArray(config.lifeIds)||config.lifeIds.length>1000||!Array.isArray(config.fields)||config.fields.some(f=>!groups.includes(f)))return false;
  const ids=new Set(archive(link.sid,true).map(p=>p.id));
  if(config.lifeIds.some(id=>typeof id!=="string"||!ids.has(id)))return false;
  const settings={enabled:config.enabled,allCharacters:config.allCharacters,lifeIds:[...new Set(config.lifeIds)],fields:[...new Set(config.fields)]};
  if(config.track===true)settings.track=true;
  else db.prepare("UPDATE trips SET point=NULL WHERE sid=?").run(link.sid);
  if(config.enabled&&(config.location==="exact"&&settings.track))settings.location=config.location;
  db.prepare("INSERT OR REPLACE INTO bridge_sharing VALUES(?,?)").run(uid,JSON.stringify(settings));
  return true;
}
export function visitFriend(uid,target){
  if(typeof target!=="string"||target===uid||target.length>100)return null;
  const pair=get("carcara_friends",[uid,target].sort().join("|"));
  if(!pair?.accepted||![pair.sender,pair.recipient].includes(uid)||![pair.sender,pair.recipient].includes(target))return null;
  const link=db.prepare("SELECT sid FROM bridge_links WHERE uid=?").get(target);
  const config=sharing(target),nick=inviteLabel(target);
  if(!link||!config.enabled)return {nick,shared:false,lives:[],fields:[]};
  const lives=archive(link.sid).filter(p=>config.allCharacters||config.lifeIds.includes(p.id)).map(p=>{
    const d=privateDetail(p.detail),f=d?.facts||{};
    const out={id:p.id,character:p.character,dead:p.dead,archived:p.archived,firstSeen:p.firstSeen,lastSeen:p.lastSeen};
    if(config.location){
      const loc=trip(link.sid,p.id);

      if(config.location==="exact"&&config.track&&loc.point)out.point=loc.point;
    }
    if(config.fields.includes("traits")&&p.sex)out.sex=p.sex;
    if(config.fields.includes("traits")&&p.profession)out.profession=p.profession;
    if(config.fields.includes("traits"))for(const k of ["profession","positive","negative"])if((p[k]??f[k])!==undefined&&out[k]===undefined)out[k]=p[k]??f[k];
    if(config.fields.includes("progress")){
      if(Number.isFinite(p.gameHours??f.hours))out.hours=p.gameHours??f.hours;
      if((p.gameKills??f.kills)!==undefined)out.kills=p.gameKills??f.kills;
      for(const k of ["observed","segments","worldTimeSource"])if(p[k]!==undefined)out[k]=p[k];
      if(d)out.native253={xp:d.xp,levels:d.levels};
    }
    if(config.fields.includes("health")&&f.regions)out.regions=f.regions;
    if(config.fields.includes("nutrition")&&(p.nutrition||f.nutrition))out.nutrition=p.nutrition??f.nutrition;
    return out;
  });
  return {nick,shared:true,lives,fields:config.fields};
}

// Antes da primeira leitura do portal, só aceitamos intervalos delimitados
// por duas amostras nominais do mod no mesmo Steam e usuário.
function previousIntervals(r,lives,events,points,now){
 const p=r.p;
 if(r.archived||p.dead!==false||!p.character||!Array.isArray(events)||events.length>150)return [];
 const group=lives.filter(x=>x.p.username===p.username&&x!==r);
 if(group.some(x=>!x.archived||x.p.character===p.character))return [];
 const end=Math.min(now,r.firstSeen);
 const start=Math.max(end-7*86400000,...group.map(x=>x.lastSeen),
   ...points.filter(x=>x?.username===p.username&&x.death===true&&Number.isSafeInteger(x.at)).map(x=>x.at),
   ...events.filter(x=>x?.username===p.username&&Number.isSafeInteger(x.at)&&
     (x.type==="birth"||x.type==="cause"||x.character&&x.character!==p.character)).map(x=>x.at));
 const times=[...new Set(events.filter(x=>x?.type==="sample"&&x.username===p.username&&
   x.character===p.character&&Number.isSafeInteger(x.at)&&x.at>start&&x.at<end).map(x=>x.at))].sort((a,b)=>a-b);
 const spans=[];
 for(let i=1;i<times.length;i++){
   const a=times[i-1],b=times[i];
   if(b-a>65000)continue;
   if(spans.at(-1)?.[1]===a)spans.at(-1)[1]=b;
   else spans.push([a,b]);
 }
 return spans;
}
// Uma entrada sem saída ou sem identidade confirmada não mede uma sessão.
function logIntervals(r,lives,events,points,now,sessions){
 const p=r.p;
 if(!p.character||r.archived||p.dead!==false)return [];
 const others=lives.filter(q=>q!==r&&q.p.username===p.username);
 if(others.some(q=>!q.archived))return [];
 const boundary=Math.max(r.firstSeen-7*86400000,...others.map(q=>q.lastSeen),
   ...points.filter(x=>x?.username===p.username&&x.death&&Number.isSafeInteger(x.at)).map(x=>x.at));
 return sessions.filter(s=>{
   if(!s||s.username!==p.username||!Number.isSafeInteger(s.from)||!Number.isSafeInteger(s.to)||
      s.to<=s.from||s.to-s.from>86400000||s.from<=boundary||s.to>Math.min(now,r.lastSeen+1000))return false;
   if(s.character&&s.character!==p.character)return false;
   const inside=events.filter(e=>e?.username===p.username&&e.at>=s.from&&e.at<=s.to);
   if(inside.some(e=>e.type==="cause"||e.type==="birth"&&e.at>s.from+1000||e.character&&e.character!==p.character))return false;
   if(s.from>=r.firstSeen)return true;
   if(others.some(q=>q.p.character===p.character))return false;
   return s.character===p.character||inside.some(e=>e.character===p.character&&e.type==="sample");
 }).map(s=>[s.from,s.to]);
}
function unionSpans(intervals){
 const out=[];
 for(const [a,b] of intervals.sort((x,y)=>x[0]-y[0])){
  const last=out.at(-1);
  if(last&&last[1]>=a)last[1]=Math.max(last[1],b);
  else out.push([a,b]);
 }
 return out;
}

function recoverPresence(r,spans){
 if(!spans.length)return;
 // Só antes do primeiro sinal ao vivo. A chave é a vida, nunca o slot.
 const t=db.prepare("SELECT * FROM bridge_life_time WHERE id=?").get(r.id);
 const later=t?spans.filter(([a])=>a>t.last):[];
 if(later.length&&!t.active){
  const last=later.at(-1)[1];
  db.prepare("UPDATE bridge_life_time SET millis=millis+?,segments=segments+?,last=?,sample=? WHERE id=?").run(later.reduce((n,[a,b])=>n+b-a,0),later.length,last,last,r.id);
 }
 const earlier=spans.filter(([,b])=>!t||b<t.first);
 if(!earlier.length)return;
 const first=earlier[0][0],last=earlier.at(-1)[1];
 const ms=earlier.reduce((n,[a,b])=>n+b-a,0);
 if(t)db.prepare("UPDATE bridge_life_time SET millis=millis+?,segments=segments+?,first=? WHERE id=?").run(ms,earlier.length,first,r.id);
 else db.prepare("INSERT INTO bridge_life_time VALUES(?,?,?,?,?,?,0)").run(r.id,ms,earlier.length,first,last,last);
}

// O registro de jogo pode trazer apenas o usuário do slot.
// Associe somente quando Steam, usuário e período indicam uma vida única.
export function recoverCounters(sid,points=[],now,evidence=new Map(),events=[],recovery){
 if(!Array.isArray(points)||points.length>100)return;
 if(!Array.isArray(events)||events.length>150)events=[];
 const sessions=Array.isArray(recovery?.sessions)?recovery.sessions.slice(0,100):[];
 if(Array.isArray(recovery?.points))points=[...points,...recovery.points.slice(0,300)];
 const lives=rows(sid).map(r=>({...r,p:parse(r.body)}));
 const spans=new Map();
 for(const r of lives){
   const intervals=unionSpans([...previousIntervals(r,lives,events,points,now),...logIntervals(r,lives,events,points,now,sessions)]);
   spans.set(r.id,intervals);
   recoverPresence(r,intervals);
 }
 const changes=new Set();
 for(const x of points){
  if(!x||typeof x.username!=="string"||typeof x.death!=="boolean"||!Number.isSafeInteger(x.at)||x.at>now+5000)continue;
  const candidates=lives.filter(r=>r.p.username===x.username&&(
    (x.at>=r.firstSeen-1000&&x.at<=(r.p.diedAt??r.lastSeen)+1000)||
    (!x.death&&spans.get(r.id).some(([a,b])=>a<=x.at&&x.at<=b))));
  if(candidates.length!==1)continue;
  const r=candidates[0],p=r.p;
  if(x.death&&p.dead!==true&&!r.archived)continue;
  if(!x.death&&lives.some(other=>other!==r&&other.p.username===p.username&&other.firstSeen>r.firstSeen&&other.firstSeen<=x.at))continue;
  const proof=evidence.get(r.id)||{};
  for(const key of ["hours","kills"]){
   const value=x[key];
   if(!Number.isFinite(value)||value<0||(key==="hours"?value>1e6:!Number.isSafeInteger(value)||value>1e7))continue;
   if(!proof[key]||proof[key].value<value||(proof[key].value===value&&proof[key].at<x.at))proof[key]={at:x.at,value};
  }
  if(x.death&&p.dead===true&&!p.deathConflict&&((Number.isFinite(x.hours)&&x.hours>=0&&x.hours<=1e6)||(Number.isSafeInteger(x.kills)&&x.kills>=0&&x.kills<=1e7))){
   // A second distinct event in this life makes the attribution uncertain.
   if(p.deathEvent&&p.deathEvent!==x.at){
    if(p.areaLog){delete p.area;delete p.areaAt;delete p.areaLog;}
    delete p.deathEvent;delete proof.deathEvent;p.deathConflict=true;changes.add(r);
   }else{
    if(!p.deathEvent){p.deathEvent=x.at;changes.add(r);}
    if(!p.area&&Array.isArray(x.area)&&x.area.length===2&&x.area.every(v=>Number.isSafeInteger(v)&&v>=500&&v<=150500&&v%1000===500)){
     p.area=x.area;p.areaAt=x.at;p.areaLog=true;changes.add(r);
    }
    if(p.areaLog)proof.area={at:x.at,value:p.area};
    proof.deathEvent={value:x.at,at:x.at};
   }
  }
  evidence.set(r.id,proof);
  const source=x.death?"death":"log";
  if(Number.isFinite(x.hours)&&x.hours>=0&&x.hours<=1e6&&x.hours>(p.gameHours??p.detail?.facts?.hours??-1)){
   p.gameHours=x.hours;p.worldTimeSource=source;changes.add(r);
  }
  if(Number.isSafeInteger(x.kills)&&x.kills>=0&&x.kills<=1e7&&x.kills>(p.gameKills??p.detail?.facts?.kills??-1)){
   p.gameKills=x.kills;p.killSource=source;changes.add(r);
  }
 }
 for(const r of changes)db.prepare("UPDATE bridge_lives SET body=? WHERE id=? AND sid=?").run(JSON.stringify(r.p),r.id,sid);
}
