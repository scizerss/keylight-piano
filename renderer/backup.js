import { countText, language, listText, tr } from './i18n.js'
import { BackupError, EXTENSION, RESTORE_CANCEL, RESTORE_KEEP_BOTH, RESTORE_REPLACE, backupRestoreRevision, createBackup, createProgressOnlyBackup, restoreBackup } from './backup-format.js'
import { downloadFile } from './download.js'
import { holdPage } from './page-hold.js'
import { SHARE_LIMIT_BYTES } from './export-limit.js'
import { COURSE, isItemDone, ownGet, parseProgress, placedAt } from './course/index.js'
export { BackupError, MAGIC, VERSION, EXTENSION, createBackup, createProgressOnlyBackup, backupSize, RECORDINGS_TOO_LARGE, RECORDINGS_LEFT_OUT, readBackup, restoreBackup, planRestore, copySongId, mergedStorageValue, RESTORE_REPLACE, RESTORE_KEEP_BOTH, RESTORE_CANCEL } from './backup-format.js'

const songsText = (count) => countText(count, '{0} song', '{0} songs')

// The plain question for a page with no dialog support (and the older confirm() form): replace or cancel only.
export const restorePrompt = (plan) => promptText(plan.created, plan.songs.length, Object.keys(plan.storage).length)
const promptText = (created, songCount, keyCount) => tr('Restore the backup from {0}?\n\n', new Date(created).toLocaleString(language)) +
  tr('{0} and {1} saved settings and progress entries are added. ', songsText(songCount), keyCount) +
  tr('Songs and entries with the same identity are replaced; everything else you have stays. Recordings already on this device are kept when the backup has none.')

// ----- the restore question: replace, keep both, or cancel -----
const clipTitle = (title) => (title.length > 40 ? title.slice(0, 39) + '\u2026' : title)
const titles = (items, max = 3, total = items.length) => items.slice(0, max).map((item) => clipTitle(item.title)).join(', ') + (total > Math.min(max, items.length) ? tr(' and {0} more', total - Math.min(max, items.length)) : '')

/** The sentences the restore dialog shows for a planRestore() summary: { lead, lines: [...], recordings, explain } (explain: only when a choice matters). */
export function restoreText(summary) {
  const lines = []
  const { added, replaced, storageChanged } = summary
  if (added.length) lines.push(tr('{0} not on this device will be added.', songsText(added.length)))
  if (replaced.length) lines.push(countText(replaced.length, '{0} song differs from the copy on this device ({1}).', '{0} songs differ from the copy on this device ({1}).', titles(replaced)))
  const newer = replaced.filter((song) => song.localNewer)
  const recordings = replaced.filter((song) => song.recordingChanged)
  if (recordings.length) lines.push(tr('Choose Keep both to save both recordings of {0}.', titles(recordings)))
  if (newer.length) lines.push(tr('Edited on this device after the backup was made: {0}.', titles(newer)))
  if (storageChanged.length) lines.push(countText(storageChanged.length, '{0} progress or settings entry differs from this device.', '{0} progress or settings entries differ from this device.'))
  if (summary.progressNewer) lines.push(tr('You have practised on this device since this backup was made.'))
  return {
    lead: tr('Backup from {0}: {1} and {2} saved settings and progress entries.', new Date(summary.created).toLocaleString(language), songsText(summary.songCount), summary.keyCount),
    lines,
    recordings: summary.audioKept > 0 || replaced.length > 0 ? tr('Recordings already on this device are kept when the backup has none.') : '',
    explain: summary.conflicts > 0
      ? tr('Replace with backup uses the backup’s version. Keep both adds the backup’s different songs as copies and keeps the better score of each pair.') : ''
  }
}

/**
 * chooseRestore(summary) -> Promise<'replace' | 'keep-both' | 'cancel'>: a modal dialog (a <dialog> opened with showModal, so the page behind is
 * inert and Escape cancels) with the counts and the choice. When nothing here differs there is nothing to choose: Restore or Cancel.
 * A page without <dialog> falls back to confirm(): replace or cancel. Focus starts on Cancel and goes back to where it was.
 */
