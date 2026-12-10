# Deploying a release

Releases are built by GitHub Actions (Windows, Linux) and locally (macOS Apple Silicon), then published together. The app updates itself on launch via `tauri-plugin-updater`, reading `latest.json` from the latest GitHub release.

## One-time setup

1. Generate a signing key (keep the private key safe; losing it means installed apps can no longer be updated):
   ```bash
   npx tauri signer generate -w ~/.tauri/bonsai.key
   ```
2. Put the contents of `~/.tauri/bonsai.key.pub` into `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.
3. Add GitHub repo secrets `TAURI_SIGNING_PRIVATE_KEY` (contents of the `.key` file) and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Both must be passed as `env` to the `tauri-action` step in `.github/workflows/build-windows.yml`.
4. For macOS builds: `rustup target add aarch64-apple-darwin` and install the `gh` CLI (`gh auth login`).

## Release steps

1. Bump `version` in `package.json` (`tauri.conf.json` reads it from there).
2. Commit, then tag and push:
   ```bash
   git tag vX.Y.Z && git push origin vX.Y.Z
   ```
   CI builds Windows and Linux and creates a **draft** release with `latest.json`.
3. Wait for CI to finish (otherwise it may overwrite the macOS entries in `latest.json`).
4. Build and upload macOS locally:
   ```bash
   export TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/bonsai.key)"
   export TAURI_SIGNING_PRIVATE_KEY_PASSWORD="..."
   npm run release:mac
   ```
   This builds for Apple Silicon only, uploads the `.dmg` and updater tarball, and adds the `darwin-aarch64` entry to `latest.json`. Intel Macs are not supported.
5. Publish the draft:
   ```bash
   npm run release:publish
   ```

## Testing an update

Install a build of version N, publish N+1, then launch the installed N build. Updates are skipped in dev mode and in the browser.

## Notes

- Each update downloads the full app bundle; there are no delta or frontend-only updates.
- Linux updates only work for the AppImage build.
- The model list in Settings comes from `VITE_OPENAI_MODELS` in `.env`, baked in at build time.
