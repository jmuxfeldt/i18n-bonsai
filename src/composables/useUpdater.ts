import { isTauri } from '@tauri-apps/api/core'
import { ask, message } from '@tauri-apps/plugin-dialog'
import { check, type Update } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'

/**
 * Checks for a new release; prompts to install and relaunch.
 * On launch it stays silent unless an update exists; with `manual` it also
 * reports "up to date" and check errors.
 */
export async function checkForUpdate({ manual = false } = {}) {
  if (!isTauri()) return
  if (import.meta.env.DEV) {
    if (manual) await message('Updates are disabled in dev mode.', { title: 'Update', kind: 'info' })
    return
  }

  let update: Update | null
  try {
    update = await check()
  } catch (e) {
    console.error('Update check failed:', e)
    if (manual) await message(`Update check failed: ${e}`, { title: 'Update', kind: 'error' })
    return
  }
  if (!update) {
    if (manual) await message('You are using the latest version.', { title: 'Update', kind: 'info' })
    return
  }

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
