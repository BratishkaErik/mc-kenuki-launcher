use crate::models::{
    emit_progress, instance_dir, loader_version_id, load_cached_manifest_for, load_config,
    make_tasks, save_cached_manifest_for, ActiveWorkerProgress, LauncherManifest, ProgressEvent,
    SubTaskProgress, API_BASE_URL,
};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::AppHandle;
use tokio::sync::Semaphore;
use tokio::task::JoinSet;

struct SyncProgressCtx {
    app: AppHandle,
    bytes_done: AtomicU64,
    files_done: AtomicUsize,
    total_bytes: u64,
    total_files: usize,
    started: Instant,
    last_emit: Mutex<Instant>,
    workers: Mutex<HashMap<String, ActiveWorkerProgress>>,
}

impl SyncProgressCtx {
    fn update_worker(&self, key: &str, bytes_done: u64, bytes_total: u64) {
        if let Ok(mut guard) = self.workers.lock() {
            guard.insert(
                key.to_string(),
                ActiveWorkerProgress {
                    name: key.to_string(),
                    bytes_done,
                    bytes_total,
                },
            );
        }
    }

    fn finish_worker(&self, key: &str) {
        if let Ok(mut guard) = self.workers.lock() {
            guard.remove(key);
        }
    }

    fn emit(&self, force: bool) {
        if !force {
            if let Ok(mut guard) = self.last_emit.lock() {
                if guard.elapsed().as_millis() < 150 {
                    return;
                }
                *guard = Instant::now();
            }
        }
        let done_b = self.bytes_done.load(Ordering::Relaxed);
        let done_f = self.files_done.load(Ordering::Relaxed);
        let elapsed = self.started.elapsed().as_secs_f64().max(0.15);
        let speed = (done_b as f64 / elapsed) as u64;
        let pct = if self.total_bytes > 0 {
            50 + ((done_b.min(self.total_bytes) * 42) / self.total_bytes) as u8
        } else {
            50 + (((done_f.min(self.total_files) * 42) / self.total_files.max(1)) as u8)
        };
        let active_workers: Vec<ActiveWorkerProgress> = self
            .workers
            .lock()
            .map(|guard| {
                let mut list: Vec<_> = guard.values().cloned().collect();
                list.sort_by(|a, b| b.bytes_total.cmp(&a.bytes_total).then_with(|| a.name.cmp(&b.name)));
                list.truncate(4);
                list
            })
            .unwrap_or_default();

        let msg = if active_workers.is_empty() {
            format!("Проверка файлов ({done_f} из {})", self.total_files)
        } else {
            format!("Загрузка сборки ({done_f} из {})", self.total_files)
        };

        emit_progress(
            &self.app,
            ProgressEvent {
                stage: "sync".to_string(),
                message: msg,
                percent: pct.min(92),
                bytes_done: Some(done_b.min(self.total_bytes.max(done_b))),
                bytes_total: Some(self.total_bytes.max(done_b)),
                speed_bps: Some(speed),
                files_done: Some(done_f as u64),
                files_total: Some(self.total_files as u64),
                tasks: Some(build_tasks(
                    "Готово",
                    "Готово",
                    &format!("{done_f} из {}", self.total_files),
                    "Ожидание",
                    "active",
                )),
                active_workers: Some(active_workers),
            },
        );
    }
}

pub async fn fetch_manifest_with_fallback(
    server_slug: &str,
    access_token: Option<&str>,
) -> Result<(LauncherManifest, bool), String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let url = format!("{API_BASE_URL}/servers/{server_slug}/manifest");
    let mut req = client.get(&url);
    if let Some(tok) = access_token {
        req = req.header("X-Yggdrasil-Token", tok);
    }

    match req.send().await {
        Ok(resp) => {
            if resp.status() == reqwest::StatusCode::FORBIDDEN {
                return Err(format!("Нет доступа к приватному серверу «{server_slug}». Подайте заявку на вступление."));
            }
            if resp.status() == reqwest::StatusCode::UNAUTHORIZED {
                return Err("Требуется авторизация для доступа к этому серверу.".to_string());
            }
            match resp.error_for_status() {
                Ok(ok_resp) => {
                    let manifest: LauncherManifest = ok_resp
                        .json()
                        .await
                        .map_err(|e| format!("Invalid manifest JSON: {e}"))?;
                    let _ = save_cached_manifest_for(server_slug, &manifest);
                    Ok((manifest, true))
                }
                Err(e) => fallback_manifest_for(server_slug, format!("Manifest endpoint error: {e}")),
            }
        }
        Err(e) => fallback_manifest_for(server_slug, format!("Failed to fetch manifest: {e}")),
    }
}

fn fallback_manifest_for(server_slug: &str, err: String) -> Result<(LauncherManifest, bool), String> {
    if let Some(cached) = load_cached_manifest_for(server_slug) {
        Ok((cached, false))
    } else {
        Err(err)
    }
}

pub fn has_offline_client() -> bool {
    let Some(server_slug) = load_config()
        .selected_server_id
        .filter(|s| !s.trim().is_empty())
    else {
        return false;
    };
    let Some(manifest) = load_cached_manifest_for(&server_slug) else {
        return false;
    };
    let Ok(root) = instance_dir(&server_slug) else {
        return false;
    };
    let injector_ok = root.join("authlib-injector.jar").exists();
    let loader_id = loader_version_id(
        &manifest.loader_type,
        &manifest.minecraft_version,
        &manifest.neoforge_version,
    );
    let version_json = root
        .join("versions")
        .join(&loader_id)
        .join(format!("{loader_id}.json"));
    injector_ok && version_json.exists()
}

