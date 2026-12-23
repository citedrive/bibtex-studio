import { atom } from "nanostores";

// Types
type CitationMode = "bibtex" | "biblatex" | "pandoc";

interface SelectedState {
  ids: string[];
  keys: string[];
  allIds: string[];
  allKeys: string[];
  mode: CitationMode;
  bibtexCite: string;
  biblatextexCite: string;
  pandocCite: string;
  allIdsCount: number;
  selectedIdsCount: number;
}

// Helpers
const generateCitations = (keys: string[]) => {
  // Filter out any invalid keys (null, undefined, non-strings) to prevent rendering errors
  const validKeys = keys.filter((key): key is string => 
    typeof key === 'string' && key.length > 0
  );
  
  return {
    bibtexCite: `\\cite{${validKeys.join(",")}}`,
    biblatextexCite: `\\autocite{${validKeys.join(",")}}`,
    pandocCite: `[${validKeys.map((key) => `@${key}`).join(",")}]`,
  };
};

const countIds = (ids: string[]) => ids.length;

// Initial State
export const selectedStore = atom<SelectedState>({
  ids: [],
  keys: [],
  allIds: [],
  allKeys: [],
  mode: (localStorage.getItem("citationMode") as CitationMode) || "bibtex",
  bibtexCite: "",
  biblatextexCite: "",
  pandocCite: "",
  allIdsCount: 0,
  selectedIdsCount: 0,
});

// Actions
export const setAllIds = (ids: string[], keys: string[]) => {
  const current = selectedStore.get();
  
  // Map currently selected IDs to their new corresponding keys
  const updatedKeys = current.ids
    .map((id) => {
      const index = ids.indexOf(id);
      return index !== -1 ? keys[index] : null;
    })
    .filter((key): key is string => key !== null);
  
  // Determine if we should update citations:
  // - If we found matches for all selected IDs, use the new keys
  // - If we have selected IDs but couldn't match them, preserve existing citations
  //   (prevents empty strings during brief update periods)
  // - If nothing is selected, use empty citations
  const shouldUpdateCitations = updatedKeys.length === current.ids.length || current.ids.length === 0;
  
  // Ensure we always have valid string values, never Error objects or other invalid types
  const getValidString = (value: unknown): string => 
    typeof value === 'string' ? value : '';
  
  const { bibtexCite, biblatextexCite, pandocCite } = shouldUpdateCitations
    ? generateCitations(updatedKeys)
    : {
        bibtexCite: getValidString(current.bibtexCite),
        biblatextexCite: getValidString(current.biblatextexCite),
        pandocCite: getValidString(current.pandocCite),
      };
  
  selectedStore.set({
    ...current,
    allIds: ids,
    allKeys: keys,
    allIdsCount: countIds(ids),
    keys: shouldUpdateCitations ? updatedKeys : current.keys,
    bibtexCite,
    biblatextexCite,
    pandocCite,
  });
};

export const setAllIdsActive = () => {
  const current = selectedStore.get();
  const { bibtexCite, biblatextexCite, pandocCite } = generateCitations(current.allKeys);
  selectedStore.set({
    ...current,
    ids: current.allIds,
    keys: current.allKeys,
    bibtexCite,
    biblatextexCite,
    pandocCite,
    selectedIdsCount: countIds(current.allIds),
  });
};

export const resetIds = () => {
  const current = selectedStore.get();
  selectedStore.set({
    ...current,
    ids: [],
    keys: [],
    bibtexCite: "",
    biblatextexCite: "",
    pandocCite: "",
    selectedIdsCount: 0,
  });
};

export const setCitationMode = (mode: CitationMode) => {
  const current = selectedStore.get();
  selectedStore.set({ ...current, mode });
  localStorage.setItem("citationMode", mode);
};

export const toggleIdSelection = (id: string, citationKey?: string) => {
  const current = selectedStore.get();
  const isAdding = !current.ids.includes(id);
  const newIds = isAdding
    ? [...current.ids, id]
    : current.ids.filter((item) => item !== id);

  // If citation key is provided, use it directly; otherwise try to look it up
  let newKeys: string[];
  if (citationKey !== undefined && typeof citationKey === 'string' && citationKey.length > 0) {
    if (isAdding) {
      newKeys = [...current.keys, citationKey];
    } else {
      // When removing, match by index position to keep IDs and keys in sync
      // This is more reliable than matching by key value, which might have changed
      const idIndex = current.ids.indexOf(id);
      newKeys = current.keys.filter((_, index) => index !== idIndex);
    }
  } else {
    // Fallback: try to map IDs to keys from allIds/allKeys
    newKeys = newIds
      .map((selectedId) => {
        const index = current.allIds.indexOf(selectedId);
        return index !== -1 ? current.allKeys[index] : null;
      })
      .filter((key): key is string => key !== null);
  }

  // Regenerate citations from the updated keys
  const { bibtexCite, biblatextexCite, pandocCite } = generateCitations(newKeys);

  selectedStore.set({
    ...current,
    ids: newIds,
    keys: newKeys,
    bibtexCite,
    biblatextexCite,
    pandocCite,
    selectedIdsCount: countIds(newIds),
  });
};

export const toggleKeySelection = (key: string) => {
  const current = selectedStore.get();
  const newKeys = current.keys.includes(key)
    ? current.keys.filter((item) => item !== key)
    : [...current.keys, key];

  const { bibtexCite, biblatextexCite, pandocCite } = generateCitations(newKeys);

  selectedStore.set({
    ...current,
    keys: newKeys,
    bibtexCite,
    biblatextexCite,
    pandocCite,
  });
};
