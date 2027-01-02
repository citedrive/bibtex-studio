import { Settings } from "../features/settings/Settings";
import CiteDriveLogoWithoutBorder from "../assets/icons/CiteDriveLogoWithoutBorder";
import { Link, useNavigate, useParams } from "react-router-dom";
import Groups from "../features/groups/Groups";
import Search from "../features/app/search-bar/Search";
import { useEffect, useRef, useState } from "react";
import { Toolbar } from "../features/app/tool-bar/Toolbar";
import ReferenceList from "../features/app/references/ReferenceList";
import { BibtexEntryEditor } from "../features/bibtex-editor";
import AddReferenceMenu from "../features/app/tool-bar/AddReferenceMenu";
import { resetTags } from "../core/stores/tagStore";
import { setEditorMode } from "../core/stores/editorModeStore";
import { useSidebarRail } from "../features/app/layout/useSidebarRail";
import { SidebarToggle } from "../features/app/layout/SidebarToggle";
import { FolderPath } from "../components/folderPath/FolderPath";
import { loadProject } from "../core/local/store";
import { useLocalData } from "../core/local/hooks";

function Project() {
  const { uuid, title } = useParams();
  const navigate = useNavigate();
  const project = useLocalData(() => loadProject(uuid || ""), [uuid], !uuid);
  const [isViewExtended, setIsViewExtended] = useState<boolean>(false);

  useEffect(() => {
    if (project.error?.message === "Project is not in the current workspace.") {
      navigate("/", { replace: true });
    }
  }, [navigate, project.error]);
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editorId, setEditorId] = useState<string | null>(null);
  const LENGTH = 25;
  const sidebar = useSidebarRail();

  function handleClick(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    setEditorMode("text");
    setEditorId(id);
    setEditorOpen(true);
  }

  const containerRef = useRef<HTMLUListElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);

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
      >
        <div className="sidebar-header">
          <Link
            to="/"
            style={{ flexShrink: 0, width: 32, height: 32 }}
            onClick={() => {
              resetTags();
            }}
          >
            <span className="visually-hidden">Back to projects</span>
            <CiteDriveLogoWithoutBorder />
          </Link>
          <h1
            className="sidebar-title fs-18 fw-400 line-clamp-1"
            style={{ fontSize: "var(--16px)" }}
          >
            {title}
          </h1>
          {sidebar.narrow ? (
            <SidebarToggle
              open={sidebar.open}
              onToggle={() => sidebar.setOpen(!sidebar.open)}
            />
          ) : null}
        </div>
        <div className="sidebar-body flex-1 flex flex-col">
          <div className="flex-1">
            <Groups />
          </div>
          {project.data?.path ? (
            <div style={{ padding: "16px 24px 24px" }}>
              <FolderPath
                path={project.data.path}
                label={"Project folder"}
                openLabel={"Open folder"}
              />
            </div>
          ) : null}
        </div>
      </aside>
      <main className="main-card">
        <div className="project-header">
          <div className="project-header-filters">
            <div className="project-search">
              <Search />
            </div>
          </div>
          <div className="project-header-actions">
            <AddReferenceMenu />
            <Settings />
          </div>
        </div>

        <div
          className="project-toolbar"
          style={{
            boxShadow: isScrolled ? "var(--scroll-shadow)" : "none",
          }}
        >
          <Toolbar
            isViewExtended={isViewExtended}
            setIsViewExtended={setIsViewExtended}
          />
        </div>

        <div className="reference-workspace">
          <div id="dialog_list" className="reference-list-pane">
            <ReferenceList
              ref={containerRef}
              handleScroll={handleScroll}
              view={isViewExtended}
              length={LENGTH}
              handleClick={handleClick}
            />
          </div>
          <BibtexEntryEditor
            bibtex="test"
            editorOpen={editorOpen}
            setEditorOpen={setEditorOpen}
            id={editorId}
          />
        </div>
      </main>
    </div>
  );
}

export default Project;
