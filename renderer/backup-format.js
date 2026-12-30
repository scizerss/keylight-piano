// Back up and restore the added-songs library (with each song's recording) and the
// lumi.* settings and progress kept in localStorage, as one file.
//
// File layout (version 1):
//   16 bytes  "KEYLIGHT-BACKUP\n"
//    4 bytes  manifest length in bytes, unsigned little-endian
//    n bytes  manifest, UTF-8 JSON: { format, version, created, songs, storage }
//    rest     each song's recording, raw bytes back to back in song order; a song's
//             manifest entry holds { offset, size, type, name } from the start of `rest`
// The recordings are never copied into memory: a backup is a Blob made of the stored
// Blobs, and a restore stores slices of the chosen file.
//
// A restore reads and checks the whole file before it writes anything, asks first, then
// writes settings (undone again if anything fails) and saves every song in one batch.
// Keys and songs that are not in the backup are left alone. A song or entry that is in both is a collision: the person
// chooses to replace it with the backup's copy, or to keep both (the backup's song is added as a copy, scores keep the better
// of the two), or to cancel. A song the backup holds without its recording keeps the recording already on this device.
import { tr } from './i18n.js'
import { checkNotes, MAX_NOTES, MAX_SECONDS, MIN_DUR } from './editor-model.js'
import { DIFFICULTIES } from './arranger.js'
import { MAX_PARTS, PART_ROLES } from './song-parts.js'
import { cleanCoverModelDifficulty, clipSongText, isSafeCover, songWriteRevision } from './importer.js'
import { MAX_LYRIC_ITEMS, MAX_PLAIN_TEXT, MAX_SYNCED_LINES, validSyncedLine, lyricTextLimit, importedLyrics } from './lyrics-model.js'
import { isNum, plain, validStoredValue } from './storage-validation.js'
import { capContexts } from './practice-bests.js'
import { parseStats } from './practice/registry.js'

export const MAGIC = 'KEYLIGHT-BACKUP\n'
export const VERSION = 1
export const EXTENSION = '.keylightbackup'
const HEAD = MAGIC.length + 4

const LIMIT = {
  manifest: 256 * 1024 * 1024,
  songs: 5000,
  audio: 1024 * 1024 * 1024,      // one recording
  cover: 5 * 1024 * 1024,
  text: 300,                      // title, artist, album, a file name
  xml: 32 * 1024 * 1024,
  list: 100000,                   // bars, score measures, lyric lines
  keys: 10000,
  value: 2 * 1024 * 1024,
  storage: 5 * 1024 * 1024        // all values together: about what localStorage holds
}
const STORAGE_KEY = /^lumi\.[\x21-\x7e]{1,200}$/
const SONG_ID = /^[A-Za-z0-9_-]{1,80}$/

export class BackupError extends Error {
  constructor(message) { super(message); this.name = 'BackupError' }
}
const fail = (message) => { throw new BackupError(message) }

const str = (v, max, what) => {
  if (v == null || v === '') return ''
  if (typeof v !== 'string' || v.length > max) fail(tr('{0} is not text or is too long', what))
  return v
}
const numbers = (v, what, { int = false, min = -Infinity } = {}) => {
  if (!Array.isArray(v) || v.length > LIMIT.list || !v.every((x) => isNum(x) && x >= min && (!int || Number.isInteger(x)))) fail(tr('{0} is not a list of numbers', what))
  return v.slice()
}

function timeSignature(v, what) {
  if (v == null) return null
  if (!plain(v) || !Number.isInteger(v.beats) || !Number.isInteger(v.beatType) || v.beats < 1 || v.beats > 64 || v.beatType < 1 || v.beatType > 64) fail(tr('{0}: time signature is not valid', what))
  return { beats: v.beats, beatType: v.beatType }
}
// MIDI tracks / score parts: small objects of plain values (smf.js, musicxml.js)
function parts(v, what) {
  if (v == null) return null
  if (!Array.isArray(v) || v.length > 256) fail(tr('{0}: parts are not valid', what))
  return v.map((p) => {
    if (!plain(p) || Object.keys(p).length > 20) fail(tr('{0}: a part is not valid', what))
    const out = {}
    for (const [k, x] of Object.entries(p)) {
      if (!/^[A-Za-z]{1,32}$/.test(k)) fail(tr('{0}: a part has an unknown field', what))
      if (!(x === null || typeof x === 'boolean' || isNum(x) || (typeof x === 'string' && x.length <= LIMIT.text))) fail(tr('{0}: a part has an unknown value', what))
      out[k] = x
    }
    return out
  })
}
// which part each hand plays (song-parts.js); saveImported drops a choice that does not fit the notes
function partRoles(v, what) {
  if (v == null) return null
  if (!Array.isArray(v) || v.length > MAX_PARTS || !v.every((r) => PART_ROLES.includes(r))) fail(tr('{0}: the choice of parts is not valid', what))
  return v.slice()
}
function score(v, what) {
  if (v == null) return null
  if (!plain(v) || typeof v.xml !== 'string' || v.xml.length > LIMIT.xml || !Array.isArray(v.tempo) || v.tempo.length > LIMIT.list) fail(tr('{0}: the sheet music is not valid', what))
  const tempo = v.tempo.map((t) => {
    if (!plain(t) || !isNum(t.beat) || !isNum(t.bpm) || t.bpm <= 0) fail(tr('{0}: the sheet music tempo is not valid', what))
    return { beat: t.beat, bpm: t.bpm }
  })
  return { xml: v.xml, order: numbers(v.order, tr('{0}: bar order', what), { int: true, min: 0 }), starts: numbers(v.starts, tr('{0}: bar starts', what)), tempo }
}
function lyrics(v, what) {
  if (v == null) return null
  if (plain(v) && Array.isArray(v.synced) && v.synced.length <= MAX_SYNCED_LINES) {
    return { synced: v.synced.map((l) => {
      if (!plain(l) || !validSyncedLine(l)) fail(tr('{0}: a lyric line is not valid', what))
      return { t: l.t, text: l.text }
    }) }
  }
  if (plain(v) && typeof v.plain === 'string' && v.plain.length <= MAX_PLAIN_TEXT) return { plain: v.plain }
  return fail(tr('{0}: the lyrics are not valid', what))
}

