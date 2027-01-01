import {readNutrition} from "./nutrition253.mjs";
import {canonicalName,recognizedTraits,extra,jobLabels,nutritionKeys,occupation} from "./character-fields.mjs";
// Projeção privada e limitada dos dados reconhecidos no salvamento 253.
// Não inclui BLOBs, coordenadas, IDs de terceiros ou estado inventado.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, statSync } from "node:fs";
import { decode253 } from "./skills253.mjs";
import { skills } from "./skill-labels.mjs";
const skillNames=Object.values(skills);
const nutrients=["Peso (kg)","Calorias","Proteínas (g)","Gorduras (g)","Carboidratos (g)"];
export const parts=["Mão esquerda","Mão direita","Antebraço esquerdo","Antebraço direito","Braço esquerdo","Braço direito","Tronco superior","Tronco inferior","Cabeça","Pescoço","Virilha","Coxa esquerda","Coxa direita","Perna esquerda","Perna direita","Pé esquerdo","Pé direito"];
const valid=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const obj=(v)=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const stats=(v,keys,min,max,integer=false)=>Object.fromEntries(keys.flatMap(k=>obj(v)&&Object.hasOwn(v,k)&&valid(v[k],min,max)&&(!integer||Number.isInteger(v[k]))?[[k,v[k]]]:[]));
export function privateDetail(native) {
  if(!obj(native))return null;
  const xp=stats(native.xp,skillNames,0,1e7),levels=stats(native.levels,skillNames,0,10,true);
  if(!Object.hasOwn(xp,"Força")||!Object.hasOwn(xp,"Condicionamento")||!Object.keys(levels).length||!Object.keys(levels).every(k=>Object.hasOwn(xp,k)))return null;
  const f=obj(native.facts)?native.facts:{};
  const facts={};
  if(valid(f.hours,0,1e6))facts.hours=f.hours;
  if(valid(f.kills,0,1e7)&&Number.isSafeInteger(f.kills))facts.kills=f.kills;
  if(jobLabels.includes(f.profession))facts.profession=f.profession;
  Object.assign(facts,recognizedTraits(["positive","negative","otherTraits"].flatMap(k=>Array.isArray(f[k])?f[k]:[])));
  const nutrition=stats(f.nutrition,nutrients,-20000,20000);
  if(Object.hasOwn(nutrition,"Peso (kg)")&&!valid(nutrition["Peso (kg)"],20,300))delete nutrition["Peso (kg)"];
  if(Object.keys(nutrition).length)facts.nutrition=nutrition;
  const regions=stats(f.regions,parts,0,100);
  if(Object.keys(regions).length===parts.length)facts.regions=regions;
  return {xp,levels,facts};
}
// Private observations: keep only known identifiers, never raw Lua lines.
const meters={Hunger:"Fome",Thirst:"Sede",Fatigue:"Cansaço",Stress:"Estresse",Endurance:"Resistência",
  Panic:"Pânico",Pain:"Dor",Boredom:"Tédio",Wetness:"Umidade",Unhappiness:"Infelicidade"};