export function chooseRestore(summary) {
  if (typeof document === 'undefined' || !document.body || typeof HTMLDialogElement === 'undefined') {
    return Promise.resolve(confirm(promptText(summary.created, summary.songCount, summary.keyCount)) ? RESTORE_REPLACE : RESTORE_CANCEL)
  }
  const text = restoreText(summary)
  const make = (tag, className, content) => Object.assign(document.createElement(tag), { className, textContent: content })
  return new Promise((resolve) => {
    const back = document.activeElement
    let answer = RESTORE_CANCEL
    const dialog = make('dialog', 'support-dialog confirm-dialog restore-dialog')
    const title = make('h2', '', tr('Restore this backup?')); title.id = 'restoreDialogTitle'
    title.tabIndex = -1
    const body = document.createElement('div'); body.id = 'restoreDialogText'
    body.append(make('p', 'restore-lead', text.lead))
    if (text.lines.length) {
      const list = make('ul', 'restore-list')
      for (const line of text.lines) list.append(make('li', '', line))
      body.append(list)
    }
    if (text.recordings) body.append(make('p', 'restore-note', text.recordings))
    if (text.explain) body.append(make('p', 'restore-note', text.explain))
    dialog.setAttribute('aria-labelledby', title.id)
    dialog.setAttribute('aria-describedby', body.id)
    const actions = make('div', 'support-actions')
    const button = (className, label, value) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className, textContent: label })
      b.onclick = () => { answer = value; dialog.close() }
      return b
    }
    const cancel = button('primary', tr('Cancel'), RESTORE_CANCEL)
    const buttons = [cancel]
    if (summary.conflicts > 0) buttons.push(button('ghost', tr('Keep both'), RESTORE_KEEP_BOTH), button('ghost danger', tr('Replace with backup'), RESTORE_REPLACE))
    else buttons.push(button('ghost', tr('Restore'), RESTORE_REPLACE))
    actions.append(...buttons)
    dialog.append(title, body, actions)
    // Tab stays inside the dialog (showModal already makes the rest of the page inert; this keeps the loop closed in every webview)
    dialog.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return
      const first = buttons[0], last = buttons[buttons.length - 1]
      if (!buttons.includes(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); return }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    })
    dialog.addEventListener('close', () => {
      dialog.remove()
      resolve(answer)
      // after the caller's own re-enabling of the Restore button, so focus can land on it
      setTimeout(() => { if (back && back !== document.body && back.isConnected && typeof back.focus === 'function') back.focus() }, 0)
    }, { once: true })
    document.body.append(dialog)
    dialog.showModal()
    cancel.focus()
  })
}

// ----- automatic backup (iPhone and iPad) -----
// ios-host.js calls runAutoBackup when the page goes hidden. It makes a "progress only" backup (songs' notes, progress and settings, no
// recordings) and hands it to the Swift host in chunks, which keeps it in the app's Documents folder (the Files app shows it as
// "Keylight", AutoBackup.swift), at most once every 6 hours. The time is kept under a key that does not start with "lumi.", so it
// never travels inside a backup. Nothing is asked or shown; the caller drops errors.
export const AUTO_BACKUP_KEY = 'keylight.autoBackupAt'
// When something could not be included the backup is not sent at all (the last good file stays), and what was left out is kept here
// (not a lumi.* key, so it never travels inside a backup): { at, songs, settings, skipped: [{ kind, title, reason }] (at most 10) }. A clean save removes it.
export const AUTO_BACKUP_ISSUE_KEY = 'keylight.autoBackupIssue'
const ISSUE_ITEMS = 10
export function readAutoBackupIssue(storage) {
  let issue
  try { issue = JSON.parse(storage.getItem(AUTO_BACKUP_ISSUE_KEY)) } catch { return null }
  if (!issue || typeof issue !== 'object' || !Array.isArray(issue.skipped) || !Number.isSafeInteger(issue.songs) || !Number.isSafeInteger(issue.settings)) return null
  if (issue.songs + issue.settings < 1) return null
  return { at: Number(issue.at) || 0, songs: issue.songs, settings: issue.settings,
    skipped: issue.skipped.filter((s) => s && typeof s.title === 'string').slice(0, ISSUE_ITEMS).map((s) => ({ kind: s.kind === 'setting' ? 'setting' : 'song', title: s.title.slice(0, 80), reason: String(s.reason || '').slice(0, 200) })) }
}
/** The line Settings shows: what was left out and that the last good backup is kept. */
export function autoBackupIssueText(issue) {
  const what = []
  if (issue.songs) what.push(songsText(issue.songs))
  if (issue.settings) what.push(countText(issue.settings, '{0} saved setting', '{0} saved settings'))
  const named = issue.skipped.filter((s) => s.kind === 'song')
  const names = named.length ? ` (${titles(named, 2, Math.max(issue.songs, named.length))})` : ''
  return tr('Automatic backup paused: {0} could not be included{1}. Your last good backup is kept.', listText(what), names)
}
export const AUTO_BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000
export const AUTO_BACKUP_MAX_BYTES = 64 * 1024 * 1024     // AutoBackup.swift / BridgeMessage.maxAutoBackup refuse more
const AUTO_BACKUP_CHUNK = 32768
// settings and bookkeeping that say nothing about use: a page with only these has no progress worth saving (a fresh install
// must not push a good backup out of the Files folder)
const IDLE_KEYS = /^lumi\.(onboarded|settings|libview|libfilter|libsort|audioSafeBuffer|support|supportOfferSeen|courseOrder|betaNoticeSeen|importNotice\..*|jam\.draft)$/
function hasCourseProgress(raw) {
  const progress = parseProgress(raw)
  if (Object.values(progress.exams).some((exam) => exam.passed) || progress.unlocked.some((level) => level > 1) || placedAt(progress) > 1) return true
  return COURSE.levels.some((level) => [...level.lessons, ...(level.exam ? [level.exam] : [])].some((owner) =>
    owner.items.some((item) => isItemDone(item, ownGet(ownGet(progress.lessons, owner.id), item.id), owner.pass?.minStars || 0))))
}
const hasProgress = (songs, storage) => {
  if (songs.length) return true
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key === 'lumi.course') {
      if (hasCourseProgress(storage.getItem(key))) return true
    } else if (key != null && key.startsWith('lumi.') && !IDLE_KEYS.test(key)) return true
  }
  return false
}

