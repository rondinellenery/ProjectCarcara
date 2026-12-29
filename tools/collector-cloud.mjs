// Envia somente telemetria e fichas básicas de SteamIDs já verificados no portal.
import { createSocket } from "node:dgram";
import { DatabaseSync } from "node:sqlite";
import { homedir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { local } from "./session.mjs";

const root = join(process.env.LOCALAPPDATA || homedir(),"CarcarasDoSertao70");
const save = process.env.CARCARA_PLAYERS_DB || join(root,"Dados-Principal","Saves","Multiplayer","Carcaras70","players.db");
const base = new URL(process.env.CARCARA_PUBLIC_ORIGIN || "");
if(base.protocol!=="https:"||base.origin!==process.env.CARCARA_PUBLIC_ORIGIN)throw Error("Configure CARCARA_PUBLIC_ORIGIN: HTTPS sem barra final.");
const auth=process.env.CARCARA_COLLECTOR_TOKEN;
if(!auth||!/^([a-f0-9]{64})$/i.test(auth))throw Error("Configure CARCARA_COLLECTOR_TOKEN (64 caracteres hexadecimais).");
let configured=process.env.CARCARA_QUERY_PORT;
if(!configured)try{configured=/^DefaultPort\s*=\s*(\d+)\s*$/im.exec(readFileSync(join(root,"Dados-Principal","Server","Carcaras70.ini"),"utf8"))?.[1];}catch{}
const port=Number(configured||52500);
if(!Number.isSafeInteger(port)||port<1||port>65535)throw Error("Porta UDP inválida.");
const headers={Authorization:"Bearer "+auth,"Content-Type":"application/json"};
function queryStatus(){
  return new Promise(resolve=>{
    const sock=createSocket("udp4");
    const req=Buffer.concat([Buffer.from([255,255,255,255,84]),Buffer.from("Source Engine Query\0")]);
    let closed=false,answered=false;
    const timer=setTimeout(()=>finish(null),2200);
    function finish(data){if(closed)return;closed=true;clearTimeout(timer);try{sock.close();}catch{}resolve(data);}
    sock.on("error",()=>finish(null));
    sock.on("message",b=>{
      if(closed||b.length<5||b.readInt32LE(0)!==-1)return;
      if(b[4]===65&&b.length===9&&!answered){answered=true;sock.send(Buffer.concat([req,b.subarray(5)]));return;}
      if(b[4]!==73)return;
      let offset=6;const fields=[];
      for(let i=0;i<4;i++){const end=b.indexOf(0,offset);if(end<0)return;fields.push(b.toString("utf8",offset,end));offset=end+1;}
      if(offset+9>b.length||(b.readUInt16LE(offset)!==108600%65536&&!/zomboid/i.test(fields.slice(2).join(" "))))return;
      const players=b[offset+2],max=b[offset+3];
      if(!max||players>max)return;
      finish({players,max,at:Date.now()});
    });
    sock.connect(port,"127.0.0.1",()=>{if(!closed)sock.send(req);});
  });
}
async function call(method,query="",payload){
  const r=await fetch(base.origin+"/api/coleta"+query,{method,headers,redirect:"error",signal:AbortSignal.timeout(12000),...(payload?{body:JSON.stringify(payload)}:{})});
  if(!r.ok){
    let detail="";
    try{const err=await r.json();if(typeof err.error==="string")detail=": "+err.error.slice(0,250);}catch{}
    throw Error("HTTP "+r.status+" "+method+" /api/coleta"+detail);
  }
  return r.json();
}
function getPlayers(ids) {
  let db;
  try{
    db=new DatabaseSync(save,{readOnly:true});
    db.exec("PRAGMA busy_timeout=1200");
    const cols=db.prepare("PRAGMA table_info(networkPlayers)").all().map(r=>r.name.toLowerCase());
    if(!["steamid","username","isdead"].every(k=>cols.includes(k)))throw Error("schema");
    const name=cols.includes("name")?"name":"NULL";
    const stmt=db.prepare("SELECT username,"+name+" AS character,isDead AS dead FROM networkPlayers WHERE CAST(steamid AS TEXT)=? ORDER BY username,character,dead LIMIT 100");
    return ids.map(sid=>({sid,players:stmt.all(sid).map(r=>({username:String(r.username||"").slice(0,120),character:r.character==null?null:String(r.character).slice(0,180),dead:r.dead===1?true:r.dead===0?false:null}))}));
  }catch{return ids.map(sid=>({sid,players:null}));}
  finally{db?.close();}
}
function envelope(reading,sheets){
  const delta=reading?Date.now()-reading.at:null;
  if(reading&&(!Number.isFinite(delta)||delta<-5000||delta>=45000))reading=null;
  if(reading){
    const max=Number(reading.max),players=Number(reading.players);
    if(!Number.isSafeInteger(max)||!Number.isSafeInteger(players)||max<1||max>500||players<0||players>max)reading=null;
    else reading={...reading,max,players};
  }
  return {reading,readingAgeMs:reading?Math.max(0,Math.floor(delta)):null,sheets};
}
async function tick(){
  let reading=local(port)||await queryStatus();
  if(reading&&(Date.now()-reading.at>=45000||reading.at>Date.now()+5000))reading=null;
  await call("POST","",envelope(reading,[]));
  let after="", count=0;
  do{
    const list=await call("GET",after?"?after="+encodeURIComponent(after):"");
    if(!Array.isArray(list.sids)||list.sids.length>50||list.sids.some(x=>typeof x!=="string"||!/^7656\d{13}$/.test(x)))throw Error("Lista Steam inválida.");
    const data=getPlayers(list.sids);
    for(let i=0;i<data.length;i+=10){
      const current=reading&&Date.now()-reading.at<45000?reading:local(port)||await queryStatus();
      await call("POST","",envelope(current,data.slice(i,i+10)));
    }
    count+=list.sids.length;
    if(list.next!==null&&(!/^7656\d{13}$/.test(list.next)||list.next<=after))throw Error("Paginação inválida.");
    after=list.next;
  }while(after);
  console.log(new Date().toLocaleTimeString(),"|",reading?"Servidor confirmado: "+reading.players+"/"+reading.max:"Sem leitura recente do servidor","| Fichas consultadas:",count);
}
console.log("Carcará: coletor HTTPS iniciado. UDP local:",port,"| Portal:",base.origin);
const once=process.argv.includes("--once");
do{
  try{await tick();}catch(e){console.error(new Date().toLocaleTimeString(),"|",e.message);if(once)process.exitCode=1;}
  if(!once)await new Promise(r=>setTimeout(r,15000));
}while(!once);
