import { spawn, execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const GITHUB_API = "https://api.github.com";
const USER_AGENT = "CiteDrive";

const previewRoot = path.join(os.tmpdir(), "citedrive-overleaf");

function secretsPath() {
  return path.join(previewRoot, "overleaf-secrets.json");
}

function readSecrets() {
  try {
    return JSON.parse(readFileSync(secretsPath(), "utf8"));
  } catch {
    return {};
  }
}

function writeSecrets(secrets) {
  mkdirSync(previewRoot, { recursive: true });
  writeFileSync(secretsPath(), `${JSON.stringify(secrets, null, 2)}\n`, { mode: 0o600 });
}

function findBin(name) {
  const candidates = [
    `/opt/homebrew/bin/${name}`,
    `/usr/local/bin/${name}`,
    `/usr/bin/${name}`,
    name,
  ];
  return candidates.find((candidate) => candidate === name || existsSync(candidate)) ?? null;
}

async function run(command, args, options = {}) {
  try {
    const result = await execFileAsync(command, args, {
      encoding: "utf8",
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...(options.env ?? {}) },
      cwd: options.cwd,
    });
    return (result.stdout ?? "").trim();
  } catch (error) {
    const stderr = error.stderr?.toString?.().trim();
    const stdout = error.stdout?.toString?.().trim();
    throw new Error(stderr || stdout || error.message);
  }
}

async function ghToken() {
  const gh = findBin("gh");
  if (!gh) return null;
  try {
    const token = await run(gh, ["auth", "token"]);
    return token || null;
  } catch {
    return null;
  }
}

async function currentGithubToken() {
  const secrets = readSecrets();
  if (secrets.github_token) return { token: secrets.github_token, source: "token" };
  const token = await ghToken();
  if (token) return { token, source: "cli" };
  return null;
}

function githubClientId() {
  const value = (
    process.env.CITEDRIVE_GITHUB_CLIENT_ID || process.env.BIBTEX_STUDIO_GITHUB_CLIENT_ID
  )?.trim();
  return value || null;
}

async function githubFetch(token, url, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(payload.message || `GitHub request failed (${response.status}).`);
  }
  return payload;
}

async function githubLogin(token) {
  const user = await githubFetch(token, `${GITHUB_API}/user`);
  if (!user.login) throw new Error("GitHub did not return a user name.");
  return user.login;
}

export async function githubStatus() {
  const client_id_configured = Boolean(githubClientId());
  const current = await currentGithubToken();
  if (current) {
    try {
      const login = await githubLogin(current.token);
      return { connected: true, login, source: current.source, client_id_configured };
    } catch (error) {
      if (current.source !== "cli") throw error;
    }
  }
  return { connected: false, login: null, source: null, client_id_configured };
}

export async function githubConnectCli() {
  const token = await ghToken();
  if (!token) {
    throw new Error("GitHub CLI is not logged in. Run gh auth login, or paste a token.");
  }
  await githubLogin(token);
  const secrets = readSecrets();
  delete secrets.github_token;
  writeSecrets(secrets);
  return githubStatus();
}

export async function githubConnectToken(tokenValue) {
  const token = String(tokenValue ?? "").trim();
  if (!token) throw new Error("Paste a GitHub token.");
  await githubLogin(token);
  writeSecrets({ ...readSecrets(), github_token: token });
  return githubStatus();
}

export async function githubDisconnect() {
  const secrets = readSecrets();
  delete secrets.github_token;
  writeSecrets(secrets);
  return {
    connected: false,
    login: null,
    source: null,
    client_id_configured: Boolean(githubClientId()),
  };
}

export async function githubDeviceStart() {
  const clientId = githubClientId();
  if (!clientId) {
    throw new Error("No GitHub App client ID is configured. Use GitHub CLI or a token.");
  }
  const body = new URLSearchParams({ client_id: clientId, scope: "repo" });
  const response = await fetch("https://github.com/login/device/code", {
    method: "POST",
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    body,
  });
  const payload = await response.json();
  return {
    user_code: payload.user_code ?? "",
    verification_uri: payload.verification_uri ?? "https://github.com/login/device",
    device_code: payload.device_code ?? "",
    interval: payload.interval ?? 5,
    expires_in: payload.expires_in ?? 900,
  };
}

export async function githubDevicePoll(deviceCode) {
  const clientId = githubClientId();
  if (!clientId) {
    throw new Error("No GitHub App client ID is configured. Use GitHub CLI or a token.");
  }
  const body = new URLSearchParams({
    client_id: clientId,
    device_code: deviceCode,
    grant_type: "urn:ietf:params:oauth:grant-type:device_code",
  });
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    body,
  });
  const payload = await response.json();
  if (payload.access_token) {
    await githubConnectToken(payload.access_token);
    return { status: "connected" };
  }
  return { status: payload.error ?? "authorization_pending" };
}

