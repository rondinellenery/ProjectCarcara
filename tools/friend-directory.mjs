// Diretório social: só associa nomes atualmente publicados pelo console a Steam
// comprovada pelo coletor. Não divulga SteamIDs, personagens ou emails.
import { db, all, get } from "./accounts.mjs";
const table=name=>!!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
const age=50000;
const parse=(s,fallback)=>{try{return JSON.parse(s)}catch{return fallback}};
export function linked(uid){
  return table("bridge_links")&&!!db.prepare("SELECT 1 FROM bridge_links WHERE uid=?").get(uid);
}
function gameNames(){
  if(!table("bridge_status")||!table("bridge_aliases")||!table("bridge_links"))return {names:[],owners:new Map()};
  const now=Date.now(),status=db.prepare("SELECT body,received FROM bridge_status WHERE id=1").get();
  const reading=status&&now-status.received<age?parse(status.body,null):null;
  if(!reading||!Number.isFinite(reading.at)||now-reading.at>=age||!Array.isArray(reading.names))return {names:[],owners:new Map()};
  const names=[...new Set(reading.names.filter(n=>typeof n==="string"&&n.trim()))];
  const owners=new Map();
  for(const row of db.prepare("SELECT l.uid,a.body FROM bridge_aliases a JOIN bridge_links l USING(sid) WHERE a.received>?").all(now-age)){
    for(const n of parse(row.body,[])){
      if(!names.includes(n))continue;
      if(!owners.has(n))owners.set(n,row.uid);
      else if(owners.get(n)!==row.uid)owners.set(n,null);
    }
  }
  return {names,owners};
}
export function directory(uid){
  const {names,owners}=gameNames();
  const entries=new Map(all("carcara_cards").map(c=>[c.id,{id:c.id,key:c.id,nick:c.nick,stage:c.stage,skill:c.skill,aliases:[],online:false,publicCard:true}]));
  for(const name of names){
    const id=owners.get(name);
    if(id){
      let p=entries.get(id);
      if(!p){p={id,key:id,nick:name,stage:"",skill:"",aliases:[],online:true,publicCard:false};entries.set(id,p);}
      p.online=true;p.aliases.push(name);
    }else entries.set("online:"+name,{id:null,key:"online:"+name,nick:name,stage:"",skill:"",aliases:[name],online:true,publicCard:false});
  }
  const pairs=all("carcara_friends").filter(f=>f.sender===uid||f.recipient===uid);
  for(const f of pairs){
    const id=f.sender===uid?f.recipient:f.sender;
    if(!entries.has(id))entries.set(id,{id,key:id,nick:(f.sender===id?f.senderNick:f.recipientNick)||"Sobrevivente "+id.slice(0,6),stage:"",skill:"",aliases:[],online:false,publicCard:false});
  }
  return [...entries.values()].filter(p=>p.id!==uid);
}
export function canInvite(uid,id){
  if(!get("carcara_cards",uid)&&!linked(uid))return false;
  if(get("carcara_cards",id))return true;
  return [...gameNames().owners.values()].includes(id);
}
export function inviteLabel(uid){
  const card=get("carcara_cards",uid);
  if(card)return card.nick;
  const {owners}=gameNames();
  for(const [n,id] of owners)if(id===uid)return n;
  // Quem envia o convite escolhe participar; apresenta o próprio nome de jogo
  // verificado, sem compartilhar outros dados privados.
  if(linked(uid)&&table("bridge_aliases")){
    const row=db.prepare("SELECT a.body FROM bridge_aliases a JOIN bridge_links l USING(sid) WHERE l.uid=?").get(uid);
    const names=row?parse(row.body,[]):[];
    if(names.length)return names[0];
  }
  return "Sobrevivente "+uid.slice(0,6);
}
