import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Socket} from 'node:dgram';

// Estes cenários usam apenas a sessão temporária ou o SQLite de teste.
// Intercepte antes de conectar, mesmo com o jogo real aberto no Windows.
function isolateUDP(t){
 let intercepted=false;
 t.mock.method(Socket.prototype,'connect',function(){
   intercepted=true;
   queueMicrotask(()=>this.emit('error',new Error('UDP indisponível no cenário de teste')));
   return this;
 });
 t.after(()=>assert.ok(intercepted,'A consulta UDP deveria passar pela simulação'));
}

test('coletor em espera, falha de rede, envio, parada e retorno do jogo',async t=>{
 isolateUDP(t);
 const dir=mkdtempSync(join(tmpdir(),'carcara-'));
 const session=join(dir,'CarcarasDoSertao70','portal-session.json');
 const state=join(dir,'Carcara-Coletor','estado.txt');
 mkdirSync(join(dir,'CarcarasDoSertao70'));mkdirSync(join(dir,'Carcara-Coletor'));
 const env={...process.env},args=process.argv;
 t.after(()=>{process.env=env;process.argv=args;rmSync(dir,{recursive:true,force:true});});
 process.env={...env,LOCALAPPDATA:dir,CARCARA_PLAYERS_DB:join(dir,'missing.db'),CARCARA_QUERY_PORT:'52500',CARCARA_PUBLIC_ORIGIN:'https://test.invalid',CARCARA_COLLECTOR_TOKEN:'a'.repeat(64)};
 process.argv=['node','collector','--automatico'];
 let cycle=0;const calls=[],states=[];
 t.mock.method(globalThis,'fetch',async (_,req)=>{
   calls.push([cycle,req.method]);
   if(cycle===1)throw Error('offline');
   return Response.json({sids:[],next:null});
 });
 const timer=globalThis.setTimeout;
 t.mock.method(globalThis,'setTimeout',(cb,ms,...rest)=>{
   if(ms!==15000)return timer(cb,ms,...rest);
   states.push(readFileSync(state,'utf8'));
   if(++cycle===5)throw Error('end-test');
   if(cycle===3)rmSync(session);
   else writeFileSync(session,JSON.stringify({port:52500,pid:process.pid,names:['test'],at:Date.now(),max:70}));
   return timer(cb,0);
 });
 await assert.rejects(import('./collector-cloud.mjs'),/end-test/);
 assert.match(states[0],/Aguardando/);assert.match(states[1],/Falha/);
 assert.match(states[2],/Envio confirmado/);assert.match(states[3],/Portal avisado/);assert.match(states[4],/Envio confirmado/);
 assert.deepEqual(calls,[[1,'POST'],[2,'POST'],[2,'GET'],[3,'POST'],[3,'GET'],[4,'POST'],[4,'GET']]);
});

test('sem UDP envia SQLite na partida, repete falha e detecta novo personagem no WAL',async t=>{
 isolateUDP(t);
 const {DatabaseSync}=await import('node:sqlite');
 const dir=mkdtempSync(join(tmpdir(),'carcara-db-')),save=join(dir,'players.db');
 const db=new DatabaseSync(save),sid="76561198000000001";
 const env=process.env,args=process.argv;
 t.after(()=>{db.close();process.env=env;process.argv=args;rmSync(dir,{recursive:true,force:true});});
 mkdirSync(join(dir,'Carcara-Coletor'));
 db.exec("PRAGMA journal_mode=WAL;CREATE TABLE networkPlayers(steamid TEXT,username TEXT,name TEXT,isDead INTEGER)");
 db.prepare("INSERT INTO networkPlayers VALUES(?,?,?,0)").run(sid,"slot","Anterior");
 process.env={...env,LOCALAPPDATA:dir,CARCARA_PLAYERS_DB:save,CARCARA_QUERY_PORT:"52500",CARCARA_PUBLIC_ORIGIN:"https://test.invalid",CARCARA_COLLECTOR_TOKEN:"a".repeat(64)};
 process.argv=["node","collector","--automatico"];
 let cycle=0;const calls=[];
 t.mock.method(globalThis,"fetch",async (_,req)=>{
   if(req.method==="GET")return Response.json({sids:[sid],next:null,retry:cycle===2?(_.includes("?monitor=1")?true:[sid]):false});
   const b=JSON.parse(req.body);
   assert.equal(b.reading,null);
   if(b.sheets.length){
     calls.push([cycle,b.sheets[0].players[0].character,b.retry]);
     if(!cycle)throw Error("offline");
   }
   return Response.json({ok:true});
 });
 const timer=globalThis.setTimeout;
 t.mock.method(globalThis,"setTimeout",(cb,ms,...rest)=>{
   if(ms!==15000)return timer(cb,ms,...rest);
   if(++cycle===5)throw Error("end-test");
   if(cycle===3)db.exec("UPDATE networkPlayers SET name='Nova vida'");
   return timer(cb,0);
 });
 await assert.rejects(import("./collector-cloud.mjs?offline"),/end-test/);
 assert.deepEqual(calls,[[0,"Anterior",false],[1,"Anterior",false],[2,"Anterior",true],[3,"Nova vida",false]]);
});
