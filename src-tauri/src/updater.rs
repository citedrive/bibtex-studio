use std::sync::Mutex;
use std::time::Duration;

use semver::Version;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::UpdaterExt;
use url::Url;

const GITHUB_RELEASES: &str =
    "https://api.github.com/repos/citedrive/citedrive/releases?per_page=100";
const PREVIEW_FEED: &str =
    "https://github.com/citedrive/citedrive/releases/download/preview/latest.json";
const USER_AGENT: &str = "CiteDrive";
const PREVIEW_TAG: &str = "preview";

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    draft: bool,
    html_url: String,
    body: Option<String>,
}

#[derive(Debug, Deserialize)]
struct PreviewManifest {
    version: String,
    notes: Option<String>,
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

fn github_get(url: &str) -> Result<String, String> {
    let mut response = ureq::get(url)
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
        return Err(format!("GitHub request failed ({})", status.as_u16()));
    }
    Ok(text)
}

fn latest_published_release() -> Result<Option<(Version, GithubRelease)>, String> {
    let text = github_get(GITHUB_RELEASES)?;
    let releases: Vec<GithubRelease> =
        serde_json::from_str(&text).map_err(|error| error.to_string())?;
    let mut newest: Option<(Version, GithubRelease)> = None;
    for release in releases {
        if release.draft || release.tag_name == PREVIEW_TAG {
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

fn preview_manifest() -> Result<PreviewManifest, String> {
    let text = github_get(PREVIEW_FEED)?;
    serde_json::from_str(&text).map_err(|error| error.to_string())
}

fn update_endpoint(tag: &str) -> Result<Url, String> {
    Url::parse(&format!(
        "https://github.com/citedrive/citedrive/releases/download/{tag}/latest.json"
    ))
    .map_err(|error| error.to_string())
}

fn preview_endpoint() -> Result<Url, String> {
    Url::parse(PREVIEW_FEED).map_err(|error| error.to_string())
}

fn release_html_url(version: &Version) -> String {
    format!("https://github.com/citedrive/citedrive/releases/tag/v{version}")
}

async fn check_endpoints(
    app: &AppHandle,
    endpoints: Vec<Url>,
) -> Option<tauri_plugin_updater::Update> {
    app.updater_builder()
        .endpoints(endpoints)
        .ok()?
        .timeout(Duration::from_secs(30))
        .build()
        .ok()?
        .check()
        .await
        .ok()
        .flatten()
}

fn store_pending(
    pending: &State<'_, PendingUpdate>,
    update: Option<tauri_plugin_updater::Update>,
) -> Result<(), String> {
    *pending.0.lock().map_err(|error| error.to_string())? = update;
    Ok(())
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

    match tauri::async_runtime::spawn_blocking(latest_published_release).await {
        Ok(Ok(Some((latest, release)))) => {
            if latest <= current {
                store_pending(&pending, None)?;
                return Ok(None);
            }

            let mut endpoints = vec![update_endpoint(&release.tag_name)?];
            if let Ok(preview) = preview_endpoint() {
                endpoints.push(preview);
            }
            let update = check_endpoints(&app, endpoints).await;
            let installable = update.is_some();
            store_pending(&pending, update)?;

            Ok(Some(AppUpdateInfo {
                version: latest.to_string(),
                current_version: current.to_string(),
                notes: release.body.filter(|body| !body.trim().is_empty()),
                html_url: release.html_url,
                installable,
            }))
        }
        Ok(Ok(None)) | Ok(Err(_)) | Err(_) => check_preview_feed(&app, &pending, &current).await,
    }
}

async fn check_preview_feed(
    app: &AppHandle,
    pending: &State<'_, PendingUpdate>,
    current: &Version,
) -> Result<Option<AppUpdateInfo>, String> {
    let manifest = tauri::async_runtime::spawn_blocking(preview_manifest)
        .await
        .map_err(|error| error.to_string())??;
    let Some(latest) = parse_version(&manifest.version) else {
        store_pending(pending, None)?;
        return Ok(None);
    };
    if latest <= *current {
        store_pending(pending, None)?;
        return Ok(None);
    }

    let update = check_endpoints(app, vec![preview_endpoint()?]).await;
    let installable = update.is_some();
    store_pending(pending, update)?;

    Ok(Some(AppUpdateInfo {
        version: latest.to_string(),
        current_version: current.to_string(),
        notes: manifest.notes.filter(|body| !body.trim().is_empty()),
        html_url: release_html_url(&latest),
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

#[cfg(test)]
mod tests {
    use super::{parse_version, PREVIEW_TAG};

    #[test]
    fn parses_release_tags_and_skips_the_preview_channel() {
        assert_eq!(
            parse_version("v0.1.0-alpha.4").map(|version| version.to_string()),
            Some("0.1.0-alpha.4".to_string())
        );
        assert!(parse_version(PREVIEW_TAG).is_none());
        assert!(parse_version("preview").is_none());
    }
}
