# Desktop Release Readiness

> Step 358 — completed 2026-12-05

---

## Overview

APIHub Desktop is built with Tauri 2 (Rust + React/Vite). Bundle targets are configured for macOS (`.app`, `.dmg`), Windows (`.msi`, NSIS `.exe`), and Linux (`.deb`, `.rpm`, `.AppImage`).

---

## Release Configuration Review

### Application identity

| Field | Value | Assessment |
|---|---|---|
| `productName` | `APIHub` | ✅ |
| `version` | `1.0.0` | ✅ Initial release |
| `identifier` | `com.apihub.desktop` | ✅ Reverse-DNS format |
| `publisher` | `BrandoWeaver` | ✅ |

### Window defaults

| Setting | Value |
|---|---|
| Initial size | 1280 × 800 |
| Minimum size | 900 × 600 |
| Resizable | Yes |
| Centered on launch | Yes |

### Bundle targets (`tauri.conf.json`)

```json
["dmg", "app", "msi", "nsis", "deb", "rpm", "appimage"]
```

All seven target formats are declared. Each requires a platform-native build runner (see CI section).

### Content Security Policy

**Production (`tauri.conf.json`):**
```
default-src 'none';
script-src 'self';
style-src 'self' 'unsafe-inline';
connect-src https: wss:;
img-src 'self' data: blob:;
font-src 'self' data:;
object-src 'none';
base-uri 'self';
frame-ancestors 'none'
```

`connect-src` restricts outbound connections to `https:` and `wss:` only. No localhost origins are present in the production CSP.

**Dev override (`tauri.dev.conf.json`):**
Adds `http://localhost:*` and `ws://localhost:*` to `connect-src` only when running `npm run tauri:dev`. These do not appear in production bundles.

**Known limitation #5 is resolved.** ✅

### Capabilities

| Capability | Scope |
|---|---|
| `default.json` | All production builds — `core:default`, `opener`, `autostart`, `sql`, `updater` |
| `development.json` | Dev builds only — `core:webview:allow-open-devtools` |

The development capability is not referenced in `tauri.conf.json` — only in `tauri.dev.conf.json`. It cannot be activated in release builds.

---

## Updater Configuration

### Current state

The updater is configured with a real minisign public key and a placeholder endpoint:

```json
"updater": {
  "pubkey": "dW50cnVzdGVkIGNvbW1lbnQ...",
  "endpoints": [
    "https://releases.apihub.example.com/update/stable/{{target}}/{{arch}}/{{current_version}}"
  ]
}
```

The public key decodes as:
```
untrusted comment: minisign public key: E22DBD885FE1A782
RWSCp+FfiL0t4gj8Ka6AzGTON8zO61O+kU5K5EOTqKquKHB4mYORSfRB
```

This is the public half of the signing keypair. The matching private key is stored outside the repository (`~/.tauri/apihub-signing.key` or as a CI secret) and is covered by `.gitignore` (`*.key`) in both the repo root and `src-tauri/.gitignore`.

### Release blocker #6 — updater endpoint is a placeholder

The endpoint `releases.apihub.example.com` does not exist. OTA updates will fail silently until this is provisioned. Required server response format per Tauri 2 updater spec:

```json
{
  "version": "1.0.1",
  "notes": "Release notes",
  "pub_date": "2026-12-05T00:00:00Z",
  "platforms": {
    "darwin-aarch64": {
      "signature": "<minisign signature>",
      "url": "https://releases.apihub.example.com/artifacts/APIHub_1.0.1_aarch64.dmg"
    },
    "darwin-x86_64": { ... },
    "windows-x86_64": { ... },
    "linux-x86_64": { ... }
  }
}
```

**What is needed to resolve this blocker (Step 360):**
1. Host a server at the planned domain
2. Store each release's signed artifact URL and minisign `.sig` file
3. Configure the endpoint URL in `tauri.conf.json` to match the production domain
4. Store `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` as encrypted CI/CD secrets

### Three release channels

The update service (`src/services/app/update.service.ts`) supports three channels, each with its own endpoint path:

| Channel | Endpoint path |
|---|---|
| `stable` | `/update/stable/{{target}}/{{arch}}/{{current_version}}` |
| `beta` | `/update/beta/...` |
| `development` | `/update/development/...` |

The server routes by path prefix; the `X-Release-Channel` header is also sent for observability.

---

## Production API URL

The API base URL is a Vite compile-time variable (`VITE_API_URL`). It must be set in the CI environment before `tauri build` runs.

| File | Value |
|---|---|
| `apps/desktop/.env.example` | `https://your-api.example.com` (placeholder — replace with real domain) |
| `apps/desktop/.env` (dev, gitignored) | `http://localhost:5072` |
| Fallback in source | `http://localhost:8080` (three files: `api.ts`, `network.service.ts`, `AuthProvider.tsx`) |

**The fallback is intentionally `localhost:8080`** — if no env var is set at build time, the app points to a non-working address, making a misconfigured production build fail visibly rather than silently.

For the CI workflow (`desktop-build.yml`) the production URL is supplied via `secrets.VITE_API_URL`. Before first release, add this secret to the GitHub repository.

