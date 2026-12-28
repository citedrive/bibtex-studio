use std::sync::Mutex;
use std::time::Duration;

use semver::Version;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::UpdaterExt;
use url::Url;

const GITHUB_RELEASES: &str =
    "https://api.github.com/repos/citedrive/bibtex-studio/releases?per_page=100";
const USER_AGENT: &str = "BibTeX-Studio";

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    draft: bool,
    html_url: String,
    body: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppUpdateInfo {
    pub version: String,
    pub current_version: String,
    pub notes: Option<String>,
    pub html_url: String,
    pub installable: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadProgress {
    downloaded: u64,
    content_length: Option<u64>,
}

pub struct PendingUpdate(pub Mutex<Option<tauri_plugin_updater::Update>>);

fn parse_version(raw: &str) -> Option<Version> {
    Version::parse(raw.trim().trim_start_matches('v')).ok()
}

fn latest_published_release() -> Result<Option<(Version, GithubRelease)>, String> {
    let mut response = ureq::get(GITHUB_RELEASES)
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/vnd.github+json")
        .call()
        .map_err(|error| error.to_string())?;
    let status = response.status();
    let text = response
        .body_mut()
        .read_to_string()
        .map_err(|error| error.to_string())?;
    if !status.is_success() {
        return Err(format!("GitHub releases request failed ({})", status.as_u16()));
    }

    let releases: Vec<GithubRelease> =
        serde_json::from_str(&text).map_err(|error| error.to_string())?;
    let mut newest: Option<(Version, GithubRelease)> = None;
    for release in releases {
        if release.draft {
            continue;
        }
        let Some(version) = parse_version(&release.tag_name) else {
            continue;
        };
        match &newest {
            Some((current, _)) if version <= *current => {}
            _ => newest = Some((version, release)),
        }
    }
    Ok(newest)
}

fn update_endpoint(tag: &str) -> Result<Url, String> {
    Url::parse(&format!(
        "https://github.com/citedrive/bibtex-studio/releases/download/{tag}/latest.json"
    ))
    .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn check_app_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
) -> Result<Option<AppUpdateInfo>, String> {
    if cfg!(debug_assertions) {
        return Ok(None);
    }

    let current = parse_version(&app.package_info().version.to_string())
        .ok_or_else(|| "Current app version is not valid.".to_string())?;
    let newest = tauri::async_runtime::spawn_blocking(latest_published_release)
        .await
        .map_err(|error| error.to_string())??;
    let Some((latest, release)) = newest else {
        *pending.0.lock().map_err(|error| error.to_string())? = None;
        return Ok(None);
    };
    if latest <= current {
        *pending.0.lock().map_err(|error| error.to_string())? = None;
        return Ok(None);
    }

    let endpoint = update_endpoint(&release.tag_name)?;
    let update = app
        .updater_builder()
        .endpoints(vec![endpoint])
        .map_err(|error| error.to_string())?
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|error| error.to_string())?
        .check()
        .await
        .ok()
        .flatten();

    let installable = update.is_some();
    *pending.0.lock().map_err(|error| error.to_string())? = update;

    Ok(Some(AppUpdateInfo {
        version: latest.to_string(),
        current_version: current.to_string(),
        notes: release.body.filter(|body| !body.trim().is_empty()),
        html_url: release.html_url,
        installable,
    }))
}

#[tauri::command]
pub async fn install_app_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
) -> Result<(), String> {
    let update = pending
        .0
        .lock()
        .map_err(|error| error.to_string())?
        .take()
        .ok_or_else(|| "There is no pending update.".to_string())?;

    let mut downloaded = 0_u64;
    update
        .download_and_install(
            |chunk_length, content_length| {
                downloaded += chunk_length as u64;
                let _ = app.emit(
                    "app-update-progress",
                    DownloadProgress {
                        downloaded,
                        content_length: content_length.map(|value| value as u64),
                    },
                );
            },
            || {
                let _ = app.emit("app-update-finished", ());
            },
        )
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn restart_app(app: AppHandle) {
    app.restart();
}
