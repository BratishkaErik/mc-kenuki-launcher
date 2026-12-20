use crate::models::{data_dir, instance_dir, load_config};
use serde::Serialize;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CrashDiagnosis {
    pub code: String,
    pub action_kind: String,
    pub exit_code: i32,
    pub snippet: String,
}

pub fn diagnose_log_text(text: &str, exit_code: i32) -> CrashDiagnosis {
    let lower = text.to_lowercase();
    let snippet = extract_relevant_snippet(text);

    if lower.contains("outofmemoryerror")
        || lower.contains("insufficient memory for the java runtime")
        || lower.contains("gc overhead limit exceeded")
    {
        return CrashDiagnosis {
            code: "out_of_memory".to_string(),
            action_kind: "increase_ram".to_string(),
            exit_code,
            snippet,
        };
    }

    if lower.contains("modloadingexception")
        || lower.contains("missing or unsupported mandatory dependencies")
        || lower.contains("mixinapplyerror")
        || lower.contains("mixintransformererror")
        || lower.contains("duplicatemodsexception")
    {
        return CrashDiagnosis {
            code: "mod_conflict".to_string(),
            action_kind: "verify_files".to_string(),
            exit_code,
            snippet,
        };
    }

    if lower.contains("glfw error")
        || lower.contains("pixel format not accelerated")
        || lower.contains("exception_access_violation")
        || lower.contains("nvoglv64")
        || lower.contains("atio6axx")
        || lower.contains("ig75icd64")
    {
        return CrashDiagnosis {
            code: "graphics_driver".to_string(),
            action_kind: "copy_report".to_string(),
            exit_code,
            snippet,
        };
    }

    if lower.contains("unsupportedclassversionerror")
        || lower.contains("could not find or load main class")
        || lower.contains("classnotfoundexception")
        || lower.contains("noclassdeffounderror")
    {
        return CrashDiagnosis {
            code: "java_or_launch".to_string(),
            action_kind: "verify_files".to_string(),
            exit_code,
            snippet,
        };
    }

    CrashDiagnosis {
        code: "unknown".to_string(),
        action_kind: "open_logs".to_string(),
        exit_code,
        snippet,
    }
}

fn extract_relevant_snippet(text: &str) -> String {
    let lines: Vec<&str> = text.lines().collect();
    if lines.is_empty() {
        return String::new();
    }

    let key_lines: Vec<&str> = lines
        .iter()
        .copied()
        .filter(|line| {
            let l = line.to_lowercase();
            l.contains("exception")
                || l.contains("error")
                || l.contains("caused by:")
                || l.contains("fatal")
        })
        .rev()
        .take(8)
        .collect();

    if !key_lines.is_empty() {
        return key_lines.into_iter().rev().collect::<Vec<_>>().join("\n");
    }

    let start = lines.len().saturating_sub(12);
    lines[start..].join("\n")
}

fn read_tail(path: &Path, max_bytes: usize) -> Option<String> {
    let data = fs::read(path).ok()?;
    let slice = if data.len() > max_bytes {
        &data[data.len() - max_bytes..]
    } else {
        &data[..]
    };
    Some(String::from_utf8_lossy(slice).into_owned())
}

fn read_latest_crash_report(instance_dir: &Path) -> Option<String> {
    let dir = instance_dir.join("crash-reports");
    let entries = fs::read_dir(dir).ok()?;
    let mut newest: Option<(std::time::SystemTime, std::path::PathBuf)> = None;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) != Some("txt") {
            continue;
        }
        if let Ok(meta) = entry.metadata() {
            if let Ok(modified) = meta.modified() {
                if newest
                    .as_ref()
                    .map(|(t, _)| modified > *t)
                    .unwrap_or(true)
                {
                    newest = Some((modified, path));
                }
            }
        }
    }
    newest.and_then(|(_, path)| read_tail(&path, 48 * 1024))
}

pub fn analyze_latest_crash_files(exit_code: i32) -> CrashDiagnosis {
    let mut combined = String::new();
    if let Some(slug) = load_config()
        .selected_server_id
        .filter(|s| !s.trim().is_empty())
    {
        if let Ok(dir) = instance_dir(&slug) {
            if let Some(report) = read_latest_crash_report(&dir) {
                combined.push_str(&report);
                combined.push('\n');
            }
        }
    }
    if let Ok(base_data) = data_dir() {
        let log_path = base_data.join("logs").join("latest-game.log");
        if let Some(log_tail) = read_tail(&log_path, 48 * 1024) {
            combined.push_str(&log_tail);
        }
    }
    diagnose_log_text(&combined, exit_code)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_out_of_memory() {
        let diag = diagnose_log_text(
            "Exception in thread \"Render thread\" java.lang.OutOfMemoryError: Java heap space",
            1,
        );
        assert_eq!(diag.code, "out_of_memory");
        assert_eq!(diag.action_kind, "increase_ram");
    }

    #[test]
    fn detects_mod_conflict() {
        let diag = diagnose_log_text(
            "net.neoforged.fml.ModLoadingException: Missing or unsupported mandatory dependencies",
            1,
        );
        assert_eq!(diag.code, "mod_conflict");
        assert_eq!(diag.action_kind, "verify_files");
    }

    #[test]
    fn detects_graphics_driver() {
        let diag = diagnose_log_text("GLFW error 65542: WGL: The driver does not appear to support OpenGL", -1073740791);
        assert_eq!(diag.code, "graphics_driver");
        assert_eq!(diag.action_kind, "copy_report");
    }

    #[test]
    fn detects_unknown_with_snippet() {
        let diag = diagnose_log_text("Some normal line\nFATAL: unexpected shutdown", 2);
        assert_eq!(diag.code, "unknown");
        assert_eq!(diag.action_kind, "open_logs");
        assert!(diag.snippet.contains("FATAL: unexpected shutdown"));
    }
}