// Piano-roll grid settings (song.grid): { offset, division } or null; older songs have none.
function grid(v, what) {
  if (v == null) return null
  if (!plain(v) || !isNum(v.offset) || v.offset < 0 || v.offset > 60 || !Number.isInteger(v.division) || v.division < 1 || v.division > 16) fail(tr('{0}: the grid settings are not valid', what))
  return { offset: v.offset, division: v.division }
}

function coverRaw(v, what) {
  if (v == null) return null
  if (!Array.isArray(v) || !v.length || v.length > MAX_NOTES) fail(tr('{0}: the cover notes are not valid', what))
  const out = v.map((n, i) => {
    if (!plain(n) || !Number.isInteger(n.pitch) || n.pitch < 0 || n.pitch > 127) fail(tr('{0}: cover note {1} has no valid pitch', what, i + 1))
    if (!isNum(n.start) || n.start < 0 || n.start > MAX_SECONDS) fail(tr('{0}: cover note {1} has no valid start', what, i + 1))
    if (!isNum(n.dur) || n.dur < MIN_DUR || n.dur > MAX_SECONDS) fail(tr('{0}: cover note {1} has no valid length', what, i + 1))
    if (n.vel != null && !(Number.isInteger(n.vel) && n.vel >= 0 && n.vel <= 127)) fail(tr('{0}: cover note {1} has no valid velocity', what, i + 1))
    const clean = { pitch: n.pitch, start: n.start, dur: n.dur }
    if (n.vel != null) clean.vel = n.vel
    return clean
  })
  return out.sort((a, b) => a.start - b.start || a.pitch - b.pitch)
}

function coverArrangement(v, what) {
  if (v == null) return null
  if (!plain(v) || !DIFFICULTIES.includes(v.difficulty)) fail(tr('{0}: the cover arrangement is not valid', what))
  const r = v.keyRange
  if (!plain(r) || !Number.isInteger(r.lo) || !Number.isInteger(r.hi) || r.lo < 0 || r.hi > 127 || r.lo > r.hi) fail(tr('{0}: the cover arrangement key range is not valid', what))
  return { difficulty: v.difficulty, keyRange: { lo: r.lo, hi: r.hi } }
}

// Syllable-level lyrics (song.lyricWords): the shape lyrics-model.js writes; null when there are none. Anything that is not
// exactly that (a bad entry, a wrongly typed flag, too many items) rejects the backup: nothing is dropped or trimmed silently.
function lyricWords(v, what) {
  if (v == null) return null
  if (!Array.isArray(v) || v.length > MAX_LYRIC_ITEMS) fail(tr('{0}: the lyric words are not valid', what))
  const out = v.map((item, i) => {
    if (!plain(item) || !isNum(item.t) || item.t < 0 || item.t > MAX_SECONDS) fail(tr('{0}: lyric word {1} has no valid time', what, i + 1))
    if (typeof item.text !== 'string' || !item.text || item.text.length > lyricTextLimit(item)) fail(tr('{0}: lyric word {1} has no valid text', what, i + 1))
    const clean = { t: item.t, text: item.text }
    for (const flag of ['cont', 'nl', 'line']) {
      if (item[flag] == null) continue
      if (typeof item[flag] !== 'boolean') fail(tr('{0}: lyric word {1} has a {2} that is not true or false', what, i + 1, flag))
      if (item[flag]) clean[flag] = true
    }
    return clean
  })
  return out.length ? out.sort((a, b) => a.t - b.t) : null
}

