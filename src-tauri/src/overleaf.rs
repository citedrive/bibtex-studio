use std::fs;
use std::io::{BufRead, BufReader};
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tiny_http::{Header, Method, Response, Server, StatusCode};

const GITHUB_API: &str = "https://api.github.com";
const USER_AGENT: &str = "CiteDrive";

#[derive(Clone, Serialize, Deserialize, Default)]
struct Secrets {
    github_token: Option<String>,
    overleaf_token: Option<String>,
}

#[derive(Clone, Serialize)]
pub struct GithubStatus {
    pub connected: bool,
    pub login: Option<String>,
    pub source: Option<String>,
    pub client_id_configured: bool,
}

#[derive(Clone, Serialize)]
pub struct GithubRepo {
    pub owner: String,
    pub name: String,
    pub full_name: String,
    pub private: bool,
    pub default_branch: String,
}

#[derive(Clone, Serialize)]
pub struct DeviceStart {
    pub user_code: String,
    pub verification_uri: String,
    pub device_code: String,
    pub interval: u64,
    pub expires_in: u64,
}

#[derive(Clone, Serialize)]
pub struct PushResult {
    pub pushed: bool,
    pub unchanged: bool,
    pub branch: String,
    pub path: String,
    pub raw_url: Option<String>,
    pub private: bool,
}

#[derive(Clone, Serialize)]
pub struct TunnelStatus {
    pub running: bool,
    pub port: Option<u16>,
    pub local_url: Option<String>,
    pub public_url: Option<String>,
    pub cloudflared: bool,
}

pub struct OverleafTunnel {
    data_dir: PathBuf,
    bibtex: Arc<Mutex<String>>,
    running: Arc<AtomicBool>,
    port: Option<u16>,
    public_url: Arc<Mutex<Option<String>>>,
    thread: Option<JoinHandle<()>>,
    cloudflared: Option<Child>,
}

impl OverleafTunnel {
    pub fn new(data_dir: PathBuf) -> Self {
        Self {
            data_dir,
            bibtex: Arc::new(Mutex::new(String::new())),
            running: Arc::new(AtomicBool::new(false)),
            port: None,
            public_url: Arc::new(Mutex::new(None)),
            thread: None,
            cloudflared: None,
        }
    }

    pub fn status(&self) -> TunnelStatus {
        let running = self.running.load(Ordering::SeqCst);
        TunnelStatus {
            running,
            port: if running { self.port } else { None },
            local_url: self.port.filter(|_| running).map(|port| {
                format!("http://127.0.0.1:{port}/library.bib")
            }),
            public_url: self.public_url.lock().ok().and_then(|value| value.clone()),
            cloudflared: find_bin("cloudflared").is_some(),
        }
    }

    pub fn start(&mut self, bibtex: String, port: u16) -> Result<TunnelStatus, String> {
        self.stop()?;
        if port == 0 {
            return Err("Enter a port from 1 to 65535.".to_string());
        }
        *self.bibtex.lock().map_err(|error| error.to_string())? = bibtex;
        let listener = TcpListener::bind(("127.0.0.1", port)).map_err(|error| error.to_string())?;
        let server = Server::from_listener(listener, None).map_err(|error| error.to_string())?;
        self.running.store(true, Ordering::SeqCst);
        self.port = Some(port);
        *self.public_url.lock().map_err(|error| error.to_string())? = None;

        let running = Arc::clone(&self.running);
        let bibtex = Arc::clone(&self.bibtex);
        self.thread = Some(thread::spawn(move || {
            while running.load(Ordering::SeqCst) {
                match server.recv_timeout(Duration::from_millis(250)) {
                    Ok(Some(request)) => {
                        let path = request.url().split('?').next().unwrap_or("/");
                        if request.method() == &Method::Get
                            && (path == "/library.bib" || path == "/")
                        {
                            let body = bibtex.lock().map(|value| value.clone()).unwrap_or_default();
                            let mut response = Response::from_string(body).with_status_code(StatusCode(200));
                            if let Ok(header) = Header::from_bytes(
                                &b"Content-Type"[..],
                                &b"text/plain; charset=utf-8"[..],
                            ) {
                                response.add_header(header);
                            }
                            let _ = request.respond(response);
                        } else {
                            let _ = request.respond(
                                Response::from_string("Not found").with_status_code(StatusCode(404)),
                            );
                        }
                    }
                    Ok(None) => {}
                    Err(_) => break,
                }
            }
        }));

        if let Some(cloudflared) = find_bin("cloudflared") {
            let mut child = Command::new(cloudflared)
                .args(["tunnel", "--url", &format!("http://127.0.0.1:{port}")])
                .stdout(Stdio::piped())
                .stderr(Stdio::piped())
                .spawn()
                .map_err(|error| error.to_string())?;
            if let Some(stderr) = child.stderr.take() {
                let public_url = Arc::clone(&self.public_url);
                thread::spawn(move || {
                    let reader = BufReader::new(stderr);
                    for line in reader.lines().map_while(Result::ok) {
                        if let Some(url) = extract_trycloudflare(&line) {
                            if let Ok(mut slot) = public_url.lock() {
                                *slot = Some(url);
                            }
                        }
                    }
                });
            }
            self.cloudflared = Some(child);
        }

        Ok(self.status())
    }

