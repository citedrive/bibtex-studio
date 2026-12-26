import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const DEFAULT_BRIDGE_PORT = 23120;
const ACCESS_TTL_MS = 60 * 60 * 1000;
const REFRESH_TTL_MS = 24 * 60 * 60 * 1000;
const CODE_TTL_MS = 10 * 60 * 1000;
const PENDING_TTL_MS = 60 * 60 * 1000;
const CLIENT_ID = "jabref-desktop";

function now() {
  return Date.now();
}

function base64Url(buffer) {
  return Buffer.from(buffer)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function pkceChallenge(verifier) {
  return base64Url(createHash("sha256").update(verifier).digest());
}

function randomToken() {
  return base64Url(randomBytes(32));
}

function isLoopbackHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function json(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, content-type, accept",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Cache-Control": "no-store",
  });
  response.end(body);
}

function text(response, status, body, type = "text/plain; charset=utf-8") {
  response.writeHead(status, {
    "Content-Type": type,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, content-type, accept",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Cache-Control": "no-store",
  });
  response.end(body);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", reject);
  });
}

function parseForm(buffer) {
  const params = new URLSearchParams(buffer.toString("utf8"));
  return Object.fromEntries(params.entries());
}

function bearerToken(request) {
  const header = request.headers.authorization ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

function splitEntries(bibtex) {
  const entries = [];
  const source = bibtex.replace(/\r\n/g, "\n");
  let index = 0;
  while (index < source.length) {
    const start = source.indexOf("@", index);
    if (start === -1) break;
    let depth = 0;
    let end = start;
    let seenBrace = false;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (char === "{") {
        depth += 1;
        seenBrace = true;
      } else if (char === "}") {
        depth -= 1;
        if (seenBrace && depth === 0) {
          end += 1;
          break;
        }
      }
    }
    const chunk = source.slice(start, end).trim();
    if (chunk) entries.push(chunk);
    index = end;
  }
  return entries;
}

function fieldValue(chunk, name) {
  const pattern = new RegExp(`${name}\\s*=\\s*(\\{([\\s\\S]*?)\\}|"([^"]*)")`, "i");
  const match = chunk.match(pattern);
  if (!match) return "";
  return (match[2] ?? match[3] ?? "").replace(/\s+/g, " ").trim();
}