/**
 * runAutoBackup({ listSongs, storage, request, now? }) -> 'saved' | 'skipped' (saved less than 6 hours ago) | 'nothing' (no progress yet)
 *   | 'partial' (a song or setting could not be included: nothing is sent, so the last good backup in the Files folder stays, and the
 *   time is not moved, so the next hide tries again; AUTO_BACKUP_ISSUE_KEY says what was left out).
 * request(op, params) is nativeRequest. Throws when the host refuses or the backup cannot be made; the time is only kept after a save.
 */
export async function runAutoBackup({ listSongs, storage, request, now = new Date() }) {
  const revision = backupRestoreRevision()
  if (revision === null) return 'skipped'
  const restoreStarted = () => backupRestoreRevision() !== revision
  const last = Number(storage.getItem(AUTO_BACKUP_KEY))
  if (last > 0 && last <= now.getTime() && now.getTime() - last < AUTO_BACKUP_INTERVAL_MS) return 'skipped'   // a time in the future (clock set back) counts as due
  const songs = await listSongs()
  if (restoreStarted()) return 'skipped'
  if (!hasProgress(songs, storage)) return 'nothing'
  const { blob, skipped } = await createProgressOnlyBackup({ songs, storage, now, maxBytes: AUTO_BACKUP_MAX_BYTES })
  if (restoreStarted()) return 'skipped'
  // a song left out pauses the automatic backup (the last good file keeps it); a damaged setting alone does not, or one stale value
  // would stop every later backup: it is left out and the rest is saved
  const songsLeft = skipped.filter((s) => s.kind !== 'setting').length
  if (songsLeft) {
    const issue = { at: now.getTime(), songs: songsLeft, settings: skipped.length - songsLeft,
      skipped: skipped.slice(0, ISSUE_ITEMS).map((s) => ({ kind: s.kind === 'setting' ? 'setting' : 'song', title: String(s.title).slice(0, 80), reason: String(s.reason).slice(0, 200) })) }
    try { storage.setItem(AUTO_BACKUP_ISSUE_KEY, JSON.stringify(issue)) } catch (_e) { /* the warning is a courtesy; the backup stays paused either way */ }
    return 'partial'
  }
  const token = await request('autoBackupBegin', { size: blob.size })
  try {
    for (let offset = 0; offset < blob.size; offset += AUTO_BACKUP_CHUNK) {
      if (restoreStarted()) break
      const bytes = new Uint8Array(await blob.slice(offset, offset + AUTO_BACKUP_CHUNK).arrayBuffer())
      let binary = ''
      for (const byte of bytes) binary += String.fromCharCode(byte)
      await request('autoBackupChunk', { token, data: btoa(binary) })
    }
    if (restoreStarted()) {
      await request('autoBackupAbort', { token }).catch(() => {})
      return 'skipped'
    }
    await request('autoBackupFinish', { token })
  } catch (error) {
    await request('autoBackupAbort', { token }).catch(() => {})
    throw error
  }
  try { storage.setItem(AUTO_BACKUP_KEY, String(now.getTime())) } catch (_e) { /* the next time the page is hidden saves again */ }
  try { storage.removeItem(AUTO_BACKUP_ISSUE_KEY) } catch (_e) { /* a stale warning goes at the next clean save */ }
  return 'saved'
}
export function downloadBackup({ blob, name }) { downloadFile(blob, name) }

