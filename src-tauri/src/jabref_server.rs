use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use rand::RngExt;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use tiny_http::{Header, Method, Request, Response, Server, StatusCode};
use uuid::Uuid;

const ACCESS_TTL_MS: u128 = 60 * 60 * 1000;
const REFRESH_TTL_MS: u128 = 24 * 60 * 60 * 1000;
const CODE_TTL_MS: u128 = 10 * 60 * 1000;
const PENDING_TTL_MS: u128 = 60 * 60 * 1000;
const CLIENT_ID: &str = "jabref-desktop";

#[derive(Clone)]
struct Timed {
    expires_at: u128,
    extra: String,
}

#[derive(Clone, serde::Serialize, serde::Deserialize)]
struct PreviewEntry {
    #[serde(rename = "citationKey")]
    citation_key: String,
    #[serde(rename = "entryType")]
    entry_type: String,
    title: String,
    author: String,
    year: String,
    bibtex: String,
}

#[derive(Clone, serde::Serialize, serde::Deserialize)]
struct PendingImport {
    id: String,
    created: String,
    #[serde(rename = "expiresAt")]
    expires_at: u128,
    bibtex: String,
    entries: Vec<PreviewEntry>,
}

struct BridgeState {
    codes: HashMap<String, Timed>,
    access: HashMap<String, u128>,
    refresh: HashMap<String, u128>,
    pending: Option<PendingImport>,
    data_dir: PathBuf,
}

struct RunningServer {
    server: Arc<Server>,
    running: Arc<AtomicBool>,
    handle: Option<JoinHandle<()>>,
    port: u16,
}

pub struct JabRefServer {
    inner: Mutex<Option<RunningServer>>,
    state: Arc<Mutex<BridgeState>>,
}

impl JabRefServer {
    pub fn new(data_dir: PathBuf) -> Self {
        let state = Arc::new(Mutex::new(BridgeState {
            codes: HashMap::new(),
            access: HashMap::new(),
            refresh: HashMap::new(),
            pending: load_pending(&data_dir),
            data_dir,
        }));
        Self {
            inner: Mutex::new(None),
            state,
        }
    }

    pub fn status(&self) -> Value {
        let guard = self.inner.lock().expect("jabref server lock");
        match guard.as_ref() {
            Some(server) if server.running.load(Ordering::SeqCst) => json!({
                "running": true,
                "port": server.port,
                "origin": format!("http://127.0.0.1:{}/", server.port),
            }),
            _ => json!({ "running": false, "port": null, "origin": null }),
        }
    }

    pub fn start(&self, port: u16) -> Result<Value, String> {
        self.stop()?;
        let address = format!("127.0.0.1:{port}");
        let server = Arc::new(Server::http(&address).map_err(|error| error.to_string())?);
        let running = Arc::new(AtomicBool::new(true));
        let thread_server = Arc::clone(&server);
        let thread_running = Arc::clone(&running);
        let thread_state = Arc::clone(&self.state);
        let handle = thread::spawn(move || {
            for request in thread_server.incoming_requests() {
                if !thread_running.load(Ordering::SeqCst) {
                    let _ = request.respond(Response::empty(204));
                    break;
                }
                if let Err(error) = handle_request(request, &thread_state) {
                    eprintln!("jabref bridge: {error}");
                }
            }
        });
        let mut guard = self.inner.lock().expect("jabref server lock");
        *guard = Some(RunningServer {
            server,
            running,
            handle: Some(handle),
            port,
        });
        Ok(json!({
            "running": true,
            "port": port,
            "origin": format!("http://127.0.0.1:{port}/"),
        }))
    }

    pub fn stop(&self) -> Result<(), String> {
        let mut guard = self.inner.lock().expect("jabref server lock");
        if let Some(mut running) = guard.take() {
            running.running.store(false, Ordering::SeqCst);
            running.server.unblock();
            let port = running.port;
            if let Ok(mut stream) = TcpStream::connect(format!("127.0.0.1:{port}")) {
                let _ = stream.write_all(b"GET / HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n");
            }
            if let Some(handle) = running.handle.take() {
                let _ = handle.join();
            }
        }
        Ok(())
    }
}

fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or(Duration::ZERO)
        .as_millis()
}

