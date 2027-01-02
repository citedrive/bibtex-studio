import { atom } from "nanostores";
import { parseLibrary, serializeLibrary, type ParsedLibraryEntry } from "./bibtexLibrary";
import {
  appDataDir,
  copyDir,
  exists,
  joinPath,
  mkdir,
  pickDirectory,
  pickProjectFolder,
  readDir,
  readText,
  removeDir,
  statFile,
  writeText,
  type FileStat,
} from "./storage";
import type {
  LibraryIndex,
  LoadedProject,
  LoadedReference,
  LoadedWorkspace,
  ProjectFile,
  ProjectSnapshot,
  WorkspaceFile,
  WorkspaceIssue,
  WorkspacePointer,
} from "./types";

export const libraryRevision = atom(0);
export const workspaceRevision = atom(0);
export const workspaceSetupRequested = atom(false);
export const workspaceIssue = atom<WorkspaceIssue | null>(null);

let currentWorkspace: LoadedWorkspace | null = null;

type ProjectStamp = {
  json: FileStat;
  bib: FileStat | null;
};

type CachedProject = {
  project: LoadedProject;
  stamp: ProjectStamp;
};

const projectCache = new Map<string, CachedProject>();
const projectPathByIdCache = new Map<string, string>();
const projectLoads = new Map<string, Promise<LoadedProject>>();

function stampsEqual(left: ProjectStamp, right: ProjectStamp): boolean {
  const bibEqual =
    left.bib === null && right.bib === null
      ? true
      : Boolean(
          left.bib &&
            right.bib &&
            left.bib.modifiedMs === right.bib.modifiedMs &&
            left.bib.size === right.bib.size,
        );
  return (
    left.json.modifiedMs === right.json.modifiedMs &&
    left.json.size === right.json.size &&
    bibEqual
  );
}

async function readProjectStamp(path: string): Promise<ProjectStamp | null> {
  const json = await statFile(await joinPath(path, "project.json"));
  if (!json) return null;
  const bib = await statFile(await joinPath(path, "library.bib"));
  return { json, bib };
}

function rememberCachedProject(project: LoadedProject, stamp: ProjectStamp) {
  projectCache.set(project.path, { project, stamp });
  projectPathByIdCache.set(project.meta.id, project.path);
}

function forgetCachedProject(path: string, id?: string) {
  const cached = projectCache.get(path);
  projectCache.delete(path);
  projectLoads.delete(path);
  const projectId = id ?? cached?.project.meta.id;
  if (projectId && projectPathByIdCache.get(projectId) === path) {
    projectPathByIdCache.delete(projectId);
  }
}

function clearProjectCache() {
  projectCache.clear();
  projectPathByIdCache.clear();
  projectLoads.clear();
}

function bump() {
  libraryRevision.set(libraryRevision.get() + 1);
}

export function refreshLibrary() {
  clearProjectCache();
  bump();
}

function bumpWorkspace() {
  workspaceRevision.set(workspaceRevision.get() + 1);
  bump();
}

function nowIso(): string {
  return new Date().toISOString();
}

function newId(): string {
  return crypto.randomUUID();
}

function emptyProject(id: string, name: string): ProjectFile {
  const created = nowIso();
  return {
    version: 1,
    id,
    name,
    created,
    modified: created,
    bibtexFile: "library.bib",
    lists: [],
    references: [],
    snapshots: [],
  };
}

async function libraryIndexPath(): Promise<string> {
  const root = await appDataDir();
  await mkdir(root);
  return joinPath(root, "library.json");
}

async function workspacePointerPath(): Promise<string> {
  const root = await appDataDir();
  await mkdir(root);
  return joinPath(root, "workspace-pointer.json");
}

async function readWorkspacePointer(): Promise<string | null> {
  const path = await workspacePointerPath();
  if (!(await exists(path))) return null;
  try {
    const pointer = JSON.parse(await readText(path)) as WorkspacePointer;
    return pointer.path?.trim() || null;
  } catch {
    return null;
  }
}

async function writeWorkspacePointer(workspacePath: string): Promise<void> {
  await writeText(
    await workspacePointerPath(),
    `${JSON.stringify({ path: workspacePath }, null, 2)}\n`,
  );
}

function isWorkspaceFile(value: unknown): value is WorkspaceFile {
  if (!value || typeof value !== "object") return false;
  const file = value as WorkspaceFile;
  return file.version === 1 && Boolean(file.id) && Boolean(file.name);
}

