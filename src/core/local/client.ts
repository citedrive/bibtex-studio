import { useStore } from "@nanostores/react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LocalDocument } from "./gql";
import { decodeBibtexPayload } from "./bibtexLibrary";
import {
  addToList,
  cloneProject,
  copyReferencesToProject,
  createList,
  createProject,
  deleteList,
  deleteProject,
  deleteReferences,
  filterReferences,
  importBibtex,
  libraryRevision,
  listProjects,
  loadProject,
  projectTags,
  removeFromList,
  renameList,
  renameProject,
  updateBibtexEntry,
} from "./store";

type QueryState<T> = {
  data?: T;
  fetching: boolean;
  error?: Error;
};

function documentBody(query: LocalDocument | string): string {
  return typeof query === "string" ? query : query.body;
}

async function executeQuery(query: LocalDocument | string, variables: Record<string, unknown> = {}) {
  const body = documentBody(query);

  if (body.includes("projects(") && body.includes("listSet") && !body.includes("entriesCount")) {
    const id = String(variables.id ?? "");
    const project = await loadProject(id);
    return {
      projects: [
        {
          id: project.meta.id,
          listSet: project.meta.lists.map((list) => ({ id: list.id, name: list.name })),
        },
      ],
    };
  }

  if (body.includes("projects(")) {
    const id = variables.id ? String(variables.id) : null;
    const projects = id ? [await loadProject(id)] : await listProjects();
    return {
      projects: projects.map((project) => ({
        id: project.meta.id,
        name: project.meta.name,
        created: project.meta.created,
        shareLink: project.path,
        entriesCount: project.references.length,
        permissions: [],
        listSet: project.meta.lists.map((list) => ({ id: list.id, name: list.name })),
        creator: { pk: "local" },
      })),
    };
  }

  if (body.includes("tags(")) {
    const project = await loadProject(String(variables.projectID ?? ""));
    return { tags: projectTags(project) };
  }

  if (body.includes("references(") && body.includes("citationKey") && variables.id) {
    const projects = await listProjects();
    for (const project of projects) {
      const reference = project.references.find((item) => item.id === variables.id);
      if (reference) {
        return {
          references: [
            {
              id: reference.id,
              json: reference.json,
              citationKey: reference.citationKey,
              entryType: reference.entryType,
            },
          ],
        };
      }
    }
    return { references: [] };
  }

  if (body.includes("references(")) {
    if (!variables.projectID) {
      return { references: [] };
    }
    const project = await loadProject(String(variables.projectID));
    const filtered = filterReferences(project, {
      listId: (variables.listId as string | null) ?? null,
      search: (variables.search as string | null) ?? null,
      tags: (variables.tags as string | null) ?? null,
      entryType: (variables.entryType as string | null) ?? null,
      created: (variables.created as string | null) ?? null,
      author: (variables.author as string | null) ?? null,
      title: (variables.title as string | null) ?? null,
      date: (variables.date as string | null) ?? null,
    });

    if (body.includes("entryType") && !body.includes("citationKey") && !body.includes("json")) {
      return {
        references: filtered.map((reference) => ({ entryType: reference.entryType })),
      };
    }

    if (!body.includes("json") && !body.includes("citationKey")) {
      return { references: filtered.map((reference) => ({ id: reference.id })) };
    }

    const offset = Number(variables.offset ?? 0);
    const limit = Number(variables.limit ?? filtered.length);
    return {
      references: filtered.slice(offset, offset + limit).map((reference) => ({
        id: reference.id,
        json: reference.json,
        citationKey: reference.citationKey,
        entryType: reference.entryType,
      })),
    };
  }

  throw new Error(`Unsupported local query: ${body.slice(0, 80)}`);
}

