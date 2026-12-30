// Exercise the app's asynchronous import boundaries against a recording host,
// a real LRC reader and a deterministic in-memory song store.
import rendererCopy from './renderer-copy.cjs'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'
import { isLyricsFile, parseLrc, checkImportSize, importedRecord } from '../renderer/importer.js'
import { createLyricsSession, lyricsFingerprint } from '../renderer/lyrics-editor.js'
import { lyricFields, LyricsTapper, MAX_SYNCED_TEXT, MAX_LYRIC_ITEMS } from '../renderer/lyrics-model.js'
import * as lyricsModel from '../renderer/lyrics-model.js'
import { createBackup, readBackup } from '../renderer/backup-format.js'
import { serializeSongImports } from '../renderer/incoming-file.js'

const app = readFileSync(new URL('../renderer/app.js', import.meta.url), 'utf8')
test('new imports get distinct IDs in the same millisecond, edits and shared items retain theirs', (t) => {
  t.mock.method(Date, 'now', () => 1770000000000)
  const check = () => {
    const records = ['One', 'Two', 'Three'].map((title) => importedRecord({ title }))
    assert.equal(new Set(records.map((record) => record.id)).size, records.length)
    for (const record of records) {
      assert.match(record.id, /^imp-[A-Za-z0-9_-]{1,76}$/)
      assert.equal(record.file, 'imported:' + record.id)
      assert.equal(importedRecord({ ...record, title: 'Edited' }).id, record.id)
    }
    assert.equal(importedRecord({ id: 'imp-shared-123', title: 'Shared' }).id, 'imp-shared-123')
  }
  check()
  if (globalThis.crypto?.randomUUID) t.mock.method(globalThis.crypto, 'randomUUID', () => undefined)
  check()
})
function slice(start, end) {
  const at = app.indexOf(start), to = app.indexOf(end, at)
  assert.ok(at >= 0 && to > at, start)
  return app.slice(at, to)
}
function dom() {
  const elements = new Map()
  return (key) => {
    if (!elements.has(key)) {
      const flags = new Set(['hidden'])
      elements.set(key, { classList: { add: (k) => flags.add(k), remove: (k) => flags.delete(k), contains: (k) => flags.has(k) }, focus() {} })
    }
    return elements.get(key)
  }
}