const ratios=new Set(["Hunger","Thirst","Fatigue","Stress","Endurance"]);
const bodyIds="Hand_L Hand_R ForeArm_L ForeArm_R UpperArm_L UpperArm_R Torso_Upper Torso_Lower Head Neck Groin UpperLeg_L UpperLeg_R LowerLeg_L LowerLeg_R Foot_L Foot_R".split(" ");
const wounds={bitten:"Mordida",scratched:"Arranhão",bleeding:"Sangramento",deepWounded:"Ferida profunda",bandaged:"Curativo"};
export function privateSample(input){
  const out={};
  for(const key of Object.keys(meters)){
    const v=input?.meters?.[key];
    if(valid(v,0,ratios.has(key)?1:100))(out.meters??={})[key]=v;
  }
  for(const key of Object.keys(skills)){
    const v=input?.levels?.[key];
    if(Number.isInteger(v)&&valid(v,0,10))(out.levels??={})[key]=v;
  }
  if(input?.checked===true)out.checked=true;
  if(Array.isArray(input?.wounds)){
    const codes=new Set();
    for(const s of input.wounds.slice(0,85)){
      if(typeof s!=="string"||s.length>60)continue;
      const [body,kind]=s.split(" / ");
      if(bodyIds.includes(body)&&Object.hasOwn(wounds,kind)&&s===body+" / "+kind)codes.add(s);
      else delete out.checked;
    }
    if(codes.size)out.wounds=[...codes];
  }
  return Object.keys(out).length?out:undefined;
}
function displaySample(p){
  const s=privateSample(p.sample);
  if(!s)return {};
  const out={sampled:new Date(p.sample.at).toISOString()};
  if(s.meters)out.status=Object.fromEntries(Object.entries(s.meters).map(([k,v])=>[meters[k],ratios.has(k)?v*100:v]));
  if(s.levels)out.skills=Object.fromEntries(Object.entries(s.levels).map(([k,v])=>[skills[k],v]));
  if(s.checked||s.wounds)out.injuries=(s.wounds||[]).map(code=>{
    const [body,kind]=code.split(" / ");
    return parts[bodyIds.indexOf(body)]+" · "+wounds[kind];
  });
  return out;
}
function liveHours(path){
  if(!path)return [];
  try{
    const st=statSync(path);
    if(st.size>1500000||Date.now()-st.mtimeMs>60000||st.mtimeMs>Date.now()+5000)return [];
    const lines=readFileSync(path,"utf8").trim().split(/\r?\n/);
    if(lines.shift()!=="CARCARA1"||lines.pop()!=="END")return [];
    const out=[];let current;
    for(const line of lines){const [k,v,n]=line.split("\t");
      if(k==="P"){current={username:v,character:n,stamp:Math.trunc(st.mtimeMs)};out.push(current);}
      if(current&&v?.trim()){
        if(Object.hasOwn(meters,k))(current.meters??={})[k]=Number(v);
        if(k.startsWith("skill.")&&Object.hasOwn(skills,k.slice(6)))(current.levels??={})[k.slice(6)]=Number(v);
        if(k==="wound")(current.wounds??=[]).push(v);
        if(k==="woundsChecked"&&v==="1")current.checked=true;
      }
      if(k==="recipes"&&current&&/^\d+$/.test(v))(current.learning??={}).known=Number(v);
      if(current&&["survivors","health"].includes(k)&&v?.trim())current[k]=Number(v);
      if(k==="traits"&&current&&v)Object.assign(current,recognizedTraits(v.split(",")));
      if(k==="tile"&&current&&typeof v==="string"){
        const parts=v.split(",").map(n=>n.trim());
        if(parts.length===3&&parts.every(n=>/^-?\d+(?:\.\d+)?$/.test(n))){
          const [x,y,z]=parts.map(n=>Math.floor(Number(n)));
          if(x>=0&&y>=0&&x<151000&&y<151000&&z>=-32&&z<=64)current.tile=[x,y,z];
        }
      }
      if(k==="sex"&&current)current.sex=v;
      if(k==="profession"&&current)current.profession=occupation(v);
      if(current&&Object.hasOwn(nutritionKeys,k)&&v?.trim()&&Number.isFinite(+v))(current.nutrition??={})[nutritionKeys[k]]=+v;
      if(k==="kills"&&current&&v?.trim()&&Number.isSafeInteger(+v)&&+v>=0&&+v<=1e7)current.kills=+v;
      if(k==="hours"&&current&&v?.trim()&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1e6)current.hours=Number(v);
    }
    return out;
  }catch{return [];}
}
export function readPlayers(save,ids,liveFile,tracked=new Set()) {
  let db;
  try{
    db=new DatabaseSync(save,{readOnly:true});
    db.exec("PRAGMA busy_timeout=1200");
    const cols=db.prepare("PRAGMA table_info(networkPlayers)").all().map(r=>r.name.toLowerCase());
    if(!["steamid","username","isdead"].every(k=>cols.includes(k)))throw Error("schema");
    const name=cols.includes("name")?"name":"NULL";
    const blob=cols.includes("worldversion")&&cols.includes("data")?", worldversion, CASE WHEN worldversion=253 AND length(data)<=524288 THEN data END AS bytes":"";
    const slotCol=cols.includes("playerindex")?"playerIndex":cols.includes("id")?"id":null;
    const slotSelect=slotCol?", CAST("+slotCol+" AS TEXT) AS slot":"";
    const xy=cols.includes("x")&&cols.includes("y")?",x,y"+(cols.includes("z")?",z":""):"";
    const stmt=db.prepare("SELECT username,"+name+" AS character,isDead AS dead"+blob+slotSelect+xy+" FROM networkPlayers WHERE CAST(steamid AS TEXT)=? ORDER BY username,character,dead LIMIT 100");
    // Nunca associe um apelido apenas por semelhança. Confirme o dono em todas as
    // linhas do banco do jogo, inclusive contas que ainda não vinculam Steam.
    const owner=db.prepare("SELECT DISTINCT CAST(steamid AS TEXT) AS sid FROM networkPlayers WHERE username COLLATE NOCASE=? LIMIT 2");
    const live=liveHours(liveFile);
    return ids.map(sid=>{
      const players=stmt.all(sid).map(r=>{
      const n=readNutrition(r.bytes,r.worldversion,r.username);
      let detail=null;
      try{detail=privateDetail(decode253(r.bytes,r.worldversion,n.offset));}catch{}
      const saved=n.nutrition??detail?.facts?.nutrition;
      const area=[r.x,r.y].every(v=>Number.isFinite(v)&&v>0&&v<151000)?[r.x,r.y].map(v=>Math.floor(v/1000)*1000+500):null;
      return {...(tracked.has(sid)&&area?{point:{x:Math.floor(r.x),y:Math.floor(r.y),z:Number.isFinite(r.z)?Math.floor(r.z):undefined,source:"save"}}:{}),nutritionStatus:saved?"saved":n.status,...(saved?{nutrition:saved}:{}),...(area?{area}:{}),username:String(r.username||"").slice(0,120),character:r.character==null?null:String(r.character).slice(0,180),dead:r.dead===1?true:r.dead===0?false:null,...(typeof r.slot==="string"&&/^[0-9]{1,20}$/.test(r.slot)?{slot:r.slot}:{}),detail};
      });
      const verifiedAliases=[...new Set(players.map(p=>p.username).filter(n=>n.trim()))].filter(n=>{
        const matches=owner.all(n);
        return matches.length===1&&matches[0].sid===sid;
      });
      for(const p of players){
        const h=p.detail?.facts?.hours;
        if(Number.isFinite(h)){p.gameHours=h;p.worldTimeSource="save";}
        if(!verifiedAliases.includes(p.username))delete p.point;
        const matches=live.filter(x=>x.username===p.username&&canonicalName(p.character)&&canonicalName(x.character)===canonicalName(p.character));
        if(p.dead===false&&verifiedAliases.includes(p.username)&&players.filter(x=>x.username===p.username&&x.dead===false).length===1&&matches.length===1){
          const add=extra(matches[0]);
          const sample=privateSample(matches[0]);
          if(sample)p.sample=sample;
          p.liveStamp=matches[0].stamp;
          if(tracked.has(sid)&&matches[0].tile){
            const [x,y,z]=matches[0].tile;
            if(x<151000&&y<151000)p.point={x,y,z,source:"live"};
          }
          if(add.nutrition){
            add.nutrition={...p.nutrition,...add.nutrition};
            p.nutritionStatus="live";
          }
          Object.assign(p,add);
          if(Number.isFinite(matches[0].hours)){p.gameHours=matches[0].hours;p.worldTimeSource="live";}
          if(Number.isFinite(matches[0].kills))p.gameKills=matches[0].kills;
        }
      }
      return {sid,players,verifiedAliases};
    });
  }catch{return ids.map(sid=>({sid,players:null}));}
  finally{db?.close();}
}
// Lista de nomes do jogo sem SteamID, personagem, email ou outro dado privado.
export function readRoster(save) {
  let db;
  try {
    db=new DatabaseSync(save,{readOnly:true});
    db.exec("PRAGMA busy_timeout=1200");
    return db.prepare("SELECT DISTINCT username FROM networkPlayers WHERE typeof(username)='text' AND length(username) BETWEEN 1 AND 120 ORDER BY username").all()
      .map(r=>r.username).filter(n=>n.trim()&&n.length<=120);
  }catch{return null;}
  finally{db?.close();}
}
export function basic(p){return {username:p.username,character:p.character,dead:p.dead,...(p.slot!==undefined?{slot:p.slot}:{})};}
export function buildCareer(players) {
  if(!players?.length)return undefined;
  return {privateOnly:true,shared:false,visitors:[],lives:players.map(p=>{
    const d=privateDetail(p.detail);
    return {...basic(p),...displaySample(p),...(p.gains?{gains:p.gains}:{}),nutritionStatus:p.nutritionStatus,nutritionAt:p.nutritionAt,weights:p.weights,...(p.area?{area:p.area,areaAt:p.areaAt,areaLog:p.areaLog}:{}),...(p.dead&&p.diedAt?{detected:p.diedAt}:{}),...(p.dead&&p.deathEvent?{died:new Date(p.deathEvent).toISOString()}:{}),...(p.id?{id:p.id,firstSeen:p.firstSeen,lastSeen:p.lastSeen,archived:p.archived}:{}),...(d?{...d.facts,experimental:true,native253:{xp:d.xp,levels:d.levels}}:{}),...extra(p),...(p.birth?{created:new Date(p.birth).toISOString()}:{}),...(p.zeroAt?{zeroAt:p.zeroAt}:{}),...(p.cause?{cause:p.causeEstimated?p.cause+" (provável)":p.cause}:{}),...(Number.isFinite(p.gameKills)?{kills:p.gameKills,killSource:p.killSource}:{}),...(Number.isFinite(p.gameHours)?{hours:p.gameHours,worldTimeSource:p.worldTimeSource}:{}),...Object.fromEntries(["observed","segments","seenFirst","seenLast"].filter(k=>p[k]!==undefined).map(k=>[k,p[k]]))};
  })};
}
