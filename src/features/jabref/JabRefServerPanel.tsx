import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "@nanostores/react";

import { Button } from "../../components/button/Button";
import { Input } from "../../components/formField/Input";
import { Label } from "../../components/formField/Label";
import {
  jabrefServerStatus,
  startJabRefServer,
  stopJabRefServer,
  type JabRefServerStatus,
} from "../../core/local/jabrefBridge";
import { parseJabRefPort } from "../../core/stores/jabrefPortStore";
import {
  DEFAULT_BRIDGE_PORT,
  jabrefServerPortStore,
} from "../../core/stores/jabrefServerStore";

import styles from "./styles.module.css";

export function JabRefServerPanel({ onClose }: { onClose: () => void }) {
  const storedPort = useStore(jabrefServerPortStore);
  const [portInput, setPortInput] = useState(storedPort);
  const [status, setStatus] = useState<JabRefServerStatus>({
    running: false,
    port: null,
    origin: null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void jabrefServerStatus()
      .then(setStatus)
      .catch((statusError: unknown) => {
        setError(statusError instanceof Error ? statusError.message : "Could not read server status.");
      });
  }, []);

  const portError =
    parseJabRefPort(portInput) === null ? "Enter an integer port from 1 to 65535." : null;
  const origin = status.origin ?? `http://127.0.0.1:${portInput || DEFAULT_BRIDGE_PORT}/`;

  const handleStart = async () => {
    if (portError) return;
    setBusy(true);
    setError(null);
    try {
      jabrefServerPortStore.set(portInput);
      setStatus(await startJabRefServer(portInput));
      window.alertToast("Local JabRef server started.", "success");
    } catch (startError) {
      const message = startError instanceof Error ? startError.message : "Could not start the server.";
      setError(message);
      window.alertToast(message, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    setBusy(true);
    setError(null);
    try {
      setStatus(await stopJabRefServer());
      window.alertToast("Local JabRef server stopped.", "success");
    } catch (stopError) {
      const message = stopError instanceof Error ? stopError.message : "Could not stop the server.";
      setError(message);
      window.alertToast(message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.page} style={{ height: "auto", padding: 0, background: "transparent" }}>
      <div className={styles.card} style={{ width: "100%", margin: 0, boxShadow: "none" }}>
        <h1 className={styles.title}>JabRef bridge</h1>
        <p className={styles.subtitle}>
          Start the local server, then set JabRef Server address and Web address to the same URL.
        </p>
        <Label id="jabref-bridge-port" label="Server port" />
        <div className={styles.portRow}>
          <div className={styles.portInput}>
            <Input
              id="jabref-bridge-port"
              name="jabref-bridge-port"
              type="text"
              size="md"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              value={portInput}
              onChange={(event) => setPortInput(event.target.value)}
            />
          </div>
          {status.running ? (
            <Button size="md" label="Stop" loading={busy} onClick={() => void handleStop()} />
          ) : (
            <Button
              primary
              size="md"
              label="Start"
              loading={busy}
              disabled={portError !== null}
              onClick={() => void handleStart()}
            />
          )}
        </div>
        {portError ? <p className={styles.error}>{portError}</p> : null}
        <p className={styles.hint}>
          {status.running
            ? `Running at ${origin}`
            : `Default port is ${DEFAULT_BRIDGE_PORT}. The server stays off until you start it.`}
        </p>
        <p className={styles.note}>Server address: {origin}</p>
        <p className={styles.note}>Web address: {origin}</p>
        {error ? <p className={styles.error}>{error}</p> : null}
        <div className={styles.actions}>
          <Link to="/jabref/import" className="hyperlink" onClick={onClose}>
            Import from JabRef
          </Link>
          <Link to="/jabref/export" className="hyperlink" onClick={onClose}>
            Import into JabRef
          </Link>
        </div>
        <div className={styles.actions}>
          <Button size="md" label="Close" onClick={onClose} />
        </div>
      </div>
    </div>
  );
}
