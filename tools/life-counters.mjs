import {logTree} from "./log-tree.mjs";
import {openSync,closeSync,readSync} from "node:fs";

// Somente contadores e setor de 1 km em morte registrada. Sem coordenadas exatas.
export function event(line){
 if(line.length>32000)return;
 const m=/^\[?(\d\d)[-\/](\d\d)[-\/](\d{2,4}) (\d\d):(\d\d):(\d\d)(?:[.,]\d+)?\]?\s*:?\s*(7656\d{13}) "([^"\r\n]{1,120})" (connected|death|levelup|tick|disconnected)\s+.*?\bstats\s*=\s*(\{[^{}]*\})/.exec(line);
 if(!m)return;
 const [d,mo,y,h,min,s]=m.slice(1,7).map(Number);
 const stamp=new Date(y<100?2000+y:y,mo-1,d,h,min,s);
 if(stamp.getDate()!==d||stamp.getMonth()!==mo-1||h>23||min>59||s>59)return;
 try{
  const stats=JSON.parse(m[10]);
  const hours=stats.hours??stats.hoursSurvived, kills=stats.kills??stats.zombieKills;
  const point={username:m[8],at:stamp.getTime(),death:m[9]==="death"};
  if(Number.isFinite(hours)&&hours>=0&&hours<=1e6)point.hours=hours;
  if(Number.isSafeInteger(kills)&&kills>=0&&kills<=1e7)point.kills=kills;
  if(point.hours!==undefined||point.kills!==undefined)return {sid:m[7],point};
 }catch{}
}
let cached;
export function counters(dir,now=Date.now()){
 if(cached?.dir===dir&&now-cached.at<30000)return cached;
 const bySteam=new Map();
 let left=16*1024*1024,files=0,events=0,deaths=0;
 for(const f of logTree(dir).files){
  if(!left||files>=100)break;
  if(!["player","logextender"].includes(f.kind)||!f.size)continue;
  let fd;
  try{
   const len=Math.min(f.size,left),buf=Buffer.alloc(len);
   fd=openSync(f.file,"r");const n=readSync(fd,buf,0,len,f.size-len);left-=len;files++;
   for(const line of buf.toString("utf8",0,n).split(/\r?\n/)){
    const e=event(line);
    if(!e||e.point.at>now+5000)continue;
    events++;if(e.point.death){
     deaths++;
     const pos=/\bposition\s*=\s*\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*-?\d+(?:\.\d+)?\s*)?\)/i.exec(line);
     if(pos&&[+pos[1],+pos[2]].every(v=>v>0&&v<151000))e.point.area=[+pos[1],+pos[2]].map(v=>Math.floor(v/1000)*1000+500);
    }
    const a=bySteam.get(e.sid)||[];a.push(e.point);bySteam.set(e.sid,a);
   }
  }catch{}finally{if(fd!==undefined)closeSync(fd)}
 }
 for(const [key,a] of bySteam){
  a.sort((a,b)=>b.at-a.at);
  bySteam.set(key,[...a.filter(p=>p.death).slice(0,80),...a.filter(p=>!p.death).slice(0,20)]);
 }
 return cached={at:now,dir,bySteam,files,events,deaths};
}

// A releitura usa também os logs de usuário e os arquivos de perks.
// Só saem pares completos de entrada/saída. O texto bruto fica no servidor.
function connection(line) {
 const m=/^\[?(\d\d)[-/](\d\d)[-/](\d{4}|\d\d) (\d\d):(\d\d):(\d\d)(?:[.,]\d+)?\]?\s*:?\s*\[(7656\d{13})\]\[([^\[\]\r\n]{1,120})\](?:\[([^\[\]\r\n]{1,180})\])?\s*\[(fully[- ]connected|disconnected)\]\.?\s*$/i.exec(line);
 if(!m)return;
 const [day,month,year,h,min,s]=m.slice(1,7).map(Number);
 const date=new Date(year<100?year+2000:year,month-1,day,h,min,s);
 if(date.getDate()!==day||date.getMonth()!==month-1||h>23||min>59||s>59)return;
 return {sid:m[7],username:m[8],character:m[9],at:date.getTime(),start:/^fully/i.test(m[10])};
}
const reviewFiles=dir=>logTree(dir).files.filter(f=>['user','player','logextender','perklog','perklogs','connection'].includes(f.kind)).slice(0,300);
export const logStamp=dir=>JSON.stringify(reviewFiles(dir).map(f=>[f.file,f.size,f.mtimeMs]));
export function recoverLogs(dir,ids,now=Date.now()){
 const result=new Map(ids.map(id=>[id,{sessions:[],points:[],complete:true}]));
 let budget=64*1024*1024;
 const incomplete=()=>{for(const item of result.values())item.complete=false};
 const events=new Map();
 for(const f of reviewFiles(dir)){
  if(!budget){incomplete();break;}
  let fd;
  try{
   fd=openSync(f.file,'r');
   const len=Math.min(budget,f.size),buf=Buffer.alloc(len);
   const size=readSync(fd,buf,0,len,f.size-len);budget-=len;
   const lines=buf.toString('utf8',0,size).split(/\r?\n/);
   if(f.size>len)lines.shift();
   for(const line of lines){
    if(line.length>32000)continue;
    const c=connection(line);
    if(c&&result.has(c.sid)&&c.at<=now+5000){
     const k=JSON.stringify([c.sid,c.username]);
     if(!events.has(k))events.set(k,new Map());
     events.get(k).set(JSON.stringify(c),c);
    }
    const e=event(line);
    if(e&&result.has(e.sid)&&e.point.at<=now+5000)result.get(e.sid).points.push(e.point);
   }
  }catch{incomplete()}finally{if(fd!==undefined)closeSync(fd)}
 }
 for(const set of events.values()){
  let open;
  for(const c of [...set.values()].sort((a,b)=>a.at-b.at)){
   if(c.start){open=c;continue}
   if(open&&c.at>open.at&&c.at-open.at<=86400000&&(!open.character||!c.character||c.character===open.character)){
    result.get(c.sid).sessions.push({username:c.username,character:open.character||c.character,from:open.at,to:c.at});
   }
   open=undefined;
  }
 }
 for(const r of result.values()){
  r.sessions.sort((a,b)=>b.to-a.to);r.sessions.length=Math.min(100,r.sessions.length);
  r.points.sort((a,b)=>b.at-a.at);
  r.points=r.points.filter((p,i)=>i<100||r.sessions.some(s=>s.username===p.username&&s.from<=p.at&&p.at<=s.to)).slice(0,300);
 }
 return result;
}