    pub fn update(&self, bibtex: String) -> Result<TunnelStatus, String> {
        if !self.running.load(Ordering::SeqCst) {
            return Err("The Overleaf tunnel is not running.".to_string());
        }
        *self.bibtex.lock().map_err(|error| error.to_string())? = bibtex;
        Ok(self.status())
    }

    pub fn stop(&mut self) -> Result<(), String> {
        self.running.store(false, Ordering::SeqCst);
        if let Some(port) = self.port {
            let _ = std::net::TcpStream::connect(("127.0.0.1", port));
        }
        if let Some(handle) = self.thread.take() {
            let _ = handle.join();
        }
        if let Some(mut child) = self.cloudflared.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        self.port = None;
        if let Ok(mut slot) = self.public_url.lock() {
            *slot = None;
        }
        Ok(())
    }

    pub fn data_dir(&self) -> &Path {
        &self.data_dir
    }
}

fn extract_trycloudflare(line: &str) -> Option<String> {
    let start = line.find("https://")?;
    let rest = &line[start..];
    let end = rest
        .find(|ch: char| ch.is_whitespace() || ch == '"' || ch == '\'')
        .unwrap_or(rest.len());
    let url = rest[..end].trim_end_matches('/');
    if url.contains("trycloudflare.com") {
        Some(url.to_string())
    } else {
        None
    }
}

fn secrets_path(data_dir: &Path) -> PathBuf {
    data_dir.join("overleaf-secrets.json")
}

fn read_secrets(data_dir: &Path) -> Secrets {
    fs::read_to_string(secrets_path(data_dir))
        .ok()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

fn write_secrets(data_dir: &Path, secrets: &Secrets) -> Result<(), String> {
    fs::create_dir_all(data_dir).map_err(|error| error.to_string())?;
    let path = secrets_path(data_dir);
    fs::write(&path, serde_json::to_string_pretty(secrets).map_err(|error| error.to_string())?)
        .map_err(|error| error.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&path, fs::Permissions::from_mode(0o600)).map_err(|error| error.to_string())?;
    }
    Ok(())
}

fn find_bin(name: &str) -> Option<String> {
    let mut candidates = vec![
        format!("/opt/homebrew/bin/{name}"),
        format!("/usr/local/bin/{name}"),
        format!("/usr/bin/{name}"),
    ];
    if cfg!(windows) {
        candidates.push(format!("C:\\Program Files\\Git\\cmd\\{name}.exe"));
        candidates.push(format!("C:\\Program Files\\GitHub CLI\\{name}.exe"));
        candidates.push(format!("{name}.exe"));
    }
    candidates.push(name.to_string());
    candidates.into_iter().find(|candidate| {
        if candidate.contains('/') || candidate.contains('\\') {
            Path::new(candidate).exists()
        } else {
            Command::new(candidate)
                .arg("--version")
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
                .map(|status| status.success())
                .unwrap_or(false)
        }
    })
}

fn github_client_id() -> Option<String> {
    ["CITEDRIVE_GITHUB_CLIENT_ID", "BIBTEX_STUDIO_GITHUB_CLIENT_ID"]
        .into_iter()
        .find_map(|name| {
            std::env::var(name)
                .ok()
                .map(|value| value.trim().to_string())
                .filter(|value| !value.is_empty())
        })
}

