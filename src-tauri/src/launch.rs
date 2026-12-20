use crate::java::resolve_gui_java;
use crate::models::{
    clear_taskbar_progress, data_dir, emit_progress, loader_version_id, make_tasks,
    LauncherManifest, LauncherSession, ProgressEvent,
};
use serde::Deserialize;
use std::collections::HashSet;
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Deserialize)]
struct VersionProfile {
    #[serde(rename = "mainClass")]
    main_class: Option<String>,
    #[serde(rename = "inheritsFrom")]
    inherits_from: Option<String>,
    libraries: Option<Vec<VersionLibrary>>,
    arguments: Option<VersionArguments>,
    #[serde(rename = "minecraftArguments")]
    minecraft_arguments: Option<String>,
    #[serde(rename = "assetIndex")]
    asset_index: Option<AssetIndexId>,
}

#[derive(Deserialize)]
struct AssetIndexId {
    id: String,
}

#[derive(Deserialize)]
struct VersionLibrary {
    downloads: Option<VersionLibDownloads>,
    name: Option<String>,
    rules: Option<Vec<VersionRule>>,
}

#[derive(Deserialize)]
struct VersionRule {
    action: String,
    os: Option<VersionRuleOs>,
}

#[derive(Deserialize)]
struct VersionRuleOs {
    name: Option<String>,
}

#[derive(Deserialize)]
struct VersionLibDownloads {
    artifact: Option<VersionLibArtifact>,
}

#[derive(Deserialize)]
struct VersionLibArtifact {
    path: String,
}

#[derive(Deserialize)]
struct VersionArguments {
    jvm: Option<Vec<serde_json::Value>>,
    game: Option<Vec<serde_json::Value>>,
}

