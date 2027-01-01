import {modFile} from "./mod-storage.mjs";
import {readEvents,parseDeath} from "./deaths.mjs";
import {event} from "./life-counters.mjs";
import {logTree} from "./log-tree.mjs";
import {join} from "node:path";
import {readFileSync,openSync,readSync,closeSync,fstatSync,existsSync} from "node:fs";
import {recognizedTraits,extra,occupation,nutritionKeys} from "./character-fields.mjs";
let cached;
export function details(root,now=Date.now()){
 if(cached?.root===root&&now-cached.now<30000)return cached;
 const bySteam=new Map(),counts={profile:0,learning:0,birth:0,zero:0,cause:0,sample:0};
 function add(sid,x){
  if(!/^7656\d{13}$/.test(sid)||!x.username||x.at>now+5000||!Number.isSafeInteger(x.at))return;
  const list=bySteam.get(sid)||[];list.push(x);bySteam.set(sid,list);counts[x.type]++;
 }
 for(const e of readEvents(root,now))if(e.cause)add(e.sid,{type:"cause",username:e.user,character:e.name,at:e.at,cause:e.cause,estimated:!!e.estimated});
 const lua=modFile(root,"carcara-vidas.tsv");
 let budget=16*1024*1024;
 for(const file of [lua,...logTree(join(root,"Logs")).files.filter(f=>["user","perklog","perklogs","player","logextender"].includes(f.kind)).map(f=>f.file)]){
  if(!budget)break;
  let fd;
  try{
   fd=openSync(file,"r");const size=fstatSync(fd).size,len=Math.min(size,budget,file===lua?4194304:budget);
   const b=Buffer.alloc(len),n=readSync(fd,b,0,len,size-len);budget-=len;
   const lines=b.toString("utf8",0,n).split(/\r?\n/);if(len<size)lines.shift();
   for(const line of lines){
    if(file===lua){
     const [tag,t,sid,username,character,job,...numbers]=line.split("\t");
     if(tag==="P3"&&character&&/^\d{13}$/.test(t)&&numbers.length===4){
      const [hp,kills,known,traits]=numbers;
      const num=s=>/^\d+(?:\.\d+)?$/.test(s)?Number(s):undefined;
      const data=extra({sex:job,health:num(hp),survivors:num(kills),learning:{known:num(known)},...recognizedTraits(traits.split(","))});
      if(Object.keys(data).length)add(sid,{type:"profile",username,character,at:+t,...data});
      continue;
     }
     if(tag==="L1"&&character&&/^\d{13}$/.test(t)){
      const learning={reading:[],videos:[],recipes:[]};
      if(/^\d+$/.test(job))learning.known=Number(job);
      for(const entry of numbers){
       const key={B:"reading",V:"videos",R:"recipes"}[entry[0]];
       if(key)learning[key].push(entry.slice(1));
      }
      const data=extra({learning});
      if(data.learning)add(sid,{type:"learning",username,character,at:+t,...data});
      continue;
     }
     if((tag!=="S2"&&tag!=="C1")||!character||numbers.length!==5||!/^\d{13}$/.test(t))continue;
     if(tag==="C1")add(sid,{type:"birth",username,character,at:+t});
     const nutrition={};Object.values(nutritionKeys).forEach((k,i)=>{if(numbers[i].trim())nutrition[k]=Number(numbers[i])});
     const sample=extra({profession:occupation(job),nutrition});
     if(Object.keys(sample).length)add(sid,{type:"sample",username,character,at:+t,...sample});
    }else if(/" (connected|death|tick|levelup) /.test(line)){
     const e=event(line);
     if(!e)continue;
     try{
      const stats=JSON.parse(/\bstats\s*=\s*(\{[^{}]*\})/.exec(line)[1]);
      const nutrition={};
      for(const [key,label] of Object.entries(nutritionKeys))nutrition[label]=stats[key]??stats[key.toLowerCase()];
      const sample=extra({profession:occupation(stats.profession??stats.occupation),nutrition});
      if(Object.keys(sample).length)add(e.sid,{type:"sample",username:e.point.username,at:e.point.at,...sample});
     }catch{}
     if(/" connected /.test(line)&&e.point.hours===0)add(e.sid,{type:"zero",username:e.point.username,at:e.point.at});
    }else if(/\[(?:new character|character created|created character|created)\]\.?$/i.test(line)){
     const e=parseDeath(line.replace(/\[(?:new character|character created|created character|created)\]\.?$/i,"[died]"));
     if(e?.name&&!/^[\d., -]+$/.test(e.name))add(e.sid,{type:"birth",username:e.user,character:e.name,at:e.at});
    }
   }
  }catch{}finally{if(fd!==undefined)closeSync(fd)}
 }
 for(const [id,list] of bySteam){
  list.sort((a,b)=>b.at-a.at);
  const seen=new Set();
  bySteam.set(id,list.filter(x=>{
   if(x.type==="profile"){const k=JSON.stringify(["profile",x.username,x.character,Math.floor(x.at/60000)]);if(seen.has(k))return false;seen.add(k);return true;}
   if(x.type==="learning"){
    const id=JSON.stringify(["learning",x.username,x.character]);
    if(seen.has(id))return false;
    seen.add(id);return true;
   }
   if(x.type!=="sample")return true;
   const k=JSON.stringify([x.username,x.character,Math.floor(x.at/60000)]);if(seen.has(k))return false;seen.add(k);return true;
  }).sort((a,b)=>Number(a.type==="sample")-Number(b.type==="sample")).slice(0,150));
 }
 const live=existsSync(modFile(root,"carcara-observado.txt"));
 let moduleState="INI indisponivel";
 try{
  const mods=/^Mods=(.*)$/mi.exec(readFileSync(join(root,"Server","Carcaras70.ini"),"utf8"))?.[1];
  moduleState=mods?.split(";").some(m=>m.trim().replace(/^\\/,"")==="CarcaraLeitura")?"listado no INI":"nao listado no INI";
 }catch{}
 return cached={bySteam,now,root,counts,live,moduleState};
}
