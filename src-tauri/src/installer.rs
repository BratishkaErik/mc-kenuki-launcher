use crate::models::{emit_progress, loader_version_id, make_tasks, ProgressEvent};
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::AppHandle;
use tokio::sync::Semaphore;
use tokio::task::JoinSet;

fn emit_game_progress(
    app: &AppHandle,
    stage: &str,
    message: impl Into<String>,
    percent: u8,
    game_status: &str,
    game_detail: impl Into<String>,
) {
    emit_progress(
        app,
        ProgressEvent {
            stage: stage.to_string(),
            message: message.into(),
            percent,
            bytes_done: None,
            bytes_total: None,
            speed_bps: None,
            tasks: Some(make_tasks(
                ("done", "Готово"),
                (game_status, game_detail),
                ("pending", "Ожидание"),
                ("pending", "Ожидание"),
            )),
            ..Default::default()
        },
    );
}

#[derive(Deserialize)]
struct VersionManifestV2 {
    versions: Vec<VersionEntry>,
}

#[derive(Deserialize)]
struct VersionEntry {
    id: String,
    url: String,
}

#[derive(Deserialize)]
struct VanillaVersionJson {
    downloads: VanillaDownloads,
    #[serde(rename = "assetIndex")]
    asset_index: AssetIndexInfo,
    libraries: Vec<VanillaLibrary>,
}

#[derive(Deserialize)]
struct VanillaDownloads {
    client: DownloadArtifact,
}

#[derive(Deserialize)]
struct DownloadArtifact {
    url: String,
}

#[derive(Deserialize)]
struct AssetIndexInfo {
    id: String,
    url: String,
}

#[derive(Deserialize)]
struct VanillaLibrary {
    downloads: Option<LibraryDownloads>,
    natives: Option<HashMap<String, String>>,
    rules: Option<Vec<LibraryRule>>,
}

#[derive(Deserialize)]
struct LibraryRule {
    action: String,
    os: Option<LibraryRuleOs>,
}

#[derive(Deserialize)]
struct LibraryRuleOs {
    name: Option<String>,
}

#[derive(Deserialize)]
struct AssetIndexFile {
    objects: HashMap<String, AssetObjectEntry>,
}

#[derive(Deserialize)]
struct AssetObjectEntry {
    hash: String,
    #[serde(default)]
    size: u64,
}

#[derive(Deserialize)]
struct LibraryDownloads {
    artifact: Option<LibraryArtifact>,
    classifiers: Option<HashMap<String, LibraryArtifact>>,
}

#[derive(Deserialize)]
struct LibraryArtifact {
    path: String,
    url: String,
    #[serde(default)]
    size: u64,
}

fn build_download_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .read_timeout(Duration::from_secs(30))
        .tcp_keepalive(Duration::from_secs(30))
        .http1_only()
        .build()
        .map_err(|e| e.to_string())
}

async fn download_bytes_with_retry(
    client: &reqwest::Client,
    url: &str,
    label: &str,
) -> Result<Vec<u8>, String> {
    const MAX_ATTEMPTS: usize = 4;
    let mut last_err = String::new();
    for attempt in 1..=MAX_ATTEMPTS {
        let attempt_res: Result<Vec<u8>, String> = async {
            let resp = client
                .get(url)
                .send()
                .await
                .map_err(|e| format!("Failed to download {label} ({url}): {e}"))?
                .error_for_status()
                .map_err(|e| format!("HTTP error for {label} ({url}): {e}"))?;
            let data = resp
                .bytes()
                .await
                .map_err(|e| format!("Failed to read {label} ({url}): {e}"))?;
            Ok(data.to_vec())
        }
        .await;

        match attempt_res {
            Ok(bytes) => return Ok(bytes),
            Err(e) => {
                last_err = e;
                if attempt < MAX_ATTEMPTS {
                    let backoff_ms = 400u64 * (1u64 << (attempt - 1));
                    tokio::time::sleep(Duration::from_millis(backoff_ms)).await;
                }
            }
        }
    }
    Err(format!("{last_err} (after {MAX_ATTEMPTS} attempts)"))
}

