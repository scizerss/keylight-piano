// Run with node scripts/test-ios-incoming.js. renderer/ios-host.js against a fake host: a file opened in Keylight arrives as an
// 'incoming' event (or in the incomingList answer after a cold start), is fetched from /incoming/<token>, handed to
// window.keylightIncomingFile as a File, and the staged copy is released after the import outcome. Errors are shown once.
const assert = require('node:assert/strict')
const { test } = require('node:test')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

test('shared iOS files respect import outcomes, duplicate events and size limits', async () => {
  const log = [], alerts = [], fetched = []
  const tick = () => new Promise((resolve) => setImmediate(resolve))
  const maxBytes = 100 * 1024 * 1024
  const tooLarge = 'This file is too large to add. The limit is 100 MB.'
  globalThis.window = globalThis
  globalThis.location = { href: 'keylight-app://app/renderer/index.html?appVersion=1' }
  const listeners = new Map()
  let clock = 0
  globalThis.performance = { now: () => clock }
  globalThis.document = { visibilityState: 'visible', addEventListener: (event, listener) => listeners.set(event, listener) }
  globalThis.AudioContext = class {
    state = 'suspended'
    attempts = 0
    async resume() { this.attempts++; this.state = 'running' }
  }
  globalThis.HTMLAnchorElement = class {}
  globalThis.Element = class {}
  globalThis.alert = (m) => alerts.push(m)
  Object.defineProperty(globalThis, 'navigator', { value: { mediaDevices: {} }, configurable: true })
  const bus = new EventTarget()
  globalThis.addEventListener = bus.addEventListener.bind(bus)
  globalThis.removeEventListener = bus.removeEventListener.bind(bus)
  globalThis.dispatchEvent = bus.dispatchEvent.bind(bus)
  const realEvent = globalThis.addEventListener
  const captured = { token: 'tok-5', name: 'Recording.m4a', size: 2, recording: true }
  const extraRecording = { token: 'tok-6', name: 'Recording 2.m4a', size: 2, recording: true }
  const staged = { [captured.token]: { bytes: [4, 2] }, 'tok-aaaaaaaa-1': { bytes: [1, 2, 3] }, 'tok-bbbbbbbb-2': { bytes: [4, 5] }, 'tok-cccccccc-3': { bytes: [6] } }
  let oversizedBodyRead = false
  globalThis.fetch = async (url) => {
    const token = decodeURIComponent(new URL(String(url)).pathname.replace('/incoming/', ''))
    fetched.push(String(url))
    if (token === 'tok-header-4') {
      return { ok: true, headers: { get: () => String(maxBytes + 1) }, blob: async () => { oversizedBodyRead = true } }
    }
    if (token === 'tok-status-4') return { ok: false, status: 413 }
    if (token === 'tok-body-4') return { ok: true, blob: async () => ({ size: maxBytes + 1 }) }
    if (!staged[token]) return { ok: false }
    return { ok: true, blob: async () => new Blob([Uint8Array.from(staged[token].bytes)]) }
  }
  globalThis.KeylightNative = { postMessage(raw) {
    const m = JSON.parse(raw); log.push(m)
    const reply = m.op === 'incomingList' ? [{ token: 'tok-aaaaaaaa-1', name: 'Song.mp3', size: 3 }, { error: tooLarge }, captured, extraRecording] : true
    queueMicrotask(() => globalThis.__keylightNativeReceive({ id: m.id, result: reply }))
  } }
  await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'ios-host.js')).href)
  assert.equal(typeof globalThis.keylightIncomingFile, 'function')
  let fired = 0
  realEvent('keylight-incoming-file', () => fired++)
  await tick()
  // Cold start fetches and queues the listed file. It also shows a refusal that occurred before the page loaded.
  assert.deepEqual(log.filter((m) => m.op === 'incomingList').length, 1)
  const first = globalThis.keylightIncomingFile.take()
  assert.equal(first.length, 1); assert.equal(first[0].name, 'Song.mp3'); assert.equal(first[0].size, 3)
  assert.equal(globalThis.keylightIncomingFile.token(first[0]), 'tok-aaaaaaaa-1')
  assert.deepEqual(alerts, [tooLarge])
  alerts.length = 0
  const acknowledgements = () => log.filter((m) => m.op === 'incomingDone' && m.token !== extraRecording.token).map((m) => m.token)
  assert.deepEqual(acknowledgements(), [])
  assert.deepEqual(log.filter((m) => m.op === 'incomingDone').map((m) => m.token), [extraRecording.token], 'only one recording is recovered; the extra one is released at once')
  assert.equal(globalThis.keylightIncomingFile.take().length, 0)
  // Reading is complete, but the importer still owns the save promise.
  const { mountIncomingFile } = await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'incoming-file.js')).href)
  let finishSave
  let outcome = new Promise((resolve) => { finishSave = resolve })
  const handled = []
  const stop = mountIncomingFile({ handle: (file, { importId }) => { handled.push([file.name, importId]); return outcome } })
  globalThis.keylightIncomingFile(first[0])
  await tick()
  assert.deepEqual(handled, [['Song.mp3', 'imp-shared-tok-aaaaaaaa-1']])
  assert.deepEqual(acknowledgements(), [])
  finishSave('saved')
  await tick()
  assert.deepEqual(acknowledgements(), ['tok-aaaaaaaa-1'])
  assert.equal(globalThis.keylightIncomingFile.token(first[0]), undefined)
  stop()
  // a file arriving while the app runs; the same token twice is read once
  const event = { kind: 'incoming', token: 'tok-bbbbbbbb-2', name: 'Tune.mid', size: 2 }
  globalThis.__keylightNativeReceive(event); globalThis.__keylightNativeReceive(event)
  await tick()
  const second = globalThis.keylightIncomingFile.take()
  assert.equal(second.length, 1); assert.equal(second[0].name, 'Tune.mid')
  assert.equal(fetched.filter((u) => u.includes('tok-bbbbbbbb-2')).length, 1)
  assert.match(fetched[1], /^keylight-app:\/\/app\/incoming\/tok-bbbbbbbb-2$/)
  assert.ok(fired >= 1)   // the cold-start one may fire before this listener exists
  // A handled import with no confirmed save stays staged, even if its promise resolved.
  outcome = undefined
  const unmount = mountIncomingFile({ handle: () => outcome })
  globalThis.keylightIncomingFile(second[0])
  await tick()
  assert.deepEqual(acknowledgements(), ['tok-aaaaaaaa-1'])
  outcome = 'discarded'
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-cccccccc-3', name: 'Discard.mid', size: 1 })
  await tick()
  assert.deepEqual(acknowledgements(), ['tok-aaaaaaaa-1', 'tok-cccccccc-3'])
  unmount()
  // Refusals and failed reads show an error. No staged file is acknowledged on either path.
  globalThis.__keylightNativeReceive({ kind: 'incoming', error: 'Keylight can add audio, video, MIDI and MusicXML files' })
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-gone-0000-3', name: 'x.mp3', size: 1 })
  await tick()
  assert.equal(alerts.length, 2); assert.match(alerts[0], /audio, video, MIDI/); assert.match(alerts[1], /Could not open the file/)
  assert.deepEqual(acknowledgements(), ['tok-aaaaaaaa-1', 'tok-cccccccc-3'])
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-metadata-4', name: 'large.mov', size: maxBytes + 1 })
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-header-4', name: 'large.mov', size: 1 })
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-status-4', name: 'large.mov', size: 1 })
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-body-4', name: 'large.mov', size: 1 })
  await tick()
  assert.deepEqual(alerts.slice(2), [tooLarge, tooLarge, tooLarge, tooLarge])
  assert.deepEqual(acknowledgements().slice(2).sort(), ['tok-body-4', 'tok-header-4', 'tok-metadata-4', 'tok-status-4'])
  assert.ok(!fetched.some((url) => url.includes('tok-metadata-4')))
  assert.equal(oversizedBodyRead, false)
  // A backup has its own, larger limit (SHARE_LIMIT_BYTES, 256 MB; IncomingStore.maxBackupBytes): 100 MB + 1 is accepted for it and still refused for a song.
  const backupMax = 256 * 1024 * 1024
  const backupTooLarge = 'This backup is too large to open. The limit is 256 MB.'
  const baseFetch = globalThis.fetch
  const bigFetch = []
  globalThis.fetch = async (url) => {
    const token = decodeURIComponent(new URL(String(url)).pathname.replace('/incoming/', ''))
    if (token.startsWith('tok-bk-')) {
      bigFetch.push(token)
      if (token === 'tok-bk-header-3') return { ok: true, headers: { get: () => String(backupMax + 1) }, blob: async () => { oversizedBodyRead = true } }
      if (token === 'tok-bk-status-4') return { ok: false, status: 413 }
      if (token === 'tok-bk-body-5') return { ok: true, blob: async () => ({ size: backupMax + 1 }) }
      return { ok: true, blob: async () => new Blob([Uint8Array.from([1, 2, 3])]) }       // not a real backup: the restore refuses it in plain words
    }
    return baseFetch(url)
  }
  Object.defineProperty(globalThis, 'localStorage', { value: { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} }, configurable: true })
  alerts.length = 0
  const before = acknowledgements().length
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-bk-ok-1', name: 'Keylight Backup.keylightbackup', size: maxBytes + 1 })
  await tick(); await tick(); await tick()
  assert.ok(bigFetch.includes('tok-bk-ok-1'), 'a backup over 100 MB is read')
  assert.deepEqual(alerts, ['This is not a Keylight backup'], 'it reached the restore, not the size refusal')
  assert.deepEqual(acknowledgements().slice(before), ['tok-bk-ok-1'])
  alerts.length = 0
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-bk-meta-2', name: 'x.keylightbackup', size: backupMax + 1 })
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-bk-header-3', name: 'x.keylightbackup', size: 1 })
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-bk-status-4', name: 'x.keylightbackup', size: 1 })
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-bk-body-5', name: 'x.keylightbackup', size: 1 })
  await tick(); await tick()
  assert.deepEqual(alerts, [backupTooLarge, backupTooLarge, backupTooLarge, backupTooLarge], 'the error names the backup limit')
  assert.ok(!bigFetch.includes('tok-bk-meta-2'), 'a backup claiming more than the limit is never fetched')
  assert.deepEqual(acknowledgements().slice(before + 1).sort(), ['tok-bk-body-5', 'tok-bk-header-3', 'tok-bk-meta-2', 'tok-bk-status-4'])
  alerts.length = 0
  globalThis.__keylightNativeReceive({ kind: 'incoming', token: 'tok-song-big-6', name: 'Song.mid', size: maxBytes + 1 })
  await tick()
  assert.deepEqual(alerts, [tooLarge], 'a song is still limited to 100 MB')
  assert.equal(globalThis.keylightIncomingFile.take().length, 0)

  const incoming = globalThis.keylightIncomingFile
  assert.deepEqual(await incoming.recoverRecording, captured)
  assert.ok(!fetched.some((url) => url.includes(captured.token)), 'recovering a recording waits for the user')
  const recording = await incoming.readRecording(captured)
  assert.ok(incoming.isPendingTake(await incoming.recoverRecording))
  assert.ok(!incoming.isPendingTake({ ...captured }))
  assert.ok(incoming.isRecoveredTake(recording))
  assert.ok(!incoming.isRecoveredTake(new File(['new'], captured.name)))
  assert.equal(recording.name, captured.name)
  assert.equal(recording.type, 'audio/mp4')
  assert.equal(incoming.importId(recording), 'imp-shared-' + captured.token)
  assert.equal(incoming.take().length, 0, 'a saved recording does not go through the shared-file queue')
  await incoming.acknowledge(recording)
  assert.ok(!incoming.isPendingTake(captured))
  assert.ok(!incoming.isRecoveredTake(recording))
  assert.equal(acknowledgements().at(-1), captured.token)

  const audio = new globalThis.AudioContext()
  const audioEvent = (state, shouldResume) => globalThis.__keylightNativeReceive({ kind: 'audio', state, shouldResume })
  const touch = listeners.get('pointerdown')
  audioEvent('interrupted')
  touch()
  assert.equal(audio.attempts, 0)
  audioEvent('active')
  assert.equal(audio.attempts, 1)
  audio.state = 'suspended'
  audioEvent('interrupted')
  audioEvent('resumed', true)
  assert.equal(audio.attempts, 2)
  audio.state = 'suspended'
  audioEvent('interrupted')
  document.visibilityState = 'visible'
  listeners.get('visibilitychange')()
  clock += 1001
  touch()
  await tick()
  assert.equal(audio.attempts, 3)
  const secondContext = new globalThis.AudioContext()
  listeners.get('visibilitychange')()
  touch()
  assert.equal(secondContext.attempts, 1)

  // ----- restoring a backup opened in Keylight: the host's copy is released, and that release answered, BEFORE the success
  // alert and the reload (the reload cuts a pending request off and the staged backup would be offered again at the next start) -----
  const { createProgressOnlyBackup } = await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'backup.js')).href)
  const kv = new Map()
  const storage = { get length() { return kv.size }, key: (i) => [...kv.keys()][i] ?? null, getItem: (k) => (kv.has(k) ? kv.get(k) : null), setItem: (k, v) => kv.set(k, String(v)), removeItem: (k) => kv.delete(k) }
  const source = new Map([['lumi.streak.count', '4']])
  const made = await createProgressOnlyBackup({ songs: [], storage: { get length() { return source.size }, key: (i) => [...source.keys()][i] ?? null, getItem: (k) => source.get(k) ?? null } })
  const backupBlobs = { 'tok-restore-ok-1': made.blob, 'tok-restore-no-2': made.blob, 'tok-restore-bad3': new Blob([Uint8Array.from([1, 2, 3])]) }
  const order = []
  const heldDone = []
  let holdDone = true
  let confirmAnswer = true
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  globalThis.indexedDB = { open() {                    // an empty song library: all the restore reads
    const request = {}
    setImmediate(() => {
      request.result = { createObjectStore() {}, close() {}, transaction() {
        const t = { objectStore: () => ({ getAll: () => ({ result: [] }) }) }
        setImmediate(() => t.oncomplete?.())
        return t
      } }
      request.onupgradeneeded?.(); request.onsuccess?.()
    })
    return request
  } }
  globalThis.confirm = () => confirmAnswer
  globalThis.alert = (m) => order.push('alert:' + m)
  globalThis.location.reload = () => order.push('reload')
  globalThis.fetch = async (url) => {
    const token = decodeURIComponent(new URL(String(url)).pathname.replace('/incoming/', ''))
    return { ok: true, headers: { get: () => null }, blob: async () => backupBlobs[token] }
  }
  globalThis.KeylightNative = { postMessage(raw) {
    const m = JSON.parse(raw)
    const answer = () => globalThis.__keylightNativeReceive({ id: m.id, result: true })
    if (m.op === 'incomingDone' && holdDone) {         // the answer waits until the test lets it go (a deferred request)
      order.push('done-sent')
      heldDone.push(() => { order.push('done-answered'); answer() })
      return
    }
    queueMicrotask(answer)
  } }
  const settle = async () => { for (let i = 0; i < 12; i++) await tick() }
  const offer = (token) => globalThis.__keylightNativeReceive({ kind: 'incoming', token, name: 'Backup.keylightbackup', size: backupBlobs[token].size })
  const release = async () => { assert.equal(heldDone.length, 1, 'one incomingDone is pending'); heldDone.shift()(); await settle() }

  offer('tok-restore-ok-1')
  await settle()
  assert.deepEqual(order, ['done-sent'], 'restored: the release is asked for first, and nothing else happens while it is pending')
  assert.equal(kv.get('lumi.streak.count'), '4', 'the restore itself had finished')
  await release()
  assert.deepEqual(order, ['done-sent', 'done-answered', 'alert:Restored your settings and progress', 'reload'], 'the alert and the reload follow the answer')

  order.length = 0; kv.clear(); confirmAnswer = false
  offer('tok-restore-no-2')
  await settle()
  assert.deepEqual(order, ['done-sent'], 'cancelled: released, no message')
  await release()
  assert.deepEqual(order, ['done-sent', 'done-answered'], 'cancelling shows nothing and does not reload')

  order.length = 0; confirmAnswer = true
  offer('tok-restore-bad3')
  await settle()
  assert.deepEqual(order, ['done-sent'], 'failed: released before the error is shown')
  await release()
  assert.deepEqual(order, ['done-sent', 'done-answered', 'alert:This is not a Keylight backup'], 'an error is shown after the release and never reloads')
  holdDone = false
})

