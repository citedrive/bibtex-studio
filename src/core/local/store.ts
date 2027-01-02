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
  removeFile,
  renamePath,
  statFile,
  writeText,
  type FileStat,
} from "./storage";
import type {
  CiteDriveFile,
  LoadedProject,
  LoadedReference,
  LoadedWorkspace,
  ProjectFile,
  ProjectList,
  ProjectSnapshot,
  WorkspaceIssue,
  WorkspacePointer,
} from "./types";

export const libraryRevision = atom(0);
export const workspaceRevision = atom(0);
export const workspaceSetupRequested = atom(false);
export const workspaceIssue = atom<WorkspaceIssue | null>(null);

let currentWorkspace: LoadedWorkspace | null = null;

type ProjectStamp = {
  json: FileStat | null;
  bib: FileStat | null;
};

type CachedProject = {
  project: LoadedProject;
  stamp: ProjectStamp;
};

const projectCache = new Map<string, CachedProject>();
const projectPathByIdCache = new Map<string, string>();
const projectLoads = new Map<string, Promise<LoadedProject>>();

function stampEqual(left: FileStat | null, right: FileStat | null): boolean {
  if (left === null && right === null) return true;
  return Boolean(
    left &&
      right &&
      left.modifiedMs === right.modifiedMs &&
      left.size === right.size,
  );
}

function stampsEqual(left: ProjectStamp, right: ProjectStamp): boolean {
  return stampEqual(left.json, right.json) && stampEqual(left.bib, right.bib);
}

