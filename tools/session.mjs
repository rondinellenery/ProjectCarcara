import { join } from "node:path";
import { homedir } from "node:os";
import { readFileSync } from "node:fs";
export function local(port) {
  try {
    const s = JSON.parse(
      readFileSync(
        join(process.env.LOCALAPPDATA || homedir(), "CarcarasDoSertao70", "portal-session.json"),
        "utf8",
      ),
    );
    if (
      s.port !== port ||
      !Number.isInteger(s.pid) ||
      s.pid <= 0 ||
      !Array.isArray(s.names) ||
      (s.mods!=null&&!Array.isArray(s.mods)) ||
      !Number.isFinite(s.at) ||
      s.at > Date.now() + 5000 ||
      Date.now() - s.at > 50000 ||
      !(s.max > 0)
    )
      return null;
    process.kill(s.pid, 0);
    return { at: s.at, max: s.max, players: s.names.length, names: s.names, mods: s.mods??undefined };
  } catch {
    return null;
  }
}
export async function positions(
  names,
  path = join(process.env.LOCALAPPDATA||homedir(), "CarcarasDoSertao70","Dados-Principal", "Saves", "Multiplayer", "Carcaras70", "players.db"),
) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const stmt = db.prepare(
      "SELECT x,y,z FROM networkPlayers WHERE username=? AND isDead=0 LIMIT 2",
    );
    return names.map((name) => {
      const rows = stmt.all(name);
      return rows.length === 1 && Number.isFinite(rows[0].x) && Number.isFinite(rows[0].y)
        ? { name, x: Math.round(rows[0].x), y: Math.round(rows[0].y), z: rows[0].z }
        : { name };
    });
  } finally {
    db.close();
  }
}
