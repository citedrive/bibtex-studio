import { invoke } from "@tauri-apps/api/core";

import { appDataDir, exists, isTauri, joinPath, mkdir, readText, writeText } from "./storage";

export type OverleafMethod =
  | "upload"
  | "github-raw"
  | "overleaf-git"
  | "github-sync"
  | "tunnel";

export type OverleafProjectSettings = {
  method: OverleafMethod;
  githubOwner: string;
  githubRepo: string;
  githubBranch: string;
  githubPath: string;
  overleafCloneUrl: string;
  tunnelPublicUrl: string;
};

export type GithubStatus = {
  connected: boolean;
  login: string | null;
  source: string | null;
  client_id_configured: boolean;
};

export type GithubRepo = {
  owner: string;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
};

export type DeviceStart = {
  user_code: string;
  verification_uri: string;
  device_code: string;
  interval: number;
  expires_in: number;
};

export type PushResult = {
  pushed: boolean;
  unchanged: boolean;
  branch: string;
  path: string;
  raw_url: string | null;
  private: boolean;
};

export type TunnelStatus = {
  running: boolean;
  port: number | null;
  local_url: string | null;
  public_url: string | null;
  cloudflared: boolean;
};

type SettingsFile = {
  projects: Record<string, OverleafProjectSettings>;
};

export const DEFAULT_PROJECT_SETTINGS: OverleafProjectSettings = {
  method: "upload",
  githubOwner: "",
  githubRepo: "",
  githubBranch: "main",
  githubPath: "library.bib",
  overleafCloneUrl: "",
  tunnelPublicUrl: "",
};

async function preview<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/__overleaf${path}`, init);
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || "The Overleaf integration could not be updated.");
  }
  return payload;
}

async function settingsPath(): Promise<string> {
  return joinPath(await appDataDir(), "overleaf-settings.json");
}

export async function loadProjectSettings(projectId: string): Promise<OverleafProjectSettings> {
  const path = await settingsPath();
  if (!(await exists(path))) return { ...DEFAULT_PROJECT_SETTINGS };
  try {
    const parsed = JSON.parse(await readText(path)) as SettingsFile;
    return { ...DEFAULT_PROJECT_SETTINGS, ...(parsed.projects?.[projectId] ?? {}) };
  } catch {
    return { ...DEFAULT_PROJECT_SETTINGS };
  }
}

export async function saveProjectSettings(
  projectId: string,
  settings: OverleafProjectSettings,
): Promise<void> {
  const path = await settingsPath();
  let file: SettingsFile = { projects: {} };
  if (await exists(path)) {
    try {
      file = JSON.parse(await readText(path)) as SettingsFile;
    } catch {
      file = { projects: {} };
    }
  }
  file.projects = { ...(file.projects ?? {}), [projectId]: settings };
  await mkdir(await appDataDir());
  await writeText(path, `${JSON.stringify(file, null, 2)}\n`);
}

export async function githubStatus(): Promise<GithubStatus> {
  if (isTauri()) return invoke<GithubStatus>("github_status");
  return preview<GithubStatus>("/github/status");
}

export async function githubConnectCli(): Promise<GithubStatus> {
  if (isTauri()) return invoke<GithubStatus>("github_connect_cli");
  return preview<GithubStatus>("/github/connect-cli", { method: "POST" });
}

export async function githubConnectToken(token: string): Promise<GithubStatus> {
  if (isTauri()) return invoke<GithubStatus>("github_connect_token", { token });
  return preview<GithubStatus>("/github/connect-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
}

export async function githubDisconnect(): Promise<GithubStatus> {
  if (isTauri()) return invoke<GithubStatus>("github_disconnect");
  return preview<GithubStatus>("/github/disconnect", { method: "POST" });
}

export async function githubDeviceStart(): Promise<DeviceStart> {
  if (isTauri()) return invoke<DeviceStart>("github_device_start");
  return preview<DeviceStart>("/github/device/start", { method: "POST" });
}

export async function githubDevicePoll(deviceCode: string): Promise<{ status: string }> {
  if (isTauri()) return invoke<{ status: string }>("github_device_poll", { deviceCode });
  return preview<{ status: string }>("/github/device/poll", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ device_code: deviceCode }),
  });
}

export async function githubListRepos(): Promise<GithubRepo[]> {
  if (isTauri()) return invoke<GithubRepo[]>("github_list_repos");
  return preview<GithubRepo[]>("/github/repos");
}

export async function githubCreateRepo(name: string): Promise<GithubRepo> {
  if (isTauri()) return invoke<GithubRepo>("github_create_repo", { name });
  return preview<GithubRepo>("/github/repos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}

export async function githubPushBibliography(input: {
  projectId: string;
  owner: string;
  repo: string;
  branch: string;
  path: string;
  bibtex: string;
}): Promise<PushResult> {
  if (isTauri()) {
    return invoke<PushResult>("github_push_bibliography", {
      projectId: input.projectId,
      owner: input.owner,
      repo: input.repo,
      branch: input.branch,
      path: input.path,
      bibtex: input.bibtex,
    });
  }
  return preview<PushResult>("/github/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function overleafGitPush(input: {
  projectId: string;
  cloneUrl: string;
  token?: string;
  bibtex: string;
}): Promise<PushResult> {
  if (isTauri()) {
    return invoke<PushResult>("overleaf_git_push", {
      projectId: input.projectId,
      cloneUrl: input.cloneUrl,
      token: input.token ?? null,
      bibtex: input.bibtex,
    });
  }
  return preview<PushResult>("/git/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function tunnelStatus(): Promise<TunnelStatus> {
  if (isTauri()) return invoke<TunnelStatus>("overleaf_tunnel_status");
  return preview<TunnelStatus>("/tunnel/status");
}

export async function tunnelStart(bibtex: string, port = 23121): Promise<TunnelStatus> {
  if (isTauri()) return invoke<TunnelStatus>("overleaf_tunnel_start", { bibtex, port });
  return preview<TunnelStatus>("/tunnel/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bibtex, port }),
  });
}

export async function tunnelUpdate(bibtex: string): Promise<TunnelStatus> {
  if (isTauri()) return invoke<TunnelStatus>("overleaf_tunnel_update", { bibtex });
  return preview<TunnelStatus>("/tunnel/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bibtex }),
  });
}

export async function tunnelStop(): Promise<TunnelStatus> {
  if (isTauri()) return invoke<TunnelStatus>("overleaf_tunnel_stop");
  return preview<TunnelStatus>("/tunnel/stop", { method: "POST" });
}

export function rawGithubUrl(owner: string, repo: string, branch: string, filePath: string): string {
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
}
