import React from "react";
import { Button } from "../../../components/button/Button";
import BibTeXCommandButtons from "./BibTeXCommandButtons";
import styles from "../bibtex-editor.module.css";
import type { BibTeXToolbarProps } from "../types";
const BibTeXToolbar: React.FC<BibTeXToolbarProps> = ({
  value,
  setValue,
  getCurrentValue,
  onSave,
  isSaving = false,
}) => {
  return (
    <div className={styles.toolbar}>
      <BibTeXCommandButtons value={value} setValue={setValue} getCurrentValue={getCurrentValue} />
      <Button
        primary
        label={"Save Entry"}
        size="md"
        onClick={onSave}
        disabled={isSaving}
      />
    </div>
  );
};

export default BibTeXToolbar;