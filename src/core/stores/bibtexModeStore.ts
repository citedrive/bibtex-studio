import { persistentAtom } from "@nanostores/persistent";

export const bibtexModeStore = persistentAtom("bibtexMode:", true, {
  encode: (value: boolean) => value.toString(),
  decode: (value: string) => value === "true",
});
