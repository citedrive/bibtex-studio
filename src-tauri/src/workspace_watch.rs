use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use tauri::{AppHandle, Emitter, State};

pub struct WorkspaceWatchState {
    next_id: AtomicU64,
    active: Mutex<Option<ActiveWatch>>,
}

struct ActiveWatch {
    id: u64,
    stop: Arc<AtomicBool>,
    _watcher: RecommendedWatcher,
}

impl WorkspaceWatchState {
    pub fn new() -> Self {
        Self {
            next_id: AtomicU64::new(1),
            active: Mutex::new(None),
        }
    }

    fn stop_locked(active: &mut Option<ActiveWatch>) {
        if let Some(current) = active.take() {
            current.stop.store(true, Ordering::SeqCst);
        }
    }
}

#[tauri::command]
pub fn watch_workspace(
    app: AppHandle,
    state: State<WorkspaceWatchState>,
    path: String,
) -> Result<u64, String> {
    if !Path::new(&path).is_dir() {
        return Err("This folder is missing.".to_string());
    }

    let mut guard = state.active.lock().map_err(|error| error.to_string())?;
    WorkspaceWatchState::stop_locked(&mut guard);

    let stop = Arc::new(AtomicBool::new(false));
    let (tx, rx) = mpsc::channel();
    let mut watcher = notify::recommended_watcher(tx).map_err(|error| error.to_string())?;
    watcher
        .watch(Path::new(&path), RecursiveMode::Recursive)
        .map_err(|error| error.to_string())?;

    let stop_thread = stop.clone();
    thread::spawn(move || {
        while !stop_thread.load(Ordering::SeqCst) {
            match rx.recv_timeout(Duration::from_millis(200)) {
                Ok(_) => {
                    loop {
                        if stop_thread.load(Ordering::SeqCst) {
                            return;
                        }
                        match rx.recv_timeout(Duration::from_millis(250)) {
                            Ok(_) => continue,
                            Err(RecvTimeoutError::Timeout) => break,
                            Err(RecvTimeoutError::Disconnected) => return,
                        }
                    }
                    if !stop_thread.load(Ordering::SeqCst) {
                        let _ = app.emit("workspace-changed", ());
                    }
                }
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => return,
            }
        }
    });

    let id = state.next_id.fetch_add(1, Ordering::SeqCst);
    *guard = Some(ActiveWatch {
        id,
        stop,
        _watcher: watcher,
    });
    Ok(id)
}

#[tauri::command]
pub fn unwatch_workspace(state: State<WorkspaceWatchState>, id: u64) -> Result<(), String> {
    let mut guard = state.active.lock().map_err(|error| error.to_string())?;
    if guard.as_ref().is_some_and(|current| current.id == id) {
        WorkspaceWatchState::stop_locked(&mut guard);
    }
    Ok(())
}
