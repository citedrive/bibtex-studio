import * as bibtexTidy from 'bibtex-tidy';
import type { BibTeXTidyOptions } from 'bibtex-tidy';

type TidyResult = {
  bibtex: string;
  warnings?: { message: string }[];
};

type TidyFn = (input: string, options?: BibTeXTidyOptions) => TidyResult;

type TidyModule = {
  tidy?: TidyFn;
  default?: TidyModule;
};

function getTidy(): TidyFn {
  const mod = bibtexTidy as TidyModule;
  const tidy = mod.tidy ?? mod.default?.tidy;
  if (!tidy) {
    throw new Error('bibtex-tidy could not be loaded.');
  }
  return tidy;
}

const tidy: TidyFn = (input, options) => getTidy()(input, options);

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
  options: BibTeXTidyOptions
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
 * Tidy a BibTeX document for storage. Keeps entry order and skips UI toasts.
 */
export const tidyBibTeXDocument = (entry: string): string => {
  if (!entry.trim()) return entry;
  try {
    return tidy(entry, { ...DEFAULT_FORMAT_OPTIONS, sort: false }).bibtex;
  } catch {
    return entry;
  }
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
  customOptions: Partial<BibTeXTidyOptions> = {}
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