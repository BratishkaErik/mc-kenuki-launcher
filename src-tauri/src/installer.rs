use crate::models::{game_dir, ProgressEvent};
use serde::Deserialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Emitter};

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
}

#[derive(Deserialize)]
struct LibraryDownloads {
    artifact: Option<LibraryArtifact>,
}

#[derive(Deserialize)]
struct LibraryArtifact {
    path: String,
    url: String,
}

pub async fn ensure_neoforge_installed(
    app: &AppHandle,
    java_bin: &Path,
    mc_version: &str,
    neoforge_version: &str,
) -> Result<(), String> {
    let root = game_dir()?;
    let neoforge_id = format!("neoforge-{neoforge_version}");
    let neoforge_json = root
        .join("versions")
        .join(&neoforge_id)
        .join(format!("{neoforge_id}.json"));

    if neoforge_json.exists() {
        return Ok(());
    }

    ensure_vanilla_base(app, &root, mc_version).await?;

    let _ = app.emit(
        "launcher-progress",
        ProgressEvent {
            stage: "neoforge".to_string(),
            message: format!("Установка NeoForge {neoforge_version}…"),
            percent: 40,
        },
    );

    let profiles_file = root.join("launcher_profiles.json");
    if !profiles_file.exists() {
        fs::write(&profiles_file, r#"{"profiles":{}}"#).map_err(|e| e.to_string())?;
    }

    let installer_url = format!(
        "https://maven.neoforged.net/releases/net/neoforged/neoforge/{neoforge_version}/neoforge-{neoforge_version}-installer.jar"
    );
    let installer_jar = root.join(format!("neoforge-{neoforge_version}-installer.jar"));

    let bytes = reqwest::Client::new()
        .get(&installer_url)
        .send()
        .await
        .map_err(|e| format!("Failed to download NeoForge installer: {e}"))?
        .error_for_status()
        .map_err(|e| format!("NeoForge maven error: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Failed to read NeoForge installer: {e}"))?;

    fs::write(&installer_jar, &bytes).map_err(|e| e.to_string())?;

    let java_owned = java_bin.to_path_buf();
    let installer_owned = installer_jar.clone();
    let root_owned = root.clone();

    let status = tokio::task::spawn_blocking(move || {
        Command::new(&java_owned)
            .arg("-jar")
            .arg(&installer_owned)
            .arg("--installClient")
            .arg(&root_owned)
            .status()
            .map_err(|e| format!("Failed to run NeoForge installer: {e}"))
    })
    .await
    .map_err(|e| e.to_string())??;

    let _ = fs::remove_file(&installer_jar);

    if !status.success() {
        return Err(format!("NeoForge installer exited with code {status}"));
    }

    Ok(())
}

async fn ensure_vanilla_base(app: &AppHandle, root: &Path, mc_version: &str) -> Result<(), String> {
    let version_dir = root.join("versions").join(mc_version);
    let version_json_path = version_dir.join(format!("{mc_version}.json"));
    let client_jar_path = version_dir.join(format!("{mc_version}.jar"));

    if version_json_path.exists() && client_jar_path.exists() {
        return Ok(());
    }

    let _ = app.emit(
        "launcher-progress",
        ProgressEvent {
            stage: "vanilla".to_string(),
            message: format!("Загрузка Minecraft {mc_version}…"),
            percent: 25,
        },
    );

    let client = reqwest::Client::new();
    let manifest: VersionManifestV2 = client
        .get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
        .send()
        .await
        .map_err(|e| format!("Failed to fetch Mojang manifest: {e}"))?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let entry = manifest
        .versions
        .into_iter()
        .find(|v| v.id == mc_version)
        .ok_or_else(|| format!("Minecraft version {mc_version} not found in Mojang manifest"))?;

    let raw_json = client
        .get(&entry.url)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .text()
        .await
        .map_err(|e| e.to_string())?;

    fs::create_dir_all(&version_dir).map_err(|e| e.to_string())?;
    fs::write(&version_json_path, &raw_json).map_err(|e| e.to_string())?;

    let parsed: VanillaVersionJson = serde_json::from_str(&raw_json).map_err(|e| e.to_string())?;

    if !client_jar_path.exists() {
        download_to_path(&client, &parsed.downloads.client.url, &client_jar_path).await?;
    }

    let indexes_dir = root.join("assets").join("indexes");
    fs::create_dir_all(&indexes_dir).map_err(|e| e.to_string())?;
    let index_file = indexes_dir.join(format!("{}.json", parsed.asset_index.id));
    if !index_file.exists() {
        download_to_path(&client, &parsed.asset_index.url, &index_file).await?;
    }

    let libraries_dir = root.join("libraries");
    for lib in parsed.libraries {
        if let Some(artifact) = lib.downloads.and_then(|d| d.artifact) {
            let target = libraries_dir.join(&artifact.path);
            if !target.exists() {
                download_to_path(&client, &artifact.url, &target).await?;
            }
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
    let bytes = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Failed to download {url}: {e}"))?
        .error_for_status()
        .map_err(|e| format!("HTTP error for {url}: {e}"))?
        .bytes()
        .await
        .map_err(|e| e.to_string())?;
    fs::write(target, &bytes).map_err(|e| e.to_string())
}
