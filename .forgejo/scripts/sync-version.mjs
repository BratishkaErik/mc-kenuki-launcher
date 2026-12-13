import fs from "node:fs";

function resolveTag() {
  if (process.env.GITHUB_REF_TYPE === "tag" && process.env.GITHUB_REF_NAME) {
    return process.env.GITHUB_REF_NAME.trim();
  }
  if (process.env.INPUT_TAG && process.env.INPUT_TAG.trim() !== "") {
    return process.env.INPUT_TAG.trim();
  }
  return "";
}

const rawTag = resolveTag();
if (!rawTag) {
  console.log("No tag or INPUT_TAG provided; keeping existing versions.");
  process.exit(0);
}

const version = rawTag.replace(/^v/i, "");
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error(`Invalid semver derived from tag '${rawTag}': '${version}'`);
  process.exit(1);
}

// 1. Update src-tauri/tauri.conf.json
const tauriConfPath = "src-tauri/tauri.conf.json";
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, "utf8"));
tauriConf.version = version;
fs.writeFileSync(tauriConfPath, JSON.stringify(tauriConf, null, 2) + "\n");

// 2. Update package.json
const pkgPath = "package.json";
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.version = version;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

// 3. Update src-tauri/Cargo.toml ([package] version)
const cargoPath = "src-tauri/Cargo.toml";
const cargoToml = fs.readFileSync(cargoPath, "utf8");
const updatedCargo = cargoToml.replace(
  /^version\s*=\s*"[^"]*"/m,
  `version = "${version}"`
);
fs.writeFileSync(cargoPath, updatedCargo);

console.log(`Synchronized launcher version to ${version} (from tag ${rawTag})`);
