import fs from "node:fs";
import path from "node:path";

const serverUrl = (process.env.GITHUB_SERVER_URL || "https://git.kenuki.dev").replace(/\/+$/, "");
const repository = process.env.GITHUB_REPOSITORY;
const token = process.env.FORGEJO_TOKEN;

if (!repository || !token) {
  console.error("Missing GITHUB_REPOSITORY or FORGEJO_TOKEN");
  process.exit(1);
}

function resolveTag() {
  if (process.env.GITHUB_REF_TYPE === "tag" && process.env.GITHUB_REF_NAME) {
    return process.env.GITHUB_REF_NAME;
  }
  if (process.env.INPUT_TAG && process.env.INPUT_TAG.trim() !== "") {
    return process.env.INPUT_TAG.trim();
  }
  const conf = JSON.parse(fs.readFileSync("src-tauri/tauri.conf.json", "utf8"));
  return `v${conf.version}`;
}

const tag = resolveTag();
const apiBase = `${serverUrl}/api/v1/repos/${repository}`;
const headers = {
  Authorization: `token ${token}`,
  Accept: "application/json",
};

async function getOrCreateRelease() {
  const getRes = await fetch(`${apiBase}/releases/tags/${encodeURIComponent(tag)}`, { headers });
  if (getRes.ok) {
    return await getRes.json();
  }
  if (getRes.status !== 404) {
    throw new Error(`Failed to query release ${tag}: ${getRes.status} ${await getRes.text()}`);
  }

  const createRes = await fetch(`${apiBase}/releases`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      tag_name: tag,
      name: `KenukiMC Launcher ${tag}`,
      body: `Automated build for ${tag}`,
      draft: false,
      prerelease: false,
    }),
  });

  if (createRes.ok) {
    return await createRes.json();
  }

  // Handle race condition when multiple matrix jobs create the same release simultaneously
  if (createRes.status === 409) {
    const retryRes = await fetch(`${apiBase}/releases/tags/${encodeURIComponent(tag)}`, { headers });
    if (retryRes.ok) {
      return await retryRes.json();
    }
  }

  throw new Error(`Failed to create release ${tag}: ${createRes.status} ${await createRes.text()}`);
}

const allowedExtensions = [".deb", ".rpm", ".AppImage", ".exe", ".msi", ".dmg", ".app.tar.gz"];

function collectBundles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.endsWith(".AppDir")) continue;
      collectBundles(fullPath, out);
    } else if (entry.isFile()) {
      const normalized = entry.name;
      if (normalized.startsWith("linuxdeploy")) continue;
      if (allowedExtensions.some((ext) => normalized.endsWith(ext))) {
        out.push(fullPath);
      }
    }
  }
  return out;
}

function findBundleFiles() {
  const targetDir = path.join("src-tauri", "target");
  if (!fs.existsSync(targetDir)) return [];
  const results = [];

  const scanForBundleDir = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.name === "bundle") {
        collectBundles(fullPath, results);
      } else if (entry.name !== "debug" && entry.name !== "deps" && entry.name !== "build" && entry.name !== ".fingerprint") {
        scanForBundleDir(fullPath);
      }
    }
  };

  scanForBundleDir(targetDir);
  return results;
}

async function uploadAsset(release, filePath) {
  const rawName = path.basename(filePath).replace(/\s+/g, "-");
  const existing = (release.assets || []).find((a) => a.name === rawName);
  if (existing) {
    const delRes = await fetch(`${apiBase}/releases/${release.id}/assets/${existing.id}`, {
      method: "DELETE",
      headers,
    });
    if (!delRes.ok) {
      console.warn(`Warning: could not delete existing asset ${rawName}: ${delRes.status}`);
    }
  }

  const fileBuffer = fs.readFileSync(filePath);
  const form = new FormData();
  form.append("attachment", new Blob([fileBuffer]), rawName);

  const uploadRes = await fetch(
    `${apiBase}/releases/${release.id}/assets?name=${encodeURIComponent(rawName)}`,
    {
      method: "POST",
      headers: { Authorization: `token ${token}` },
      body: form,
    }
  );

  if (!uploadRes.ok) {
    throw new Error(`Failed to upload ${rawName}: ${uploadRes.status} ${await uploadRes.text()}`);
  }
  console.log(`Uploaded ${rawName} to release ${tag}`);
}

const files = findBundleFiles();
if (files.length === 0) {
  console.error("No Tauri bundle artifacts found under src-tauri/target/**/bundle");
  process.exit(1);
}

console.log(`Found ${files.length} bundle file(s):`, files);
const release = await getOrCreateRelease();
for (const file of files) {
  await uploadAsset(release, file);
}
