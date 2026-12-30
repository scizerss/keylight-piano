import { countText, hostNotice, languageReady, tr } from './i18n.js'
import { holdPage, reloadAfterSave } from './page-hold.js'
// Bootstrap of the iPhone/iPad app, added to index.html by ios/scripts/bundle-renderer.sh (the desktop page never loads it):
// the MIDI shim, file exports through the share sheet, WebAudio recovery after interruptions, and a stand-in for the
// camera/device API that WKWebView leaves out on a custom-scheme page.
import { requestMIDIAccess, onNativeEvent, nativeRequest } from './ios-midi.js'
import { blockAudioResume } from './audio-recovery.js'
import { exportBlob } from './ios-export.js'
import { incomingMime } from './incoming-types.js'
import { SHARE_LIMIT_BYTES } from './export-limit.js'

Object.defineProperty(navigator, 'requestMIDIAccess', { value: requestMIDIAccess, configurable: true })

// downloads: <a download href=blob:...> goes to the share sheet (Save to Files, AirDrop, ...)
const blobs = new Map()
const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL)
URL.createObjectURL = (blob) => { const url = create(blob); blobs.set(url, blob); return url }
URL.revokeObjectURL = (url) => { blobs.delete(url); revoke(url) }
let exports = Promise.resolve()
function download(anchor) {
  const blob = blobs.get(anchor.href)
  if (!blob || !anchor.download) return false
  const name = anchor.download
  exports = holdPage(() => exports.then(() => exportBlob(blob, name)).catch((error) => {
    if (!(error instanceof Error)) throw error
    alert(tr('Export failed: {0}', hostNotice(error.message)))
  }))
  return true
}
const click = HTMLAnchorElement.prototype.click
HTMLAnchorElement.prototype.click = function () { if (!download(this)) click.call(this) }
document.addEventListener('click', (event) => {
  const anchor = event.target instanceof Element ? event.target.closest('a[download]') : null
  if (anchor && download(anchor)) event.preventDefault()
}, true)

// WebAudio: iOS suspends (or "interrupts") the context for a call, Siri, an alarm or a route change; the host says when to resume.
const contexts = new Set()
for (const name of ['AudioContext', 'webkitAudioContext']) {
  const Native = globalThis[name]
  if (!Native) continue
  globalThis[name] = class extends Native { constructor(...args) { super(...args); contexts.add(this) } }
}
let interrupted = false, interruption = 0
let activeSince = document.visibilityState === 'hidden' ? Infinity : performance.now()
document.addEventListener('visibilitychange', () => {
  activeSince = document.visibilityState === 'hidden' ? Infinity : performance.now()
})
const resume = (gesture = false) => {
  if (interrupted && (!gesture || performance.now() - activeSince <= 1000)) return
  const attempt = interruption
  for (const ctx of contexts) if (ctx.state !== 'running' && ctx.state !== 'closed') {
    ctx.resume().then(() => {
      if (gesture && ctx.state === 'running' && interruption === attempt) { interrupted = false; blockAudioResume(false) }
    }).catch(() => {})
  }
}
onNativeEvent((event) => {
  if (event?.kind !== 'audio') return
  if (event.state === 'interrupted') { interrupted = true; blockAudioResume(true); interruption++ }
  if (event.state === 'resumed') {
    interrupted = false
    blockAudioResume(event.shouldResume !== true)
    if (event.shouldResume === true) resume()
  }
  if (event.state === 'active') { interrupted = false; blockAudioResume(false); resume() }
})
// a touch is a user gesture: it also brings back a context that was interrupted while the page was in front
document.addEventListener('pointerdown', () => resume(true), { capture: true, passive: true })

// An insecure (custom scheme) page has no navigator.mediaDevices; the renderer only lists outputs and asks for the camera there.
if (!navigator.mediaDevices) {
  const stub = new EventTarget()
  stub.enumerateDevices = async () => []
  stub.getUserMedia = async () => { throw new DOMException(tr('Camera is not available in this build'), 'NotSupportedError') }
  Object.defineProperty(navigator, 'mediaDevices', { value: stub, configurable: true })
}