fn gh_token() -> Option<String> {
    let gh = find_bin("gh")?;
    let output = Command::new(gh).args(["auth", "token"]).output().ok()?;
    if !output.status.success() {
        return None;
    }
    let token = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if token.is_empty() {
        None
    } else {
        Some(token)
    }
}

fn current_github_token(data_dir: &Path) -> Option<(String, String)> {
    let secrets = read_secrets(data_dir);
    if let Some(token) = secrets.github_token.filter(|value| !value.is_empty()) {
        return Some((token, "token".to_string()));
    }
    gh_token().map(|token| (token, "cli".to_string()))
}

fn github_request(token: &str, method: &str, url: &str, body: Option<Value>) -> Result<Value, String> {
    let mut response = if method == "POST" {
        let request = ureq::post(url)
            .header("User-Agent", USER_AGENT)
            .header("Accept", "application/vnd.github+json")
            .header("Authorization", &format!("Bearer {token}"));
        if let Some(payload) = body {
            request
                .header("Content-Type", "application/json")
                .send_json(payload)
                .map_err(|error| error.to_string())?
        } else {
            request
                .send_empty()
                .map_err(|error| error.to_string())?
        }
    } else {
        ureq::get(url)
            .header("User-Agent", USER_AGENT)
            .header("Accept", "application/vnd.github+json")
            .header("Authorization", &format!("Bearer {token}"))
            .call()
            .map_err(|error| error.to_string())?
    };
    let status = response.status();
    let text = response
        .body_mut()
        .read_to_string()
        .map_err(|error| error.to_string())?;
    if !status.is_success() {
        return Err(github_error(&text, status.as_u16()));
    }
    if text.trim().is_empty() {
        return Ok(json!({}));
    }
    serde_json::from_str(&text).map_err(|error| error.to_string())
}

fn github_error(text: &str, status: u16) -> String {
    serde_json::from_str::<Value>(text)
        .ok()
        .and_then(|value| {
            value
                .get("message")
                .and_then(Value::as_str)
                .map(|message| message.to_string())
        })
        .unwrap_or_else(|| format!("GitHub request failed ({status})."))
}

fn github_login(token: &str) -> Result<String, String> {
    let user = github_request(token, "GET", &format!("{GITHUB_API}/user"), None)?;
    user.get("login")
        .and_then(Value::as_str)
        .map(|value| value.to_string())
        .ok_or_else(|| "GitHub did not return a user name.".to_string())
}

pub fn github_status(data_dir: &Path) -> Result<GithubStatus, String> {
    let client_id_configured = github_client_id().is_some();
    if let Some((token, source)) = current_github_token(data_dir) {
        match github_login(&token) {
            Ok(login) => {
                return Ok(GithubStatus {
                    connected: true,
                    login: Some(login),
                    source: Some(source),
                    client_id_configured,
                })
            }
            Err(_) if source == "cli" => {}
            Err(error) => return Err(error),
        }
    }
    Ok(GithubStatus {
        connected: false,
        login: None,
        source: None,
        client_id_configured,
    })
}

pub fn github_connect_cli(data_dir: &Path) -> Result<GithubStatus, String> {
    let token = gh_token().ok_or_else(|| {
        "GitHub CLI is not logged in. Run gh auth login, or paste a token.".to_string()
    })?;
    github_login(&token)?;
    let mut secrets = read_secrets(data_dir);
    secrets.github_token = None;
    write_secrets(data_dir, &secrets)?;
    github_status(data_dir)
}

pub fn github_connect_token(data_dir: &Path, token: String) -> Result<GithubStatus, String> {
    let token = token.trim().to_string();
    if token.is_empty() {
        return Err("Paste a GitHub token.".to_string());
    }
    github_login(&token)?;
    let mut secrets = read_secrets(data_dir);
    secrets.github_token = Some(token);
    write_secrets(data_dir, &secrets)?;
    github_status(data_dir)
}

pub fn github_disconnect(data_dir: &Path) -> Result<GithubStatus, String> {
    let mut secrets = read_secrets(data_dir);
    secrets.github_token = None;
    write_secrets(data_dir, &secrets)?;
    Ok(GithubStatus {
        connected: false,
        login: None,
        source: None,
        client_id_configured: github_client_id().is_some(),
    })
}

