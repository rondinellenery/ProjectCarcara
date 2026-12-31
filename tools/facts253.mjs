import {savedJob} from "./character-fields.mjs";
// Leitura experimental, somente para o layout observado em worldversion 253.
// Âncoras relativas aos blocos de XP. Cada seção falha de modo independente.
const marker = Buffer.from("0100000000000101", "hex");
const parts = [
  "Mão esquerda",
  "Mão direita",
  "Antebraço esquerdo",
  "Antebraço direito",
  "Braço esquerdo",
  "Braço direito",
  "Tronco superior",
  "Tronco inferior",
  "Cabeça",
  "Pescoço",
  "Virilha",
  "Coxa esquerda",
  "Coxa direita",
  "Perna esquerda",
  "Perna direita",
  "Pé esquerdo",
  "Pé direito",
];
function body(b) {
  const hits = [];
  for (let i = b.indexOf(marker); i >= 0; i = b.indexOf(marker, i + 1)) hits.push(i);
  if (hits.length !== 17) return;
  const out = {};
  for (const [j, m] of hits.entries()) {
    const h = j ? hits[j - 1] + 59 : m - 34;
    if (
      h < 8 ||
      b[h + 4] > 1 ||
      h + 34 + b[h + 4] * 4 !== m ||
      b.subarray(h - 8, h).some((v) => v > 1)
    )
      return;
    const v = b.readFloatBE(h);
    if (!(v >= 0 && v <= 100) || (v > 0 && v < 1e-8)) return;
    out[parts[j]] = Math.round(v * 100) / 100;
  }
  return out;
}
const labels = {
  fit: "Em forma",
  stout: "Robusto",
  graceful: "Passos suaves",
  eagleeyed: "Visão de águia",
  disorganized: "Desorganizado",
  highthirst: "Sede elevada",
};
function traits(b, end) {
  for (let i = Math.max(0, end - 4096); i + 4 < end; i++) {
    let n = b.readInt32BE(i),
      j = i + 4;
    if (n < 1 || n > 60) continue;
    const positive = [],
      negative = [],
      otherTraits = [];
    for (let k = 0; k < n && j + 2 <= end; k++) {
      const len = b.readUInt16BE(j);
      j += 2;
      if (len < 6 || len > 80 || j + len > end) break;
      const s = b.toString("utf8", j, j + len);
      j += len;
      if (!/^base:[a-z0-9_]+$/.test(s)) break;
      const key = s.slice(5);
      if (!Object.hasOwn(labels, key)) otherTraits.push(key);
      else (["disorganized", "highthirst"].includes(key) ? negative : positive).push(labels[key]);
      if (j === end && k + 1 === n) return { positive, negative, otherTraits };
    }
  }
}
function counters(b, end) {
  if (end + 121 > b.length || b.toString("hex", end, end + 12) !== "00000000ffffffffffffffff")
    return;
  let pos = end + 108;
  const hours = b.readDoubleBE(pos),
    kills = b.readInt32BE(pos + 8),
    count = b[pos + 12];
  if (
    !(hours >= 0 && hours <= 1e6) ||
    (hours > 0 && hours < 1e-9) ||
    kills < 0 ||
    kills > 1e7 ||
    count > 100
  )
    return;
  pos += 13;
  for (let k = 0; k < count; k++) {
    if (pos + 2 > b.length) return;
    const n = b.readUInt16BE(pos);
    pos += 2;
    if (
      n > 100 ||
      pos + n + 2 > b.length ||
      !/^[a-z0-9_.-]+:[a-z0-9_.-]+$/i.test(b.toString("utf8", pos, pos + n))
    )
      return;
    pos += n + 2;
  }
  if (pos + 45 > b.length) return;
  pos += 8;
  const len = b.readUInt16BE(pos + 35);
  if (
    !len ||
    len > 128 ||
    pos + 37 + len > b.length ||
    b[pos + 20] > 1 ||
    b[pos + 21] > 1 ||
    b[pos + 22] > 1
  )
    return;
  const result = { hours, kills };
  if (
    ![23, 27, 31].every((i) => {
      const v = b.readFloatBE(pos + i);
      return v > 0.01 && v <= 10;
    })
  )
    return result;
  const values = [0, 4, 8, 12, 16].map((i) => b.readFloatBE(pos + i));
  if (
    !values.every((v) => Number.isFinite(v) && Math.abs(v) <= 20000) ||
    values[4] < 20 ||
    values[4] > 300
  )
    return result;
  const [cal, protein, fat, carbs, kg] = values.map((v) => Math.round(v * 100) / 100);
  return {
    ...result,
    nutrition: {
      "Peso (kg)": kg,
      Calorias: cal,
      "Proteínas (g)": protein,
      "Gorduras (g)": fat,
      "Carboidratos (g)": carbs,
    },
  };
}
export function facts253(b, start, end) {
  const pre = b.subarray(0, start);
  const facts = { ...traits(b, start - 12), ...counters(b, end) };
  const job=savedJob(pre);if(job)facts.profession=job;
  const regions = body(pre);
  if (regions) facts.regions = regions;
  return Object.keys(facts).length ? facts : undefined;
}

// Blocos opcionais entre os níveis e os contadores deslocam o marcador.
// O fim da lista de equipamentos precisa bater exatamente com a nutrição
// já validada pelo usuário nesta mesma linha SQLite.
export function anchoredCounters(b,levelEnd,nutritionStart){
 if(!Number.isSafeInteger(nutritionStart)||nutritionStart<levelEnd+129)return;
 const marker=Buffer.from("ffffffffffffffff","hex");
 let match;
 for(let i=b.indexOf(marker,levelEnd+4);i>=0&&i<=nutritionStart-125;i=b.indexOf(marker,i+1)){
  const pos=i+104;
  if(pos>levelEnd+16384)break;
  if(b.readUInt32BE(i-4)!==0&&i!==levelEnd+4)continue;
  const hours=b.readDoubleBE(pos),kills=b.readInt32BE(pos+8),count=b[pos+12];
  if(!Number.isFinite(hours)||hours<0||hours>1e6||(hours>0&&hours<1e-9)||kills<0||kills>1e7||count>100)continue;
  let j=pos+13;
  let valid=true;
  for(let k=0;k<count;k++){
    if(j+4>nutritionStart-8){valid=false;break;}
    const len=b.readUInt16BE(j);j+=2;
    if(!len||len>180||j+len+2>nutritionStart-8||!/^[a-z0-9_. -]+:[a-z0-9_. -]+$/i.test(b.toString("utf8",j,j+len))){valid=false;break;}
    j+=len+2;
  }
  if(!valid||j+8!==nutritionStart)continue;
  if(match)return;
  match={hours,kills};
 }
 return match;
}