export function getWorkspace(): LoadedWorkspace | null {
  return currentWorkspace;
}

export async function diagnoseWorkspace(path: string): Promise<WorkspaceIssue | null> {
  if (!(await exists(path))) {
    return { path, reason: "missing-folder" };
  }
  const filePath = await joinPath(path, "workspace.json");
  if (!(await exists(filePath))) {
    return { path, reason: "missing-file" };
  }
  try {
    const meta = JSON.parse(await readText(filePath)) as unknown;
    if (!isWorkspaceFile(meta)) {
      return { path, reason: "invalid-file" };
    }
  } catch {
    return { path, reason: "invalid-file" };
  }
  return null;
}

export function workspaceIssueMessage(issue: WorkspaceIssue): string {
  if (issue.reason === "missing-folder") {
    return "The saved workspace folder is missing. It may have been moved, renamed, or deleted. Open the folder at its current location, or create a new workspace.";
  }
  if (issue.reason === "missing-file") {
    return "This workspace folder is missing workspace.json. Restore that file, then open the folder again. Project folders in this directory are unchanged.";
  }
  return "workspace.json is not valid. Open a workspace folder that contains a valid workspace.json.";
}

async function clearLoadedWorkspace(issue: WorkspaceIssue | null): Promise<void> {
  const hadWorkspace = Boolean(currentWorkspace);
  currentWorkspace = null;
  clearProjectCache();
  workspaceIssue.set(issue);
  if (hadWorkspace) {
    bumpWorkspace();
  }
}

export async function readWorkspace(path: string): Promise<LoadedWorkspace> {
  const issue = await diagnoseWorkspace(path);
  if (issue?.reason === "missing-folder" || issue?.reason === "missing-file") {
    throw new Error("This folder is not a CiteDrive workspace. workspace.json is missing.");
  }
  if (issue?.reason === "invalid-file") {
    throw new Error("This workspace file is not valid.");
  }
  const filePath = await joinPath(path, "workspace.json");
  const meta = JSON.parse(await readText(filePath)) as unknown;
  if (!isWorkspaceFile(meta)) {
    throw new Error("This workspace file is not valid.");
  }
  return { path, meta };
}

async function persistWorkspace(workspace: LoadedWorkspace): Promise<LoadedWorkspace> {
  if (currentWorkspace?.path !== workspace.path) {
    clearProjectCache();
  }
  currentWorkspace = workspace;
  await writeWorkspacePointer(workspace.path);
  workspaceIssue.set(null);
  workspaceSetupRequested.set(false);
  bumpWorkspace();
  return workspace;
}

export async function syncWorkspaceFromDisk(): Promise<LoadedWorkspace | null> {
  const path = currentWorkspace?.path ?? (await readWorkspacePointer());
  if (!path) {
    return currentWorkspace;
  }

  const issue = await diagnoseWorkspace(path);
  if (issue) {
    await clearLoadedWorkspace(issue);
    return null;
  }

  try {
    const workspace = await readWorkspace(path);
    const changed =
      !currentWorkspace ||
      currentWorkspace.path !== workspace.path ||
      currentWorkspace.meta.id !== workspace.meta.id ||
      currentWorkspace.meta.name !== workspace.meta.name;
    currentWorkspace = workspace;
    workspaceIssue.set(null);
    if (changed) {
      bumpWorkspace();
    } else {
      refreshLibrary();
    }
    return workspace;
  } catch {
    await clearLoadedWorkspace(await diagnoseWorkspace(path));
    return null;
  }
}

export async function loadConfiguredWorkspace(): Promise<LoadedWorkspace | null> {
  const path = await readWorkspacePointer();
  if (!path) {
    currentWorkspace = null;
    clearProjectCache();
    workspaceIssue.set(null);
    return null;
  }
  try {
    const workspace = await readWorkspace(path);
    if (currentWorkspace?.path !== workspace.path) {
      clearProjectCache();
    }
    currentWorkspace = workspace;
    workspaceIssue.set(null);
    return workspace;
  } catch {
    await clearLoadedWorkspace(await diagnoseWorkspace(path));
    return null;
  }
}

export async function createWorkspace(name: string): Promise<LoadedWorkspace> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Enter a workspace name.");
  }
  const parent = await pickDirectory();
  if (!parent) {
    throw new Error("Workspace creation was cancelled.");
  }
  const path = await joinPath(parent, slugName(trimmed));
  if (await exists(path)) {
    throw new Error("A folder with that workspace name already exists.");
  }
  await mkdir(path);
  const meta: WorkspaceFile = {
    version: 1,
    id: newId(),
    name: trimmed,
    created: nowIso(),
  };
  await writeText(await joinPath(path, "workspace.json"), `${JSON.stringify(meta, null, 2)}\n`);
  return persistWorkspace({ path, meta });
}

