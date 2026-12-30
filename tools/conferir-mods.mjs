// Somente leitura. Não imprime caminhos, usuários, senhas ou conteúdo dos logs.
import fs from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=join(process.env.LOCALAPPDATA,'CarcarasDoSertao70');
const read=p=>{try{return fs.readFileSync(p,'utf8')}catch{return ''}};
const dirs=p=>{try{return fs.readdirSync(p,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name)}catch{return []}};
const games=['The Boss Zombie','RPG-7 Rocket Launcher','Horse Mod','Carry Visible Items In Hands','NeatUI Framework','NeatUI XP Drop','Trailers!','that DAMN Library','Show VHS skills in tooltip','Better Vehicle Dynamics','Clean HotBar','Companion Dogs Saddlebag Guard','Companion Dogs','Fitted Barricades','Rain Cleans Blood','RefugeZ Motorcycle Pack','Useful Barrels','Christmas Zombies','Horror Masks','Ghoulastic Halloween Costumes','Last Christmas'];
const known={'3661336777':'Horse Mod','3740052292':'Companion Dogs','3728775267':'Better Vehicle Dynamics'};
const clean=s=>s.toLowerCase().replace(/\[[^\]]*\]/g,'').replace(/[^a-z0-9]/g,'');
let steam=join(process.env['ProgramFiles(x86)']||'C:/Program Files (x86)','Steam');
if(process.platform==='win32')try{steam=execFileSync('reg.exe',['query','HKCU\\Software\\Valve\\Steam','/v','SteamPath'],{encoding:'utf8'}).match(/REG_SZ\s+(.+)/)[1].trim()}catch{}
const libs=new Set([steam,...process.argv.slice(2),...['Jogo-Principal','Jogo-Teste','SteamCMD'].map(x=>join(root,x))]);
for(const m of read(join(steam,'steamapps','libraryfolders.vdf')).matchAll(/"path"\s*"([^"]+)"/ig))libs.add(m[1].replaceAll('\\\\','\\'));
const mods=new Map();
for(const lib of libs){
 const base=join(lib,'steamapps','workshop','content','108600');
 for(const wid of dirs(base).filter(x=>/^\d+$/.test(x))){
 const folder=join(base,wid,'mods');
 for(const sub of dirs(folder)){
 const m=join(folder,sub);
 const versions=dirs(m).filter(x=>/^42(\.\d+)*$/.test(x));
 for(const ver of [...versions,'']){
 const info=read(join(m,ver,'mod.info'));
 const field=k=>info.match(new RegExp('^\\s*'+k+'\\s*=([^\\r\\n]*)','im'))?.[1].trim()||'';
 const id=field('id'),name=field('name');
 if(!id||!name)continue;
 const key=[wid,id,ver].join('|');
 mods.set(key,{wid,id,name,ver:ver||'raiz',req:field('require')});
 }
 }
 }
}
let state;
try{state=JSON.parse(read(join(root,'gerenciador.json')))}catch{}
const ini=read(join(root,'Dados-Principal','Server','Carcaras70.ini'));
console.log('Gerenciador:',Array.isArray(state?.catalog)?'detectado':'nao localizado','| Principal:',ini?'detectado':'nao localizado');
console.log('Ativos no catalogo:',state?.catalog?.filter(x=>x.active).map(x=>x.modId).join(';')||'nenhum detectado');
for(const k of ['Mods','WorkshopItems'])console.log(k,ini.split(/\r?\n/).find(x=>x.startsWith(k+'='))?.slice(k.length+1)||'-');
const log=read(join(root,'Dados-Principal','console.txt'));
console.log('Versao no log:',[...log.matchAll(/\bversion[ =:]+(42\.\d+(?:\.\d+)?)/ig)].at(-1)?.[1]||'nao identificada');
const found=[...mods.values()];
console.log('Modulos locais:',found.length);
for(const title of games){
 const rows=found.filter(x=>known[x.wid]===title||[x.name,x.id].some(n=>{
 const a=clean(n),b=clean(title);
 return a===b||(b!=='trailers'&&b!=='companiondogs'&&a.includes(b));
 }));
 console.log(title,rows.length?rows.map(x=>[x.wid,x.id,x.ver,'requer '+(x.req||'-')].join(' | ')).join(' / '):'sem correspondencia local');
}