export function previewEntries(bibtex) {
  return splitEntries(bibtex).flatMap((chunk) => {
    const header = chunk.match(/^@(\w+)\s*\{\s*([^,\s]+)\s*,/i);
    if (!header) return [];
    return [
      {
        citationKey: header[2],
        entryType: header[1],
        title: fieldValue(chunk, "title") || "(UNTITLED)",
        author: fieldValue(chunk, "author") || fieldValue(chunk, "editor") || "",
        year: fieldValue(chunk, "year") || fieldValue(chunk, "date") || "",
        bibtex: chunk,
      },
    ];
  });
}

function uniqueKey(base, used) {
  if (!used.has(base)) return base;
  let index = 2;
  while (used.has(`${base}_${index}`)) index += 1;
  return `${base}_${index}`;
}

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function listDiskProjects(workspacePath) {
  if (!workspacePath || workspacePath.startsWith("browser://") || !existsSync(workspacePath)) {
    return [];
  }
  return readdirSync(workspacePath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .flatMap((entry) => {
      const projectPath = join(workspacePath, entry.name);
      const metaPath = join(projectPath, "project.json");
      if (!existsSync(metaPath)) return [];
      const meta = readJson(metaPath, null);
      if (!meta?.id || !meta?.name) return [];
      return [{ id: meta.id, name: meta.name, path: projectPath }];
    });
}

function importIntoDiskProject(projectPath, entries) {
  const metaPath = join(projectPath, "project.json");
  const bibPath = join(projectPath, "library.bib");
  const meta = readJson(metaPath, null);
  if (!meta) {
    throw new Error("Project not found.");
  }
  const existing = existsSync(bibPath) ? readFileSync(bibPath, "utf8") : "";
  const used = new Set(
    previewEntries(existing).map((entry) => entry.citationKey).concat(
      (meta.references ?? []).map((item) => item.citationKey),
    ),
  );
  const created = new Date().toISOString();
  const appended = [];
  for (const entry of entries) {
    const citationKey = uniqueKey(entry.citationKey || "untitled", used);
    used.add(citationKey);
    const bibtex =
      citationKey === entry.citationKey
        ? entry.bibtex
        : entry.bibtex.replace(entry.citationKey, citationKey);
    appended.push({
      id: randomUUID(),
      citationKey,
      created,
      bibtex,
    });
  }
  const nextBib = `${existing.trim()}${existing.trim() && appended.length ? "\n\n" : ""}${appended
    .map((item) => item.bibtex)
    .join("\n\n")}${appended.length ? "\n" : ""}`;
  meta.modified = created;
  meta.references = [
    ...(meta.references ?? []),
    ...appended.map((item) => ({
      id: item.id,
      citationKey: item.citationKey,
      created: item.created,
    })),
  ];
  writeFileSync(bibPath, nextBib);
  writeJson(metaPath, meta);
  return appended.length;
}

function importPageHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Import from JabRef</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #f4f6f6; color: #1d2b2b; }
    main { max-width: 720px; margin: 40px auto; background: #fff; border: 1px solid #d5dddd; border-radius: 16px; padding: 32px; }
    h1 { margin: 0 0 8px; font-size: 20px; }
    p { color: #4d5d5d; }
    label { display: block; font-size: 12px; margin: 16px 0 8px; }
    select, button { font: inherit; }
    select { width: 100%; padding: 8px; }
    ul { list-style: none; padding: 0; border: 1px solid #d5dddd; border-radius: 8px; max-height: 360px; overflow: auto; }
    li { display: flex; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #d5dddd; }
    li:last-child { border-bottom: 0; }
    .actions { display: flex; justify-content: space-between; gap: 8px; margin-top: 24px; }
    button { padding: 8px 14px; border-radius: 8px; border: 1px solid #d5dddd; background: #fff; }
    button.primary { background: #2e6868; color: #fff; border-color: #2e6868; }
    .error { color: #b42318; }
  </style>
</head>
<body>
  <main>
    <div class="actions" style="margin-top: 0; margin-bottom: 16px; justify-content: flex-start;">
      <button type="button" id="close">Back</button>
    </div>
    <h1>Import from JabRef</h1>
    <p>Choose a project and the references you want to keep.</p>
    <div id="status">Loading…</div>
    <div id="form" hidden>
      <label for="project">Project</label>
      <select id="project"></select>
      <ul id="entries"></ul>
      <div class="actions">
        <span></span>
        <button class="primary" id="import">Import selected</button>
      </div>
    </div>
  </main>
  <script>
    const status = document.getElementById("status");
    const form = document.getElementById("form");
    const project = document.getElementById("project");
    const entries = document.getElementById("entries");
    async function load() {
      const pendingRes = await fetch("/jabref/pending");
      const pending = await pendingRes.json();
      const projectsRes = await fetch("/jabref/projects");
      const projects = await projectsRes.json();
      if (!pending.pendingJabrefImport) {
        status.textContent = "No pending JabRef upload. Push your library from JabRef, then open this page again.";
        return;
      }
      if (!projects.projects.length) {
        status.textContent = "Create a project in BibTeX Studio first, then come back to finish the import.";
        return;
      }
      status.hidden = true;
      form.hidden = false;
      project.innerHTML = projects.projects.map((item) => '<option value="' + item.id + '">' + item.name + "</option>").join("");
      entries.innerHTML = pending.pendingJabrefImport.entries.map((entry) =>
        '<li><input type="checkbox" checked data-key="' + entry.citationKey + '"><div><strong>' +
        (entry.title || "Untitled") + "</strong><div>" + [entry.author, entry.year].filter(Boolean).join(" · ") +
        "</div><div>" + entry.entryType + " · " + entry.citationKey + "</div></div></li>"
      ).join("");
    }
    document.getElementById("import").addEventListener("click", async () => {
      const citationKeys = [...entries.querySelectorAll("input:checked")].map((input) => input.dataset.key);
      const response = await fetch("/jabref/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: project.value, citationKeys }),
      });
      const payload = await response.json();
      if (!payload.success) {
        status.hidden = false;
        status.className = "error";
        status.textContent = (payload.errors || ["Could not import references."]).join(" ");
        return;
      }
      form.hidden = true;
      status.hidden = false;
      status.className = "";
      status.textContent = "Imported " + payload.importedCount + " reference" + (payload.importedCount === 1 ? "" : "s") + " into " + payload.projectName + ".";
    });
    function goBack() {
      window.close();
      status.hidden = false;
      status.textContent = "You can close this window and return to BibTeX Studio.";
    }
    document.getElementById("close").addEventListener("click", goBack);
    load().catch((error) => {
      status.textContent = error instanceof Error ? error.message : "Could not load the import.";
    });
  </script>
</body>
</html>`;
}

export function createJabRefBridge(options = {}) {
  const state = {
    codes: new Map(),
    access: new Map(),
    refresh: new Map(),
    pending: null,
    syncedProjects: [],
    workspacePath: options.workspacePath ?? null,
    dataDir: options.dataDir ?? null,
  };

  function persistPending() {
    if (!state.dataDir) return;
    mkdirSync(state.dataDir, { recursive: true });
    const path = join(state.dataDir, "jabref-pending.json");
    if (!state.pending) {
      writeFileSync(path, "null\n");
      return;
    }
    writeJson(path, state.pending);
  }

  function loadPending() {
    if (!state.dataDir) return;
    const path = join(state.dataDir, "jabref-pending.json");
    if (!existsSync(path)) return;
    const stored = readJson(path, null);
    if (stored?.expiresAt > now()) {
      state.pending = stored;
    }
  }

  loadPending();

  function activePending() {
    if (!state.pending) return null;
    if (state.pending.expiresAt <= now()) {
      state.pending = null;
      persistPending();
      return null;
    }
    return state.pending;
  }

  function projects() {
    const disk = listDiskProjects(state.workspacePath);
    if (disk.length > 0) return disk;
    return state.syncedProjects;
  }

  function requireAccess(request, response) {
    const token = bearerToken(request);
    const record = state.access.get(token);
    if (!record || record.expiresAt <= now()) {
      json(response, 401, { error: "invalid_token", message: "Authentication required." });
      return false;
    }
    return true;
  }

  async function handle(request, response) {
    if (request.method === "OPTIONS") {
      text(response, 204, "");
      return;
    }

    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "GET" && (path === "/" || path === "/jabref/status")) {
      json(response, 200, { status: "ok", service: "bibtex-studio-jabref" });
      return;
    }

    if (request.method === "GET" && path === "/jabref/login") {
      const clientId = url.searchParams.get("client_id");
      const redirectUri = url.searchParams.get("redirect_uri");
      const responseType = url.searchParams.get("response_type");
      const stateParam = url.searchParams.get("state");
      const challenge = url.searchParams.get("code_challenge");
      const method = url.searchParams.get("code_challenge_method");
      if (clientId !== CLIENT_ID || responseType !== "code" || !redirectUri || !stateParam || !challenge) {
        json(response, 400, { error: "invalid_request" });
        return;
      }
      if (method && method !== "S256") {
        json(response, 400, { error: "invalid_request", message: "PKCE S256 is required." });
        return;
      }
      let redirect;
      try {
        redirect = new URL(redirectUri);
      } catch {
        json(response, 400, { error: "invalid_request", message: "Invalid redirect URI." });
        return;
      }
      if (redirect.protocol !== "http:" || !isLoopbackHost(redirect.hostname)) {
        json(response, 400, { error: "invalid_request", message: "Redirect URI must be loopback HTTP." });
        return;
      }
      const code = randomToken();
      state.codes.set(code, {
        challenge,
        redirectUri,
        expiresAt: now() + CODE_TTL_MS,
      });
      redirect.searchParams.set("code", code);
      redirect.searchParams.set("state", stateParam);
      response.writeHead(302, { Location: redirect.toString(), "Cache-Control": "no-store" });
      response.end();
      return;
    }

    if (request.method === "POST" && path === "/o/token") {
      const form = parseForm(await readBody(request));
      if (form.grant_type === "authorization_code") {
        const record = state.codes.get(form.code);
        state.codes.delete(form.code);
        if (!record || record.expiresAt <= now() || record.redirectUri !== form.redirect_uri) {
          json(response, 400, { error: "invalid_grant" });
          return;
        }
        if (!form.code_verifier || pkceChallenge(form.code_verifier) !== record.challenge) {
          json(response, 400, { error: "invalid_grant", message: "PKCE verification failed." });
          return;
        }
        const accessToken = randomToken();
        const refreshToken = randomToken();
        state.access.set(accessToken, { expiresAt: now() + ACCESS_TTL_MS });
        state.refresh.set(refreshToken, { expiresAt: now() + REFRESH_TTL_MS });
        json(response, 200, {
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: refreshToken,
          scope: "read write",
        });
        return;
      }
      if (form.grant_type === "refresh_token") {
        const record = state.refresh.get(form.refresh_token);
        state.refresh.delete(form.refresh_token);
        if (!record || record.expiresAt <= now()) {
          json(response, 400, { error: "invalid_grant" });
          return;
        }
        const accessToken = randomToken();
        const refreshToken = randomToken();
        state.access.set(accessToken, { expiresAt: now() + ACCESS_TTL_MS });
        state.refresh.set(refreshToken, { expiresAt: now() + REFRESH_TTL_MS });
        json(response, 200, {
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: refreshToken,
          scope: "read write",
        });
        return;
      }
      json(response, 400, { error: "unsupported_grant_type" });
      return;
    }

    if ((request.method === "POST" || request.method === "PUT") && path === "/jabref/push") {
      if (!requireAccess(request, response)) return;
      const body = (await readBody(request)).toString("utf8");
      if (!body.trim()) {
        json(response, 400, { error: "No BibTeX file provided" });
        return;
      }
      const entries = previewEntries(body);
      state.pending = {
        id: randomUUID(),
        created: new Date().toISOString(),
        expiresAt: now() + PENDING_TTL_MS,
        bibtex: body,
        entries,
      };
      persistPending();
      json(response, 200, {
        file_size: Buffer.byteLength(body),
        file_size_kb: Math.round((Buffer.byteLength(body) / 1024) * 100) / 100,
        entry_count: entries.length,
        status: "success",
      });
      return;
    }

    if (request.method === "GET" && path === "/jabref/pending") {
      const pending = activePending();
      json(response, 200, {
        pendingJabrefImport: pending
          ? {
              id: pending.id,
              created: pending.created,
              entries: pending.entries.map(({ bibtex, ...entry }) => entry),
            }
          : null,
      });
      return;
    }

    if (request.method === "GET" && path === "/jabref/projects") {
      json(response, 200, {
        projects: projects().map(({ id, name }) => ({ id, name })),
      });
      return;
    }

    if (request.method === "POST" && path === "/jabref/workspace") {
      const payload = JSON.parse((await readBody(request)).toString("utf8") || "{}");
      if (typeof payload.workspacePath === "string") {
        state.workspacePath = payload.workspacePath;
      }
      if (Array.isArray(payload.projects)) {
        state.syncedProjects = payload.projects
          .filter((item) => item && typeof item.id === "string" && typeof item.name === "string")
          .map((item) => ({ id: item.id, name: item.name, path: item.path ?? null }));
      }
      json(response, 200, { status: "ok" });
      return;
    }

    if (request.method === "POST" && path === "/jabref/complete") {
      const pending = activePending();
      const payload = JSON.parse((await readBody(request)).toString("utf8") || "{}");
      if (!pending) {
        json(response, 400, {
          success: false,
          errors: ["This import has expired. Push again from JabRef."],
          importedCount: 0,
        });
        return;
      }
      const citationKeys = Array.isArray(payload.citationKeys) ? payload.citationKeys : [];
      if (!payload.projectId || citationKeys.length === 0) {
        json(response, 400, {
          success: false,
          errors: ["Select a project and at least one reference."],
          importedCount: 0,
        });
        return;
      }
      const project = projects().find((item) => item.id === payload.projectId);
      if (!project) {
        json(response, 404, { success: false, errors: ["Project not found"], importedCount: 0 });
        return;
      }
      const selected = pending.entries.filter((entry) => citationKeys.includes(entry.citationKey));
      let importedCount = selected.length;
      let wroteDisk = false;
      if (project.path && existsSync(project.path)) {
        importedCount = importIntoDiskProject(project.path, selected);
        wroteDisk = true;
      }
      state.pending = null;
      persistPending();
      json(response, 200, {
        success: true,
        errors: [],
        importedCount,
        projectId: project.id,
        projectName: project.name,
        wroteDisk,
        bibtex: wroteDisk ? undefined : selected.map((entry) => entry.bibtex).join("\n\n"),
      });
      return;
    }

    if (request.method === "GET" && path === "/jabref/import") {
      text(response, 200, importPageHtml(), "text/html; charset=utf-8");
      return;
    }

    json(response, 404, { error: "not_found" });
  }

  return {
    state,
    handle,
  };
}

export function listenJabRefBridge(port, options = {}) {
  const bridge = createJabRefBridge(options);
  const server = createServer((request, response) => {
    bridge.handle(request, response).catch((error) => {
      json(response, 500, { error: error instanceof Error ? error.message : "Server error" });
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      resolve({ server, bridge, port });
    });
  });
}
