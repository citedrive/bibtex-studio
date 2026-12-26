import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "@nanostores/react";

import CiteDriveLogoWithoutBorder from "../../assets/icons/CiteDriveLogoWithoutBorder";
import { JabRefBackButton } from "./JabRefBackButton";
import { Button } from "../../components/button/Button";
import { Input } from "../../components/formField/Input";
import { Label } from "../../components/formField/Label";
import SelectComponent, { Option } from "../../components/select/Select";
import Spinner from "../../components/spinner/Spinner";
import { listProjects, loadProject } from "../../core/local/store";
import {
  DEFAULT_JABREF_PORT,
  jabrefPortStore,
  parseJabRefPort,
} from "../../core/stores/jabrefPortStore";
import { useTheme } from "../theme/hooks/useTheme";
import { referencesToBibtex } from "./bibtexExport";
import ReferencePicker from "./ReferencePicker";
import {
  CURRENT_LIBRARY_ID,
  DEMO_LIBRARY_ID,
  JabRefClientError,
  checkJabRefConnection,
  defaultLibraryId,
  groupLabel,
  importIntoJabRef,
  libraryChoices,
  loadJabRefGroups,
  loadJabRefLibraries,
} from "./jabrefClient";

import styles from "./styles.module.css";

type ReferenceRow = {
  id: string;
  citationKey: string;
  entryType: string;
  json: unknown;
};

type Status = {
  tone: "progress" | "success" | "warning" | "error";
  text: string;
};

const NO_GROUP_OPTION: Option = {
  value: "",
  label: "Import without assigning a group",
};

function singleOption(value: Option | readonly Option[] | null): Option | null {
  if (!value || Array.isArray(value)) {
    return null;
  }
  return value as Option;
}

function portErrorMessage(value: string): string | null {
  if (parseJabRefPort(value) !== null) {
    return null;
  }
  return "Enter an integer port from 1 to 65535.";
}

