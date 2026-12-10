// Uploads the local macOS build to the GitHub release for the current
// package.json version and adds the darwin entries (universal build) to latest.json.
// Run after `tauri build` and after CI has created the (draft) release.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REPO = 'jmuxfeldt/i18n-bonsai'
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const tag = `v${version}`
const bundleDir = 'src-tauri/target/universal-apple-darwin/release/bundle'

const gh = (...args) => execFileSync('gh', args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString()

const updaterBundle = readdirSync(join(bundleDir, 'macos')).find((f) => f.endsWith('.app.tar.gz'))
const dmg = existsSync(join(bundleDir, 'dmg')) && readdirSync(join(bundleDir, 'dmg')).find((f) => f.endsWith('.dmg'))
if (!updaterBundle) throw new Error('No .app.tar.gz found. Did the build run with createUpdaterArtifacts and signing keys set?')

// Asset names without spaces (GitHub rewrites spaces to dots).
const work = mkdtempSync(join(tmpdir(), 'bonsai-release-'))
const tarName = `i18n-Bonsai_${version}_universal.app.tar.gz`
copyFileSync(join(bundleDir, 'macos', updaterBundle), join(work, tarName))
const signature = readFileSync(join(bundleDir, 'macos', `${updaterBundle}.sig`), 'utf8').trim()

// Fetch the existing latest.json (written by CI) or start a new one.
let manifest = { version, notes: '', pub_date: new Date().toISOString(), platforms: {} }
try {
  gh('release', 'download', tag, '--repo', REPO, '--pattern', 'latest.json', '--dir', work, '--clobber')
  manifest = JSON.parse(readFileSync(join(work, 'latest.json'), 'utf8'))
} catch {
  console.warn('No latest.json on the release yet; creating a new one.')
}

const entry = { signature, url: `https://github.com/${REPO}/releases/download/${tag}/${tarName}` }
for (const arch of ['aarch64', 'x86_64']) {
  manifest.platforms[`darwin-${arch}`] = entry
  manifest.platforms[`darwin-${arch}-app`] = entry
}
writeFileSync(join(work, 'latest.json'), JSON.stringify(manifest, null, 2))

const assets = [join(work, tarName), join(work, 'latest.json')]
if (dmg) assets.push(join(bundleDir, 'dmg', dmg))
gh('release', 'upload', tag, '--repo', REPO, '--clobber', ...assets)
console.log(`Uploaded macOS assets and updated latest.json for ${tag}. Publish with: npm run release:publish`)
