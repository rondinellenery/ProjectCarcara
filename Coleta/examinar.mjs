import { DatabaseSync } from "node:sqlite";
import { join, relative, basename, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createReadStream,
  existsSync,
  readdirSync,
  statSync,
  writeFileSync,
  lstatSync,
} from "node:fs";
import { createInterface } from "node:readline";
import { homedir } from "node:os";

const dir = dirname(fileURLToPath(import.meta.url));
const root = join(process.env.LOCALAPPDATA || homedir(), "CarcarasDoSertao70");
const main = join(root, "Dados-Principal");
const loc = join(main, "Saves", "Multiplayer", "Carcaras70", "players.db");
const wanted = ["Chase Jacobs", "Lucius Casey"];
const report = {
  versao: 1,
  gerado: new Date().toISOString(),
  bancos: [],
  personagens: [],
  logs: {},
  mapas: [],
  erros: [],
  backups: 0,
  arquivosLua: 0,
};
const files = [];
function scan(d, depth) {
  if (!existsSync(d) || depth < 0) return;
  try {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = join(d, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        if (
          !/^map_\d+|^chunkdata$|^map$|^zpop$|^isoregiondata$|^vehicles$|^steamapps$/i.test(e.name)
        )
          scan(f, depth - 1);
      } else if (e.isFile() && /\.(?:sqlite3?|db|log|txt|zip|xml|bin|png|jar)$/i.test(e.name))
        files.push(f);
    }
  } catch {
    report.erros.push("Pasta sem acesso");
  }
}
scan(main, 5);
scan(join(root, "Jogo-Principal", "media", "maps"), 3);
scan(join(root, "Backups"), 6);
scan(join(root, "PortalGoogle"), 0);
scan(join(homedir(), "Zomboid", "Logs"), 2);
scan(join(homedir(), "Zomboid", "db"), 0);
scan(join(homedir(), "Zomboid", "Saves", "Multiplayer"), 2);
const alias = (f) =>
  f.startsWith(main)
    ? "principal"
    : f.includes("PortalGoogle")
      ? "portal"
      : f.startsWith(join(root, "Backups"))
        ? "backup"
        : "alternativo";
const safe = (n) =>
  String(n)
    .replace(/\d{6,}/g, "#")
    .slice(0, 80);
function schema(f) {
  const type = alias(f);
  const rec = { origem: type, arquivo: safe(basename(f)), tabelas: [] };
  report.bancos.push(rec);
  let db;
  try {
    db = new DatabaseSync(f, { readOnly: true });
    db.exec("PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=1500");
    for (const { name } of db
      .prepare(
        "select name from sqlite_master where type='table' and name not like 'sqlite_%' limit 120",
      )
      .all()) {
      const cols = db.prepare("select name,type from pragma_table_info(?)").all(name);
      rec.tabelas.push({
        nome: safe(name),
        campos: cols
          .filter((c) => !/(password|token|secret|salt|hash|email)/i.test(c.name))
          .map((c) => safe(c.name) + ":" + safe(c.type)),
      });
    }
    if (f !== loc) return;
    const sql =
      "select id,name,worldversion,isdead as morto,length(data) as tamanho,case when length(data)<=524288 then data end as bytes from networkPlayers where name in (?,?) order by id limit 8";
    for (const p of db.prepare(sql).all(...wanted)) {
      const b = Buffer.from(p.bytes || []);
      const item = {
        id: p.id,
        nome: p.name,
        versao: p.worldversion,
        morto: p.morto,
        bytes: p.tamanho,
      };
      // Somente indicadores e números. Nenhum BLOB, nome de usuário, SteamID ou posição é copiado para o relatório.
      item.marcadores = {};
      for (const word of [
        "Fitness",
        "Strength",
        "ZombieKills",
        "HoursSurvived",
        "Calories",
        "Nutrition",
        "Weight",
        "BodyDamage",
        "Carbohydrates",
        "Proteins",
        "Lipids",
        "Thirst",
        "Hunger",
        "Stomp",
        "Death",
        "FireOfficer",
      ]) {
        const indices = [];
        for (
          let i = b.indexOf(word);
          i >= 0 && indices.length < 20;
          i = b.indexOf(word, i + word.length)
        )
          indices.push(i);
        if (indices.length) item.marcadores[word] = indices;
      }
      report.personagens.push(item);
    }
  } catch (e) {
    rec.erro = e.code || "Banco indisponível";
  } finally {
    db?.close();
  }
}
if (!existsSync(loc)) report.erros.push("Carcaras70/players.db ausente");
console.log("Verificando estruturas de dados em modo somente leitura...");
for (const f of new Set([...(existsSync(loc) ? [loc] : []), ...files])) {
  if (!existsSync(f) || lstatSync(f).isSymbolicLink()) continue;
  const base = basename(f);
  if (alias(f) === "backup" || /\.zip$/i.test(base)) {
    if (/^players\.db$|\.zip$/i.test(base)) report.backups++;
    continue;
  }
  if (/\.(db|sqlite3?)$/i.test(base)) schema(f);
  if (/^worldmap.*\.(xml|bin)$|^map.*\.png$/i.test(base) && f.includes("Jogo-Principal"))
    report.mapas.push({ arquivo: safe(base), bytes: statSync(f).size });
  if (/^carcara-.*\.txt$/i.test(base)) report.arquivosLua++;
}
const classes = [
  "user",
  "death",
  "pvp",
  "perklog",
  "connection",
  "admin",
  "damage",
  "vehicle",
  "server",
  "item",
  "action",
  "debuglog",
  "combat",
  "kill",
  "map",
  "zombie",
];
const keys = {
  conexoes: /fully.connected|connected player|disconnected/i,
  obitos: /\bdeath\b|\bdied\b|was killed/i,
  saude: /bodydamage|bleeding|infection/i,
  abates: /zombiekills|killed.*zombie/i,
  tempo: /hourssurvived|survived.*hours/i,
  comida: /calories|carbohydrates|proteins|nutrition/i,
  distancia: /kilometers|distancetravell?ed/i,
};
let budget = 128 * 1024 * 1024;
for (const f of files
  .filter(
    (f) =>
      alias(f) === "principal" &&
      /\.(txt|log)$/i.test(f) &&
      /[/\\]Logs[/\\]/i.test(f) &&
      !/(chat|whisper|password|rcon)/i.test(basename(f)),
  )
  .sort()
  .reverse()) {
  const group = classes.find((k) => basename(f).toLowerCase().includes(k));
  if (!group) continue;
  const stats = (report.logs[group] ??= { arquivos: 0, lidos: 0 });
  stats.arquivos++;
  if (budget <= 0) {
    report.limiteLogs = true;
    continue;
  }
  try {
    const size = statSync(f).size,
      n = Math.min(size, budget);
    if (!n) continue;
    budget -= n;
    stats.lidos++;
    for await (const line of createInterface({
      input: createReadStream(f, { start: size - n }),
      crlfDelay: Infinity,
    })) {
      for (const [key, re] of Object.entries(keys))
        if (re.test(line)) stats[key] = (stats[key] || 0) + 1;
    }
  } catch {
    report.erros.push("Falha ao contar marcadores de log");
  }
}
const out = join(dir, "Carcara-Diagnostico.json");
writeFileSync(out, JSON.stringify(report, null, 2));
console.log("Relatorio pronto:", out);
console.log("Personagens encontrados:", report.personagens.length);
console.log("Este arquivo nao inclui os blocos binarios. A amostra opcional e separada.");
