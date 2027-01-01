import {skills} from "./skill-labels.mjs";
import {db} from "./accounts.mjs";
import {buildCareer,parts} from "./cloud-career.mjs";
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
  "Registro inicial":p?.firstSeen,"Registro mais recente":p?.lastSeen,
  "Fonte nutricional":p?.nutritionStatus,"Estado do mapa":p?.area?(p.areaLog?"Registro de morte":"Região disponível"):undefined,
  "Morte detectada":p?.diedAt??p?.detected,"Entrada com zero horas":p?.zeroAt,
  "Sexo":p?.sex,"Saúde geral":p?.health,"Sobreviventes abatidos":p?.survivors,
  "Sessões":p?.segments,"Primeira conexão":p?.seenFirst,"Última conexão":p?.seenLast,
  "Arquivado":p?.archived,"Slot":p?.slot,"Leitura da região":p?.areaAt,
  "Histórico de peso":p?.weights,"Leitura nutricional":p?.nutritionAt,
  "Ganho de XP":p?.gains,"Revistas e livros":p?.learning?.reading,
  "Vídeos":p?.learning?.videos,"Receitas":p?.learning?.recipes,"Receitas conhecidas":p?.learning?.known,
  "Tempo conectado":p?.observed,"Aprendizado":p?.learning,...(p?.dead?{"Causa da morte":p?.causeEstimated&&p?.cause?p.cause+" (provável)":p?.cause}:{}),"Profissão":p?.profession??f?.profession,"Traços positivos":p?.positive??f?.positive,
  "Traços negativos":p?.negative??f?.negative,"XP":d?.xp,"Níveis":d?.levels,
  "Saúde":f?.regions,"Nutrição":p?.nutrition??f?.nutrition
 };
 for(const label of ["Peso (kg)","Calorias","Proteínas (g)","Gorduras (g)","Carboidratos (g)"])out["Nutrição · "+label]=out["Nutrição"]?.[label];
 for(const part of parts)out["Saúde · "+part]=d?.facts?.regions?.[part];
 for(const skill of Object.values(skills)){
  out["XP · "+skill]=d?.xp?.[skill];
  out["Níveis · "+skill]=d?.levels?.[skill];
 }
 for(const k of ["XP","Níveis","Saúde","Nutrição","Ganho de XP"])
  for(const [key,value] of Object.entries(out[k]||{}))out[k+" · "+key]=value;
 return out;
};
const present=v=>v!=null&&v!==""&&(!v||typeof v!=="object"||Object.keys(v).length>0);
function visible(life){
 const v=buildCareer([life]).lives[0];
 return fields({...v,gameHours:v.hours,gameKills:v.kills,detail:{...v.native253,facts:v}});
}
export function verifyView(life){
 const stored=fields(life),shown=visible(life);
 for(const [key,value] of Object.entries(stored)){
   if(value!=null&&!equal(value,shown[key]))throw Error("Divergência na projeção da ficha: "+key);
 }
}
const critical=["Saúde geral","Sobreviventes abatidos","Receitas conhecidas","Sexo","Profissão","Saúde","Região aproximada","Tempo conectado","Nutrição","Personagem","Usuário","Vivo ou morto","Tempo no jogo","Zumbis abatidos","XP","Níveis"];
// Each index comes from recordLives, never from a nickname lookup.
export function audit(before,after,inputs,ids,evidence,now){
 const previous=new Map(before.map(p=>[p.id,p]));
 const byId=new Map(ids.map((id,i)=>[id,inputs[i]]));
 for(const life of after){
  if(life.hidden)continue;
  const src=byId.get(life.id),log=evidence.get(life.id);
  if(!src&&!log)continue;
  const incoming=fields(src),stored=fields(life),old=fields(previous.get(life.id));
  const shown=visible(life);
  // Executado dentro de BEGIN IMMEDIATE. A rejeição desfaz a gravação
  // inteira se um contador válido de uma mesma vida sumir ou diminuir.
  for(const key of ["Tempo conectado","Tempo no jogo","Zumbis abatidos"]){
    const floor=Math.max(...[old[key],incoming[key],stored[key]].filter(Number.isFinite));
    if(floor>=0&&(!Number.isFinite(shown[key])||shown[key]<floor))
      throw Error("Regressão na ficha: "+key);
  }
  const prior=JSON.parse(read.get(life.id)?.fields||"{}"),results={};
  for(const key of new Set([...Object.keys(stored),...Object.keys(incoming)])){
   const v=stored[key],changed=!equal(v,old[key]);
   let expected=incoming[key],at=now;
   if(key==="Região aproximada"&&life.dead&&life.areaAt!==now)expected=undefined;
   if(key==="Região aproximada"&&log?.area){expected=log.area.value;at=log.area.at;}
   const item=key.startsWith("Nutrição · ")?key.slice("Nutrição · ".length):null;
   const learningKey=({"Revistas e livros":"reading","Vídeos":"videos","Receitas":"recipes","Receitas conhecidas":"known"})[key];
   const sourceKey=({"Sexo":"sex","Saúde geral":"health","Sobreviventes abatidos":"survivors","Traços positivos":"positive","Traços negativos":"negative"})[key];
   const point=sourceKey?log?.[sourceKey]:learningKey&&log?.learning?.value?.[learningKey]!=null?{at:log.learning.at,value:log.learning.value[learningKey]}:item&&log?.nutrition?.value?.[item]!=null?{at:log.nutrition.at,value:log.nutrition.value[item]}:log?.[key==="Aprendizado"?"learning":key==="Causa da morte"?"cause":key==="Profissão"?"profession":key==="Nutrição"?"nutrition":key==="Tempo no jogo"?"hours":key==="Zumbis abatidos"?"kills":key==="Data da morte no jogo"?"deathEvent":"_"];
   if(point&&(!present(expected)||typeof expected==="number"&&point.value>expected||equal(v,point.value))){expected=point.value;at=point.at;}
   if(["Registro inicial","Registro mais recente","Morte detectada","Entrada com zero horas","Estado do mapa","Arquivado","Histórico de peso","Leitura da região","Leitura nutricional","Ganho de XP","Sessões","Primeira conexão","Última conexão"].includes(key)||key.startsWith("Ganho de XP · "))expected=v;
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
   results[key]={state,received:present(expected),at:verified?Math.max(at,prior[key]?.at||0):prior[key]?.at,
    changed:changed&&present(v)?now:prior[key]?.changed};
  }
  save.run(life.id,now,JSON.stringify(results));
 }
}
export function auditReport(lives,received,available,online){
 const stale=!received||Date.now()-received>=120000;
 return {received,online,stale,available,rows:lives.map(p=>{
  const row=read.get(p.id),fields=JSON.parse(row?.fields||"{}");
  delete fields["Criação"];
  for(const k of ["Causa da morte","Data da morte no jogo","Morte detectada"]){
   if(!p.dead)fields[k]={state:"Não se aplica"};
  }
  if(p.area&&fields["Estado do mapa"]?.state==="Sem leitura")fields["Estado do mapa"]={...fields["Leitura da região"]};
  for(const k of ["Revistas e livros","Vídeos","Receitas"]){
   if(fields[k]?.state==="Sem leitura")fields[k].state=p.learning?"Sem registro confirmado":"Aguardando leitura do mod";
  }
  for(const k of ["Traços positivos","Traços negativos"]){
   if(fields[k]?.state==="Sem leitura")fields[k].state="Nenhum traço identificado";
  }
  const pending=Object.keys(fields).filter(k=>fields[k].state==="Divergência"||
    (critical.includes(k)&&(fields[k].state==="Sem leitura"||fields[k].state==="Parcial"||
    (k!=="Tempo conectado"&&!p.archived&&!p.dead&&(fields[k].state.includes("preservado")||fields[k].state==="Preservado"||
    (fields[k].state==="Registro do jogo"&&row.checked-fields[k].at>120000))))));
  for(const [k,v] of Object.entries(fields)){
   if(!p.archived&&!p.dead&&v.at&&v.state==="Preservado"&&
      !["Tempo conectado","Aprendizado","Vídeos","Revistas e livros","Receitas","Receitas conhecidas"].includes(k)&&!pending.includes(k))pending.push(k);
   if(v.state==="Parcial"&&!pending.includes(k))pending.push(k);
  }
  return {id:p.id,name:p.character||p.username,archived:p.archived,checked:row?.checked,fields,pending};
 })};
}
