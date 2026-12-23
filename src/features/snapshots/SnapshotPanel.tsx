import { useStore } from "@nanostores/react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Button } from "../../components/button/Button";
import { libraryRevision, loadProject, restoreSnapshot, saveSnapshot } from "../../core/local/store";
import type { ProjectSnapshot } from "../../core/local/types";

export default function SnapshotPanel() {
  const { uuid } = useParams();
  const revision = useStore(libraryRevision);
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);

  useEffect(() => {
    if (!uuid) return;
    void loadProject(uuid).then((project) => setSnapshots(project.meta.snapshots));
  }, [uuid, revision]);

  const handleSave = async () => {
    if (!uuid) return;
    try {
      await saveSnapshot(uuid);
      window.alertToast("State saved in the project folder", "success");
    } catch (error) {
      window.alertToast(error instanceof Error ? error.message : String(error), "error");
    }
  };

  const handleRestore = async (snapshotId: string) => {
    if (!uuid) return;
    try {
      await restoreSnapshot(uuid, snapshotId);
      window.alertToast("State restored", "success");
    } catch (error) {
      window.alertToast(error instanceof Error ? error.message : String(error), "error");
    }
  };

  return (
    <div style={{ padding: "16px 20px 24px" }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
        <h2 className="fs-12 fw-600">{"States"}</h2>
        <Button size="sm" label={"Save state"} onClick={handleSave} />
      </div>
      {snapshots.length === 0 ? (
        <p className="fs-12" style={{ color: "var(--clr-text-muted)" }}>
          {"No saved states yet."}
        </p>
      ) : (
        <ul className="remove-list-styles flex flex-col gap-8">
          {snapshots.map((snapshot) => (
            <li key={snapshot.id} className="flex items-center justify-between gap-8">
              <span className="fs-12 line-clamp-1">{snapshot.name}</span>
              <Button size="sm" label={"Restore"} onClick={() => handleRestore(snapshot.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
