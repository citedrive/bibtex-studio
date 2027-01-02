import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { ToastProvider } from "./components/toast/useToast";
import {
  loadConfiguredWorkspace,
  workspaceIssue,
  workspaceRevision,
  workspaceSetupRequested,
} from "./core/local/store";
import { isTauri } from "./core/local/storage";
import type { LoadedWorkspace } from "./core/local/types";
import WorkspaceSetup from "./views/WorkspaceSetup";
import { AppUpdateBanner } from "./features/app-update/AppUpdateBanner";

const Project = lazy(() => import("./views/App"));
const Dashboard = lazy(() => import("./views/Dashboard"));
const JabRefImport = lazy(() => import("./features/jabref/JabRefImport"));
const JabRefExport = lazy(() => import("./features/jabref/JabRefExport"));
const RStudioPositron = lazy(() => import("./features/integrations/RStudioPositron"));
const Overleaf = lazy(() => import("./features/integrations/Overleaf"));

const LoadingFallback = () => (
  <div className="flex items-center justify-center" style={{ height: "100%" }}>
    <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
  </div>
);

function App() {
  const revision = useStore(workspaceRevision);
  const setupRequested = useStore(workspaceSetupRequested);
  const issue = useStore(workspaceIssue);
  const [ready, setReady] = useState(false);
  const [workspace, setWorkspace] = useState<LoadedWorkspace | null>(null);

  useEffect(() => {
    void loadConfiguredWorkspace().then((loaded) => {
      setWorkspace(loaded);
      setReady(true);
    });
  }, [revision]);

  useEffect(() => {
    const revalidate = () => {
      if (document.visibilityState === "hidden") return;
      void loadConfiguredWorkspace().then((loaded) => {
        setWorkspace(loaded);
      });
    };
    window.addEventListener("focus", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    return () => {
      window.removeEventListener("focus", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
    };
  }, []);

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    void import("@tauri-apps/api/event").then(async ({ listen }) => {
      const stop = await listen<string>("app-navigate", (event) => {
        window.location.hash = `#${event.payload}`;
      });
      if (cancelled) {
        stop();
      } else {
        unlisten = stop;
      }
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  return (
    <div className="app-root">
      <ToastProvider />
      <AppUpdateBanner />
      <div className="app-root-main">
        {!ready ? (
          <LoadingFallback />
        ) : !workspace || setupRequested ? (
          <WorkspaceSetup
            issue={issue}
            onReady={(next) => {
              setWorkspace(next);
              workspaceSetupRequested.set(false);
            }}
          />
        ) : (
          <HashRouter>
            <Suspense fallback={<LoadingFallback />}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/jabref/import" element={<JabRefImport />} />
                <Route path="/jabref/export" element={<JabRefExport />} />
                <Route path="/integrations/rstudio" element={<RStudioPositron />} />
                <Route path="/integrations/overleaf" element={<Overleaf />} />
                <Route path="/:uuid/:title" element={<Project />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </HashRouter>
        )}
      </div>
    </div>
  );
}

export default App;
