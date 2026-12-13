import { $ } from "bun";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { version } from "../package.json";

const project = "artifacts/safari/Card Autofill";
assert.equal((await Bun.file("packages/core/package.json").json()).version, version);
for (const target of ["chrome", "firefox", "safari"]) {
  const dist = `dist/${target}`;
  const manifest = await Bun.file(`${dist}/manifest.json`).json();
  assert.equal((await Bun.file(`packages/${target}/package.json`).json()).version, version);
  assert.equal(manifest.version, version);
  const files = [
    "manifest.json",
    ...Object.values(manifest.icons),
    manifest.action.default_popup,
    manifest.options_page ?? manifest.options_ui.page,
    ...manifest.content_scripts[0].js,
    ...(target === "firefox" ? manifest.background.scripts : [manifest.background.service_worker]),
  ];
  for (const page of files.filter(name => name.endsWith(".html"))) {
    const html = await Bun.file(`${dist}/${page}`).text();
    for (const match of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) {
      if (!files.includes(match[1])) files.push(match[1]);
    }
    for (const match of html.matchAll(/<script src="([^"]+)"/g)) files.push(match[1]);
  }
  assert.deepEqual(readdirSync(dist).sort(), files.sort());
  if (target === "chrome") {
    const { key, ...storeManifest } = manifest;
    const id = createHash("sha256").update(Buffer.from(key, "base64")).digest("hex")
      .slice(0, 32).replace(/./g, c => String.fromCharCode(97 + parseInt(c, 16)));
    assert.equal(id, "inpcgibaheaadioahphgdpnpnccfjnao");
    const archive = "artifacts/chrome-web-store.zip";
    const entries = await $`unzip -Z1 ${archive}`.text();
    assert.deepEqual(entries.trim().split("\n").sort(), files);
    assert.deepEqual(JSON.parse(await $`unzip -p ${archive} manifest.json`.text()), storeManifest);
  }
  for (const file of files) {
    const packed = target === "safari"
      ? await Bun.file(`${project}/Shared (Extension)/Resources/${file}`).bytes()
      : (await $`unzip -p ${target === "chrome" ? "artifacts/chrome.zip" : "artifacts/firefox.xpi"} ${file}`.quiet()).stdout;
    assert(Buffer.from(packed).equals(await Bun.file(`${dist}/${file}`).bytes()), `${target}/${file}`);
    if (target === "chrome" && file !== "manifest.json") {
      assert(packed.equals((await $`unzip -p artifacts/chrome-web-store.zip ${file}`.quiet()).stdout));
    }
  }
  console.log(`Verified ${target} package`);
}
await $`xcodebuild -list -project ${project + "/Card Autofill.xcodeproj"}`;
