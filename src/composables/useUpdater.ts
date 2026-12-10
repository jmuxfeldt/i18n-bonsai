import { isTauri } from '@tauri-apps/api/core'
import { ask, message } from '@tauri-apps/plugin-dialog'
import { check, type Update } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'

/** Checks for a new release on launch; prompts to install and relaunch. */
export async function checkForUpdate() {
  if (!isTauri() || import.meta.env.DEV) return

  let update: Update | null
  try {
    update = await check()
  } catch (e) {
    // Offline or endpoint unavailable: stay silent on launch.
    console.error('Update check failed:', e)
    return
  }
  if (!update) return

  const notes = update.body ? `\n\n${update.body}` : ''
  const confirmed = await ask(
    `Version ${update.version} is available (you have ${update.currentVersion}).${notes}\n\nDownload and install now?`,
    { title: 'Update available', kind: 'info', okLabel: 'Update', cancelLabel: 'Later' },
  )
  if (!confirmed) return

  try {
    await update.downloadAndInstall()
    await relaunch()
  } catch (e) {
    console.error('Update install failed:', e)
    await message(`Update failed: ${e}`, { title: 'Update', kind: 'error' })
  }
}
