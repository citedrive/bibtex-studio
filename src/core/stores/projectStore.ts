import { persistentMap } from "@nanostores/persistent";

export type ProjectSettings = {
  projectId: string;
  projectName: string;
};

export const projectStore = persistentMap<ProjectSettings>("projectState:", {
  projectId: "",
  projectName: "",
});
