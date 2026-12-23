import { atom } from "nanostores";

// Store for active entry type (only one can be active at a time)
const entryTypeStore = atom<string | null>(null);

// Store for entry type as string (for GraphQL queries)
const entryTypeStringStore = atom<string | null>(null);

// Automatically update entryTypeStringStore whenever entryTypeStore changes
entryTypeStore.listen((entryType) => {
  entryTypeStringStore.set(entryType);
});

// Set an entry type (replaces any existing active entry type)
function setEntryType(entryType: string | null) {
  entryTypeStore.set(entryType);
}

// Toggle an entry type (if already active, deactivate it; if not active, activate it and deactivate others)
function toggleEntryType(entryType: string) {
  const currentEntryType = entryTypeStore.get();
  if (currentEntryType === entryType) {
    entryTypeStore.set(null);
  } else {
    entryTypeStore.set(entryType);
  }
}

// Check if an entry type is active
function isEntryTypeActive(entryType: string): boolean {
  return entryTypeStore.get() === entryType;
}

// Reset entry type
function resetEntryType() {
  entryTypeStore.set(null);
}

// Get the current entry type as a string or null
function getEntryTypeAsString(): string | null {
  return entryTypeStringStore.get();
}

export { 
  entryTypeStore, 
  entryTypeStringStore, 
  setEntryType, 
  toggleEntryType, 
  getEntryTypeAsString, 
  isEntryTypeActive, 
  resetEntryType 
};