pub async fn ensure_loader_installed(
    app: &AppHandle,
    root: &Path,
    java_bin: &Path,
    mc_version: &str,
    loader_type: &str,
    loader_version: &str,
) -> Result<(), String> {
    match loader_type.trim().to_ascii_uppercase().as_str() {
        "FORGE" => ensure_forge_installed(app, root, java_bin, mc_version, loader_version).await,
        "NEOFORGE" => ensure_neoforge_installed_in(app, root, java_bin, mc_version, loader_version).await,
        "VANILLA" => {
            let asset_index_id = ensure_vanilla_base(app, root, mc_version).await?;
            ensure_assets(app, root, &asset_index_id).await?;
            extract_legacy_natives(root, mc_version)?;
            emit_game_progress(
                app,
                "vanilla",
                format!("Minecraft {mc_version} готов"),
                48,
                "done",
                "Готово",
            );
            Ok(())
        }
        other => Err(format!("Неподдерживаемый загрузчик: {other}")),
    }
}

async fn ensure_neoforge_installed_in(
    app: &AppHandle,
    root: &Path,
    java_bin: &Path,
    mc_version: &str,
    neoforge_version: &str,
) -> Result<(), String> {
    let neoforge_id = loader_version_id("NEOFORGE", mc_version, neoforge_version);
    let neoforge_json = root
        .join("versions")
        .join(&neoforge_id)
        .join(format!("{neoforge_id}.json"));

    let asset_index_id = ensure_vanilla_base(app, root, mc_version).await?;
    ensure_assets(app, root, &asset_index_id).await?;

    if neoforge_json.exists() {
        emit_game_progress(
            app,
            "neoforge",
            format!("NeoForge {neoforge_version} готов"),
            48,
            "done",
            "Готово",
        );
        return Ok(());
    }

    emit_game_progress(
        app,
        "neoforge",
        format!("Загрузка установщика NeoForge {neoforge_version}…"),
        41,
        "active",
        "NeoForge",
    );

    let profiles_file = root.join("launcher_profiles.json");
    if !profiles_file.exists() {
        fs::write(&profiles_file, r#"{"profiles":{}}"#).map_err(|e| e.to_string())?;
    }

    let installer_url = format!(
        "https://maven.neoforged.net/releases/net/neoforged/neoforge/{neoforge_version}/neoforge-{neoforge_version}-installer.jar"
    );
    let installer_jar = root.join(format!("neoforge-{neoforge_version}-installer.jar"));

    let client = build_download_client()?;
    let bytes = download_bytes_with_retry(&client, &installer_url, "NeoForge installer").await?;

    fs::write(&installer_jar, &bytes).map_err(|e| e.to_string())?;

    let java_owned = java_bin.to_path_buf();
    let installer_owned = installer_jar.clone();
    let root_owned = root.to_path_buf();

    emit_game_progress(
        app,
        "neoforge",
        format!("Установка NeoForge {neoforge_version}…"),
        45,
        "active",
        "Установка",
    );

    let status = tokio::task::spawn_blocking(move || {
        let mut cmd = Command::new(&java_owned);
        cmd.arg("-jar")
            .arg(&installer_owned)
            .arg("--installClient")
            .arg(&root_owned);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000);
        }
        cmd.status()
            .map_err(|e| format!("Failed to run NeoForge installer: {e}"))
    })
    .await
    .map_err(|e| e.to_string())??;

    let _ = fs::remove_file(&installer_jar);

    if !status.success() {
        return Err(format!("NeoForge installer exited with code {status}"));
    }

    emit_game_progress(
        app,
        "neoforge",
        format!("NeoForge {neoforge_version} установлен"),
        49,
        "done",
        "Готово",
    );

    Ok(())
}

