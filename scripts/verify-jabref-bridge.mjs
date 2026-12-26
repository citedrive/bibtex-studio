import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listenJabRefBridge } from "../server/jabrefBridge.mjs";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function base64Url(buffer) {
  return Buffer.from(buffer).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

const port = 23121;
const workspace = mkdtempSync(join(tmpdir(), "jabref-bridge-"));
const projectPath = join(workspace, "Thesis");
mkdirSync(projectPath);
writeFileSync(
  join(projectPath, "project.json"),
  `${JSON.stringify({
    version: 1,
    id: "project-1",
    name: "Thesis",
    created: "2026-12-26T00:00:00.000Z",
    modified: "2026-12-26T00:00:00.000Z",
    bibtexFile: "library.bib",
    lists: [],
    references: [],
    snapshots: [],
  }, null, 2)}\n`,
);
writeFileSync(join(projectPath, "library.bib"), "");

const started = await listenJabRefBridge(port, { workspacePath: workspace });
const origin = `http://127.0.0.1:${port}`;

try {
  const health = await fetch(`${origin}/`);
  assert(health.ok, "health check failed");

  const verifier = base64Url(randomBytes(32));
  const challenge = base64Url(createHash("sha256").update(verifier).digest());
  const redirectUri = "http://127.0.0.1:23119/callback";
  const login = await fetch(
    `${origin}/jabref/login/?response_type=code&client_id=jabref-desktop&redirect_uri=${encodeURIComponent(redirectUri)}&state=abc&scope=read%20write&code_challenge=${challenge}&code_challenge_method=S256`,
    { redirect: "manual" },
  );
  assert(login.status === 302, `login status ${login.status}`);
  const location = login.headers.get("location");
  assert(location, "missing redirect");
  const redirected = new URL(location);
  assert(redirected.searchParams.get("state") === "abc", "state mismatch");
  const code = redirected.searchParams.get("code");
  assert(code, "missing code");

  const tokenResponse = await fetch(`${origin}/o/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: "jabref-desktop",
      code_verifier: verifier,
    }),
  });
  const tokens = await tokenResponse.json();
  assert(tokenResponse.ok && tokens.access_token && tokens.refresh_token, "token exchange failed");

  const refreshResponse = await fetch(`${origin}/o/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: tokens.refresh_token,
      client_id: "jabref-desktop",
    }),
  });
  const refreshed = await refreshResponse.json();
  assert(refreshResponse.ok && refreshed.access_token, "refresh failed");

  const bibtex = `@article{knuth1984,\n  title = {The TeXbook},\n  author = {Knuth, Donald E.},\n  year = {1984}\n}\n`;
  const push = await fetch(`${origin}/jabref/push/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${refreshed.access_token}`,
      "Content-Type": "application/x-bibtex",
    },
    body: bibtex,
  });
  const pushed = await push.json();
  assert(push.ok && pushed.entry_count === 1, "push failed");

  const pending = await (await fetch(`${origin}/jabref/pending`)).json();
  assert(pending.pendingJabrefImport?.entries?.[0]?.citationKey === "knuth1984", "pending missing");

  const complete = await fetch(`${origin}/jabref/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId: "project-1", citationKeys: ["knuth1984"] }),
  });
  const completed = await complete.json();
  assert(complete.ok && completed.success && completed.importedCount === 1, "complete failed");
  const library = readFileSync(join(projectPath, "library.bib"), "utf8");
  assert(library.includes("knuth1984"), "library was not updated");

  console.log("jabref bridge verification passed");
} finally {
  await new Promise((resolve) => started.server.close(resolve));
}