pub async fn sync_files(
    app: &AppHandle,
    manifest: &LauncherManifest,
    online: bool,
    root: &Path,
) -> Result<PathBuf, String> {
    let root = root.to_path_buf();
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
                ..Default::default()
            },
        );
        return Ok(injector_path);
    }

    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .read_timeout(Duration::from_secs(45))
        .tcp_keepalive(Duration::from_secs(30))
        .http1_only()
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
            files_done: Some(0),
            files_total: Some(total_files as u64),
            active_workers: Some(Vec::new()),
            ..Default::default()
        },
    );

    ensure_file_sha256(
        &client,
        &injector_path,
        &manifest.authlib_injector_url,
        &manifest.authlib_injector_sha256,
        None,
        "authlib-injector.jar",
        0,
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

    let ctx = Arc::new(SyncProgressCtx {
        app: app.clone(),
        bytes_done: AtomicU64::new(0),
        files_done: AtomicUsize::new(0),
        total_bytes,
        total_files,
        started: Instant::now(),
        last_emit: Mutex::new(Instant::now() - Duration::from_secs(1)),
        workers: Mutex::new(HashMap::new()),
    });
    let sem = Arc::new(Semaphore::new(4));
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
        let ctx_cl = ctx.clone();

        join_set.spawn(async move {
            let _permit = sem_cl.acquire().await.map_err(|e| e.to_string())?;
            let downloaded =
                ensure_file_sha256(&client_cl, &target, &url, &sha256, Some(&ctx_cl), &rel, size)
                    .await?;
            if !downloaded {
                ctx_cl.bytes_done.fetch_add(size, Ordering::Relaxed);
            }
            ctx_cl.files_done.fetch_add(1, Ordering::Relaxed);
            ctx_cl.emit(true);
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
            files_done: Some(total_files as u64),
            files_total: Some(total_files as u64),
            active_workers: Some(Vec::new()),
            ..Default::default()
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
    make_tasks(
        ("done", java_detail),
        ("done", game_detail),
        (mods_status, mods_detail),
        ("pending", launch_detail),
    )
}

async fn ensure_file_sha256(
    client: &reqwest::Client,
    target: &Path,
    url: &str,
    expected_sha256: &str,
    ctx: Option<&SyncProgressCtx>,
    label: &str,
    expected_size: u64,
) -> Result<bool, String> {
    if target.exists() {
        if let Ok(bytes) = fs::read(target) {
            let actual = hex::encode(Sha256::digest(&bytes));
            if actual.eq_ignore_ascii_case(expected_sha256) {
                return Ok(false);
            }
        }
        // Remove corrupted or outdated file before downloading fresh copy
        let _ = fs::remove_file(target);
    }

    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    const MAX_ATTEMPTS: usize = 4;
    let mut last_err = String::new();

    for attempt in 1..=MAX_ATTEMPTS {
        let mut added_for_attempt: u64 = 0;

        let attempt_res: Result<Vec<u8>, String> = async {
            let mut resp = client
                .get(url)
                .send()
                .await
                .map_err(|e| format!("Download failed ({url}): {e}"))?
                .error_for_status()
                .map_err(|e| format!("HTTP error ({url}): {e}"))?;

            let total_file_bytes = resp.content_length().unwrap_or(expected_size);
            if let Some(progress) = ctx {
                progress.update_worker(label, 0, total_file_bytes);
                progress.emit(false);
            }

            let capacity = resp.content_length().unwrap_or(65_536).min(32 * 1024 * 1024) as usize;
            let mut bytes = Vec::with_capacity(capacity);
            while let Some(chunk) = resp
                .chunk()
                .await
                .map_err(|e| format!("Read failed ({url}): {e}"))?
            {
                bytes.extend_from_slice(&chunk);
                let chunk_len = chunk.len() as u64;
                added_for_attempt += chunk_len;
                if let Some(progress) = ctx {
                    progress.bytes_done.fetch_add(chunk_len, Ordering::Relaxed);
                    progress.update_worker(label, bytes.len() as u64, total_file_bytes);
                    progress.emit(false);
                }
            }

            let actual = hex::encode(Sha256::digest(&bytes));
            if !expected_sha256.is_empty() && !actual.eq_ignore_ascii_case(expected_sha256) {
                return Err(format!(
                    "SHA-256 mismatch for {}: expected {expected_sha256}, got {actual}",
                    target.display()
                ));
            }

            Ok(bytes)
        }
        .await;

        match attempt_res {
            Ok(bytes) => {
                if let Some(progress) = ctx {
                    progress.finish_worker(label);
                }
                let mut tmp_os = target.as_os_str().to_os_string();
                tmp_os.push(".part");
                let tmp_path = PathBuf::from(tmp_os);
                fs::write(&tmp_path, &bytes).map_err(|e| e.to_string())?;
                fs::rename(&tmp_path, target).map_err(|e| {
                    let _ = fs::remove_file(&tmp_path);
                    e.to_string()
                })?;
                return Ok(true);
            }
            Err(e) => {
                if added_for_attempt > 0 {
                    if let Some(progress) = ctx {
                        progress.bytes_done.fetch_sub(added_for_attempt, Ordering::Relaxed);
                    }
                }
                last_err = e;
                if attempt < MAX_ATTEMPTS {
                    let backoff_ms = 500u64 * (1u64 << (attempt - 1));
                    tokio::time::sleep(Duration::from_millis(backoff_ms)).await;
                }
            }
        }
    }

    if let Some(progress) = ctx {
        progress.finish_worker(label);
    }
    Err(format!("{last_err} (after {MAX_ATTEMPTS} attempts)"))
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
