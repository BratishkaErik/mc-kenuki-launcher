mod auth;
mod installer;
mod java;
mod launch;
mod mc_defaults;
mod models;
mod sync;

use models::{
    clear_taskbar_progress, data_dir, emit_progress, game_dir, load_config, save_config,
    set_taskbar_error, LauncherSession, LauncherSettingsDto, ProgressEvent, SubTaskProgress,
    API_BASE_URL,
};
use sha2::{Digest, Sha256};
use std::fs;
use std::process::Command;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_opener::OpenerExt;

rust_i18n::i18n!("locales", fallback = "en");

struct TrayMenuState {
    show_item: MenuItem<tauri::Wry>,
    quit_item: MenuItem<tauri::Wry>,
}

fn resolve_rust_locale(pref: &str) -> &'static str {
    match pref {
        "ru" => "ru",
        "en" => "en",
        _ => {
            let env_lang = std::env::var("LANG")
                .or_else(|_| std::env::var("LC_ALL"))
                .unwrap_or_default()
                .to_lowercase();
            if env_lang.starts_with("en") {
                "en"
            } else {
                "ru"
            }
        }
    }
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct PublicLauncherProfile {
    username: String,
    skin_url: Option<String>,
    skin_model: String,
    cape_url: Option<String>,
}

#[tauri::command]
fn get_saved_session() -> Option<LauncherSession> {
    load_config().session
}

#[tauri::command]
async fn refresh_session_profile() -> Result<Option<LauncherSession>, String> {
    let mut cfg = load_config();
    let Some(mut session) = cfg.session.clone() else {
        return Ok(None);
    };

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .build()
        .map_err(|e| e.to_string())?;

    let url = format!("{API_BASE_URL}/launcher/profile/{}", session.uuid);
    let Ok(resp) = client.get(url).send().await else {
        return Ok(Some(session));
    };
    if !resp.status().is_success() {
        return Ok(Some(session));
    }
    let Ok(profile) = resp.json::<PublicLauncherProfile>().await else {
        return Ok(Some(session));
    };

    let changed = session.username != profile.username
        || session.skin_url != profile.skin_url
        || session.skin_model != profile.skin_model
        || session.cape_url != profile.cape_url;

    if changed {
        session.username = profile.username;
        session.skin_url = profile.skin_url;
        session.skin_model = profile.skin_model;
        session.cape_url = profile.cape_url;
        cfg.session = Some(session.clone());
        let _ = save_config(&cfg);
    }

    Ok(Some(session))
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
fn get_settings() -> LauncherSettingsDto {
    let cfg = load_config();
    let dir = game_dir()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_default();
    LauncherSettingsDto {
        ram_mb: cfg.ram_mb,
        minimize_to_tray: cfg.minimize_to_tray,
        theme_mode: cfg.theme_mode,
        palette_mode: cfg.palette_mode,
        language: cfg.language,
        last_launched_at: cfg.last_launched_at,
        game_dir: dir,
    }
}

#[tauri::command]
fn save_settings(
    tray_state: tauri::State<'_, TrayMenuState>,
    ram_mb: u32,
    minimize_to_tray: bool,
    theme_mode: String,
    palette_mode: String,
    language: String,
) -> Result<(), String> {
    let mut cfg = load_config();
    cfg.ram_mb = ram_mb.clamp(2048, 32768);
    cfg.minimize_to_tray = minimize_to_tray;
    cfg.theme_mode = theme_mode;
    cfg.palette_mode = palette_mode;
    cfg.language = language;
    let locale = resolve_rust_locale(&cfg.language);
    rust_i18n::set_locale(locale);
    let _ = tray_state.show_item.set_text(rust_i18n::t!("tray.open").as_ref());
    let _ = tray_state.quit_item.set_text(rust_i18n::t!("tray.quit").as_ref());
    save_config(&cfg)
}

#[tauri::command]
fn has_offline_client() -> bool {
    sync::has_offline_client()
}

#[tauri::command]
async fn get_server_status() -> Result<serde_json::Value, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .get(format!("{API_BASE_URL}/server/status"))
        .send()
        .await
        .map_err(|e| format!("Status request failed: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Status HTTP error: {e}"))?;
    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| format!("Invalid status JSON: {e}"))
}