pub fn launch_game(
    app: &AppHandle,
    root: &Path,
    java_bin: &Path,
    injector_jar: &Path,
    manifest: &LauncherManifest,
    session: &LauncherSession,
    ram_mb: u32,
    connect_to_server: bool,
) -> Result<(), String> {
    let loader_upper = manifest.loader_type.trim().to_ascii_uppercase();
    let loader_id = loader_version_id(&loader_upper, &manifest.minecraft_version, &manifest.neoforge_version);
    let nf_profile = read_profile(root, &loader_id)?;
    let base_id = nf_profile
        .inherits_from
        .clone()
        .unwrap_or_else(|| manifest.minecraft_version.clone());
    let base_profile = read_profile(root, &base_id)?;

    let main_class = nf_profile
        .main_class
        .clone()
        .or_else(|| base_profile.main_class.clone())
        .ok_or_else(|| "Missing mainClass in version JSON".to_string())?;

    let asset_index = base_profile
        .asset_index
        .as_ref()
        .map(|a| a.id.clone())
        .unwrap_or_else(|| manifest.minecraft_version.clone());

    let cp_sep = if cfg!(windows) { ";" } else { ":" };
    let mut cp_entries = Vec::new();
    let mut seen = HashSet::new();

    collect_libraries(root, &nf_profile, &mut cp_entries, &mut seen);
    if loader_id != base_id {
        collect_libraries(root, &base_profile, &mut cp_entries, &mut seen);
    }

    // Legacy loaders (Forge, Vanilla) require the vanilla client JAR on -cp.
    // Modern NeoForge loads its transformed SRG client JAR as module `minecraft`;
    // adding vanilla `versions/<mc>/<mc>.jar` would crash ModLauncher ModuleLayerHandler.
    let needs_vanilla_jar = loader_upper != "NEOFORGE";
    if needs_vanilla_jar {
        let base_jar = root.join("versions").join(&base_id).join(format!("{base_id}.jar"));
        if base_jar.exists() {
            let s = base_jar.to_string_lossy().into_owned();
            if seen.insert(s.clone()) {
                cp_entries.push(s);
            }
        }
    }

    let classpath = cp_entries.join(cp_sep);
    let libraries_dir = root.join("libraries").to_string_lossy().into_owned();
    let natives_dir = root.join("natives");
    fs::create_dir_all(&natives_dir).map_err(|e| e.to_string())?;

    let mut jvm_args = Vec::new();
    jvm_args.push(format!(
        "-javaagent:{}={}",
        injector_jar.to_string_lossy(),
        manifest.yggdrasil_url
    ));
    jvm_args.push("-Dauthlibinjector.noShowServerName".to_string());
    jvm_args.push(format!("-Xmx{ram_mb}M"));
    jvm_args.push("-Xms1024M".to_string());

    for profile in [&base_profile, &nf_profile] {
        if let Some(args) = profile.arguments.as_ref().and_then(|a| a.jvm.as_ref()) {
            for val in args {
                append_jvm_arg_value(
                    val,
                    &mut jvm_args,
                    root,
                    &libraries_dir,
                    &natives_dir,
                    &classpath,
                    &loader_id,
                    cp_sep,
                );
            }
        }
    }

    if !jvm_args.iter().any(|a| a.starts_with("-Djava.library.path=")) {
        jvm_args.push(format!("-Djava.library.path={}", natives_dir.to_string_lossy()));
    }
    if !jvm_args.iter().any(|a| a == "-cp" || a == "-classpath") {
        jvm_args.push("-cp".to_string());
        jvm_args.push(classpath.clone());
    }

    let mut game_args = Vec::new();
    if let Some(legacy_args) = nf_profile
        .minecraft_arguments
        .as_deref()
        .or(base_profile.minecraft_arguments.as_deref())
    {
        let assets_dir = root.join("assets").to_string_lossy().into_owned();
        let game_dir_str = root.to_string_lossy().into_owned();
        for token in legacy_args.split_whitespace() {
            let resolved = token
                .replace("${auth_player_name}", &session.username)
                .replace("${version_name}", &loader_id)
                .replace("${game_directory}", &game_dir_str)
                .replace("${assets_root}", &assets_dir)
                .replace("${assets_index_name}", &asset_index)
                .replace("${auth_uuid}", &session.uuid)
                .replace("${auth_access_token}", &session.access_token)
                .replace("${user_type}", "mojang")
                .replace("${version_type}", "release")
                .replace("${user_properties}", "{}");
            game_args.push(resolved);
        }
    } else {
        if let Some(args) = nf_profile.arguments.as_ref().and_then(|a| a.game.as_ref()) {
            for val in args {
                if let Some(s) = val.as_str() {
                    game_args.push(s.to_string());
                }
            }
        }

        game_args.extend([
            "--username".to_string(),
            session.username.clone(),
            "--version".to_string(),
            loader_id.clone(),
            "--gameDir".to_string(),
            root.to_string_lossy().into_owned(),
            "--assetsDir".to_string(),
            root.join("assets").to_string_lossy().into_owned(),
            "--assetIndex".to_string(),
            asset_index,
            "--uuid".to_string(),
            session.uuid.clone(),
            "--accessToken".to_string(),
            session.access_token.clone(),
            "--userType".to_string(),
            "mojang".to_string(),
            "--versionType".to_string(),
            "release".to_string(),
        ]);
    }

    if connect_to_server {
        let is_legacy_connect = manifest
            .minecraft_version
            .split('.')
            .nth(1)
            .and_then(|m| m.parse::<u32>().ok())
            .map(|minor| minor < 20)
            .unwrap_or(false);
        if is_legacy_connect {
            game_args.push("--server".to_string());
            game_args.push(manifest.server_host.clone());
            game_args.push("--port".to_string());
            game_args.push(manifest.server_port.to_string());
        } else {
            game_args.push("--quickPlayMultiplayer".to_string());
            game_args.push(format!("{}:{}", manifest.server_host, manifest.server_port));
        }
    }

    emit_progress(
        app,
        ProgressEvent {
            stage: "launch".to_string(),
            message: "Запуск Minecraft…".to_string(),
            percent: 98,
            bytes_done: None,
            bytes_total: None,
            speed_bps: None,
            tasks: Some(make_tasks(
                ("done", "Готово"),
                ("done", "Готово"),
                ("done", "Готово"),
                ("active", "Старт"),
            )),
            ..Default::default()
        },
    );

    let gui_java = resolve_gui_java(java_bin);
    let mut cmd = Command::new(&gui_java);
    cmd.current_dir(&root)
        .args(&jvm_args)
        .arg(&main_class)
        .args(&game_args);

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }

    if let Ok(base_data) = data_dir() {
        let logs_dir = base_data.join("logs");
        let _ = fs::create_dir_all(&logs_dir);
        let log_path = logs_dir.join("latest-game.log");
        if let Ok(out_file) = File::create(&log_path) {
            if let Ok(err_file) = out_file.try_clone() {
                cmd.stdout(Stdio::from(out_file));
                cmd.stderr(Stdio::from(err_file));
            }
        }
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to spawn Minecraft process: {e}"))?;

    let child_pid = child.id();
    if let Some(state) = app.try_state::<crate::GameProcessState>() {
        if let Ok(mut guard) = state.inner.lock() {
            *guard = Some(crate::ActiveGameProcess {
                pid: child_pid,
                stop_requested: false,
            });
        }
    }

    clear_taskbar_progress(app);

    let app_handle = app.clone();
    std::thread::spawn(move || {
        let raw_exit_code = child.wait().ok().and_then(|s| s.code()).unwrap_or(0);
        let was_stopped = app_handle
            .try_state::<crate::GameProcessState>()
            .and_then(|state| {
                state.inner.lock().ok().and_then(|mut guard| {
                    let stopped = guard
                        .as_ref()
                        .map(|p| p.pid == child_pid && p.stop_requested)
                        .unwrap_or(false);
                    if guard.as_ref().map(|p| p.pid == child_pid).unwrap_or(false) {
                        *guard = None;
                    }
                    Some(stopped)
                })
            })
            .unwrap_or(false);

        let exit_code = if was_stopped { 0 } else { raw_exit_code };
        if let Some(window) = app_handle.get_webview_window("main") {
            let _ = window.show();
            let _ = window.set_focus();
            if exit_code != 0 && !window.is_focused().unwrap_or(false) {
                let _ = window.request_user_attention(Some(tauri::UserAttentionType::Informational));
            }
        }
        let _ = app_handle.emit("launcher-game-exited", exit_code);
    });

    Ok(())
}