fn now_iso() -> String {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or(Duration::ZERO)
        .as_secs();
    // ISO timestamps are only used for display and file stamps.
    format!("{seconds}")
}

fn random_token() -> String {
    let bytes: [u8; 32] = rand::rng().random();
    URL_SAFE_NO_PAD.encode(bytes)
}

fn pkce_challenge(verifier: &str) -> String {
    let digest = Sha256::digest(verifier.as_bytes());
    URL_SAFE_NO_PAD.encode(digest)
}

fn pending_path(data_dir: &Path) -> PathBuf {
    data_dir.join("jabref-pending.json")
}

fn load_pending(data_dir: &Path) -> Option<PendingImport> {
    let raw = fs::read_to_string(pending_path(data_dir)).ok()?;
    let pending: PendingImport = serde_json::from_str(&raw).ok()?;
    if pending.expires_at > now_ms() {
        Some(pending)
    } else {
        None
    }
}

fn persist_pending(state: &BridgeState) {
    let _ = fs::create_dir_all(&state.data_dir);
    let path = pending_path(&state.data_dir);
    match &state.pending {
        Some(pending) => {
            if let Ok(raw) = serde_json::to_string_pretty(pending) {
                let _ = fs::write(path, format!("{raw}\n"));
            }
        }
        None => {
            let _ = fs::write(path, "null\n");
        }
    }
}

fn workspace_path(data_dir: &Path) -> Option<PathBuf> {
    let raw = fs::read_to_string(data_dir.join("workspace-pointer.json")).ok()?;
    let value: Value = serde_json::from_str(&raw).ok()?;
    let path = value.get("path")?.as_str()?.trim();
    if path.is_empty() {
        None
    } else {
        Some(PathBuf::from(path))
    }
}

fn cors_headers() -> Vec<Header> {
    vec![
        Header::from_bytes("Access-Control-Allow-Origin", "*").unwrap(),
        Header::from_bytes(
            "Access-Control-Allow-Headers",
            "authorization, content-type, accept",
        )
        .unwrap(),
        Header::from_bytes("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS").unwrap(),
        Header::from_bytes("Cache-Control", "no-store").unwrap(),
    ]
}

fn respond_json(request: Request, status: u16, value: Value) -> Result<(), String> {
    let body = value.to_string();
    let mut response = Response::from_string(body).with_status_code(StatusCode(status));
    for header in cors_headers() {
        response = response.with_header(header);
    }
    response = response.with_header(
        Header::from_bytes("Content-Type", "application/json; charset=utf-8").unwrap(),
    );
    request
        .respond(response)
        .map_err(|error| error.to_string())
}

fn respond_html(request: Request, html: String) -> Result<(), String> {
    let mut response = Response::from_string(html).with_status_code(StatusCode(200));
    for header in cors_headers() {
        response = response.with_header(header);
    }
    response = response.with_header(
        Header::from_bytes("Content-Type", "text/html; charset=utf-8").unwrap(),
    );
    request
        .respond(response)
        .map_err(|error| error.to_string())
}

fn read_body(request: &mut Request) -> Result<Vec<u8>, String> {
    let mut body = Vec::new();
    request
        .as_reader()
        .read_to_end(&mut body)
        .map_err(|error| error.to_string())?;
    Ok(body)
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut output = Vec::new();
    let mut index = 0;
    while index < bytes.len() {
        match bytes[index] {
            b'+' => output.push(b' '),
            b'%' if index + 2 < bytes.len() => {
                let hex = &input[index + 1..index + 3];
                if let Ok(value) = u8::from_str_radix(hex, 16) {
                    output.push(value);
                    index += 3;
                    continue;
                }
                output.push(bytes[index]);
            }
            byte => output.push(byte),
        }
        index += 1;
    }
    String::from_utf8_lossy(&output).into_owned()
}

fn parse_form(body: &str) -> HashMap<String, String> {
    body.split('&')
        .filter_map(|pair| {
            let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
            if key.is_empty() {
                None
            } else {
                Some((percent_decode(key), percent_decode(value)))
            }
        })
        .collect()
}

fn query_map(url: &str) -> HashMap<String, String> {
    let query = url.split_once('?').map(|(_, query)| query).unwrap_or("");
    parse_form(query)
}

