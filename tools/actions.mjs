import { logTree } from "./log-tree.mjs";
import fs from "node:fs";
import path from "node:path";
// Only fixed, non-sensitive labels leave the reader. Never retain arguments, coordinates or chat.
export const catalog = {
  ISEnterVehicle: "Entrar em veículo",
  ISExitVehicle: "Sair de veículo",
  ISTakeEngineParts: "Retirar peças do motor",
  ISInstallVehiclePart: "Instalar peça",
  ISUninstallVehiclePart: "Remover peça",
  ISRepairEngine: "Reparar motor",
  ISFixVehiclePart: "Reparar peça",
  ISHotwireVehicle: "Fazer ligação direta",
  ISSmashVehicleWindow: "Quebrar vidro",
  ISBuildAction: "Construir",
  ISBuildIsoEntity: "Construir estrutura",
  ISBarricadeAction: "Barricada",
  ISUnbarricadeAction: "Remover barricada",
  ISDestroyStuffAction: "Demolir",
  ISDismantleAction: "Desmontar",
  ISChopTreeAction: "Cortar árvore",
  ISRepairAction: "Reparar",
  ISFixAction: "Consertar",
  ISMoveablesAction: "Mover objeto",
  ISCraftAction: "Fabricar",
  ISHandcraftAction: "Fabricar à mão",
  ISAddItemInRecipe: "Adicionar ingrediente",
  ISReadABook: "Ler livro",
  ISEatFoodAction: "Comer",
  ISDrinkFromBottle: "Beber de recipiente",
  ISDrinkFromObject: "Beber de fonte",
  ISDrinkFluidAction: "Beber líquido",
  ISFishingAction: "Pescar",
  ISPlantSeedAction: "Semear",
  ISSeedAction: "Semear",
  ISWaterPlantAction: "Regar",
  ISHarvestPlantAction: "Colher",
  ISHarvestAction: "Colher",
  ISCheckTrapAction: "Conferir armadilha",
  ISApplyBandage: "Aplicar bandagem",
  ISDisinfect: "Desinfetar",
  ISStitch: "Suturar",
  ISTakePillAction: "Tomar remédio",
  ISRemoveBullet: "Retirar projétil",
  ISSplint: "Imobilizar",
  ISActivateGenerator: "Acionar gerador",
  ISConnectGenerator: "Conectar gerador",
  ISFixGenerator: "Reparar gerador",
  ISAddFuel: "Adicionar combustível",
  ISLightFromLiterature: "Acender fogo",
  ISLightFromPetrol: "Acender fogo com combustível",
  ISLightFromKindle: "Acender fogo por fricção",
  ISExtinguishFire: "Apagar fogo",
};
export function discover(install) {
  const found = new Set();
  function walk(dir, depth) {
    if (depth > 10 || !fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, f.name);
      if (f.isDirectory()) walk(full, depth + 1);
      else if (
        f.isFile() &&
        /\.lua$/i.test(f.name) &&
        fs.statSync(full).size < 1000000
      ) {
        const data = fs.readFileSync(full, "utf8").replace(/--[^\n]*/g, "");
        for (const match of data.matchAll(/:derive\s*\(\s*["'](IS\w+)["']/g))
          if (Object.hasOwn(catalog, match[1])) found.add(match[1]);
      }
    }
  }
  walk(path.join(install, "media", "lua"), 0);
  return [...found].sort();
}
export function parseAction(line) {
  if (line.length > 2048 || /chat|whisper|say:|message:/i.test(line)) return;
  const m = line.match(
    /^\[?(\d\d)[\/-](\d\d)[\/-](\d{4}|\d\d) (\d\d):(\d\d):(\d\d)(?:[.,]\d+)?\]?\s*:?\s*(.*)$/,
  );
  if (!m) return;
  const [d, mo, y, h, min, s] = m.slice(1, 7).map(Number),
    t = new Date(y < 100 ? 2000 + y : y, mo - 1, d, h, min, s);
  if (
    t.getDate() !== d ||
    t.getMonth() !== mo - 1 ||
    h > 23 ||
    min > 59 ||
    s > 59
  )
    return;
  const quoted = m[7].match(/^(\d{17})\s+"[^"]{1,64}"\s+(IS\w+)(?=[\s,:.(]|$)/);
  if (quoted && Object.hasOwn(catalog, quoted[2]))
    return { sid: quoted[1], id: quoted[2], at: t.getTime() };
  // B42 native ClientActionLog: [SteamID][Action][username][x,y,z][details].
  // Identify only the account and known action; ignore names, positions and details.
  const direct = m[7].match(
    /^\[(\d{17})\]\[(IS\w+)\]\[[^\[\]\r\n]{1,128}\]\[\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\]/,
  );
  if (direct)
    return Object.hasOwn(catalog, direct[2])
      ? { sid: direct[1], id: direct[2], at: t.getTime() }
      : undefined;
  const hit = m[7].match(
    /^\[?(\d{17})\]?[\s,:-]*\[([^\[\]]{1,64})\][\s,:-]*(?:\[[\d., ()-]+\]\s*)?\[?(IS\w+)(?=\]|[\s,:.(]|$)/,
  );
  if (hit && Object.hasOwn(catalog, hit[3]))
    return { sid: hit[1], id: hit[3], at: t.getTime() };
}
export function inspect(dir) {
  const report = {
    files: 0,
    bytes: 0,
    lines: 0,
    matched: 0,
    partial: false,
    shapes: [],
    events: [],
    logs: {},
  };
  const { files: all, folders, skipped, archives, other } = logTree(dir);
  Object.assign(report, {
    folders,
    skipped,
    archives,
    other,
    nested: all.filter((f) => f.depth > 0).length,
    partial: skipped > 0,
  });
  for (const f of all) report.logs[f.kind] = (report.logs[f.kind] || 0) + 1;
  const files = all.filter((f) => f.kind.includes("action"));
  report.files = files.length;
  let budget = 8 * 1024 * 1024;
  for (const f of files.sort((a, b) => b.mtimeMs - a.mtimeMs)) {
    if (!budget) {
      report.partial = true;
      break;
    }
    const len = Math.min(budget, f.size),
      offset = f.size - len;
    if (offset) report.partial = true;
    const data = Buffer.alloc(len),
      fd = fs.openSync(f.file, "r");
    let bytes;
    try {
      bytes = fs.readSync(fd, data, 0, len, offset);
    } finally {
      fs.closeSync(fd);
    }
    budget -= bytes;
    report.bytes += bytes;
    const lines = data.toString("utf8", 0, bytes).split(/\r?\n/);
    if (offset) lines.shift();
    for (const l of lines) {
      if (!l.trim()) continue;
      report.lines++;
      const e = parseAction(l);
      if (e) {
        report.matched++;
        if (report.events.length < 30000) report.events.push(e);
        else report.partial = true;
      } else if (report.shapes.length < 6) {
        const shape = l
          .slice(0, 200)
          .replace(/[\p{L}\p{N}_]+/gu, (k) =>
            Object.hasOwn(catalog, k)
              ? k
              : /^\d{17}$/.test(k)
                ? "@"
                : /^\d+$/.test(k)
                  ? "#"
                  : "?",
          )
          .replace(/[^A-Za-z?@# [\]().,:=\/-]/g, "?");
        if (!report.shapes.includes(shape)) report.shapes.push(shape);
      }
    }
  }
  return report;
}
let last = 0,
  cache;
export function history(dir, sid, now = Date.now()) {
  if (!sid) return;
  try {
    if (!cache || now - last >= 30000) {
      cache = inspect(dir);
      last = now;
    }
    const counts = {};
    let end = 0;
    for (const e of cache.events)
      if (e.sid === sid && e.at <= now + 5000) {
        const label = catalog[e.id];
        counts[label] = (counts[label] || 0) + 1;
        end = Math.max(end, e.at);
      }
    return { counts, end, partial: cache.partial };
  } catch {
    return;
  }
}