pub fn terminate_game_process(pid: u32) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let status = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .creation_flags(0x08000000)
            .status()
            .map_err(|e| format!("Failed to run taskkill: {e}"))?;
        if !status.success() {
            return Err("Failed to stop game process".to_string());
        }
    }
    #[cfg(not(windows))]
    {
        let status = Command::new("kill")
            .args(["-TERM", &pid.to_string()])
            .status()
            .map_err(|e| format!("Failed to send TERM signal: {e}"))?;
        if !status.success() {
            return Err("Failed to stop game process".to_string());
        }
    }
    Ok(())
}

fn read_profile(root: &Path, id: &str) -> Result<VersionProfile, String> {
    let path = root.join("versions").join(id).join(format!("{id}.json"));
    let raw = fs::read_to_string(&path)
        .map_err(|e| format!("Missing version JSON {}: {e}", path.display()))?;
    serde_json::from_str(&raw).map_err(|e| e.to_string())
}

fn collect_libraries(
    root: &Path,
    profile: &VersionProfile,
    out: &mut Vec<String>,
    seen: &mut HashSet<String>,
) {
    let Some(libs) = profile.libraries.as_ref() else {
        return;
    };
    for lib in libs {
        if !rules_allow(lib.rules.as_deref()) {
            continue;
        }
        let rel = lib
            .downloads
            .as_ref()
            .and_then(|d| d.artifact.as_ref())
            .map(|a| a.path.clone())
            .or_else(|| lib.name.as_deref().and_then(maven_coords_to_path));

        if let Some(rel_path) = rel {
            let full: PathBuf = root.join("libraries").join(&rel_path);
            if full.exists() {
                let s = full.to_string_lossy().into_owned();
                if seen.insert(s.clone()) {
                    out.push(s);
                }
            }
        }
    }
}

