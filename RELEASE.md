# LinkUp release checklist (frontend + Android)

Status as of 28 Dec 2026: **not yet submittable to Google Play.** The
production-safe defaults below are in place, but the items marked
**BLOCKER** still need a human decision/action (HTTPS backend, Capacitor/SDK
upgrade, upload key, Play Console account). Nothing in this repo creates
keys, spends money, deploys, or publishes.

## Production-safe defaults now in the repo

- `capacitor.config.ts`: `server.androidScheme: "https"` — the packaged
  WebView is an HTTPS origin, so API/WebSocket calls must be HTTPS/WSS.
- `android/app/src/main/AndroidManifest.xml`:
  `android:usesCleartextTraffic="false"` plus
  `android:networkSecurityConfig="@xml/network_security_config"`.
- `android/app/src/main/res/xml/network_security_config.xml`: cleartext
  blocked for all hosts, system trust anchors only, **no domain exception**
  (no production domain has been chosen; do not invent one here).
- Release build: R8 minify + resource shrinking on, keep rules for the
  Capacitor bridge and the app's `LinkUpSettingsPlugin` in
  `android/app/proguard-rules.pro`.
- Version and signing are driven by environment/Gradle properties (below);
  no keystore or password lives in the repo, and `*.jks`/`*.keystore` are
  git-ignored under `android/`.
- CI (`.github/workflows/ci.yml`) runs `npm ci`, lint, unit tests and a
  production build on every push/PR. It never deploys or publishes.

## Required values (names only — never commit the values)

Frontend build time (baked into the bundle by Vite):

| Name | Required value |
|---|---|
| `VITE_API_BASE_URL` | **BLOCKER:** the real production API origin, `https://…` only. Without it the app falls back to a localhost default and the packaged app cannot work. CI uses the placeholder `https://api.example.invalid`. |

Note: older docs mention `VITE_API_HOST`; the code reads
`VITE_API_BASE_URL`. Use only `VITE_API_BASE_URL` until the docs/code are
aligned.

Android release build (environment variables, or the matching Gradle
properties via `-P…` or `~/.gradle/gradle.properties` — never a repo file):

| Environment variable | Gradle property | Default / notes |
|---|---|---|
| `LINKUP_VERSION_CODE` | `linkupVersionCode` | Default `2`. Must increase for every Play upload. |
| `LINKUP_VERSION_NAME` | `linkupVersionName` | Default `1.0.1`. User-visible version string. |
| `LINKUP_UPLOAD_STORE_FILE` | `linkupUploadStoreFile` | Path to the upload keystore, outside the repo. |
| `LINKUP_UPLOAD_STORE_PASSWORD` | `linkupUploadStorePassword` | Keystore password. |
| `LINKUP_UPLOAD_KEY_ALIAS` | `linkupUploadKeyAlias` | Upload key alias. |
| `LINKUP_UPLOAD_KEY_PASSWORD` | `linkupUploadKeyPassword` | Key password. |

Signing behaviour: all four upload values present → release is signed with
that upload key; none present → release builds unsigned (local checks only,
not uploadable); only some present → the build fails fast with an explicit
error instead of silently producing an unsigned artifact.

## Android SDK / Capacitor upgrade path — BLOCKER for Play

Pinned toolchain: Capacitor 5.6.0 (plugins 5.0.x–5.1.x), Android Gradle
Plugin 8.0.0, Gradle 8.0.2. Every installed Capacitor plugin defaults to
compile/target SDK 33, and AGP 8.0 predates SDK 34 support, so
`android/variables.gradle` stays at compile/target **33** — the highest SDK
this toolchain safely supports. Raising it to 34/35 in isolation would be
unsupported by AGP/plugins and is not done.

Target 33 is below current Google Play target-API requirements, so before
any Play submission (even internal testing for a new app, check the current
requirement in Play Console):

1. Upgrade Capacitor core/CLI/Android and every `@capacitor/*` plugin to a
   current major together (`npm install @capacitor/...@latest` per the
   Capacitor upgrade guide for each major step; do not skip majors blindly).
