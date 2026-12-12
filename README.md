# GyFTR Card Autofill

A Chrome extension that fills card number, name and expiry into the GyFTR
payment form (`https://pay.gyftr.com/`). Supports **multiple cards**, an
optional **master-password encrypted vault**, and **never stores or fills CVV**.

## Features

- Store multiple cards (label, number, name, expiry).
- Fill by clicking the toolbar icon (opens a card picker) or by right-clicking
  the page → **"Fill card details"** (fills your default card).
- Optional master password: cards are encrypted on disk with **AES-256-GCM**
  using a key derived via **PBKDF2 (SHA-256, 310,000 iterations)**.
- Unlocked cards live only in memory (`chrome.storage.session`) and are cleared
  when the browser closes or you press **Lock vault**.

## Install

1. Open `chrome://extensions`.
2. Enable **Developer mode** (toggle top-right).
3. Click **Load unpacked** and select this folder (`gyftr-card-autofill`).
4. Pin the extension (optional).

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
  GyFTR page.
- **Right-click → "Fill card details"** → fills the default card directly (only
  if the vault is already unlocked; otherwise it tells you to use the icon).
- Type your CVV manually, then proceed.

## Files

- `manifest.json` — Manifest V3.
- `background.js` — context menu + default-card fill.
- `content.js` — fills the form fields (no storage/network access).

- `popup.html` / `popup.js` — unlock + card picker.
- `options.html` / `options.js` — multi-card + password management.
- `crypto.js` — shared AES-GCM / PBKDF2 helpers.