fn maven_coords_to_path(coords: &str) -> Option<String> {
    let parts: Vec<&str> = coords.split(':').collect();
    if parts.len() < 3 {
        return None;
    }
    let group = parts[0].replace('.', "/");
    let artifact = parts[1];
    let version = parts[2].split('@').next().unwrap_or(parts[2]);
    let ext = coords.split('@').nth(1).unwrap_or("jar");
    if parts.len() >= 4 {
        let classifier = parts[3].split('@').next().unwrap_or(parts[3]);
        Some(format!("{group}/{artifact}/{version}/{artifact}-{version}-{classifier}.{ext}"))
    } else {
        Some(format!("{group}/{artifact}/{version}/{artifact}-{version}.{ext}"))
    }
}

fn current_mojang_os() -> &'static str {
    if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "osx"
    } else {
        "linux"
    }
}

fn rules_allow(rules: Option<&[VersionRule]>) -> bool {
    let Some(rules) = rules else {
        return true;
    };
    if rules.is_empty() {
        return true;
    }
    let current_os = current_mojang_os();
    let mut allowed = false;
    for rule in rules {
        let os_matches = rule
            .os
            .as_ref()
            .and_then(|o| o.name.as_deref())
            .map(|name| name == current_os)
            .unwrap_or(true);
        if os_matches {
            allowed = rule.action == "allow";
        }
    }
    allowed
}

#[allow(clippy::too_many_arguments)]
fn append_jvm_arg_value(
    val: &serde_json::Value,
    jvm_args: &mut Vec<String>,
    root: &Path,
    libraries_dir: &str,
    natives_dir: &Path,
    classpath: &str,
    version_name: &str,
    cp_sep: &str,
) {
    if let Some(s) = val.as_str() {
        jvm_args.push(substitute_vars(
            s,
            root,
            libraries_dir,
            natives_dir,
            classpath,
            version_name,
            cp_sep,
        ));
        return;
    }

    let Some(obj) = val.as_object() else {
        return;
    };

    if let Some(rules_val) = obj.get("rules") {
        if let Ok(rules) = serde_json::from_value::<Vec<VersionRule>>(rules_val.clone()) {
            if !rules_allow(Some(&rules)) {
                return;
            }
        }
    }

    match obj.get("value") {
        Some(serde_json::Value::String(s)) => {
            jvm_args.push(substitute_vars(
                s,
                root,
                libraries_dir,
                natives_dir,
                classpath,
                version_name,
                cp_sep,
            ));
        }
        Some(serde_json::Value::Array(arr)) => {
            for item in arr {
                if let Some(s) = item.as_str() {
                    jvm_args.push(substitute_vars(
                        s,
                        root,
                        libraries_dir,
                        natives_dir,
                        classpath,
                        version_name,
                        cp_sep,
                    ));
                }
            }
        }
        _ => {}
    }
}

fn substitute_vars(
    raw: &str,
    root: &Path,
    libraries_dir: &str,
    natives_dir: &Path,
    classpath: &str,
    version_name: &str,
    cp_sep: &str,
) -> String {
    raw.replace("${library_directory}", libraries_dir)
        .replace("${natives_directory}", &natives_dir.to_string_lossy())
        .replace("${classpath}", classpath)
        .replace("${classpath_separator}", cp_sep)
        .replace("${version_name}", version_name)
        .replace("${launcher_name}", "KenukiMC")
        .replace("${launcher_version}", "0.1.0")
        .replace("${game_directory}", &root.to_string_lossy())
}