#[tauri::command]
async fn get_launcher_releases() -> Result<serde_json::Value, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .get(format!("{API_BASE_URL}/launcher/releases"))
        .send()
        .await
        .map_err(|e| format!("Releases request failed: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Releases HTTP error: {e}"))?;
    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| format!("Invalid releases JSON: {e}"))
}

#[tauri::command]
async fn check_api_reachable() -> bool {
    let Ok(client) = reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .build()
    else {
        return false;
    };
    match client
        .get(format!("{API_BASE_URL}/launcher/manifest"))
        .send()
        .await
    {
        Ok(resp) => resp.status().is_success(),
        Err(_) => false,
    }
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
fn open_logs_dir(app: AppHandle) -> Result<(), String> {
    let base = game_dir()?;
    let logs = base.join("logs");
    let target = if logs.exists() { logs } else { base };
    app.opener()
        .open_path(target.to_string_lossy().as_ref(), None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn verify_game_files(app: AppHandle) -> Result<(), String> {
    emit_progress(
        &app,
        ProgressEvent {
            stage: "java".to_string(),
            message: "Подготовка к загрузке Java 21 и файлов…".to_string(),
            percent: 2,
            bytes_done: None,
            bytes_total: None,
            speed_bps: None,
            tasks: Some(vec![
                SubTaskProgress {
                    id: "java".to_string(),
                    status: "active".to_string(),
                    detail: "Проверка".to_string(),
                },
                SubTaskProgress {
                    id: "game".to_string(),
                    status: "pending".to_string(),
                    detail: "Ожидание".to_string(),
                },
                SubTaskProgress {
                    id: "mods".to_string(),
                    status: "pending".to_string(),
                    detail: "Ожидание".to_string(),
                },
                SubTaskProgress {
                    id: "launch".to_string(),
                    status: "pending".to_string(),
                    detail: "Ожидание".to_string(),
                },
            ]),
            ..Default::default()
        },
    );

    let res = async {
        let java_bin = java::ensure_java21(&app).await?;
        let (manifest, online) = sync::fetch_manifest_with_fallback().await?;
        if online {
            installer::ensure_neoforge_installed(
                &app,
                &java_bin,
                &manifest.minecraft_version,
                &manifest.neoforge_version,
            )
            .await?;
        }
        sync::sync_files(&app, &manifest, online).await?;
        Ok::<(), String>(())
    }
    .await;

    match res {
        Ok(()) => {
            emit_progress(
                &app,
                ProgressEvent {
                    stage: "verify".to_string(),
                    message: "Все файлы проверены и готовы".to_string(),
                    percent: 100,
                    bytes_done: None,
                    bytes_total: None,
                    speed_bps: None,
                    tasks: Some(vec![
                        SubTaskProgress {
                            id: "java".to_string(),
                            status: "done".to_string(),
                            detail: "Готово".to_string(),
                        },
                        SubTaskProgress {
                            id: "game".to_string(),
                            status: "done".to_string(),
                            detail: "Готово".to_string(),
                        },
                        SubTaskProgress {
                            id: "mods".to_string(),
                            status: "done".to_string(),
                            detail: "Готово".to_string(),
                        },
                        SubTaskProgress {
                            id: "launch".to_string(),
                            status: "done".to_string(),
                            detail: "Готово".to_string(),
                        },
                    ]),
                    ..Default::default()
                },
            );
            clear_taskbar_progress(&app);
            Ok(())
        }
        Err(e) => {
            set_taskbar_error(&app);
            Err(e)
        }
    }
}

#[tauri::command]
async fn sync_and_launch(
    app: AppHandle,
    ram_mb: u32,
    connect_to_server: Option<bool>,
    last_launched_at: Option<String>,
) -> Result<(), String> {
    let cfg = load_config();
    let session = cfg
        .session
        .clone()
        .ok_or_else(|| rust_i18n::t!("error.not_logged_in").to_string())?;

    let should_connect = connect_to_server.unwrap_or(true);

    let res = async {
        let java_bin = java::ensure_java21(&app).await?;
        let (manifest, online) = sync::fetch_manifest_with_fallback().await?;
        if online {
            installer::ensure_neoforge_installed(
                &app,
                &java_bin,
                &manifest.minecraft_version,
                &manifest.neoforge_version,
            )
            .await?;
        }
        let injector_jar = sync::sync_files(&app, &manifest, online).await?;

        let mut next_cfg = load_config();
        if let Some(ts) = last_launched_at {
            next_cfg.last_launched_at = Some(ts);
            let _ = save_config(&next_cfg);
        }

        let instance_dir = game_dir()?;
        mc_defaults::ensure_first_run_defaults(&instance_dir, resolve_rust_locale(&next_cfg.language))?;

        launch::launch_game(
            &app,
            &java_bin,
            &injector_jar,
            &manifest,
            &session,
            ram_mb,
            should_connect && online,
        )?;

        if cfg.minimize_to_tray {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.hide();
            }
        }
        Ok::<(), String>(())
    }
    .await;

    if let Err(e) = res {
        set_taskbar_error(&app);
        return Err(e);
    }

    Ok(())
}

#[tauri::command]
async fn download_and_run_update(
    app: AppHandle,
    url: String,
    sha256: Option<String>,
    filename: String,
) -> Result<(), String> {
    let updates_dir = data_dir()?.join("updates");
    fs::create_dir_all(&updates_dir).map_err(|e| e.to_string())?;
    let safe_name = std::path::Path::new(&filename)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("KenukiMC-Launcher-update.exe");
    let target = updates_dir.join(safe_name);

    let mut resp = reqwest::Client::new()
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Update download failed: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Update server error: {e}"))?;

    let total = resp.content_length().unwrap_or(0);
    let mut buf = Vec::with_capacity(total as usize);
    let mut last_pct: u8 = 0;

    while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
        buf.extend_from_slice(&chunk);
        if total > 0 {
            let pct = ((buf.len() as u64 * 100) / total).min(99) as u8;
            if pct != last_pct {
                last_pct = pct;
                let _ = app.emit("launcher-update-progress", pct);
            }
        }
    }

    if let Some(expected) = sha256.filter(|s| !s.trim().is_empty()) {
        let actual = hex::encode(Sha256::digest(&buf));
        if !actual.eq_ignore_ascii_case(expected.trim()) {
            return Err("Update checksum mismatch".to_string());
        }
    }

    fs::write(&target, &buf).map_err(|e| e.to_string())?;
    let _ = app.emit("launcher-update-progress", 100u8);

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let current_exe = std::env::current_exe()
            .map_err(|e| format!("Failed to locate launcher executable: {e}"))?;
        let installer_str = target.to_string_lossy().replace('"', "\"\"");
        let exe_str = current_exe.to_string_lossy().replace('"', "\"\"");
        let script = format!(
            "ping -n 2 127.0.0.1 >nul & \"{installer_str}\" /S & start \"\" \"{exe_str}\""
        );
        Command::new("cmd")
            .args(["/C", &script])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Failed to start updater: {e}"))?;
        let app_cl = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(250));
            app_cl.exit(0);
        });
    }

    #[cfg(not(windows))]
    {
        app.opener()
            .open_path(target.to_string_lossy().as_ref(), None::<&str>)
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let init_cfg = load_config();
            rust_i18n::set_locale(resolve_rust_locale(&init_cfg.language));
            let show_item = MenuItem::with_id(
                app,
                "show",
                rust_i18n::t!("tray.open").as_ref(),
                true,
                None::<&str>,
            )?;
            let quit_item = MenuItem::with_id(
                app,
                "quit",
                rust_i18n::t!("tray.quit").as_ref(),
                true,
                None::<&str>,
            )?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;
            app.manage(TrayMenuState {
                show_item: show_item.clone(),
                quit_item: quit_item.clone(),
            });

            let mut builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("KenukiMC Launcher")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        if let Some(w) = tray.app_handle().get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                builder = builder.icon(icon);
            }
            let _ = builder.build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_saved_session,
            refresh_session_profile,
            logout_session,
            get_ram_mb,
            save_ram_mb,
            get_settings,
            save_settings,
            has_offline_client,
            get_server_status,
            get_launcher_releases,
            check_api_reachable,
            login_with_sso,
            open_game_dir,
            open_logs_dir,
            verify_game_files,
            sync_and_launch,
            download_and_run_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
