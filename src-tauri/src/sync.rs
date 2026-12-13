use crate::models::{
    emit_progress, game_dir, load_cached_manifest, save_cached_manifest, LauncherManifest,
    ProgressEvent, SubTaskProgress, API_BASE_URL,
};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::AppHandle;
use tokio::sync::Semaphore;
use tokio::task::JoinSet;

pub async fn fetch_manifest_with_fallback() -> Result<(LauncherManifest, bool), String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    match client
        .get(format!("{API_BASE_URL}/launcher/manifest"))
        .send()
        .await
    {
        Ok(resp) => match resp.error_for_status() {
            Ok(ok_resp) => {
                let manifest: LauncherManifest = ok_resp
                    .json()
                    .await
                    .map_err(|e| format!("Invalid manifest JSON: {e}"))?;
                let _ = save_cached_manifest(&manifest);
                Ok((manifest, true))
            }
            Err(e) => fallback_manifest(format!("Manifest endpoint error: {e}")),
        },
        Err(e) => fallback_manifest(format!("Failed to fetch manifest: {e}")),
    }
}

fn fallback_manifest(err: String) -> Result<(LauncherManifest, bool), String> {
    if let Some(cached) = load_cached_manifest() {
        Ok((cached, false))
    } else {
        Err(err)
    }
}

pub fn has_offline_client() -> bool {
    let Some(manifest) = load_cached_manifest() else {
        return false;
    };
    let Ok(root) = game_dir() else {
        return false;
    };
    let injector_ok = root.join("authlib-injector.jar").exists();
    let neoforge_id = format!("neoforge-{}", manifest.neoforge_version);
    let nf_json = root
        .join("versions")
        .join(&neoforge_id)
        .join(format!("{neoforge_id}.json"));
    injector_ok && nf_json.exists()
}

