mod auth;
mod crash;
mod installer;
mod java;
mod launch;
mod mc_defaults;
mod models;
mod sync;

use models::{
    clear_taskbar_progress, data_dir, emit_progress, instance_dir, load_config, make_tasks, save_config,
    set_taskbar_error, LauncherSession, LauncherSettingsDto, ProgressEvent, API_BASE_URL,
};
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

rust_i18n::i18n!("locales", fallback = "en");

struct TrayMenuState {
    show_item: MenuItem<tauri::Wry>,
    quit_item: MenuItem<tauri::Wry>,
}

pub struct ActiveGameProcess {
    pub pid: u32,
    pub stop_requested: bool,
}

#[derive(Default)]
pub struct GameProcessState {
    pub inner: std::sync::Mutex<Option<ActiveGameProcess>>,
}

#[tauri::command]
fn is_game_running(state: tauri::State<'_, GameProcessState>) -> bool {
    state.inner.lock().map(|g| g.is_some()).unwrap_or(false)
}

#[tauri::command]
fn stop_game(state: tauri::State<'_, GameProcessState>) -> Result<(), String> {
    let pid = {
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "Failed to lock game process state".to_string())?;
        let Some(proc) = guard.as_mut() else {
            return Ok(());
        };
        proc.stop_requested = true;
        proc.pid
    };
    launch::terminate_game_process(pid)
}

