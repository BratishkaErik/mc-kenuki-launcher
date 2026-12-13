use serde::{Deserialize, Serialize};
use std::path::PathBuf;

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

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherConfig {
    pub ram_mb: u32,
    pub session: Option<LauncherSession>,
}

impl Default for LauncherConfig {
    fn default() -> Self {
        Self {
            ram_mb: 4096,
            session: None,
        }
    }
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

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherManifest {
    pub minecraft_version: String,
    pub neoforge_version: String,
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
pub struct ProgressEvent {
    pub stage: String,
    pub message: String,
    pub percent: u8,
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
