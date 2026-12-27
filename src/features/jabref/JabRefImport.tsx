import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Checkbox from "../../components/checkbox/Checkbox";
import SelectComponent, { Option } from "../../components/select/Select";
import { Button } from "../../components/button/Button";
import Spinner from "../../components/spinner/Spinner";
import CiteDriveLogoWithoutBorder from "../../assets/icons/CiteDriveLogoWithoutBorder";
import { useTheme } from "../theme/hooks/useTheme";
import { JabRefBackButton } from "./JabRefBackButton";
import { importBibtex, listProjects, refreshLibrary } from "../../core/local/store";
import {
  completePendingImport,
  fetchPendingImport,
  jabrefServerStatus,
  syncJabRefWorkspace,
} from "../../core/local/jabrefBridge";

import styles from "./styles.module.css";

type ImportEntry = {
  citationKey: string;
  entryType: string;
  title: string;
  author: string;
  year: string;
};

type PendingImport = {
  id: string;
  created: string;
  entries: ImportEntry[];
};

export default function JabRefImport() {
  useTheme();
  const navigate = useNavigate();
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectedProject, setSelectedProject] = useState<Option | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const status = await jabrefServerStatus();
        if (!status.origin) {
          throw new Error("Start the local JabRef server in Settings first.");
        }
        await syncJabRefWorkspace(status.origin);
        const [pendingResult, projectRows] = await Promise.all([
          fetchPendingImport(status.origin),
          listProjects(),
        ]);
        if (cancelled) return;
        setOrigin(status.origin);
        setPending(pendingResult.pendingJabrefImport);
        setProjects(projectRows.map((project) => ({ id: project.meta.id, name: project.meta.name })));
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load the import.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const entries = pending?.entries ?? [];

  useEffect(() => {
    if (!pending || initialized) {
      return;
    }
    setSelectedKeys(new Set(pending.entries.map((entry) => entry.citationKey)));
    setInitialized(true);
  }, [pending, initialized]);

  const projectOptions: Option[] = projects.map((project) => ({
    value: project.id,
    label: project.name,
  }));

  const allSelected = entries.length > 0 && selectedKeys.size === entries.length;
  const noneSelected = selectedKeys.size === 0;

  const toggleKey = (key: string, checked: boolean) => {
    setSelectedKeys((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
  };

  const handleImport = async () => {
    if (!pending || !selectedProject || noneSelected || !origin) {
      return;
    }
    setCompleting(true);
    try {
      const payload = await completePendingImport(
        origin,
        selectedProject.value,
        Array.from(selectedKeys),
      );
      if (!payload.success) {
        throw new Error(payload.errors?.join(" ") || "Could not import references.");
      }
      if (!payload.wroteDisk && payload.bibtex) {
        await importBibtex(selectedProject.value, payload.bibtex);
      } else {
        refreshLibrary();
      }
      window.alertToast(
        `Imported ${payload.importedCount} reference${payload.importedCount === 1 ? "" : "s"}.`,
        "success",
      );
      const name = payload.projectName || selectedProject.label;
      navigate(`/${payload.projectId}/${encodeURIComponent(name)}`);
    } catch (importError) {
      window.alertToast(
        importError instanceof Error ? importError.message : "Could not import references.",
        "error",
      );
    } finally {
      setCompleting(false);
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
        <h1 className={styles.title}>Import from JabRef</h1>
        <p className={styles.subtitle}>
          Choose a project and the references you want to keep.
        </p>

        {loading && (
          <div className="flex justify-center" style={{ padding: 24 }}>
            <Spinner size="md" />
          </div>
        )}

        {!loading && error && (
          <>
            <p className={styles.empty}>Could not load the import: {error}</p>
            <div className={styles.actions}>
              <Link to="/" className="hyperlink">
                Back to dashboard
              </Link>
            </div>
          </>
        )}

        {!loading && !error && !pending && (
          <>
            <p className={styles.empty}>
              No pending JabRef upload. Push your library from JabRef, then open this page
              again.
            </p>
            <div className={styles.actions}>
              <Link to="/" className="hyperlink">
                Back to dashboard
              </Link>
            </div>
          </>
        )}

        {!loading && pending && projects.length === 0 && (
          <>
            <p className={styles.empty}>
              Create a project first, then come back to finish the import.
            </p>
            <div className={styles.actions}>
              <Link to="/" className="hyperlink">
                Back to dashboard
              </Link>
            </div>
          </>
        )}

        {!loading && pending && projects.length > 0 && (
          <>
            <div className={styles.sectionLabel}>Project</div>
            <SelectComponent
              inputId="jabref-project"
              options={projectOptions}
              placeholder="Select a project"
              value={selectedProject}
              isSearchable
              width="100%"
              onChange={(value) => setSelectedProject(value as Option)}
            />

            <div
              className="flex items-center justify-between"
              style={{ marginTop: 24 }}
            >
              <div className={styles.sectionLabel} style={{ marginBottom: 0 }}>
                References ({selectedKeys.size}/{entries.length})
              </div>
              <Button
                size="sm"
                label={allSelected ? "Deselect all" : "Select all"}
                onClick={() =>
                  setSelectedKeys(
                    allSelected
                      ? new Set()
                      : new Set(entries.map((entry) => entry.citationKey)),
                  )
                }
              />
            </div>

            <ul className={styles.list} tabIndex={0} aria-label="References to import">
              {entries.map((entry) => (
                <li key={entry.citationKey} className={styles.row}>
                  <Checkbox
                    id={`jabref-ref-${entry.citationKey}`}
                    checked={selectedKeys.has(entry.citationKey)}
                    onChange={(event) =>
                      toggleKey(entry.citationKey, event.target.checked)
                    }
                  />
                  <div className={styles.meta}>
                    <strong className="fs-12">{entry.title}</strong>
                    <span className="fs-12">
                      {[entry.author, entry.year].filter(Boolean).join(" · ")}
                    </span>
                    <span className={styles.key}>
                      {entry.entryType} · {entry.citationKey}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className={styles.actions}>
              <Link to="/" className="hyperlink">
                Cancel
              </Link>
              <Button
                primary
                size="md"
                label="Import selected"
                loading={completing}
                disabled={!selectedProject || noneSelected || completing}
                onClick={() => {
                  void handleImport();
                }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
