use crate::models::{data_dir, emit_progress, ProgressEvent, SubTaskProgress};
use flate2::read::GzDecoder;
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::time::Instant;
use tar::Archive;
use tauri::AppHandle;
use zip::ZipArchive;

pub async fn ensure_java21(app: &AppHandle) -> Result<PathBuf, String> {
    let runtime_dir = data_dir()?.join("runtime").join("java21");
    if let Some(existing) = find_java_binary(&runtime_dir, false) {
        emit_progress(
            app,
            ProgressEvent {
                stage: "java".to_string(),
                message: "Java 21 найдена".to_string(),
                percent: 18,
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
                        status: "active".to_string(),
                        detail: "Проверка".to_string(),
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
        return Ok(existing);
    }

    emit_progress(
        app,
        ProgressEvent {
            stage: "java".to_string(),
            message: "Подготовка Java 21…".to_string(),
            percent: 5,
            bytes_done: None,
            bytes_total: None,
            speed_bps: None,
            tasks: Some(vec![
                SubTaskProgress {
                    id: "java".to_string(),
                    status: "active".to_string(),
                    detail: "Загрузка".to_string(),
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

    let mut resp = reqwest::Client::new()
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to download Java 21: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Adoptium API error: {e}"))?;

    let total_bytes = resp.content_length();
    let mut buf = Vec::with_capacity(total_bytes.unwrap_or(45_000_000) as usize);
    let started = Instant::now();
    let mut last_emit = Instant::now();

    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("Failed to read Java 21 archive: {e}"))?
    {
        buf.extend_from_slice(&chunk);
        if last_emit.elapsed().as_millis() >= 180 {
            last_emit = Instant::now();
            let done = buf.len() as u64;
            let elapsed = started.elapsed().as_secs_f64().max(0.1);
            let speed = (done as f64 / elapsed) as u64;
            let pct = total_bytes
                .map(|t| (5 + ((done * 15) / t.max(1))) as u8)
                .unwrap_or(12);
            emit_progress(
                app,
                ProgressEvent {
                    stage: "java".to_string(),
                    message: "Загрузка Java 21…".to_string(),
                    percent: pct.min(20),
                    bytes_done: Some(done),
                    bytes_total: total_bytes,
                    speed_bps: Some(speed),
                    tasks: Some(vec![
                        SubTaskProgress {
                            id: "java".to_string(),
                            status: "active".to_string(),
                            detail: format!("{pct}%"),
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
        }
    }

    emit_progress(
        app,
        ProgressEvent {
            stage: "java".to_string(),
            message: "Распаковка Java 21…".to_string(),
            percent: 20,
            bytes_done: None,
            bytes_total: None,
            speed_bps: None,
            tasks: Some(vec![
                SubTaskProgress {
                    id: "java".to_string(),
                    status: "active".to_string(),
                    detail: "Распаковка".to_string(),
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

    if runtime_dir.exists() {
        let _ = fs::remove_dir_all(&runtime_dir);
    }
    fs::create_dir_all(&runtime_dir).map_err(|e| e.to_string())?;

    let target = runtime_dir.clone();
    let is_windows = os == "windows";
    tokio::task::spawn_blocking(move || -> Result<(), String> {
        if is_windows {
            let mut archive = ZipArchive::new(Cursor::new(buf)).map_err(|e| e.to_string())?;
            archive.extract(&target).map_err(|e| e.to_string())?;
        } else {
            let gz = GzDecoder::new(Cursor::new(buf));
            let mut archive = Archive::new(gz);
            archive.unpack(&target).map_err(|e| e.to_string())?;
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())??;

    let java_bin = find_java_binary(&runtime_dir, false)
        .ok_or_else(|| "Java 21 binary not found after extraction".to_string())?;

    emit_progress(
        app,
        ProgressEvent {
            stage: "java".to_string(),
            message: "Java 21 установлена".to_string(),
            percent: 21,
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
                    status: "active".to_string(),
                    detail: "Проверка".to_string(),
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

    Ok(java_bin)
}

pub fn resolve_gui_java(java_bin: &Path) -> PathBuf {
    #[cfg(windows)]
    {
        if let Some(parent) = java_bin.parent() {
            let javaw = parent.join("javaw.exe");
            if javaw.exists() {
                return javaw;
            }
        }
    }
    java_bin.to_path_buf()
}

fn find_java_binary(root: &Path, prefer_gui: bool) -> Option<PathBuf> {
    let bin_name = if cfg!(windows) {
        if prefer_gui {
            "javaw.exe"
        } else {
            "java.exe"
        }
    } else {
        "java"
    };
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
