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
 const out={};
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
