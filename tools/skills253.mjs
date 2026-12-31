import { facts253,anchoredCounters } from "./facts253.mjs";
import { skills } from "./skill-labels.mjs";
// Hipótese restrita a dois blocos contíguos da versão 253. Recusa variações ambíguas.
export function decode253(bytes, version, nutritionStart) {
  if (
    version !== 253 ||
    !(bytes instanceof Uint8Array) ||
    bytes.length < 32 ||
    bytes.length > 524288
  )
    return null;
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function block(i, levels = false) {
    if (i + 4 > b.length) return;
    const count = b.readInt32BE(i);
    i += 4;
    if (count < (levels ? 1 : 2) || count > Object.keys(skills).length) return;
    const out = {};
    for (let j = 0; j < count; j++) {
      if (i + 2 > b.length) return;
      const n = b.readUInt16BE(i);
      i += 2;
      if (n < 2 || n > 40 || i + n + 4 > b.length) return;
      const id = b.toString("latin1", i, i + n);
      i += n;
      if (!Object.hasOwn(skills, id) || Object.hasOwn(out, skills[id])) return;
      const value = levels ? b.readInt32BE(i) : b.readFloatBE(i);
      i += 4;
      if (
        !Number.isFinite(value) ||
        value < 0 ||
        (levels ? value > 10 : value > 1e7 || (value > 0 && value < 1e-8))
      )
        return;
      out[skills[id]] = value;
    }
    return { out, i };
  }
  let result = null;
  for (let i = 0; i + 24 < b.length; i++) {
    if (b[i] || b[i + 1] || b[i + 2] || b[i + 3] < 2 || b[i + 3] > 64) continue;
    const xp = block(i);
    if (!xp || !("Força" in xp.out) || !("Condicionamento" in xp.out)) continue;
    const level = block(xp.i, true);
    if (!level || !Object.keys(level.out).every((k) => Object.hasOwn(xp.out, k))) continue;
    if (result) return null;
    result = { xp: xp.out, levels: level.out };
    const facts = facts253(b, i, level.i);
    const recovered=facts?.hours==null?anchoredCounters(b,level.i,nutritionStart):undefined;
    if (facts||recovered) result.facts = {...facts,...recovered};
  }
  return result;
}
