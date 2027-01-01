import {modFile} from "./mod-storage.mjs";
import {renderWorld} from "./world-grid.mjs";
import {statSync} from "node:fs";
import {details} from "./character-events.mjs";
import {counters,recoverLogs,logStamp} from "./life-counters.mjs";
// Envia telemetria e fichas privadas de SteamIDs já verificados no portal.
import { createSocket } from "node:dgram";
import { readPlayers, readRoster } from "./cloud-career.mjs";
import { homedir } from "node:os";
import { join } from "node:path";
import { writeFileSync, readFileSync } from "node:fs";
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
function envelope(reading,sheets){
  const delta=reading?Date.now()-reading.at:null;
  if(reading&&(!Number.isFinite(delta)||delta<-5000||delta>=45000))reading=null;
  if(reading){
    const max=Number(reading.max),players=Number(reading.players);
    if(!Number.isSafeInteger(max)||!Number.isSafeInteger(players)||max<1||max>500||players<0||players>max)reading=null;
    else reading={...reading,max,players};
  }
  return {sentAt:Date.now(),reading,readingAgeMs:reading?Math.max(0,Math.floor(delta)):null,sheets};
}
const automatic=process.argv.includes("--automatico");
let lastDeep=0,lastSource="";
let hadReading=false,lastSentSave="",nextPoll=0;
function saveStamp(){
  const main=statSync(save,{throwIfNoEntry:false});
  if(!main?.isFile())return "";
  const wal=statSync(save+"-wal",{throwIfNoEntry:false});
  return [main.size,main.mtimeMs,wal?.size,wal?.mtimeMs].join("/");
}
function status(message){
  if(!automatic)return;
  try{writeFileSync(join(process.env.LOCALAPPDATA,"Carcara-Coletor","estado.txt"),new Date().toLocaleString("pt-BR")+" | "+message+"\n");}catch{}
}
let lastRoster=0,nextMap=0,mapStamp="";
async function sendMap(){
 if(Date.now()<nextMap)return;
 nextMap=Date.now()+300000;
 try{
  const file=process.env.CARCARA_WORLD_XML||join(root,"Jogo-Principal","media","maps","Muldraugh, KY","worldmap.xml");
  const stat=statSync(file),stamp=stat.size+"-"+stat.mtimeMs;
  if(stamp===mapStamp)return;
  const grid=await renderWorld(file);
  const reply=await call("POST","?map=1",grid);
  if(!reply.map)throw Error("portal");
  mapStamp=stamp;
  console.log("Mapa | base confirmada pelo portal.");
 }catch(e){console.warn("Mapa |",e.code==="ENOENT"?"worldmap.xml ausente em Jogo-Principal.":e.message,"| Regioes continuam independentes.");}
}
async function tick(){
  let reading=local(port)||await queryStatus();
  if(reading&&(Date.now()-reading.at>=45000||reading.at>Date.now()+5000))reading=null;
  // A ficha vem do SQLite. O sinal UDP serve apenas para confirmar presença.
  const stamp=automatic?saveStamp():"";
  const profile=join(root,"Dados-Principal");
  const liveFile=modFile(profile,"carcara-observado.txt");
  const luaAt=statSync(liveFile,{throwIfNoEntry:false})?.mtimeMs;
  const hasSample=luaAt&&Date.now()-luaAt<45000&&luaAt<=Date.now()+5000;
  if(once)console.log("CarcaraLeitura |",liveFile,"|",hasSample?"amostra recente":luaAt?"amostra antiga":"sem amostra");
  const inspect=stamp&&(!lastDeep||Date.now()-lastDeep>=60000);
  const source=inspect?[stamp,logStamp(join(root,"Dados-Principal","Logs")),...["carcara-vidas.tsv","carcara-obitos.tsv","carcara-observado.txt"].map(name=>statSync(modFile(profile,name),{throwIfNoEntry:false})?.mtimeMs)].join(":"):lastSource;
  const rescan=inspect&&source!==lastSource;
  if(!hasSample&&!rescan&&automatic&&!reading&&!hadReading&&(!stamp||stamp===lastSentSave)){
    let requested=false;
    if(stamp&&Date.now()>=nextPoll){
      nextPoll=Date.now()+60000;
      requested=(await call("GET","?monitor=1")).retry===true;
    }
    if(!requested){
    status(!stamp?"Aguardando servidor local. players.db ausente no perfil principal.":"Fichas enviadas. Sem sinal ao vivo ou novas alteracoes no salvamento.");
    return;
    }
  }
  await call("POST","",envelope(reading,[]));
  if(reading)hadReading=true;
  const logs=counters(join(root,"Dados-Principal","Logs"));
  const sources=details(join(root,"Dados-Principal"));
  if(once)console.log("Fontes locais | CarcaraLeitura:",sources.moduleState,"| arquivo Lua:",sources.live?"encontrado":"nao encontrado","| perfis v3:",sources.counts.profile,"| aprendizado:",sources.counts.learning,"| amostras:",sources.counts.sample,"| causas:",sources.counts.cause,"| criacoes:",sources.counts.birth,"| entradas com 0 h:",sources.counts.zero);
  const nutritionStats={};
  let after="", count=0, detailed=0,areas=0;
  const summary={lives:0,hours:0,kills:0,deaths:0};let received=0,missing=0,partial=0;
  do{
    const list=await call("GET",after?"?after="+encodeURIComponent(after):"");
    if(!Array.isArray(list.sids)||list.sids.length>50||list.sids.some(x=>typeof x!=="string"||!/^7656\d{13}$/.test(x)))throw Error("Lista Steam inválida.");
    const requested=new Set(Array.isArray(list.retry)?list.retry:[]);
    const ordered=[...list.sids].sort((a,b)=>Number(requested.has(b))-Number(requested.has(a)));
    const data=readPlayers(save,ordered,liveFile,new Set(list.tracking||[]));
    const retries=ordered.filter(id=>requested.has(id)||once||rescan);
    const recovered=retries.length?recoverLogs(join(root,"Dados-Principal","Logs"),retries):new Map();
    for(const sheet of data){
      if(recovered.has(sheet.sid))sheet.recovery=recovered.get(sheet.sid);
      for(const p of sheet.players||[])nutritionStats[p.nutritionStatus]=(nutritionStats[p.nutritionStatus]||0)+1;
      areas+=sheet.players?.filter(p=>p.area).length||0;
      sheet.counters=logs.bySteam.get(sheet.sid)||[];
      sheet.events=sources.bySteam.get(sheet.sid)||[];
    }
    detailed+=data.reduce((n,s)=>n+(s.players||[]).filter(p=>p.detail).length,0);
    for(let i=0;i<data.length;i+=1){
      const current=reading&&Date.now()-reading.at<45000?reading:local(port)||await queryStatus();
      if(data[i].players===null)missing++;
      const reply=await call("POST","",{...envelope(current,data.slice(i,i+1)),report:once,retry:requested.has(data[i].sid)});
      if(reply.ok!==true)throw Error("Resposta da coleta sem confirmacao");
      if(reply.partial)partial++;
      if(once&&reply.receipt?.details)console.log("Portal | dados por conta",reply.receipt.details);
      if(once&&reply.receipt){received++;for(const k of Object.keys(summary))summary[k]+=reply.receipt[k];}
    }
    count+=list.sids.length;
    if(list.next!==null&&(!/^7656\d{13}$/.test(list.next)||list.next<=after))throw Error("Paginação inválida.");
    after=list.next;
  }while(after);
  if(Date.now()-lastRoster>=60000){
    const roster=readRoster(save);
    if(roster!==null){
      for(let i=0;i<roster.length;i+=500){
        const current=reading&&Date.now()-reading.at<45000?reading:local(port)||await queryStatus();
        await call("POST","",{...envelope(current,[]),roster:roster.slice(i,i+500)});
      }
      lastRoster=Date.now();
      console.log("Diretório histórico:",roster.length,"nome(s) do jogo.");
    }
  }
  if(once)console.log("Nutricao | leitura local",JSON.stringify(nutritionStats));
  if(once)console.log("Mapa | personagens com regiao no salvamento:",areas);
  if(once||reading&&count>0)await sendMap();
  if(automatic&&missing)throw Error("Banco indisponivel. Nova tentativa automatica.");
  hadReading=!!reading;
  if(rescan&&count){lastDeep=Date.now();lastSource=source;}
  if(automatic&&count)lastSentSave=stamp;
  if(partial)status("Envio parcial em "+partial+" conta(s). Revisao automatica pendente.");
  else if(!reading)status("Servidor sem leitura. Portal avisado. "+(count?"Fichas enviadas sem sinal ao vivo.":"Nenhuma Steam vinculada."));
  else if(reading)status("Envio confirmado | Jogadores: "+reading.players+"/"+reading.max+" | Personagens detalhados: "+detailed+" | Eventos com contadores: "+logs.events);
  if(once){
    console.log("Leituras indisponíveis do banco:",missing);
    console.log(received?"Portal | fichas: "+summary.lives+" | com horas: "+summary.hours+" | com abates: "+summary.kills+" | recuperadas do registro de morte: "+summary.deaths:count?"Portal ainda sem confirmação dos contadores. Confira a implantação.":"Nenhuma Steam vinculada.");
  }
  console.log("Logs de jogador:",logs.files,"| Eventos com contadores:",logs.events,"| Mortes com contadores:",logs.deaths);
  console.log(new Date().toLocaleTimeString(),"|",reading?"Servidor confirmado: "+reading.players+"/"+reading.max:"Sem leitura recente do servidor","| SteamIDs consultados:",count,"| Personagens com dados detalhados:",detailed);
}
console.log("Carcará: coletor HTTPS iniciado. UDP local:",port,"| Portal:",base.origin);
const once=process.argv.includes("--once");
do{
  try{await tick();}catch(e){status("Falha no envio ("+(e.message.startsWith("Banco indisponivel")?"players.db indisponivel":/^HTTP \d{3}/.exec(e.message)?.[0]||"rede ou leitura local")+"). Nova tentativa automatica.");console.error(new Date().toLocaleTimeString(),"|",e.message);if(once)process.exitCode=1;}
  if(!once)await new Promise(r=>setTimeout(r,15000));
}while(!once);