fn path_only(url: &str) -> String {
    let path = url.split('?').next().unwrap_or("/");
    let trimmed = path.trim_end_matches('/');
    if trimmed.is_empty() {
        "/".to_string()
    } else {
        trimmed.to_string()
    }
}

fn bearer(request: &Request) -> String {
    request
        .headers()
        .iter()
        .find(|header| header.field.equiv("Authorization"))
        .map(|header| header.value.as_str())
        .and_then(|value| value.strip_prefix("Bearer ").or_else(|| value.strip_prefix("bearer ")))
        .unwrap_or("")
        .trim()
        .to_string()
}

fn is_loopback(host: &str) -> bool {
    matches!(host, "localhost" | "127.0.0.1" | "[::1]" | "::1")
}

fn split_entries(bibtex: &str) -> Vec<String> {
    let source = bibtex.replace("\r\n", "\n");
    let chars: Vec<char> = source.chars().collect();
    let mut entries = Vec::new();
    let mut index = 0;
    while index < chars.len() {
        let start = match chars[index..].iter().position(|char| *char == '@') {
            Some(position) => index + position,
            None => break,
        };
        let mut depth = 0;
        let mut end = start;
        let mut seen_brace = false;
        while end < chars.len() {
            match chars[end] {
                '{' => {
                    depth += 1;
                    seen_brace = true;
                }
                '}' => {
                    depth -= 1;
                    if seen_brace && depth == 0 {
                        end += 1;
                        break;
                    }
                }
                _ => {}
            }
            end += 1;
        }
        let chunk: String = chars[start..end].iter().collect();
        let chunk = chunk.trim().to_string();
        if !chunk.is_empty() {
            entries.push(chunk);
        }
        index = end;
    }
    entries
}

fn field_value(chunk: &str, name: &str) -> String {
    let lower = chunk.to_lowercase();
    let needle = format!("{name} ");
    let mut search = name.to_lowercase();
    if let Some(position) = lower.find(&search).or_else(|| {
        search = needle;
        lower.find(name.to_lowercase().as_str())
    }) {
        let rest = &chunk[position + name.len()..];
        let rest = rest.trim_start();
        let rest = rest.strip_prefix('=').unwrap_or(rest).trim_start();
        if let Some(braced) = rest.strip_prefix('{') {
            let mut depth = 1;
            let mut end = 0;
            for char in braced.chars() {
                match char {
                    '{' => depth += 1,
                    '}' => {
                        depth -= 1;
                        if depth == 0 {
                            break;
                        }
                    }
                    _ => {}
                }
                end += char.len_utf8();
            }
            return braced[..end].split_whitespace().collect::<Vec<_>>().join(" ");
        }
    }
    String::new()
}

fn preview_entries(bibtex: &str) -> Vec<PreviewEntry> {
    split_entries(bibtex)
        .into_iter()
        .filter_map(|chunk| {
            let rest = chunk.trim_start_matches('@');
            let entry_type = rest.split(|char: char| !char.is_ascii_alphanumeric()).next()?;
            let after_type = rest.get(entry_type.len()..)?.trim_start();
            let after_brace = after_type.strip_prefix('{')?.trim_start();
            let citation_key = after_brace.split([',', ' ', '\n', '\t']).next()?.trim();
            if citation_key.is_empty() {
                return None;
            }
            let title = field_value(&chunk, "title");
            let author = {
                let author = field_value(&chunk, "author");
                if author.is_empty() {
                    field_value(&chunk, "editor")
                } else {
                    author
                }
            };
            let year = {
                let year = field_value(&chunk, "year");
                if year.is_empty() {
                    field_value(&chunk, "date")
                } else {
                    year
                }
            };
            Some(PreviewEntry {
                citation_key: citation_key.to_string(),
                entry_type: entry_type.to_string(),
                title: if title.is_empty() {
                    "(UNTITLED)".to_string()
                } else {
                    title
                },
                author,
                year,
                bibtex: chunk,
            })
        })
        .collect()
}

