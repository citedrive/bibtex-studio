import { useState } from "react";
import { Button } from "../button/Button";
import { openFolder } from "../../core/local/storage";

type FolderPathProps = {
  path: string;
  label?: string;
  openLabel?: string;
};

export function FolderPath({
  path,
  label = "Folder",
  openLabel = "Open folder",
}: FolderPathProps) {
  const [opening, setOpening] = useState(false);

  const handleOpen = async () => {
    setOpening(true);
    try {
      await openFolder(path);
    } catch (error) {
      window.alertToast(
        error instanceof Error ? error.message : String(error),
        "error",
      );
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <p className="fs-12" style={{ color: "var(--clr-text-muted)", margin: 0 }}>
        {label}
      </p>
      <button
        type="button"
        onClick={() => void handleOpen()}
        title={path}
        style={{
          display: "block",
          width: "100%",
          padding: 0,
          border: 0,
          background: "transparent",
          color: "var(--clr-text-base)",
          font: "inherit",
          fontSize: "var(--12px)",
          lineHeight: 1.4,
          textAlign: "left",
          overflowWrap: "anywhere",
          cursor: "pointer",
        }}
      >
        {path}
      </button>
      <div>
        <Button
          size="md"
          label={openLabel}
          loading={opening}
          disabled={opening || !path}
          onClick={() => void handleOpen()}
        />
      </div>
    </div>
  );
}
