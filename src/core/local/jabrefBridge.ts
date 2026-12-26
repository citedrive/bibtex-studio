import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./storage";
import { listProjects } from "./store";
import { parseJabRefPort } from "../stores/jabrefPortStore";
import { resolveBridgePort } from "../stores/jabrefServerStore";

export type JabRefServerStatus = {
  running: boolean;
  port: number | null;
  origin: string | null;
};

async function control(path: string, init?: RequestInit): Promise<JabRefServerStatus> {
  const response = await fetch(`/__jabref${path}`, init);
  const payload = (await response.json()) as JabRefServerStatus & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || "The local JabRef server could not be updated.");
  }
  return {
    running: Boolean(payload.running),
    port: payload.port ?? null,
    origin: payload.origin ?? null,
  };
}

export async function jabrefServerStatus(): Promise<JabRefServerStatus> {
  if (isTauri()) {
    return invoke<JabRefServerStatus>("jabref_server_status");
  }
  return control("/status");
}

export async function startJabRefServer(portValue: string): Promise<JabRefServerStatus> {
  const port = parseJabRefPort(resolveBridgePort(portValue));
  if (port === null) {
    throw new Error("Enter an integer port from 1 to 65535.");
  }
  const status = isTauri()
    ? await invoke<JabRefServerStatus>("jabref_server_start", { port })
    : await control("/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ port }),
      });
  await syncJabRefWorkspace(status.origin);
  return status;
}

export async function stopJabRefServer(): Promise<JabRefServerStatus> {
  if (isTauri()) {
    return invoke<JabRefServerStatus>("jabref_server_stop");
  }
  return control("/stop", { method: "POST" });
}

export async function syncJabRefWorkspace(origin?: string | null): Promise<void> {
  const status = origin ? { origin } : await jabrefServerStatus();
  if (!status.origin) return;
  try {
    const projects = await listProjects();
    await fetch(`${status.origin}jabref/workspace`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projects: projects.map((project) => ({
          id: project.meta.id,
          name: project.meta.name,
          path: project.path,
        })),
      }),
    });
  } catch {
    // The bridge can run before a workspace is ready.
  }
}

export async function fetchPendingImport(origin: string) {
  const response = await fetch(`${origin}jabref/pending`);
  if (!response.ok) {
    throw new Error("Could not load the pending JabRef upload.");
  }
  return (await response.json()) as {
    pendingJabrefImport: {
      id: string;
      created: string;
      entries: {
        citationKey: string;
        entryType: string;
        title: string;
        author: string;
        year: string;
      }[];
    } | null;
  };
}

export async function completePendingImport(
  origin: string,
  projectId: string,
  citationKeys: string[],
) {
  const response = await fetch(`${origin}jabref/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, citationKeys }),
  });
  return (await response.json()) as {
    success: boolean;
    errors?: string[];
    importedCount: number;
    projectId?: string;
    projectName?: string;
    wroteDisk?: boolean;
    bibtex?: string;
  };
}