async function readProjectStamp(path: string): Promise<ProjectStamp | null> {
  const bib = await statFile(await joinPath(path, "library.bib"));
  const json = await statFile(await joinPath(path, "citedrive.json"));
  const legacy = await statFile(await joinPath(path, "project.json"));
  if (!bib && !legacy) return null;
  return { json: json ?? legacy, bib };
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

function folderName(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/").filter(Boolean);
  return parts[parts.length - 1] || path;
}

function emptyProject(id: string, name: string, created = nowIso()): ProjectFile {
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

function emptyCiteDriveFile(): CiteDriveFile {
  return { version: 1, lists: [], snapshots: [] };
}

async function libraryIndexPath(): Promise<string> {
  const root = await appDataDir();
  await mkdir(root);
  return joinPath(root, "library.json");
}

async function removeLibraryIndex(): Promise<void> {
  const path = await libraryIndexPath();
  if (await exists(path)) {
    await removeFile(path);
  }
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

export function getWorkspace(): LoadedWorkspace | null {
  return currentWorkspace;
}

export async function diagnoseWorkspace(path: string): Promise<WorkspaceIssue | null> {
  if (!(await exists(path))) {
    return { path, reason: "missing-folder" };
  }
  return null;
}

export function workspaceIssueMessage(issue: WorkspaceIssue): string {
  if (issue.reason === "missing-folder") {
    return "The saved workspace folder is missing. It may have been moved, renamed, or deleted. Open the folder at its current location, or create a new workspace.";
  }
  return "The saved workspace folder is missing. It may have been moved, renamed, or deleted. Open the folder at its current location, or create a new workspace.";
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

async function migrateWorkspace(path: string): Promise<void> {
  const legacyWorkspace = await joinPath(path, "workspace.json");
  if (await exists(legacyWorkspace)) {
    await removeFile(legacyWorkspace);
  }
  await removeLibraryIndex();
  const names = await readDir(path);
  for (const name of names) {
    if (name.startsWith(".")) continue;
    const projectPath = await joinPath(path, name);
    if (await isProjectFolder(projectPath)) {
      await migrateProjectFolder(projectPath);
    }
  }
}

export async function readWorkspace(path: string): Promise<LoadedWorkspace> {
  const issue = await diagnoseWorkspace(path);
  if (issue) {
    throw new Error("This workspace folder is missing.");
  }
  await migrateWorkspace(path);
  return {
    path,
    meta: {
      version: 1,
      id: path,
      name: folderName(path),
      created: "",
    },
  };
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
  return persistWorkspace(await readWorkspace(path));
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

async function isProjectFolder(path: string): Promise<boolean> {
  return (
    (await exists(await joinPath(path, "library.bib"))) ||
    (await exists(await joinPath(path, "project.json"))) ||
    (await exists(await joinPath(path, "citedrive.json")))
  );
}

function remapListIds(lists: ProjectList[], idToKey: Map<string, string>): ProjectList[] {
  return lists.map((list) => ({
    ...list,
    referenceIds: list.referenceIds.map((id) => idToKey.get(id) ?? id),
  }));
}

async function readLegacyProject(path: string): Promise<ProjectFile | null> {
  const jsonPath = await joinPath(path, "project.json");
  if (!(await exists(jsonPath))) return null;
  try {
    return JSON.parse(await readText(jsonPath)) as ProjectFile;
  } catch {
    return null;
  }
}

async function readCiteDriveFile(path: string): Promise<CiteDriveFile> {
  const jsonPath = await joinPath(path, "citedrive.json");
  if (!(await exists(jsonPath))) return emptyCiteDriveFile();
  try {
    const value = JSON.parse(await readText(jsonPath)) as CiteDriveFile;
    return {
      version: 1,
      lists: Array.isArray(value.lists) ? value.lists : [],
      snapshots: Array.isArray(value.snapshots) ? value.snapshots : [],
    };
  } catch {
    return emptyCiteDriveFile();
  }
}

async function writeCiteDriveFile(path: string, file: CiteDriveFile): Promise<void> {
  const jsonPath = await joinPath(path, "citedrive.json");
  if (file.lists.length === 0 && file.snapshots.length === 0) {
    if (await exists(jsonPath)) await removeFile(jsonPath);
    return;
  }
  await writeText(jsonPath, `${JSON.stringify(file, null, 2)}\n`);
}

async function migrateSnapshotFolder(folder: string, idToKey: Map<string, string>): Promise<void> {
  const legacy = await readLegacyProject(folder);
  if (!legacy) return;
  await writeCiteDriveFile(folder, {
    version: 1,
    lists: remapListIds(legacy.lists ?? [], idToKey),
    snapshots: [],
  });
  await removeFile(await joinPath(folder, "project.json"));
}

async function migrateProjectFolder(path: string): Promise<void> {
  const bibPath = await joinPath(path, "library.bib");
  if (!(await exists(bibPath))) {
    await writeText(bibPath, "");
  }
  const legacy = await readLegacyProject(path);
  const current = await readCiteDriveFile(path);
  const idToKey = new Map(
    (legacy?.references ?? []).map((reference) => [reference.id, reference.citationKey]),
  );
  const lists = current.lists.length > 0 ? current.lists : remapListIds(legacy?.lists ?? [], idToKey);
  const snapshots = current.snapshots.length > 0 ? current.snapshots : (legacy?.snapshots ?? []);
  for (const snapshot of snapshots) {
    await migrateSnapshotFolder(await joinPath(path, "snapshots", snapshot.id), idToKey);
  }
  if (legacy || current.lists.length > 0 || current.snapshots.length > 0) {
    await writeCiteDriveFile(path, { version: 1, lists, snapshots });
  }
  if (legacy) {
    await removeFile(await joinPath(path, "project.json"));
  }
}

function referencesFromBibtex(bibtex: string): LoadedReference[] {
  return parseLibrary(bibtex).map((entry) => ({
    id: entry.citationKey,
    citationKey: entry.citationKey,
    entryType: entry.entryType,
    created: entry.citationKey,
    json: entry.fields,
  }));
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
  const name = folderName(project.path);
  const meta: ProjectFile = {
    ...project.meta,
    id: name,
    name,
    modified: nowIso(),
    references: project.references.map((reference) => ({
      id: reference.citationKey,
      citationKey: reference.citationKey,
      created: reference.created,
    })),
  };
  try {
    await requireProjectFolder(project.path);
    await writeText(await joinPath(project.path, "library.bib"), bibtex);
    await writeCiteDriveFile(project.path, {
      version: 1,
      lists: meta.lists,
      snapshots: meta.snapshots,
    });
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
  bump();
  return loaded;
}

async function readProjectFromDisk(path: string): Promise<LoadedProject> {
  if (!(await isProjectFolder(path))) {
    throw new Error("This folder is not a CiteDrive project. library.bib is missing.");
  }
  await migrateProjectFolder(path);
  const bibPath = await joinPath(path, "library.bib");
  const bibtex = (await exists(bibPath)) ? await readText(bibPath) : "";
  const sidecar = await readCiteDriveFile(path);
  const stamp = await readProjectStamp(path);
  const modified = stamp?.bib
    ? new Date(stamp.bib.modifiedMs).toISOString()
    : nowIso();
  const name = folderName(path);
  const references = referencesFromBibtex(bibtex);
  const meta = emptyProject(name, name, modified);
  meta.modified = modified;
  meta.lists = sidecar.lists;
  meta.snapshots = sidecar.snapshots;
  meta.references = references.map((reference) => ({
    id: reference.id,
    citationKey: reference.citationKey,
    created: reference.created,
  }));
  const loaded = { path, meta, bibtex, references };
  if (stamp) rememberCachedProject(loaded, stamp);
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
  const direct = await joinPath(workspace.path, id);
  if (await isProjectFolder(direct)) {
    projectPathByIdCache.set(id, direct);
    return direct;
  }

  const names = await readDir(workspace.path);
  for (const name of names) {
    if (name.startsWith(".")) continue;
    const path = await joinPath(workspace.path, name);
    if (!(await isProjectFolder(path))) continue;
    const legacy = await readLegacyProject(path);
    projectPathByIdCache.set(name, path);
    if (name === id || legacy?.id === id) return path;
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
    if (name.startsWith(".")) continue;
    const path = await joinPath(workspace.path, name);
    if (!(await isProjectFolder(path))) continue;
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
  const folder = folderName(path);
  const meta = emptyProject(folder, folder);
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
  const workspace = await requireWorkspace();
  const nextName = slugName(name);
  const nextPath = await joinPath(workspace.path, nextName);
  if (nextPath !== project.path) {
    if (await exists(nextPath)) {
      throw new Error("A folder with that project name already exists.");
    }
    await renamePath(project.path, nextPath);
    forgetCachedProject(project.path, project.meta.id);
  }
  return loadProjectFromPath(nextPath);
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
    snapshots: [],
  };
  return writeProject(cloned);
}

export async function deleteProject(id: string): Promise<void> {
  const path = await projectPathById(id);
  await removeDir(path);
  forgetCachedProject(path, id);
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
    importedIds.push(citationKey);
    project.references.push({
      id: citationKey,
      citationKey,
      entryType: entry.entryType || "misc",
      created: citationKey,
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
    const previousId = reference.id;
    reference.citationKey = parsed.citationKey;
    reference.id = parsed.citationKey;
    reference.entryType = parsed.entryType;
    reference.json = parsed.fields;
    reference.created = parsed.citationKey;
    if (previousId !== reference.id) {
      for (const list of project.meta.lists) {
        list.referenceIds = list.referenceIds.map((item) =>
          item === previousId ? reference.id : item,
        );
      }
    }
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
      id: citationKey,
      citationKey,
      created: citationKey,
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
  await writeCiteDriveFile(folder, {
    version: 1,
    lists: project.meta.lists,
    snapshots: [],
  });
  await writeText(await joinPath(folder, "library.bib"), serializeLibrary(project.references.map(toParsed)));
  project.meta.snapshots.unshift(snapshot);
  await writeProject(project);
  return snapshot;
}

export async function restoreSnapshot(projectId: string, snapshotId: string): Promise<void> {
  const project = await loadProject(projectId);
  const folder = await joinPath(project.path, "snapshots", snapshotId);
  await migrateSnapshotFolder(folder, new Map());
  const sidecar = await readCiteDriveFile(folder);
  const bibtex = await readText(await joinPath(folder, "library.bib"));
  const references = referencesFromBibtex(bibtex);
  const restored: LoadedProject = {
    path: project.path,
    meta: {
      ...project.meta,
      lists: sidecar.lists,
      snapshots: project.meta.snapshots,
    },
    bibtex,
    references,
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