const songData = { title: 'Test', duration: 10, tempo: 120, notes: [{ pitch: 60, start: 0, dur: 0.4, hand: 'right', vel: 80 }] }
test('import results distinguish a generated piano cover from optional artwork and lyrics', () => {
  const $ = dom()
  const show = runInNewContext(slice('function updateImportResultMeta(', 'function renameImported(') + '\nupdateImportResultMeta',
    { ...rendererCopy, $, dot: () => ', ', itemCover: () => '', partsSummary: () => '' })
  const song = { ...songData, source: 'audio', coverRaw: { notes: songData.notes } }
  show(song)
  assert.match($('impMeta').innerHTML, /Piano cover/)
  assert.doesNotMatch($('impMeta').innerHTML, /\b(not found|no cover|no lyrics)\b/i)
  show({ ...song, cover: 'art', lyrics: { synced: [{ t: 0, text: 'sample' }] } })
  assert.match($('impMeta').innerHTML, /artwork/i)
  assert.match($('impMeta').innerHTML, /synced lyrics/)
  show({ ...songData, lyrics: { plain: 'sample' } })
  assert.match($('impMeta').innerHTML, /lyrics \(not timed\)/)
  assert.doesNotMatch($('impMeta').innerHTML, /Piano cover|recording|artwork/i)
  show(songData)
  assert.equal($('impMeta').innerHTML, '1 note, 0:10, 120 bpm')
})
async function roundTrip(record) {
  const out = await createBackup({ songs: [record], storage: { length: 0 } })
  assert.deepEqual(out.skipped, [])
  assert.equal(out.songs, 1)
  return (await readBackup(new File([out.blob], out.name))).songs[0]
}
test('long embedded lines keep every character through import, backup and restore, including older records', async () => {
  const text = 'x'.repeat(MAX_SYNCED_TEXT - 1) + '𝄞' + 'y'.repeat(50)
  const lyrics = { synced: [{ t: 1, text }] }
  const current = importedRecord({ ...songData, lyrics })
  assert.equal(current.lyrics.synced.length, 2)
  assert.equal(current.lyrics.synced[1].text[0], '𝄞'[0], 'do not slice a surrogate pair')
  for (const record of [current, { ...current, lyrics }]) {
    const saved = await roundTrip(record)
    assert.ok(saved.lyrics.synced.every(l => l.text.length <= MAX_SYNCED_TEXT && l.t === 1))
    assert.equal(saved.lyrics.synced.map(l => l.text).join(''), text)
  }
  assert.equal(lyrics.synced.length, 1, 'source metadata left intact')
})
test('playback shows all chunks at a timestamp, both in the current line and in the preview', async () => {
  const text = 'x'.repeat(MAX_SYNCED_TEXT) + 'y'
  const lyrics = { synced: [{ t: 0, text: 'start' }, { t: 2, text }, { t: 4, text: 'end' }] }
  const song = await roundTrip(importedRecord({ ...songData, lyrics }))
  const $ = dom()
  $('lyrics').classList.remove('hidden')
  const update = runInNewContext(slice('let lyricIndex = -2', '/* ============================== hand tracking') +
    ';updateLyrics', { ...rendererCopy, $, song, ...lyricsModel })
  update(0)
  assert.equal($('lyNow').textContent, 'start')
  assert.equal($('lyNext').textContent, text)
  update(2)
  assert.equal($('lyNow').textContent, text)
  assert.equal($('lyNext').textContent, 'end')
  update(4)
  assert.equal($('lyNow').textContent, 'end')
  assert.equal($('lyNext').textContent, '')
  update(2)
  assert.equal($('lyNow').textContent, text)
})
test('malformed optional lyrics never prevent a new song from being backed up', async () => {
  for (const lyrics of [{ plain: 'x'.repeat(200001) }, { synced: [{ t: -1, text: 'a' }] }, { synced: [null] }]) {
    const record = importedRecord({ ...songData, lyrics })
    assert.equal(record.lyrics, null)
    assert.equal((await roundTrip(record)).title, songData.title)
  }
})
test('merging a note edit preserves concurrent legacy timing and normalizes it on export', async () => {
  const lyrics = { synced: [{ time: 0, text: 'a' }] }
  const record = importedRecord({ ...songData, id: 'imp-original', lyrics })
  assert.deepEqual(record.lyrics, lyrics)
  assert.deepEqual((await roundTrip(record)).lyrics.synced, [{ t: 0, text: 'a' }])
})
test('word grouping splits at a syllable boundary before the backup limit', async () => {
  for (const cont of [true, false]) {
    const words = [0, 1, 2, 3].map(t => ({ t, text: 'x'.repeat(260), ...(cont ? { cont } : {}) }))
    const fields = lyricFields(words)
    assert.deepEqual(fields.lyrics.synced.map(l => l.t), [0, 3])
    const rec = await roundTrip(importedRecord({ ...songData, ...fields }))
    assert.deepEqual(rec.lyricWords, words)
    assert.equal(rec.lyrics.synced.map(l => l.text).join('').replace(/ /g, '').length, 1040)
  }
})
test('retiming another line preserves accepted LRC text through editing and restore', async () => {
  for (const size of [301, 400, MAX_SYNCED_TEXT]) {
    const text = 'm'.repeat(size)
    const synced = parseLrc('[00:01.00]' + text + '\n[00:02.00]second')
    const session = createLyricsSession({ record: { lyrics: { synced } }, transport: { onEnd() {} } })
    session.nudge(1, 0.1)
    const fields = session.save()
    assert.equal(fields.lyrics.synced[0].text, text)
    assert.equal(fields.lyrics.synced[1].t, 2.1)
    assert.equal((await roundTrip(importedRecord({ ...songData, ...fields }))).lyricWords[0].text, text)
    assert.equal(LyricsTapper.fromText(text).lines[0].text, text)
  }
  assert.throws(() => LyricsTapper.fromText('x'.repeat(MAX_SYNCED_TEXT + 1)), /1000/)
})
test('timed lines survive insertions in several places through save and restore', async () => {
  const lyrics = { synced: ['A', 'B', 'C'].map((text, t) => ({ t, text })) }
  const session = createLyricsSession({ record: { lyrics }, transport: { onEnd() {}, pause() {}, seek() {}, play() {} } })
  session.editText()
  session.start('intro\nA\nB\nbreak\nC')
  session.review()
  const saved = await roundTrip(importedRecord({ ...songData, ...session.save() }))
  assert.deepEqual(saved.lyrics, lyrics)
})
test('repeated phrases keep distinct times in order, even around untimed duplicates', () => {
  const tapper = new LyricsTapper(['A', 'A', 'B', 'A', 'C', 'D'])
  for (const i of [1, 2, 3, 4, 5]) tapper.retime(i, i)
  const session = createLyricsSession({ tapper, transport: { onEnd() {}, pause() {}, seek() {}, play() {} } })
  session.editText()
  session.start('A\nB\nnew\nA\nD\nend')
  assert.deepEqual(session.tapper.lines.map(l => l.t), [1, 2, null, 3, 5, null])
  session.review()
  session.editText()
  session.start('A\nA\nB\nA\nD')
  assert.deepEqual(session.tapper.lines.map(l => l.t), [1, null, 2, 3, 5])
})
test('editing a later cue never eats a space at an embedded chunk boundary', async () => {
  for (const text of ['a'.repeat(1000) + ' b', 'a'.repeat(999) + ' b', 'a'.repeat(999) + '  b',
    'a'.repeat(999) + '🎹 b', 'a'.repeat(1000) + ' '.repeat(1000) + 'b']) {
    const record = importedRecord({ ...songData, lyrics: { synced: [{ t: 1, text }, { t: 4, text: 'next' }] } })
    const session = createLyricsSession({ record, transport: { onEnd() {}, pause() {}, seek() {}, play() {} } })
    const next = session.tapper.count - 1
    session.nudge(next, 0.1)
    session.editText()
    session.start(session.text + '\nnew line')
    session.review()
    const saved = await roundTrip(importedRecord({ ...songData, ...session.save() }))
    assert.equal(lyricsModel.syncedText(saved.lyrics.synced, 1), text)
    assert.equal(saved.lyrics.synced[next].t, 4.1)
  }
})
test('the editor refuses to silently truncate a longer synced file', () => {
  for (const synced of [Array(MAX_LYRIC_ITEMS + 1).fill({ t: 0, text: 'a' }), [{ t: 15000, text: 'late' }]]) {
    assert.throws(() => createLyricsSession({ record: { lyrics: { synced } }, transport: { onEnd() {} } }), /edit/i)
  }
})