async function executeMutation(query: LocalDocument | string, variables: Record<string, unknown> = {}) {
  const body = documentBody(query);

  if (body.includes("createProject")) {
    const project = await createProject(String(variables.name ?? "Untitled"));
    return { createProject: { __typename: "Project", id: project.meta.id, name: project.meta.name } };
  }
  if (body.includes("updateProject")) {
    const project = await renameProject(String(variables.id), String(variables.name));
    return { updateProject: { id: project.meta.id, name: project.meta.name } };
  }
  if (body.includes("cloneProject")) {
    const project = await cloneProject(String(variables.id), String(variables.name));
    return { cloneProject: { id: project.meta.id, name: project.meta.name } };
  }
  if (body.includes("deleteProject")) {
    await deleteProject(String(variables.id));
    return { deleteProject: { __typename: "DeleteResult", success: true, message: "deleted" } };
  }
  if (body.includes("createList")) {
    await createList(String(variables.project), String(variables.name));
    return { createList: { id: "created", name: variables.name } };
  }
  if (body.includes("updateList")) {
    await renameList(String(variables.id), String(variables.name));
    return { updateList: { id: variables.id, name: variables.name } };
  }
  if (body.includes("deleteList")) {
    await deleteList(String(variables.id));
    return { deleteList: { __typename: "DeleteResult", success: true, message: "deleted" } };
  }
  if (body.includes("addToList")) {
    await addToList(String(variables.listId), (variables.refIds as string[]) ?? []);
    return { addToList: { id: variables.listId } };
  }
  if (body.includes("removeFromList")) {
    await removeFromList(String(variables.listId), (variables.refIds as string[]) ?? []);
    return { removeFromList: { id: variables.listId, name: "" } };
  }
  if (body.includes("importBulkBibtex")) {
    await importBibtex(
      String(variables.project ?? ""),
      decodeBibtexPayload(String(variables.bibtex ?? "")),
      variables.listId ? String(variables.listId) : null,
    );
    return { importBulkBibtex: { __typename: "ImportResult", success: true, errors: [] } };
  }
  if (body.includes("updateBibtexEntry")) {
    await updateBibtexEntry(String(variables.id), decodeBibtexPayload(String(variables.bibtex ?? "")));
    return { updateBibtexEntry: { id: variables.id } };
  }
  if (body.includes("deleteReference")) {
    await deleteReferences((variables.ids as string[]) ?? []);
    return { deleteReference: { __typename: "DeleteResult", success: true, message: "deleted" } };
  }
  if (body.includes("copyReferenceToProject")) {
    await copyReferencesToProject(String(variables.projectId), (variables.refIds as string[]) ?? []);
    return { copyReferenceToProject: { __typename: "OperationInfo", messages: [] } };
  }

  throw new Error(`Unsupported local mutation: ${body.slice(0, 80)}`);
}

export function useQuery<T = any>(options: {
  query: LocalDocument | string;
  variables?: Record<string, unknown>;
  pause?: boolean;
  context?: unknown;
}) {
  const revision = useStore(libraryRevision);
  const [state, setState] = useState<QueryState<T>>({ fetching: !options.pause });
  const variablesKey = JSON.stringify(options.variables ?? {});

  const reexecute = useCallback(async () => {
    if (options.pause) return;
    setState((current) => ({ ...current, fetching: current.data === undefined, error: undefined }));
    try {
      const data = (await executeQuery(options.query, options.variables ?? {})) as T;
      setState({ data, fetching: false });
    } catch (error) {
      setState({ fetching: false, error: error instanceof Error ? error : new Error(String(error)) });
    }
  }, [options.pause, options.query, variablesKey]);

  useEffect(() => {
    void reexecute();
  }, [reexecute, revision]);

  return [state, reexecute] as const;
}

export function useMutation<T = any>(query: LocalDocument | string) {
  const [state, setState] = useState<QueryState<T>>({ fetching: false });

  const mutate = useCallback(
    async (variables?: Record<string, unknown>, _context?: unknown) => {
      setState({ fetching: true });
      try {
        const data = (await executeMutation(query, variables ?? {})) as T;
        const result = { data, error: undefined };
        setState({ data, fetching: false });
        return result;
      } catch (error) {
        const wrapped = error instanceof Error ? error : new Error(String(error));
        setState({ fetching: false, error: wrapped });
        return { data: undefined, error: wrapped };
      }
    },
    [query],
  );

  return [state, mutate] as const;
}

export function Provider({ children }: { children: ReactNode; value?: unknown }) {
  return children;
}

export function useClient() {
  return useMemo(
    () => ({
      query: (query: LocalDocument | string, variables?: Record<string, unknown>) => ({
        toPromise: async () => ({ data: await executeQuery(query, variables ?? {}) }),
      }),
    }),
    [],
  );
}
