mod auth;
mod installer;
mod java;
mod launch;
mod models;
mod sync;

use models::{game_dir, load_config, save_config, LauncherSession};
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
fn get_saved_session() -> Option<LauncherSession> {
    load_config().session
}

#[tauri::command]
fn logout_session() -> Result<(), String> {
    let mut cfg = load_config();
    cfg.session = None;
    save_config(&cfg)
}

#[tauri::command]
fn get_ram_mb() -> u32 {
    load_config().ram_mb
}

#[tauri::command]
fn save_ram_mb(ram_mb: u32) -> Result<(), String> {
    let mut cfg = load_config();
    cfg.ram_mb = ram_mb.clamp(2048, 32768);
    save_config(&cfg)
}

#[tauri::command]
async fn login_with_sso(app: AppHandle) -> Result<LauncherSession, String> {
    auth::login_with_sso(&app).await
}

#[tauri::command]
fn open_game_dir(app: AppHandle) -> Result<(), String> {
    let dir = game_dir()?;
    app.opener()
        .open_path(dir.to_string_lossy().as_ref(), None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn sync_and_launch(app: AppHandle, ram_mb: u32) -> Result<(), String> {
    let session = load_config()
        .session
        .ok_or_else(|| "Not logged in".to_string())?;

    let java_bin = java::ensure_java21(&app).await?;
    let manifest = sync::fetch_manifest().await?;
    installer::ensure_neoforge_installed(
        &app,
        &java_bin,
        &manifest.minecraft_version,
        &manifest.neoforge_version,
    )
    .await?;
    let injector_jar = sync::sync_files(&app, &manifest).await?;
    launch::launch_game(&app, &java_bin, &injector_jar, &manifest, &session, ram_mb)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_saved_session,
            logout_session,
            get_ram_mb,
            save_ram_mb,
            login_with_sso,
            open_game_dir,
            sync_and_launch
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
