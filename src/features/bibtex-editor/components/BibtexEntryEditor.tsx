import React, { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useStore } from "@nanostores/react";
import Spinner from "../../../components/spinner/Spinner";
import BibTeXEditor from "./BibTeXEditor";
import BibTeXFormEditor from "./BibTeXFormEditor";
import BibTeXHeader from "./BibTeXHeader";
import BibTeXToolbar from "./BibTeXToolbar";
import { useBibTeXEditor } from "../hooks/useBibTeXEditor";
import styles from "../bibtex-editor.module.css";
import type { BibTeXEditorHandle, BibTeXEntryEditorProps } from "../types";
import { editorModeStore, setEditorMode } from "../../../core/stores/editorModeStore";

export const BibtexEntryEditor: React.FC<BibTeXEntryEditorProps> = ({
  editorOpen,
  setEditorOpen,
  id,
}) => {
  const editorMode = useStore(editorModeStore);
  const editorRef = useRef<BibTeXEditorHandle>(null);
  const {
    editorValue,
    isFullscreen,
    isSaving,
    fetching,
    error,
    setEditorValue,
    handleSave,
    toggleFullscreen,
  } = useBibTeXEditor(id);
  const handleClose = () => setEditorOpen(false);
  const toggleMode = () => {
    setEditorMode(editorMode === 'text' ? 'form' : 'text');
  };
  const getCurrentValue = () =>
    editorMode === "text"
      ? (editorRef.current?.getValue() ?? editorValue)
      : editorValue;
  const applyEditorValue = (next: string) => {
    if (editorMode === "text" && editorRef.current) {
      editorRef.current.setValue(next);
      return;
    }
    setEditorValue(next);
  };
  const saveCurrentEntry = () => handleSave(getCurrentValue());

  if (error) return <p>Oh no... {error.message}</p>;
 

  const renderEditor = () => (
    <>
      <BibTeXHeader
        title={"Edit entry"}
        onClose={handleClose}
        onFullscreenToggle={toggleFullscreen}
        isFullscreen={isFullscreen}
        mode={editorMode}
        onModeToggle={toggleMode}
      />
      <div className={styles.editorContainer}>
        {fetching && !editorValue ? (
          <div className={styles.loadingSpinner}>
            <Spinner size="md" />
          </div>
        ) : (
          <>
            {editorMode === 'text' ? (
              <BibTeXEditor
                ref={editorRef}
                value={editorValue}
                onChange={setEditorValue}
                className="h-full"
              />
            ) : (
              <BibTeXFormEditor
                bibtexValue={editorValue}
                onChange={setEditorValue}
              />
            )}
            <BibTeXToolbar
              value={editorValue}
              setValue={applyEditorValue}
              getCurrentValue={getCurrentValue}
              onSave={saveCurrentEntry}
              isSaving={isSaving}
            />
          </>
        )}
      </div>
    </>
  );

  return (
    <AnimatePresence>
      {editorOpen ? (
        isFullscreen ? (
          <>
            <motion.div className={styles.fullscreenOverlay}></motion.div>
            <div className={styles.fullscreenContainer}>
              <motion.div
                layoutId="sidebar-modal"
                role="dialog"
                className={styles.fullscreenEditor}
              >
                {renderEditor()}
              </motion.div>
            </div>
          </>
        ) : (
          <motion.aside
            layoutId="sidebar-modal"
            className={styles.sidebarEditor}
          >
            {renderEditor()}
          </motion.aside>
        )
      ) : null}
    </AnimatePresence>
  );
};

export default BibtexEntryEditor;