fn unique_key(base: &str, used: &HashMap<String, ()>) -> String {
    if !used.contains_key(base) {
        return base.to_string();
    }
    let mut index = 2;
    loop {
        let candidate = format!("{base}_{index}");
        if !used.contains_key(&candidate) {
            return candidate;
        }
        index += 1;
    }
}

fn list_projects(data_dir: &Path) -> Vec<Value> {
    let Some(workspace) = workspace_path(data_dir) else {
        return Vec::new();
    };
    let Ok(entries) = fs::read_dir(workspace) else {
        return Vec::new();
    };
    let mut projects = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') {
            continue;
        }
        let meta_path = path.join("project.json");
        let Ok(raw) = fs::read_to_string(meta_path) else {
            continue;
        };
        let Ok(meta) = serde_json::from_str::<Value>(&raw) else {
            continue;
        };
        if let (Some(id), Some(project_name)) = (
            meta.get("id").and_then(Value::as_str),
            meta.get("name").and_then(Value::as_str),
        ) {
            projects.push(json!({
                "id": id,
                "name": project_name,
                "path": path.to_string_lossy(),
            }));
        }
    }
    projects
}

fn import_selected(project_path: &Path, entries: &[PreviewEntry]) -> Result<usize, String> {
    let meta_path = project_path.join("project.json");
    let bib_path = project_path.join("library.bib");
    let raw = fs::read_to_string(&meta_path).map_err(|error| error.to_string())?;
    let mut meta: Value = serde_json::from_str(&raw).map_err(|error| error.to_string())?;
    let existing = fs::read_to_string(&bib_path).unwrap_or_default();
    let mut used = HashMap::new();
    for entry in preview_entries(&existing) {
        used.insert(entry.citation_key, ());
    }
    if let Some(references) = meta.get("references").and_then(Value::as_array) {
        for reference in references {
            if let Some(key) = reference.get("citationKey").and_then(Value::as_str) {
                used.insert(key.to_string(), ());
            }
        }
    }
    let created = now_iso();
    let mut appended = Vec::new();
    for entry in entries {
        let citation_key = unique_key(if entry.citation_key.is_empty() { "untitled" } else { &entry.citation_key }, &used);
        used.insert(citation_key.clone(), ());
        let bibtex = if citation_key == entry.citation_key {
            entry.bibtex.clone()
        } else {
            entry.bibtex.replacen(&entry.citation_key, &citation_key, 1)
        };
        appended.push((Uuid::new_v4().to_string(), citation_key, bibtex));
    }
    let mut next_bib = existing.trim_end().to_string();
    if !next_bib.is_empty() && !appended.is_empty() {
        next_bib.push_str("\n\n");
    }
    next_bib.push_str(
        &appended
            .iter()
            .map(|(_, _, bibtex)| bibtex.as_str())
            .collect::<Vec<_>>()
            .join("\n\n"),
    );
    if !appended.is_empty() {
        next_bib.push('\n');
    }
    fs::write(&bib_path, next_bib).map_err(|error| error.to_string())?;
    if let Some(object) = meta.as_object_mut() {
        object.insert("modified".to_string(), json!(created));
        let mut references = object
            .get("references")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        for (id, citation_key, _) in &appended {
            references.push(json!({
                "id": id,
                "citationKey": citation_key,
                "created": created,
            }));
        }
        object.insert("references".to_string(), Value::Array(references));
    }
    fs::write(meta_path, format!("{}\n", serde_json::to_string_pretty(&meta).unwrap()))
        .map_err(|error| error.to_string())?;
    Ok(appended.len())
}

