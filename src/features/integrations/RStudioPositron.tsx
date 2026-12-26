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
  yamlBibliographySnippet,
} from "./bibliographyPath";

import styles from "../jabref/styles.module.css";

type ProjectOption = {
  id: string;
  name: string;
  path: string;
};

export default function RStudioPositron() {
  useTheme();
  const navigate = useNavigate();
  const os = useMemo(() => detectHostOs(), []);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selected, setSelected] = useState<Option | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"path" | "yaml" | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listProjects()
      .then((rows) => {
        if (cancelled) return;
        const next = rows.map((project) => ({
          id: project.meta.id,
          name: project.meta.name,
          path: project.path,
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
  const yaml = nativePath ? yamlBibliographySnippet(nativePath) : "";
  const previewPath = project ? isBrowserPreviewPath(project.path) : false;

  const copy = async (kind: "path" | "yaml", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied((current) => (current === kind ? null : current)), 2000);
    } catch (copyError) {
      window.alertToast(
        copyError instanceof Error ? copyError.message : "Could not copy to the clipboard.",
        "error",
      );
    }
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
        <h1 className={styles.title}>RStudio / Positron</h1>
        <p className={styles.subtitle}>
          Point the document bibliography at this project’s library.bib. Paths below use{" "}
          {osLabel(os)} separators so RStudio, Positron, and Quarto can read the file.
        </p>

        {loading ? (
          <div className="flex justify-center" style={{ padding: 24 }}>
            <Spinner size="md" />
          </div>
        ) : null}

        {!loading && error ? <p className={styles.empty}>Could not load projects: {error}</p> : null}

        {!loading && !error && projects.length === 0 ? (
          <p className={styles.empty}>
            Create a project first, then come back to copy its bibliography path.{" "}
            <Link to="/" className="hyperlink">
              Go to dashboard
            </Link>
          </p>
        ) : null}

        {!loading && !error && projects.length > 0 ? (
          <>
            <Label id="rstudio-project" label="Project" />
            <SelectComponent
              inputId="rstudio-project"
              options={projects.map((item) => ({ value: item.id, label: item.name }))}
              placeholder="Select a project"
              value={selected}
              isSearchable
              width="100%"
              onChange={(value) => setSelected(value as Option)}
            />

            {previewPath ? (
              <p className={styles.error} role="alert">
                This browser preview has no real file path. Open the desktop app on Windows or
                macOS to copy a path that RStudio or Positron can read.
              </p>
            ) : null}

            <div className={styles.field}>
              <Label id="rstudio-bib-path" label={`library.bib path (${osLabel(os)})`} />
              <div className={styles.portRow}>
                <div className={styles.portInput}>
                  <Input
                    id="rstudio-bib-path"
                    name="rstudio-bib-path"
                    type="text"
                    size="md"
                    readOnly
                    value={nativePath}
                  />
                </div>
                <IconButton
                  label={copied === "path" ? "Copied path" : "Copy path"}
                  size="lg"
                  icon={<CopyIcon />}
                  disabled={!nativePath || previewPath}
                  onClick={() => void copy("path", nativePath)}
                />
              </div>
            </div>

            <div className={styles.field}>
              <Label id="rstudio-yaml" label="YAML for the document header" />
              <div className={styles.portRow}>
                <div className={styles.portInput}>
                  <Input
                    id="rstudio-yaml"
                    name="rstudio-yaml"
                    type="text"
                    size="md"
                    readOnly
                    value={yaml}
                  />
                </div>
                <IconButton
                  label={copied === "yaml" ? "Copied YAML" : "Copy YAML"}
                  size="lg"
                  icon={<CopyIcon />}
                  disabled={!yaml || previewPath}
                  onClick={() => void copy("yaml", yaml)}
                />
              </div>
              <p className={styles.hint}>
                The YAML path always uses forward slashes. That form works in R Markdown and
                Quarto on both Windows and macOS.
              </p>
            </div>

            <ol className={styles.steps} style={{ marginTop: 24 }}>
              <li className={styles.step}>
                <h2 className={styles.stepTitle}>1. Open the document</h2>
                <p className={styles.summary}>
                  In RStudio open the `.Rmd` or `.qmd` file. In Positron open the Quarto `.qmd`
                  file.
                </p>
              </li>
              <li className={styles.step}>
                <h2 className={styles.stepTitle}>2. Paste the YAML</h2>
                <p className={styles.summary}>
                  Put the copied `bibliography` line in the document header, between the opening
                  and closing `---` lines.
                </p>
              </li>
              <li className={styles.step}>
                <h2 className={styles.stepTitle}>3. Cite from this library</h2>
                <p className={styles.summary}>
                  Insert citations as `[@citationKey]`. In BibTeX Studio, select references and
                  use Cite to copy the Pandoc keys. Render the document again after the library
                  changes.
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
