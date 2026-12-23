import { useState, useEffect, useCallback } from 'react';
import type { PromptBarMode, PromptBarState } from '../types';

export const usePromptBar = () => {
  const [state, setState] = useState<PromptBarState>({
    open: false,
    mode: 'closed',
    query: '',
    loading: true,
    step: 1,
    isbn: '',
    doi: ''
  });

  const openMode = useCallback((mode: PromptBarMode) => {
    setState(prev => ({
      ...prev,
      open: true,
      mode,
      loading: mode === 'search',
    }));
  }, []);

  // Update query and automatically open appropriate mode
  useEffect(() => {
    if (state.query === 'isbn') {
      openMode('isbn');
    } else if (state.query === 'doi') {
      openMode('doi');
    }
  }, [state.query, openMode]);

  // Auto-loading simulation for search results
  useEffect(() => {
    if (state.mode === 'search') {
      const timer = setTimeout(() => {
        setState(prev => ({ ...prev, loading: false }));
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [state.mode]);

  const closePromptBar = useCallback(() => {
    setState({
      open: false,
      mode: 'closed',
      query: '',
      loading: true,
      step: 1,
      isbn: '',
      doi: ''
    });
  }, []);

  const setQuery = useCallback((query: string) => {
    setState(prev => ({ ...prev, query }));
  }, []);

  const setStep = useCallback((step: 1 | 2) => {
    setState(prev => ({ ...prev, step }));
  }, []);

  const setLoading = useCallback((loading: boolean) => {
    setState(prev => ({ ...prev, loading }));
  }, []);

  const setDoi = useCallback((doi: string) => {
    setState(prev => ({ ...prev, doi }));
  }, []);

  const setIsbn = useCallback((isbn: string) => {
    setState(prev => ({ ...prev, isbn }));
  }, []);

  // Convenience methods for specific actions
  const openEditor = useCallback(() => openMode('editor'), [openMode]);
  const openSearch = useCallback(() => openMode('search'), [openMode]);
  const openExport = useCallback(() => openMode('export'), [openMode]);
  const openDOI = useCallback(() => openMode('doi'), [openMode]);
  const openISBN = useCallback(() => openMode('isbn'), [openMode]);

  return {
    // State
    ...state,
    
    // Actions
    openMode,
    closePromptBar,
    setQuery,
    setStep,
    setLoading,
    setDoi,
    setIsbn,
    
    // Convenience methods
    openEditor,
    openSearch,
    openExport,
    openDOI,
    openISBN,
  };
};
