import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

const BROWSER_ROOT = "citedrive-browser";
const LEGACY_BROWSER_ROOT = "bibtex-studio-browser";

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function migrateLegacyBrowserStorage() {
  if (typeof localStorage === "undefined") return;
  if (localStorage.getItem(`${BROWSER_ROOT}:index`) !== null) return;
  const legacyIndex = localStorage.getItem(`${LEGACY_BROWSER_ROOT}:index`);
  if (legacyIndex === null) return;

  localStorage.setItem(`${BROWSER_ROOT}:index`, legacyIndex);
  const prefix = `${LEGACY_BROWSER_ROOT}:`;
  const legacyKeys: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(prefix) && key !== `${LEGACY_BROWSER_ROOT}:index`) {
      legacyKeys.push(key);
    }
  }
  for (const key of legacyKeys) {
    const value = localStorage.getItem(key);
    if (value !== null) {
      localStorage.setItem(`${BROWSER_ROOT}:${key.slice(prefix.length)}`, value);
    }
  }
}

function browserKey(path: string): string {
  migrateLegacyBrowserStorage();
  return `${BROWSER_ROOT}:${path}`;
}

function browserIndex(): string[] {
  migrateLegacyBrowserStorage();
  const raw = localStorage.getItem(`${BROWSER_ROOT}:index`);
  return raw ? (JSON.parse(raw) as string[]) : [];
}

function writeBrowserIndex(paths: string[]) {
  localStorage.setItem(`${BROWSER_ROOT}:index`, JSON.stringify(paths));
}

