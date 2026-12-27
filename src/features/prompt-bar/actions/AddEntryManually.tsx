import { useState } from "react";
import { Button } from "../../../components/button/Button";
import { BibTeXFormEditor } from "../../bibtex-editor";
import type { AddEntryManuallyProps } from "../types";
import { importBibtex } from "../../../core/local/store";
import { listStore } from "../../../core/stores/listStore";
import { useParams } from "react-router-dom";
import { useStore } from "@nanostores/react";
import { parseBibTeX } from "../../bibtex-editor/utils/bibtexParser";

export default function AddEntryManually({ onClose }: AddEntryManuallyProps) {
  const [bibtexContent, setBibtexContent] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const list = useStore(listStore);
  const { uuid } = useParams();

  const parsed = parseBibTeX(bibtexContent);
  const canSave = Boolean(parsed?.citationKey && parsed.citationKey !== "MISSING_KEY" && parsed.entryType);

  const handleSave = async () => {
    if (!canSave) return;

    try {
      setIsSaving(true);

      await importBibtex(
        uuid || "",
        bibtexContent,
        list.listId === "" ? null : list.listId,
      );
      onClose();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      window.alertToast("Error saving BibTeX entry: " + errorMessage, "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    if (bibtexContent.trim() && parsed?.fields && Object.keys(parsed.fields).length > 0) {
      if (window.confirm("Are you sure you want to close? Your changes will be lost.")) {
        onClose();
      }
    } else {
      onClose();
    }
  };

  return (
    <>
      <header
        style={{
          margin: "24px 24px 0 24px",
          paddingBottom: "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--clr-border)",
        }}
      >
        <h2 id="addManually" style={{ margin: 0, fontSize: "0.875rem" }}>
          {"Manual Entry"}
        </h2>
      </header>

      <div
        className="flex flex-col"
        style={{
          flex: 1,
          minHeight: "400px",
          overflow: "auto",
          background: "var(--clr-background-dark)",
        }}
      >
        <BibTeXFormEditor bibtexValue={bibtexContent} onChange={setBibtexContent} />
      </div>

      <div
        style={{
          margin: "24px",
          display: "flex",
          justifyContent: "flex-end",
          gap: "8px",
        }}
      >
        <Button size="md" label={"Close"} onClick={handleClose} />
        <Button
          size="md"
          primary
          label={"Save Entry"}
          onClick={handleSave}
          disabled={!canSave || isSaving}
          loading={isSaving}
        />
      </div>
    </>
  );
}
