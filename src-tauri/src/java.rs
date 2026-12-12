use crate::models::{data_dir, ProgressEvent};
use flate2::read::GzDecoder;
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use tar::Archive;
use tauri::{AppHandle, Emitter};
use zip::ZipArchive;

pub async fn ensure_java21(app: &AppHandle) -> Result<PathBuf, String> {
    let runtime_dir = data_dir()?.join("runtime").join("java21");
    if let Some(existing) = find_java_binary(&runtime_dir) {
        return Ok(existing);
    }

    let _ = app.emit(
        "launcher-progress",
        ProgressEvent {
            stage: "java".to_string(),
            message: "Загрузка Temurin JRE 21…".to_string(),
            percent: 10,
        },
    );

    let os = match std::env::consts::OS {
        "windows" => "windows",
        "macos" => "mac",
        _ => "linux",
    };
    let arch = match std::env::consts::ARCH {
        "aarch64" => "aarch64",
        _ => "x64",
    };

    let url = format!(
        "https://api.adoptium.net/v3/binary/latest/21/ga/{os}/{arch}/jre/hotspot/normal/eclipse"
    );

    let bytes = reqwest::Client::new()
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to download Java 21: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Adoptium API error: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Failed to read Java 21 archive: {e}"))?;

    if runtime_dir.exists() {
        let _ = fs::remove_dir_all(&runtime_dir);
    }
    fs::create_dir_all(&runtime_dir).map_err(|e| e.to_string())?;

    let target = runtime_dir.clone();
    let is_windows = os == "windows";
    tokio::task::spawn_blocking(move || -> Result<(), String> {
        if is_windows {
            let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|e| e.to_string())?;
            archive.extract(&target).map_err(|e| e.to_string())?;
        } else {
            let gz = GzDecoder::new(Cursor::new(bytes));
            let mut archive = Archive::new(gz);
            archive.unpack(&target).map_err(|e| e.to_string())?;
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())??;

    find_java_binary(&runtime_dir)
        .ok_or_else(|| "Java 21 binary not found after extraction".to_string())
}

fn find_java_binary(root: &Path) -> Option<PathBuf> {
    let bin_name = if cfg!(windows) { "java.exe" } else { "java" };
    if !root.exists() {
        return None;
    }
    let entries = fs::read_dir(root).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        let candidate_direct = path.join("bin").join(bin_name);
        if candidate_direct.exists() {
            return Some(candidate_direct);
        }
        let candidate_macos = path.join("Contents").join("Home").join("bin").join(bin_name);
        if candidate_macos.exists() {
            return Some(candidate_macos);
        }
    }
    None
}
