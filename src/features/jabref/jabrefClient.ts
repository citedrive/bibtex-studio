export const CURRENT_LIBRARY_ID = "current";
export const DEMO_LIBRARY_ID = "demo";

const BIBTEX_CONTENT_TYPE = "application/x-bibtex;charset=UTF-8";
const CONFIRM_TIMEOUT_MS = 5000;
const CONFIRM_INTERVAL_MS = 300;

export class JabRefClientError extends Error {
  readonly code: "unreachable" | "no-gui" | "missing-feature" | "rejected" | "invalid-response";
  readonly status?: number;

  constructor(
    message: string,
    code: JabRefClientError["code"],
    status?: number,
  ) {
    super(message);
    this.name = "JabRefClientError";
    this.code = code;
    this.status = status;
  }
}

export type JabRefGroup = {
  name: string;
  path: string[];
};

export type LibraryOption = {
  value: string;
  label: string;
};

export type ImportConfirmation =
  | { state: "confirmed"; keys: string[] }
  | {
      state: "accepted";
      reason: "timeout" | "already-present" | "unverified";
      pendingKeys: string[];
    };

type LoopbackRequest = RequestInit & { targetAddressSpace?: "loopback" };

function origin(port: number): string {
  return `http://localhost:${port}`;
}

function unreachableError(port: number, error: unknown): JabRefClientError {
  if (error instanceof JabRefClientError) {
    return error;
  }
  const timedOut =
    error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
  const reason = timedOut ? "The request timed out." : "The browser or network blocked the request.";
  return new JabRefClientError(
    `${reason} Cannot reach JabRef at ${origin(port)}. Start JabRef on this computer and enable its HTTP server under Preferences → Network (default port 23119). If JabRef is already running, allow this site to access localhost.`,
    "unreachable",
  );
}

async function jabrefFetch(port: number, path: string, init: LoopbackRequest = {}): Promise<Response> {
  const request = {
    ...init,
    cache: "no-store",
    credentials: "omit",
    targetAddressSpace: "loopback",
    signal: init.signal ?? AbortSignal.timeout(8000),
  } as RequestInit;
  try {
    return await fetch(`${origin(port)}${path}`, request);
  } catch (error) {
    throw unreachableError(port, error);
  }
}

async function responseMessage(response: Response): Promise<string> {
  const text = (await response.text()).trim();
  if (!text) {
    return `JabRef returned HTTP ${response.status}.`;
  }
  try {
    const payload = JSON.parse(text) as { message?: unknown; error?: unknown };
    if (typeof payload.message === "string" && payload.message.trim()) {
      return payload.message.trim();
    }
    if (typeof payload.error === "string" && payload.error.trim()) {
      return payload.error.trim();
    }
  } catch {
    // JabRef often returns plain text or HTML for errors.
  }
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400);
}

function throwForStatus(response: Response, message: string): never {
  if (/only possible in gui mode/i.test(message)) {
    throw new JabRefClientError(
      "JabRef answered, but no GUI is connected. Open the JabRef application with its HTTP server enabled. The standalone server cannot import entries.",
      "no-gui",
      response.status,
    );
  }
  if (response.status === 404 || response.status === 405 || response.status === 501) {
    throw new JabRefClientError(
      "This JabRef build does not support that request. Import needs a current development build with POST /libraries/{id}/entries and GET /libraries/{id}/groups.",
      "missing-feature",
      response.status,
    );
  }
  throw new JabRefClientError(message, "rejected", response.status);
}

export function parseLibraries(payload: unknown): string[] {
  const list = Array.isArray(payload)
    ? payload
    : payload &&
        typeof payload === "object" &&
        Array.isArray((payload as { libraries?: unknown }).libraries)
      ? (payload as { libraries: unknown[] }).libraries
      : null;
  if (!list) {
    throw new JabRefClientError(
      "JabRef returned an unexpected library list.",
      "invalid-response",
    );
  }
  return list.flatMap((item) => {
    if (typeof item === "string" && item.trim()) {
      return [item];
    }
    if (item && typeof item === "object") {
      const record = item as { id?: unknown; path?: unknown };
      if (typeof record.id === "string" && record.id.trim()) {
        return [record.id];
      }
      if (typeof record.path === "string" && record.path.trim()) {
        return [record.path];
      }
    }
    return [];
  });
}

/** Dropdown options. The bundled `demo` library is omitted because import cannot target it. */
export function libraryChoices(ids: string[]): LibraryOption[] {
  const concrete = ids.filter((id) => id !== DEMO_LIBRARY_ID && id !== CURRENT_LIBRARY_ID);
  return [
    { value: CURRENT_LIBRARY_ID, label: "Current library" },
    ...concrete.map((id) => ({ value: id, label: id })),
  ];
}

