use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::window::{ProgressBarState, ProgressBarStatus};
use tauri::{AppHandle, Emitter, Manager};

pub const KEYCLOAK_ISSUER: &str = "https://sso.kenuki.dev/realms/minecraft";
pub const KEYCLOAK_CLIENT_ID: &str = "mc-launcher";
pub const API_BASE_URL: &str = "https://mc.kenuki.dev/api";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherSession {
    pub access_token: String,
    pub uuid: String,
    pub dashed_uuid: String,
    pub username: String,
    pub skin_url: Option<String>,
    pub skin_model: String,
    pub cape_url: Option<String>,
    pub expires_at: String,
}

fn default_true() -> bool {
    true
}

fn default_auto() -> String {
    "auto".to_string()
}

fn default_ram() -> u32 {
    4096
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherConfig {
    #[serde(default = "default_ram")]
    pub ram_mb: u32,
    #[serde(default)]
    pub session: Option<LauncherSession>,
    #[serde(default = "default_true")]
    pub minimize_to_tray: bool,
    #[serde(default = "default_auto")]
    pub theme_mode: String,
    #[serde(default = "default_auto")]
    pub palette_mode: String,
    #[serde(default = "default_auto")]
    pub language: String,
    #[serde(default)]
    pub last_launched_at: Option<String>,
    #[serde(default)]
    pub selected_server_id: Option<String>,
}

impl Default for LauncherConfig {
    fn default() -> Self {
        Self {
            ram_mb: 4096,
            session: None,
            minimize_to_tray: true,
            theme_mode: "auto".to_string(),
            palette_mode: "auto".to_string(),
            language: "auto".to_string(),
            last_launched_at: None,
            selected_server_id: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherSettingsDto {
    pub ram_mb: u32,
    pub minimize_to_tray: bool,
    pub theme_mode: String,
    pub palette_mode: String,
    pub language: String,
    pub last_launched_at: Option<String>,
    pub game_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ManifestFileEntry {
    pub id: String,
    pub path: String,
    pub sha256: String,
    pub size: u64,
    pub url: String,
    pub required: bool,
    #[serde(default)]
    pub side: Option<String>,
}

fn default_loader_type() -> String {
    "NEOFORGE".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherManifest {
    pub minecraft_version: String,
    pub neoforge_version: String,
    #[serde(default = "default_loader_type")]
    pub loader_type: String,
    #[serde(default)]
    pub java_version: Option<u8>,
    pub server_host: String,
    pub server_port: u16,
    pub yggdrasil_url: String,
    pub authlib_injector_url: String,
    pub authlib_injector_sha256: String,
    pub revision: u64,
    pub cleanup_dirs: Vec<String>,
    pub preserved_paths: Vec<String>,
    pub files: Vec<ManifestFileEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SubTaskProgress {
    pub id: String,
    pub status: String, // "pending" | "active" | "done"
    pub detail: String,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveWorkerProgress {
    pub name: String,
    pub bytes_done: u64,
    pub bytes_total: u64,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgressEvent {
    pub stage: String,
    pub message: String,
    pub percent: u8,
    pub bytes_done: Option<u64>,
    pub bytes_total: Option<u64>,
    pub speed_bps: Option<u64>,
    pub files_done: Option<u64>,
    pub files_total: Option<u64>,
    pub tasks: Option<Vec<SubTaskProgress>>,
    pub active_workers: Option<Vec<ActiveWorkerProgress>>,
}

// Stage progression contract (Java -> Game -> Mods -> Launch):
// Stages run strictly sequentially rather than intermingling slots across phases:
// later steps depend on earlier artifacts, and parallelizing two stages in the UI
// breaks linear progress predictability.
//
// Worker visibility: `active_workers` is emitted only for large-file sync (`sync.rs`,
// mods/resources). High-volume small-file batches (game libraries & thousands of assets
// in `installer.rs`) still download concurrently under the hood, but omit `active_workers`
// to avoid rapid UI thrashing while still reporting aggregate `speed_bps` and counts.
pub fn make_tasks(
    java: (&str, impl Into<String>),
    game: (&str, impl Into<String>),
    mods: (&str, impl Into<String>),
    launch: (&str, impl Into<String>),
) -> Vec<SubTaskProgress> {
    vec![
        SubTaskProgress {
            id: "java".to_string(),
            status: java.0.to_string(),
            detail: java.1.into(),
        },
        SubTaskProgress {
            id: "game".to_string(),
            status: game.0.to_string(),
            detail: game.1.into(),
        },
        SubTaskProgress {
            id: "mods".to_string(),
            status: mods.0.to_string(),
            detail: mods.1.into(),
        },
        SubTaskProgress {
            id: "launch".to_string(),
            status: launch.0.to_string(),
            detail: launch.1.into(),
        },
    ]
}

pub fn emit_progress(app: &AppHandle, event: ProgressEvent) {
    let pct = event.percent.min(100) as u64;
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::Normal),
            progress: Some(pct),
        });
    }
    let _ = app.emit("launcher-progress", event);
}

pub fn set_taskbar_error(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::Error),
            progress: Some(100),
        });
        if !window.is_focused().unwrap_or(false) {
            let _ = window.request_user_attention(Some(tauri::UserAttentionType::Informational));
        }
    }
}

pub fn clear_taskbar_progress(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(ProgressBarStatus::None),
            progress: None,
        });
    }
}

