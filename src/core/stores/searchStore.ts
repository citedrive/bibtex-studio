// searchStore.ts
import { atom } from "nanostores";

// Create an atom for the search input
export const $searchInput = atom<string>("");