fn import_page() -> String {
    r#"<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Import from JabRef</title>
<style>body{font-family:system-ui,sans-serif;background:#f4f6f6;color:#1d2b2b}main{max-width:720px;margin:40px auto;background:#fff;border:1px solid #d5dddd;border-radius:16px;padding:32px}ul{list-style:none;padding:0;border:1px solid #d5dddd;border-radius:8px}li{display:flex;gap:8px;padding:10px 12px;border-bottom:1px solid #d5dddd}button{padding:8px 14px;border-radius:8px;border:1px solid #2e6868;background:#2e6868;color:#fff}</style>
</head><body><main><div style="margin-bottom:16px"><button type="button" id="close">Back</button></div><h1>Import from JabRef</h1><p>Choose a project and the references you want to keep.</p>
<div id="status">Loading…</div><div id="form" hidden><label for="project">Project</label><select id="project"></select><ul id="entries"></ul>
<div style="margin-top:24px"><button id="import">Import selected</button></div></div></main>
<script>
const status=document.getElementById("status"),form=document.getElementById("form"),project=document.getElementById("project"),entries=document.getElementById("entries");
function goBack(){window.close();status.hidden=false;status.textContent="You can close this window and return to BibTeX Studio.";}
document.getElementById("close").onclick=goBack;
async function load(){const pending=await (await fetch("/jabref/pending")).json();const projects=await (await fetch("/jabref/projects")).json();
if(!pending.pendingJabrefImport){status.textContent="No pending JabRef upload. Push your library from JabRef, then open this page again.";return;}
if(!projects.projects.length){status.textContent="Create a project in BibTeX Studio first, then come back to finish the import.";return;}
status.hidden=true;form.hidden=false;project.innerHTML=projects.projects.map(item=>'<option value="'+item.id+'">'+item.name+"</option>").join("");
entries.innerHTML=pending.pendingJabrefImport.entries.map(entry=>'<li><input type="checkbox" checked data-key="'+entry.citationKey+'"><div><strong>'+(entry.title||"Untitled")+"</strong><div>"+[entry.author,entry.year].filter(Boolean).join(" · ")+"</div><div>"+entry.entryType+" · "+entry.citationKey+"</div></div></li>").join("");}
document.getElementById("import").onclick=async()=>{const citationKeys=[...entries.querySelectorAll("input:checked")].map(input=>input.dataset.key);
const payload=await (await fetch("/jabref/complete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:project.value,citationKeys})})).json();
form.hidden=true;status.hidden=false;status.textContent=payload.success?("Imported "+payload.importedCount+" reference"+(payload.importedCount===1?"":"s")+" into "+payload.projectName+"."):(payload.errors||["Could not import references."]).join(" ");};
load();
</script></body></html>"#
        .to_string()
}

fn handle_request(mut request: Request, state: &Arc<Mutex<BridgeState>>) -> Result<(), String> {
    if *request.method() == Method::Options {
        let mut response = Response::empty(204);
        for header in cors_headers() {
            response = response.with_header(header);
        }
        return request
            .respond(response)
            .map_err(|error| error.to_string());
    }

    let url = request.url().to_string();
    let path = path_only(&url);
    let method = request.method().clone();

    if method == Method::Get && (path == "/" || path == "/jabref/status") {
        return respond_json(
            request,
            200,
            json!({ "status": "ok", "service": "bibtex-studio-jabref" }),
        );
    }

    if method == Method::Get && path == "/jabref/login" {
        let query = query_map(&url);
        let client_id = query.get("client_id").map(String::as_str).unwrap_or("");
        let redirect_uri = query.get("redirect_uri").cloned().unwrap_or_default();
        let response_type = query.get("response_type").map(String::as_str).unwrap_or("");
        let state_param = query.get("state").cloned().unwrap_or_default();
        let challenge = query.get("code_challenge").cloned().unwrap_or_default();
        let method_name = query.get("code_challenge_method").map(String::as_str).unwrap_or("S256");
        if client_id != CLIENT_ID || response_type != "code" || redirect_uri.is_empty() || state_param.is_empty() || challenge.is_empty() {
            return respond_json(request, 400, json!({ "error": "invalid_request" }));
        }
        if method_name != "S256" {
            return respond_json(request, 400, json!({ "error": "invalid_request", "message": "PKCE S256 is required." }));
        }
        let Ok(mut redirect) = url::parse_redirect(&redirect_uri) else {
            return respond_json(request, 400, json!({ "error": "invalid_request", "message": "Invalid redirect URI." }));
        };
        if !redirect.loopback {
            return respond_json(request, 400, json!({ "error": "invalid_request", "message": "Redirect URI must be loopback HTTP." }));
        }
        let code = random_token();
        {
            let mut guard = state.lock().expect("jabref state");
            guard.codes.insert(
                code.clone(),
                Timed {
                    expires_at: now_ms() + CODE_TTL_MS,
                    extra: format!("{challenge}\n{redirect_uri}"),
                },
            );
        }
        redirect.location = append_query(&redirect.location, &[("code", &code), ("state", &state_param)]);
        let mut response = Response::empty(302);
        response = response.with_header(Header::from_bytes("Location", redirect.location.as_bytes()).unwrap());
        return request.respond(response).map_err(|error| error.to_string());
    }

    if method == Method::Post && path == "/o/token" {
        let body = String::from_utf8_lossy(&read_body(&mut request)?).into_owned();
        let form = parse_form(&body);
        let grant = form.get("grant_type").map(String::as_str).unwrap_or("");
        if grant == "authorization_code" {
            let code = form.get("code").cloned().unwrap_or_default();
            let redirect_uri = form.get("redirect_uri").cloned().unwrap_or_default();
            let verifier = form.get("code_verifier").cloned().unwrap_or_default();
            let record = {
                let mut guard = state.lock().expect("jabref state");
                guard.codes.remove(&code)
            };
            let Some(record) = record else {
                return respond_json(request, 400, json!({ "error": "invalid_grant" }));
            };
            let mut parts = record.extra.splitn(2, '\n');
            let challenge = parts.next().unwrap_or("");
            let stored_redirect = parts.next().unwrap_or("");
            if record.expires_at <= now_ms() || stored_redirect != redirect_uri || pkce_challenge(&verifier) != challenge {
                return respond_json(request, 400, json!({ "error": "invalid_grant", "message": "PKCE verification failed." }));
            }
            return issue_tokens(request, state);
        }
        if grant == "refresh_token" {
            let token = form.get("refresh_token").cloned().unwrap_or_default();
            let valid = {
                let mut guard = state.lock().expect("jabref state");
                match guard.refresh.remove(&token) {
                    Some(expires_at) if expires_at > now_ms() => true,
                    _ => false,
                }
            };
            if !valid {
                return respond_json(request, 400, json!({ "error": "invalid_grant" }));
            }
            return issue_tokens(request, state);
        }
        return respond_json(request, 400, json!({ "error": "unsupported_grant_type" }));
    }

    if (method == Method::Post || method == Method::Put) && path == "/jabref/push" {
        let token = bearer(&request);
        let authorized = {
            let guard = state.lock().expect("jabref state");
            guard.access.get(&token).copied().unwrap_or(0) > now_ms()
        };
        if !authorized {
            return respond_json(request, 401, json!({ "error": "invalid_token", "message": "Authentication required." }));
        }
        let body = String::from_utf8_lossy(&read_body(&mut request)?).into_owned();
        if body.trim().is_empty() {
            return respond_json(request, 400, json!({ "error": "No BibTeX file provided" }));
        }
        let entries = preview_entries(&body);
        let pending = PendingImport {
            id: Uuid::new_v4().to_string(),
            created: now_iso(),
            expires_at: now_ms() + PENDING_TTL_MS,
            bibtex: body.clone(),
            entries,
        };
        let count = pending.entries.len();
        let size = body.len();
        {
            let mut guard = state.lock().expect("jabref state");
            guard.pending = Some(pending);
            persist_pending(&guard);
        }
        return respond_json(request, 200, json!({
            "file_size": size,
            "file_size_kb": ((size as f64) / 1024.0 * 100.0).round() / 100.0,
            "entry_count": count,
            "status": "success",
        }));
    }

    if method == Method::Get && path == "/jabref/pending" {
        let pending = {
            let mut guard = state.lock().expect("jabref state");
            if guard.pending.as_ref().is_some_and(|item| item.expires_at <= now_ms()) {
                guard.pending = None;
                persist_pending(&guard);
            }
            guard.pending.clone()
        };
        let value = match pending {
            Some(pending) => json!({
                "pendingJabrefImport": {
                    "id": pending.id,
                    "created": pending.created,
                    "entries": pending.entries.iter().map(|entry| json!({
                        "citationKey": entry.citation_key,
                        "entryType": entry.entry_type,
                        "title": entry.title,
                        "author": entry.author,
                        "year": entry.year,
                    })).collect::<Vec<_>>(),
                }
            }),
            None => json!({ "pendingJabrefImport": null }),
        };
        return respond_json(request, 200, value);
    }

    if method == Method::Get && path == "/jabref/projects" {
        let projects = {
            let guard = state.lock().expect("jabref state");
            list_projects(&guard.data_dir)
        };
        return respond_json(request, 200, json!({ "projects": projects.into_iter().map(|project| json!({
            "id": project["id"],
            "name": project["name"],
        })).collect::<Vec<_>>() }));
    }

    if method == Method::Post && path == "/jabref/complete" {
        let body = String::from_utf8_lossy(&read_body(&mut request)?).into_owned();
        let payload: Value = serde_json::from_str(&body).unwrap_or(json!({}));
        let project_id = payload.get("projectId").and_then(Value::as_str).unwrap_or("").to_string();
        let citation_keys: Vec<String> = payload
            .get("citationKeys")
            .and_then(Value::as_array)
            .map(|items| items.iter().filter_map(Value::as_str).map(str::to_string).collect())
            .unwrap_or_default();
        let (pending, projects) = {
            let mut guard = state.lock().expect("jabref state");
            if guard.pending.as_ref().is_some_and(|item| item.expires_at <= now_ms()) {
                guard.pending = None;
                persist_pending(&guard);
            }
            (guard.pending.clone(), list_projects(&guard.data_dir))
        };
        let Some(pending) = pending else {
            return respond_json(request, 400, json!({ "success": false, "errors": ["This import has expired. Push again from JabRef."], "importedCount": 0 }));
        };
        if project_id.is_empty() || citation_keys.is_empty() {
            return respond_json(request, 400, json!({ "success": false, "errors": ["Select a project and at least one reference."], "importedCount": 0 }));
        }
        let Some(project) = projects.into_iter().find(|project| project["id"] == project_id) else {
            return respond_json(request, 404, json!({ "success": false, "errors": ["Project not found"], "importedCount": 0 }));
        };
        let selected: Vec<PreviewEntry> = pending
            .entries
            .into_iter()
            .filter(|entry| citation_keys.iter().any(|key| key == &entry.citation_key))
            .collect();
        let project_path = PathBuf::from(project["path"].as_str().unwrap_or(""));
        let imported = import_selected(&project_path, &selected)?;
        {
            let mut guard = state.lock().expect("jabref state");
            guard.pending = None;
            persist_pending(&guard);
        }
        return respond_json(request, 200, json!({
            "success": true,
            "errors": [],
            "importedCount": imported,
            "projectId": project["id"],
            "projectName": project["name"],
            "wroteDisk": true,
        }));
    }

    if method == Method::Get && path == "/jabref/import" {
        return respond_html(request, import_page());
    }

    respond_json(request, 404, json!({ "error": "not_found" }))
}

fn issue_tokens(request: Request, state: &Arc<Mutex<BridgeState>>) -> Result<(), String> {
    let access = random_token();
    let refresh = random_token();
    {
        let mut guard = state.lock().expect("jabref state");
        guard.access.insert(access.clone(), now_ms() + ACCESS_TTL_MS);
        guard.refresh.insert(refresh.clone(), now_ms() + REFRESH_TTL_MS);
    }
    respond_json(request, 200, json!({
        "access_token": access,
        "token_type": "Bearer",
        "expires_in": 3600,
        "refresh_token": refresh,
        "scope": "read write",
    }))
}

mod url {
    pub struct Redirect {
        pub location: String,
        pub loopback: bool,
    }

    pub fn parse_redirect(value: &str) -> Result<Redirect, ()> {
        let rest = value.strip_prefix("http://").ok_or(())?;
        let (host_port, _path) = rest.split_once('/').unwrap_or((rest, ""));
        let host = host_port.split(':').next().unwrap_or("");
        let loopback = matches!(host, "localhost" | "127.0.0.1" | "[::1]" | "::1");
        Ok(Redirect {
            location: value.to_string(),
            loopback,
        })
    }
}

fn append_query(url: &str, pairs: &[(&str, &str)]) -> String {
    let mut next = url.to_string();
    let separator = if next.contains('?') { '&' } else { '?' };
    next.push(separator);
    next.push_str(
        &pairs
            .iter()
            .map(|(key, value)| format!("{key}={value}"))
            .collect::<Vec<_>>()
            .join("&"),
    );
    let _ = is_loopback;
    next
}