async function pickNativeFolder(): Promise<string | null> {
  const selected = await open({
    directory: true,
    multiple: false,
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickDirectory(): Promise<string | null> {
  if (isTauri()) {
    return pickNativeFolder();
  }
  const name = window.prompt("Parent folder name", "CiteDrive");
  return name?.trim() ? `browser://${name.trim()}` : null;
}

export async function pickProjectFolder(): Promise<string | null> {
  if (isTauri()) {
    return pickNativeFolder();
  }
  const path = window.prompt("Existing workspace folder", "browser://CiteDrive/Workspace");
  return path?.trim() || null;
}

export async function appDataDir(): Promise<string> {
  if (isTauri()) {
    return invoke<string>("app_data_dir");
  }
  return "browser://app-data";
}

export async function joinPath(...parts: string[]): Promise<string> {
  if (isTauri()) {
    return invoke<string>("join_path", { parts });
  }
  return parts
    .map((part, index) => (index === 0 ? part.replace(/\/$/, "") : part.replace(/^\/|\/$/g, "")))
    .join("/");
}

export type FileStat = {
  modifiedMs: number;
  size: number;
};

function browserMtimeKey(path: string): string {
  return `${browserKey(path)}:mtime`;
}

function touchBrowserMtime(path: string, modifiedMs = Date.now()) {
  localStorage.setItem(browserMtimeKey(path), String(modifiedMs));
}

function browserStamp(path: string, contents: string): FileStat {
  const stored = Number(localStorage.getItem(browserMtimeKey(path)));
  const modifiedMs = Number.isFinite(stored) && stored > 0 ? stored : Date.now();
  if (!(Number.isFinite(stored) && stored > 0)) {
    touchBrowserMtime(path, modifiedMs);
  }
  return { modifiedMs, size: contents.length };
}

export async function statFile(path: string): Promise<FileStat | null> {
  if (isTauri()) {
    try {
      const stat = await invoke<{ modified_ms: number; size: number }>("path_stat", { path });
      return { modifiedMs: stat.modified_ms, size: stat.size };
    } catch {
      return null;
    }
  }
  const value = localStorage.getItem(browserKey(path));
  return value === null ? null : browserStamp(path, value);
}

export async function exists(path: string): Promise<boolean> {
  if (isTauri()) {
    return invoke<boolean>("path_exists", { path });
  }
  if (localStorage.getItem(browserKey(path)) !== null) return true;
  return browserIndex().some((entry) => entry === path || entry.startsWith(`${path}/`));
}

export async function mkdir(path: string): Promise<void> {
  if (isTauri()) {
    await invoke("create_dir", { path });
    return;
  }
  const paths = browserIndex();
  if (!paths.includes(path)) {
    paths.push(path);
    writeBrowserIndex(paths);
  }
}

export async function readText(path: string): Promise<string> {
  if (isTauri()) {
    return invoke<string>("read_text", { path });
  }
  const value = localStorage.getItem(browserKey(path));
  if (value === null) {
    throw new Error(`File not found: ${path}`);
  }
  return value;
}

export async function writeText(path: string, contents: string): Promise<void> {
  if (isTauri()) {
    await invoke("write_text", { path, contents });
    return;
  }
  localStorage.setItem(browserKey(path), contents);
  touchBrowserMtime(path);
  const paths = browserIndex();
  if (!paths.includes(path)) {
    paths.push(path);
    writeBrowserIndex(paths);
  }
}

export async function removeFile(path: string): Promise<void> {
  if (isTauri()) {
    await invoke("remove_file", { path });
    return;
  }
  localStorage.removeItem(browserKey(path));
  localStorage.removeItem(browserMtimeKey(path));
  writeBrowserIndex(browserIndex().filter((entry) => entry !== path));
}

export async function renamePath(from: string, to: string): Promise<void> {
  if (isTauri()) {
    await invoke("rename_path", { from, to });
    return;
  }
  const prefix = `${from}/`;
  for (const entry of browserIndex()) {
    if (entry === from || entry.startsWith(prefix)) {
      const next = entry === from ? to : `${to}/${entry.slice(prefix.length)}`;
      const value = localStorage.getItem(browserKey(entry));
      if (value !== null) {
        localStorage.setItem(browserKey(next), value);
        localStorage.removeItem(browserKey(entry));
        const mtime = localStorage.getItem(browserMtimeKey(entry));
        if (mtime !== null) {
          localStorage.setItem(browserMtimeKey(next), mtime);
        }
        localStorage.removeItem(browserMtimeKey(entry));
      }
    }
  }
  writeBrowserIndex(
    browserIndex().map((entry) => {
      if (entry === from) return to;
      if (entry.startsWith(prefix)) return `${to}/${entry.slice(prefix.length)}`;
      return entry;
    }),
  );
}

export async function removeDir(path: string): Promise<void> {
  if (isTauri()) {
    await invoke("remove_dir", { path });
    return;
  }
  const prefix = `${path}/`;
  for (const entry of browserIndex()) {
    if (entry === path || entry.startsWith(prefix)) {
      localStorage.removeItem(browserKey(entry));
      localStorage.removeItem(browserMtimeKey(entry));
    }
  }
  writeBrowserIndex(browserIndex().filter((entry) => entry !== path && !entry.startsWith(prefix)));
}

export async function copyDir(from: string, to: string): Promise<void> {
  if (isTauri()) {
    await invoke("copy_dir", { from, to });
    return;
  }
  await mkdir(to);
  const prefix = `${from}/`;
  for (const entry of browserIndex()) {
    if (entry === from || entry.startsWith(prefix)) {
      const next = entry === from ? to : `${to}/${entry.slice(prefix.length)}`;
      const value = localStorage.getItem(browserKey(entry));
      if (value !== null) {
        await writeText(next, value);
      } else {
        await mkdir(next);
      }
    }
  }
}

export async function openFolder(path: string): Promise<void> {
  if (!isTauri()) {
    throw new Error("Opening a folder needs the desktop app.");
  }
  await invoke("open_path", { path });
}

export async function startWorkspaceWatch(
  path: string,
  onChange: () => void,
): Promise<() => void> {
  let timer: number | undefined;
  const schedule = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = undefined;
      onChange();
    }, 80);
  };

  if (!isTauri()) {
    const poll = window.setInterval(onChange, 1000);
    return () => {
      window.clearInterval(poll);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }

  let watchId: number;
  try {
    watchId = await invoke<number>("watch_workspace", { path });
  } catch {
    const poll = window.setInterval(onChange, 1000);
    return () => {
      window.clearInterval(poll);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }

  const { listen } = await import("@tauri-apps/api/event");
  const unlisten = await listen("workspace-changed", () => {
    schedule();
  });

  return () => {
    unlisten();
    if (timer !== undefined) window.clearTimeout(timer);
    void invoke("unwatch_workspace", { id: watchId });
  };
}

export async function readDir(path: string): Promise<string[]> {
  if (isTauri()) {
    return invoke<string[]>("read_dir", { path });
  }
  const prefix = `${path}/`;
  return browserIndex()
    .filter((entry) => entry.startsWith(prefix))
    .map((entry) => entry.slice(prefix.length).split("/")[0])
    .filter((name, index, all) => all.indexOf(name) === index);
}
