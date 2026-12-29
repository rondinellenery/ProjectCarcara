// Diretório social histórico. O vínculo usa a conta Steam comprovada pelo
// coletor; os nomes do jogo são públicos na comunidade, não seus dados privados.
import { db, all, get } from "./accounts.mjs";
const table=name=>!!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
const age=50000;
const parse=(s,fallback)=>{try{return JSON.parse(s)}catch{return fallback}};
export function linked(uid){
  return table("bridge_links")&&!!db.prepare("SELECT 1 FROM bridge_links WHERE uid=?").get(uid);
}
function gameNames(){
  const now=Date.now(),status=table("bridge_status")?db.prepare("SELECT body,received FROM bridge_status WHERE id=1").get():null;
  const reading=status&&now-status.received<age?parse(status.body,null):null;
  const presenceKnown=!!reading&&Number.isFinite(reading.at)&&now-reading.at<age&&Array.isArray(reading.names);
  const online=new Set(presenceKnown?reading.names.filter(n=>typeof n==="string"&&n.trim()):[]);
  const names=new Set([...online,...(table("bridge_roster")?db.prepare("SELECT name FROM bridge_roster ORDER BY name").all().map(r=>r.name):[])]);
  const owners=new Map();
  if(table("bridge_aliases")&&table("bridge_links")){
    for(const row of db.prepare("SELECT l.uid,a.body FROM bridge_aliases a JOIN bridge_links l USING(sid)").all()){
      for(const n of parse(row.body,[])){
        names.add(n);
        if(!owners.has(n))owners.set(n,row.uid);
        else if(owners.get(n)!==row.uid)owners.set(n,null);
      }
    }
  }
  return {names,online,owners,presenceKnown};
}
export function directory(uid){
  const {names,online,owners,presenceKnown}=gameNames();
  const entries=new Map(all("carcara_cards").map(c=>[c.id,{id:c.id,key:c.id,nick:c.nick,stage:c.stage,skill:c.skill,aliases:[],online:false,publicCard:true,presenceKnown:false}]));
  for(const name of names){
    const id=owners.get(name);
    if(id){
      let p=entries.get(id);
      if(!p){p={id,key:id,nick:name,stage:"",skill:"",aliases:[],online:false,publicCard:false,presenceKnown};entries.set(id,p);}
      p.online=p.online||online.has(name);p.presenceKnown=presenceKnown;p.aliases.push(name);
    }else entries.set("game:"+name,{id:null,key:"game:"+name,nick:name,stage:"",skill:"",aliases:[name],online:online.has(name),presenceKnown,publicCard:false});
  }
  const pairs=all("carcara_friends").filter(f=>f.sender===uid||f.recipient===uid);
  for(const f of pairs){
    const id=f.sender===uid?f.recipient:f.sender;
    if(!entries.has(id))entries.set(id,{id,key:id,nick:(f.sender===id?f.senderNick:f.recipientNick)||"Sobrevivente "+id.slice(0,6),stage:"",skill:"",aliases:[],online:false,publicCard:false,presenceKnown:false});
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
  const {owners,online}=gameNames();
  for(const [n,id] of owners)if(id===uid&&online.has(n))return n;
  for(const [n,id] of owners)if(id===uid)return n;
  return "Sobrevivente "+uid.slice(0,6);
}
