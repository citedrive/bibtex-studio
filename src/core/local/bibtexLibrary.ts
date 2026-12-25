import { parseBibTeX } from "../../features/bibtex-editor/utils/bibtexParser";
import { tidyBibTeXDocument } from "../../features/bibtex-editor/utils/bibtexProcessing";

export type ParsedLibraryEntry = {
  citationKey: string;
  entryType: string;
  fields: Record<string, string>;
  bibtex: string;
};

function splitEntries(bibtex: string): string[] {
  const entries: string[] = [];
  const source = bibtex.replace(/\r\n/g, "\n");
  let index = 0;

  while (index < source.length) {
    const start = source.indexOf("@", index);
    if (start === -1) break;

    let depth = 0;
    let end = start;
    let seenBrace = false;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (char === "{") {
        depth += 1;
        seenBrace = true;
      } else if (char === "}") {
        depth -= 1;
        if (seenBrace && depth === 0) {
          end += 1;
          break;
        }
      }
    }

    const chunk = source.slice(start, end).trim();
    if (chunk) entries.push(chunk);
    index = end;
  }

  return entries;
}

export function parseLibrary(bibtex: string): ParsedLibraryEntry[] {
  return splitEntries(bibtex)
    .map((chunk) => {
      const parsed = parseBibTeX(chunk);
      if (!parsed) return null;
      return {
        citationKey: parsed.citationKey,
        entryType: parsed.entryType,
        fields: parsed.fields,
        bibtex: chunk,
      };
    })
    .filter((entry): entry is ParsedLibraryEntry => entry !== null);
}

export function serializeLibrary(entries: ParsedLibraryEntry[]): string {
  const raw = entries
    .map((entry) => {
      const fields = Object.entries(entry.fields)
        .filter(([, value]) => value !== undefined && value !== "")
        .map(([key, value]) => `  ${key} = {${value}}`)
        .join(",\n");
      return `@${entry.entryType}{${entry.citationKey},\n${fields}\n}`;
    })
    .join("\n\n")
    .concat(entries.length ? "\n" : "");
  return tidyBibTeXDocument(raw);
}

export function decodeBibtexPayload(value: string): string {
  try {
    return decodeURIComponent(escape(window.atob(value)));
  } catch {
    return value;
  }
}
