import { $ } from "bun";
import { releaseType } from "./commits.mjs";

const root = await Bun.file("package.json").json();
const tag = `v${root.version}`;
const tagged = (await $`git tag --list ${tag}`.text()).trim();
const range = tagged ? `${tag}..HEAD` : "HEAD";
const messages = await $`git log --no-merges -z --format=%B ${range}`.text();
const bump = releaseType(messages.split("\0"));
if (!bump) {
  console.log("No version bump needed.");
  process.exit(0);
}

if ((await $`git status --porcelain`.text()).trim()) {
  throw new Error("Versioning requires a clean working tree.");
}
await Bun.write(".changeset/automatic.md", `---
"@card-autofill/core": ${bump}
---

Update Card Autofill from commits since ${tag}.
`);
await $`bun run changeset version`;
const { version } = await Bun.file("packages/core/package.json").json();
if (version === root.version) throw new Error("Changesets did not update the core version.");
await Bun.write("package.json", JSON.stringify({ ...root, version }, null, 2) + "\n");
const lock = Bun.JSONC.parse(await Bun.file("bun.lock").text());
for (const [path, workspace] of Object.entries(lock.workspaces)) {
  if (path) workspace.version = (await Bun.file(`${path}/package.json`).json()).version;
}
await Bun.write("bun.lock", JSON.stringify(lock));
await $`bun install --lockfile-only --ignore-scripts`;
console.log(`${tag} -> v${version}`);
