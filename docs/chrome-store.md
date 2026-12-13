# Chrome Web Store setup

## First listing

1. Register in the [developer dashboard](https://chrome.google.com/webstore/devconsole/)
   and enable two-step verification. Google requires a person to create the first item.
2. Upload `chrome-web-store.zip` from the latest GitHub release. For a local build,
   run `bun run package:chrome` and use `artifacts/chrome-web-store.zip`.
   Google assigns the Store ID. The separate `chrome.zip` is for unpacked installs.
3. Complete the listing and privacy forms. Use `packages/core/assets/icon128.png`
   and [the 1280 × 800 screenshot](store-settings.png) with sample data.
   Choose distribution visibility and submit the first version for review.
4. Record the publisher ID from Publisher settings and item ID from Package.
   Wait for the first version to be published before enabling updates.

### Listing copy

Card Autofill fills your card number, name and expiry on pay.gyftr.com when
you choose a saved card. Set a default card for the right-click shortcut.
You enter the CVV yourself. Cards stay in your browser profile. Add a master
password to encrypt your saved cards and use Lock vault to end an unlock.

### Privacy form

- Single purpose: fill saved payment card details on pay.gyftr.com at the user's request.
- Data handled: personal information (name), financial and payment information
  (card number and expiry), and an optional local vault password.
- `storage` saves cards and the default selection locally and caches unlocked cards for the session.
- `contextMenus` adds the user-triggered default card shortcut.
- `https://pay.gyftr.com/*` allows the form filler to run only on the payment site.
- No remote code. The extension bundles its scripts.
- Homepage: https://amsourav.github.io/gyftr-card-fill/
- Privacy URL: https://github.com/amsourav/gyftr-card-fill/blob/main/docs/privacy.md

## Keyless GitHub Actions access

Use a dedicated Google Cloud project. In [Cloud Shell](https://shell.cloud.google.com/)
clone this repository and run the setup script from its root:

```sh
git clone https://github.com/amsourav/gyftr-card-fill.git
cd gyftr-card-fill
bash scripts/setup-store.sh YOUR_PROJECT_ID
```

This enables the API and creates a service account and a GitHub OIDC provider.
Only this repository's `build.yml` on `main` in the `chrome-web-store`
environment can use the provider. Add the printed service account email
under **Account** in the Store dashboard. Google allows one service account
per publisher, with access to that publisher's items.

In the [GitHub environment](https://github.com/amsourav/gyftr-card-fill/settings/environments),
add four **environment variables** to `chrome-web-store`:

- `CWS_PROVIDER` and `CWS_SERVICE_ACCOUNT` from the script.
- `CWS_PUBLISHER_ID` and `CWS_ITEM_ID` from the dashboard.

Run **Package extensions** on `main` with `check_auth` selected to test Google
authentication without uploading anything. This does not verify Store permissions.

Set the **repository variable** `CWS_AUTO_PUBLISH` to `true` to submit each
new GitHub release. No private key or refresh token is needed. To submit one
release manually, run **Package extensions** on `main` with `store_tag`
set to its `vX.Y.Z` tag. The ZIP must have a higher version than the live item.
If a submission is already pending, wait for review before submitting a new one.

Google reviews each submission. Store installations receive approved updates
through Chrome. Unpacked installations still require manual updates.
