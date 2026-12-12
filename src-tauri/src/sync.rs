use crate::models::{game_dir, LauncherManifest, ProgressEvent, API_BASE_URL};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter};

pub async fn fetch_manifest() -> Result<LauncherManifest, String> {
    reqwest::Client::new()
        .get(format!("{API_BASE_URL}/launcher/manifest"))
        .send()
        .await
        .map_err(|e| format!("Failed to fetch manifest: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Manifest endpoint error: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Invalid manifest JSON: {e}"))
}

pub async fn sync_files(app: &AppHandle, manifest: &LauncherManifest) -> Result<PathBuf, String> {
    let root = game_dir()?;
    let client = reqwest::Client::new();

    let _ = app.emit(
        "launcher-progress",
        ProgressEvent {
            stage: "sync".to_string(),
            message: "Проверка authlib-injector и модов…".to_string(),
            percent: 55,
        },
    );

    let injector_path = root.join("authlib-injector.jar");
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

    let total = manifest.files.len().max(1);
    for (idx, entry) in manifest.files.iter().enumerate() {
        let rel = entry.path.replace('\\', "/");
        if rel.contains("..") || rel.starts_with('/') {
            return Err(format!("Unsafe manifest path: {rel}"));
        }
        let target = root.join(&rel);
        let pct = 60 + (((idx + 1) * 30) / total) as u8;
        let _ = app.emit(
            "launcher-progress",
            ProgressEvent {
                stage: "sync".to_string(),
                message: format!("Синхронизация {rel} ({}/{})", idx + 1, manifest.files.len()),
                percent: pct,
            },
        );
        ensure_file_sha256(&client, &target, &entry.url, &entry.sha256).await?;
    }

    Ok(injector_path)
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
