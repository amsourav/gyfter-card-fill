import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { targets } from "./build.mjs";
import { spawnSync } from "node:child_process";

const root = resolve(import.meta.dir, "..");
const artifacts = resolve(root, "artifacts");

function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { stdio: "inherit", ...opts });
  if (result.status !== 0) {
    throw new Error(`${cmd} failed with code ${result.status}`);
  }
}

function packageChrome() {
  const src = resolve(root, "dist", "chrome");
  const out = resolve(artifacts, "chrome.zip");
  rmSync(out, { force: true });
  run("zip", ["-rX", out, "."], { cwd: src });
  console.log("packaged artifacts/chrome.zip");

  const store = resolve(root, "dist", "chrome-web-store");
  const archive = resolve(artifacts, "chrome-web-store.zip");
  rmSync(store, { recursive: true, force: true });
  cpSync(src, store, { recursive: true });
  const manifest = JSON.parse(readFileSync(resolve(store, "manifest.json"), "utf8"));
  delete manifest.key;
  writeFileSync(resolve(store, "manifest.json"), JSON.stringify(manifest, null, 2));
  rmSync(archive, { force: true });
  run("zip", ["-qrX", archive, "."], { cwd: store });
}

function packageFirefox() {
  const webExt = resolve(root, "node_modules", ".bin", "web-ext");
  const src = resolve(root, "dist", "firefox");
  run(webExt, [
    "build",
    "--source-dir", src,
    "--artifacts-dir", artifacts,
    "--filename", "firefox.xpi",
    "--overwrite-dest",
  ]);
  console.log("packaged firefox .xpi");
}

function packageSafari() {
  const src = resolve(root, "dist", "safari");
  const proj = resolve(artifacts, "safari");
  run("xcrun", [
    "safari-web-extension-converter",
    src,
    "--project-location", proj,
    "--app-name", "Card Autofill",
    "--bundle-identifier", "com.amsourav.card-autofill",
    "--swift",
    "--copy-resources",
    "--no-prompt",
    "--no-open",
    "--force",
  ]);
  console.log("packaged safari Xcode project at artifacts/safari");
}

mkdirSync(artifacts, { recursive: true });

for (const target of targets) {
  if (target === "chrome") packageChrome();
  else if (target === "firefox") packageFirefox();
  else if (target === "safari") packageSafari();
  else throw new Error(`Unknown target "${target}"`);
}
