use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;

use serde::Serialize;
use serde_json::Value;
use tauri::menu::{Menu, SubmenuBuilder};
use tauri::{Emitter, Manager, State};

mod jabref_server;
use jabref_server::JabRefServer;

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
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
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
        .setup(|app| {
            let data_dir = app.path().app_data_dir().map_err(|error| error.to_string())?;
            fs::create_dir_all(&data_dir).map_err(|error| error.to_string())?;
            app.manage(Mutex::new(JabRefServer::new(data_dir)));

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
            path_stat,
            create_dir,
            read_text,
            write_text,
            remove_dir,
            copy_dir,
            read_dir,
            jabref_server_status,
            jabref_server_start,
            jabref_server_stop
        ])
        .run(tauri::generate_context!())
        .expect("error while running BibTeX Studio");
}