export async function openWorkspace(): Promise<LoadedWorkspace | null> {
  const path = await pickProjectFolder();
  if (!path) return null;
  return persistWorkspace(await readWorkspace(path));
}

async function requireWorkspace(): Promise<LoadedWorkspace> {
  const path = currentWorkspace?.path ?? (await readWorkspacePointer());
  if (!path) {
    throw new Error("No workspace is configured.");
  }
  try {
    const workspace = await readWorkspace(path);
    if (currentWorkspace?.path !== workspace.path) {
      clearProjectCache();
    }
    currentWorkspace = workspace;
    workspaceIssue.set(null);
    return workspace;
  } catch (error) {
    await clearLoadedWorkspace(await diagnoseWorkspace(path));
    throw error instanceof Error ? error : new Error(String(error));
  }
}

async function requireProjectFolder(path: string): Promise<void> {
  if (!(await exists(path))) {
    throw new Error("This project folder is missing.");
  }
}

async function readLibraryIndex(): Promise<LibraryIndex> {
  const path = await libraryIndexPath();
  if (!(await exists(path))) {
    return { version: 1, projects: [] };
  }
  return JSON.parse(await readText(path)) as LibraryIndex;
}

async function writeLibraryIndex(index: LibraryIndex): Promise<void> {
  await writeText(await libraryIndexPath(), `${JSON.stringify(index, null, 2)}\n`);
}

async function rememberProject(project: LoadedProject): Promise<void> {
  const index = await readLibraryIndex();
  const next = index.projects.filter((entry) => entry.id !== project.meta.id);
  next.unshift({
    id: project.meta.id,
    name: project.meta.name,
    path: project.path,
    created: project.meta.created,
    modified: project.meta.modified,
  });
  await writeLibraryIndex({ version: 1, projects: next });
}

async function forgetProject(id: string): Promise<void> {
  const index = await readLibraryIndex();
  await writeLibraryIndex({
    version: 1,
    projects: index.projects.filter((entry) => entry.id !== id),
  });
}

function mergeReferences(meta: ProjectFile, bibtex: string): LoadedReference[] {
  const parsed = parseLibrary(bibtex);
  const byKey = new Map(parsed.map((entry) => [entry.citationKey, entry]));
  const used = new Set<string>();
  const references: LoadedReference[] = [];

  for (const item of meta.references) {
    const entry = byKey.get(item.citationKey);
    if (!entry) continue;
    used.add(item.citationKey);
    references.push({
      id: item.id,
      citationKey: entry.citationKey,
      entryType: entry.entryType,
      created: item.created,
      json: entry.fields,
    });
  }

  for (const entry of parsed) {
    if (used.has(entry.citationKey)) continue;
    references.push({
      id: newId(),
      citationKey: entry.citationKey,
      entryType: entry.entryType,
      created: nowIso(),
      json: entry.fields,
    });
  }

  return references;
}

function toParsed(reference: LoadedReference): ParsedLibraryEntry {
  return {
    citationKey: reference.citationKey,
    entryType: reference.entryType,
    fields: reference.json,
    bibtex: "",
  };
}

async function writeProject(project: LoadedProject): Promise<LoadedProject> {
  const bibtex = serializeLibrary(project.references.map(toParsed));
  const meta: ProjectFile = {
    ...project.meta,
    modified: nowIso(),
    references: project.references.map((reference) => ({
      id: reference.id,
      citationKey: reference.citationKey,
      created: reference.created,
    })),
  };
  try {
    await requireProjectFolder(project.path);
    await writeText(await joinPath(project.path, "project.json"), `${JSON.stringify(meta, null, 2)}\n`);
    await writeText(await joinPath(project.path, "library.bib"), bibtex);
  } catch (error) {
    forgetCachedProject(project.path, project.meta.id);
    throw error;
  }
  const loaded = { ...project, meta, bibtex };
  const stamp = await readProjectStamp(project.path);
  if (stamp) {
    rememberCachedProject(loaded, stamp);
  } else {
    forgetCachedProject(project.path, project.meta.id);
  }
  await rememberProject(loaded);
  bump();
  return loaded;
}

