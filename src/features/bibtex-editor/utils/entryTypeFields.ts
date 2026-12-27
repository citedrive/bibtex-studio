/**
 * Field definitions for different BibTeX/BibLaTeX entry types
 * Based on standard BibTeX/BibLaTeX specifications
 */

interface FieldDefinition {
  name: string;
  required: boolean;
  description?: string;
}

export const ENTRY_TYPE_FIELDS: Record<string, FieldDefinition[]> = {
  // BibTeX standard types
  article: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'journal', required: true },
    { name: 'year', required: true },
    { name: 'volume', required: false },
    { name: 'number', required: false },
    { name: 'pages', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  book: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'publisher', required: true },
    { name: 'year', required: true },
    { name: 'volume', required: false },
    { name: 'number', required: false },
    { name: 'series', required: false },
    { name: 'address', required: false },
    { name: 'edition', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
    { name: 'isbn', required: false },
  ],
  inproceedings: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'booktitle', required: true },
    { name: 'year', required: true },
    { name: 'volume', required: false },
    { name: 'number', required: false },
    { name: 'series', required: false },
    { name: 'pages', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'organization', required: false },
    { name: 'publisher', required: false },
    { name: 'note', required: false },
  ],
  inbook: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'chapter', required: false },
    { name: 'pages', required: false },
    { name: 'publisher', required: true },
    { name: 'year', required: true },
    { name: 'volume', required: false },
    { name: 'number', required: false },
    { name: 'series', required: false },
    { name: 'type', required: false },
    { name: 'address', required: false },
    { name: 'edition', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  booklet: [
    { name: 'title', required: true },
    { name: 'author', required: false },
    { name: 'howpublished', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'year', required: false },
    { name: 'note', required: false },
  ],
  conference: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'booktitle', required: true },
    { name: 'year', required: true },
    { name: 'pages', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  incollection: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'booktitle', required: true },
    { name: 'publisher', required: false },
    { name: 'year', required: true },
    { name: 'editor', required: false },
    { name: 'volume', required: false },
    { name: 'number', required: false },
    { name: 'series', required: false },
    { name: 'type', required: false },
    { name: 'chapter', required: false },
    { name: 'pages', required: false },
    { name: 'address', required: false },
    { name: 'edition', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  manual: [
    { name: 'title', required: true },
    { name: 'author', required: false },
    { name: 'organization', required: false },
    { name: 'address', required: false },
    { name: 'edition', required: false },
    { name: 'month', required: false },
    { name: 'year', required: false },
    { name: 'note', required: false },
  ],
  mastersthesis: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'school', required: true },
    { name: 'year', required: true },
    { name: 'type', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  misc: [
    { name: 'author', required: false },
    { name: 'title', required: false },
    { name: 'howpublished', required: false },
    { name: 'month', required: false },
    { name: 'year', required: false },
    { name: 'note', required: false },
  ],
  phdthesis: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'school', required: true },
    { name: 'year', required: true },
    { name: 'type', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  proceedings: [
    { name: 'title', required: true },
    { name: 'year', required: true },
    { name: 'editor', required: false },
    { name: 'volume', required: false },
    { name: 'number', required: false },
    { name: 'series', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'publisher', required: false },
    { name: 'organization', required: false },
    { name: 'note', required: false },
  ],
  techreport: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'institution', required: true },
    { name: 'year', required: true },
    { name: 'type', required: false },
    { name: 'number', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  unpublished: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'note', required: true },
    { name: 'month', required: false },
    { name: 'year', required: false },
  ],
  
  // BibLaTeX specific types
  online: [
    { name: 'author', required: false },
    { name: 'title', required: true },
    { name: 'url', required: false },
    { name: 'urldate', required: false },
    { name: 'year', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  collection: [
    { name: 'editor', required: true },
    { name: 'title', required: true },
    { name: 'year', required: true },
    { name: 'publisher', required: false },
    { name: 'volume', required: false },
    { name: 'number', required: false },
    { name: 'series', required: false },
    { name: 'address', required: false },
    { name: 'edition', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  inreference: [
    { name: 'author', required: false },
    { name: 'title', required: true },
    { name: 'booktitle', required: false },
    { name: 'year', required: false },
    { name: 'editor', required: false },
    { name: 'publisher', required: false },
    { name: 'volume', required: false },
    { name: 'number', required: false },
    { name: 'pages', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  mvbook: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'publisher', required: true },
    { name: 'year', required: true },
    { name: 'volumes', required: false },
    { name: 'series', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  mvcollection: [
    { name: 'editor', required: true },
    { name: 'title', required: true },
    { name: 'year', required: true },
    { name: 'publisher', required: false },
    { name: 'volumes', required: false },
    { name: 'series', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  mvreference: [
    { name: 'editor', required: true },
    { name: 'title', required: true },
    { name: 'year', required: true },
    { name: 'publisher', required: false },
    { name: 'volumes', required: false },
    { name: 'series', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  patent: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'year', required: true },
    { name: 'type', required: false },
    { name: 'number', required: false },
    { name: 'location', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  report: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'institution', required: true },
    { name: 'year', required: true },
    { name: 'type', required: false },
    { name: 'number', required: false },
    { name: 'address', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  set: [
    { name: 'entryset', required: true },
    { name: 'crossref', required: false },
  ],
  software: [
    { name: 'author', required: false },
    { name: 'title', required: true },
    { name: 'url', required: false },
    { name: 'version', required: false },
    { name: 'year', required: false },
    { name: 'month', required: false },
    { name: 'note', required: false },
  ],
  dataset: [
    { name: 'author', required: true },
    { name: 'title', required: true },
    { name: 'year', required: true },
    { name: 'url', required: false },
    { name: 'doi', required: false },
    { name: 'note', required: false },
  ],
};

/**
 * Get the fields for a specific entry type
 */
export function getFieldsForEntryType(entryType: string): FieldDefinition[] {
  return ENTRY_TYPE_FIELDS[entryType.toLowerCase()] || [];
}

/**
 * Get field names (without required/description info)
 */
export function getFieldNamesForEntryType(entryType: string): string[] {
  const fields = getFieldsForEntryType(entryType);
  return fields.map(f => f.name);
}

/**
 * Get required field names for an entry type
 */
export function getRequiredFields(entryType: string): string[] {
  const fields = getFieldsForEntryType(entryType);
  return fields.filter(f => f.required).map(f => f.name);
}

/**
 * Check if a field is required for an entry type
 */
export function isFieldRequired(entryType: string, fieldName: string): boolean {
  const fields = getFieldsForEntryType(entryType);
  const field = fields.find(f => f.name === fieldName);
  return field?.required || false;
}

