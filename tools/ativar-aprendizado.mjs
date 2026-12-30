import fs from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {createSocket} from "node:dgram";
const root=join(process.env.LOCALAPPDATA,"CarcarasDoSertao70","Dados-Principal");
const ini=join(root,"Server","Carcaras70.ini");
const original=fs.readFileSync(ini,"utf8");
if(original.includes("\uFFFD")||original.includes("\0")||original.match(/^Mods=/gm)?.length!==1)throw Error("Confira o formato do perfil Carcaras70.");
const port=Number(/^DefaultPort=(\d+)/m.exec(original)?.[1]||52500);
import {execFileSync} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
if(!Number.isInteger(port)||port<1||port>65535)throw Error("DefaultPort inválida no Carcaras70.ini.");
function owner(){
 if(process.platform!=="win32")return "";
 try{
  return execFileSync("powershell.exe",["-NoProfile","-NonInteractive","-Command",
   `Get-NetUDPEndpoint -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { $proc = Get-Process -Id $_ -ErrorAction SilentlyContinue; Write-Output ("PID {0} - {1}" -f $_, $proc.ProcessName) }`],
   {encoding:"utf8",timeout:10000,windowsHide:true,stdio:["ignore","pipe","ignore"]}).trim();
 }catch{return "";}
}
function check(){
 return new Promise(resolve=>{
  const s=createSocket("udp4");
  s.once("error",err=>resolve(err.code||"UNKNOWN"));
  s.bind(port,()=>s.close(()=>resolve(null)));
 });
}
const wait=process.argv.includes("--aguardar");
const deadline=Date.now()+300000;
let announced=false;
for(;;){
 const code=await check();
 if(!code)break;
 if(!announced){
  const who=owner();
  console.error("UDP "+port+" ("+code+"). "+(who||"Processo não identificado."));
  if(code==="EACCES")console.error("O sistema negou acesso à porta. Verifique permissões ou reservas de portas UDP.");
  if(code==="EADDRINUSE")console.error("Porta em uso. Salve o mundo e encerre o servidor normalmente pelo gerenciador. Depois feche o gerenciador.");
 }
 if(code!=="EADDRINUSE"||!wait||Date.now()>=deadline){
  console.error("Instalação interrompida sem alterar arquivos.");
  process.exit(1);
 }
 if(!announced)console.log("Aguardando até 5 minutos. Nenhum processo será encerrado.");
 announced=true;
 await sleep(3000);
}
if(announced){
 await sleep(5000);
 if(await check()){console.error("A porta voltou a ficar indisponível. Nenhum arquivo alterado.");process.exit(1);}
 if(fs.readFileSync(ini,"utf8")!==original){console.error("O perfil mudou ao fechar. Execute novamente com o servidor fechado.");process.exit(1);}
}
const source=fileURLToPath(new URL("../opcional/CarcaraLeitura/",import.meta.url));
const dest=join(root,"mods","CarcaraLeitura");
const key="\\CarcaraLeitura";
const remove=process.argv.includes("--desativar");
const updated=original.replace(/^Mods=([^\r\n]*)/m,(_,raw)=>{
 const mods=raw.split(";").filter(x=>x.trim()&&x.trim().replace(/^\\/,"").toLowerCase()!=="carcaraleitura");
 if(!remove)mods.push(key);
 return "Mods="+mods.join(";");
});
const backup=join(root,"Backup-Carcara",String(Date.now()));
fs.mkdirSync(backup,{recursive:true});
fs.copyFileSync(ini,join(backup,"Carcaras70.ini"));
if(!remove){
 const files=["42/mod.info","42/media/lua/server/CarcaraLeitura.lua"];
 for(const f of files)fs.accessSync(join(source,f));
 if(fs.existsSync(dest))fs.cpSync(dest,join(backup,"CarcaraLeitura"),{recursive:true});
 fs.mkdirSync(join(dest,"common"),{recursive:true});
 fs.mkdirSync(join(dest,"42/media/lua/server"),{recursive:true});
 for(const f of files)fs.copyFileSync(join(source,f),join(dest,f));
}
if(fs.readFileSync(ini,"utf8")!==original)throw Error("Perfil alterado durante a instalação. Confira o gerenciador.");
if(updated!==original){
 const tmp=ini+"."+Date.now()+".tmp";
 fs.writeFileSync(tmp,updated,{flag:"wx"});
 fs.renameSync(tmp,ini);
}
console.log("Backup local:",backup);
console.log(remove?"CarcaraLeitura removido do perfil.":"CarcaraLeitura instalado no perfil Carcaras70. Confira se o gerenciador mantém o mod ao iniciar.");
