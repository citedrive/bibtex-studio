import type { BibTeXEntry } from '../types';

interface ParsedBibTeX {
  entryType: string;
  citationKey: string;
  fields: Record<string, string>;
}

/**
 * Parse BibTeX string into structured data
 */
export function parseBibTeX(bibtex: string): ParsedBibTeX | null {
  if (!bibtex.trim()) return null;

  // Remove comments
  const cleaned = bibtex.replace(/%[^\n]*\n?/g, '');

  // Match @type{key, ... }
  const entryMatch = cleaned.match(/@(\w+)\{([^,]+),?\s*([\s\S]*)\}/);
  if (!entryMatch) return null;

  const [, entryType, citationKey, fieldsString] = entryMatch;

  // Parse fields
  const fields: Record<string, string> = {};
  
  if (fieldsString) {
    // More robust field parsing that handles nested braces
    const parseFields = (str: string) => {
      let i = 0;
      const result: Record<string, string> = {};
      
      while (i < str.length) {
        // Skip whitespace and commas
        while (i < str.length && (/\s|,/.test(str[i]))) i++;
        if (i >= str.length) break;
        
        // Extract field name
        const nameStart = i;
        while (i < str.length && /\w/.test(str[i])) i++;
        const fieldName = str.slice(nameStart, i);
        
        if (!fieldName) break;
        
        // Skip whitespace
        while (i < str.length && /\s/.test(str[i])) i++;
        
        // Expect =
        if (str[i] === '=') {
          i++;
          // Skip whitespace
          while (i < str.length && /\s/.test(str[i])) i++;
          
          // Expect {
          if (str[i] === '{') {
            i++;
            // Parse value with balanced braces
            let braceCount = 1;
            const valueStart = i;
            
            while (i < str.length && braceCount > 0) {
              if (str[i] === '{') braceCount++;
              else if (str[i] === '}') braceCount--;
              i++;
            }
            
            const value = str.slice(valueStart, i - 1);
            result[fieldName] = value;
          }
        }
      }
      
      return result;
    };
    
    Object.assign(fields, parseFields(fieldsString));
  }

  return {
    entryType: entryType.trim(),
    citationKey: citationKey.trim(),
    fields,
  };
}

/**
 * Convert BibTeX string to BibTeXEntry JSON format
 */
export function bibtexToJson(bibtex: string): BibTeXEntry | null {
  const parsed = parseBibTeX(bibtex);
  if (!parsed) return null;

  return {
    citationKey: parsed.citationKey,
    entryType: parsed.entryType,
    ...parsed.fields,
  };
}

/**
 * Convert BibTeXEntry JSON back to BibTeX string
 */
export function jsonToBibtexString(entry: BibTeXEntry): string {
  const { citationKey, entryType, ...fields } = entry;
  
  if (!entryType) {
    throw new Error('Entry type is required');
  }

  const key = citationKey || 'MISSING_KEY';
  
  const fieldStrings = Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `  ${key} = {${value}}`)
    .join(',\n');

  return `@${entryType}{${key},\n${fieldStrings}\n}`;
}

/**
 * Extract entry type from BibTeX string
 */
export function getEntryType(bibtex: string): string | null {
  const match = bibtex.match(/@(\w+)\{/);
  return match ? match[1] : null;
}

/**
 * Extract citation key from BibTeX string
 */
export function getCitationKey(bibtex: string): string | null {
  const match = bibtex.match(/@\w+\{([^,]+),?/);
  return match ? match[1].trim() : null;
}

/**
 * Parse BibTeX and return field names
 */
export function getBibTeXFieldNames(bibtex: string): string[] {
  if (!bibtex) return [];
  
  const fields = new Set<string>();
  
  // Match field = {value} patterns
  const fieldRegex = /(\w+)\s*=\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g;
  let match;
  
  while ((match = fieldRegex.exec(bibtex)) !== null) {
    const [, key] = match;
    fields.add(key);
  }
  
  return Array.from(fields);
}
