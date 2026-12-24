import { Settings } from "../features/settings/Settings";
import CiteDriveLogoWithoutBorder from "../assets/icons/CiteDriveLogoWithoutBorder";
import { Link, useParams } from "react-router-dom";
import Groups from "../features/groups/Groups";
import Search from "../features/app/search-bar/Search";
import { useRef, useState } from "react";
import { Toolbar } from "../features/app/tool-bar/Toolbar";
import ReferenceList from "../features/app/references/ReferenceList";
import { BibtexEntryEditor } from "../features/bibtex-editor";
import Keywords from "../features/app/keywords/Keywords";
import AddReferenceMenu from "../features/app/tool-bar/AddReferenceMenu";
import { resetTags } from "../core/stores/tagStore";
import { setEditorMode } from "../core/stores/editorModeStore";

function Project() {
  const { title } = useParams();
  const [isViewExtended, setIsViewExtended] = useState<boolean>(false);
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editorId, setEditorId] = useState<string | null>(null);
  const LENGTH = 25;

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
    <div id="dashboard" className="flex h-vh bg-page">
      <aside
        className="flex flex-col"
        style={{ flex: "0 1 var(--sidebar-width)", paddingBottom: 0 }}
      >
        <div
          className="flex items-center gap-24"
          style={{ padding: "24px 20px" }}
        >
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
            className="fs-18 fw-400 line-clamp-1"
            style={{ fontSize: "var(--16px)" }}
          >
            {title}
          </h1>
        </div>
        <div className="flex-1">
          <Groups />
        </div>
      </aside>
      <main className="main-card">
        <div
          id=""
          className="flex items-center justify-between"
          style={{
            gap: "var(--spacing-16)",
            padding: "16px 16px 16px 16px",
            flexWrap: "wrap",
          }}
        >
          <div
            className="flex items-center"
            style={{ flex: "1 1 280px", gap: "var(--spacing-4)", flexWrap: "wrap", minWidth: 0 }}
          >
            <Search />
            <Keywords />
          </div>
          <div
            className="flex items-center"
            style={{ gap: "var(--spacing-8)", flexShrink: 0 }}
          >
            <AddReferenceMenu />
            <Settings />
          </div>
        </div>

        <div
          id=""
          className="flex items-center justify-between"
          style={{
            padding: "0 16px 16px 16px",
            borderBottom: "1px solid var(--clr-border)",
            boxShadow: isScrolled ? "var(--scroll-shadow)" : "none",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <Toolbar
            isViewExtended={isViewExtended}
            setIsViewExtended={setIsViewExtended}
          />
        </div>

        <div className="flex" style={{ flex: 1, overflowY: "auto" }}>
          <div
            id="dialog_list"
            className="flex"
            style={{ flex: 1, position: "relative" }}
          >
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
