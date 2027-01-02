import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PREVIEW_TAG = "preview";
const dryRun = process.argv.includes("--dry-run");
const repo = process.env.GITHUB_REPOSITORY ?? "citedrive/citedrive";

function gh(args, options = {}) {
  return execFileSync("gh", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
}

function parseVersion(tag) {
  const raw = tag.trim().replace(/^v/, "");
  const match = raw.match(
    /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/,
  );
  if (!match) return null;
  const pre = match[4]
    ? match[4].split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part))
    : null;
  return {
    raw,
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    pre,
  };
}

function compareVersions(left, right) {
  for (const key of ["major", "minor", "patch"]) {
    if (left[key] !== right[key]) return left[key] - right[key];
  }
  if (!left.pre && !right.pre) return 0;
  if (!left.pre) return 1;
  if (!right.pre) return -1;
  const length = Math.max(left.pre.length, right.pre.length);
  for (let index = 0; index < length; index += 1) {
    const a = left.pre[index];
    const b = right.pre[index];
    if (a === undefined) return -1;
    if (b === undefined) return 1;
    if (a === b) continue;
    if (typeof a === "number" && typeof b === "number") return a - b;
    if (typeof a === "number") return -1;
    if (typeof b === "number") return 1;
    return a < b ? -1 : 1;
  }
  return 0;
}

function listReleases() {
  const output = gh(["api", `repos/${repo}/releases?per_page=100`]);
  return JSON.parse(output);
}

function newestAppRelease(releases) {
  let newest = null;
  for (const release of releases) {
    if (release.draft || release.tag_name === PREVIEW_TAG) continue;
    const version = parseVersion(release.tag_name);
    if (!version) continue;
    const hasManifest = (release.assets ?? []).some(
      (asset) => asset.name === "latest.json",
    );
    if (!hasManifest) continue;
    if (!newest || compareVersions(version, newest.version) > 0) {
      newest = { release, version };
    }
  }
  return newest;
}

function previewNotes(release) {
  return [
    "This GitHub release hosts the CiteDrive preview updater manifest.",
    "",
    "GitHub excludes pre-releases from the Latest channel, so desktop preview builds read `latest.json` from this `preview` tag.",
    "",
    `Current app release: ${release.html_url}`,
    "",
    "Download the desktop installers from that app release. This preview release only carries the updater feed.",
  ].join("\n");
}

const newest = newestAppRelease(listReleases());
if (!newest) {
  console.error("No published app release with latest.json was found.");
  process.exit(1);
}

const workdir = mkdtempSync(join(tmpdir(), "citedrive-preview-"));
gh([
  "release",
  "download",
  newest.release.tag_name,
  "--repo",
  repo,
  "--pattern",
  "latest.json",
  "--dir",
  workdir,
  "--clobber",
]);

const manifestPath = join(workdir, "latest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (manifest.version !== newest.version.raw) {
  console.error(
    `latest.json version ${manifest.version} does not match ${newest.release.tag_name}`,
  );
  process.exit(1);
}

console.log(
  `Preview feed source: ${newest.release.tag_name} (${manifest.version})`,
);

if (dryRun) {
  console.log("Dry run: preview release was not changed.");
  process.exit(0);
}

const notes = previewNotes(newest.release);
const notesPath = join(workdir, "notes.md");
writeFileSync(notesPath, notes);

let previewExists = true;
try {
  gh(["release", "view", PREVIEW_TAG, "--repo", repo]);
} catch {
  previewExists = false;
}

if (!previewExists) {
  gh([
    "release",
    "create",
    PREVIEW_TAG,
    manifestPath,
    "--repo",
    repo,
    "--title",
    "CiteDrive preview updater",
    "--notes-file",
    notesPath,
    "--prerelease",
    "--latest=false",
  ]);
} else {
  gh([
    "release",
    "upload",
    PREVIEW_TAG,
    manifestPath,
    "--repo",
    repo,
    "--clobber",
  ]);
  gh([
    "release",
    "edit",
    PREVIEW_TAG,
    "--repo",
    repo,
    "--title",
    "CiteDrive preview updater",
    "--notes-file",
    notesPath,
    "--prerelease",
    "--latest=false",
  ]);
}

console.log(`Published ${PREVIEW_TAG}/latest.json for ${manifest.version}`);
