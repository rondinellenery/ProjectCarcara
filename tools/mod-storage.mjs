import {statSync} from "node:fs";
import {join} from "node:path";

// Somente o perfil recebido. Em empate priorizar o armazenamento da Build 42.23.
export function modFile(root,name,now=Date.now()){
  const modern=join(root,"mod_storage","carcaraleitura",name);
  const legacy=join(root,"Lua",name);
  let best=modern,latest=-Infinity;
  for(const path of [modern,legacy]){
    const st=statSync(path,{throwIfNoEntry:false});
    if(st?.isFile() && st.mtimeMs<=now+5000 && st.mtimeMs>latest){
      best=path;
      latest=st.mtimeMs;
    }
  }
  return best;
}
