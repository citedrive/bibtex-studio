import { atom } from "nanostores";

// Define types for sortSignal and orderBy
export type SortSignal = "title" | "author" | "created" | "date";
export type CurrentSortSignal = SortSignal | `-${SortSignal}`;
export type OrderBy = "asc" | "dsc";

// Create atoms with initial values
export const sortSignal = atom<SortSignal>("created");
export const orderBy = atom<OrderBy>("dsc");
export const currentSortSignal = atom<CurrentSortSignal>("-created");

// Function to toggle orderBy
export function toggleOrderBy() {
  const currentOrderBy = orderBy.get() === "asc" ? "dsc" : "asc";
  orderBy.set(currentOrderBy);

  const currentSignal = sortSignal.get();
  const updatedSignal =
    currentOrderBy === "dsc" ? `-${currentSignal}` : currentSignal;

  currentSortSignal.set(updatedSignal as CurrentSortSignal);
}

// Function to update sortSignal
export function updateSort(newSortSignal: SortSignal) {
  sortSignal.set(newSortSignal);

  const currentOrderBy = orderBy.get();
  const updatedSignal =
    currentOrderBy === "dsc" ? `-${newSortSignal}` : newSortSignal;

  currentSortSignal.set(updatedSignal as CurrentSortSignal);
}