// Files opened in Keylight or shared to it (Files, Mail, Messages, AirDrop, other apps' share sheets). The host copies each one into
// its own temporary folder and tells the page with { kind: 'incoming', token, name, size }; the bytes are fetched from
// keylight-app://app/incoming/<token>, wrapped in a File and handed to window.keylightIncomingFile(file), which queues it and fires
// 'keylight-incoming-file' on window; incoming-file.js takes the queue (take()) and imports. A file that arrived before the page was
// ready is found with the incomingList request at start. The importer acknowledges each staged copy after saving or discarding it.
// A song or recording is at most 100 MB (IncomingStore.maxBytes in IncomingFiles.swift). A backup (BACKUP_EXTENSION below) may be as big as the
// biggest backup the app can share (SHARE_LIMIT_BYTES = IncomingStore.maxBackupBytes), so every backup it makes can be opened again.
const maxIncomingBytes = 100 * 1024 * 1024
const tooLarge = () => tr('This file is too large to add. The limit is 100 MB.')
const backupTooLarge = () => tr('This backup is too large to open. The limit is {0} MB.', Math.round(SHARE_LIMIT_BYTES / 1048576))
const isBackupName = (name) => String(name || '').toLowerCase().endsWith(BACKUP_EXTENSION)
const incomingLimit = (name) => (isBackupName(name) ? SHARE_LIMIT_BYTES : maxIncomingBytes)
const incomingTooLarge = (name) => (isBackupName(name) ? backupTooLarge() : tooLarge())
const incomingQueue = []
const incomingTokens = new WeakMap()
const incomingFile = (file) => { incomingQueue.push(file); window.dispatchEvent(new CustomEvent('keylight-incoming-file')) }
incomingFile.take = () => incomingQueue.splice(0)
incomingFile.token = (file) => incomingTokens.get(file)
incomingFile.importId = (file) => {
  const token = incomingTokens.get(file)
  return token === undefined ? undefined : 'imp-shared-' + token
}
incomingFile.acknowledge = (file) => holdPage(async () => {
  const token = incomingTokens.get(file)
  if (token === undefined) return
  await nativeRequest('incomingDone', { token })
  incomingTokens.delete(file)
  if (token === recoveredTake?.token) recoveredTake = null
})
Object.defineProperty(globalThis, 'keylightIncomingFile', { value: incomingFile, configurable: true })
const claimed = new Set()
function claimIncoming(info) {
  // A backup may arrive before the first lesson loads. Don't let it evaluate
  // the course module in English while the chosen language is still loading.
  return holdPage(() => languageReady.then(() => openIncoming(info)))
}
async function openIncoming(info) {
  if (info && info.error) { alert(hostNotice(String(info.error))); return }
  if (!info || typeof info.token !== 'string' || claimed.has(info.token)) return
  claimed.add(info.token)
  const discardOversize = async () => {
    alert(incomingTooLarge(info.name))
    await nativeRequest('incomingDone', { token: info.token })
  }
  try {
    const file = await readIncoming(info, discardOversize)
    if (!file) return
    if (isBackupName(file.name)) { await restoreIncomingBackup(file, info.token); return }
    incomingFile(file)
  } catch (error) {
    alert(tr('Could not open the file: {0}', error instanceof Error ? error.message : tr('unknown error')))
  }
}

async function readIncoming(info, discardOversize) {
  const limit = incomingLimit(info.name)
  if (info.size > limit) return await discardOversize()
  if (!Number.isSafeInteger(info.size) || info.size <= 0) throw new Error(tr('The file size could not be checked'))
  const response = await fetch(new URL('/incoming/' + encodeURIComponent(info.token), location.href))
  if (response.status === 413 || Number(response.headers?.get('Content-Length')) > limit) return await discardOversize()
  if (!response.ok) throw new Error(tr('The file could not be opened'))
  const blob = await response.blob()
  if (blob.size > limit) return await discardOversize()
  const name = String(info.name || 'song')
  const file = new File([blob], name, { type: incomingMime(name) })
  incomingTokens.set(file, info.token)
  return file
}

