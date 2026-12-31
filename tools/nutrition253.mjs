// Layout 253 observado nas amostras do servidor. O nome é validado localmente
// no mesmo registro do jogador e não é incluído no resultado.
export function readNutrition(bytes,version,user){
 if(version!==253)return {status:"version"};
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>524288)return {status:"empty"};
 if(typeof user!=="string"||!user.trim()||Buffer.byteLength(user)>128)return {status:"user"};
 const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const key=Buffer.from("\0\0"+user);key.writeUInt16BE(key.length-2);
 let offset,result,status="user";
 for(let i=b.indexOf(key,35);i>=0;i=b.indexOf(key,i+1)){
   const pos=i-35;
   if(i+key.length+3>b.length)continue;
   status="layout";
   if(![20,21,22].every(n=>b[pos+n]<=1))continue;
   if(![23,27,31].every(n=>{const v=b.readFloatBE(pos+n);return v>0.01&&v<=10}))continue;
   if(![0,1,2].every(n=>b[i+key.length+n]<=1))continue;
   status="range";
   const values=[0,4,8,12,16].map(n=>b.readFloatBE(pos+n));
   if(!values.every(v=>Number.isFinite(v)&&Math.abs(v)<=20000&&(v===0||Math.abs(v)>1e-20))||values[4]<20||values[4]>300)continue;
   if(result)return {status:"ambiguous"};
   const [cal,protein,fat,carbs,weight]=values.map(v=>Math.round(v*100)/100);
   offset=pos;
   result={"Peso (kg)":weight,Calorias:cal,"Proteínas (g)":protein,"Gorduras (g)":fat,"Carboidratos (g)":carbs};
 }
 return result?{status:"saved",nutrition:result,offset}:{status};
}
