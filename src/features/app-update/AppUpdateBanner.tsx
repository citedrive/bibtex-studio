import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { isTauri } from "../../core/local/storage";

type AppUpdateInfo = {
  version: string;
  currentVersion: string;
  notes?: string | null;
  htmlUrl: string;
  installable: boolean;
};

type DownloadProgress = {
  downloaded: number;
  contentLength?: number | null;
};

type BannerState =
  | { kind: "hidden" }
  | { kind: "available"; update: AppUpdateInfo }
  | { kind: "downloading"; update: AppUpdateInfo; percent: number | null }
  | { kind: "installing"; update: AppUpdateInfo }
  | { kind: "restarting"; update: AppUpdateInfo }
  | { kind: "manual"; update: AppUpdateInfo; message: string };

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

function progressPercent(progress: DownloadProgress): number | null {
  if (!progress.contentLength || progress.contentLength <= 0) return null;
  return Math.min(100, Math.round((progress.downloaded / progress.contentLength) * 100));
}

export function AppUpdateBanner() {
  const [state, setState] = useState<BannerState>({ kind: "hidden" });
  const installing = useRef(false);

  useEffect(() => {
    if (!isTauri() || import.meta.env.DEV) return;

    let cancelled = false;
    let interval: number | undefined;
    const unlisteners: Array<() => void> = [];

    const applyUpdate = async (update: AppUpdateInfo) => {
      if (!update.installable) {
        setState({
          kind: "manual",
          update,
          message: `BibTeX Studio ${update.version} is available on GitHub. Download and install it to update.`,
        });
        return;
      }
      if (installing.current) return;
      installing.current = true;
      setState({ kind: "available", update });
      setState({ kind: "downloading", update, percent: null });
      try {
        await invoke("install_app_update");
        if (cancelled) return;
        setState({ kind: "restarting", update });
        await invoke("restart_app");
      } catch (error) {
        installing.current = false;
        if (cancelled) return;
        setState({
          kind: "manual",
          update,
          message:
            error instanceof Error
              ? `Could not install BibTeX Studio ${update.version}. ${error.message}`
              : `Could not install BibTeX Studio ${update.version}.`,
        });
      }
    };

    const checkForUpdate = async () => {
      if (installing.current) return;
      try {
        const update = await invoke<AppUpdateInfo | null>("check_app_update");
        if (cancelled || !update) return;
        await applyUpdate(update);
      } catch {
        // Stay quiet when the computer is offline or GitHub cannot be reached.
      }
    };

    void listen<DownloadProgress>("app-update-progress", (event) => {
      setState((current) => {
        if (current.kind !== "downloading" && current.kind !== "available") {
          return current;
        }
        return {
          kind: "downloading",
          update: current.update,
          percent: progressPercent(event.payload),
        };
      });
    }).then((stop) => {
      if (cancelled) stop();
      else unlisteners.push(stop);
    });

    void listen("app-update-finished", () => {
      setState((current) => {
        if (current.kind === "hidden" || current.kind === "manual") return current;
        return { kind: "installing", update: current.update };
      });
    }).then((stop) => {
      if (cancelled) stop();
      else unlisteners.push(stop);
    });

    void checkForUpdate();
    interval = window.setInterval(() => {
      void checkForUpdate();
    }, CHECK_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (interval) window.clearInterval(interval);
      for (const stop of unlisteners) stop();
    };
  }, []);

  if (state.kind === "hidden") return null;

  const version = state.update.version;
  let message = `BibTeX Studio ${version} is available. Installing the update…`;
  if (state.kind === "downloading") {
    message =
      state.percent === null
        ? `Downloading BibTeX Studio ${version}…`
        : `Downloading BibTeX Studio ${version}… ${state.percent}%`;
  } else if (state.kind === "installing") {
    message = `Installing BibTeX Studio ${version}…`;
  } else if (state.kind === "restarting") {
    message = `Update installed. Restarting BibTeX Studio…`;
  } else if (state.kind === "manual") {
    message = state.message;
  }

  return (
    <div className="app-update-banner" role="status" aria-live="polite">
      <p className="app-update-banner-copy">{message}</p>
      {state.kind === "manual" ? (
        <a
          className="app-update-banner-link"
          href={state.update.htmlUrl}
          target="_blank"
          rel="noreferrer"
        >
          Open GitHub release
        </a>
      ) : null}
    </div>
  );
}
