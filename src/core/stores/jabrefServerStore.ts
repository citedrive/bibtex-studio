import { persistentAtom } from "@nanostores/persistent";
import { parseJabRefPort } from "./jabrefPortStore";

export const DEFAULT_BRIDGE_PORT = "23120";

const STORAGE_KEY = "jabrefBridgePort:";

export function resolveBridgePort(value: string | null | undefined): string {
  if (value == null) {
    return DEFAULT_BRIDGE_PORT;
  }
  const parsed = parseJabRefPort(value);
  return parsed === null ? DEFAULT_BRIDGE_PORT : String(parsed);
}

export const jabrefServerPortStore = persistentAtom<string>(
  STORAGE_KEY,
  DEFAULT_BRIDGE_PORT,
  {
    encode: (value) => resolveBridgePort(value),
    decode: (value) => resolveBridgePort(value),
  },
);