for (const ios of [false, true]) {
  test((ios ? 'iOS' : 'desktop and Android') + ' retain the recording and arrangement choice after a library write fails', async () => {
    const file = new File([], 'capture.webm', { type: 'audio/webm' })
    let ack = 0, attempt = 0
    const c = { ...rendererCopy, IS_IOS: ios, canMakeCovers: () => true, $: dom(), songRecording: { result: { file }, close() {} },
      renderSongRecorder() {}, recordingLevel() {}, keylightIncomingFile: {
        readRecording: async x => x, importId: () => 'id', acknowledge: async () => { ack++ }
      },
      handleImportFile: async (item, opts) => {
        assert.equal(item, file)
        assert.equal(opts.coverRecording, true)
        assert.equal(opts.microphone, true)
        return attempt++ ? 'saved' : undefined
      } }
    c.$('importSheet').classList.remove('hidden')
    const use = runInNewContext(slice('function openSongRecorder(', 'async function startSongRecording(') +
      slice('async function useSongRecording(', 'function wireSongRecorder(') + ';useSongRecording', c)
    await use(true)
    assert.equal(c.songRecording?.result?.file, file)
    assert.equal(ack, 0)
    await use()
    assert.equal(c.songRecording, null)
    assert.equal(ack, ios ? 1 : 0)
  })
}

