# Release checklist and updater signing

This document covers producing a signed Windows installer (NSIS) and the signed
updater artifacts (`latest.json` + per-platform signatures) that the Tauri v2
updater plugin verifies on the client.

## 1. Prerequisites

- Rust toolchain (`rustc`, `cargo`) installed.
- Tauri CLI available: `npx tauri --version`.
- Frontend already builds: `npm run build` succeeds.

## 2. Generate the updater signing key pair (do once)

SignSense uses Tauri's built-in minisign-based updater signatures. Generate a
key pair:

```sh
npx tauri signer generate
```

By default the secret key is written to `~/.tauri/signing-secret.key` and the
public key is printed to stdout. To write both keys to explicit files:

```sh
npx tauri signer generate --write-keys ./signing-secret.key
```

Options:
- `-p / --password <PASSWORD>` — encrypt the secret key with a password.
- `-w / --write-keys <path>` — write the key pair to `<path>` (secret) and
  `<path>.pub` (public) instead of the default location.
- `-f / --force` — overwrite an existing key.
- `--ci` — skip interactive prompts (useful in automation).

### ⚠️ Private key handling

- **Never commit the secret key** to git. Add `*.key`, `signing-secret.key*`,
  `~/.tauri/*` to your local exclusions / `.gitignore` if you generate keys
  inside the repo.
- Store the secret key in CI as the secret `TAURI_SIGNING_PRIVATE_KEY`.
- If you used `--password`, store the password in CI as
  `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
- The public key is **not** secret: it belongs in `src-tauri/tauri.conf.json`
  and ships with the app so clients can verify updates.

## 3. Configure the public key

Replace the placeholder in `src-tauri/tauri.conf.json`:

```json
"plugins": {
  "updater": {
    "pubkey": "untrusted comment: minisign public key: <hex>\n<base64>",
    "endpoints": [
      "https://github.com/Flynntaggart26/SignSense/releases/latest/download/latest.json"
    ],
    "windows": {
      "installMode": "passive"
    }
  }
}
```

The value must be the **full** public key text printed by `tauri signer generate`
(including the `untrusted comment: minisign public key: ...` header line).

`UPDATE_PUBKEY_PLACEHOLDER` must be replaced before building signed updater
artifacts; otherwise the client will reject the unsigned/signed mismatch.

## 4. Build the NSIS installer and signed updater artifacts

```sh
npm run tauri build
```

This runs `npm run build` (`beforeBuildCommand`), then builds release bundles.
Because `src-tauri/tauri.conf.json` sets:

```json
"bundle": {
  "active": true,
  "targets": ["nsis"],
  "createUpdaterArtifacts": true
}
```

the output under `src-tauri/target/release/bundle/nsis/` includes:

| Artifact | Purpose |
|----------|---------|
| `SignSense_<version>_x64-setup.exe` | NSIS installer for Windows |
| `SignSense_<version>_x64-setup.exe.sig` | minisign signature of the installer |
| `latest.json` | Static update manifest: `{version, notes, data: {platforms: {"windows-x86_64": {url, signature}}}}` |

The updater target string for the Windows x64 NSIS installer is
`windows-x86_64`, which is what the client looks up in `latest.json`.

### Signing in CI

`tauri build` reads the secret key from the environment:

- `TAURI_SIGNING_PRIVATE_KEY` — the minisign secret key content (required to
  produce `.sig` / `latest.json` artifacts).
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — password, if the key was generated with
  `--password`.

Without these variables the build still produces the installer, but **no signed
updater artifacts** are emitted, so in-app updates will fail signature
verification. This is expected for local builds; CI must supply the secret.

## 5. Publish to GitHub Releases

The updater endpoint configured in `tauri.conf.json` is:

```
https://github.com/Flynntaggart26/SignSense/releases/latest/download/latest.json
```

Create a GitHub Release (or use the `latest` release) and upload:

1. `latest.json` → `latest.json`
2. `SignSense_<version>_x64-setup.exe` → the installer file name
3. `SignSense_<version>_x64-setup.exe.sig` → the signature file name

The `url` fields inside `latest.json` must point at the uploaded installer
(absolute `https://...` URLs). The client fetches `latest.json`, looks up the
`windows-x86_64` entry, downloads the installer, and verifies it against the
embedded signature using the configured public key.

## 6. Version sync

Keep all four version fields in sync for every release:

- `package.json` → `"version"`
- `src-tauri/tauri.conf.json` → `"version"`
- `src-tauri/Cargo.toml` → `[package] version`
- `src-tauri/Cargo.lock` → `name = "app"` version block

These are asserted by `tests/release-config.test.ts`.

## 7. NSIS installer checklist

- [ ] `npm ci` and `npm test` pass on the release commit.
- [ ] `npm run build` succeeds and the size report is within budget.
- [ ] `npm run test:production` (offline smoke suite) passes.
- [ ] Updater signing key generated and backed up off-device.
- [ ] `UPDATE_PUBKEY_PLACEHOLDER` replaced with the real public key.
- [ ] `npm run tauri build` produces `SignSense_1.0.0_x64-setup.exe`.
- [ ] `createUpdaterArtifacts: true` emitted `.sig` + `latest.json`.
- [ ] `TAURI_SIGNING_PRIVATE_KEY` (and password, if any) set in CI, never committed.
- [ ] `latest.json`, `.exe`, and `.sig` uploaded to the GitHub Release.
- [ ] Installed app checks for updates and reports up to date / offers the new version.

## 8. What is not validated in this checkout

- End-to-end signed updater flow (install → check for update → download → verify
  → install). This requires a real minisign key pair and CI secrets that stay
  with the maintainer; the committed config still contains
  `UPDATE_PUBKEY_PLACEHOLDER`.
- Installing the produced `.exe` on a clean Windows machine.

These require the user to generate a key (step 2), configure it (step 3), and
run the CI/build with the private key secret (step 4).
