import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation } from '../../../core/local/client';
import { ReferenceQuery } from '../../../core/graphql/queries';
import { UpdateBibtexEntry } from '../../../core/graphql/mutations';
import { jsonToBibtex, tidyBibTeX } from '../utils';
import { utf8_to_b64 } from '../../../utils/utf8';

export const useBibTeXEditor = (id: string | null) => {
  const [editorValue, setEditorValue] = useState<string>("");
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [, updateReference] = useMutation(UpdateBibtexEntry);

  const [result] = useQuery({
    query: ReferenceQuery,
    variables: { id },
    pause: !id,
  });

  const { data, fetching, error } = result;

  useEffect(() => {
    setEditorValue("");
  }, [id]);

  useEffect(() => {
    if (data?.references?.[0]?.json) {
      const formatted = tidyBibTeX(jsonToBibtex({ data }));
      setEditorValue(formatted);
    }
  }, [data]);

  const handleSave = useCallback(async (bibtex = editorValue) => {
    if (!id) return;
    
    try {
      setIsSaving(true);
      const formatted = tidyBibTeX(bibtex);
      setEditorValue(formatted);
      const result = await updateReference(
        {
          id,
          bibtex: utf8_to_b64(formatted),
        },
        {
          additionalTypenames: ["Reference","Tag"],
        }
      );

      if (result.error) {
        window.alertToast("Oh no! " + result.error, "error");
        return false;
      }
      return true;
    } catch (error) {
      window.alertToast("Unexpected error while saving: " + error, "error");
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [id, editorValue, updateReference]);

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