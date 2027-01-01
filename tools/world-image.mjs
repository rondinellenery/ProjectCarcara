import {crc32,deflateSync,inflateSync} from "node:zlib";
function chunk(type,data){
 const body=Buffer.concat([Buffer.from(type),data]);
 const size=Buffer.alloc(4),check=Buffer.alloc(4);
 size.writeUInt32BE(data.length);check.writeUInt32BE(crc32(body));
 return Buffer.concat([size,body,check]);
}
// Aceita somente a grade de índices de paleta. Nunca hospeda imagens arbitrárias.
export function worldImage({bounds,side,pixels}){
 if(![768,1024,1536,2048,3072,4096].includes(side)||typeof pixels!=="string"||pixels.length>4000000||
 !Array.isArray(bounds)||bounds.length!==4||!bounds.every((n,i)=>Number.isSafeInteger(n)&&n>=(i<2?-300:1)&&n<=152000))throw Error("Mapa inválido");
 const data=inflateSync(Buffer.from(pixels,"base64"),{maxOutputLength:side*side});
 if(data.length!==side*side||data.some(x=>x>4)||!data.some(x=>x))throw Error("Grade inválida");
 const rows=Buffer.alloc((side+1)*side);
 for(let y=0;y<side;y++)data.copy(rows,1+y*(side+1),y*side,(y+1)*side);
 const h=Buffer.alloc(13);h.writeUInt32BE(side);h.writeUInt32BE(side,4);h[8]=8;h[9]=3;
 return Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",h),
 chunk("PLTE",Buffer.from("242f223f594137627ab7aa86d5b983","hex")),chunk("IDAT",deflateSync(rows)),chunk("IEND",Buffer.alloc(0))]);
}