2. Let the upgrade move AGP/Gradle/AndroidX versions with it
   (`npx cap sync android`), then set `compileSdkVersion` /
   `targetSdkVersion` in `android/variables.gradle` to that Capacitor
   version's defaults (34 for Capacitor 6, 35 for Capacitor 7, or whatever
   is current at upgrade time).
3. Re-check behaviour changes for the new target SDK (notifications,
   photo picker/permissions, foreground services, edge-to-edge) and the
   ProGuard keep rules, then smoke-test a **minified** release build on a
   real device.
4. Only then create the internal-testing AAB (below).

## Building a release AAB (after the blockers above)

```bash
# 1. Production web bundle with the real HTTPS API origin
VITE_API_BASE_URL=https://<production-api-origin> npm run build

# 2. Sync web assets + config into the Android project
npx cap sync android

# 3. Signed release bundle (upload-key values from your environment)
export LINKUP_VERSION_CODE=<next integer>
export LINKUP_VERSION_NAME=<x.y.z>
export LINKUP_UPLOAD_STORE_FILE=/path/outside/repo/upload-keystore.jks
export LINKUP_UPLOAD_STORE_PASSWORD=…   # from your password manager
export LINKUP_UPLOAD_KEY_ALIAS=…
export LINKUP_UPLOAD_KEY_PASSWORD=…
cd android && ./gradlew bundleRelease
# Output: android/app/build/outputs/bundle/release/app-release.aab
```

Verify before upload: install the release build (or the internal-testing
build) on a real device and walk signup → email verify → onboarding →
discovery → connection → chat (REST + WebSocket over HTTPS/WSS) →
notifications → photo upload → report/block → account deletion. Confirm no
cleartext/localhost traffic and that the `LinkUpSettings` share/clipboard
actions still work in the minified build.

## Play App Signing + internal testing (manual steps, human only)

1. **Play Console account** (paid, human decision — not done by automation):
   create/verify the developer account and the app entry for
   `com.linkup.app`.
2. **Upload key:** generate one upload keystore yourself (Android Studio:
   Build → Generate Signed App Bundle → create new keystore), store it
   outside this repo with an offline backup, and keep its passwords in a
   password manager. Losing it is recoverable only via Play support.
3. **Enrol in Play App Signing** when creating the first release: let Google
   generate/hold the app signing key and register your keystore as the
   *upload* key. Never upload an unsigned or debug-signed bundle.
4. Complete the store listing, privacy policy URL, data-safety form,
   content rating, target audience (18+ dating/social — expect extra
   declarations), and app-access instructions for reviewers.
5. **Internal testing track first:** upload the signed AAB to internal
   testing, add tester emails, install via the opt-in link on real devices,
   and run the smoke checklist above. Fix and re-upload with a higher
   `LINKUP_VERSION_CODE` as needed.
6. Promote to closed testing (50–100 users) only after the other P0s from
   the launch audit are closed (AI disclosure/opt-in, 18+ guest policy,
   moderation operations, backend tests green in CI).

## Local development against a localhost backend

The shipped config blocks cleartext, so a debug build cannot call
`http://localhost:…` out of the box. That is intentional. For local
development only, on your own machine, you may temporarily:

- point the dev build at an HTTPS tunnel/staging API via
  `VITE_API_BASE_URL` (preferred — no config change), **or**
- add a **debug-only** network security config
  (`android/app/src/debug/res/xml/network_security_config.xml`) permitting
  cleartext for `localhost`/`10.0.2.2` only, and build the debug variant.

Never commit a cleartext exception into `src/main`, never flip
`usesCleartextTraffic` or `androidScheme` back for a release, and delete the
debug override before building anything you share. Note the phone's
`localhost` is not your computer's backend; use `10.0.2.2` (emulator) or a
LAN/tunnel address reachable from the device.

## CI

`.github/workflows/ci.yml` — on push/PR/manual dispatch: Node 22,
`npm ci`, `npm run lint`, `npm run test.unit -- --run`, and
`npm run build` with `VITE_API_BASE_URL=https://api.example.invalid`.
No secrets, no deploy, no publish, no signing. Android builds are not in CI
yet (no SDK/signing setup); add them only after the Capacitor/SDK upgrade,
with the upload key supplied from CI secrets at that point.
