import { useState } from "react";
import { useParams } from "react-router-dom";
import { useStore } from "@nanostores/react";
import { Button } from "../../../components/button/Button";
import { importBibtex } from "../../../core/local/store";
import { listStore } from "../../../core/stores/listStore";

export default function ImportBibFile({ onClose }: { onClose: () => void }) {
  const { uuid } = useParams();
  const list = useStore(listStore);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file || !uuid) return;
    setBusy(true);
    try {
      const bibtex = await file.text();
      await importBibtex(uuid, bibtex, list.listId || null);
      window.alertToast("BibTeX file imported", "success");
      onClose();
    } catch (error) {
      window.alertToast(error instanceof Error ? error.message : String(error), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ padding: 24 }}>
      <h2 className="fs-14 fw-600" style={{ marginBottom: 16 }}>
        {"Import BibTeX"}
      </h2>
      <p className="fs-14" style={{ marginBottom: 16 }}>
        {"Choose a .bib file. Entries are written to this project's library.bib."}
      </p>
      <input
        type="file"
        accept=".bib,text/plain"
        disabled={busy}
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />
      <div className="flex justify-end" style={{ marginTop: 24 }}>
        <Button label={"Close"} size="md" onClick={onClose} />
      </div>
    </div>
  );
}
