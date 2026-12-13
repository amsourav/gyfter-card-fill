# Monorepo conversion plan

Definition of done, falsifiable from a clean clone:

- `bun install` succeeds.
- `bun run build` succeeds and emits `dist/chrome`, `dist/firefox`, `dist/safari`.
- Each dist contains a valid extension (manifest + bundled scripts + assets).
- `web-ext lint --source-dir dist/firefox` passes.
- `safari-web-extension-converter` produces an Xcode project from `dist/safari`.
- `tsc --noEmit` passes.
- A GitHub Actions workflow builds and uploads `chrome.zip`, a Firefox `.xpi`, and the Safari Xcode project.

Units, each ending in a check before the next:

0. Scaffold: bun workspaces, tsconfig, `.gitignore`, this trail.
1. Core TypeScript port: `browser.ts`, `storage.ts`, `crypto.ts`, `cards.ts`,
   `background.ts`, `content.ts`, `popup.ts`, `options.ts`, plus html and icons.
2. Per-browser packages: `chrome`, `firefox`, `safari` manifests, and the root
   `scripts/build.mjs` bundler.
3. `scripts/package.mjs`: chrome zip, firefox xpi via web-ext, safari Xcode project.
4. `.github/workflows/build.yml`.
5. Whole-artifact verification of every dist on the real tooling.

Decisions:

- Build with bun. `Bun.build` with `format=iife`, `target=browser` produces the
  self-contained bundles the extension pages and service worker need.
- Browser differences are one typed `BrowserLike` interface and a `StoragePlan`
  of `session` or `local-ttl`, chosen by capability detection at runtime.
- `storage.session` is used where present. Other browsers fall back to `storage.local`
  with a 30 minute expiry checked on read.
- `runtime.openOptionsPage` falls back to `tabs.create` with `getURL` on Safari.
- The workspace scope is `@card-autofill`. The payment hostname is only a site target.
- Firefox uses background scripts. Chrome and Safari use a service worker.
- `bun run verify` compares packaged resources byte for byte with the builds.
  Xcode lists both app and extension targets for iOS and macOS.
