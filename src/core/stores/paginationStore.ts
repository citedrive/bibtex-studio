import { atom } from "nanostores";
import { useStore } from "@nanostores/react";

// Debounce utility
let navigationTimeout: ReturnType<typeof setTimeout> | null = null;

// Pagination state interface
interface PaginationState {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

// Initial state
export const paginationStore = atom<PaginationState>({
  currentPage: 1,
  pageSize: 50, // Default page size similar to Gmail
  totalItems: 0,
  totalPages: 0,
});

// Actions
export const setTotalItems = (totalItems: number) => {
  const current = paginationStore.get();
  const totalPages = Math.ceil(totalItems / current.pageSize);
  
  paginationStore.set({
    ...current,
    totalItems,
    totalPages,
  });
};

export const setCurrentPage = (page: number) => {
  const current = paginationStore.get();
  const clampedPage = Math.max(1, Math.min(page, current.totalPages));
  
  paginationStore.set({
    ...current,
    currentPage: clampedPage,
  });
};

export const setPageSize = (pageSize: number) => {
  const current = paginationStore.get();
  const totalPages = Math.ceil(current.totalItems / pageSize);
  const currentPage = Math.min(current.currentPage, totalPages);
  
  paginationStore.set({
    ...current,
    pageSize,
    totalPages,
    currentPage: Math.max(1, currentPage),
  });
};

export const goToNextPage = () => {
  // Clear any existing timeout
  if (navigationTimeout) {
    clearTimeout(navigationTimeout);
  }
  
  // Debounce the navigation
  navigationTimeout = setTimeout(() => {
    const current = paginationStore.get();
    if (current.currentPage < current.totalPages) {
      setCurrentPage(current.currentPage + 1);
    }
    navigationTimeout = null;
  }, 150); // 150ms debounce
};

export const goToPreviousPage = () => {
  // Clear any existing timeout
  if (navigationTimeout) {
    clearTimeout(navigationTimeout);
  }
  
  // Debounce the navigation
  navigationTimeout = setTimeout(() => {
    const current = paginationStore.get();
    if (current.currentPage > 1) {
      setCurrentPage(current.currentPage - 1);
    }
    navigationTimeout = null;
  }, 150); // 150ms debounce
};

export const resetPagination = () => {
  const current = paginationStore.get();
  paginationStore.set({
    currentPage: 1,
    pageSize: current.pageSize, // Keep the same page size
    totalItems: current.totalItems, // Keep total items until new count is loaded
    totalPages: current.totalPages, // Keep total pages until new count is loaded
  });
};

export const resetPaginationWithCount = () => {
  paginationStore.set({
    currentPage: 1,
    pageSize: 50,
    totalItems: 0,
    totalPages: 0,
  });
};

// Computed values
export const getCurrentRange = () => {
  const { currentPage, pageSize, totalItems } = paginationStore.get();
  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);
  return { start, end };
};

export const canGoNext = () => {
  const { currentPage, totalPages } = paginationStore.get();
  return currentPage < totalPages;
};

export const canGoPrevious = () => {
  const { currentPage } = paginationStore.get();
  return currentPage > 1;
};

// React hook for consuming the pagination store
export function usePagination() {
  return useStore(paginationStore);
}