pub async fn sync_files(
    app: &AppHandle,
    manifest: &LauncherManifest,
    online: bool,
) -> Result<PathBuf, String> {
    let root = game_dir()?;
    let injector_path = root.join("authlib-injector.jar");

    if !online {
        if !injector_path.exists() {
            return Err("Нет связи с сервером и отсутствует локальный клиент".to_string());
        }
        emit_progress(
            app,
            ProgressEvent {
                stage: "verify".to_string(),
                message: "Проверка локальных файлов…".to_string(),
                percent: 90,
                bytes_done: None,
                bytes_total: None,
                speed_bps: None,
                tasks: Some(build_tasks("Готово", "Готово", "Локально", "Ожидание", "done")),
            },
        );
        return Ok(injector_path);
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;

    let total_bytes: u64 = manifest.files.iter().map(|f| f.size).sum();
    let total_files = manifest.files.len();

    emit_progress(
        app,
        ProgressEvent {
            stage: "sync".to_string(),
            message: "Проверка файлов игры и модов…".to_string(),
            percent: 50,
            bytes_done: Some(0),
            bytes_total: Some(total_bytes),
            speed_bps: None,
            tasks: Some(build_tasks(
                "Готово",
                "Готово",
                &format!("0 из {total_files}"),
                "Ожидание",
                "active",
            )),
        },
    );

    ensure_file_sha256(
        &client,
        &injector_path,
        &manifest.authlib_injector_url,
        &manifest.authlib_injector_sha256,
    )
    .await?;

    let expected_paths: HashSet<String> = manifest
        .files
        .iter()
        .map(|f| f.path.replace('\\', "/"))
        .collect();
    let preserved: HashSet<String> = manifest
        .preserved_paths
        .iter()
        .map(|p| p.replace('\\', "/"))
        .collect();

    for dir_name in &manifest.cleanup_dirs {
        let dir_path = root.join(dir_name);
        if dir_path.exists() {
            cleanup_stale_files(&root, &dir_path, &expected_paths, &preserved)?;
        }
    }

    let bytes_done = Arc::new(AtomicU64::new(0));
    let files_done = Arc::new(AtomicUsize::new(0));
    let sem = Arc::new(Semaphore::new(4));
    let started = Instant::now();
    let mut join_set = JoinSet::new();

    for entry in &manifest.files {
        let rel = entry.path.replace('\\', "/");
        if rel.contains("..") || rel.starts_with('/') {
            return Err(format!("Unsafe manifest path: {rel}"));
        }
        let target = root.join(&rel);
        let url = entry.url.clone();
        let sha256 = entry.sha256.clone();
        let size = entry.size;
        let client_cl = client.clone();
        let sem_cl = sem.clone();
        let bytes_cl = bytes_done.clone();
        let files_cl = files_done.clone();
        let app_cl = app.clone();

        join_set.spawn(async move {
            let _permit = sem_cl.acquire().await.map_err(|e| e.to_string())?;
            ensure_file_sha256(&client_cl, &target, &url, &sha256).await?;
            let done_b = bytes_cl.fetch_add(size, Ordering::Relaxed) + size;
            let done_f = files_cl.fetch_add(1, Ordering::Relaxed) + 1;

            let elapsed = started.elapsed().as_secs_f64().max(0.15);
            let speed = (done_b as f64 / elapsed) as u64;
            let pct = if total_bytes > 0 {
                50 + ((done_b * 42) / total_bytes) as u8
            } else {
                50 + (((done_f * 42) / total_files.max(1)) as u8)
            };

            emit_progress(
                &app_cl,
                ProgressEvent {
                    stage: "sync".to_string(),
                    message: "Загрузка игры и модов".to_string(),
                    percent: pct.min(92),
                    bytes_done: Some(done_b),
                    bytes_total: Some(total_bytes),
                    speed_bps: Some(speed),
                    tasks: Some(build_tasks(
                        "Готово",
                        "Готово",
                        &format!("{done_f} из {total_files}"),
                        "Ожидание",
                        "active",
                    )),
                },
            );
            Ok::<(), String>(())
        });
    }

    while let Some(res) = join_set.join_next().await {
        match res {
            Ok(inner) => inner?,
            Err(e) => return Err(format!("Sync task failed: {e}")),
        }
    }

    emit_progress(
        app,
        ProgressEvent {
            stage: "verify".to_string(),
            message: "Проверка и распаковка файлов…".to_string(),
            percent: 94,
            bytes_done: Some(total_bytes),
            bytes_total: Some(total_bytes),
            speed_bps: None,
            tasks: Some(build_tasks("Готово", "Готово", "Готово", "Подготовка", "done")),
        },
    );

    Ok(injector_path)
}

fn build_tasks(
    java_detail: &str,
    game_detail: &str,
    mods_detail: &str,
    launch_detail: &str,
    mods_status: &str,
) -> Vec<SubTaskProgress> {
    vec![
        SubTaskProgress {
            id: "java".to_string(),
            status: "done".to_string(),
            detail: java_detail.to_string(),
        },
        SubTaskProgress {
            id: "game".to_string(),
            status: "done".to_string(),
            detail: game_detail.to_string(),
        },
        SubTaskProgress {
            id: "mods".to_string(),
            status: mods_status.to_string(),
            detail: mods_detail.to_string(),
        },
        SubTaskProgress {
            id: "launch".to_string(),
            status: "pending".to_string(),
            detail: launch_detail.to_string(),
        },
    ]
}

async fn ensure_file_sha256(
    client: &reqwest::Client,
    target: &Path,
    url: &str,
    expected_sha256: &str,
) -> Result<(), String> {
    if target.exists() {
        if let Ok(bytes) = fs::read(target) {
            let actual = hex::encode(Sha256::digest(&bytes));
            if actual.eq_ignore_ascii_case(expected_sha256) {
                return Ok(());
            }
        }
        // Remove corrupted or outdated file before downloading fresh copy
        let _ = fs::remove_file(target);
    }

    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    let bytes = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Download failed ({url}): {e}"))?
        .error_for_status()
        .map_err(|e| format!("HTTP error ({url}): {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Read failed ({url}): {e}"))?;

    let actual = hex::encode(Sha256::digest(&bytes));
    if !expected_sha256.is_empty() && !actual.eq_ignore_ascii_case(expected_sha256) {
        return Err(format!(
            "SHA-256 mismatch for {}: expected {expected_sha256}, got {actual}",
            target.display()
        ));
    }

    fs::write(target, &bytes).map_err(|e| e.to_string())
}

fn cleanup_stale_files(
    root: &Path,
    dir: &Path,
    expected_paths: &HashSet<String>,
    preserved: &HashSet<String>,
) -> Result<(), String> {
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())?.flatten() {
        let path = entry.path();
        let rel = path
            .strip_prefix(root)
            .map_err(|e| e.to_string())?
            .to_string_lossy()
            .replace('\\', "/");

        if preserved.iter().any(|p| rel == *p || rel.starts_with(&format!("{p}/"))) {
            continue;
        }
        if path.is_dir() {
            cleanup_stale_files(root, &path, expected_paths, preserved)?;
        } else if !expected_paths.contains(&rel) {
            fs::remove_file(&path).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}