export async function githubListRepos() {
  const current = await currentGithubToken();
  if (!current) throw new Error("Connect GitHub before choosing a repository.");
  const repos = [];
  for (let page = 1; page <= 5; page += 1) {
    const rows = await githubFetch(
      current.token,
      `${GITHUB_API}/user/repos?per_page=100&page=${page}&sort=updated&affiliation=owner,collaborator,organization_member`,
    );
    if (!Array.isArray(rows) || rows.length === 0) break;
    for (const row of rows) {
      const owner = row.owner?.login ?? "";
      const name = row.name ?? "";
      if (!owner || !name) continue;
      repos.push({
        owner,
        name,
        full_name: `${owner}/${name}`,
        private: Boolean(row.private),
        default_branch: row.default_branch || "main",
      });
    }
  }
  return repos;
}

function sanitizeRepoName(name) {
  const trimmed = String(name ?? "").trim();
  if (!trimmed || !/^[A-Za-z0-9._-]+$/.test(trimmed)) {
    throw new Error("Use a repository name with letters, numbers, dots, dashes, or underscores.");
  }
  return trimmed;
}

function sanitizeOwner(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed || !/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    throw new Error("The repository owner is not valid.");
  }
  return trimmed;
}

function sanitizeBranch(value) {
  const trimmed = String(value ?? "").trim() || "main";
  if (trimmed.includes("..") || !/^[A-Za-z0-9._/-]+$/.test(trimmed)) {
    throw new Error("The branch name is not valid.");
  }
  return trimmed;
}

function sanitizeRelPath(value) {
  const trimmed = String(value ?? "").trim() || "library.bib";
  if (trimmed.startsWith("/") || trimmed.includes("..") || !/^[A-Za-z0-9._/-]+$/.test(trimmed)) {
    throw new Error("The bibliography path in the repository is not valid.");
  }
  return trimmed;
}

function sanitizeProjectId(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed || !/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    throw new Error("The project id is not valid.");
  }
  return trimmed;
}

export async function githubCreateRepo(name) {
  const current = await currentGithubToken();
  if (!current) throw new Error("Connect GitHub before creating a repository.");
  const repoName = sanitizeRepoName(name);
  const payload = await githubFetch(current.token, `${GITHUB_API}/user/repos`, {
    method: "POST",
    body: JSON.stringify({
      name: repoName,
      private: false,
      auto_init: true,
      description: "Bibliography exported from CiteDrive",
    }),
  });
  const owner = payload.owner?.login ?? "";
  const created = payload.name ?? repoName;
  return {
    owner,
    name: created,
    full_name: `${owner}/${created}`,
    private: Boolean(payload.private),
    default_branch: payload.default_branch || "main",
  };
}

async function git(args, options = {}) {
  const gitBin = findBin("git");
  if (!gitBin) throw new Error("Git is not installed or not on PATH.");
  const extra = options.authHeader
    ? ["-c", `http.extraHeader=AUTHORIZATION: ${options.authHeader}`]
    : [];
  return run(gitBin, [...extra, ...args], { cwd: options.cwd });
}

async function ensureIdentity(dir) {
  let email = "";
  try {
    email = await git(["config", "user.email"], { cwd: dir });
  } catch {
    email = "";
  }
  if (!email) {
    await git(["config", "user.name", "CiteDrive"], { cwd: dir });
    await git(["config", "user.email", "citedrive@local"], { cwd: dir });
  }
}

async function ensureClone(dir, remote, branch, authHeader) {
  if (existsSync(path.join(dir, ".git"))) {
    await git(["remote", "set-url", "origin", remote], { cwd: dir });
    await git(["fetch", "origin"], { cwd: dir, authHeader });
    try {
      await git(["checkout", branch], { cwd: dir });
      try {
        await git(["pull", "--ff-only", "origin", branch], { cwd: dir, authHeader });
      } catch {
        // Keep the local branch if the remote branch is new.
      }
    } catch {
      await git(["checkout", "-B", branch, `origin/${branch}`], { cwd: dir });
    }
    return;
  }
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(path.dirname(dir), { recursive: true });
  try {
    await git(["clone", "--branch", branch, remote, dir], { authHeader });
  } catch {
    await git(["clone", remote, dir], { authHeader });
    try {
      await git(["checkout", branch], { cwd: dir });
    } catch {
      await git(["checkout", "-B", branch], { cwd: dir });
    }
  }
}

async function writeAndPush(dir, branch, relPath, bibtex, authHeader) {
  await ensureIdentity(dir);
  const target = path.join(dir, relPath);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, bibtex);
  await git(["add", "--", relPath], { cwd: dir });
  let unchanged = false;
  try {
    await git(["diff", "--cached", "--quiet"], { cwd: dir });
    unchanged = true;
  } catch {
    unchanged = false;
  }
  if (!unchanged) {
    await git(["commit", "-m", "Update bibliography from CiteDrive"], { cwd: dir });
  }
  await git(["push", "-u", "origin", branch], { cwd: dir, authHeader });
  return !unchanged;
}

