import {
  githubConnectCli,
  githubConnectToken,
  githubCreateRepo,
  githubDevicePoll,
  githubDeviceStart,
  githubDisconnect,
  githubListRepos,
  githubPush,
  githubStatus,
  overleafGitPush,
  tunnelStart,
  tunnelStatus,
  tunnelStop,
  tunnelUpdate,
} from "./overleafBridge.mjs";

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

export function overleafBridgePlugin() {
  return {
    name: "overleaf-bridge",
    configureServer(server) {
      server.middlewares.use("/__overleaf", async (request, response) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        const send = (statusCode, payload) => {
          response.statusCode = statusCode;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify(payload));
        };
        try {
          if (request.method === "GET" && url.pathname === "/github/status") {
            send(200, await githubStatus());
            return;
          }
          if (request.method === "POST" && url.pathname === "/github/connect-cli") {
            send(200, await githubConnectCli());
            return;
          }
          if (request.method === "POST" && url.pathname === "/github/connect-token") {
            const body = await readJson(request);
            send(200, await githubConnectToken(body.token));
            return;
          }
          if (request.method === "POST" && url.pathname === "/github/disconnect") {
            send(200, await githubDisconnect());
            return;
          }
          if (request.method === "POST" && url.pathname === "/github/device/start") {
            send(200, await githubDeviceStart());
            return;
          }
          if (request.method === "POST" && url.pathname === "/github/device/poll") {
            const body = await readJson(request);
            send(200, await githubDevicePoll(body.device_code));
            return;
          }
          if (request.method === "GET" && url.pathname === "/github/repos") {
            send(200, await githubListRepos());
            return;
          }
          if (request.method === "POST" && url.pathname === "/github/repos") {
            const body = await readJson(request);
            send(200, await githubCreateRepo(body.name));
            return;
          }
          if (request.method === "POST" && url.pathname === "/github/push") {
            send(200, await githubPush(await readJson(request)));
            return;
          }
          if (request.method === "POST" && url.pathname === "/git/push") {
            send(200, await overleafGitPush(await readJson(request)));
            return;
          }
          if (request.method === "GET" && url.pathname === "/tunnel/status") {
            send(200, tunnelStatus());
            return;
          }
          if (request.method === "POST" && url.pathname === "/tunnel/start") {
            const body = await readJson(request);
            send(200, await tunnelStart(body.bibtex, body.port));
            return;
          }
          if (request.method === "POST" && url.pathname === "/tunnel/update") {
            const body = await readJson(request);
            send(200, tunnelUpdate(body.bibtex));
            return;
          }
          if (request.method === "POST" && url.pathname === "/tunnel/stop") {
            send(200, await tunnelStop());
            return;
          }
          send(404, { error: "not_found" });
        } catch (error) {
          send(500, { error: error instanceof Error ? error.message : "Server error" });
        }
      });
    },
    async closeBundle() {
      await tunnelStop();
    },
  };
}