#[tauri::command]
fn analyze_latest_crash(exit_code: i32) -> crash::CrashDiagnosis {
    crash::analyze_latest_crash_files(exit_code)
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
fn get_selected_server() -> String {
    load_config()
        .selected_server_id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_default()
}

fn active_instance_dir() -> Result<std::path::PathBuf, String> {
    if let Some(slug) = load_config()
        .selected_server_id
        .filter(|s| !s.trim().is_empty())
    {
        let _ = models::migrate_legacy_instance_dir(&slug);
        return instance_dir(&slug);
    }
    let instances_root = data_dir()?.join("instances");
    if instances_root.is_dir() {
        if let Ok(entries) = std::fs::read_dir(&instances_root) {
            if let Some(existing_slug) = entries
                .flatten()
                .filter(|e| e.path().is_dir())
                .filter_map(|e| e.file_name().into_string().ok())
                .find(|name| !name.starts_with('.'))
            {
                let _ = models::migrate_legacy_instance_dir(&existing_slug);
                return Ok(instances_root.join(existing_slug));
            }
        }
    }
    let _ = models::migrate_legacy_instance_dir("main");
    instance_dir("main")
}

async fn resolve_server_slug() -> Result<String, String> {
    if let Some(slug) = load_config()
        .selected_server_id
        .filter(|s| !s.trim().is_empty())
    {
        return Ok(slug);
    }
    let servers = fetch_servers().await?;
    let slug = servers
        .as_array()
        .and_then(|arr| arr.first())
        .and_then(|item| item.get("slug"))
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Сервер не выбран. Выберите сервер в списке.".to_string())?;
    let mut cfg = load_config();
    cfg.selected_server_id = Some(slug.clone());
    let _ = save_config(&cfg);
    let _ = models::migrate_legacy_instance_dir(&slug);
    Ok(slug)
}

#[tauri::command]
fn select_server(server_slug: String) -> Result<String, String> {
    let mut cfg = load_config();
    let slug = server_slug.trim().to_lowercase();
    if slug.is_empty() {
        return Err("Invalid server slug".to_string());
    }
    cfg.selected_server_id = Some(slug.clone());
    save_config(&cfg)?;
    Ok(slug)
}

#[tauri::command]
async fn fetch_servers() -> Result<serde_json::Value, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| e.to_string())?;
    let mut req = client.get(format!("{API_BASE_URL}/servers"));
    if let Some(session) = load_config().session {
        req = req.header("X-Yggdrasil-Token", session.access_token);
    }
    let resp = req.send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }
    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn submit_access_request(
    server_slug: String,
    message: Option<String>,
) -> Result<serde_json::Value, String> {
    let session = load_config()
        .session
        .ok_or_else(|| "Требуется авторизация".to_string())?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;
    let body = serde_json::json!({
        "message": message.filter(|m| !m.trim().is_empty())
    });
    let resp = client
        .post(format!("{API_BASE_URL}/servers/{server_slug}/requests"))
        .header("X-Yggdrasil-Token", session.access_token)
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        let err_text = resp.text().await.unwrap_or_default();
        return Err(if err_text.is_empty() {
            "Не удалось отправить заявку".to_string()
        } else {
            err_text
        });
    }
    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| e.to_string())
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
    let dir = active_instance_dir()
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
    let dir = active_instance_dir()?;
    app.opener()
        .open_path(dir.to_string_lossy().as_ref(), None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn open_logs_dir(app: AppHandle) -> Result<(), String> {
    let base = active_instance_dir()?;
    let logs = base.join("logs");
    let target = if logs.exists() { logs } else { base };
    app.opener()
        .open_path(target.to_string_lossy().as_ref(), None::<&str>)
        .map_err(|e| e.to_string())
}

fn required_java_major(mc_version: &str) -> u8 {
    let parts: Vec<u32> = mc_version
        .split('.')
        .filter_map(|p| p.parse::<u32>().ok())
        .collect();
    if parts.len() >= 2 && parts[0] == 1 {
        if parts[1] <= 16 {
            return 8;
        }
        if parts[1] <= 19 || (parts[1] == 20 && parts.get(2).copied().unwrap_or(0) < 5) {
            return 17;
        }
    }
    21
}

#[tauri::command]
async fn verify_game_files(app: AppHandle) -> Result<(), String> {
    let cfg = load_config();
    let server_slug = resolve_server_slug().await?;
    let token = cfg.session.as_ref().map(|s| s.access_token.clone());

    emit_progress(
        &app,
        ProgressEvent {
            stage: "java".to_string(),
            message: format!("Проверка сборки «{server_slug}»…"),
            percent: 2,
            bytes_done: None,
            bytes_total: None,
            speed_bps: None,
            tasks: Some(make_tasks(
                ("active", "Проверка"),
                ("pending", "Ожидание"),
                ("pending", "Ожидание"),
                ("pending", "Ожидание"),
            )),
            ..Default::default()
        },
    );

    let res = async {
        let (manifest, online) =
            sync::fetch_manifest_with_fallback(&server_slug, token.as_deref()).await?;
        let java_major = manifest
            .java_version
            .unwrap_or_else(|| required_java_major(&manifest.minecraft_version));
        let java_bin = java::ensure_java(&app, java_major).await?;
        let root = instance_dir(&server_slug)?;
        if online {
            installer::ensure_loader_installed(
                &app,
                &root,
                &java_bin,
                &manifest.minecraft_version,
                &manifest.loader_type,
                &manifest.neoforge_version,
            )
            .await?;
        }
        sync::sync_files(&app, &manifest, online, &root).await?;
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
                    tasks: Some(make_tasks(
                        ("done", "Готово"),
                        ("done", "Готово"),
                        ("done", "Готово"),
                        ("done", "Готово"),
                    )),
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
    let server_slug = resolve_server_slug().await?;

    let res = async {
        let (manifest, online) = sync::fetch_manifest_with_fallback(
            &server_slug,
            Some(session.access_token.as_str()),
        )
        .await?;
        let java_major = manifest
            .java_version
            .unwrap_or_else(|| required_java_major(&manifest.minecraft_version));
        let java_bin = java::ensure_java(&app, java_major).await?;
        let target_dir = instance_dir(&server_slug)?;
        if online {
            installer::ensure_loader_installed(
                &app,
                &target_dir,
                &java_bin,
                &manifest.minecraft_version,
                &manifest.loader_type,
                &manifest.neoforge_version,
            )
            .await?;
        }
        let injector_jar = sync::sync_files(&app, &manifest, online, &target_dir).await?;

        let mut next_cfg = load_config();
        if let Some(ts) = last_launched_at {
            next_cfg.last_launched_at = Some(ts);
            let _ = save_config(&next_cfg);
        }

        let server_display_name = if online {
            fetch_servers()
                .await
                .ok()
                .and_then(|v| {
                    v.as_array().and_then(|arr| {
                        arr.iter()
                            .find(|item| {
                                item.get("slug")
                                    .and_then(|s| s.as_str())
                                    .map(|s| s.eq_ignore_ascii_case(&server_slug))
                                    .unwrap_or(false)
                            })
                            .and_then(|item| item.get("name").and_then(|n| n.as_str()))
                            .map(|s| s.to_string())
                    })
                })
                .unwrap_or_else(|| server_slug.clone())
        } else {
            server_slug.clone()
        };

        mc_defaults::ensure_first_run_defaults(
            &target_dir,
            resolve_rust_locale(&next_cfg.language),
            &server_display_name,
            &manifest.server_host,
            manifest.server_port,
        )?;

        launch::launch_game(
            &app,
            &target_dir,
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
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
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
            app.manage(GameProcessState::default());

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
            get_launcher_releases,
            check_api_reachable,
            login_with_sso,
            open_game_dir,
            open_logs_dir,
            verify_game_files,
            sync_and_launch,
            is_game_running,
            stop_game,
            analyze_latest_crash,
            get_selected_server,
            select_server,
            fetch_servers,
            submit_access_request
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