export async function githubPush({ projectId, owner, repo, branch, path: relPath, bibtex }) {
  const current = await currentGithubToken();
  if (!current) throw new Error("Connect GitHub before pushing the bibliography.");
  const safeOwner = sanitizeOwner(owner);
  const safeRepo = sanitizeRepoName(repo);
  const safeBranch = sanitizeBranch(branch);
  const safePath = sanitizeRelPath(relPath);
  const remote = `https://github.com/${safeOwner}/${safeRepo}.git`;
  const dir = path.join(previewRoot, "work", sanitizeProjectId(projectId), "github");
  const authHeader = `bearer ${current.token}`;
  await ensureClone(dir, remote, safeBranch, authHeader);
  const pushed = await writeAndPush(dir, safeBranch, safePath, bibtex ?? "", authHeader);
  const meta = await githubFetch(current.token, `${GITHUB_API}/repos/${safeOwner}/${safeRepo}`);
  return {
    pushed,
    unchanged: !pushed,
    branch: safeBranch,
    path: safePath,
    raw_url: `https://raw.githubusercontent.com/${safeOwner}/${safeRepo}/${safeBranch}/${safePath}`,
    private: Boolean(meta.private),
  };
}

function normalizeOverleafUrl(url) {
  const trimmed = String(url ?? "").trim().replace(/\/$/, "");
  const project = trimmed.match(/^https:\/\/www\.overleaf\.com\/project\/([A-Fa-f0-9]+)$/);
  if (project) return `https://git.overleaf.com/${project[1]}`;
  const git = trimmed.match(/^https:\/\/git\.overleaf\.com\/([A-Fa-f0-9]+)$/);
  if (git) return trimmed;
  if (trimmed.includes("/git/")) return trimmed;
  throw new Error("Paste an Overleaf Git URL such as https://git.overleaf.com/<project-id>.");
}

export async function overleafGitPush({ projectId, cloneUrl, token, bibtex }) {
  const secrets = readSecrets();
  const nextToken = String(token ?? "").trim() || secrets.overleaf_token;
  if (!nextToken) throw new Error("Paste an Overleaf Git token.");
  if (String(token ?? "").trim()) {
    writeSecrets({ ...secrets, overleaf_token: nextToken });
  }
  const remote = normalizeOverleafUrl(cloneUrl);
  const dir = path.join(previewRoot, "work", sanitizeProjectId(projectId), "overleaf");
  const authHeader = `Basic ${Buffer.from(`git:${nextToken}`).toString("base64")}`;
  await ensureClone(dir, remote, "main", authHeader);
  const pushed = await writeAndPush(dir, "main", "library.bib", bibtex ?? "", authHeader);
  return {
    pushed,
    unchanged: !pushed,
    branch: "main",
    path: "library.bib",
    raw_url: null,
    private: true,
  };
}

let tunnel = {
  server: null,
  port: null,
  bibtex: "",
  publicUrl: null,
  cloudflared: null,
};

function cloudflaredAvailable() {
  const bin = findBin("cloudflared");
  return Boolean(bin && (bin === "cloudflared" ? true : existsSync(bin)));
}

export function tunnelStatus() {
  const running = Boolean(tunnel.server);
  return {
    running,
    port: running ? tunnel.port : null,
    local_url: running ? `http://127.0.0.1:${tunnel.port}/library.bib` : null,
    public_url: running ? tunnel.publicUrl : null,
    cloudflared: Boolean(findBin("cloudflared") && existsSync(findBin("cloudflared"))),
  };
}

export async function tunnelStop() {
  if (tunnel.cloudflared) {
    tunnel.cloudflared.kill();
    tunnel.cloudflared = null;
  }
  if (tunnel.server) {
    await new Promise((resolve) => tunnel.server.close(() => resolve()));
  }
  tunnel = { server: null, port: null, bibtex: "", publicUrl: null, cloudflared: null };
  return tunnelStatus();
}

export async function tunnelStart(bibtex, portValue) {
  await tunnelStop();
  const port = Number(portValue || 23121);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Enter a port from 1 to 65535.");
  }
  tunnel.bibtex = bibtex ?? "";
  const server = http.createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (request.method === "GET" && (url.pathname === "/library.bib" || url.pathname === "/")) {
      response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      response.end(tunnel.bibtex);
      return;
    }
    response.writeHead(404);
    response.end("Not found");
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  tunnel.server = server;
  tunnel.port = port;

  const cloudflared = findBin("cloudflared");
  if (cloudflared && existsSync(cloudflared)) {
    const child = spawn(cloudflared, ["tunnel", "--url", `http://127.0.0.1:${port}`], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    const watch = (chunk) => {
      const text = chunk.toString("utf8");
      const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (match) tunnel.publicUrl = match[0];
    };
    child.stdout.on("data", watch);
    child.stderr.on("data", watch);
    tunnel.cloudflared = child;
  }
  return tunnelStatus();
}

export function tunnelUpdate(bibtex) {
  if (!tunnel.server) throw new Error("The Overleaf tunnel is not running.");
  tunnel.bibtex = bibtex ?? "";
  return tunnelStatus();
}
