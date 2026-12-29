import { Readable } from "node:stream";
import { accounts, cloud, cloudRequest } from "./accounts.mjs";
import { dataApi } from "./data.mjs";
import { handleBridge } from "./cloud-bridge.mjs";

const routes = new Map();
const server = { middlewares: { use: (prefix, handle) => routes.set(prefix, handle) } };
accounts(server);
dataApi(server);

const unavailable = (message, status = 503) => Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

export async function handleCloudApi(request) {
  const bridge = await handleBridge(request);
  if (bridge) return bridge;
  const url = new URL(request.url);
  const prefix = [...routes.keys()].find((p) => url.pathname === p || url.pathname.startsWith(p + "/"));
  if (!prefix) return null;
  if (!cloud) return unavailable("Configure CARCARA_PUBLIC_ORIGIN no servidor.");
  if (url.host !== new URL(cloud).host) return unavailable("Host não autorizado.", 403);
  if (!["GET", "POST"].includes(request.method)) return unavailable("Método não permitido.", 405);

  const headers = Object.fromEntries(request.headers.entries());
  headers.host = url.host;
  const req = request.body ? Readable.fromWeb(request.body) : Readable.from([]);
  Object.assign(req, { method: request.method, url: (url.pathname.slice(prefix.length) || "/") + url.search, headers, [cloudRequest]: true });

  let result, status = 200;
  const responseHeaders = new Headers();
  const res = {
    setHeader(key, value) {
      responseHeaders.delete(key);
      for (const item of Array.isArray(value) ? value : [value]) responseHeaders.append(key, String(item));
    },
    writeHead(code, values = {}) {
      status = code;
      for (const [key, value] of Object.entries(values)) this.setHeader(key, value);
    },
    end(body) { result = new Response(body ?? null, { status, headers: responseHeaders }); },
  };
  await routes.get(prefix)(req, res);
  return result || unavailable("Resposta indisponível.");
}