async fn ensure_forge_installed(
    app: &AppHandle,
    root: &Path,
    java_bin: &Path,
    mc_version: &str,
    forge_version: &str,
) -> Result<(), String> {
    let forge_id = loader_version_id("FORGE", mc_version, forge_version);
    let forge_json = root
        .join("versions")
        .join(&forge_id)
        .join(format!("{forge_id}.json"));

    let asset_index_id = ensure_vanilla_base(app, root, mc_version).await?;
    ensure_assets(app, root, &asset_index_id).await?;
    extract_legacy_natives(root, mc_version)?;

    if forge_json.exists() {
        emit_game_progress(
            app,
            "neoforge",
            format!("Forge {forge_version} готов"),
            48,
            "done",
            "Готово",
        );
        return Ok(());
    }

    emit_game_progress(
        app,
        "neoforge",
        format!("Загрузка установщика Forge {forge_version}…"),
        41,
        "active",
        "Forge",
    );

    let profiles_file = root.join("launcher_profiles.json");
    if !profiles_file.exists() {
        fs::write(&profiles_file, r#"{"profiles":{}}"#).map_err(|e| e.to_string())?;
    }

    let installer_url = format!(
        "https://maven.minecraftforge.net/net/minecraftforge/forge/{mc_version}-{forge_version}/forge-{mc_version}-{forge_version}-installer.jar"
    );
    let installer_jar = root.join(format!("forge-{mc_version}-{forge_version}-installer.jar"));

    let client = build_download_client()?;
    let bytes = download_bytes_with_retry(&client, &installer_url, "Forge installer").await?;
    fs::write(&installer_jar, &bytes).map_err(|e| e.to_string())?;

    let java_owned = java_bin.to_path_buf();
    let installer_owned = installer_jar.clone();
    let root_owned = root.to_path_buf();

    emit_game_progress(
        app,
        "neoforge",
        format!("Установка Forge {forge_version}…"),
        45,
        "active",
        "Установка",
    );

    let status = tokio::task::spawn_blocking(move || {
        let mut cmd = Command::new(&java_owned);
        cmd.arg("-jar")
            .arg(&installer_owned)
            .arg("--installClient")
            .arg(&root_owned);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000);
        }
        cmd.status()
            .map_err(|e| format!("Failed to run Forge installer: {e}"))
    })
    .await
    .map_err(|e| e.to_string())??;

    let _ = fs::remove_file(&installer_jar);

    if !status.success() {
        return Err(format!("Forge installer exited with code {status}"));
    }

    emit_game_progress(
        app,
        "neoforge",
        format!("Forge {forge_version} установлен"),
        49,
        "done",
        "Готово",
    );

    Ok(())
}

fn current_os_key() -> &'static str {
    if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "osx"
    } else {
        "linux"
    }
}

fn lib_rules_allow(rules: Option<&[LibraryRule]>) -> bool {
    let Some(rules) = rules else {
        return true;
    };
    if rules.is_empty() {
        return true;
    }
    let os_key = current_os_key();
    let mut allowed = false;
    for rule in rules {
        let os_matches = rule
            .os
            .as_ref()
            .and_then(|o| o.name.as_deref())
            .map(|name| name == os_key)
            .unwrap_or(true);
        if os_matches {
            allowed = rule.action == "allow";
        }
    }
    allowed
}

fn file_matches_size(path: &Path, expected_size: u64) -> bool {
    let Ok(meta) = fs::metadata(path) else {
        return false;
    };
    if meta.len() == 0 {
        return false;
    }
    expected_size == 0 || meta.len() == expected_size
}

