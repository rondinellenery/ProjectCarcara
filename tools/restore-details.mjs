import {canonicalName,combineLearning,extra,causeLabels} from "./character-fields.mjs";
import {db} from "./accounts.mjs";
export function restoreDetails(sid,events,now,evidence){
 if(!Array.isArray(events)||events.length>150)return;
 const rows=db.prepare("SELECT id,firstSeen,lastSeen,body FROM bridge_lives WHERE sid=?").all(sid).map(r=>({...r,p:JSON.parse(r.body)}));
 const changed=new Set();
 for(const e of events){
  if(!e||!Number.isSafeInteger(e.at)||e.at<1||e.at>now+5000)continue;
  const group=rows.filter(r=>r.p.username===e.username);
  const matches=group.filter(r=>{
   const p=r.p;
   if(e.character&&canonicalName(p.character)!==canonicalName(e.character))return false;
   if(e.type==="profile")return !!canonicalName(e.character)&&e.at>=r.firstSeen&&e.at<=(p.deathEvent??p.diedAt??r.lastSeen)+1000;
   if(e.type==="cause")return p.dead&&!p.deathConflict&&Math.abs((p.deathEvent??p.diedAt)-e.at)<=(p.deathEvent?5000:60000)&&e.at>=r.firstSeen-1000;
   if(e.type==="learning"&&!e.character)return false;
   if(e.type==="sample"||e.type==="learning")return e.at>=r.firstSeen-30000&&e.at<=(p.deathEvent??p.diedAt??r.lastSeen)+1000;
   if(e.type==="zero"||e.type==="birth")return (e.type==="zero"||!!e.character)&&e.at>=r.firstSeen-120000&&e.at<=r.firstSeen+15000;
   return false;
  });
  if(matches.length!==1)continue;
  const r=matches[0],p=r.p;
  if(group.some(q=>q!==r&&e.at>=q.firstSeen-1000&&e.at<=(q.p.deathEvent??q.p.diedAt??q.lastSeen)+1000))continue;
  const proof=evidence.get(r.id)||{};
  if(e.type==="profile"){
   if(e.at<=(p.profileAt||0))continue;
   const data=extra(e);
   for(const k of ["health","survivors","sex","positive","negative"]){
    if(data[k]==null||p[k]!=null)continue;
    p[k]=data[k];proof[k]={value:data[k],at:e.at};
   }
   if(data.learning?.known!=null){
    p.learning=combineLearning(p.learning,data.learning);
    proof.learning={value:data.learning,at:e.at};
   }
   p.profileAt=e.at;
  }else if(e.type==="learning"){
   const data=combineLearning(e.learning);
   if(!data||e.at<=(p.learningAt||0))continue;
   p.learning=combineLearning(p.learning,data);
   p.learningAt=e.at;
   proof.learning={value:data,at:e.at};
  }else if(e.type==="sample"){
   if(e.at<(p.sampleTime||0))continue;
   const fields=extra(e);if(!Object.keys(fields).length)continue;
   if(fields.profession){p.profession=fields.profession;proof.profession={value:p.profession,at:e.at};}
   if(fields.nutrition&&e.at>=(p.nutritionAt||0)){
    p.nutritionAt=e.at;p.nutritionStatus="log";
    const kg=fields.nutrition["Peso (kg)"];
    if(Number.isFinite(kg)&&p.weights?.at(-1)!==kg)p.weights=[...(p.weights||[]),kg].slice(-30);
    p.nutrition={...p.nutrition,...fields.nutrition};
    proof.nutrition={value:fields.nutrition,at:e.at};
   }
   p.sampleTime=e.at;
  }else{
   const k=e.type==="cause"?"cause":e.type==="birth"?"birth":"zeroAt";
   const v=k==="cause"?e.cause:e.at;
   if(k==="cause"&&!causeLabels.includes(v))continue;
   if(p[k+"Conflict"])continue;
   if(p[k]&&p[k]!==v){
    if(k==="zeroAt"){if(p[k]<v)continue;}
    else{p[k+"Conflict"]=true;delete p[k];delete proof[k];changed.add(r);continue;}
   }
   if(k==="cause"&&e.estimated===true)p.causeEstimated=true;
   p[k]=v;proof[k]={at:e.at,value:k==="cause"&&p.causeEstimated?v+" (provável)":v};
  }
  evidence.set(r.id,proof);changed.add(r);
 }
 for(const r of changed)db.prepare("UPDATE bridge_lives SET body=? WHERE sid=? AND id=?").run(JSON.stringify(r.p),sid,r.id);
}
