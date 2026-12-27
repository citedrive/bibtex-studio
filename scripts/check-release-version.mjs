import { readFileSync } from "node:fs";

const tauriVersion = JSON.parse(
  readFileSync("src-tauri/tauri.conf.json", "utf8"),
).version;
const packageVersion = JSON.parse(readFileSync("package.json", "utf8")).version;
const cargoMatch = readFileSync("src-tauri/Cargo.toml", "utf8").match(
  /^version = "([^"]+)"/m,
);
const cargoVersion = cargoMatch?.[1];

if (packageVersion !== tauriVersion || cargoVersion !== tauriVersion) {
  console.error(
    `Version mismatch: tauri=${tauriVersion} package=${packageVersion} cargo=${cargoVersion}`,
  );
  process.exit(1);
}

const ref = process.env.GITHUB_REF ?? "";
if (ref.startsWith("refs/tags/")) {
  const tag = ref.slice("refs/tags/".length);
  if (tag !== `v${tauriVersion}`) {
    console.error(`Tag ${tag} does not match app version v${tauriVersion}`);
    process.exit(1);
  }
}

console.log(`App version ${tauriVersion}`);
