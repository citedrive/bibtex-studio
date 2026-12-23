// Main exports for the bibtex-editor feature
export { BibtexEntryEditor } from './components/BibtexEntryEditor';
export { default as BibTeXCommandButtons } from './components/BibTeXCommandButtons';
export { default as BibTeXEditor } from './components/BibTeXEditor';
export { default as BibTeXFormEditor } from './components/BibTeXFormEditor';
export { default as BibTeXHeader } from './components/BibTeXHeader';
export { default as BibTeXToolbar } from './components/BibTeXToolbar';

// Utilities
export { jsonToBibtex } from './utils/jsonToBibtex';
export { 
  processBibTeX,
  tidyBibTeX, 
  formatBibTeX, 
  escapeBibTeX, 
  generateKeys,
  formatBibTeXAdvanced,
  validateBibTeX 
} from './utils/bibtexProcessing';
export {
  parseBibTeX,
  bibtexToJson,
  jsonToBibtexString,
  getEntryType,
  getCitationKey,
  getBibTeXFieldNames,
} from './utils/bibtexParser';

// Hooks
export { useBibTeXEditor } from './hooks/useBibTeXEditor';

// Types
export type { 
  BibTeXEntry, 
  BibTeXData,
  BibTeXEditorProps, 
  BibTeXEntryEditorProps,
  BibTeXCommandButtonsProps,
  BibTeXHeaderProps,
  BibTeXToolbarProps,
  BibTeXProcessingOptions,
  EditorMode,
  BibTeXProcessingResult
} from './types'; 