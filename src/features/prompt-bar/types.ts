// Prompt bar state types
export type PromptBarMode = 
  | 'closed'
  | 'editor'
  | 'search'
  | 'export'
  | 'doi'
  | 'isbn';

export interface PromptBarState {
  open: boolean;
  mode: PromptBarMode;
  query: string;
  loading: boolean;
  step: 1 | 2;
  isbn: string;
  doi: string;
}

// Search result types
export interface SearchResult {
  id: string;
  title: string;
  author: string;
  date: string;
  publisher: string;
  setStep: () => void;
}

export interface ArticleSearchResult extends SearchResult {
  journal: string;
  volume: string;
  pages: string;
  number: string;
  doi: string;
}

export interface BookSearchResult extends SearchResult {
  origDate: string;
  isbn: string;
}

// Component props
export interface PromptBarProps {
  className?: string;
}

export interface DialogContentProps {
  onClose: () => void;
}

export interface SearchResultsProps {
  results: (ArticleSearchResult | BookSearchResult)[];
  loading: boolean;
  onClose: () => void;
  onResultSelect: (result: ArticleSearchResult | BookSearchResult) => void;
}

// Action types
export interface AddEntryManuallyProps extends DialogContentProps {
  onSave?: (bibtex: string) => void;
}

export interface DOIEntryProps extends DialogContentProps {
  onSearch: (doi: string) => void;
}

export interface ISBNEntryProps extends DialogContentProps {
  onSearch: (isbn: string) => void;
}