function errorText(error: unknown, port: number | null): string {
  if (error instanceof JabRefClientError && error.code === "unreachable" && port !== null) {
    return `Cannot reach JabRef at http://localhost:${port}. Start JabRef on this computer and enable its HTTP server under Preferences → Network (default port ${DEFAULT_JABREF_PORT}). If JabRef is already running, allow this site to access localhost.`;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function JabRefExport() {
  useTheme();
  const storedPort = useStore(jabrefPortStore);

  const [projectOptions, setProjectOptions] = useState<Option[]>([]);
  const [projectsFetching, setProjectsFetching] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<Option | null>(null);
  const [references, setReferences] = useState<ReferenceRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [referencesLoading, setReferencesLoading] = useState(false);
  const [referencesError, setReferencesError] = useState<string | null>(null);

  const [portInput, setPortInput] = useState(storedPort);
  const [connectedPort, setConnectedPort] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [unreachablePort, setUnreachablePort] = useState<number | null>(null);

  const [libraryOptions, setLibraryOptions] = useState<Option[]>([]);
  const [selectedLibrary, setSelectedLibrary] = useState<Option | null>(null);
  const [librariesLoading, setLibrariesLoading] = useState(false);
  const [librariesError, setLibrariesError] = useState<string | null>(null);
  const [concreteLibraryCount, setConcreteLibraryCount] = useState(0);

  const [groupOptions, setGroupOptions] = useState<Option[]>([NO_GROUP_OPTION]);
  const [selectedGroup, setSelectedGroup] = useState<Option>(NO_GROUP_OPTION);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [groupsNote, setGroupsNote] = useState<string | null>(null);

  const [importing, setImporting] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const importLock = useRef(false);
  const portEdited = useRef(false);

  useEffect(() => {
    if (!portEdited.current) {
      setPortInput(storedPort);
    }
  }, [storedPort]);

  useEffect(() => {
    let cancelled = false;
    setProjectsFetching(true);
    listProjects()
      .then((projects) => {
        if (!cancelled) {
          setProjectOptions(
            projects.map((project) => ({
              value: project.meta.id,
              label: project.meta.name,
            })),
          );
          setProjectsError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setProjectsError(error instanceof Error ? error.message : "Could not load projects.");
        }
      })
      .finally(() => {
        if (!cancelled) setProjectsFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const portError = portErrorMessage(portInput);
  const projectSelected = Boolean(selectedProject);
  const connected = connectedPort !== null && String(connectedPort) === portInput.trim();

  useEffect(() => {
    setSelectedIds([]);
    setPickerOpen(false);
    setReferences([]);
    setReferencesError(null);
    if (!selectedProject) {
      setReferencesLoading(false);
      return;
    }

    let cancelled = false;
    setReferencesLoading(true);
    loadProject(selectedProject.value)
      .then((project) => {
        if (!cancelled) {
          setReferences(
            project.references.map((reference) => ({
              id: reference.id,
              citationKey: reference.citationKey,
              entryType: reference.entryType,
              json: reference.json,
            })),
          );
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setReferencesError(error instanceof Error ? error.message : "Could not load references.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReferencesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProject]);

  useEffect(() => {
    if (connectedPort === null) {
      setLibraryOptions([]);
      setSelectedLibrary(null);
      setConcreteLibraryCount(0);
      setLibrariesError(null);
      setLibrariesLoading(false);
      return;
    }

    let cancelled = false;
    setLibrariesLoading(true);
    setLibrariesError(null);
    loadJabRefLibraries(connectedPort)
      .then((ids) => {
        if (cancelled) {
          return;
        }
        const options = libraryChoices(ids);
        const concrete = ids.filter((id) => id !== DEMO_LIBRARY_ID && id !== CURRENT_LIBRARY_ID);
        setLibraryOptions(options);
        setConcreteLibraryCount(concrete.length);
        setSelectedLibrary((current) => {
          if (current && options.some((option) => option.value === current.value)) {
            return current;
          }
          const nextId = defaultLibraryId(ids);
          return options.find((option) => option.value === nextId) ?? null;
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLibraryOptions([]);
          setSelectedLibrary(null);
          setLibrariesError(errorText(error, connectedPort));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLibrariesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [connectedPort]);

  useEffect(() => {
    if (!selectedLibrary || connectedPort === null) {
      setGroupOptions([NO_GROUP_OPTION]);
      setSelectedGroup(NO_GROUP_OPTION);
      setGroupsNote(null);
      setGroupsLoading(false);
      return;
    }

    let cancelled = false;
    setGroupsLoading(true);
    setGroupsNote(null);
    setSelectedGroup(NO_GROUP_OPTION);
    loadJabRefGroups(connectedPort, selectedLibrary.value)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setGroupOptions([
          NO_GROUP_OPTION,
          ...result.groups.map((group) => ({
            value: group.name,
            label: groupLabel(group),
          })),
        ]);
        setGroupsNote(
          result.unavailable
            ? "This JabRef version does not list groups. You can still import without assigning a group."
            : result.groups.length === 0
              ? "This library has no groups."
              : null,
        );
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setGroupOptions([NO_GROUP_OPTION]);
          setGroupsNote(errorText(error, connectedPort));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setGroupsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLibrary, connectedPort]);

  const disconnect = () => {
    setConnectedPort(null);
    setLibraryOptions([]);
    setSelectedLibrary(null);
    setConcreteLibraryCount(0);
    setGroupOptions([NO_GROUP_OPTION]);
    setSelectedGroup(NO_GROUP_OPTION);
    setGroupsNote(null);
    setLibrariesError(null);
  };

  const handlePortChange = (value: string) => {
    portEdited.current = true;
    setPortInput(value);
    setConnectionError(null);
    setUnreachablePort(null);
    if (connectedPort !== null && String(connectedPort) !== value.trim()) {
      disconnect();
    }
  };

  const handleConnect = async () => {
    const parsed = parseJabRefPort(portInput);
    if (parsed === null || connecting) {
      return;
    }
    setConnecting(true);
    setConnectionError(null);
    setUnreachablePort(null);
    setStatus(null);
    setLibrariesLoading(true);
    disconnect();
    jabrefPortStore.set(String(parsed));
    try {
      await checkJabRefConnection(parsed);
      setConnectedPort(parsed);
      window.alertToast(`Connected to JabRef on port ${parsed}.`, "success");
    } catch (error) {
      setLibrariesLoading(false);
      if (error instanceof JabRefClientError && error.code === "unreachable") {
        setUnreachablePort(parsed);
        setConnectionError("unreachable");
        window.alertToast(`Cannot reach JabRef on port ${parsed}.`, "error");
      } else {
        const message = error instanceof Error ? error.message : "Something went wrong.";
        setConnectionError(message);
        window.alertToast(message, "error");
      }
    } finally {
      setConnecting(false);
    }
  };

  const canImport =
    projectSelected &&
    selectedIds.length > 0 &&
    connected &&
    Boolean(selectedLibrary) &&
    !importing &&
    !connecting;

  const handleImport = async () => {
    if (!canImport || importLock.current || connectedPort === null || !selectedLibrary) {
      return;
    }
    const chosen = references.filter((reference) => selectedIds.includes(reference.id));
    if (chosen.length === 0) {
      return;
    }

    importLock.current = true;
    setImporting(true);
    setStatus({ tone: "progress", text: "Sending BibTeX to JabRef…" });
    const groupName = selectedGroup.value || undefined;
    try {
      const confirmation = await importIntoJabRef({
        port: connectedPort,
        libraryId: selectedLibrary.value,
        bibtex: referencesToBibtex(chosen),
        group: groupName,
        citationKeys: chosen.map((reference) => reference.citationKey).filter(Boolean),
        onPhase: (phase) => {
          setStatus({
            tone: "progress",
            text:
              phase === "sending"
                ? "Sending BibTeX to JabRef…"
                : "JabRef accepted the request. Waiting for the library to update…",
          });
        },
      });

      const target = groupName ? `group "${selectedGroup.label}"` : "no group";
      if (confirmation.state === "confirmed") {
        const text = `JabRef finished importing ${confirmation.keys.length} reference${confirmation.keys.length === 1 ? "" : "s"} into ${selectedLibrary.label} (${target}).`;
        setStatus({ tone: "success", text });
        window.alertToast("Import completed in JabRef.", "success");
      } else if (confirmation.reason === "already-present") {
        const text = `JabRef accepted the import into ${selectedLibrary.label} (${target}). Those citation keys were already in the library, so a new insert could not be confirmed. JabRef's duplicate handling may have merged them.`;
        setStatus({ tone: "warning", text });
        window.alertToast("JabRef accepted the import.", "warning");
      } else if (confirmation.reason === "unverified") {
        const text = `JabRef accepted the import into ${selectedLibrary.label} (${target}) and queued it in the GUI. The library could not be read back, so completion is not confirmed.`;
        setStatus({ tone: "warning", text });
        window.alertToast("JabRef accepted the import.", "warning");
      } else {
        const text = `JabRef accepted the import into ${selectedLibrary.label} (${target}) and queued it in the GUI. Completion is not confirmed yet, because JabRef processes imports asynchronously and may be waiting on a duplicate dialog.`;
        setStatus({ tone: "warning", text });
        window.alertToast("JabRef accepted the import.", "warning");
      }
    } catch (error) {
      const message =
        error instanceof JabRefClientError && error.code === "unreachable"
          ? `JabRef was reachable, but the browser blocked the import request to http://localhost:${connectedPort}. Allow local network access for this site if prompted. JabRef must allow cross-origin POST requests with Content-Type application/x-bibtex.`
          : errorText(error, connectedPort);
      setStatus({ tone: "error", text: message });
      window.alertToast(message, "error");
    } finally {
      importLock.current = false;
      setImporting(false);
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
        <h1 className={styles.title}>Import into JabRef</h1>
        <p className={styles.subtitle}>
          Connect to JabRef on this computer, then choose a project, the references to send, a
          library, and an optional group.
        </p>

        <ol className={styles.steps}>
          <li className={styles.step}>
            <h2 className={styles.stepTitle}>1. Connect to JabRef</h2>
            <Label id="jabref-export-port" label="JabRef HTTP port" />
            <div className={styles.portRow}>
              <div className={styles.portInput}>
                <Input
                  id="jabref-export-port"
                  name="jabref-port"
                  type="text"
                  size="md"
                  inputMode="numeric"
                  autoComplete="off"
                  spellCheck={false}
                  value={portInput}
                  aria-invalid={portError ? true : undefined}
                  aria-describedby={portError ? "jabref-export-port-error" : "jabref-export-port-hint"}
                  onChange={(event) => handlePortChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void handleConnect();
                    }
                  }}
                />
              </div>
              <Button
                size="md"
                label="Apply / Connect"
                loading={connecting}
                disabled={connecting || portError !== null || importing}
                onClick={() => {
                  void handleConnect();
                }}
              />
            </div>
            {portError ? (
              <p id="jabref-export-port-error" className={styles.error} role="alert">
                {portError}
              </p>
            ) : (
              <p id="jabref-export-port-hint" className={styles.hint}>
                {connected
                  ? `Connected to http://localhost:${connectedPort}.`
                  : `Default port is ${DEFAULT_JABREF_PORT}. Apply saves the port in this browser and checks that JabRef answers.`}
              </p>
            )}
            {unreachablePort !== null && (
              <div className={styles.errorBox} role="alert">
                <p>Cannot reach JabRef at http://localhost:{unreachablePort}.</p>
                <ul>
                  <li>Check the port number. It is set in JabRef under Preferences → Network. The default is {DEFAULT_JABREF_PORT}.</li>
                  <li>Start the JabRef window on this computer. Import only works while the GUI is open.</li>
                  <li>Turn on the HTTP server in those same preferences, then apply the port again.</li>
                </ul>
              </div>
            )}
            {connectionError && connectionError !== "unreachable" && (
              <p className={styles.error} role="alert">
                {connectionError}
              </p>
            )}
          </li>

          {connected && (
            <li className={styles.step}>
              <h2 className={styles.stepTitle}>2. Choose a project</h2>
              <Label id="jabref-export-project" label="Project" />
              {projectsFetching ? (
                <Spinner size="sm" />
              ) : (
                <SelectComponent
                  inputId="jabref-export-project"
                  options={projectOptions}
                  placeholder="Select a project"
                  value={selectedProject}
                  isSearchable
                  isDisabled={projectOptions.length === 0}
                  width="100%"
                  noOptionsMessage="No projects"
                  onChange={(value) => {
                    const next = singleOption(value);
                    setSelectedProject(next);
                    setSelectedIds([]);
                    setPickerOpen(false);
                    setReferences([]);
                    setReferencesError(null);
                    setReferencesLoading(Boolean(next));
                    setStatus(null);
                  }}
                />
              )}
              {projectsError && (
                <p className={styles.error} role="alert">
                  Could not load projects: {projectsError}
                </p>
              )}
              {!projectsFetching && !projectsError && projectOptions.length === 0 && (
                <p className={styles.note}>
                  Create a project first.{" "}
                  <Link to="/" className="hyperlink">
                    Go to dashboard
                  </Link>
                </p>
              )}
            </li>
          )}

          {connected && projectSelected && (
            <li className={styles.step}>
              <h2 className={styles.stepTitle}>3. Choose references</h2>
              <Button
                size="md"
                label={selectedIds.length > 0 ? "Change references" : "Choose references"}
                disabled={referencesLoading || references.length === 0}
                onClick={() => setPickerOpen(true)}
              />
              {referencesLoading && <p className={styles.hint}>Loading references…</p>}
              {referencesError && (
                <p className={styles.error} role="alert">
                  {referencesError}
                </p>
              )}
              {projectSelected && !referencesLoading && !referencesError && references.length === 0 && (
                <p className={styles.note}>This project has no references.</p>
              )}
              {!referencesLoading && references.length > 0 && (
                <p className={styles.summary}>
                  {selectedIds.length} of {references.length} selected.
                </p>
              )}
            </li>
          )}

          {connected && selectedIds.length > 0 && (
            <li className={styles.step}>
              <h2 className={styles.stepTitle}>4. Choose a JabRef library</h2>
              <Label id="jabref-export-library" label="JabRef library" />
              <SelectComponent
                inputId="jabref-export-library"
                options={libraryOptions}
                placeholder={librariesLoading ? "Loading libraries…" : "Select a library"}
                value={selectedLibrary}
                isSearchable
                isDisabled={!connected || librariesLoading}
                width="100%"
                noOptionsMessage="No libraries"
                onChange={(value) => {
                  setSelectedLibrary(singleOption(value));
                  setSelectedGroup(NO_GROUP_OPTION);
                  setStatus(null);
                }}
              />
              {librariesLoading ? (
                <p className={styles.hint}>Loading libraries…</p>
              ) : concreteLibraryCount === 0 && !librariesError ? (
                <p className={styles.note}>
                  No saved library is open. You can target the library currently focused in JabRef.
                </p>
              ) : null}
              {librariesError && (
                <p className={styles.error} role="alert">
                  {librariesError}
                </p>
              )}
            </li>
          )}

          {connected && selectedIds.length > 0 && selectedLibrary && (
            <li className={styles.step}>
              <h2 className={styles.stepTitle}>5. Choose a group</h2>
              <Label id="jabref-export-group" label="JabRef group" />
              <SelectComponent
                inputId="jabref-export-group"
                options={groupOptions}
                placeholder={groupsLoading ? "Loading groups…" : "Select a group"}
                value={selectedGroup}
                isSearchable
                isDisabled={groupsLoading}
                width="100%"
                noOptionsMessage="No groups"
                onChange={(value) => {
                  setSelectedGroup(singleOption(value) ?? NO_GROUP_OPTION);
                  setStatus(null);
                }}
              />
              <p className={styles.hint}>Optional. Leave this as import without a group, or pick one.</p>
              {groupsLoading && <p className={styles.hint}>Loading groups…</p>}
              {groupsNote && <p className={styles.note}>{groupsNote}</p>}
            </li>
          )}
        </ol>

        {pickerOpen && selectedProject && (
          <ReferencePicker
            projectName={selectedProject.label}
            references={references}
            initialIds={selectedIds}
            onCancel={() => setPickerOpen(false)}
            onConfirm={(ids) => {
              setSelectedIds(ids);
              setPickerOpen(false);
              setStatus(null);
            }}
          />
        )}

        {status && (
          <p
            className={`${styles.status} ${
              status.tone === "success"
                ? styles.success
                : status.tone === "error"
                  ? styles.failure
                  : styles.warning
            }`}
            role={status.tone === "error" ? "alert" : "status"}
            aria-live="polite"
          >
            {status.text}
          </p>
        )}

        <div className={styles.actions}>
          <Link to="/" className="hyperlink">
            Cancel
          </Link>
          <Button
            primary
            size="md"
            label="Import into JabRef"
            loading={importing}
            disabled={!canImport}
            onClick={() => {
              void handleImport();
            }}
          />
        </div>
      </div>
    </div>
  );
}
