import fs from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {createSocket} from "node:dgram";
const root=join(process.env.LOCALAPPDATA,"CarcarasDoSertao70","Dados-Principal");
const ini=join(root,"Server","Carcaras70.ini");
const original=fs.readFileSync(ini,"utf8");
if(original.includes("\uFFFD")||original.includes("\0")||original.match(/^Mods=/gm)?.length!==1)throw Error("Confira o formato do perfil Carcaras70.");
const port=Number(/^DefaultPort=(\d+)/m.exec(original)?.[1]||52500);
await new Promise((ok,fail)=>{
 const s=createSocket("udp4");
 s.on("error",()=>fail(Error("Porta ocupada. Feche o servidor e o gerenciador antes de instalar.")));
 s.bind(port,()=>s.close(ok));
});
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
