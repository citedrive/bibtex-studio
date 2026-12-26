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
import {
  DEFAULT_PROJECT_SETTINGS,
  githubConnectCli,
  githubConnectToken,
  githubCreateRepo,
  githubDevicePoll,
  githubDeviceStart,
  githubDisconnect,
  githubListRepos,
  githubPushBibliography,
  githubStatus,
  loadProjectSettings,
  overleafGitPush,
  rawGithubUrl,
  saveProjectSettings,
  tunnelStart,
  tunnelStatus,
  tunnelStop,
  tunnelUpdate,
  type DeviceStart,
  type GithubRepo,
  type GithubStatus,
  type OverleafMethod,
  type OverleafProjectSettings,
  type TunnelStatus,
} from "../../core/local/overleafBridge";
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

const METHODS: { id: OverleafMethod; title: string; detail: string }[] = [
  {
    id: "upload",
    title: "Download and upload",
    detail: "Works with every Overleaf plan.",
  },
  {
    id: "github-raw",
    title: "GitHub raw URL",
    detail: "Free Overleaf. The repository must be public.",
  },
  {
    id: "overleaf-git",
    title: "Overleaf Git",
    detail: "Premium. Push straight into the Overleaf project.",
  },
  {
    id: "github-sync",
    title: "GitHub Sync",
    detail: "Premium. Overleaf pulls the GitHub repository.",
  },
  {
    id: "tunnel",
    title: "Tunnel",
    detail: "Public URL while this computer stays on.",
  },
];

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
  const [copied, setCopied] = useState<string | null>(null);
  const [settings, setSettings] = useState<OverleafProjectSettings>(DEFAULT_PROJECT_SETTINGS);
  const [github, setGithub] = useState<GithubStatus | null>(null);
  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const [tokenInput, setTokenInput] = useState("");
  const [newRepoName, setNewRepoName] = useState("");
  const [overleafToken, setOverleafToken] = useState("");
  const [device, setDevice] = useState<DeviceStart | null>(null);
  const [tunnel, setTunnel] = useState<TunnelStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const project = projects.find((item) => item.id === selected?.value) ?? null;
  const nativePath = project ? nativeBibliographyPath(project.path, os) : "";
  const previewPath = project ? isBrowserPreviewPath(project.path) : false;
  const fileName = project ? downloadName(project.name) : "library.bib";
  const selectedRepo =
    repos.find(
      (repo) => repo.owner === settings.githubOwner && repo.name === settings.githubRepo,
    ) ?? null;
  const rawUrl =
    settings.githubOwner && settings.githubRepo
      ? rawGithubUrl(
          settings.githubOwner,
          settings.githubRepo,
          settings.githubBranch || "main",
          settings.githubPath || "library.bib",
        )
      : "";

  useEffect(() => {
    let cancelled = false;
    void listProjects()
      .then((rows) => {
        if (cancelled) return;
        const next = rows.map((item) => ({
          id: item.meta.id,
          name: item.meta.name,
          path: item.path,
          bibtex: item.bibtex,
        }));
        setProjects(next);
        if (next[0]) setSelected({ value: next[0].id, label: next[0].name });
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load projects.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    void githubStatus()
      .then((status) => {
        if (!cancelled) setGithub(status);
      })
      .catch(() => {
        if (!cancelled) {
          setGithub({
            connected: false,
            login: null,
            source: null,
            client_id_configured: false,
          });
        }
      });
    void tunnelStatus()
      .then((status) => {
        if (!cancelled) setTunnel(status);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!project) return;
    let cancelled = false;
    void loadProjectSettings(project.id).then((loaded) => {
      if (!cancelled) setSettings(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [project?.id]);

  useEffect(() => {
    if (!github?.connected) {
      setRepos([]);
      return;
    }
    let cancelled = false;
    void githubListRepos()
      .then((rows) => {
        if (!cancelled) setRepos(rows);
      })
      .catch((listError: unknown) => {
        if (!cancelled) {
          setNotice(listError instanceof Error ? listError.message : "Could not list repositories.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [github?.connected]);

  useEffect(() => {
    if (!device) return;
    const timer = window.setInterval(() => {
      void githubDevicePoll(device.device_code)
        .then(async (result) => {
          if (result.status === "connected") {
            setDevice(null);
            setGithub(await githubStatus());
            setNotice("GitHub is connected.");
          }
        })
        .catch(() => undefined);
    }, Math.max(device.interval, 5) * 1000);
    return () => window.clearInterval(timer);
  }, [device]);

  const persist = async (next: OverleafProjectSettings) => {
    setSettings(next);
    if (project) await saveProjectSettings(project.id, next);
  };

  const copyValue = async (kind: string, value: string) => {
    if (!value) return;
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

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } catch (actionError) {
      setNotice(actionError instanceof Error ? actionError.message : "The action failed.");
    } finally {
      setBusy(false);
    }
  };

  const connectGithub = () =>
    run(async () => {
      try {
        setGithub(await githubConnectCli());
        setNotice("GitHub is connected through GitHub CLI.");
      } catch {
        if (github?.client_id_configured) {
          const started = await githubDeviceStart();
          setDevice(started);
          setNotice(`Enter code ${started.user_code} at ${started.verification_uri}.`);
          return;
        }
        throw new Error("GitHub CLI is not logged in. Paste a token, or run gh auth login.");
      }
    });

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
          Overleaf runs in the cloud and cannot read a file on this computer. Choose a project and
          one of the methods below.
        </p>

        {loading ? (
          <div className="flex justify-center" style={{ padding: 24 }}>
            <Spinner size="md" />
          </div>
        ) : null}

        {!loading && error ? <p className={styles.empty}>Could not load projects: {error}</p> : null}

        {!loading && !error && projects.length === 0 ? (
          <p className={styles.empty}>
            Create a project first, then come back to connect it to Overleaf.{" "}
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

            <div className={styles.methodGrid} role="listbox" aria-label="Overleaf method">
              {METHODS.map((method) => (
                <button
                  key={method.id}
                  type="button"
                  role="option"
                  aria-selected={settings.method === method.id}
                  className={`${styles.methodButton} ${
                    settings.method === method.id ? styles.methodButtonActive : ""
                  }`}
                  onClick={() => void persist({ ...settings, method: method.id })}
                >
                  <strong>{method.title}</strong>
                  <span>{method.detail}</span>
                </button>
              ))}
            </div>

            {notice ? (
              <p className={styles.error} role="alert">
                {notice}
              </p>
            ) : null}

            {settings.method === "upload" ? (
              <>
                <div className={styles.field}>
                  <Label id="overleaf-download" label="Bibliography file" />
                  <Button
                    primary
                    size="md"
                    label={`Download ${fileName}`}
                    disabled={!project}
                    onClick={downloadLibrary}
                  />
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
                      label={copied === "path" ? "Copied path" : "Copy path"}
                      size="lg"
                      icon={<CopyIcon />}
                      disabled={!nativePath || previewPath}
                      onClick={() => void copyValue("path", nativePath)}
                    />
                  </div>
                </div>
                <ol className={styles.steps} style={{ marginTop: 24 }}>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>1. Download the library</h2>
                    <p className={styles.summary}>Download {fileName} from this page.</p>
                  </li>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>2. Upload it in Overleaf</h2>
                    <p className={styles.summary}>
                      In the Overleaf project, choose Upload and select the downloaded file.
                    </p>
                  </li>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>3. Refresh after library changes</h2>
                    <p className={styles.summary}>
                      Download the file again, replace the copy in Overleaf, and recompile.
                    </p>
                  </li>
                </ol>
              </>
            ) : null}

            {settings.method === "github-raw" || settings.method === "github-sync" ? (
              <>
                <div className={styles.field}>
                  <Label id="overleaf-github" label="GitHub" />
                  <p className={styles.hint}>
                    {github?.connected
                      ? `Connected as ${github.login}${github.source === "cli" ? " through GitHub CLI" : ""}.`
                      : "Connect GitHub to list repositories and push library.bib."}
                  </p>
                  <div className={styles.buttonRow}>
                    <Button
                      primary
                      size="md"
                      label={github?.connected ? "Reconnect GitHub" : "Connect GitHub"}
                      disabled={busy}
                      onClick={() => void connectGithub()}
                    />
                    {github?.connected ? (
                      <Button
                        size="md"
                        label="Disconnect token"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            setGithub(await githubDisconnect());
                          })
                        }
                      />
                    ) : null}
                  </div>
                  {device ? (
                    <p className={styles.hint}>
                      Open {device.verification_uri} and enter {device.user_code}.
                    </p>
                  ) : null}
                  <div className={styles.field}>
                    <Label id="overleaf-github-token" label="Or paste a GitHub token" />
                    <div className={styles.portRow}>
                      <div className={styles.portInput}>
                        <Input
                          id="overleaf-github-token"
                          name="overleaf-github-token"
                          type="password"
                          size="md"
                          value={tokenInput}
                          onChange={(event) => setTokenInput(event.target.value)}
                        />
                      </div>
                      <Button
                        size="md"
                        label="Save token"
                        disabled={busy || !tokenInput.trim()}
                        onClick={() =>
                          void run(async () => {
                            setGithub(await githubConnectToken(tokenInput));
                            setTokenInput("");
                            setNotice("GitHub token saved.");
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                {github?.connected ? (
                  <>
                    <div className={styles.field}>
                      <Label id="overleaf-repo" label="Repository" />
                      <SelectComponent
                        inputId="overleaf-repo"
                        options={repos.map((repo) => ({
                          value: repo.full_name,
                          label: `${repo.full_name}${repo.private ? " (private)" : ""}`,
                        }))}
                        placeholder="Select a repository"
                        value={
                          selectedRepo
                            ? { value: selectedRepo.full_name, label: selectedRepo.full_name }
                            : settings.githubOwner && settings.githubRepo
                              ? {
                                  value: `${settings.githubOwner}/${settings.githubRepo}`,
                                  label: `${settings.githubOwner}/${settings.githubRepo}`,
                                }
                              : null
                        }
                        isSearchable
                        width="100%"
                        onChange={(value) => {
                          const option = value as Option | null;
                          const repo = repos.find((item) => item.full_name === option?.value);
                          if (!repo) return;
                          void persist({
                            ...settings,
                            githubOwner: repo.owner,
                            githubRepo: repo.name,
                            githubBranch: repo.default_branch || "main",
                          });
                        }}
                      />
                    </div>
                    <div className={styles.field}>
                      <Label id="overleaf-new-repo" label="Or create a public repository" />
                      <div className={styles.portRow}>
                        <div className={styles.portInput}>
                          <Input
                            id="overleaf-new-repo"
                            name="overleaf-new-repo"
                            type="text"
                            size="md"
                            value={newRepoName}
                            placeholder="thesis-bibliography"
                            onChange={(event) => setNewRepoName(event.target.value)}
                          />
                        </div>
                        <Button
                          size="md"
                          label="Create"
                          disabled={busy || !newRepoName.trim()}
                          onClick={() =>
                            void run(async () => {
                              const created = await githubCreateRepo(newRepoName);
                              setRepos((current) => [created, ...current]);
                              setNewRepoName("");
                              await persist({
                                ...settings,
                                githubOwner: created.owner,
                                githubRepo: created.name,
                                githubBranch: created.default_branch || "main",
                              });
                              setNotice(`Created ${created.full_name}.`);
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className={styles.field}>
                      <Label id="overleaf-branch" label="Branch" />
                      <Input
                        id="overleaf-branch"
                        name="overleaf-branch"
                        type="text"
                        size="md"
                        value={settings.githubBranch}
                        onChange={(event) =>
                          void persist({ ...settings, githubBranch: event.target.value })
                        }
                      />
                    </div>
                    <div className={styles.field}>
                      <Label id="overleaf-repo-path" label="File path in the repository" />
                      <Input
                        id="overleaf-repo-path"
                        name="overleaf-repo-path"
                        type="text"
                        size="md"
                        value={settings.githubPath}
                        onChange={(event) =>
                          void persist({ ...settings, githubPath: event.target.value })
                        }
                      />
                    </div>
                    {rawUrl ? (
                      <div className={styles.field}>
                        <Label id="overleaf-raw-url" label="Raw URL" />
                        <div className={styles.portRow}>
                          <div className={styles.portInput}>
                            <Input
                              id="overleaf-raw-url"
                              name="overleaf-raw-url"
                              type="text"
                              size="md"
                              readOnly
                              value={rawUrl}
                            />
                          </div>
                          <IconButton
                            label={copied === "raw" ? "Copied URL" : "Copy URL"}
                            size="lg"
                            icon={<CopyIcon />}
                            onClick={() => void copyValue("raw", rawUrl)}
                          />
                        </div>
                        {selectedRepo?.private || repos.find((repo) => repo.full_name === `${settings.githubOwner}/${settings.githubRepo}`)?.private ? (
                          <p className={styles.error} role="alert">
                            This repository is private. Overleaf cannot fetch a private raw URL
                            without a login. Use a public repository for the raw URL method, or use
                            GitHub Sync with a premium Overleaf plan.
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                    <div className={styles.buttonRow}>
                      <Button
                        primary
                        size="md"
                        label="Push bibliography to GitHub"
                        disabled={busy || !project || !settings.githubOwner || !settings.githubRepo}
                        onClick={() =>
                          void run(async () => {
                            if (!project) return;
                            await persist(settings);
                            const result = await githubPushBibliography({
                              projectId: project.id,
                              owner: settings.githubOwner,
                              repo: settings.githubRepo,
                              branch: settings.githubBranch,
                              path: settings.githubPath,
                              bibtex: project.bibtex,
                            });
                            setNotice(
                              result.unchanged
                                ? "GitHub already had this bibliography."
                                : "Pushed library.bib to GitHub.",
                            );
                          })
                        }
                      />
                    </div>
                  </>
                ) : null}

                <ol className={styles.steps} style={{ marginTop: 24 }}>
                  {settings.method === "github-raw" ? (
                    <>
                      <li className={styles.step}>
                        <h2 className={styles.stepTitle}>1. Push the bibliography</h2>
                        <p className={styles.summary}>
                          Connect GitHub, choose or create a public repository, and push.
                        </p>
                      </li>
                      <li className={styles.step}>
                        <h2 className={styles.stepTitle}>2. Link the raw URL in Overleaf</h2>
                        <p className={styles.summary}>
                          In Overleaf choose New file, then From External URL, and paste the raw URL.
                        </p>
                      </li>
                      <li className={styles.step}>
                        <h2 className={styles.stepTitle}>3. Refresh after changes</h2>
                        <p className={styles.summary}>
                          Push again from this page, then open the linked file in Overleaf and click
                          Refresh.
                        </p>
                      </li>
                    </>
                  ) : (
                    <>
                      <li className={styles.step}>
                        <h2 className={styles.stepTitle}>1. Link Overleaf to GitHub</h2>
                        <p className={styles.summary}>
                          GitHub Sync is a premium Overleaf feature. Create a new Overleaf project
                          from the repository, or create a new repository from the Overleaf project.
                        </p>
                      </li>
                      <li className={styles.step}>
                        <h2 className={styles.stepTitle}>2. Push from BibTeX Studio</h2>
                        <p className={styles.summary}>
                          Choose the same repository and push library.bib.
                        </p>
                      </li>
                      <li className={styles.step}>
                        <h2 className={styles.stepTitle}>3. Pull in Overleaf</h2>
                        <p className={styles.summary}>
                          In the Overleaf project open Integrations, then GitHub, and pull the new
                          changes.
                        </p>
                      </li>
                    </>
                  )}
                </ol>
              </>
            ) : null}

            {settings.method === "overleaf-git" ? (
              <>
                <div className={styles.field}>
                  <Label id="overleaf-clone-url" label="Overleaf Git URL" />
                  <Input
                    id="overleaf-clone-url"
                    name="overleaf-clone-url"
                    type="text"
                    size="md"
                    value={settings.overleafCloneUrl}
                    placeholder="https://git.overleaf.com/project-id"
                    onChange={(event) =>
                      void persist({ ...settings, overleafCloneUrl: event.target.value })
                    }
                  />
                  <p className={styles.hint}>
                    In the Overleaf project open Integrations, then Git, and copy the clone URL.
                    Overleaf Git is a premium feature.
                  </p>
                </div>
                <div className={styles.field}>
                  <Label id="overleaf-git-token" label="Overleaf Git token" />
                  <Input
                    id="overleaf-git-token"
                    name="overleaf-git-token"
                    type="password"
                    size="md"
                    value={overleafToken}
                    placeholder="Leave blank to reuse the saved token"
                    onChange={(event) => setOverleafToken(event.target.value)}
                  />
                </div>
                <div className={styles.buttonRow}>
                  <Button
                    primary
                    size="md"
                    label="Push bibliography to Overleaf"
                    disabled={busy || !project || !settings.overleafCloneUrl.trim()}
                    onClick={() =>
                      void run(async () => {
                        if (!project) return;
                        await persist(settings);
                        const result = await overleafGitPush({
                          projectId: project.id,
                          cloneUrl: settings.overleafCloneUrl,
                          token: overleafToken,
                          bibtex: project.bibtex,
                        });
                        setOverleafToken("");
                        setNotice(
                          result.unchanged
                            ? "Overleaf already had this bibliography."
                            : "Pushed library.bib to Overleaf.",
                        );
                      })
                    }
                  />
                </div>
                <ol className={styles.steps} style={{ marginTop: 24 }}>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>1. Copy the Git URL and token</h2>
                    <p className={styles.summary}>
                      Create a Git authentication token in the Overleaf account settings. The Git
                      user name is git.
                    </p>
                  </li>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>2. Push library.bib</h2>
                    <p className={styles.summary}>
                      BibTeX Studio clones the Overleaf project locally, writes library.bib, and
                      pushes.
                    </p>
                  </li>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>3. Cite in Overleaf</h2>
                    <p className={styles.summary}>
                      Point the document at library.bib and push again after the library changes.
                    </p>
                  </li>
                </ol>
              </>
            ) : null}

            {settings.method === "tunnel" ? (
              <>
                <p className={styles.hint}>
                  A tunnel makes this bibliography readable on the public internet. The JabRef
                  server is not exposed. Overleaf needs a direct HTTPS download URL.
                </p>
                <div className={styles.buttonRow}>
                  <Button
                    primary
                    size="md"
                    label={tunnel?.running ? "Update tunnel bibliography" : "Start tunnel"}
                    disabled={busy || !project}
                    onClick={() =>
                      void run(async () => {
                        if (!project) return;
                        const status = tunnel?.running
                          ? await tunnelUpdate(project.bibtex)
                          : await tunnelStart(project.bibtex);
                        setTunnel(status);
                        setNotice(
                          status.public_url
                            ? "Tunnel is running."
                            : "Local bibliography server is running. Start cloudflared or paste a public URL.",
                        );
                      })
                    }
                  />
                  {tunnel?.running ? (
                    <Button
                      size="md"
                      label="Stop tunnel"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          setTunnel(await tunnelStop());
                        })
                      }
                    />
                  ) : null}
                </div>
                {tunnel?.local_url ? (
                  <p className={styles.hint}>Local URL: {tunnel.local_url}</p>
                ) : null}
                {!tunnel?.cloudflared ? (
                  <p className={styles.hint}>
                    cloudflared was not found. Install it to create a free temporary public URL, or
                    paste a public URL from another tunnel.
                  </p>
                ) : null}
                <div className={styles.field}>
                  <Label id="overleaf-tunnel-url" label="Public URL for Overleaf" />
                  <div className={styles.portRow}>
                    <div className={styles.portInput}>
                      <Input
                        id="overleaf-tunnel-url"
                        name="overleaf-tunnel-url"
                        type="text"
                        size="md"
                        value={tunnel?.public_url || settings.tunnelPublicUrl}
                        onChange={(event) =>
                          void persist({ ...settings, tunnelPublicUrl: event.target.value })
                        }
                      />
                    </div>
                    <IconButton
                      label={copied === "tunnel" ? "Copied URL" : "Copy URL"}
                      size="lg"
                      icon={<CopyIcon />}
                      disabled={!(tunnel?.public_url || settings.tunnelPublicUrl)}
                      onClick={() =>
                        void copyValue("tunnel", tunnel?.public_url || settings.tunnelPublicUrl)
                      }
                    />
                  </div>
                </div>
                <ol className={styles.steps} style={{ marginTop: 24 }}>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>1. Start the tunnel</h2>
                    <p className={styles.summary}>
                      Keep BibTeX Studio open. If cloudflared is installed, the public URL appears
                      here.
                    </p>
                  </li>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>2. Link the URL in Overleaf</h2>
                    <p className={styles.summary}>
                      Choose From External URL and paste the public bibliography URL.
                    </p>
                  </li>
                  <li className={styles.step}>
                    <h2 className={styles.stepTitle}>3. Refresh after changes</h2>
                    <p className={styles.summary}>
                      Update the tunnel bibliography, then click Refresh on the linked file in
                      Overleaf.
                    </p>
                  </li>
                </ol>
              </>
            ) : null}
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