fn extract_legacy_natives(root: &Path, mc_version: &str) -> Result<(), String> {
    let version_json = root
        .join("versions")
        .join(mc_version)
        .join(format!("{mc_version}.json"));
    let Ok(raw) = fs::read_to_string(&version_json) else {
        return Ok(());
    };
    let Ok(parsed) = serde_json::from_str::<VanillaVersionJson>(&raw) else {
        return Ok(());
    };
    let os_key = current_os_key();
    let libraries_dir = root.join("libraries");
    let natives_dir = root.join("natives");
    fs::create_dir_all(&natives_dir).map_err(|e| e.to_string())?;

    for lib in parsed.libraries {
        if !lib_rules_allow(lib.rules.as_deref()) {
            continue;
        }
        let Some(classifier) = lib.natives.as_ref().and_then(|m| m.get(os_key)) else {
            continue;
        };
        let resolved_classifier = classifier.replace("${arch}", if cfg!(target_pointer_width = "64") { "64" } else { "32" });
        let Some(artifact) = lib
            .downloads
            .as_ref()
            .and_then(|d| d.classifiers.as_ref())
            .and_then(|c| c.get(&resolved_classifier))
        else {
            continue;
        };
        let jar_path = libraries_dir.join(&artifact.path);
        if !jar_path.exists() {
            continue;
        }
        let Ok(file) = fs::File::open(&jar_path) else {
            continue;
        };
        let Ok(mut archive) = zip::ZipArchive::new(file) else {
            continue;
        };
        for i in 0..archive.len() {
            let Ok(mut entry) = archive.by_index(i) else {
                continue;
            };
            let Ok(raw_name) = entry.name() else {
                continue;
            };
            let name = raw_name.to_string();
            if entry.is_dir() || name.starts_with("META-INF/") || name.contains("..") {
                continue;
            }
            let out_path = natives_dir.join(&name);
            if out_path.exists() {
                continue;
            }
            if let Some(parent) = out_path.parent() {
                let _ = fs::create_dir_all(parent);
            }
            if let Ok(mut out) = fs::File::create(&out_path) {
                let _ = std::io::copy(&mut entry, &mut out);
            }
        }
    }
    Ok(())
}