pub fn github_device_start() -> Result<DeviceStart, String> {
    let client_id = github_client_id().ok_or_else(|| {
        "No GitHub App client ID is configured. Use GitHub CLI or a token.".to_string()
    })?;
    let mut response = ureq::post("https://github.com/login/device/code")
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/json")
        .send_form([("client_id", client_id.as_str()), ("scope", "repo")])
        .map_err(|error| error.to_string())?;
    let payload: Value = response
        .body_mut()
        .read_json()
        .map_err(|error| error.to_string())?;
    Ok(DeviceStart {
        user_code: payload
            .get("user_code")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_string(),
        verification_uri: payload
            .get("verification_uri")
            .and_then(Value::as_str)
            .unwrap_or("https://github.com/login/device")
            .to_string(),
        device_code: payload
            .get("device_code")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_string(),
        interval: payload.get("interval").and_then(Value::as_u64).unwrap_or(5),
        expires_in: payload.get("expires_in").and_then(Value::as_u64).unwrap_or(900),
    })
}

pub fn github_device_poll(data_dir: &Path, device_code: String) -> Result<Value, String> {
    let client_id = github_client_id().ok_or_else(|| {
        "No GitHub App client ID is configured. Use GitHub CLI or a token.".to_string()
    })?;
    let mut response = ureq::post("https://github.com/login/oauth/access_token")
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/json")
        .send_form([
            ("client_id", client_id.as_str()),
            ("device_code", device_code.as_str()),
            ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
        ])
        .map_err(|error| error.to_string())?;
    let payload: Value = response
        .body_mut()
        .read_json()
        .map_err(|error| error.to_string())?;
    if let Some(token) = payload.get("access_token").and_then(Value::as_str) {
        github_connect_token(data_dir, token.to_string())?;
        return Ok(json!({ "status": "connected" }));
    }
    let error = payload
        .get("error")
        .and_then(Value::as_str)
        .unwrap_or("authorization_pending");
    Ok(json!({ "status": error }))
}

pub fn github_list_repos(data_dir: &Path) -> Result<Vec<GithubRepo>, String> {
    let (token, _) = current_github_token(data_dir)
        .ok_or_else(|| "Connect GitHub before choosing a repository.".to_string())?;
    let mut repos = Vec::new();
    for page in 1..=5 {
        let url = format!(
            "{GITHUB_API}/user/repos?per_page=100&page={page}&sort=updated&affiliation=owner,collaborator,organization_member"
        );
        let payload = github_request(&token, "GET", &url, None)?;
        let rows = payload.as_array().cloned().unwrap_or_default();
        if rows.is_empty() {
            break;
        }
        for row in rows {
            let owner = row
                .pointer("/owner/login")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .to_string();
            let name = row
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .to_string();
            if owner.is_empty() || name.is_empty() {
                continue;
            }
            repos.push(GithubRepo {
                full_name: format!("{owner}/{name}"),
                owner,
                name,
                private: row.get("private").and_then(Value::as_bool).unwrap_or(true),
                default_branch: row
                    .get("default_branch")
                    .and_then(Value::as_str)
                    .unwrap_or("main")
                    .to_string(),
            });
        }
    }
    Ok(repos)
}

pub fn github_create_repo(data_dir: &Path, name: String) -> Result<GithubRepo, String> {
    let (token, _) = current_github_token(data_dir)
        .ok_or_else(|| "Connect GitHub before creating a repository.".to_string())?;
    let name = sanitize_repo_name(&name)?;
    let payload = github_request(
        &token,
        "POST",
        &format!("{GITHUB_API}/user/repos"),
        Some(json!({
            "name": name,
            "private": false,
            "auto_init": true,
            "description": "Bibliography exported from CiteDrive"
        })),
    )?;
    let owner = payload
        .pointer("/owner/login")
        .and_then(Value::as_str)
        .unwrap_or_default()
        .to_string();
    let repo_name = payload
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or(&name)
        .to_string();
    Ok(GithubRepo {
        full_name: format!("{owner}/{repo_name}"),
        owner,
        name: repo_name,
        private: payload.get("private").and_then(Value::as_bool).unwrap_or(false),
        default_branch: payload
            .get("default_branch")
            .and_then(Value::as_str)
            .unwrap_or("main")
            .to_string(),
    })
}

