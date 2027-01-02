export type ProjectList = {
  id: string;
  name: string;
  index: number;
  referenceIds: string[];
};

export type ProjectReferenceMeta = {
  id: string;
  citationKey: string;
  created: string;
};

export type ProjectSnapshot = {
  id: string;
  name: string;
  created: string;
};

export type ProjectFile = {
  version: 1;
  id: string;
  name: string;
  created: string;
  modified: string;
  bibtexFile: "library.bib";
  lists: ProjectList[];
  references: ProjectReferenceMeta[];
  snapshots: ProjectSnapshot[];
};

export type LibraryEntry = {
  id: string;
  name: string;
  path: string;
  created: string;
  modified: string;
};

export type LibraryIndex = {
  version: 1;
  projects: LibraryEntry[];
};

export type WorkspaceFile = {
  version: 1;
  id: string;
  name: string;
  created: string;
};

export type WorkspacePointer = {
  path: string;
};

export type LoadedWorkspace = {
  path: string;
  meta: WorkspaceFile;
};

export type WorkspaceIssueReason =
  | "missing-folder"
  | "missing-file"
  | "invalid-file";

export type WorkspaceIssue = {
  path: string;
  reason: WorkspaceIssueReason;
};

export type LoadedReference = {
  id: string;
  citationKey: string;
  entryType: string;
  created: string;
  json: Record<string, string>;
};

export type LoadedProject = {
  path: string;
  meta: ProjectFile;
  bibtex: string;
  references: LoadedReference[];
};
