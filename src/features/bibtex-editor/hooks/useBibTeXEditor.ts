import { useState, useEffect, useCallback } from 'react';
import { useLocalData } from '../../../core/local/hooks';
import { loadReference, updateBibtexEntry } from '../../../core/local/store';
import { jsonToBibtex, tidyBibTeX } from '../utils';

export const useBibTeXEditor = (id: string | null) => {
  const [editorValue, setEditorValue] = useState<string>("");
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const { data, fetching, error } = useLocalData(
    () => loadReference(id || ""),
    [id],
    !id,
  );

  useEffect(() => {
    setEditorValue("");
  }, [id]);

  useEffect(() => {
    if (data?.json) {
      const formatted = tidyBibTeX(jsonToBibtex({
        data: {
          references: [
            {
              json: data.json,
              citationKey: data.citationKey,
              entryType: data.entryType,
            },
          ],
        },
      }));
      setEditorValue(formatted);
    }
  }, [data]);

  const handleSave = useCallback(async (bibtex = editorValue) => {
    if (!id) return;
    
    try {
      setIsSaving(true);
      const formatted = tidyBibTeX(bibtex);
      setEditorValue(formatted);
      await updateBibtexEntry(id, formatted);
      return true;
    } catch (error) {
      window.alertToast("Unexpected error while saving: " + error, "error");
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [id, editorValue]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen(prev => !prev);
  }, []);

  const resetEditor = useCallback(() => {
    setEditorValue("");
    setIsFullscreen(false);
    setIsSaving(false);
  }, []);

  return {
    editorValue,
    isFullscreen,
    isSaving,
    fetching,
    error,
    setEditorValue,
    handleSave,
    toggleFullscreen,
    resetEditor,
  };
};
