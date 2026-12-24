import { CardGrid } from "../features/dashboard/projects/ProjectGrid";
import CiteDriveLogoWithoutBorder from "../assets/icons/CiteDriveLogoWithoutBorder";
import Logotype from "../assets/Logotype";
import { CreateProjectButton } from "../features/dashboard/create/createProject";
import { Settings } from "../features/settings/Settings";
import { useRef, useState } from "react";
import { Button } from "../components/button/Button";
import { getWorkspace, workspaceSetupRequested } from "../core/local/store";

export default function Dashboard() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const workspace = getWorkspace();
  const handleScroll = () => {
    if (containerRef.current) {
      const scrollTop = containerRef.current.scrollTop;
      setIsScrolled(scrollTop > 0);
    }
  };

  return (
    <div id="dashboard" className="flex h-vh bg-page">
      <aside
        className="flex flex-col"
        style={{ flex: "0 1 var(--sidebar-width)", paddingBottom: 32 }}
      >
        <div style={{ padding: "24px 20px" }}>
          <div className="flex items-center gap-8">
            <span style={{ width: 32, height: 32 }}>
              <CiteDriveLogoWithoutBorder />
            </span>
            <Logotype />
          </div>
        </div>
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
          <div>
            <h3 id="help">{workspace?.meta.name ?? "CiteDrive Workspace"}</h3>
            <p className="fs-12" style={{ color: "var(--clr-text-muted)", marginTop: 8 }}>
              {"Projects live in this workspace as folders with project.json and library.bib."}
            </p>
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
