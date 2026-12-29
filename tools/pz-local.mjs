import { cartography } from "./cartography.mjs";
import { accounts, who } from "./accounts.mjs";
import { dataApi } from "./data.mjs";
import { gameApi } from "./game.mjs";
import { local, positions } from "./session.mjs";
import { createSocket } from "node:dgram";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

function localPort() {
  let value = process.env.CARCARA_QUERY_PORT;
  if (!value) {
    try {
      const ini = readFileSync(
        join(
          process.env.LOCALAPPDATA || homedir(),
          "CarcarasDoSertao70",
          "Dados-Principal",
          "Server",
          "Carcaras70.ini",
        ),
        "utf8",
      );
      value = /^DefaultPort\s*=\s*(\d+)\s*$/im.exec(ini)?.[1];
    } catch {}
  }
  const n = Number(value || 52500);
  return Number.isInteger(n) && n > 0 && n <= 65535 ? n : 52500;
}
export function readStatus(port) {
  return new Promise((resolve) => {
    const socket = createSocket("udp4");
    const request = Buffer.concat([
      Buffer.from([255, 255, 255, 255, 84]),
      Buffer.from("Source Engine Query\0"),
    ]);
    let answered = false,
      done = false;
    const timer = setTimeout(() => finish(null), 2200);
    function finish(data) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket.close();
      resolve(data);
    }
    socket.on("error", () => finish(null));
    socket.on("message", (b) => {
      if (done || b.length < 5 || b.readInt32LE(0) !== -1) return;
      if (b[4] === 65 && b.length === 9 && !answered) {
        answered = true;
        socket.send(Buffer.concat([request, b.subarray(5)]));
        return;
      }
      if (b[4] !== 73) return;
      let offset = 6;
      const fields = [];
      for (let i = 0; i < 4; i++) {
        const end = b.indexOf(0, offset);
        if (end < 0) return;
        fields.push(b.toString("utf8", offset, end));
        offset = end + 1;
      }
      if (
        offset + 9 > b.length ||
        (b.readUInt16LE(offset) !== 108600 % 65536 && !/zomboid/i.test(fields.slice(2).join(" ")))
      )
        return;
      const players = b[offset + 2],
        max = b[offset + 3];
      if (!max || players > max) return;
      finish({ players, max, at: Date.now() });
    });
    socket.connect(port, "127.0.0.1", () => {
      if (!done) socket.send(request);
    });
  });
}
export default function pzLocal() {
  let last = 0,
    cached;
  return {
    name: "carcara-local",
    apply: "serve",
    configureServer(server) {
      accounts(server);
      cartography(server);
      dataApi(server);
      gameApi(server, localPort());
      const port = localPort();
      server.middlewares.use("/api/carcara-map", async (req, res) => {
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("Content-Type", "application/json");
        try {
          if (
            req.method !== "GET" ||
            !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) ||
            !who(req)?.admin
          ) {
            res.statusCode = 403;
            res.end("{}");
            return;
          }
          const s = local(port);
          if (!s) throw Error();
          res.end(JSON.stringify(await positions(s.names)));
        } catch {
          res.statusCode = 503;
          res.end("{}");
        }
      });
      server.config.logger.info("Carcará | Consulta Steam local UDP " + port);
      server.middlewares.use("/api/carcara-local", async (req, res) => {
        if (
          req.method !== "GET" ||
          !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
        ) {
          res.statusCode = 403;
          res.end();
          return;
        }
        if (!cached || Date.now() - last >= 10000) {
          last = Date.now();
          cached = readStatus(port).catch(() => null);
        }
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ reading: local(port) ?? (await cached), port }));
      });
    },
  };
}