pub fn data_dir() -> Result<PathBuf, String> {
    let dirs = directories::ProjectDirs::from("dev", "kenuki", "KenukiMC")
        .ok_or_else(|| "Unable to determine application data directory".to_string())?;
    let path = dirs.data_dir().to_path_buf();
    std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path)
}

pub fn game_dir() -> Result<PathBuf, String> {
    let path = data_dir()?.join("instance");
    std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path)
}

pub fn loader_version_id(loader_type: &str, mc_version: &str, loader_version: &str) -> String {
    match loader_type.trim().to_ascii_uppercase().as_str() {
        "FORGE" => format!("{mc_version}-forge-{loader_version}"),
        "NEOFORGE" => format!("neoforge-{loader_version}"),
        "FABRIC" => format!("fabric-loader-{loader_version}-{mc_version}"),
        "QUILT" => format!("quilt-loader-{loader_version}-{mc_version}"),
        _ => mc_version.to_string(),
    }
}

pub fn instance_dir(server_slug: &str) -> Result<PathBuf, String> {
    let sanitized: String = server_slug
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect::<String>()
        .to_lowercase();
    if sanitized.is_empty() {
        return Err("Invalid server slug".to_string());
    }
    let path = data_dir()?.join("instances").join(sanitized);
    std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path)
}

pub fn load_config() -> LauncherConfig {
    let Ok(dir) = data_dir() else {
        return LauncherConfig::default();
    };
    let file = dir.join("config.json");
    std::fs::read_to_string(file)
        .ok()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

pub fn save_config(cfg: &LauncherConfig) -> Result<(), String> {
    let file = data_dir()?.join("config.json");
    let json = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    std::fs::write(file, json).map_err(|e| e.to_string())
}

pub fn save_cached_manifest_for(server_slug: &str, manifest: &LauncherManifest) -> Result<(), String> {
    let slug: String = server_slug
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect::<String>()
        .to_lowercase();
    if slug.is_empty() {
        return Err("Invalid server slug".to_string());
    }
    let file = data_dir()?.join(format!("cached-manifest-{slug}.json"));
    let json = serde_json::to_string(manifest).map_err(|e| e.to_string())?;
    std::fs::write(file, json).map_err(|e| e.to_string())
}

pub fn load_cached_manifest_for(server_slug: &str) -> Option<LauncherManifest> {
    let slug: String = server_slug
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect::<String>()
        .to_lowercase();
    if slug.is_empty() {
        return None;
    }
    let file = data_dir().ok()?.join(format!("cached-manifest-{slug}.json"));
    let raw = std::fs::read_to_string(file).ok()?;
    serde_json::from_str(&raw).ok()
}