async fn ensure_vanilla_base(app: &AppHandle, root: &Path, mc_version: &str) -> Result<String, String> {
    let version_dir = root.join("versions").join(mc_version);
    let version_json_path = version_dir.join(format!("{mc_version}.json"));
    let client_jar_path = version_dir.join(format!("{mc_version}.jar"));

    let client = build_download_client()?;

    // Read existing version JSON if present and valid; otherwise fetch from Mojang manifest.
    let raw_json = match fs::read_to_string(&version_json_path) {
        Ok(existing) if serde_json::from_str::<VanillaVersionJson>(&existing).is_ok() => existing,
        _ => {
            emit_game_progress(
                app,
                "vanilla",
                format!("Запрос манифеста Minecraft {mc_version}…"),
                22,
                "active",
                "Манифест",
            );

            let manifest_bytes = download_bytes_with_retry(
                &client,
                "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json",
                "Mojang manifest",
            )
            .await?;
            let manifest: VersionManifestV2 = serde_json::from_slice(&manifest_bytes)
                .map_err(|e| format!("Invalid Mojang manifest JSON: {e}"))?;

            let entry = manifest
                .versions
                .into_iter()
                .find(|v| v.id == mc_version)
                .ok_or_else(|| format!("Minecraft version {mc_version} not found in Mojang manifest"))?;

            let raw_bytes =
                download_bytes_with_retry(&client, &entry.url, "Minecraft version JSON").await?;
            let text = String::from_utf8(raw_bytes)
                .map_err(|e| format!("Invalid UTF-8 in version JSON: {e}"))?;

            fs::create_dir_all(&version_dir).map_err(|e| e.to_string())?;
            fs::write(&version_json_path, &text).map_err(|e| e.to_string())?;
            text
        }
    };

    let parsed: VanillaVersionJson = serde_json::from_str(&raw_json).map_err(|e| e.to_string())?;

    if !file_matches_size(&client_jar_path, 0) {
        emit_game_progress(
            app,
            "vanilla",
            format!("Загрузка клиента Minecraft {mc_version}…"),
            25,
            "active",
            "Клиент",
        );
        download_to_path(&client, &parsed.downloads.client.url, &client_jar_path).await?;
    }

    let indexes_dir = root.join("assets").join("indexes");
    fs::create_dir_all(&indexes_dir).map_err(|e| e.to_string())?;
    let index_file = indexes_dir.join(format!("{}.json", parsed.asset_index.id));
    if !file_matches_size(&index_file, 0) {
        emit_game_progress(
            app,
            "vanilla",
            "Загрузка индекса ресурсов…",
            27,
            "active",
            "Индекс",
        );
        download_to_path(&client, &parsed.asset_index.url, &index_file).await?;
    }

    // Always verify every required library & native jar exists and matches expected size,
    // even when version JSON, client jar, and asset index were already cached.
    let libraries_dir = root.join("libraries");
    let os_key = current_os_key();
    let mut missing_libs: Vec<(String, PathBuf, u64)> = Vec::new();
    for lib in parsed.libraries {
        if !lib_rules_allow(lib.rules.as_deref()) {
            continue;
        }
        if let Some(downloads) = lib.downloads {
            if let Some(artifact) = downloads.artifact {
                let target = libraries_dir.join(&artifact.path);
                if !file_matches_size(&target, artifact.size) {
                    missing_libs.push((artifact.url, target, artifact.size));
                }
            }
            if let Some(classifier) = lib.natives.as_ref().and_then(|m| m.get(os_key)) {
                let resolved_classifier = classifier
                    .replace("${arch}", if cfg!(target_pointer_width = "64") { "64" } else { "32" });
                if let Some(native_art) = downloads.classifiers.as_ref().and_then(|c| c.get(&resolved_classifier)) {
                    let target = libraries_dir.join(&native_art.path);
                    if !file_matches_size(&target, native_art.size) {
                        missing_libs.push((native_art.url.clone(), target, native_art.size));
                    }
                }
            }
        }
    }

    if !missing_libs.is_empty() {
        // Libraries are small/medium files: download concurrently for speed + live `speed_bps`,
        // without populating `active_workers` (filenames swap too fast for the UI list).
        download_batch_with_progress(
            app,
            missing_libs,
            8,
            "Загрузка библиотек игры",
            28,
            12,
        )
        .await?;
    }

    Ok(parsed.asset_index.id)
}

async fn ensure_assets(app: &AppHandle, root: &Path, asset_index_id: &str) -> Result<(), String> {
    let index_file = root
        .join("assets")
        .join("indexes")
        .join(format!("{asset_index_id}.json"));
    let raw = fs::read_to_string(&index_file)
        .map_err(|e| format!("Missing asset index {}: {e}", index_file.display()))?;
    let parsed: AssetIndexFile =
        serde_json::from_str(&raw).map_err(|e| format!("Invalid asset index JSON: {e}"))?;

    let objects_dir = root.join("assets").join("objects");
    let mut seen_hashes = HashSet::new();
    let mut missing: Vec<(String, PathBuf, u64)> = Vec::new();

    for obj in parsed.objects.into_values() {
        if obj.hash.len() < 2 || !seen_hashes.insert(obj.hash.clone()) {
            continue;
        }
        let prefix = &obj.hash[..2];
        let target = objects_dir.join(prefix).join(&obj.hash);
        if !target.exists() {
            let url = format!("https://resources.download.minecraft.net/{prefix}/{hash}", hash = obj.hash);
            missing.push((url, target, obj.size));
        }
    }

    if !missing.is_empty() {
        // Thousands of tiny asset objects: 12 concurrent fetches with retries & throttled aggregate speed.
        download_batch_with_progress(
            app,
            missing,
            12,
            "Загрузка текстур и звуков",
            28,
            12,
        )
        .await?;
    }

    Ok(())
}

