import {db} from "./accounts.mjs";
import {buildCareer} from "./cloud-career.mjs";
import {isDeepStrictEqual as equal} from "node:util";

db.exec("CREATE TABLE IF NOT EXISTS bridge_audit(id TEXT PRIMARY KEY, checked INTEGER NOT NULL, fields TEXT NOT NULL)");
const read=db.prepare("SELECT checked,fields FROM bridge_audit WHERE id=?");
const save=db.prepare("INSERT OR REPLACE INTO bridge_audit VALUES(?,?,?)");
const fields=p=>{
 const d=p?.detail,f=d?.facts;
 const out={
  ...(p?.dead?{"Data da morte no jogo":p.deathEvent??(p.died?Date.parse(p.died):undefined)}:{}),
  "Região aproximada":p?.area,"Personagem":p?.character,"Usuário":p?.username,"Vivo ou morto":p?.dead,
  "Tempo no jogo":p?.gameHours??f?.hours,"Zumbis abatidos":p?.gameKills??f?.kills,
  "Tempo conectado":p?.observed,"Criação":p?.birth??(p?.created?Date.parse(p.created):undefined),...(p?.dead?{"Causa da morte":p?.causeEstimated&&p?.cause?p.cause+" (provável)":p?.cause}:{}),"Profissão":p?.profession??f?.profession,"Traços positivos":f?.positive,
  "Traços negativos":f?.negative,"XP":d?.xp,"Níveis":d?.levels,
  "Saúde":f?.regions,"Nutrição":p?.nutrition??f?.nutrition
 };
 for(const label of ["Peso (kg)","Calorias","Proteínas (g)","Gorduras (g)","Carboidratos (g)"])out["Nutrição · "+label]=out["Nutrição"]?.[label];
 for(const k of ["XP","Níveis","Saúde","Nutrição"])
  for(const [key,value] of Object.entries(out[k]||{}))out[k+" · "+key]=value;
 return out;
};
const present=v=>v!=null&&v!==""&&(!v||typeof v!=="object"||Object.keys(v).length>0);
const critical=["Nutrição","Personagem","Usuário","Vivo ou morto","Tempo no jogo","Zumbis abatidos","XP","Níveis"];
// Each index comes from recordLives, never from a nickname lookup.
export function audit(before,after,inputs,ids,evidence,now){
 const previous=new Map(before.map(p=>[p.id,p]));
 const byId=new Map(ids.map((id,i)=>[id,inputs[i]]));
 for(const life of after){
  if(life.hidden)continue;
  const src=byId.get(life.id),log=evidence.get(life.id);
  if(!src&&!log)continue;
  const incoming=fields(src),stored=fields(life),old=fields(previous.get(life.id));
  const view=buildCareer([life]).lives[0];
  const shown=fields({...view,gameHours:view.hours,gameKills:view.kills,detail:{...view.native253,facts:view}});
  const prior=JSON.parse(read.get(life.id)?.fields||"{}"),results={};
  for(const key of new Set([...Object.keys(stored),...Object.keys(incoming)])){
   const v=stored[key],changed=!equal(v,old[key]);
   let expected=incoming[key],at=now;
   if(key==="Região aproximada"&&life.dead&&life.areaAt!==now)expected=undefined;
   if(key==="Região aproximada"&&log?.area){expected=log.area.value;at=log.area.at;}
   const item=key.startsWith("Nutrição · ")?key.slice("Nutrição · ".length):null;
   const point=item&&log?.nutrition?.value?.[item]!=null?{at:log.nutrition.at,value:log.nutrition.value[item]}:log?.[key==="Criação"?"birth":key==="Causa da morte"?"cause":key==="Profissão"?"profession":key==="Nutrição"?"nutrition":key==="Tempo no jogo"?"hours":key==="Zumbis abatidos"?"kills":key==="Data da morte no jogo"?"deathEvent":"_"];
   if(point&&(!present(expected)||typeof expected==="number"&&point.value>expected||equal(v,point.value))){expected=point.value;at=point.at;}
   if(key==="Tempo conectado"&&life.seenLast!=null&&life.seenLast!==previous.get(life.id)?.seenLast)expected=life.observed;
   const partial=(key==="Nutrição"&&present(expected)&&Object.keys(expected).length<5)||present(expected)&&typeof expected==="object"&&!Array.isArray(expected)&&
     !equal(v,expected)&&Object.entries(expected).every(([k,n])=>equal(v?.[k],n));
   const verified=present(v)&&equal(v,expected)&&equal(v,shown[key]);
   const counter=["Tempo no jogo","Zumbis abatidos"].includes(key);
   const state=!present(v)&&!present(expected)?"Sem leitura":
    !equal(v,shown[key])?"Divergência":
    !present(expected)?"Preservado":partial?"Parcial":
    verified?(point&&at===point.at?"Registro do jogo":changed?"Atualizado":"Conferido"):
    counter&&v>expected?"Maior valor preservado":"Divergência";
   results[key]={state,at:verified?Math.max(at,prior[key]?.at||0):prior[key]?.at,
    changed:changed&&present(v)?now:prior[key]?.changed};
  }
  save.run(life.id,now,JSON.stringify(results));
 }
}
export function auditReport(lives,received,available,online){
 const stale=!received||Date.now()-received>=120000;
 return {received,online,stale,available,rows:lives.map(p=>{
  const row=read.get(p.id),fields=JSON.parse(row?.fields||"{}");
  const pending=Object.keys(fields).filter(k=>fields[k].state==="Divergência"||
    (critical.includes(k)&&(fields[k].state==="Sem leitura"||fields[k].state==="Parcial"||
    (!p.archived&&!p.dead&&(fields[k].state.includes("preservado")||fields[k].state==="Preservado"||
    (fields[k].state==="Registro do jogo"&&row.checked-fields[k].at>120000))))));
  return {id:p.id,name:p.character||p.username,archived:p.archived,checked:row?.checked,fields,pending};
 })};
}