test('the app handles shared ids, commit failures, explicit discard and saved lyrics', async () => {
  const { readFileSync } = require('node:fs')
  const vm = require('node:vm')
  const { importIncoming, serializeSongImports } = await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'incoming-file.js')).href)
  const { isAudioFile, isLyricsFile, parseLrc, checkImportSize } = await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'importer.js')).href)
  const { lyricsFingerprint } = await import('../renderer/lyrics-editor.js')
  const source = readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8')
  const section = source.slice(source.indexOf('let importedRecord = null'), source.indexOf('function showImportResult'))
  const elements = new Map()
  const records = new Map()
  const acked = []
  const notices = []
  const target = { id: 'existing-song', title: 'A tune', notes: [] }
  records.set(target.id, target)
  let rejectSave = false
  let rejectImport = ''
  let failRefresh = false
  let importCalls = 0
  let lyricEditorCloses = 0
  let premium = true
  let resolvePaywall
  let commit
  let finishImport
  const audioContext = { sampleRate: 44100 }
  let importOptions
  let importing = Promise.resolve()
  let song = { title: 'New tune', notes: [], lyrics: { plain: 'Words from the file' } }
  const context = vm.createContext({
    ...require('./renderer-copy.cjs'),
    $(id) {
      if (!elements.has(id)) {
        const classes = new Set(['hidden'])
        elements.set(id, {
          classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) },
          setAttribute() {}, focus() {}
        })
      }
      return elements.get(id)
    },
    document: { activeElement: null }, console: { log() {} }, performance, AbortController, IS_IOS: true,
    settings: { experience: 'new' },
    desktopCoverChecked: Promise.resolve(), desktopCover: null, desktopCoverReady: false,
    keylightIncomingFile: { token: (file) => isAudioFile(file) ? 'staged-song-token' : undefined },
    premium: () => premium, openPaywall: () => new Promise((resolve) => { resolvePaywall = resolve }),
    LIBRARY_READ_ERROR: 'read error', LIBRARY_WRITE_ERROR: 'save error',
    screen: 'play', song: { importedId: target.id }, isAudioFile, isLyricsFile, parseLrc, checkImportSize, lyricsFingerprint, serializeSongImports,
    status: (message) => notices.push(message),
    libraryReadFailed: false, getImported: async (id) => records.get(id),
    async saveImported(record) {
      if (rejectSave) throw new Error('save error')
      if (commit) await commit
      records.set(record.id, record)
      return record
    },
    async importFile(file, options) {
      importCalls++
      importOptions = options
      await importing
      if (rejectImport) throw new Error(rejectImport)
      return song
    },
    async loadImportedLibrary() { if (failRefresh) throw new Error('could not refresh') },
    initAudio() { return audioContext }, showImportResult() {}, applySongMedia() {}, syncLyricEditorButton() {},
    lyricsEditor: { close: () => lyricEditorCloses++ }
  })
  // the app's own one-at-a-time save of a stored song, which adding lyrics goes through
  vm.runInContext(source.slice(source.indexOf('const songUpdates = new Map()'), source.indexOf('const saveImportedBatch')), context)
  vm.runInContext(section, context)
  const handle = vm.runInContext('handleImportFile', context)
  const close = vm.runInContext('closeImportSheet', context)
  const midi = new File(['test'], 'Tune.mid')
  const deliver = (file, importId) => importIncoming(file, { handle, importId, acknowledge: () => acked.push(importId) })
  const tick = () => new Promise((resolve) => setImmediate(resolve))

  premium = false
  const gated = deliver(midi, 'imp-dismissed')
  await tick()
  assert.equal(importCalls, 0)
  assert.deepEqual(acked, [], 'the host keeps a shared file while the paywall is open')
  resolvePaywall(false)
  await gated
  assert.equal(importCalls, 0)
  assert.deepEqual(acked.splice(0), ['imp-dismissed'], 'closing the paywall discards and acknowledges the file')

  let finishCommit
  commit = new Promise((resolve) => { finishCommit = resolve })
  failRefresh = true
  const first = deliver(midi, 'imp-shared-1')
  await tick()
  assert.deepEqual(acked, [])
  premium = true
  resolvePaywall(true)
  await tick()
  assert.equal(importCalls, 1, 'an upgrade resumes the pending import')
  assert.deepEqual(acked, [])
  finishCommit()
  await first
  assert.equal(records.get('imp-shared-1').lyrics.plain, 'Words from the file')
  assert.deepEqual(acked, ['imp-shared-1'], 'a refresh failure after commit still acknowledges')
  await deliver(midi, 'imp-shared-1')
  assert.equal(importCalls, 1, 'a staged file replay uses its saved id before parsing')

  rejectSave = true
  await deliver(midi, 'imp-shared-2')
  assert.deepEqual(acked, ['imp-shared-1', 'imp-shared-1'])
  rejectSave = false
  importing = new Promise((resolve) => { finishImport = resolve })
  const cancel = deliver(midi, 'imp-shared-3')
  await tick()
  close()
  assert.equal(importOptions.signal.aborted, true)
  finishImport()
  await cancel
  assert.equal(records.has('imp-shared-3'), false)
  assert.equal(acked.at(-1), 'imp-shared-3')

  const lyrics = new File(['[00:01]Hello'], 'Tune.lrc')
  rejectSave = true
  await deliver(lyrics, 'imp-shared-lyrics')
  assert.equal(acked.at(-1), 'imp-shared-3')
  assert.equal(records.get(target.id).lyrics, undefined)
  assert.equal(lyricEditorCloses, 0)
  rejectSave = false
  await deliver(lyrics, 'imp-shared-lyrics')
  assert.equal(acked.at(-1), 'imp-shared-lyrics')
  assert.equal(records.get(target.id).lyrics.synced[0].text, 'Hello')
  assert.equal(lyricEditorCloses, 1)

  for (const message of ['That file is too long', 'Damaged song', 'No notes found']) {
    rejectImport = message
    await deliver(midi, message)
    assert.equal(acked.at(-1), message)
  }
  rejectImport = ''
  close()
  context.song = null
  await deliver(lyrics, 'missing-song')
  assert.equal(acked.at(-1), 'missing-song')

  importing = new Promise((resolve) => { finishImport = resolve })
  const manual = handle(midi)
  const shared = deliver(midi, 'queued-shared')
  await tick()
  assert.equal(acked.at(-1), 'missing-song')
  finishImport()
  await Promise.all([manual, shared])
  assert.equal(acked.at(-1), 'queued-shared')

  const audio = new File(['audio'], 'Tune.m4a', { type: 'audio/mp4' })
  await deliver(audio, 'imp-cover-file')
  assert.equal(importOptions.cover.difficulty, 'easy')
  assert.equal(importOptions.ctx, null)
  await handle(audio, { importId: 'imp-cover-mic', microphone: true, coverRecording: true })
  assert.ok(records.has('imp-cover-mic'), 'the full recording reached storage')
  assert.equal(importOptions.cover.difficulty, 'easy')
  await handle(audio, { importId: 'imp-solo-mic', microphone: true, coverRecording: false })
  assert.ok(records.has('imp-solo-mic'), 'the solo recording reached storage')
  assert.equal(importOptions.cover, null)

  context.__keylightCoverModels = false
  await deliver(audio, 'imp-no-model-audio')
  assert.equal(importOptions.cover, null, 'the distribution build transcribes recordings without optional models')
  assert.equal(importOptions.ctx, audioContext, 'ordinary local transcription receives its audio context')
  assert.ok(records.has('imp-no-model-audio'))
  await handle(audio, { importId: 'imp-no-model-mic', microphone: true, coverRecording: true })
  assert.equal(importOptions.cover, null, 'even a recovered recording cannot start an absent engine')
  assert.ok(records.has('imp-no-model-mic'))
  premium = false
  context.keylightIncomingFile.isRecoveredTake = (file) => file === audio
  const rescued = await handle(audio, { importId: 'imp-recovered', microphone: true })
  assert.equal(rescued, 'saved')
  assert.ok(records.has('imp-recovered'), 'the exact unfinished native take can be saved after beta')
  for (const [file, microphone] of [[new File(['other'], audio.name), true], [audio, false]]) {
    const gate = handle(file, { importId: 'imp-disallowed', microphone })
    await tick()
    resolvePaywall(false)
    assert.equal(await gate, 'discarded')
    assert.ok(!records.has('imp-disallowed'), 'other imports still require Premium')
  }
  premium = true
  delete context.__keylightCoverModels

  importing = new Promise((resolve) => { finishImport = resolve })
  const chosenDirectly = handle(midi)
  await tick()
  assert.equal(elements.get('impCancel').hidden, false, 'iOS can cancel without a staged id')
  close()
  assert.equal(importOptions.signal.aborted, true)
  finishImport()
  assert.equal(await chosenDirectly, 'discarded')
})