// Run both sides of the actual import queue. Hide the sheet in the middle
// of the commit, after cancellation is disabled, then retry from Add a song.
for (const ios of [false, true]) {
  for (const failure of ['quota after close', 'locked library', 'CoverBusyError', 'CoverTimeoutError', 'unconfirmed']) {
    test((ios ? 'iOS' : 'desktop') + ' retains a take through ' + failure + ', hide, reopen and retry', async () => {
      const file = new File(['test'], 'take.m4a', { type: 'audio/mp4' })
      const info = ios ? { token: 'test-take' } : file
      let acknowledgements = 0, releases = 0, reads = 0, attempts = 0, cancellations = 0
      const c = { ...rendererCopy, IS_IOS: ios, $: dom(), document: {}, AbortController, serializeSongImports, isLyricsFile,
        songRequests: { cancel() { cancellations++ } },
        isAudioFile: () => true, premium: () => true, initAudio() {}, status() {}, settings: {}, performance,
        desktopCoverReady: true, desktopCoverChecked: Promise.resolve(), desktopCover: { stage: () => 'token', release() { releases++ } },
        libraryReadFailed: false, getImported: async () => null,
        loadImportedLibrary: async () => { c.libraryReadFailed = false }, showImportResult() {},
        coverKeyRange() {}, LIBRARY_READ_ERROR: 'read', LIBRARY_WRITE_ERROR: 'quota',
        canMakeCovers: () => true, renderSongRecorder() {}, recordingLevel() {}, androidRequest: async () => { acknowledgements++ },
        keylightIncomingFile: { readRecording: async x => { assert.equal(x, info); reads++; return file },
          importId: () => 'imp-abc', token: () => 'test-take', acknowledge: async x => { assert.equal(x, file); acknowledgements++ } },
        importFile: async (item, opts) => {
          assert.equal(item, file)
          assert.ok(opts.cover)
          if (!attempts++ && !['quota after close', 'locked library'].includes(failure)) {
            const error = new DOMException('busy', failure)
            if (failure === 'unconfirmed') error.cancelUnconfirmed = true
            throw error
          }
          return { source: 'audio', notes: [], tempo: 100 }
        },
        saveImported: async song => {
          if (failure === 'locked library' && attempts === 1) c.libraryReadFailed = true
          if (c.libraryReadFailed) throw Error('read')
          if (failure === 'quota after close' && attempts === 1) {
            c.closeImportSheet()
            throw Error('quota')
          }
          return song
        } }
      const h = runInNewContext(slice('let importedRecord = null', 'function recordingLevel(') +
        slice('function openSongRecorder(', 'async function startSongRecording(') +
        slice('async function useSongRecording(', 'function wireSongRecorder(') +
        slice('const handleImportFile =', 'function showImportResult(') +
        ';({ current: () => songRecording, use: useSongRecording })', c)
      c.showImportSheet()
      c.openSongRecorder({ status: 'saved', file: info })
      await h.use(true)
      assert.equal(acknowledgements, 0)
      if (failure !== 'quota after close') {
        assert.equal(h.current()?.result?.file, info)
        c.closeImportSheet()
      }
      assert.equal(acknowledgements, 0)
      assert.ok(c.$('importSheet').classList.contains('hidden'))
      assert.equal(h.current(), null, 'no hidden session blocking shared imports')
      await c.openImportSheet()
      assert.equal(cancellations, 1, 'opening Add a song supersedes an unfinished song load')
      assert.equal(h.current()?.result?.file, info)
      assert.equal(h.current()?.cover, true)
      await h.use()
      assert.equal(attempts, 2)
      assert.equal(h.current(), null)
      assert.equal(reads, ios ? 2 : 0)
      assert.equal(acknowledgements, ios ? 1 : 0)
      assert.equal(releases, ios ? 0 : failure === 'unconfirmed' ? 1 : 2)
      c.closeImportSheet()
      await c.openImportSheet()
      assert.equal(h.current(), null, 'a successful import clears the retry')
    })
  }
}

