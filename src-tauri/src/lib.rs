use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;

use serde::Serialize;
use serde_json::Value;
use tauri::menu::{Menu, SubmenuBuilder};
use tauri::{Emitter, Manager, State};

mod jabref_server;
mod overleaf;
mod updater;
mod workspace_watch;
use jabref_server::JabRefServer;
use overleaf::OverleafTunnel;
use updater::PendingUpdate;
use workspace_watch::WorkspaceWatchState;

#[derive(Serialize)]
struct FileStat {
    modified_ms: u64,
    size: u64,
}

fn path_buf(path: &str) -> PathBuf {
    PathBuf::from(path)
}

#[tauri::command]
fn app_data_dir(app: tauri::AppHandle) -> Result<String, String> {
    app.path()
        .app_data_dir()
        .map(|path| path.to_string_lossy().to_string())
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn join_path(parts: Vec<String>) -> Result<String, String> {
    let mut path = PathBuf::new();
    for part in parts {
        path.push(part);
    }
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn path_exists(path: String) -> bool {
    Path::new(&path).exists()
}

#[tauri::command]
fn open_path(path: String) -> Result<(), String> {
    let target = path_buf(&path);
    if !target.is_dir() {
        return Err("This folder is missing.".to_string());
    }

    #[cfg(target_os = "macos")]
    let mut command = std::process::Command::new("open");
    #[cfg(target_os = "windows")]
    let mut command = std::process::Command::new("explorer");
    #[cfg(all(unix, not(target_os = "macos")))]
    let mut command = std::process::Command::new("xdg-open");

    command
        .arg(&target)
        .spawn()
        .map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
fn path_stat(path: String) -> Result<FileStat, String> {
    let metadata = fs::metadata(path_buf(&path)).map_err(|error| error.to_string())?;
    let modified_ms = metadata
        .modified()
        .map_err(|error| error.to_string())?
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_millis() as u64;
    Ok(FileStat {
        modified_ms,
        size: metadata.len(),
    })
}

#[tauri::command]
fn create_dir(path: String) -> Result<(), String> {
    fs::create_dir_all(path_buf(&path)).map_err(|error| error.to_string())
}

#[tauri::command]
fn read_text(path: String) -> Result<String, String> {
    fs::read_to_string(path_buf(&path)).map_err(|error| error.to_string())
}

#[tauri::command]
fn write_text(path: String, contents: String) -> Result<(), String> {
    let target = path_buf(&path);
    if let Some(parent) = target.parent() {
        if !parent.exists() {
            return Err(format!(
                "Cannot write {} because the parent folder is missing.",
                target.to_string_lossy()
            ));
        }
    }
    fs::write(target, contents).map_err(|error| error.to_string())
}

#[tauri::command]
fn remove_dir(path: String) -> Result<(), String> {
    let target = path_buf(&path);
    if target.exists() {
        fs::remove_dir_all(target).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn remove_file(path: String) -> Result<(), String> {
    let target = path_buf(&path);
    if target.exists() {
        fs::remove_file(target).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn rename_path(from: String, to: String) -> Result<(), String> {
    fs::rename(path_buf(&from), path_buf(&to)).map_err(|error| error.to_string())
}

fn copy_dir_all(from: &Path, to: &Path) -> Result<(), String> {
    fs::create_dir_all(to).map_err(|error| error.to_string())?;
    for entry in fs::read_dir(from).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let dest = to.join(entry.file_name());
        if entry.file_type().map_err(|error| error.to_string())?.is_dir() {
            copy_dir_all(&entry.path(), &dest)?;
        } else {
            fs::copy(entry.path(), dest).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
fn copy_dir(from: String, to: String) -> Result<(), String> {
    copy_dir_all(Path::new(&from), Path::new(&to))
}

#[tauri::command]
fn jabref_server_status(server: State<Mutex<JabRefServer>>) -> Result<Value, String> {
    Ok(server.lock().map_err(|error| error.to_string())?.status())
}

#[tauri::command]
fn jabref_server_start(port: u16, server: State<Mutex<JabRefServer>>) -> Result<Value, String> {
    if port == 0 {
        return Err("Enter a port from 1 to 65535.".to_string());
    }
    server.lock().map_err(|error| error.to_string())?.start(port)
}

#[tauri::command]
fn jabref_server_stop(server: State<Mutex<JabRefServer>>) -> Result<Value, String> {
    let guard = server.lock().map_err(|error| error.to_string())?;
    guard.stop()?;
    Ok(guard.status())
}

fn overleaf_data_dir(tunnel: &State<Mutex<OverleafTunnel>>) -> Result<PathBuf, String> {
    Ok(tunnel
        .lock()
        .map_err(|error| error.to_string())?
        .data_dir()
        .to_path_buf())
}

#[tauri::command]
fn github_status(tunnel: State<Mutex<OverleafTunnel>>) -> Result<overleaf::GithubStatus, String> {
    overleaf::github_status(&overleaf_data_dir(&tunnel)?)
}

#[tauri::command]
fn github_connect_cli(tunnel: State<Mutex<OverleafTunnel>>) -> Result<overleaf::GithubStatus, String> {
    overleaf::github_connect_cli(&overleaf_data_dir(&tunnel)?)
}

#[tauri::command]
fn github_connect_token(
    token: String,
    tunnel: State<Mutex<OverleafTunnel>>,
) -> Result<overleaf::GithubStatus, String> {
    overleaf::github_connect_token(&overleaf_data_dir(&tunnel)?, token)
}

#[tauri::command]
fn github_disconnect(tunnel: State<Mutex<OverleafTunnel>>) -> Result<overleaf::GithubStatus, String> {
    overleaf::github_disconnect(&overleaf_data_dir(&tunnel)?)
}

#[tauri::command]
fn github_device_start() -> Result<overleaf::DeviceStart, String> {
    overleaf::github_device_start()
}

#[tauri::command]
fn github_device_poll(
    device_code: String,
    tunnel: State<Mutex<OverleafTunnel>>,
) -> Result<Value, String> {
    overleaf::github_device_poll(&overleaf_data_dir(&tunnel)?, device_code)
}

#[tauri::command]
fn github_list_repos(tunnel: State<Mutex<OverleafTunnel>>) -> Result<Vec<overleaf::GithubRepo>, String> {
    overleaf::github_list_repos(&overleaf_data_dir(&tunnel)?)
}

#[tauri::command]
fn github_create_repo(
    name: String,
    tunnel: State<Mutex<OverleafTunnel>>,
) -> Result<overleaf::GithubRepo, String> {
    overleaf::github_create_repo(&overleaf_data_dir(&tunnel)?, name)
}

#[tauri::command]
fn github_push_bibliography(
    project_id: String,
    owner: String,
    repo: String,
    branch: String,
    path: String,
    bibtex: String,
    tunnel: State<Mutex<OverleafTunnel>>,
) -> Result<overleaf::PushResult, String> {
    overleaf::github_push(
        &overleaf_data_dir(&tunnel)?,
        project_id,
        owner,
        repo,
        branch,
        path,
        bibtex,
    )
}

#[tauri::command]
fn overleaf_git_push(
    project_id: String,
    clone_url: String,
    token: Option<String>,
    bibtex: String,
    tunnel: State<Mutex<OverleafTunnel>>,
) -> Result<overleaf::PushResult, String> {
    overleaf::overleaf_git_push(
        &overleaf_data_dir(&tunnel)?,
        project_id,
        clone_url,
        token,
        bibtex,
    )
}

#[tauri::command]
fn overleaf_tunnel_status(tunnel: State<Mutex<OverleafTunnel>>) -> Result<overleaf::TunnelStatus, String> {
    Ok(tunnel.lock().map_err(|error| error.to_string())?.status())
}

#[tauri::command]
fn overleaf_tunnel_start(
    bibtex: String,
    port: u16,
    tunnel: State<Mutex<OverleafTunnel>>,
) -> Result<overleaf::TunnelStatus, String> {
    tunnel
        .lock()
        .map_err(|error| error.to_string())?
        .start(bibtex, port)
}

#[tauri::command]
fn overleaf_tunnel_update(
    bibtex: String,
    tunnel: State<Mutex<OverleafTunnel>>,
) -> Result<overleaf::TunnelStatus, String> {
    tunnel
        .lock()
        .map_err(|error| error.to_string())?
        .update(bibtex)
}

#[tauri::command]
fn overleaf_tunnel_stop(tunnel: State<Mutex<OverleafTunnel>>) -> Result<overleaf::TunnelStatus, String> {
    let mut guard = tunnel.lock().map_err(|error| error.to_string())?;
    guard.stop()?;
    Ok(guard.status())
}

#[tauri::command]
fn read_dir(path: String) -> Result<Vec<String>, String> {
    let mut names = Vec::new();
    for entry in fs::read_dir(path_buf(&path)).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        names.push(entry.file_name().to_string_lossy().to_string());
    }
    names.sort();
    Ok(names)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            #[cfg(desktop)]
            {
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
                app.manage(PendingUpdate(Mutex::new(None)));
            }

            let data_dir = app.path().app_data_dir().map_err(|error| error.to_string())?;
            fs::create_dir_all(&data_dir).map_err(|error| error.to_string())?;
            app.manage(Mutex::new(JabRefServer::new(data_dir.clone())));
            app.manage(Mutex::new(OverleafTunnel::new(data_dir)));
            app.manage(WorkspaceWatchState::new());

            let menu = Menu::default(app.handle())?;
            let jabref = SubmenuBuilder::new(app, "JabRef")
                .text("jabref-import", "Import from JabRef")
                .text("jabref-export", "Import into JabRef")
                .build()?;
            let integrations = SubmenuBuilder::new(app, "Integrations")
                .item(&jabref)
                .text("rstudio-positron", "RStudio / Positron")
                .text("overleaf", "Overleaf")
                .build()?;
            menu.append(&integrations)?;
            app.set_menu(menu)?;
            Ok(())
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "jabref-import" => {
                let _ = app.emit("app-navigate", "/jabref/import");
            }
            "jabref-export" => {
                let _ = app.emit("app-navigate", "/jabref/export");
            }
            "rstudio-positron" => {
                let _ = app.emit("app-navigate", "/integrations/rstudio");
            }
            "overleaf" => {
                let _ = app.emit("app-navigate", "/integrations/overleaf");
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            app_data_dir,
            join_path,
            path_exists,
            open_path,
            path_stat,
            workspace_watch::watch_workspace,
            workspace_watch::unwatch_workspace,
            create_dir,
            read_text,
            write_text,
            remove_dir,
            remove_file,
            rename_path,
            copy_dir,
            read_dir,
            jabref_server_status,
            jabref_server_start,
            jabref_server_stop,
            github_status,
            github_connect_cli,
            github_connect_token,
            github_disconnect,
            github_device_start,
            github_device_poll,
            github_list_repos,
            github_create_repo,
            github_push_bibliography,
            overleaf_git_push,
            overleaf_tunnel_status,
            overleaf_tunnel_start,
            overleaf_tunnel_update,
            overleaf_tunnel_stop,
            updater::check_app_update,
            updater::install_app_update,
            updater::restart_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running CiteDrive");
}
