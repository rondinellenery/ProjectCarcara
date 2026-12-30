import {logTree} from "./log-tree.mjs";
import {openSync,closeSync,readSync} from "node:fs";

// Somente contadores e setor de 1 km em morte registrada. Sem coordenadas exatas.
export function event(line){
 if(line.length>32000)return;
 const m=/^\[?(\d\d)[-\/](\d\d)[-\/](\d{2,4}) (\d\d):(\d\d):(\d\d)(?:[.,]\d+)?\]?\s*:?\s*(7656\d{13}) "([^"\r\n]{1,120})" (connected|death|levelup|tick) .*?\bstats\s*=\s*(\{[^{}]*\})/.exec(line);
 if(!m)return;
 const [d,mo,y,h,min,s]=m.slice(1,7).map(Number);
 const stamp=new Date(y<100?2000+y:y,mo-1,d,h,min,s);
 if(stamp.getDate()!==d||stamp.getMonth()!==mo-1||h>23||min>59||s>59)return;
 try{
  const {hours,kills}=JSON.parse(m[10]);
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