/** Auto-select the only saved library, or `current` when none is open. */
export function defaultLibraryId(ids: string[]): string | null {
  const concrete = ids.filter((id) => id !== DEMO_LIBRARY_ID && id !== CURRENT_LIBRARY_ID);
  if (concrete.length === 1) {
    return concrete[0];
  }
  if (concrete.length === 0) {
    return CURRENT_LIBRARY_ID;
  }
  return null;
}

export function parseGroups(payload: unknown): JabRefGroup[] {
  if (!Array.isArray(payload)) {
    throw new JabRefClientError(
      "JabRef returned an unexpected group list.",
      "invalid-response",
    );
  }
  return payload.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }
    const record = item as { name?: unknown; path?: unknown };
    if (typeof record.name !== "string" || !record.name.trim()) {
      return [];
    }
    const path = Array.isArray(record.path)
      ? record.path.filter((part): part is string => typeof part === "string" && part !== "")
      : [];
    return [{ name: record.name, path: path.length > 0 ? path : [record.name] }];
  });
}

export function groupLabel(group: JabRefGroup): string {
  return group.path.join(" / ");
}

export function parseCitationKeys(payload: unknown): Set<string> {
  if (!Array.isArray(payload)) {
    return new Set();
  }
  const keys = new Set<string>();
  for (const item of payload) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const key = (item as { citationKey?: unknown }).citationKey;
    if (typeof key === "string" && key) {
      keys.add(key);
    }
  }
  return keys;
}

/** Any HTTP response means something is listening on the user's machine. */
export async function checkJabRefConnection(port: number): Promise<void> {
  await jabrefFetch(port, "/");
}

export async function loadJabRefLibraries(port: number): Promise<string[]> {
  const response = await jabrefFetch(port, "/libraries", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throwForStatus(response, await responseMessage(response));
  }
  return parseLibraries(await response.json());
}

export async function loadJabRefGroups(
  port: number,
  libraryId: string,
): Promise<{ groups: JabRefGroup[]; unavailable: boolean }> {
  const response = await jabrefFetch(
    port,
    `/libraries/${encodeURIComponent(libraryId)}/groups`,
    { headers: { Accept: "application/json" } },
  );
  if (response.status === 404 || response.status === 405 || response.status === 501) {
    return { groups: [], unavailable: true };
  }
  if (!response.ok) {
    throwForStatus(response, await responseMessage(response));
  }
  return { groups: parseGroups(await response.json()), unavailable: false };
}

async function listCitationKeys(port: number, libraryId: string): Promise<Set<string>> {
  const response = await jabrefFetch(
    port,
    `/libraries/${encodeURIComponent(libraryId)}`,
    { headers: { Accept: "application/json" } },
  );
  if (!response.ok) {
    throwForStatus(response, await responseMessage(response));
  }
  return parseCitationKeys(await response.json());
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

export async function importIntoJabRef(args: {
  port: number;
  libraryId: string;
  bibtex: string;
  group?: string;
  citationKeys: string[];
  onPhase?: (phase: "sending" | "confirming") => void;
}): Promise<ImportConfirmation> {
  const bibtex = args.bibtex.trim();
  if (!bibtex) {
    throw new JabRefClientError("There is no BibTeX to import.", "rejected");
  }

  args.onPhase?.("sending");
  let before: Set<string> | null = null;
  try {
    before = await listCitationKeys(args.port, args.libraryId);
  } catch {
    before = null;
  }

  const group = args.group?.trim();
  const query = group ? `?${new URLSearchParams({ group }).toString()}` : "";
  const response = await jabrefFetch(
    args.port,
    `/libraries/${encodeURIComponent(args.libraryId)}/entries${query}`,
    {
    method: "POST",
    headers: {
      Accept: "application/json, text/plain",
      "Content-Type": BIBTEX_CONTENT_TYPE,
    },
    body: bibtex,
  });

  if (!response.ok) {
    throwForStatus(response, await responseMessage(response));
  }

  const wanted = args.citationKeys.filter((key) => key);
  if (!before) {
    return { state: "accepted", reason: "unverified", pendingKeys: wanted };
  }

  const novel = wanted.filter((key) => !before.has(key));
  if (novel.length === 0) {
    return { state: "accepted", reason: "already-present", pendingKeys: wanted };
  }

  args.onPhase?.("confirming");
  const deadline = Date.now() + CONFIRM_TIMEOUT_MS;
  let seen = new Set<string>();
  while (Date.now() <= deadline) {
    try {
      seen = await listCitationKeys(args.port, args.libraryId);
    } catch {
      break;
    }
    if (novel.every((key) => seen.has(key))) {
      return { state: "confirmed", keys: novel };
    }
    await delay(CONFIRM_INTERVAL_MS);
  }

  return {
    state: "accepted",
    reason: "timeout",
    pendingKeys: novel.filter((key) => !seen.has(key)),
  };
}
