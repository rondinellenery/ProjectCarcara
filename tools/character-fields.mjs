// Only recognized occupation IDs and numeric balances can leave the machine.
const jobs={
 unemployed:"Desempregado",fireofficer:"Bombeiro",policeofficer:"Policial",parkranger:"Guarda florestal",
 constructionworker:"Operário da construção",securityguard:"Segurança",carpenter:"Carpinteiro",burglar:"Ladrão",
 chef:"Chef de cozinha",repairman:"Reparador",farmer:"Agricultor",fisherman:"Pescador",doctor:"Médico",
 veteran:"Veterano",nurse:"Enfermeiro",lumberjack:"Lenhador",fitnessinstructor:"Instrutor de academia",
 burgerflipper:"Chapeiro",electrician:"Eletricista",engineer:"Engenheiro",metalworker:"Metalúrgico",
 mechanics:"Mecânico",mechanic:"Mecânico",blacksmith:"Ferreiro",rancher:"Pecuarista",tailor:"Alfaiate"
};
export const jobLabels=Object.values(jobs);
export function occupation(id){
 const k=String(id).toLowerCase().replace(/^base:/,"").replaceAll("_","");
 return Object.hasOwn(jobs,k)?jobs[k]:undefined;
}
export function savedJob(bytes){
 const found=new Set();
 for(let i=0;i+7<bytes.length;i++){
  if(bytes[i]!==0||bytes[i+1]<6||bytes[i+1]>48||bytes[i+2]!==98)continue;
  const end=i+2+bytes[i+1];if(end>bytes.length)continue;
  const id=bytes.toString("utf8",i+2,end);
  if(!/^base:[a-z_]+$/i.test(id))continue;
  const job=occupation(id);if(job)found.add(job);
 }
 return found.size===1?[...found][0]:undefined;
}
export const nutritionKeys={"Weight":"Peso (kg)","Calories":"Calorias","Proteins":"Proteínas (g)","Lipids":"Gorduras (g)","Carbohydrates":"Carboidratos (g)"};
export function extra(p){
 const out=recognizedTraits([...(Array.isArray(p?.positive)?p.positive:[]),...(Array.isArray(p?.negative)?p.negative:[])]);
 if(p?.sex==="Feminino"||p?.sex==="Masculino")out.sex=p.sex;
 if(Number.isSafeInteger(p?.survivors)&&p.survivors>=0&&p.survivors<=1e7)out.survivors=p.survivors;
 if(Number.isFinite(p?.health)&&p.health>=0&&p.health<=100)out.health=p.health;
 const learning=combineLearning(p?.learning);
 if(learning)out.learning=learning;
 if(jobLabels.includes(p?.profession))out.profession=p.profession;
 const nutrition={};
 for(const k of Object.values(nutritionKeys)){
  const v=p?.nutrition?.[k];
  if(Number.isFinite(v)&&Math.abs(v)<=20000&&(k!=="Peso (kg)"||v>=20&&v<=300))nutrition[k]=v;
 }
 if(Object.keys(nutrition).length)out.nutrition=nutrition;
 return out;
}
export const causeLabels=["Jogador","Ataque de zumbis","Infecção","Sangramento","Fome","Hipotermia","Envenenamento","Desidratação","Mordida","Queda","Fogo"];

// Only game-provided names, never raw chat, inventory or client commands.
export function combineLearning(...sources){
 const out={};
 for(const source of sources){
  if(!source||typeof source!=="object")continue;
  for(const k of ["reading","videos","recipes"]){
   if(!Array.isArray(source[k]))continue;
   const names=source[k].slice(0,256).filter(t=>typeof t==="string"&&t.trim()&&t.length<=120&&!/[\x00-\x1f\x7f]/.test(t));
   if(names.length)out[k]=Array.from(new Set([...(out[k]||[]),...names.map(t=>t.trim())])).slice(0,256);
  }
  if(Number.isSafeInteger(source.known)&&source.known>=0&&source.known<=50000)out.known=Math.max(out.known||0,source.known);
 }
 return Object.keys(out).length?out:undefined;
}

export const canonicalName=v=>typeof v==="string"?v.normalize("NFC").trim().replace(/\s+/gu," "):"";
const positiveIds={fit:"Em forma",stout:"Robusto",graceful:"Passos suaves",eagleeyed:"Visão de águia",strong:"Forte",athletic:"Atlético",brave:"Corajoso",fastlearner:"Aprendiz rápido",fastreader:"Leitor rápido",organized:"Organizado",keenhearing:"Audição aguçada",inconspicuous:"Discreto",lowthirst:"Pouca sede",wakeful:"Desperto",dextrous:"Dextro",dexterous:"Dextro",catseyes:"Olhos de gato",lighteater:"Come pouco",thickskinned:"Pele grossa",fasthealer:"Cicatrização rápida",outdoorsman:"Vida ao ar livre",irongut:"Estômago de ferro",resilient:"Resistente",handy:"Habilidoso",mechanics:"Mecânico",jogger:"Corredor",gymnast:"Ginasta",brawler:"Brigão",runner:"Corredor",burglar:"Ladrão",gardener:"Jardineiro",sewer:"Costureiro",angler:"Pescador",hunter:"Caçador"};
const negativeIds={disorganized:"Desorganizado",highthirst:"Sede elevada",weak:"Fraco",feeble:"Frágil",unfit:"Fora de forma",outofshape:"Sedentário",smoker:"Fumante",slowlearner:"Aprendiz lento",slowreader:"Leitor lento",illiterate:"Analfabeto",deaf:"Surdo",hardofhearing:"Audição ruim",thinskinned:"Pele fina",slowhealer:"Cicatrização lenta",weakstomach:"Estômago fraco",pronetoillness:"Propenso a doenças",clumsy:"Desajeitado",conspicuous:"Chamativo",allthumbs:"Mãos desajeitadas",cowardly:"Covarde",claustrophobic:"Claustrofóbico",agoraphobic:"Agorafóbico",hemophobic:"Medo de sangue",shortsighted:"Míope",sundaydriver:"Motorista de domingo",heartyappetite:"Apetite voraz",restlesssleeper:"Sono agitado",asthmatic:"Asmático",underweight:"Abaixo do peso",overweight:"Acima do peso",obese:"Obeso",veryunderweight:"Muito abaixo do peso"};
export function recognizedTraits(raw){
 const ids=new Set((Array.isArray(raw)?raw:[]).slice(0,64).filter(s=>typeof s==="string"&&s.length<=60).map(s=>s.toLowerCase().replace(/^base:/,"").replaceAll("_","")));
 const out={};
 for(const [k,dict] of [["positive",positiveIds],["negative",negativeIds]]){
  const labels=[...new Set(Object.entries(dict).filter(([id,label])=>ids.has(id)||Array.isArray(raw)&&raw.includes(label)).map(([,label])=>label))];
  if(labels.length)out[k]=labels;
 }
 return out;
}
