import { DEFAULT_BRIDGE_PORT, listenJabRefBridge } from "./jabrefBridge.mjs";

export function jabrefBridgePlugin() {
  let running = null;

  async function stop() {
    if (!running) return;
    const current = running;
    running = null;
    await new Promise((resolve) => current.server.close(() => resolve()));
  }

  async function start(port) {
    await stop();
    const started = await listenJabRefBridge(port);
    running = { server: started.server, port };
    return { running: true, port, origin: `http://127.0.0.1:${port}/` };
  }

  function status() {
    if (!running) {
      return { running: false, port: null, origin: null };
    }
    return {
      running: true,
      port: running.port,
      origin: `http://127.0.0.1:${running.port}/`,
    };
  }

  return {
    name: "jabref-bridge",
    configureServer(server) {
      server.middlewares.use("/__jabref", async (request, response) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        const send = (statusCode, payload) => {
          response.statusCode = statusCode;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify(payload));
        };
        try {
          if (request.method === "GET" && url.pathname === "/status") {
            send(200, status());
            return;
          }
          if (request.method === "POST" && url.pathname === "/start") {
            const chunks = [];
            for await (const chunk of request) chunks.push(chunk);
            const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
            const port = Number(body.port ?? DEFAULT_BRIDGE_PORT);
            if (!Number.isInteger(port) || port < 1 || port > 65535) {
              send(400, { error: "Enter a port from 1 to 65535." });
              return;
            }
            send(200, await start(port));
            return;
          }
          if (request.method === "POST" && url.pathname === "/stop") {
            await stop();
            send(200, status());
            return;
          }
          send(404, { error: "not_found" });
        } catch (error) {
          send(500, { error: error instanceof Error ? error.message : "Server error" });
        }
      });
    },
    async closeBundle() {
      await stop();
    },
  };
}