fn sanitize_repo_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty()
        || !trimmed
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' || ch == '.')
    {
        return Err("Use a repository name with letters, numbers, dots, dashes, or underscores.".to_string());
    }
    Ok(trimmed.to_string())
}

fn sanitize_owner(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty()
        || !trimmed
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
    {
        return Err("The repository owner is not valid.".to_string());
    }
    Ok(trimmed.to_string())
}

fn sanitize_branch(value: &str) -> Result<String, String> {
    let trimmed = if value.trim().is_empty() {
        "main"
    } else {
        value.trim()
    };
    if trimmed.contains("..")
        || !trimmed
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' || ch == '.' || ch == '/')
    {
        return Err("The branch name is not valid.".to_string());
    }
    Ok(trimmed.to_string())
}

fn sanitize_rel_path(value: &str) -> Result<String, String> {
    let trimmed = if value.trim().is_empty() {
        "library.bib"
    } else {
        value.trim()
    };
    if trimmed.starts_with('/')
        || trimmed.contains("..")
        || !trimmed
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.' | '/'))
    {
        return Err("The bibliography path in the repository is not valid.".to_string());
    }
    Ok(trimmed.to_string())
}

fn sanitize_project_id(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty()
        || !trimmed
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
    {
        return Err("The project id is not valid.".to_string());
    }
    Ok(trimmed.to_string())
}

fn git_bin() -> Result<String, String> {
    find_bin("git").ok_or_else(|| "Git is not installed or not on PATH.".to_string())
}

fn run_git(
    cwd: Option<&Path>,
    args: &[&str],
    auth_header: Option<&str>,
) -> Result<String, String> {
    let git = git_bin()?;
    let mut command = Command::new(git);
    command.env("GIT_TERMINAL_PROMPT", "0");
    if let Some(header) = auth_header {
        command.args(["-c", &format!("http.extraHeader=AUTHORIZATION: {header}")]);
    }
    command.args(args);
    if let Some(dir) = cwd {
        command.current_dir(dir);
    }
    let output = command.output().map_err(|error| error.to_string())?;
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    if !output.status.success() {
        return Err(if stderr.is_empty() { stdout } else { stderr });
    }
    Ok(stdout)
}

fn ensure_identity(dir: &Path) -> Result<(), String> {
    let email = run_git(Some(dir), &["config", "user.email"], None).unwrap_or_default();
    if email.is_empty() {
        run_git(Some(dir), &["config", "user.name", "CiteDrive"], None)?;
        run_git(
            Some(dir),
            &["config", "user.email", "citedrive@local"],
            None,
        )?;
    }
    Ok(())
}

fn bearer_header(token: &str) -> String {
    format!("bearer {token}")
}

fn basic_header(user: &str, token: &str) -> String {
    format!("Basic {}", STANDARD.encode(format!("{user}:{token}")))
}

fn work_dir(data_dir: &Path, project_id: &str, kind: &str) -> Result<PathBuf, String> {
    Ok(data_dir
        .join("overleaf-work")
        .join(sanitize_project_id(project_id)?)
        .join(kind))
}

fn ensure_clone(
    dir: &Path,
    remote: &str,
    branch: &str,
    auth_header: Option<&str>,
) -> Result<(), String> {
    if dir.join(".git").exists() {
        run_git(Some(dir), &["remote", "set-url", "origin", remote], None)?;
        run_git(Some(dir), &["fetch", "origin"], auth_header)?;
        if run_git(Some(dir), &["checkout", branch], None).is_err() {
            run_git(
                Some(dir),
                &["checkout", "-B", branch, &format!("origin/{branch}")],
                None,
            )?;
        } else {
            let _ = run_git(Some(dir), &["pull", "--ff-only", "origin", branch], auth_header);
        }
        return Ok(());
    }
    if dir.exists() {
        fs::remove_dir_all(dir).map_err(|error| error.to_string())?;
    }
    if let Some(parent) = dir.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let dir_str = dir.to_string_lossy().to_string();
    if run_git(
        None,
        &["clone", "--branch", branch, remote, &dir_str],
        auth_header,
    )
    .is_err()
    {
        run_git(None, &["clone", remote, &dir_str], auth_header)?;
        if run_git(Some(dir), &["checkout", branch], None).is_err() {
            run_git(Some(dir), &["checkout", "-B", branch], None)?;
        }
    }
    Ok(())
}

