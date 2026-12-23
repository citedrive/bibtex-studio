import { tidy } from 'bibtex-tidy';

// Default processing options
const DEFAULT_FORMAT_OPTIONS = {
  curly: true,
  wrap: 82,
  sort: true,
  sortFields: true,
  escape: false,
} as const;

const DEFAULT_ESCAPE_OPTIONS = {
  escape: true,
} as const;

const DEFAULT_GENERATE_KEYS_OPTIONS = {
  generateKeys: true,
  escape: false,
} as const;

// Predefined key pattern templates
const AUTHOR_DATE_SHORTTITLE_TEMPLATE = '[auth][year][shorttitle]' as const;

/**
 * Process BibTeX with the given options
 */
export const processBibTeX = (
  entry: string,
  options: Parameters<typeof tidy>[1]
): string => {
  try {
    const result = tidy(entry, options);
    return result.bibtex;
  } catch (error) {
    window.alertToast('Error processing BibTeX:' + error, "error");
    return entry;
  }
};

/**
 * Format and tidy BibTeX entry
 */
export const formatBibTeX = (entry: string): string => {
  return processBibTeX(entry, DEFAULT_FORMAT_OPTIONS);
};

/**
 * Escape special characters in BibTeX
 */
export const escapeBibTeX = (entry: string): string => {
  return processBibTeX(entry, DEFAULT_ESCAPE_OPTIONS);
};

/**
 * Generate new citation keys
 */
export const generateKeys = (entry: string): string => {
  return processBibTeX(entry, DEFAULT_GENERATE_KEYS_OPTIONS);
};

/**
 * Generate citation keys using the Author–Date–ShortTitle template (all lowercase)
 * Example pattern: [auth:lower][year][shorttitle:lower]
 */
export const generateKeysAuthorDateShortTitle = (entry: string): string => {
  return processBibTeX(entry, { generateKeys: AUTHOR_DATE_SHORTTITLE_TEMPLATE, escape: false });
};

/**
 * Legacy function for backward compatibility
 */
export const tidyBibTeX = formatBibTeX;

/**
 * Advanced formatting with custom options
 */
export const formatBibTeXAdvanced = (
  entry: string,
  customOptions: Partial<Parameters<typeof tidy>[1]> = {}
): string => {
  const options = { ...DEFAULT_FORMAT_OPTIONS, ...customOptions };
  return processBibTeX(entry, options);
};

/**
 * Validate BibTeX syntax
 */
export const validateBibTeX = (entry: string): { isValid: boolean; warnings: string[] } => {
  try {
    const result = tidy(entry, { escape: false });
    return {
      isValid: true,
      warnings: result.warnings?.map(w => w.message) || [],
    };
  } catch (error) {
    return {
      isValid: false,
      warnings: [error instanceof Error ? error.message : 'Invalid BibTeX'],
    };
  }
}; 