// One song of the manifest, rebuilt from known fields in the shape saveImported takes.
// audioAt(entry) turns the manifest's audio entry into a Blob.
function readSong(s, i, audioAt) {
  if (!plain(s)) fail(tr('Song {0} is not valid', i + 1))
  if (typeof s.id !== 'string' || !SONG_ID.test(s.id)) fail(tr('Song {0} has no valid id', i + 1))
  const what = `"${typeof s.title === 'string' ? s.title.slice(0, 60) : s.id}"`
  const notes = checkNotes(s.notes)
  if (notes.error) fail(`${what}: ${notes.error}`)
  if (!isNum(s.duration) || s.duration <= 0 || s.duration > MAX_SECONDS) fail(tr('{0}: the length is not valid', what))
  if (!isNum(s.tempo) || s.tempo < 20 || s.tempo > 400) fail(tr('{0}: the tempo is not valid', what))
  if (s.cover != null && !(typeof s.cover === 'string' && s.cover.length <= LIMIT.cover && isSafeCover(s.cover))) fail(tr('{0}: the cover is not a PNG, JPEG, GIF or WebP image', what))
  if (s.source != null && s.source !== 'audio' && s.source !== 'score') fail(tr('{0}: the source is not known', what))
  if (s.added != null && !(isNum(s.added) && s.added >= 0)) fail(tr('{0}: the date added is not valid', what))
  if (s.edited != null && !(isNum(s.edited) && s.edited >= 0)) fail(tr('{0}: the date edited is not valid', what))
  if (s.lyricsFromFile != null && typeof s.lyricsFromFile !== 'boolean') fail(tr('{0}: lyricsFromFile is not true or false', what))
  const modelDifficulty = cleanCoverModelDifficulty(s.coverModelDifficulty)
  if (s.coverModelDifficulty != null && (!modelDifficulty || !s.coverRaw)) fail(tr('{0}: the cover model difficulty is not valid', what))
  const raw = coverRaw(s.coverRaw, what)
  const arrangement = coverArrangement(s.coverArrangement, what)
  return {
    id: s.id,
    title: str(s.title, LIMIT.text, tr('{0}: the title', what)) || 'Untitled',
    artist: str(s.artist, LIMIT.text, tr('{0}: the artist', what)),
    album: str(s.album, LIMIT.text, tr('{0}: the album', what)),
    notes: notes.notes, duration: s.duration, tempo: s.tempo,
    timeSignature: timeSignature(s.timeSignature, what), parts: parts(s.parts, what), partRoles: partRoles(s.partRoles, what),
    bars: s.bars == null ? null : numbers(s.bars, tr('{0}: bars', what), { min: 0 }),
    score: score(s.score, what), grid: grid(s.grid, what),
    coverRaw: raw, coverArrangement: arrangement && raw ? arrangement : null,     // an arrangement means nothing without the notes it arranges
    coverModelDifficulty: modelDifficulty,
    cover: s.cover || null, lyrics: lyrics(s.lyrics, what), lyricsFromFile: !!s.lyricsFromFile, lyricWords: lyricWords(s.lyricWords, what),
    audio: s.audio == null ? null : audioAt(s.audio, what),
    importNotice: s.importNotice == null ? null : str(s.importNotice, 400, tr('{0}: the import note', what)) || null,
    source: s.source ?? undefined, added: s.added ?? Date.now(),
    ...(s.edited != null ? { edited: s.edited } : {})
  }
}

const AUDIO_TYPE = /^(audio\/[A-Za-z0-9.+-]{1,60}|video\/(mp4|quicktime|x-m4v)|)$/   // a small video is kept as the recording
const audioMeta = (blob, fallbackName) => ({
  type: AUDIO_TYPE.test(blob.type || '') ? blob.type || '' : '',
  name: typeof blob.name === 'string' && blob.name && blob.name.length <= LIMIT.text ? blob.name : fallbackName
})

// lumi.* entries of a Storage (localStorage)
function lumiEntries(storage) {
  const out = {}
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k != null && STORAGE_KEY.test(k)) out[k] = storage.getItem(k)
  }
  return out
}
function checkStorage(v) {
  if (!plain(v)) fail(tr('The settings and progress part is not valid'))
  const entries = Object.entries(v)
  if (entries.length > LIMIT.keys) fail(tr('The backup has too many settings'))
  let total = 0
  for (const [k, x] of entries) {
    if (!STORAGE_KEY.test(k)) fail(tr('The backup holds a setting this app does not use ({0})', k.slice(0, 40)))
    if (typeof x !== 'string' || x.length > LIMIT.value) fail(tr('The setting {0} is not valid', k))
    let value
    try { value = JSON.parse(x) } catch { fail(tr('The setting {0} is not valid', k)) }
    if (!validStoredValue(k, value)) fail(tr('The setting {0} is not valid', k))
    total += k.length + x.length
  }
  if (total > LIMIT.storage) fail(tr('The settings and progress in this backup are too large'))
  return Object.fromEntries(entries)
}

