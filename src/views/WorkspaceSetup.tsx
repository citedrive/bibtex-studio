import { useState } from "react";
import CiteDriveLogoWithoutBorder from "../assets/icons/CiteDriveLogoWithoutBorder";
import Logotype from "../assets/Logotype";
import { Button } from "../components/button/Button";
import { Input } from "../components/formField/Input";
import { Label } from "../components/formField/Label";
import {
  createWorkspace,
  getWorkspace,
  loadConfiguredWorkspace,
  openWorkspace,
  workspaceIssueMessage,
} from "../core/local/store";
import type { LoadedWorkspace, WorkspaceIssue } from "../core/local/types";
import { openFolder } from "../core/local/storage";

type WorkspaceSetupProps = {
  issue: WorkspaceIssue | null;
  onReady: (workspace: LoadedWorkspace) => void;
};

export default function WorkspaceSetup({ issue, onReady }: WorkspaceSetupProps) {
  const current = getWorkspace();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [opening, setOpening] = useState(false);
  const [keeping, setKeeping] = useState(false);

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      onReady(await createWorkspace(name));
    } catch (error) {
      window.alertToast(error instanceof Error ? error.message : String(error), "error");
    } finally {
      setCreating(false);
    }
  };

  const handleOpen = async () => {
    setOpening(true);
    try {
      const workspace = await openWorkspace();
      if (workspace) onReady(workspace);
    } catch (error) {
      window.alertToast(error instanceof Error ? error.message : String(error), "error");
    } finally {
      setOpening(false);
    }
  };

  return (
    <div id="workspace-setup" className="app-shell bg-page">
      <aside className="app-sidebar" style={{ paddingBottom: 32 }}>
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span style={{ width: 32, height: 32, flexShrink: 0 }}>
              <CiteDriveLogoWithoutBorder />
            </span>
            <span className="sidebar-logotype">
              <Logotype />
            </span>
          </div>
        </div>
        <div
          className="sidebar-body flex-1 flex flex-col justify-end gap-16"
          style={{ padding: "0 24px" }}
        >
          <div>
            <h3>{"CiteDrive Workspace"}</h3>
            <p className="fs-12" style={{ color: "var(--clr-text-muted)", marginTop: 8 }}>
              {"A workspace is the root folder for every project."}
            </p>
          </div>
        </div>
      </aside>

      <main className="main-card">
        <div
          className="flex items-center justify-between gap-16"
          style={{
            padding: "16px 24px",
            borderBottom: "1px solid var(--clr-border)",
          }}
        >
          <h1 className="fs-14 fw-600">{"Set up workspace"}</h1>
        </div>
        <div
          className="flex flex-col gap-24"
          style={{ padding: 24, maxWidth: 520 }}
        >
          <p className="fs-14" style={{ color: "var(--clr-text-muted)", margin: 0 }}>
            {"Create a new workspace or open an existing folder. The path is saved and loaded on the next launch."}
          </p>

          {issue ? (
            <div
              role="alert"
              className="flex flex-col gap-8"
              style={{
                padding: 16,
                border: "1px solid var(--clr-border)",
                borderRadius: "var(--br-md)",
              }}
            >
              <h2 className="fs-14 fw-600" style={{ margin: 0 }}>
                {"Workspace unavailable"}
              </h2>
              <p className="fs-14" style={{ color: "var(--clr-text-muted)", margin: 0 }}>
                {workspaceIssueMessage(issue)}
              </p>
              <p
                className="fs-12"
                style={{
                  color: "var(--clr-text-muted)",
                  margin: 0,
                  overflowWrap: "anywhere",
                }}
              >
                {issue.path}
              </p>
              {issue.reason !== "missing-folder" ? (
                <div>
                  <Button
                    size="md"
                    label={"Open folder"}
                    onClick={() => {
                      void openFolder(issue.path).catch((error: unknown) => {
                        window.alertToast(
                          error instanceof Error ? error.message : String(error),
                          "error",
                        );
                      });
                    }}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleCreate} className="flex flex-col gap-16">
            <div>
              <h2 className="fs-14 fw-600" style={{ margin: "0 0 8px" }}>
                {"Create Workspace"}
              </h2>
              <p className="fs-12" style={{ color: "var(--clr-text-muted)", margin: "0 0 12px" }}>
                {"Enter a name, then choose where the workspace folder should be stored."}
              </p>
              <Label id="workspace-name" label={"Workspace name"} />
              <Input
                id="workspace-name"
                name="workspace-name"
                placeholder={"Research"}
                type="text"
                size="md"
                autoFocus
                autoComplete="off"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div>
              <Button
                primary
                type="submit"
                size="lg"
                label={"Create Workspace"}
                loading={creating}
                disabled={!name.trim() || creating || opening || keeping}
              />
            </div>
          </form>

          <div className="flex flex-col gap-16">
            <h2 className="fs-14 fw-600" style={{ margin: 0 }}>
              {"Open Workspace"}
            </h2>
            <p className="fs-12" style={{ color: "var(--clr-text-muted)", margin: 0 }}>
              {"Select the workspace folder that holds your project folders."}
            </p>
            <div>
              <Button
                size="lg"
                label={"Open Workspace"}
                loading={opening}
                disabled={creating || opening || keeping}
                onClick={handleOpen}
              />
            </div>
          </div>

          {current && !issue ? (
            <Button
              size="md"
              label={"Keep current workspace"}
              loading={keeping}
              disabled={creating || opening || keeping}
              onClick={() => {
                setKeeping(true);
                void loadConfiguredWorkspace()
                  .then((workspace) => {
                    if (workspace) onReady(workspace);
                  })
                  .finally(() => setKeeping(false));
              }}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}
