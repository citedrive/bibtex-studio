import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import SelectComponent, { Option } from "../../components/select/Select";
import { Button, IconButton } from "../../components/button/Button";
import { Input } from "../../components/formField/Input";
import { Label } from "../../components/formField/Label";
import Spinner from "../../components/spinner/Spinner";
import CiteDriveLogoWithoutBorder from "../../assets/icons/CiteDriveLogoWithoutBorder";
import CopyIcon from "../../assets/icons/CopyIcon";
import { useTheme } from "../theme/hooks/useTheme";
import { listProjects } from "../../core/local/store";
import { JabRefBackButton } from "../jabref/JabRefBackButton";
import {
  detectHostOs,
  isBrowserPreviewPath,
  nativeBibliographyPath,
  osLabel,
} from "./bibliographyPath";

import styles from "../jabref/styles.module.css";

type ProjectOption = {
  id: string;
  name: string;
  path: string;
  bibtex: string;
};

function downloadName(projectName: string): string {
  const slug = projectName.trim().replace(/[\\/:*?"<>|\s]+/g, "-") || "library";
  return `${slug}.bib`;
}

export default function Overleaf() {
  useTheme();
  const navigate = useNavigate();
  const os = useMemo(() => detectHostOs(), []);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selected, setSelected] = useState<Option | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void listProjects()
      .then((rows) => {
        if (cancelled) return;
        const next = rows.map((project) => ({
          id: project.meta.id,
          name: project.meta.name,
          path: project.path,
          bibtex: project.bibtex,
        }));
        setProjects(next);
        if (next[0]) {
          setSelected({ value: next[0].id, label: next[0].name });
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load projects.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const project = projects.find((item) => item.id === selected?.value) ?? null;
  const nativePath = project ? nativeBibliographyPath(project.path, os) : "";
  const previewPath = project ? isBrowserPreviewPath(project.path) : false;
  const fileName = project ? downloadName(project.name) : "library.bib";

  const copyPath = async () => {
    if (!nativePath || previewPath) return;
    try {
      await navigator.clipboard.writeText(nativePath);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (copyError) {
      window.alertToast(
        copyError instanceof Error ? copyError.message : "Could not copy to the clipboard.",
        "error",
      );
    }
  };

  const downloadLibrary = () => {
    if (!project) return;
    const blob = new Blob([project.bibtex], { type: "application/x-bibtex" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <JabRefBackButton />
        <div className="flex items-center justify-center gap-8" style={{ marginBottom: 24 }}>
          <span style={{ width: 32, height: 32 }}>
            <CiteDriveLogoWithoutBorder />
          </span>
        </div>
        <h1 className={styles.title}>Overleaf</h1>
        <p className={styles.subtitle}>
          Overleaf runs in the cloud and cannot read a file on this computer. Download the
          project library, upload it to Overleaf, and upload it again after the library changes.
        </p>

        {loading ? (
          <div className="flex justify-center" style={{ padding: 24 }}>
            <Spinner size="md" />
          </div>
        ) : null}

        {!loading && error ? <p className={styles.empty}>Could not load projects: {error}</p> : null}

        {!loading && !error && projects.length === 0 ? (
          <p className={styles.empty}>
            Create a project first, then come back to download its bibliography.{" "}
            <Link to="/" className="hyperlink">
              Go to dashboard
            </Link>
          </p>
        ) : null}

        {!loading && !error && projects.length > 0 ? (
          <>
            <Label id="overleaf-project" label="Project" />
            <SelectComponent
              inputId="overleaf-project"
              options={projects.map((item) => ({ value: item.id, label: item.name }))}
              placeholder="Select a project"
              value={selected}
              isSearchable
              width="100%"
              onChange={(value) => setSelected(value as Option)}
            />

            <div className={styles.field}>
              <Label id="overleaf-download" label="Bibliography file" />
              <Button
                primary
                size="md"
                label={`Download ${fileName}`}
                disabled={!project}
                onClick={downloadLibrary}
              />
              <p className={styles.hint}>
                The download is the current library.bib for the selected project.
              </p>
            </div>

            <div className={styles.field}>
              <Label id="overleaf-bib-path" label={`library.bib path (${osLabel(os)})`} />
              <div className={styles.portRow}>
                <div className={styles.portInput}>
                  <Input
                    id="overleaf-bib-path"
                    name="overleaf-bib-path"
                    type="text"
                    size="md"
                    readOnly
                    value={nativePath}
                  />
                </div>
                <IconButton
                  label={copied ? "Copied path" : "Copy path"}
                  size="lg"
                  icon={<CopyIcon />}
                  disabled={!nativePath || previewPath}
                  onClick={() => void copyPath()}
                />
              </div>
              {previewPath ? (
                <p className={styles.error} role="alert">
                  This browser preview has no real file path. Use Download, or open the desktop
                  app to copy a path for the Overleaf upload dialog.
                </p>
              ) : (
                <p className={styles.hint}>
                  Use this path in the Overleaf upload dialog if you prefer to pick the file
                  from disk.
                </p>
              )}
            </div>

            <ol className={styles.steps} style={{ marginTop: 24 }}>
              <li className={styles.step}>
                <h2 className={styles.stepTitle}>1. Download the library</h2>
                <p className={styles.summary}>
                  Choose the project and download {fileName}. Overleaf file names should not
                  contain spaces.
                </p>
              </li>
              <li className={styles.step}>
                <h2 className={styles.stepTitle}>2. Upload it in Overleaf</h2>
                <p className={styles.summary}>
                  In the Overleaf project, choose Upload and select the downloaded file. Name it{" "}
                  {fileName} if Overleaf asks.
                </p>
              </li>
              <li className={styles.step}>
                <h2 className={styles.stepTitle}>3. Point the document at that file</h2>
                <p className={styles.summary}>
                  {`For BibLaTeX use \\addbibresource{${fileName}}. For BibTeX use \\bibliography{${fileName.replace(/\.bib$/, "")}}. Cite with \\cite{citationKey} or the key from Cite in this app.`}
                </p>
              </li>
              <li className={styles.step}>
                <h2 className={styles.stepTitle}>4. Refresh after library changes</h2>
                <p className={styles.summary}>
                  Download the file again, upload it in Overleaf to replace the old copy, and
                  recompile. From External URL cannot fetch `127.0.0.1`, because Overleaf’s
                  servers cannot reach this computer.
                </p>
              </li>
            </ol>
          </>
        ) : null}

        <div className={styles.actions}>
          <Link to="/" className="hyperlink">
            Back to dashboard
          </Link>
          <Button size="md" label="Done" onClick={() => navigate("/")} />
        </div>
      </div>
    </div>
  );
}