function lyrics() {
  const writes = [], messages = []
  const ctx = { ...rendererCopy, $: dom(), document: {}, screen: 'play', premium: () => true, IS_IOS: false,
    song: { importedId: 'live' }, importedRecord: { id: 'hidden' }, isLyricsFile, parseLrc, checkImportSize, lyricsFingerprint,
    getImported: async id => ({ id }),
    updateStoredSong: async (id, apply) => {
      ctx.beforeUpdate?.()
      const change = await apply({ id })
      if (change) writes.push(change)
      return change || { id }
    },
    lyricsEditor: { isOpen: () => false, close() { ctx.closed = true } },
    showImportResult() {}, updateImportResultMeta() {}, applySongMedia() {}, syncLyricEditorButton() {},
    status: msg => messages.push(msg) }
  ctx.serializeSongImports = () => () => {}
  const api = runInNewContext(slice('function showImportSheet()', 'function closeImportSheet()') +
    slice('const handleImportFile =', 'const controller = new AbortController()') +
    '}\n;({ show:showImportSheet, run:importSongFile })', ctx)
  return { ctx, api, writes, messages }
}
const lrc = (words = 'line') => new File(['[00:00.00]' + words], 'file.lrc')

test('a hidden result cannot intercept LRC after opening Add a song again', async () => {
  const { ctx, api, writes } = lyrics()
  api.show()
  assert.ok(ctx.$('impResult').classList.contains('hidden'))
  await api.run(lrc())
  assert.ok(writes.every(x => x.id === 'live'))
})
test('visible result gets the lyrics and keeps uncommitted title and artist fields', async () => {
  const { ctx, api, writes } = lyrics()
  ctx.$('importSheet').classList.remove('hidden')
  ctx.$('impResult').classList.remove('hidden')
  ctx.$('impTitle').value = 'New title'
  assert.equal(await api.run(lrc()), 'saved')
  assert.deepEqual(writes.map(r => r.id), ['hidden'])
  assert.equal(ctx.$('impTitle').value, 'New title')
})
test('switching songs while reading or waiting for the library never writes to the new song', async () => {
  for (const wait of ['text', 'storage']) {
    const { ctx, api, writes } = lyrics()
    const change = () => { ctx.song = { importedId: 'other' } }
    if (wait === 'storage') ctx.beforeUpdate = change
    await api.run({ name: 'file.lrc', async text() { if (wait === 'text') change(); return '[00:00.00]line' } })
    assert.deepEqual(writes, [], wait)
  }
})
test('reject invalid LRC, blank stamps and unsaved timing drafts before replacement', async () => {
  for (const words of ['x'.repeat(1001), '   ', 'draft']) {
    const { ctx, api, writes } = lyrics()
    if (words === 'draft') ctx.lyricsEditor.hasUnsavedChanges = true
    assert.equal(await api.run(lrc(words)), 'discarded')
    assert.deepEqual(writes, [])
    assert.equal(ctx.closed, undefined)
  }
  assert.throws(() => parseLrc('[' + '1'.repeat(320) + ':02.00]line'))
  assert.equal(parseLrc('[00:02.00]' + 'a'.repeat(1000))[0].text.length, 1000)
  assert.throws(() => parseLrc('[00:01]'.repeat(100001) + 'x'))
})
