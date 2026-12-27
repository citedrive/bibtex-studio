import { EditorView  } from "@uiw/react-codemirror";

// Core BibTeX types
export interface BibTeXEntry {
  citationKey?: string;
  type?: string;
  entryType?: string;
  [key: string]: string | undefined;
}

export interface BibTeXData {
  data: {
    references: Array<{
      json: BibTeXEntry;
      citationKey: string;
      entryType: string; 
    }>;
  };
}

// Editor props and state
export interface BibTeXEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  gutters?: boolean;
  className?: string;
  theme?: ReturnType<typeof EditorView.theme>;
}

export interface BibTeXEditorHandle {
  getValue: () => string;
  setValue: (value: string) => void;
}

export interface BibTeXEntryEditorProps {
  bibtex: string;
  editorOpen: boolean;
  setEditorOpen: (open: boolean) => void;
  id: string | null;
}

export interface BibTeXCommandButtonsProps {
  value: string;
  setValue: (newValue: string) => void;
  getCurrentValue?: () => string;
}

export interface BibTeXHeaderProps {
  title: string;
  onClose: () => void;
  onFullscreenToggle: () => void;
  isFullscreen: boolean;
}

export interface BibTeXToolbarProps {
  value: string;
  setValue: (newValue: string) => void;
  getCurrentValue?: () => string;
  onSave: () => void;
  isSaving?: boolean;
}

// Processing options
export interface BibTeXProcessingOptions {
  curly?: boolean;
  wrap?: number;
  sort?: boolean;
  sortFields?: boolean;
  duplicates?: string[];
  merge?: string;
  escape?: boolean;
  generateKeys?: boolean;
}

// Editor modes
export type EditorMode = 'sidebar' | 'fullscreen' | 'modal';

// BibTeX processing results
export interface BibTeXProcessingResult {
  bibtex: string;
  warnings?: string[];
  errors?: string[];
} 