---

## Signing Requirements

### macOS code signing and notarization

Unsigned macOS builds can be run by users who explicitly override Gatekeeper, but are not suitable for public distribution without that friction.

**Required for public distribution:**

| Item | Detail |
|---|---|
| Certificate type | Apple Developer ID Application |
| Certificate source | Apple Developer Program (USD 99/year) |
| Tauri config | `bundle.macOS.signingIdentity` = certificate common name |
| Tauri config | `bundle.macOS.entitlements` = path to `.entitlements` file |
| CI secrets | `APPLE_CERTIFICATE` (base64-encoded `.p12`), `APPLE_CERTIFICATE_PASSWORD` |
| Notarization secrets | `APPLE_ID`, `APPLE_PASSWORD` (app-specific password), `APPLE_TEAM_ID` |

Tauri 2 handles notarization automatically when these secrets are present in the CI environment. The `tauri-action` GitHub Action passes them through.

**Minimum macOS version:** `10.15` (Catalina) — set in `bundle.macOS.minimumSystemVersion`.

### Windows code signing

| Item | Detail |
|---|---|
| Certificate type | Authenticode (EV or standard code-signing certificate) |
| Certificate source | DigiCert, Sectigo, or similar trusted CA |
| Digest algorithm | `sha256` (already configured in `bundle.windows.digestAlgorithm`) |
| WebView2 | `downloadBootstrapper` mode — downloads at install time; acceptable for initial release |

Without a code-signing certificate, Windows SmartScreen will display an "unknown publisher" warning on first launch.

### Linux package metadata

Linux bundles (`.deb`, `.rpm`, `.AppImage`) do not require a paid certificate. The `bundle.linux.appimage.bundleMediaFramework = true` setting ensures media codecs are included.

Signing for Linux is handled per-distribution package manager (GPG key for Debian/RPM repositories). AppImage can be signed but it is not required for end-user installation.

---

## Platform Build Matrix

| Platform | Runner | Outputs | Status |
|---|---|---|---|
| macOS (ARM64) | `macos-latest` | `.app`, `.dmg` | ✅ Verified locally (see below) |
| macOS (x86_64) | `macos-latest` | `.app`, `.dmg` | CI only (cross-compile) |
| Windows | `windows-latest` | `.msi`, `.exe` (NSIS) | CI only |
| Linux | `ubuntu-22.04` | `.deb`, `.rpm`, `.AppImage` | CI only |

A GitHub Actions workflow was created at `.github/workflows/desktop-build.yml`. It triggers on `desktop-v*` tags and via `workflow_dispatch` for manual channel-specific builds.

---

## Local macOS Build Verification

A local debug build was run (`tauri build --debug`) with `VITE_API_URL=https://your-api.example.com` to verify the full build chain. See build result below.

**Debug build** skips minisign artifact signing (no `TAURI_SIGNING_PRIVATE_KEY` needed) but exercises the full Rust compile + Vite bundle + macOS bundle path.

**Build result (exit 0):**
```
Finished 2 bundles at:
    .../target/debug/bundle/macos/APIHub.app  (52.83 MiB)
    .../target/debug/bundle/dmg/APIHub_1.0.0_aarch64.dmg  (12.94 MiB)
```

macOS ARM64 `.app` and `.dmg` confirmed producible.

---

## Secrets Inventory

| Secret | Location | Status |
|---|---|---|
| `TAURI_SIGNING_PRIVATE_KEY` | CI secret + `~/.tauri/apihub-signing.key` locally | Private key excluded from repo via `*.key` in `.gitignore` |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | CI secret | Not committed |
| `VITE_API_URL` | CI secret + local `.env` (gitignored) | `.env.example` has placeholder |
| Apple signing secrets | CI secret — not yet provisioned | Needed before public macOS release |
| Windows Authenticode cert | CI secret — not yet provisioned | Needed before public Windows release |

No secrets are baked into the Tauri bundle. `VITE_API_URL` is a compile-time Vite env variable that is set during CI build, not at runtime.

---

## Changes Made in This Step

| File | Change |
|---|---|
| `apps/desktop/.env.example` | Added `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` with documentation |
| `.github/workflows/desktop-build.yml` | New — multi-platform CI build matrix for macOS (ARM64 + x86_64), Windows, Linux |
| `.gitignore` | Added `*.key` and `*.key.pub` rules at repo root |
| `docs/desktop/desktop-known-limitations.md` | Closed items #5 (CSP localhost) and #12 (.env.example) |

---

## Remaining Blockers Before Public Release

| # | Item | Notes |
|---|---|---|
| 6 | Updater endpoint `releases.apihub.example.com` is a placeholder | Step 360 — requires production host |
| — | macOS code-signing not configured | Requires Apple Developer ID certificate |
| — | Windows Authenticode not configured | Requires paid code-signing certificate |
| — | `VITE_API_URL` CI secret not set | Set once production API domain is provisioned (Step 360) |
| — | Windows and Linux builds not yet produced | Need `windows-latest` and `ubuntu-22.04` CI runners |
