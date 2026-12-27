import { persistentAtom } from "@nanostores/persistent";

export const DEFAULT_JABREF_PORT = "23119";

const STORAGE_KEY = "jabrefHttpPort:";

/** Integer TCP port JabRef's HTTP server can bind. */
export function parseJabRefPort(value: string): number | null {
  const trimmed = value.trim();
  if (!/^[0-9]+$/.test(trimmed)) {
    return null;
  }
  const port = Number(trimmed);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  return port;
}

/** Valid persisted port, or the JabRef default when storage is missing or invalid. */
export function resolveStoredPort(value: string | null | undefined): string {
  if (value == null) {
    return DEFAULT_JABREF_PORT;
  }
  const parsed = parseJabRefPort(value);
  return parsed === null ? DEFAULT_JABREF_PORT : String(parsed);
}

/**
 * Nanostores persistent atom backed by localStorage.
 * `@nanostores/persistent` skips storage when `localStorage` is missing or throws
 * (server-side rendering, privacy mode), and keeps the in-memory default.
 */
export const jabrefPortStore = persistentAtom<string>(STORAGE_KEY, DEFAULT_JABREF_PORT, {
  encode: (value) => resolveStoredPort(value),
  decode: (value) => resolveStoredPort(value),
});