const pad = (n) => String(n).padStart(2, '0')
const stamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`

// What goes in a backup: every song (its recording too when withRecordings), the lumi.* entries, and the
// finished manifest. Nothing is copied: `blobs` are the stored recordings, `size` is the file's final size.
function assemble({ songs, storage, now }, withRecordings) {
  if (songs.length > LIMIT.songs) fail(tr('A backup can hold at most 5,000 songs. No backup was written.'))
  const ids = new Set()
  const entries = [], blobs = [], skipped = []
  let offset = 0, recordingsLeftOut = 0
  for (const rec of songs) {
    let entry
    try {
      // text a file's own metadata filled in (a long MIDI track name) is cut to length first: the importer accepted it, so
      // it must not make the song impossible to back up (restore validation below stays strict)
      // Older versions accepted overlong lines in tags and derived lyrics.
      // Split those losslessly on export. Invalid metadata must still fail validation.
      const normalized = importedLyrics(rec?.lyrics) ?? rec?.lyrics
      const song = readSong({ ...clipSongText(rec), lyrics: normalized, audio: null }, entries.length, () => null)
      entry = { ...song, audio: null }
    } catch (e) {
      if (!(e instanceof BackupError)) throw e
      skipped.push({ kind: 'song', title: rec && rec.title ? String(rec.title) : tr('Untitled'), reason: e.message })
      continue
    }
    if (rec.audio instanceof Blob) {
      if (!withRecordings) recordingsLeftOut++
      else if (rec.audio.size > LIMIT.audio) { skipped.push({ kind: 'song', title: entry.title, reason: tr('the recording is larger than 1 GB') }); continue }
      else {
        entry.audio = { offset, size: rec.audio.size, ...audioMeta(rec.audio, entry.title) }
        offset += rec.audio.size
        blobs.push(rec.audio)
      }
    }
    if (ids.has(entry.id)) fail(tr('The library holds song {0} twice. No backup was written.', entry.id))
    ids.add(entry.id)
    entries.push(entry)
  }
  // an entry the restore would refuse is left out and named, never dropped quietly
  const kept = {}
  for (const [k, v] of Object.entries(lumiEntries(storage))) {
    try { Object.assign(kept, checkStorage({ [k]: v })) } catch (e) {
      if (!(e instanceof BackupError)) throw e
      skipped.push({ kind: 'setting', title: k, reason: e.message })
    }
  }
  const manifest = new TextEncoder().encode(JSON.stringify({
    format: 'keylight-backup', version: VERSION, created: now.toISOString(), songs: entries, storage: checkStorage(kept)
  }))
  if (manifest.length > LIMIT.manifest) fail(tr('The library is too large for one backup'))
  return { entries, blobs, skipped, kept, manifest, recordingsLeftOut, size: HEAD + manifest.length + offset }
}

export const RECORDINGS_TOO_LARGE = tr('Your recordings are too large to include, so this backup has your progress, settings and songs but not the recordings.')
export const RECORDINGS_LEFT_OUT = tr('This backup has your progress, settings and songs but not the recordings.')

// backupSize({ songs, storage, now? }) -> { full, withoutRecordings, recordings }, all in bytes, before anything is staged.
//   full: the file with every recording; withoutRecordings: progress, settings and each song's notes only;
//   recordings: how many songs have a recording.
export function backupSize({ songs, storage, now = new Date() }) {
  const full = assemble({ songs, storage, now }, true)
  const lean = full.blobs.length ? assemble({ songs, storage, now }, false) : full
  return { full: full.size, withoutRecordings: lean.size, recordings: songs.filter((s) => s && s.audio instanceof Blob).length }
}

// createBackup({ songs, storage, now?, includeRecordings?, maxBytes? })
//   -> { blob, name, songs, keys, skipped, recordingsIncluded, recordingsLeftOut, notice }
//   songs: the imported records (importer.js listImported()), storage: localStorage.
//   A song that would not restore is left out and named in skipped: [{ title, reason }].
//   includeRecordings: false makes a "progress only" backup (songs' notes, progress and settings, no recordings).
//   maxBytes: the biggest file the caller can hand on (SHARE_LIMIT_BYTES on iPhone/iPad). The size is worked out before
//     the file is made; when the full backup would be larger, the recordings are left out instead and `notice` says so.
//   recordingsLeftOut: how many songs had a recording that is not in the file. notice: a sentence to show the user, or ''.
export async function createBackup({ songs, storage, now = new Date(), includeRecordings = true, maxBytes = Infinity }) {
  let plan = assemble({ songs, storage, now }, includeRecordings)
  let notice = includeRecordings ? '' : plan.recordingsLeftOut ? RECORDINGS_LEFT_OUT : ''
  if (plan.size > maxBytes && plan.blobs.length) {
    plan = assemble({ songs, storage, now }, false)
    notice = RECORDINGS_TOO_LARGE
  }
  if (plan.size > maxBytes) fail(tr('Your songs and progress are too large for one backup file'))
  const head = new Uint8Array(HEAD)
  head.set(new TextEncoder().encode(MAGIC))
  new DataView(head.buffer).setUint32(MAGIC.length, plan.manifest.length, true)
  const blob = new Blob([head, plan.manifest, ...plan.blobs], { type: 'application/octet-stream' })
  return {
    blob, name: `keylight-backup-${stamp(now)}${EXTENSION}`, songs: plan.entries.length, keys: Object.keys(plan.kept).length, skipped: plan.skipped,
    recordingsIncluded: plan.blobs.length > 0, recordingsLeftOut: plan.recordingsLeftOut, notice
  }
}

// createProgressOnlyBackup({ songs, storage, now? }): the same as createBackup with no recordings, for a "progress only" choice.
export const createProgressOnlyBackup = (options) => createBackup({ ...options, includeRecordings: false })

// readBackup(file) -> { created, songs, storage }: the whole file checked, nothing written.
// Throws BackupError with a message for the user.
export async function readBackup(file) {
  if (!(file instanceof Blob) || file.size < HEAD) fail(tr('This is not a Keylight backup'))
  const head = new Uint8Array(await file.slice(0, HEAD).arrayBuffer())
  if (new TextDecoder().decode(head.subarray(0, MAGIC.length)) !== MAGIC) fail(tr('This is not a Keylight backup'))
  const length = new DataView(head.buffer).getUint32(MAGIC.length, true)
  if (length > LIMIT.manifest || HEAD + length > file.size) fail(tr('This backup is damaged or incomplete'))
  let m
  try { m = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await file.slice(HEAD, HEAD + length).arrayBuffer())) } catch { fail(tr('This backup is damaged')) }
  if (!plain(m) || m.format !== 'keylight-backup' || !Number.isInteger(m.version)) fail(tr('This is not a Keylight backup'))
  if (m.version > VERSION) fail(tr('This backup comes from a newer Keylight. Update the app to restore it.'))
  if (m.version < 1) fail(tr('This backup version is not known'))
  if (!Array.isArray(m.songs) || m.songs.length > LIMIT.songs) fail(tr('The song list in this backup is not valid'))
  if (typeof m.created !== 'string' || Number.isNaN(Date.parse(m.created))) fail(tr('The backup date is not valid'))

  const base = HEAD + length
  let next = 0
  const audioAt = (a, what) => {
    // recordings sit back to back in song order, so every byte is accounted for
    if (!plain(a) || !Number.isInteger(a.offset) || !Number.isInteger(a.size) || a.offset !== next || a.size < 0 || a.size > LIMIT.audio) fail(tr('{0}: the recording is not valid', what))
    if (typeof a.type !== 'string' || !AUDIO_TYPE.test(a.type)) fail(tr('{0}: the recording type is not audio', what))
    const name = str(a.name, LIMIT.text, tr('{0}: the recording name', what)) || 'recording'
    next += a.size
    if (base + next > file.size) fail(tr('This backup is damaged or incomplete'))
    return new File([file.slice(base + a.offset, base + a.offset + a.size)], name, { type: a.type })
  }
  const ids = new Set()
  const songs = m.songs.map((s, i) => {
    const song = readSong(s, i, audioAt)
    if (ids.has(song.id)) fail(tr('The backup holds song {0} twice', song.id))
    ids.add(song.id)
    return song
  })
  if (base + next !== file.size) fail(tr('This backup is damaged: it holds bytes no song uses'))
  return { created: m.created, songs, storage: checkStorage(m.storage) }
}

// ---------- what a restore would change, and how the two sides merge ----------
export const RESTORE_REPLACE = 'replace'
export const RESTORE_KEEP_BOTH = 'keep-both'
export const RESTORE_CANCEL = 'cancel'

const RESERVED = ['__proto__', 'constructor', 'prototype']
const stable = (v) => JSON.stringify(v, (_k, x) => (plain(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x))
const parse = (raw) => { try { return { value: JSON.parse(raw) } } catch { return null } }
const SAME_FIELDS = ['title', 'artist', 'album', 'notes', 'duration', 'tempo', 'timeSignature', 'parts', 'partRoles', 'bars', 'score', 'grid', 'coverRaw',
  'coverArrangement', 'coverModelDifficulty', 'cover', 'lyrics', 'lyricsFromFile', 'lyricWords', 'source']
const songShape = (song) => stable(SAME_FIELDS.map((field) => song[field] ?? null))
// a stored song brought into the shape a backup holds (null: it would not pass, so it counts as different)
function backupShape(record) {
  try { return readSong({ ...clipSongText(record), audio: null }, 0, () => null) } catch (e) {
    if (!(e instanceof BackupError)) throw e
    return null
  }
}
const sameValue = (a, b) => {
  if (a === b) return true
  const x = parse(a), y = parse(b)
  return !!x && !!y && stable(x.value) === stable(y.value)
}
const hasRecording = (record) => !!record && record.audio instanceof Blob
// Compare the actual bytes with bounded memory. Equal size, type or filename
// cannot distinguish two takes of the same piece. A failed read is a conflict.
async function recordingsEqual(a, b) {
  if (a === b) return true
  if (a.size !== b.size) return false
  const chunk = 1024 * 1024
  try {
    for (let i = 0; i < a.size; i += chunk) {
      const end = Math.min(i + chunk, a.size)
      const [x, y] = await Promise.all([a, b].map(async (blob) => new Uint8Array(await blob.slice(i, end).arrayBuffer())))
      if (x.length !== end - i || y.length !== x.length) return false
      for (let j = 0; j < x.length; j++) if (x[j] !== y[j]) return false
    }
    return true
  } catch { return false }
}
async function matchedRecordings(plan, existing) {
  const byId = new Map(existing.filter(hasRecording).map((song) => [song.id, song.audio]))
  const matches = new Set()
  for (const song of plan.songs) {
    const audio = byId.get(song.id)
    if (audio && hasRecording(song) && await recordingsEqual(audio, song.audio)) matches.add(song.id)
  }
  return matches
}
// Direct, synchronous previews cannot read Blob bytes. Unless the two references
// are identical, conservatively show a conflict until the async restore compares them.
function recordingsDiffer(song, old, matches) {
  return hasRecording(song) && hasRecording(old) && song.audio !== old.audio && !matches?.has(song.id)
}
function sameSong(song, old, matches) {
  if (recordingsDiffer(song, old, matches)) return false
  const current = backupShape(old)
  return current && songShape(current) === songShape(song)
}
const isoDay = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

// Is there practice on this device from after the backup was made? (days played and recent songs)
function practisedSince(storage, created) {
  if (!storage || !isNum(created)) return false
  const days = parse(storage.getItem('lumi.days'))
  if (days && plain(days.value) && Object.keys(days.value).some((day) => day > isoDay(created))) return true
  const recent = parse(storage.getItem('lumi.recent'))
  return !!recent && Array.isArray(recent.value) && recent.value.some((r) => plain(r) && isNum(r.at) && r.at > created)
}

// planRestore(plan, existingSongs, storage) -> a summary of what restoring `plan` (readBackup's result) would do to this device. Pure: reads only.
//   added: songs the backup brings that are not here; replaced: [{ id, title, keepsAudio, localNewer }], songs here with the same id and
//   different content; same: how many have the same content; audioKept: songs whose recording on this device is kept because the backup
//   has none; storageChanged: lumi.* keys here whose value differs; storageAdded: keys that are not here; progressNewer: practice on this
//   device after the backup was made; conflicts: replaced + changed entries, the number the choice matters for.
export function planRestore(plan, existingSongs = [], storage = null, matches = null) {
  const byId = new Map()
  for (const record of existingSongs) if (record && typeof record.id === 'string') byId.set(record.id, record)
  const created = Date.parse(plan.created)
  const added = [], replaced = []
  let same = 0, audioKept = 0
  for (const song of plan.songs) {
    const old = byId.get(song.id)
    if (!old) { added.push({ id: song.id, title: song.title }); continue }
    const keepsAudio = song.audio == null && hasRecording(old)
    if (keepsAudio) audioKept++
    if (sameSong(song, old, matches)) { same++; continue }
    replaced.push({ id: song.id, title: song.title, keepsAudio, localNewer: isNum(old.edited) && old.edited > created,
      ...(recordingsDiffer(song, old, matches) ? { recordingChanged: true } : {}) })
  }
  const storageChanged = [], storageAdded = []
  if (storage) {
    for (const [key, value] of Object.entries(plan.storage)) {
      const local = storage.getItem(key)
      if (local === null) storageAdded.push(key)
      else if (!sameValue(local, value)) storageChanged.push(key)
    }
  }
  return {
    created: plan.created, songCount: plan.songs.length, keyCount: Object.keys(plan.storage).length,
    added, replaced, same, audioKept, storageChanged, storageAdded,
    progressNewer: practisedSince(storage, created), conflicts: replaced.length + storageChanged.length
  }
}

// A fresh id for the copy of a song kept beside the one already here: `<id>-r<base36 time>`, at most 80 characters,
// never one that is taken (here or in the backup). An earlier copy's suffix is replaced, not stacked.
export function copySongId(id, taken, now = Date.now()) {
  const stem = id.replace(/-r[0-9a-z]{6,10}$/, '')
  for (let n = 0; ; n++) {
    const suffix = '-r' + (now + n).toString(36)
    const candidate = stem.slice(0, 80 - suffix.length) + suffix
    if (!taken.has(candidate) && SONG_ID.test(candidate)) return candidate
  }
}
const RESTORED = ' (restored)'
const copyTitle = (title) => {
  const base = title.endsWith(RESTORED) ? title.slice(0, -RESTORED.length) : title
  return base.slice(0, LIMIT.text - RESTORED.length) + RESTORED
}

// Keep both: values of the same key from this device (`a`) and the backup (`b`), merged so that the better of the two survives.
// Each returns the merged value, or undefined to leave this device's value alone.
const dict = (a, b, merge) => {
  if (!plain(a) || !plain(b)) return undefined
  const out = {}
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (RESERVED.includes(key)) continue
    const x = Object.hasOwn(a, key) ? a[key] : undefined, y = Object.hasOwn(b, key) ? b[key] : undefined
    out[key] = x === undefined ? y : y === undefined ? x : (merge(x, y) ?? x)
  }
  return out
}
const best = (...fields) => (x, y) => {
  if (!plain(x) || !plain(y)) return undefined
  const out = { ...y, ...x }
  for (const field of fields) if (isNum(x[field]) || isNum(y[field])) out[field] = Math.max(isNum(x[field]) ? x[field] : -Infinity, isNum(y[field]) ? y[field] : -Infinity)
  return out
}
const mergeRecord = best('accuracy', 'stars', 'tries', 'at')
const mergeExam = (x, y) => {
  const out = best('percent', 'tries', 'at')(x, y)
  if (!out) return undefined
  out.passed = x.passed === true || y.passed === true
  return out
}
const mergeStep = (x, y) => {
  const out = best('best', 'tries')(x, y)
  if (!out) return undefined
  out.passed = x.passed === true || y.passed === true
  return out
}
const mergeContext = (x, y) => {      // one entry per practice context: the better run (accuracy, then stars, then the newer)
  if (!plain(x) || !plain(y)) return undefined
  const rank = (e) => [isNum(e.acc) ? e.acc : -1, isNum(e.stars) ? e.stars : -1, isNum(e.at) ? e.at : -1]
  const a = rank(x), b = rank(y)
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i] ? x : y
  return x
}
function mergeCourse(a, b) {
  if (!plain(a) || !plain(b)) return undefined
  const out = { ...b, ...a }
  out.lessons = dict(a.lessons, b.lessons, (l, r) => dict(l, r, mergeRecord)) ?? a.lessons
  out.exams = dict(a.exams, b.exams, mergeExam) ?? a.exams
  if (Array.isArray(a.unlocked) && Array.isArray(b.unlocked)) out.unlocked = [...new Set([...a.unlocked, ...b.unlocked])].sort((x, y) => x - y)
  if (isNum(a.seconds) && isNum(b.seconds)) out.seconds = Math.max(a.seconds, b.seconds)
  return out
}
const SCORE_KEY = /^lumi\.(best|bestacc|game|lesson|exercise)\./
const FLAG_KEY = /^lumi\.(fav|lessonwatched|lessonpractised)\./
function mergeStored(key, a, b) {
  if (SCORE_KEY.test(key)) return isNum(a) && isNum(b) ? Math.max(a, b) : undefined
  if (FLAG_KEY.test(key)) return typeof a === 'boolean' && typeof b === 'boolean' ? a || b : undefined
  if (key === 'lumi.days') return dict(a, b, (x, y) => (isNum(x) && isNum(y) ? Math.max(x, y) : undefined))
  // the merged map keeps the best 12 contexts (highest accuracy, then newest) so the restore's own size check still accepts it
  if (key.startsWith('lumi.bestctx.')) { const merged = dict(a, b, mergeContext); return merged === undefined ? undefined : capContexts(merged) }
  if (key === 'lumi.course') return mergeCourse(a, b)
  if (key === 'lumi.practice' && a?.v === 1 && b?.v === 1) {
    const items = dict(parseStats(a).items, parseStats(b).items, (x, y) => ({
      ...(x.lastAt >= y.lastAt ? x : y), plays: Math.max(x.plays, y.plays),
      best: dict(x.best, y.best, Math.max)
    }))
    return { v: 1, items }
  }
  if (key.startsWith('lumi.guided.progress.')) return dict(a, b, (sa, sb) => dict(sa, sb, mergeStep))
  return undefined
}
// the string to store for `key` when both are kept: null leaves this device's value as it is
export function mergedStorageValue(key, localRaw, backupRaw) {
  if (localRaw === null) return backupRaw
  const a = parse(localRaw), b = parse(backupRaw)
  if (!a) return backupRaw             // this device's value is damaged: the backup's is better than nothing
  if (!b || sameValue(localRaw, backupRaw)) return null
  let merged
  try { merged = mergeStored(key, a.value, b.value) } catch { return null }
  if (merged === undefined || !validStoredValue(key, merged)) return null
  const text = JSON.stringify(merged)
  return sameValue(localRaw, text) ? null : text
}

const SONG_KEY = /^(lumi\.[\w.-]+\.imported:)([A-Za-z0-9_-]+)(\.parts-v1\.[0-9a-f]{8}|\.cover-v1\.[\w-]+\.\d+-\d+)?$/
// Everything a restore would write, worked out before anything is written.
function planWrites(plan, existing, storage, choice, now, matches) {
  const byId = new Map(existing.map((record) => [record.id, record]))
  const taken = new Set([...byId.keys(), ...plan.songs.map((song) => song.id)])
  const songs = [], copied = new Map()       // copied: the id a song has in the backup -> the id of its copy
  for (const song of plan.songs) {
    const old = byId.get(song.id)
    if (choice === RESTORE_KEEP_BOTH) {
      if (!old) songs.push(song)
      else if (sameSong(song, old, matches)) {      // already here: no second copy, but a recording this device lacks is added
        if (!hasRecording(old) && hasRecording(song)) songs.push({ ...old, audio: song.audio })
        continue
      }
      else {
        const id = copySongId(song.id, taken, now)
        taken.add(id)
        songs.push({ ...song, id, title: copyTitle(song.title) })
        copied.set(song.id, id)
      }
    } else songs.push(song.audio == null && hasRecording(old) ? { ...song, audio: old.audio } : song)   // the recording on this device stays
  }
  const values = new Map()
  for (const [key, value] of Object.entries(plan.storage)) {
    if (choice !== RESTORE_KEEP_BOTH) { values.set(key, value); continue }
    // Keep setups and arrangement scores with the score they describe. Plain
    // whole-song scores still merge by the better result on the original.
    const [, start, id, suffix] = SONG_KEY.exec(key) || []
    if (copied.has(id) && (suffix || start === 'lumi.bookmarks.imported:' || start.startsWith('lumi.guided.'))) {
      values.set(start + copied.get(id) + (suffix || ''), value)
      continue
    }
    const merged = mergedStorageValue(key, storage.getItem(key), value)
    if (merged !== null) values.set(key, merged)
  }
  return { songs, values }
}

// restoreBackup(file, { saveSongs, storage, listSongs?, choose?, confirm? }) -> { restored, songs, keys }
//   saveSongs(songs, checkCurrent): validates the snapshot inside one transaction, then saves every song or none.
//   listSongs(): the songs saved here now (importer.js listImported), so a song with the same id can be compared, kept, or given the
//     recording it already has. Without it nothing here counts as saved.
//   choose(summary, plan): RESTORE_REPLACE, RESTORE_KEEP_BOTH or RESTORE_CANCEL (summary: planRestore's; plan: readBackup's).
//     confirm(plan, summary): the older form, true to replace and false to cancel. Declining writes nothing.
let restoring = 0, restoreRevision = 0
export const backupRestoreRevision = () => restoring ? null : restoreRevision

export async function restoreBackup(file, options) {
  // one restore at a time: two dialogs or two interleaved writes and rollbacks could leave a mix of both backups
  if (restoring > 0) throw new BackupError(tr('Another backup is being restored. Finish that one first.'))
  restoring++
  restoreRevision++
  try { return await applyBackup(file, options) } finally { restoring-- }
}

// A conflict-free preview offers a single Restore button. A save that finishes
// while the question is open must not turn that into an unseen replacement.
const changedDuringRestore = () => fail(tr('Your songs or progress changed while the backup was open. Open the backup again to review the changes.'))
async function checkReplacements(songs, preview, local) {
  const before = new Map(preview.map((record) => [record.id, record]))
  const after = new Map(local.map((record) => [record.id, record]))
  for (const song of songs) {
    const a = before.get(song.id), b = after.get(song.id)
    if (a === b) continue
    if (!a || !b || a.edited !== b.edited || songShape(a) !== songShape(b)) changedDuringRestore()
    // Progress-only backups keep the latest local audio by design.
    if (hasRecording(song) && (hasRecording(a) !== hasRecording(b) ||
        (hasRecording(a) && !await recordingsEqual(a.audio, b.audio)))) changedDuringRestore()
  }
}

async function applyBackup(file, { saveSongs, storage, confirm, choose, listSongs, now = Date.now() }) {
  const plan = await readBackup(file)
  const listed = async () => (listSongs ? await listSongs() : [])
  const preview = await listed()
  const summary = planRestore(plan, preview, storage, await matchedRecordings(plan, preview))
  const shown = new Map(Object.keys(plan.storage).map((key) => [key, storage.getItem(key)]))
  let choice = choose ? await choose(summary, plan) : await confirm(plan, summary)
  if (choice === true) choice = RESTORE_REPLACE
  if (choice !== RESTORE_REPLACE && choice !== RESTORE_KEEP_BOTH) return { restored: false, songs: 0, keys: 0 }
  // the songs here are read again after the question: the answer can take a while, and a recording must be the one stored now
  const revision = songWriteRevision()
  const checkCurrent = () => { if (songWriteRevision() !== revision) changedDuringRestore() }
  const local = await listed()
  const matches = choice === RESTORE_KEEP_BOTH ? await matchedRecordings(plan, local) : null
  if (choice === RESTORE_REPLACE) {
    await checkReplacements(plan.songs, preview, local)
    for (const [key, value] of shown) {
      const current = storage.getItem(key)
      if (current !== value && !sameValue(current, plan.storage[key])) changedDuringRestore()
    }
  }
  const { songs, values } = planWrites(plan, local, storage, choice, now, matches)
  if (plan.songs.length) checkCurrent()
  const written = new Map()       // key -> its value before the restore (null: there was none)
  const putBack = () => {
    // A newer save may have landed during the asynchronous song transaction.
    // Free space before restoring the previous values, even at full quota.
    const ours = [...written].filter(([key]) => storage.getItem(key) === values.get(key))
    for (const [key] of ours) storage.removeItem(key)
    for (const [key, value] of ours) if (value !== null) storage.setItem(key, value)
  }
  try {
    for (const [key, value] of values) {
      const old = storage.getItem(key)
      storage.setItem(key, value)
      written.set(key, old)
    }
    if (songs.length) await saveSongs(songs, checkCurrent)
  } catch (e) {
    try { putBack() } catch (rollbackError) {
      if (!(rollbackError instanceof Error)) throw rollbackError
      throw new BackupError(tr('Restore failed and some settings could not be recovered. Keep your backup and restart Keylight before making further changes.'))
    }
    throw e
  }
  return { restored: true, songs: songs.length, keys: values.size }
}
