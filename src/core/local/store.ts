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
  readText,
  removeDir,
  writeText,
} from "./storage";
import type {
  LibraryIndex,
  LoadedProject,
  LoadedReference,
  ProjectFile,
  ProjectSnapshot,
} from "./types";

export const libraryRevision = atom(0);

function bump() {
  libraryRevision.set(libraryRevision.get() + 1);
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
  await writeText(await joinPath(project.path, "project.json"), `${JSON.stringify(meta, null, 2)}\n`);
  await writeText(await joinPath(project.path, "library.bib"), bibtex);
  const loaded = { ...project, meta, bibtex };
  await rememberProject(loaded);
  bump();
  return loaded;
}

export async function loadProjectFromPath(path: string): Promise<LoadedProject> {
  const jsonPath = await joinPath(path, "project.json");
  const bibPath = await joinPath(path, "library.bib");
  if (!(await exists(jsonPath))) {
    throw new Error("This folder is not a BibTeX Studio project. project.json is missing.");
  }
  const meta = JSON.parse(await readText(jsonPath)) as ProjectFile;
  const bibtex = (await exists(bibPath)) ? await readText(bibPath) : "";
  const references = mergeReferences(meta, bibtex);
  const loaded = { path, meta, bibtex, references };
  if (references.length !== meta.references.length) {
    return writeProject(loaded);
  }
  await rememberProject(loaded);
  return loaded;
}

async function projectPathById(id: string): Promise<string> {
  const index = await readLibraryIndex();
  const entry = index.projects.find((project) => project.id === id);
  if (!entry) {
    throw new Error("Project is not in the local library.");
  }
  return entry.path;
}

export async function loadProject(id: string): Promise<LoadedProject> {
  return loadProjectFromPath(await projectPathById(id));
}

export async function listProjects(): Promise<LoadedProject[]> {
  const index = await readLibraryIndex();
  const projects: LoadedProject[] = [];
  for (const entry of index.projects) {
    try {
      projects.push(await loadProjectFromPath(entry.path));
    } catch {
      // Skip folders that were moved or deleted outside the app.
    }
  }
  return projects;
}

function slugName(name: string): string {
  return name.trim().replace(/[\\/:*?"<>|]+/g, "-") || "project";
}

export async function createProject(name: string): Promise<LoadedProject> {
  const parent = await pickDirectory();
  if (!parent) {
    throw new Error("Project creation was cancelled.");
  }
  const path = await joinPath(parent, slugName(name));
  if (await exists(path)) {
    throw new Error("A folder with that project name already exists.");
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
  const parent = await pickDirectory();
  if (!parent) {
    throw new Error("Project copy was cancelled.");
  }
  const path = await joinPath(parent, slugName(name));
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
