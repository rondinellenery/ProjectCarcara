import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
test('coletor em espera, falha de rede, envio, parada e retorno do jogo',async t=>{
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
   if(ms!==15000)return timer(cb,ms===2200?30:ms,...rest);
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