// Only the unfinished native take present at launch can be saved after
// leaving the beta. A shared file, a copied name or an import option cannot
// claim that exception. A failed save keeps the same take available to retry.
let recoveredTake = null
incomingFile.isPendingTake = (info) => !!recoveredTake && info === recoveredTake
incomingFile.isRecoveredTake = (file) => !!recoveredTake && incomingTokens.get(file) === recoveredTake.token
incomingFile.readRecording = (info) => holdPage(() => readIncoming(info, async () => { throw new Error(tooLarge()) }))
incomingFile.recoverRecording = holdPage(() => languageReady.then(() => nativeRequest('incomingList')).then((list) => {
  let recording
  if (Array.isArray(list)) for (const info of list) {
    if (!info?.recording) claimIncoming(info)
    else if (!recording && typeof info.token === 'string' && info.token) recording = info
    else if (typeof info.token === 'string') void holdPage(() => nativeRequest('incomingDone', { token: info.token })).catch(() => {})   // one recovered recording at most
  }
  recoveredTake = recording || null
  return recording
}).catch(() => {}))

// The backup files' extension (EXTENSION in backup-format.js; scripts/test-backup.js checks they agree). backup.js is loaded only when
// needed, so a fault there can never stop the MIDI and audio code above.
const BACKUP_EXTENSION = '.keylightbackup'
// A Keylight backup opened from the Files app, Mail or AirDrop ("Open in Keylight"): asks, restores, then reloads the page as the
// Restore button in Settings does. The host's copy is released either way, and released BEFORE the success alert and the reload:
// the reload would otherwise cut the incomingDone request off and leave the staged backup to be offered again at the next start.
async function restoreIncomingBackup(file, token) {
  let message = '', restored = false
  try {
    const { restoreBackup, BackupError, chooseRestore } = await import('./backup.js')
    const { saveImportedBatch, listImported } = await import('./importer.js')
    try {
      // the same dialog as Settings > Restore a backup: replace with the backup, keep both, or cancel
      const result = await restoreBackup(file, { saveSongs: saveImportedBatch, listSongs: listImported, storage: localStorage, choose: chooseRestore })
      if (result.restored) {
        restored = true
        message = result.songs ? tr('Restored {0} and your settings and progress', countText(result.songs, '{0} song', '{0} songs')) : tr('Restored your settings and progress')
      }
    } catch (error) {
      if (!(error instanceof Error)) throw error
      message = error instanceof BackupError ? error.message : tr('That did not work: {0}', error.message)
    }
  } finally {
    await nativeRequest('incomingDone', { token }).catch(() => {})     // cancel, error and success all end here, first
    incomingTokens.delete(file)
    if (token === recoveredTake?.token) recoveredTake = null
  }
  if (message) alert(message)
  if (restored) reloadAfterSave()
}
onNativeEvent((event) => { if (event && event.kind === 'incoming') claimIncoming(event) })

// Automatic backup: when the page goes hidden (the app is left, the screen locks) a "progress only" backup goes to the host, which
// keeps it in the Documents folder the Files app shows as "Keylight" (AutoBackup.swift); at most once every 6 hours (backup.js).
// Nothing is shown. A failure is only logged by the host (the local diagnostics list).
let autoBackupRunning = false
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden' || autoBackupRunning) return
  autoBackupRunning = true
  void holdPage(() => languageReady.then(() => import('./backup.js'))
    .then(({ runAutoBackup }) => runAutoBackup({ listSongs: async () => (await import('./importer.js')).listImported(), storage: localStorage, request: nativeRequest }))
    .catch(() => {})
    .finally(() => { autoBackupRunning = false }))
})
