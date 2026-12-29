import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { home } from "./accounts.mjs";
export const skills = Object.fromEntries(
  "Strength Fitness Sprinting Lightfoot Nimble Sneak Axe Blunt SmallBlunt LongBlade SmallBlade Spear Maintenance Aiming Reloading Woodwork Cooking Farming Doctor Electricity Mechanics Tailoring MetalWelding Blacksmith Melting Masonry Pottery Glassmaking Carving FlintKnapping Butchering Husbandry Fishing Trapping PlantScavenging Tracking"
    .split(" ")
    .map((k, i) => [
      k,
      "Força|Condicionamento|Corrida|Passos leves|Agilidade|Furtividade|Machado|Contundentes longas|Contundentes curtas|Lâminas longas|Lâminas curtas|Lanças|Manutenção|Pontaria|Recarga|Carpintaria|Culinária|Agricultura|Primeiros socorros|Eletricidade|Mecânica|Costura|Soldagem|Ferraria|Fundição|Alvenaria|Cerâmica|Vidro|Entalhe|Lascamento de pedras|Açougue|Criação de animais|Pesca|Armadilhas|Coleta|Rastreamento".split(
        "|",
      )[i],
    ]),
);
const nut = {
  Weight: "Peso (kg)",
  Calories: "Calorias",
  Proteins: "Proteínas (g)",
  Carbohydrates: "Carboidratos (g)",
  Lipids: "Gorduras (g)",
};
const stats = {
  Hunger: "Fome",
  Thirst: "Sede",
  Fatigue: "Cansaço",
  Stress: "Estresse",
  Panic: "Pânico",
  Pain: "Dor",
  Endurance: "Resistência",
  Boredom: "Tédio",
  Wetness: "Umidade",
  Unhappiness: "Infelicidade",
};
export function parse(raw) {
  const a = raw.trim().split(/\r?\n/);
  if (a.shift() !== "CARCARA1" || a.pop() !== "END") return [];
  const list = [];
  let p;
  for (const line of a) {
    const [k, v, name] = line.split("\t");
    if (k === "P") {
      p = { username: v, character: name };
      list.push(p);
      continue;
    }
    if (!p || !v) continue;
    if (["profession", "sex"].includes(k)) {
      p[k] = v.slice(0, 60);
      continue;
    }
    if (k === "wound") {
      (p.injuries ??= []).push(v.slice(0, 80));
      continue;
    }
    const n = Number(v);
    if (!Number.isFinite(n)) continue;
    if (k === "recipes" && Number.isSafeInteger(n) && n >= 0)
      (p.activities ??= {})["Receitas aprendidas"] = n;
    if (k === "health" && n > 100) continue;
    if (k === "woundsChecked" && n === 1) p.injuries ??= [];

    if (["hours", "kills", "survivors", "health"].includes(k) && n >= 0) p[k] = n;
    if (Object.hasOwn(nut, k)) (p.nutrition ??= {})[nut[k]] = n;
    if (Object.hasOwn(stats, k) && n >= 0) {
      const ratio = ["Hunger", "Thirst", "Fatigue", "Stress", "Endurance"].includes(k);
      if (n <= (ratio ? 1 : 100)) (p.status ??= {})[stats[k]] = ratio ? n * 100 : n;
    }
    if (k.startsWith("skill.") && Object.hasOwn(skills, k.slice(6)) && n >= 0 && n <= 10)
      (p.skills ??= {})[skills[k.slice(6)]] = n;
  }
  return list;
}
export function collect(db, game) {
  const file = join(home, "..", "Dados-Principal", "Lua", "carcara-observado.txt");
  const { mtimeMs: t, size } = statSync(file);
  if (size > 1500000 || Date.now() - t > 120000 || t > Date.now() + 5000) return;
  const users = new Map(
    db
      .prepare("select uid,sid from links")
      .all()
      .map((r) => [r.sid, r.uid]),
  );
  const lookup = game.prepare(
    "select cast(steamid as text) sid from networkPlayers where username=? and name=? and isdead=0 limit 2",
  );
  for (const p of parse(readFileSync(file, "utf8"))) {
    const rows = lookup.all(p.username, p.character);
    if (rows.length !== 1 || !users.has(rows[0].sid)) continue;
    const uid = users.get(rows[0].sid),
      key = JSON.stringify([p.username, p.character]);
    const old = db
      .prepare("select at,body from observations where uid=? and actor=?")
      .get(uid, key);
    if (old?.at >= t) continue;
    const prior = old && JSON.parse(old.body);
    const events = prior?.events || [];
    const label = new Date(t).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" });
    if (prior) {
      for (const [value, last, kind] of [
        [p.kills, prior.kills, "zumbi(s) eliminado(s)"],
        [
          p.activities?.["Receitas aprendidas"],
          prior.activities?.["Receitas aprendidas"],
          "nova(s) receita(s)",
        ],
      ]) {
        if (Number.isFinite(value) && Number.isFinite(last) && value > last)
          events.unshift(label + " · " + (value - last) + " " + kind);
      }
      if (
        Number.isFinite(p.health) &&
        Number.isFinite(prior.health) &&
        Math.abs(p.health - prior.health) >= 1
      )
        events.unshift(
          label + " · Saúde " + Math.round(prior.health) + "% → " + Math.round(p.health) + "%",
        );
    }
    if (events.length) p.events = events.slice(0, 30);
    const weights = prior?.weights || [],
      kg = p.nutrition?.["Peso (kg)"];
    if (Number.isFinite(kg) && kg !== weights.at(-1)) weights.push(kg);
    if (weights.length) p.weights = weights.slice(-30);
    p.sampled = new Date(t).toISOString();
    db.prepare("insert or replace into observations values(?,?,?,?)").run(
      uid,
      key,
      t,
      JSON.stringify(p),
    );
  }
}
export function sourceInfo(players, now = Date.now()) {
  if (!players?.length) return "Sem personagem vinculado para comparar com as amostras.";
  const file = join(home, "..", "Dados-Principal", "Lua", "carcara-observado.txt");
  try {
    const { mtimeMs, size } = statSync(file);
    if (size > 1500000) return "Arquivo avançado fora do limite de leitura.";
    if (now - mtimeMs > 120000 || mtimeMs > now + 5000)
      return "Coletor sem atualização recente. A ficha conserva a última amostra importada.";
    const list = parse(readFileSync(file, "utf8"));
    const matches = list.filter((a) =>
      players.some(
        (p) => p.dead === false && a.username === p.username && a.character === p.character,
      ),
    );
    if (!matches.length)
      return "Sem amostra atual para um personagem vivo desta conta. Confira se entrou no mundo principal.";
    return (
      "Amostra recebida para a conta. " +
      [
        ["Saúde", "health"],
        ["Nutrição", "nutrition"],
        ["Abates", "kills"],
        ["Sobrevivência", "hours"],
      ]
        .map(([key, k]) => key + (matches.some((p) => p[k] != null) ? " disponível" : " ausente"))
        .join(" · ")
    );
  } catch (e) {
    return e.code === "ENOENT"
      ? "Sem arquivo do coletor opcional. A ficha tenta ler o salvamento 253 diretamente."
      : "Falha ao abrir o arquivo do coletor. Verifique as permissões locais.";
  }
}
