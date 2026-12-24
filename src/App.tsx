import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { ToastProvider } from "./components/toast/useToast";
import {
  loadConfiguredWorkspace,
  workspaceRevision,
  workspaceSetupRequested,
} from "./core/local/store";
import type { LoadedWorkspace } from "./core/local/types";
import WorkspaceSetup from "./views/WorkspaceSetup";

const Project = lazy(() => import("./views/App"));
const Dashboard = lazy(() => import("./views/Dashboard"));

const LoadingFallback = () => (
  <div className="flex items-center justify-center h-screen">
    <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
  </div>
);

function App() {
  const revision = useStore(workspaceRevision);
  const setupRequested = useStore(workspaceSetupRequested);
  const [ready, setReady] = useState(false);
  const [workspace, setWorkspace] = useState<LoadedWorkspace | null>(null);

  useEffect(() => {
    void loadConfiguredWorkspace().then((loaded) => {
      setWorkspace(loaded);
      setReady(true);
    });
  }, [revision]);

  return (
    <>
      <ToastProvider />
      {!ready ? (
        <LoadingFallback />
      ) : !workspace || setupRequested ? (
        <WorkspaceSetup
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
              <Route path="/:uuid/:title" element={<Project />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </HashRouter>
      )}
    </>
  );
}

export default App;