async function readProjectFromDisk(path: string): Promise<LoadedProject> {
  const jsonPath = await joinPath(path, "project.json");
  const bibPath = await joinPath(path, "library.bib");
  if (!(await exists(jsonPath))) {
    throw new Error("This folder is not a CiteDrive project. project.json is missing.");
  }
  const meta = JSON.parse(await readText(jsonPath)) as ProjectFile;
  const bibtex = (await exists(bibPath)) ? await readText(bibPath) : "";
  const references = mergeReferences(meta, bibtex);
  const loaded = { path, meta, bibtex, references };
  if (references.length !== meta.references.length) {
    return writeProject(loaded);
  }
  const stamp = await readProjectStamp(path);
  if (stamp) rememberCachedProject(loaded, stamp);
  await rememberProject(loaded);
  return loaded;
}

export async function loadProjectFromPath(path: string): Promise<LoadedProject> {
  const pending = projectLoads.get(path);
  if (pending) return pending;

  const load = (async () => {
    const cached = projectCache.get(path);
    if (cached) {
      const stamp = await readProjectStamp(path);
      if (stamp && stampsEqual(cached.stamp, stamp)) {
        return cached.project;
      }
      forgetCachedProject(path, cached.project.meta.id);
    }
    return readProjectFromDisk(path);
  })();

  projectLoads.set(path, load);
  try {
    return await load;
  } finally {
    projectLoads.delete(path);
  }
}

async function projectPathById(id: string): Promise<string> {
  const cachedPath = projectPathByIdCache.get(id);
  if (cachedPath) return cachedPath;

  const workspace = await requireWorkspace();
  const names = await readDir(workspace.path);
  for (const name of names) {
    if (name.startsWith(".") || name === "workspace.json") continue;
    const path = await joinPath(workspace.path, name);
    const jsonPath = await joinPath(path, "project.json");
    if (!(await exists(jsonPath))) continue;
    try {
      const meta = JSON.parse(await readText(jsonPath)) as ProjectFile;
      projectPathByIdCache.set(meta.id, path);
      if (meta.id === id) return path;
    } catch {
      // Skip folders that are not readable projects.
    }
  }
  throw new Error("Project is not in the current workspace.");
}

export async function loadProject(id: string): Promise<LoadedProject> {
  await requireWorkspace();
  return loadProjectFromPath(await projectPathById(id));
}

export async function loadReference(id: string): Promise<LoadedReference | null> {
  const projects = await listProjects();
  for (const project of projects) {
    const reference = project.references.find((item) => item.id === id);
    if (reference) return reference;
  }
  return null;
}

export async function listProjects(): Promise<LoadedProject[]> {
  const workspace = await requireWorkspace();
  const names = await readDir(workspace.path);
  const projects: LoadedProject[] = [];
  for (const name of names) {
    if (name.startsWith(".") || name === "workspace.json") continue;
    const path = await joinPath(workspace.path, name);
    if (!(await exists(await joinPath(path, "project.json")))) continue;
    try {
      projects.push(await loadProjectFromPath(path));
    } catch {
      // Skip folders that are not readable projects.
    }
  }
  return projects.sort((left, right) => right.meta.modified.localeCompare(left.meta.modified));
}

