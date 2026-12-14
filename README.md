# Card Autofill

An extension that fills card number, name and expiry into the
payment form (`https://pay.gyftr.com/`). Supports **multiple cards**, an
optional **master-password encrypted vault**, and **never stores or fills CVV**.

## Features

- Store multiple cards (label, number, name, expiry).
- Fill by clicking the toolbar icon (opens a card picker) or by right-clicking
  the page → **"Fill card details"** (fills your default card).
- Optional master password: cards are encrypted on disk with **AES-256-GCM**
  using a key derived via **PBKDF2 (SHA-256, 310,000 iterations)**.
- Unlocks use session storage when available. Otherwise the extension caches
  decrypted cards on disk. The cache expires after 30 minutes and is deleted
  on the next access. **Lock vault** removes it immediately.

## Install

- Chrome desktop. [Install from the Chrome Web Store](https://chromewebstore.google.com/detail/card-autofill/afpcpodgagpmclekmcodpmejeimpjahk) for automatic updates.
- For manual installs, download your browser's package from **Releases**.
  For Chrome, extract `chrome.zip`, enable Developer mode in `chrome://extensions`
  and select **Load unpacked** on the extracted folder.
- Firefox desktop. Load `firefox.xpi` temporarily in `about:debugging`.
  Regular installs on desktop and Android require Mozilla signing.
- Safari on macOS and iOS. Extract `safari-xcode.zip`. Open `Card Autofill/Card Autofill.xcodeproj`
  in Xcode. Select the platform and signing team, build the app, then enable
  the extension in Safari and grant access to `pay.gyftr.com`.

### Updating Chrome

Keep the unpacked folder in one place. Replace its files with the next
`chrome.zip` and click **Reload** in `chrome://extensions`.
The fixed unpacked ID is `inpcgibaheaadioahphgdpnpnccfjnao`.
Versions up to 2.2.0 used a folder-based ID. For the first switch, install
the new build separately and re-enter your cards before removing the old one.
Chrome Web Store installs also have their own ID and storage.

See [Chrome Web Store setup](docs/chrome-store.md) for automated submission.

## Configure

1. Right-click the extension icon → **Options** (or click **Manage** in the
   popup).
2. Add your card(s): label (optional), card number (13–19 digits — Diners 14,
   Amex 15, Visa/Mastercard 16), name, expiry (MM/YY).
3. (Recommended) Set a master password under **Security** to encrypt the vault.
4. Mark one card as **Default** if you want the right-click shortcut to fill it
   without opening the picker.

## Use

- **Toolbar icon** → unlock (if encrypted) → click a card → filled on the open
  payment page.
- **Right-click → "Fill card details"** → fills the default card directly (only
  if the vault is already unlocked; otherwise it tells you to use the icon).
- Type your CVV manually, then proceed.

## Build

Use Bun 1.3.9 and Node.js 24 for `web-ext`. The shared TypeScript and
assets live in `packages/core`. Each browser workspace supplies manifest overrides.

```sh
bun install --frozen-lockfile
bun run typecheck
bun run build
bun run lint:firefox
```

Load `dist/chrome` directly for development. Run `bun run package:chrome`
or `bun run package:firefox` to build one archive. Chrome packaging uses `zip`.
On macOS with Xcode, `bun run package` builds all targets in `artifacts/`.
Run `bun run verify` to compare their contents with `dist/` and list the Xcode targets.

## Versioning

Use Conventional Commits on `main`. For squash merges, use a conventional PR
title and keep it as the squash commit subject.

| Example | Bump |
| --- | --- |
| `fix(popup): restore focus` or `perf: reduce startup work` | Patch |
| `feat(safari): add a shortcut` | Minor |
| `feat!: change the vault format` or a `BREAKING CHANGE:` footer | Major |
| `docs: update setup` or `chore: refresh dependencies` | None |

On pushes to `main`, Actions selects the highest bump since the current
`vX.Y.Z` tag. Before the first tag it reads all non-merge commits.
Changesets versions all workspaces together. After package verification
and artifact upload, Actions pushes the version commit and tag together.
It then creates a GitHub Release with Chrome, Firefox and Safari downloads.
PR builds and manual runs leave versions alone.
