// Executar no Windows com Node 24+ e o Gerenciador Carcara fechado.
import fs from 'node:fs';
import {join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
const items=`3751720411 B42LogExtender
3171167894 damnlib
3508537032 NeatUI_Framework
3740052292 CompanionDogs
3852767637 CompanionDogsBagGuard
3330403100 KI5trailers
3760545452 NeatUI_XPDrop
3802964456 bossZombie
3850371529 RPG7Launcher
3661336777 Horse
3749026793 CVI
3716522633 VHSSkillNameInTooltip
3728775267 BetterVehicleDynamics
3461263912 CleanHotBar
3795414660 FittedBarricades
2956146279 RainCleansBlood
3825586608 RZMotos
3436537035 UsefulBarrelsMP
3851124568 SantaHatZombies
3820970780 SallyFaceMaskB42
3789726960 EricTheStrangeCosplayPackV1
3859716267 LastChristmas`.split('\n').map(x=>x.split(' '));
function assert(ok,msg){if(!ok)throw Error(msg)}
const read=f=>fs.readFileSync(f,'utf8');
function write(f,s){fs.mkdirSync(dirname(f),{recursive:true});const tmp=f+'.'+randomUUID();fs.writeFileSync(tmp,s,{flag:'wx'});fs.renameSync(tmp,f)}
function plan(state){
 assert(state.version===1&&Array.isArray(state.catalog)&&!state.stage,'Catalogo diferente ou teste em andamento. Confira o gerenciador.');
 const other=state.catalog.filter(m=>!items.some(([,id])=>m.modId.toLowerCase()===id.toLowerCase()));
 assert(!other.some(m=>m.active),'Ha outros mods ativos. Refaca o diagnostico.');
 const catalog=items.map(([workshop,modId])=>{
 const found=state.catalog.filter(m=>m.modId.toLowerCase()===modId.toLowerCase());
 assert(found.length<=1&&(!found.length||String(found[0].workshop)===workshop),'Conflito no catalogo: '+modId);
 return {...(found[0]||{key:randomUUID(),label:modId}),workshop,modId,active:true};
 });
 return {...state,catalog:[...catalog,...other]};
}
const mods=items.map(([,id])=>'\\'+id).join(';'),ids=items.map(([wid])=>wid).join(';');
function setting(s,key){return s.split(/\r?\n/).find(l=>l.startsWith(key+'='))?.slice(key.length+1)}
function replace(s,k,v){const re=new RegExp('^'+k+'=[^\\r\\n]*','gm');assert((s.match(re)||[]).length===1,'Confira a chave '+k);return s.replace(re,()=>k+'='+v)}
export function makeLauncher(stock, profile, cachedir, ram) {
  if (!/^[A-Za-z0-9_-]+$/.test(profile) || /[%!"\r\n]/.test(cachedir) || !Number.isInteger(ram) || ram<4 || ram>24)
    throw new Error("Caminho, perfil ou memória inválidos.");
  const lines = stock.replace(/\r/g,"").split("\n");
  const matches = lines.map((line,i) => ({line,i})).filter(({line}) =>
    /(?:java\.exe|javaw\.exe)["\s]/i.test(line) && /\bzombie\.network\.GameServer\b/.test(line) && !/^\s*(?:rem\b|::)/i.test(line));
  if (matches.length !== 1) throw new Error("O launcher oficial mudou; não vou improvisar o comando do Java. Confira StartServer64.bat.");
  const {line,i} = matches[0];
  if (/-servername\b|-cachedir\b/i.test(line)) throw new Error("O launcher oficial já tem perfil/cachedir personalizado.");
  const clean = line.replace(/-Xms\d+[kmg]/gi,"-Xms4g").replace(/-Xmx\d+[kmg]/gi,`-Xmx${ram}g`).replace(/%\*|%[1-9]/g,"").trimEnd();
  if (!/-Xmx\d+g/i.test(clean)) throw new Error("Não encontrei o limite de RAM no launcher oficial.");
  lines[i] = clean + ` -servername ${profile} -cachedir="${cachedir}"`;
  // No PAUSE: the manager must receive the actual Java exit code.
  const prefix = lines.slice(0,i+1).filter(l=>!/^\s*pause\s*$/i.test(l));
  return prefix.join("\r\n") + "\r\nexit /b %errorlevel%\r\n";
}
async function run(){
 const root=join(process.env.LOCALAPPDATA,'CarcarasDoSertao70');
 const statePath=join(root,'gerenciador.json'),primary=join(root,'Dados-Principal'),ini=join(primary,'Server','Carcaras70.ini');
 const dir=join(root,'Dados-LoteB42'),game=join(root,'Jogo-Teste'),receipt=join(dir,'resultado.json');
 const mode=process.argv[2]||'teste';
 assert(['teste','publicar','conferir'].includes(mode),'Use teste, conferir ou publicar.');
 const raw=read(statePath),old=read(ini),state=JSON.parse(raw),next=plan(state);
 const active=state.catalog.filter(m=>m.active);
 assert(active.length===1&&active[0].modId==='B42LogExtender'&&setting(old,'Mods')==='\\B42LogExtender'&&setting(old,'WorkshopItems')==='3751720411','A lista ativa mudou. Nao vou substituir os mods.');
 const updated=replace(replace(old,'Mods',mods),'WorkshopItems',ids);
 console.log('Plano: '+items.length+' modulos (21 novos + B42LogExtender).');
 if(mode==='conferir')return;
 assert(process.platform==='win32','Execute no Windows.');
 function idle(){
 const cmd="$ErrorActionPreference='Stop';if((Get-NetUDPEndpoint | Where-Object {$_.LocalPort -in 52500,52501,52510,52511}) -or (Get-NetTCPConnection -State Listen | Where-Object {$_.LocalPort -eq 8780}) -or (Get-CimInstance Win32_Process | Where-Object {($_.Name -match '^javaw?[.]exe$' -and $_.CommandLine -match 'zombie.network.GameServer') -or ($_.Name -eq 'node.exe' -and $_.CommandLine -match 'manager[.]mjs')})){'BUSY'}else{'OK'}";
 assert(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd],{encoding:'utf8'}).trim()==='OK','Salve e encerre o jogo e o Gerenciador antes de continuar.');
 }
 idle();
 if(mode==='publicar'){
 assert(process.argv[3]==='TESTEI'&&fs.existsSync(receipt),'Teste o lote com um jogador e encerre com quit antes de publicar.');
 const ok=JSON.parse(read(receipt));
 assert(ok.ready&&ok.mods===mods&&ok.ids===ids,'Teste do lote nao confirmado.');
 const backup=join(root,'Backups','antes-lote-'+Date.now());
 fs.mkdirSync(backup,{recursive:true});
 fs.cpSync(primary,join(backup,'Dados-Principal'),{recursive:true,errorOnExist:true,force:false});
 fs.copyFileSync(statePath,join(backup,'gerenciador.json'));
 idle();
 assert(read(statePath)===raw&&read(ini)===old,'Alteracao durante o backup. Nada publicado.');
 write(join(backup,'OK.txt'),'Backup anterior ao lote B42');
 console.log('Backup privado:',backup);
 write(ini,updated);
 try{write(statePath,JSON.stringify(next,null,2))}catch(e){write(ini,old);throw e}
 console.log('Catalogo e INI atualizados. Abra o Gerenciador e inicie o Principal.');return;
 }
 const stock=join(game,'StartServer64.bat');
 assert(fs.existsSync(stock)&&fs.existsSync(join(game,'jre64','bin','java.exe')),'No Gerenciador, instale/atualize o perfil TESTE e depois feche o Gerenciador.');
 const test=join(root,'Dados-Teste','Server','CarcarasTeste.ini');
 const pw=fs.existsSync(test)&&setting(read(test),'Password');
 assert(pw&&/^[!-~]{8,64}$/.test(pw)&&!/[=;#\\]/.test(pw),'Defina a senha do perfil TESTE no Gerenciador e feche-o.');
 const launch=makeLauncher(read(stock),'CarcaraLote',dir,Math.min(8,state.ram));
 if(fs.existsSync(dir))fs.renameSync(dir,dir+'-anterior-'+Date.now());
 const config={Public:'false',Open:'true',Password:pw,MaxPlayers:4,DefaultPort:52510,UDPPort:52511,PVP:'false',PauseEmpty:'true',Map:'Muldraugh, KY',Mods:mods,WorkshopItems:ids};
 write(join(dir,'Server','CarcaraLote.ini'),Object.entries(config).map(([k,v])=>k+'='+v).join('\r\n')+'\r\n');
 write(join(game,'Carcara-Lote.cmd'),launch);
 console.log('Mundo separado. Entre em 127.0.0.1:52510 com a senha de TESTE. Ao terminar, digite quit no console. Nao compartilhe senhas.');
 const child=spawn(process.env.ComSpec||'cmd.exe',['/d','/s','/c','Carcara-Lote.cmd'],{cwd:game,stdio:['inherit','pipe','pipe']});
 let ready=false,fail=false;
 for(const stream of [child.stdout,child.stderr])createInterface({input:stream}).on('line',line=>{
 if(/\bSERVER STARTED\b/i.test(line))ready=true;
 if(/required mod .*not found|failed to install workshop|workshop item .* failed|missing required mod/i.test(line))fail=true;
 console.log(line.replaceAll(pw,'********'));
 });
 const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',resolve)});
 assert(ready&&code===0&&!fail,'Teste nao confirmado. Catalogo principal intacto.');
 write(receipt,JSON.stringify({ready,mods,ids}));
 console.log('Servidor teste iniciou e encerrou. Verifique os mods dentro do jogo antes de publicar.');
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