function slugName(name: string): string {
  return name.trim().replace(/[\\/:*?"<>|]+/g, "-") || "project";
}

export async function createProject(name: string): Promise<LoadedProject> {
  const workspace = await requireWorkspace();
  const path = await joinPath(workspace.path, slugName(name));
  if (await exists(path)) {
    throw new Error("A folder with that project name already exists.");
  }
  if (!(await exists(workspace.path))) {
    throw new Error("The workspace folder is missing.");
  }
  await mkdir(path);
  await mkdir(await joinPath(path, "snapshots"));
  const meta = emptyProject(newId(), name.trim());
  const loaded: LoadedProject = { path, meta, bibtex: "", references: [] };
  return writeProject(loaded);
}

export async function openProjectFolder(): Promise<LoadedProject | null> {
  const path = await pickProjectFolder();
  if (!path) return null;
  const loaded = await loadProjectFromPath(path);
  bump();
  return loaded;
}

export async function renameProject(id: string, name: string): Promise<LoadedProject> {
  const project = await loadProject(id);
  project.meta = { ...project.meta, name: name.trim() };
  return writeProject(project);
}

export async function cloneProject(id: string, name: string): Promise<LoadedProject> {
  const project = await loadProject(id);
  const workspace = await requireWorkspace();
  const path = await joinPath(workspace.path, slugName(name));
  if (await exists(path)) {
    throw new Error("A folder with that project name already exists.");
  }
  await copyDir(project.path, path);
  const cloned = await loadProjectFromPath(path);
  cloned.meta = {
    ...cloned.meta,
    id: newId(),
    name: name.trim(),
    created: nowIso(),
    snapshots: [],
  };
  return writeProject(cloned);
}

export async function deleteProject(id: string): Promise<void> {
  const path = await projectPathById(id);
  await removeDir(path);
  forgetCachedProject(path, id);
  await forgetProject(id);
  bump();
}

export async function createList(projectId: string, name: string): Promise<void> {
  const project = await loadProject(projectId);
  project.meta.lists.push({
    id: newId(),
    name: name.trim(),
    index: project.meta.lists.length,
    referenceIds: [],
  });
  await writeProject(project);
}

export async function renameList(listId: string, name: string): Promise<void> {
  const projects = await listProjects();
  for (const project of projects) {
    const list = project.meta.lists.find((item) => item.id === listId);
    if (!list) continue;
    list.name = name.trim();
    await writeProject(project);
    return;
  }
  throw new Error("List not found.");
}

export async function deleteList(listId: string): Promise<void> {
  const projects = await listProjects();
  for (const project of projects) {
    const next = project.meta.lists.filter((item) => item.id !== listId);
    if (next.length === project.meta.lists.length) continue;
    project.meta.lists = next;
    await writeProject(project);
    return;
  }
  throw new Error("List not found.");
}

export async function addToList(listId: string, refIds: string[]): Promise<void> {
  const projects = await listProjects();
  for (const project of projects) {
    const list = project.meta.lists.find((item) => item.id === listId);
    if (!list) continue;
    for (const id of refIds) {
      if (!list.referenceIds.includes(id)) list.referenceIds.push(id);
    }
    await writeProject(project);
    return;
  }
  throw new Error("List not found.");
}

export async function removeFromList(listId: string, refIds: string[]): Promise<void> {
  const projects = await listProjects();
  for (const project of projects) {
    const list = project.meta.lists.find((item) => item.id === listId);
    if (!list) continue;
    list.referenceIds = list.referenceIds.filter((id) => !refIds.includes(id));
    await writeProject(project);
    return;
  }
  throw new Error("List not found.");
}

function uniqueKey(base: string, used: Set<string>): string {
  if (!used.has(base)) return base;
  let index = 2;
  while (used.has(`${base}_${index}`)) index += 1;
  return `${base}_${index}`;
}

export async function importBibtex(
  projectId: string,
  bibtex: string,
  listId?: string | null,
): Promise<void> {
  const project = await loadProject(projectId);
  const used = new Set(project.references.map((reference) => reference.citationKey));
  const importedIds: string[] = [];

  for (const entry of parseLibrary(bibtex)) {
    const citationKey = uniqueKey(entry.citationKey || "untitled", used);
    used.add(citationKey);
    const id = newId();
    importedIds.push(id);
    project.references.push({
      id,
      citationKey,
      entryType: entry.entryType || "misc",
      created: nowIso(),
      json: entry.fields,
    });
  }

  if (listId) {
    const list = project.meta.lists.find((item) => item.id === listId);
    if (list) {
      for (const id of importedIds) {
        if (!list.referenceIds.includes(id)) list.referenceIds.push(id);
      }
    }
  }

  await writeProject(project);
}

export async function updateBibtexEntry(id: string, bibtex: string): Promise<void> {
  const projects = await listProjects();
  for (const project of projects) {
    const reference = project.references.find((item) => item.id === id);
    if (!reference) continue;
    const parsed = parseLibrary(bibtex)[0];
    if (!parsed) {
      throw new Error("The BibTeX entry could not be parsed.");
    }
    reference.citationKey = parsed.citationKey;
    reference.entryType = parsed.entryType;
    reference.json = parsed.fields;
    await writeProject(project);
    return;
  }
  throw new Error("Reference not found.");
}

export async function deleteReferences(ids: string[]): Promise<void> {
  const projects = await listProjects();
  for (const project of projects) {
    const before = project.references.length;
    project.references = project.references.filter((reference) => !ids.includes(reference.id));
    if (project.references.length === before) continue;
    for (const list of project.meta.lists) {
      list.referenceIds = list.referenceIds.filter((id) => !ids.includes(id));
    }
    await writeProject(project);
    return;
  }
}

export async function copyReferencesToProject(projectId: string, refIds: string[]): Promise<void> {
  const sourceProjects = await listProjects();
  const copies: LoadedReference[] = [];
  for (const project of sourceProjects) {
    for (const reference of project.references) {
      if (refIds.includes(reference.id)) {
        copies.push(reference);
      }
    }
  }
  const target = await loadProject(projectId);
  const used = new Set(target.references.map((reference) => reference.citationKey));
  for (const reference of copies) {
    const citationKey = uniqueKey(reference.citationKey, used);
    used.add(citationKey);
    target.references.push({
      ...reference,
      id: newId(),
      citationKey,
      created: nowIso(),
    });
  }
  await writeProject(target);
}

export async function saveSnapshot(projectId: string, name?: string): Promise<ProjectSnapshot> {
  const project = await loadProject(projectId);
  const snapshot: ProjectSnapshot = {
    id: newId(),
    name: name?.trim() || `State ${project.meta.snapshots.length + 1}`,
    created: nowIso(),
  };
  await requireProjectFolder(project.path);
  const folder = await joinPath(project.path, "snapshots", snapshot.id);
  await mkdir(folder);
  await writeText(await joinPath(folder, "project.json"), `${JSON.stringify(project.meta, null, 2)}\n`);
  await writeText(await joinPath(folder, "library.bib"), serializeLibrary(project.references.map(toParsed)));
  project.meta.snapshots.unshift(snapshot);
  await writeProject(project);
  return snapshot;
}

export async function restoreSnapshot(projectId: string, snapshotId: string): Promise<void> {
  const project = await loadProject(projectId);
  const folder = await joinPath(project.path, "snapshots", snapshotId);
  const meta = JSON.parse(await readText(await joinPath(folder, "project.json"))) as ProjectFile;
  const bibtex = await readText(await joinPath(folder, "library.bib"));
  const restored: LoadedProject = {
    path: project.path,
    meta: {
      ...meta,
      id: project.meta.id,
      snapshots: project.meta.snapshots,
    },
    bibtex,
    references: mergeReferences(meta, bibtex),
  };
  await writeProject(restored);
}

export function filterReferences(
  project: LoadedProject,
  options: {
    listId?: string | null;
    search?: string | null;
    tags?: string | null;
    entryType?: string | null;
    created?: string | null;
    author?: string | null;
    title?: string | null;
    date?: string | null;
  },
): LoadedReference[] {
  let references = [...project.references];

  if (options.listId) {
    const list = project.meta.lists.find((item) => item.id === options.listId);
    const ids = new Set(list?.referenceIds ?? []);
    references = references.filter((reference) => ids.has(reference.id));
  }

  if (options.search) {
    const needle = options.search.toLowerCase();
    references = references.filter((reference) => {
      const haystack = [
        reference.citationKey,
        reference.entryType,
        reference.json.title,
        reference.json.author,
        reference.json.editor,
        reference.json.year,
        reference.json.date,
        reference.json.keywords,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }

  if (options.tags) {
    const tags = options.tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean);
    references = references.filter((reference) => {
      const keywords = (reference.json.keywords || "")
        .split(",")
        .map((tag) => tag.trim().toLowerCase());
      return tags.every((tag) => keywords.includes(tag));
    });
  }

  if (options.entryType) {
    references = references.filter(
      (reference) => reference.entryType.toLowerCase() === options.entryType?.toLowerCase(),
    );
  }

  const direction = (value?: string | null) => {
    if (!value) return 0;
    return value.startsWith("DESC") ? -1 : 1;
  };

  const compare = (left: string, right: string, order?: string | null) => {
    const dir = direction(order);
    if (!dir) return 0;
    return left.localeCompare(right) * dir;
  };

  references.sort((left, right) => {
    return (
      compare(left.created, right.created, options.created) ||
      compare(left.json.author || left.json.editor || "", right.json.author || right.json.editor || "", options.author) ||
      compare(left.json.title || "", right.json.title || "", options.title) ||
      compare(left.json.year || left.json.date || "", right.json.year || right.json.date || "", options.date)
    );
  });

  return references;
}

export function projectTags(project: LoadedProject): { id: string; name: string }[] {
  const names = new Set<string>();
  for (const reference of project.references) {
    for (const tag of (reference.json.keywords || "").split(",")) {
      const name = tag.trim();
      if (name) names.add(name);
    }
  }
  return [...names].sort().map((name) => ({ id: name, name }));
}
