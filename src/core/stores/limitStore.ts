import { atom } from "nanostores";
import { useStore } from "@nanostores/react";

// In-memory limit for pagination. Defaults to 20.
export const $limit = atom<number>(20);

export function increaseLimit(by: number = 20) {
  const current = $limit.get();
  $limit.set(current + by);
}

export function resetLimit(defaultValue: number = 20) {
  $limit.set(defaultValue);
}

// React hook for consuming the limit store
export function useLimit() {
  return useStore($limit);
}