fn write_and_push(
    dir: &Path,
    branch: &str,
    rel_path: &str,
    bibtex: &str,
    auth_header: Option<&str>,
) -> Result<bool, String> {
    ensure_identity(dir)?;
    let target = dir.join(rel_path);
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::write(&target, bibtex).map_err(|error| error.to_string())?;
    run_git(Some(dir), &["add", "--", rel_path], None)?;
    let dirty = Command::new(git_bin()?)
        .current_dir(dir)
        .args(["diff", "--cached", "--quiet"])
        .status()
        .map_err(|error| error.to_string())?;
    if dirty.success() {
        run_git(Some(dir), &["push", "-u", "origin", branch], auth_header)?;
        return Ok(false);
    }
    run_git(
        Some(dir),
        &["commit", "-m", "Update bibliography from CiteDrive"],
        None,
    )?;
    run_git(Some(dir), &["push", "-u", "origin", branch], auth_header)?;
    Ok(true)
}

pub fn github_push(
    data_dir: &Path,
    project_id: String,
    owner: String,
    repo: String,
    branch: String,
    path: String,
    bibtex: String,
) -> Result<PushResult, String> {
    let (token, _) = current_github_token(data_dir)
        .ok_or_else(|| "Connect GitHub before pushing the bibliography.".to_string())?;
    let owner = sanitize_owner(&owner)?;
    let repo = sanitize_repo_name(&repo)?;
    let branch = sanitize_branch(&branch)?;
    let path = sanitize_rel_path(&path)?;
    let remote = format!("https://github.com/{owner}/{repo}.git");
    let dir = work_dir(data_dir, &project_id, "github")?;
    let header = bearer_header(&token);
    ensure_clone(&dir, &remote, &branch, Some(&header))?;
    let pushed = write_and_push(&dir, &branch, &path, &bibtex, Some(&header))?;
    let meta = github_request(
        &token,
        "GET",
        &format!("{GITHUB_API}/repos/{owner}/{repo}"),
        None,
    )?;
    let private = meta.get("private").and_then(Value::as_bool).unwrap_or(true);
    Ok(PushResult {
        pushed,
        unchanged: !pushed,
        branch: branch.clone(),
        path: path.clone(),
        raw_url: Some(format!(
            "https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path}"
        )),
        private,
    })
}

fn normalize_overleaf_url(url: &str) -> Result<String, String> {
    let trimmed = url.trim().trim_end_matches('/');
    if let Some(id) = trimmed.strip_prefix("https://www.overleaf.com/project/") {
        if id.chars().all(|ch| ch.is_ascii_hexdigit()) {
            return Ok(format!("https://git.overleaf.com/{id}"));
        }
    }
    if let Some(id) = trimmed.strip_prefix("https://git.overleaf.com/") {
        if !id.is_empty() && id.chars().all(|ch| ch.is_ascii_hexdigit()) {
            return Ok(format!("https://git.overleaf.com/{id}"));
        }
    }
    if trimmed.contains("/git/") {
        return Ok(trimmed.to_string());
    }
    Err("Paste an Overleaf Git URL such as https://git.overleaf.com/<project-id>.".to_string())
}

pub fn overleaf_git_push(
    data_dir: &Path,
    project_id: String,
    clone_url: String,
    token: Option<String>,
    bibtex: String,
) -> Result<PushResult, String> {
    let mut secrets = read_secrets(data_dir);
    if let Some(value) = token.map(|item| item.trim().to_string()).filter(|item| !item.is_empty()) {
        secrets.overleaf_token = Some(value);
        write_secrets(data_dir, &secrets)?;
    }
    let token = secrets
        .overleaf_token
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "Paste an Overleaf Git token.".to_string())?;
    let remote = normalize_overleaf_url(&clone_url)?;
    let dir = work_dir(data_dir, &project_id, "overleaf")?;
    let header = basic_header("git", &token);
    ensure_clone(&dir, &remote, "main", Some(&header))?;
    let pushed = write_and_push(&dir, "main", "library.bib", &bibtex, Some(&header))?;
    Ok(PushResult {
        pushed,
        unchanged: !pushed,
        branch: "main".to_string(),
        path: "library.bib".to_string(),
        raw_url: None,
        private: true,
    })
}

