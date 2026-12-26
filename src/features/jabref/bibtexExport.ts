import type { BibTeXEntry } from "../bibtex-editor/types";
import { jsonToBibtexString } from "../bibtex-editor/utils/bibtexParser";

export type ExportReference = {
  citationKey?: string | null;
  entryType?: string | null;
  json?: unknown;
};

const OMITTED_FIELDS = new Set([
  "citationkey",
  "entrytype",
  "id",
  "__typename",
  "groups",
]);

const BIBTEX_SPECIALS = new Set(["&", "%", "$", "#", "_"]);

/**
 * Escape BibTeX text specials inside a braced field.
 * Existing backslash escapes are left intact, and Unicode is preserved.
 */
export function escapeBibtexValue(value: string): string {
  let escaped = "";
  let index = 0;
  while (index < value.length) {
    const character = value[index];
    if (character === "\\") {
      escaped += character;
      index += 1;
      if (index < value.length) {
        escaped += value[index];
        index += 1;
      }
      continue;
    }
    if (BIBTEX_SPECIALS.has(character)) {
      escaped += `\\${character}`;
      index += 1;
      continue;
    }
    escaped += character;
    index += 1;
  }
  return escaped;
}

function asRecord(json: unknown): Record<string, unknown> {
  if (typeof json === "string") {
    try {
      return asRecord(JSON.parse(json));
    } catch {
      return {};
    }
  }
  if (json && typeof json === "object" && !Array.isArray(json)) {
    return json as Record<string, unknown>;
  }
  return {};
}

function asField(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value === "" ? undefined : value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  if (Array.isArray(value)) {
    const parts = value.filter((item): item is string => typeof item === "string" && item !== "");
    return parts.length > 0 ? parts.join(" and ") : undefined;
  }
  return undefined;
}

export function referenceFields(reference: ExportReference) {
  const json = asRecord(reference.json);
  const title = asField(json.title) ?? "Untitled";
  const author = asField(json.author) ?? "";
  const year = asField(json.year) ?? asField(json.date) ?? "";
  const citationKey = reference.citationKey?.trim() || "";
  return { title, author, year, citationKey };
}

export function referenceOptionLabel(reference: ExportReference): string {
  const fields = referenceFields(reference);
  return [fields.title, fields.author, fields.year, fields.citationKey || "no key"]
    .filter((part) => part !== "")
    .join(" · ");
}

export function referenceToBibtex(reference: ExportReference): string {
  const json = asRecord(reference.json);
  const jsonType = asField(json.type);
  const entryType = reference.entryType || asField(json.entryType) || jsonType || "misc";
  const citationKey = reference.citationKey || asField(json.citationKey) || "";
  const entry: BibTeXEntry = {
    citationKey,
    entryType,
  };

  for (const name of Object.keys(json).sort((left, right) => left.localeCompare(right))) {
    if (OMITTED_FIELDS.has(name.toLowerCase())) {
      continue;
    }
    if (name.toLowerCase() === "type" && jsonType?.toLowerCase() === entryType.toLowerCase()) {
      continue;
    }
    if (!/^[A-Za-z][\w:-]*$/.test(name)) {
      continue;
    }
    const raw = asField(json[name]);
    if (raw === undefined) {
      continue;
    }
    entry[name] = escapeBibtexValue(raw);
  }

  return jsonToBibtexString(entry);
}

export function referencesToBibtex(references: ExportReference[]): string {
  return references.map((reference) => referenceToBibtex(reference)).join("\n\n");
}
