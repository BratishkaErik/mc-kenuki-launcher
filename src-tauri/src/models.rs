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

const LEGACY_PRESERVED_ENTRIES: &[&str] = &[
    "options.txt",
    "servers.dat",
    "saves",
    "screenshots",
    "shaderpacks",
    "resourcepacks",
    "xaero",
    "journeymap",
];

fn sanitize_slug(server_slug: &str) -> Result<String, String> {
    let sanitized: String = server_slug
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect::<String>()
        .to_lowercase();
    if sanitized.is_empty() {
        return Err("Invalid server slug".to_string());
    }
    Ok(sanitized)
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
    let sanitized = sanitize_slug(server_slug)?;
    let path = data_dir()?.join("instances").join(sanitized);
    std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path)
}

/// One-time, non-destructive migration of preserved user data (`options.txt`, `saves/`,
/// `screenshots/`, `shaderpacks/`, `xaero/`, etc.) from the legacy single-instance
/// `<data_dir>/instance/` folder into `<data_dir>/instances/<target_slug>/`.
pub fn migrate_legacy_instance_dir(target_slug: &str) -> Result<bool, String> {
    let base = data_dir()?;
    migrate_legacy_instance_at(&base, target_slug)
}

pub(crate) fn migrate_legacy_instance_at(
    base_data_dir: &std::path::Path,
    target_slug: &str,
) -> Result<bool, String> {
    let sanitized = sanitize_slug(target_slug)?;
    let instances_root = base_data_dir.join("instances");
    let marker = instances_root.join(".legacy-migrated");
    if marker.exists() {
        return Ok(false);
    }

    let legacy = base_data_dir.join("instance");
    if !legacy.is_dir() {
        return Ok(false);
    }

    let target = instances_root.join(sanitized);
    std::fs::create_dir_all(&target).map_err(|e| e.to_string())?;

    let mut migrated_any = false;
    for entry in LEGACY_PRESERVED_ENTRIES {
        let src = legacy.join(entry);
        let dst = target.join(entry);
        if src.exists() && !dst.exists() {
            copy_entry_recursive(&src, &dst)?;
            migrated_any = true;
        }
    }

    std::fs::write(&marker, "1").map_err(|e| e.to_string())?;
    Ok(migrated_any)
}

fn copy_entry_recursive(src: &std::path::Path, dst: &std::path::Path) -> Result<(), String> {
    if src.is_dir() {
        std::fs::create_dir_all(dst).map_err(|e| e.to_string())?;
        for entry in std::fs::read_dir(src).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            let child_dst = dst.join(entry.file_name());
            copy_entry_recursive(&entry.path(), &child_dst)?;
        }
    } else if src.is_file() {
        if let Some(parent) = dst.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        std::fs::copy(src, dst).map_err(|e| e.to_string())?;
    }
    Ok(())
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_test_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("kenuki-launcher-test-{label}-{nanos}"));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn migrates_legacy_preserved_data_without_overwriting_and_is_idempotent() {
        let base = temp_test_dir("migrate");
        let legacy = base.join("instance");
        let shots = legacy.join("screenshots");
        let mods = legacy.join("mods");
        std::fs::create_dir_all(&shots).unwrap();
        std::fs::create_dir_all(&mods).unwrap();
        std::fs::write(legacy.join("options.txt"), "fov:90").unwrap();
        std::fs::write(shots.join("s1.png"), "png-data").unwrap();
        std::fs::write(mods.join("old-mod.jar"), "old-jar").unwrap();

        // Pre-existing servers.dat in target must NOT be overwritten
        let target = base.join("instances").join("main");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join("servers.dat"), "new-data").unwrap();
        std::fs::write(legacy.join("servers.dat"), "old-data").unwrap();

        let migrated = migrate_legacy_instance_at(&base, "main").unwrap();
        assert!(migrated);
        assert_eq!(std::fs::read_to_string(target.join("options.txt")).unwrap(), "fov:90");
        assert_eq!(std::fs::read_to_string(target.join("screenshots").join("s1.png")).unwrap(), "png-data");
        assert_eq!(std::fs::read_to_string(target.join("servers.dat")).unwrap(), "new-data");
        assert!(!target.join("mods").exists(), "legacy mods/ must not be copied");

        // Second run is a no-op because of marker
        std::fs::write(legacy.join("xaero.txt"), "ignored").unwrap();
        let migrated_again = migrate_legacy_instance_at(&base, "main").unwrap();
        assert!(!migrated_again);

        let _ = std::fs::remove_dir_all(&base);
    }
}
