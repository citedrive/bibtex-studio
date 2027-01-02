import { useState } from "react";
import { Button, IconButton } from "../../../components/button/Button";
import { Label } from "../../../components/formField/Label";
import { Input } from "../../../components/formField/Input";
import CopyIcon from "../../../assets/icons/CopyIcon";
import { useParams } from "react-router-dom";
import { loadProject } from "../../../core/local/store";
import { useEffect } from "react";
import { openFolder } from "../../../core/local/storage";

export default function ExportProject({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [opening, setOpening] = useState(false);
  const [path, setPath] = useState("");
  const { uuid } = useParams();

  useEffect(() => {
    if (!uuid) return;
    void loadProject(uuid).then((project) => setPath(project.path));
  }, [uuid]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(path);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      window.alertToast(`Failed to copy path: ${error}`, "error");
    }
  };

  const handleOpen = async () => {
    if (!path) return;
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
    <>
      <header
        style={{
          margin: "24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "0.875rem" }}>{"Project folder"}</h2>
      </header>

      <div style={{ padding: "0 24px" }}>
        <Label id="url-for-this-project" label={"Local folder for this project"} />
        <div className="flex gap-4">
          <Input
            id="url-for-this-project"
            name="url-for-this-project"
            size="md"
            type="text"
            value={path || "Loading project folder"}
            readOnly
            style={{ height: 40, width: "100%" }}
          />
          <IconButton
            label={copied ? "Copied!" : "Copy path"}
            size="lg"
            icon={<CopyIcon />}
            onClick={handleCopy}
          />
        </div>
      </div>

      <div className="flex justify-end gap-8" style={{ margin: 24 }}>
        <Button
          label={"Open folder"}
          size="md"
          loading={opening}
          disabled={!path || opening}
          onClick={() => void handleOpen()}
        />
        <Button label={"Close"} size="md" onClick={onClose} />
      </div>
    </>
  );
}