// The biggest file the phone can hand on: the iPhone/iPad share sheet, and what Android's host saves at once (HostTools.swift, host-bootstrap.js).
// Past it the recordings stay out and the notice says so. The desktop has no limit.
export const manualBackupMaxBytes = ({ IS_IOS = false, IS_ANDROID = false } = {}) => (IS_IOS || IS_ANDROID ? SHARE_LIMIT_BYTES : Infinity)

export function mountBackupControls(container, { listSongs, saveSongs, storage, notice, onRestored, choose = chooseRestore }) {
  const make = (text) => Object.assign(document.createElement('button'), { type: 'button', className: 'ghost', textContent: text })
  const backup = make(tr('Back up songs and progress'))
  const restore = make(tr('Restore a backup'))
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: EXTENSION, hidden: true })
  // a warning row while the automatic backup is paused because something could not be included (runAutoBackup)
  const warning = Object.assign(document.createElement('div'), { className: 'backup-issue', hidden: true })
  warning.setAttribute('role', 'status')
  const warningText = document.createElement('p')
  const backupNow = make(tr('Back up now'))
  warning.append(warningText, backupNow)
  const showIssue = () => {
    const issue = readAutoBackupIssue(storage)
    warning.hidden = !issue
    warningText.textContent = issue ? autoBackupIssueText(issue) : ''
  }
  let busy = false
  const buttons = [backup, restore, backupNow]
  const run = async (action, origin = restore) => {
    if (busy) return
    busy = true
    for (const b of buttons) b.disabled = true
    try { await holdPage(action) } catch (error) {
      if (!(error instanceof Error)) throw error
      notice(error instanceof BackupError ? error.message : tr('That did not work: {0}', error.message))
    } finally {
      busy = false
      for (const b of buttons) b.disabled = false
      // a dialog that closed while these were disabled could not hand focus back: Restore takes it
      if (typeof document !== 'undefined' && (!document.activeElement || document.activeElement === document.body) && origin.isConnected && !origin.hidden) origin.focus()
    }
  }
  const manual = (event) => run(async () => {
    // the phone apps hand on at most SHARE_LIMIT_BYTES: past that the recordings stay out, and the notice says so
    const platform = await import('./platform.js')     // read when used: the page's platform, not at load (the unit tests have no page)
    const result = await createBackup({ songs: await listSongs(), storage, maxBytes: manualBackupMaxBytes(platform) })
    downloadBackup(result)
    notice(tr('Backup download requested: {0} with your settings and progress', songsText(result.songs)) +
      (result.skipped.length ? tr('. Left out: {0}', result.skipped.map((song) => `${song.title} (${song.reason})`).join('; ')) : '') +
      (result.notice ? `. ${result.notice}` : ''))
  }, event && buttons.includes(event.currentTarget) ? event.currentTarget : backup)
  backup.onclick = manual
  backupNow.onclick = manual
  restore.onclick = () => input.click()
  input.onchange = () => run(async () => {
    const file = input.files && input.files[0]
    input.value = ''
    if (!file) return
    const result = await restoreBackup(file, { saveSongs, listSongs, storage, choose })
    if (result.restored) {
      notice(result.songs ? tr('Restored {0} and your settings and progress', songsText(result.songs)) : tr('Restored your settings and progress'))
      onRestored(result)
    }
  })
  container.append(warning, backup, restore, input)
  showIssue()
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') showIssue() })
  return { backup, restore, backupNow, warning, showIssue }
}