async fn download_batch_with_progress(
    app: &AppHandle,
    items: Vec<(String, PathBuf, u64)>,
    concurrency: usize,
    label_prefix: &str,
    pct_start: u8,
    pct_span: u8,
) -> Result<(), String> {
    let total_count = items.len();
    if total_count == 0 {
        return Ok(());
    }

    let total_bytes: u64 = items.iter().map(|(_, _, sz)| *sz).sum();
    let client = build_download_client()?;
    let sem = Arc::new(Semaphore::new(concurrency));
    let done_count = Arc::new(AtomicUsize::new(0));
    let done_bytes = Arc::new(AtomicU64::new(0));
    let started = Instant::now();
    let last_emit = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(1)));
    let mut join_set = JoinSet::new();

    emit_progress(
        app,
        ProgressEvent {
            stage: "vanilla".to_string(),
            message: format!("{label_prefix} (0/{total_count})…"),
            percent: pct_start,
            bytes_done: Some(0),
            bytes_total: (total_bytes > 0).then_some(total_bytes),
            speed_bps: None,
            tasks: Some(make_tasks(
                ("done", "Готово"),
                ("active", format!("0/{total_count}")),
                ("pending", "Ожидание"),
                ("pending", "Ожидание"),
            )),
            ..Default::default()
        },
    );

    for (url, target, size_hint) in items {
        let sem_cl = sem.clone();
        let client_cl = client.clone();
        let done_count_cl = done_count.clone();
        let done_bytes_cl = done_bytes.clone();
        let last_emit_cl = last_emit.clone();
        let app_cl = app.clone();
        let label = label_prefix.to_string();

        join_set.spawn(async move {
            let _permit = sem_cl.acquire().await.map_err(|e| e.to_string())?;
            download_to_path(&client_cl, &url, &target).await?;

            let actual_size = if size_hint > 0 {
                size_hint
            } else {
                fs::metadata(&target).map(|m| m.len()).unwrap_or(0)
            };

            let dc = done_count_cl.fetch_add(1, Ordering::Relaxed) + 1;
            let db = done_bytes_cl.fetch_add(actual_size, Ordering::Relaxed) + actual_size;

            let should_emit = if dc == total_count {
                true
            } else if let Ok(mut guard) = last_emit_cl.lock() {
                if guard.elapsed().as_millis() >= 150 {
                    *guard = Instant::now();
                    true
                } else {
                    false
                }
            } else {
                false
            };

            if should_emit {
                let elapsed = started.elapsed().as_secs_f64().max(0.15);
                let speed = (db as f64 / elapsed) as u64;
                let pct = pct_start + (((dc * pct_span as usize) / total_count.max(1)) as u8);
                emit_progress(
                    &app_cl,
                    ProgressEvent {
                        stage: "vanilla".to_string(),
                        message: format!("{label} ({dc}/{total_count})…"),
                        percent: pct.min(pct_start + pct_span),
                        bytes_done: Some(db),
                        bytes_total: (total_bytes > 0).then(|| total_bytes.max(db)),
                        speed_bps: Some(speed),
                        tasks: Some(make_tasks(
                            ("done", "Готово"),
                            ("active", format!("{dc}/{total_count}")),
                            ("pending", "Ожидание"),
                            ("pending", "Ожидание"),
                        )),
                        ..Default::default()
                    },
                );
            }
            Ok::<(), String>(())
        });
    }

    while let Some(res) = join_set.join_next().await {
        match res {
            Ok(inner) => inner?,
            Err(e) => return Err(format!("Batch download task failed: {e}")),
        }
    }

    Ok(())
}

async fn download_to_path(
    client: &reqwest::Client,
    url: &str,
    target: &PathBuf,
) -> Result<(), String> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let label = target
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file");
    let bytes = download_bytes_with_retry(client, url, label).await?;
    let mut tmp_os = target.as_os_str().to_os_string();
    tmp_os.push(".part");
    let tmp_path = PathBuf::from(tmp_os);
    fs::write(&tmp_path, &bytes).map_err(|e| e.to_string())?;
    fs::rename(&tmp_path, target).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        e.to_string()
    })
}
