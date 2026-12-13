import {
  mkdirSync,
  cpSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import base from "../packages/core/manifest.json";
import { version } from "../package.json";

const root = resolve(import.meta.dir, "..");
const coreSrc = resolve(root, "packages", "core", "src");
const coreAssets = resolve(root, "packages", "core", "assets");

const TARGETS = ["chrome", "firefox", "safari"];
const ENTRIES = ["background", "content", "popup", "options"];

const { values } = parseArgs({ options: { target: { type: "string" } } });
export const targets = values.target === undefined ? TARGETS : [values.target];

async function buildTarget(target) {
  if (!TARGETS.includes(target)) {
    throw new Error(`Unknown target "${target}"`);
  }
  const dist = resolve(root, "dist", target);
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });

  const build = await Bun.build({
    entrypoints: ENTRIES.map((name) => resolve(coreSrc, `${name}.ts`)),
    outdir: dist,
    format: "iife",
    target: "browser",
    minify: true,
  });

  if (!build.success) {
    for (const log of build.logs) {
      console.error(log);
    }
    throw new Error(`Bundling failed for ${target}`);
  }

  const overrides = await Bun.file(resolve(root, "packages", target, "manifest.json")).json();
  await Bun.write(resolve(dist, "manifest.json"), JSON.stringify({ ...base, version, ...overrides }, null, 2));

  for (const name of readdirSync(coreAssets)) {
    cpSync(resolve(coreAssets, name), resolve(dist, name));
  }

  console.log(`built dist/${target}`);
}

for (const target of targets) {
  await buildTarget(target);
}
