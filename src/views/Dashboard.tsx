import { CardGrid } from "../features/dashboard/projects/ProjectGrid";
import CiteDriveLogoWithoutBorder from "../assets/icons/CiteDriveLogoWithoutBorder";
import Logotype from "../assets/Logotype";
import { CreateProjectButton } from "../features/dashboard/create/createProject";
import { Settings } from "../features/settings/Settings";
import { useRef, useState } from "react";
import { useStore } from "@nanostores/react";
import { Button } from "../components/button/Button";
import { getWorkspace, workspaceRevision, workspaceSetupRequested } from "../core/local/store";
import { useSidebarRail } from "../features/app/layout/useSidebarRail";
import { SidebarToggle } from "../features/app/layout/SidebarToggle";
import { FolderPath } from "../components/folderPath/FolderPath";

export default function Dashboard() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  useStore(workspaceRevision);
  const workspace = getWorkspace();
  const sidebar = useSidebarRail();
  const handleScroll = () => {
    if (containerRef.current) {
      const scrollTop = containerRef.current.scrollTop;
      setIsScrolled(scrollTop > 0);
    }
  };

  return (
    <div id="dashboard" className="app-shell bg-page">
      {sidebar.narrow && sidebar.open ? (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close sidebar"
          onClick={() => sidebar.setOpen(false)}
        />
      ) : null}
      <aside
        className={`app-sidebar${sidebar.collapsed ? " is-collapsed" : ""}${
          sidebar.open ? " is-open" : ""
        }`}
        style={{ paddingBottom: 32 }}
      >
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span style={{ width: 32, height: 32, flexShrink: 0 }}>
              <CiteDriveLogoWithoutBorder />
            </span>
            <span className="sidebar-logotype">
              <Logotype />
            </span>
          </div>
          {sidebar.narrow ? (
            <SidebarToggle
              open={sidebar.open}
              onToggle={() => sidebar.setOpen(!sidebar.open)}
            />
          ) : null}
        </div>
        <div className="sidebar-body flex-1 flex flex-col">
          <div className="flex flex-col gap-8" style={{ padding: "0 24px 16px 24px" }}>
            <CreateProjectButton label={"New project"} />
            <Button
              size="lg"
              label={"Switch workspace"}
              onClick={() => workspaceSetupRequested.set(true)}
            />
          </div>
          <div
            className="flex-1 flex flex-col justify-end gap-16"
            style={{ padding: "0 24px" }}
          >
            <div className="flex flex-col gap-8">
              <h3 id="help">{workspace?.meta.name ?? "CiteDrive Workspace"}</h3>
              <p className="fs-12" style={{ color: "var(--clr-text-muted)", margin: 0 }}>
                {"Projects live in this workspace as folders with project.json and library.bib."}
              </p>
              {workspace?.path ? (
                <FolderPath
                  path={workspace.path}
                  label={"Workspace folder"}
                  openLabel={"Open folder"}
                />
              ) : null}
            </div>
          </div>
        </div>
      </aside>

      <main className="main-card">
        <div
          className="flex items-center justify-between gap-16"
          style={{
            padding: "16px 24px 16px 24px",
            borderBottom: isScrolled ? "none" : "1px solid var(--clr-border)",
            zIndex: "var(--z-index-base)",
            boxShadow: isScrolled ? "var(--shadow)" : "none",
          }}
        >
          <h1 id="projects" className="fs-14 fw-600">
            {"Projects"}
          </h1>
          <Settings />
        </div>
        <div
          className="flex flex-col"
          ref={containerRef}
          onScroll={handleScroll}
          style={{
            flex: 1,
            overflowY: "auto",
          }}
        >
          <CardGrid />
        </div>
      </main>
    </div>
  );
}
