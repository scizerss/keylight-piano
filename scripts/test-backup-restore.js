// Run with node scripts/test-backup-restore.js. The restore choice (replace, keep both, cancel), recordings that stay on the device,
// text clamping, the automatic backup that pauses when something cannot be included, the Android size limit, and the restore dialog
// (a small fake DOM: no browser here).
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

// ---------- a tiny DOM: just what backup.js uses ----------
class FakeEl {
  constructor(tag) { this.tag = tag; this.children = []; this.parent = null; this.listeners = new Map(); this.className = ''; this.textContent = ''; this.attrs = {}; this.disabled = false; this.hidden = false; this.connected = false }
  get isConnected() { return this.connected }
  append(...nodes) { for (const n of nodes) { n.parent = this; this.children.push(n); n.link(this.connected) } }
  link(value) { this.connected = value; for (const c of this.children) c.link(value) }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; this.link(false) }
  setAttribute(k, v) { this.attrs[k] = v }
  addEventListener(type, fn, opts = {}) { const list = this.listeners.get(type) || []; list.push({ fn, once: !!opts.once }); this.listeners.set(type, list) }
  emit(type, event = {}) {
    for (const l of [...(this.listeners.get(type) || [])]) {
      if (l.once) this.listeners.set(type, this.listeners.get(type).filter((x) => x !== l))
      l.fn(event)
    }
  }
  focus() { document.activeElement = this }
  click() { if (this.onclick) return this.onclick() }
  all() { return [this, ...this.children.flatMap((c) => c.all())] }
  text() { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join('\n') }
}
class FakeDialog extends FakeEl {
  constructor() { super('dialog'); this.open = false }
  showModal() { this.open = true }
  close() { if (!this.open) return; this.open = false; this.emit('close') }       // Escape does exactly this in a browser
}
globalThis.HTMLDialogElement = FakeDialog
globalThis.document = {
  body: Object.assign(new FakeEl('body'), { connected: true }), activeElement: null, visibilityState: 'visible',
  createElement: (tag) => (tag === 'dialog' ? new FakeDialog() : new FakeEl(tag)), addEventListener() {}
}
globalThis.location = { search: '?platform=android', href: 'keylight-app://app/index.html?platform=android' }
const realSetTimeout = globalThis.setTimeout
globalThis.setTimeout = (fn, ms, ...args) => (ms >= 1000 ? 0 : realSetTimeout(fn, ms, ...args))     // the 60 s object-URL timer must not hold the process open
const tick = () => new Promise((resolve) => realSetTimeout(resolve, 5))
const dialogs = () => document.body.children.filter((c) => c.tag === 'dialog')
const labels = (dialog) => dialog.all().filter((e) => e.tag === 'button').map((e) => e.textContent)
const press = (dialog, label) => dialog.all().find((e) => e.tag === 'button' && e.textContent === label).click()

class MemoryStorage {
  constructor(entries = {}) { this.map = new Map(Object.entries(entries)); this.full = null }
  get length() { return this.map.size }
  key(i) { return [...this.map.keys()][i] ?? null }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null }
  setItem(k, v) { if (k === this.full) throw new Error('QuotaExceededError'); this.map.set(k, String(v)) }
  removeItem(k) { this.map.delete(k) }
  snapshot() { return Object.fromEntries(this.map) }
}
const bytes = Uint8Array.from({ length: 256 * 3 }, (_, i) => i % 256)
const record = (id, extra = {}) => ({
  id, file: 'imported:' + id, title: 'Song ' + id, artist: 'A', album: '', duration: 12, tempo: 100,
  notes: [{ pitch: 60, start: 0, dur: 0.5, vel: 100, hand: 'right', finger: 1 }, { pitch: 43, start: 0.5, dur: 1, vel: 70, hand: 'left', finger: 5 }],
  timeSignature: { beats: 3, beatType: 4 }, parts: [{ index: 0, name: 'Piano', channel: 0, program: 0, hand: null }], bars: [0, 1.8],
  score: null, cover: null, lyrics: null, lyricsFromFile: false, audio: null, source: 'audio', added: 1700000000000, ...extra
})
const asFile = (blob) => new File([blob], 'backup.keylightbackup')
const WHEN = new Date(2026, 10, 6, 9, 5)                       // when the test backups are made
const NEWER = new Date(2026, 11, 1).getTime()                  // after them

async function main() {
  const root = (f) => pathToFileURL(path.join(__dirname, '..', 'renderer', f)).href
  const backup = await import(root('backup.js'))
  const importer = await import(root('importer.js'))
  const { SHARE_LIMIT_BYTES } = await import(root('export-limit.js'))
  const { createBackup, createProgressOnlyBackup, readBackup, restoreBackup, planRestore, copySongId, mergedStorageValue, chooseRestore, restoreText, runAutoBackup,
    AUTO_BACKUP_KEY, AUTO_BACKUP_ISSUE_KEY, readAutoBackupIssue, autoBackupIssueText, manualBackupMaxBytes, mountBackupControls, RECORDINGS_TOO_LARGE,
    RESTORE_REPLACE, RESTORE_KEEP_BOTH, RESTORE_CANCEL } = backup
  let n = 0
  const check = async (label, fn) => { await fn(); n++; process.stdout.write('ok ' + label + '\n') }

  // a fake song database: whole records, put as one batch (importer.js saveImportedBatch)
  const database = (records) => {
    const db = new Map(records.map((r) => [r.id, r]))
    const calls = { saves: 0, fail: false }
    return {
      db, calls,
      listSongs: async () => [...db.values()],
      saveSongs: async (songs) => {
        calls.saves++
        if (calls.fail) throw new Error('disk full')
        for (const song of songs) db.set(song.id, { ...song, file: 'imported:' + song.id })
      }
    }
  }
  const restoreWith = (blob, { storage, choice, db, now = 1700000000000 }, seen = {}) => restoreBackup(asFile(blob), {
    storage, listSongs: db.listSongs, saveSongs: db.saveSongs, now,
    choose: (summary, plan) => { seen.summary = summary; seen.plan = plan; return typeof choice === 'function' ? choice(summary) : choice }
  })
  const make = async (songs, storage, progressOnly = false) => (await (progressOnly ? createProgressOnlyBackup : createBackup)({ songs, storage: new MemoryStorage(storage), now: WHEN })).blob

  // ---------- recordings stay ----------
  await check('a progress-only restore keeps the recording already on this device for the same song, and leaves other songs alone', async () => {
    const mine = new File([bytes], 'mine.m4a', { type: 'audio/mp4' })
    const other = new File([bytes.slice(0, 10)], 'other.m4a', { type: 'audio/mp4' })
    const db = database([record('imp-a', { audio: mine }), record('imp-keep', { audio: other })])
    const blob = await make([record('imp-a', { audio: mine }), record('imp-b')], { 'lumi.streak.count': '4' }, true)
    const seen = {}
    const r = await restoreWith(blob, { storage: new MemoryStorage(), choice: RESTORE_REPLACE, db }, seen)
    assert.deepEqual(r, { restored: true, songs: 2, keys: 1 })
    assert.equal(db.db.get('imp-a').audio, mine, 'the same Blob: nothing was copied or lost')
    assert.equal(db.db.get('imp-keep').audio, other, 'a song that is not in the backup is untouched')
    assert.equal(db.db.get('imp-b').audio, null, 'a new song with no recording has none')
    assert.equal(seen.summary.audioKept, 1)
    assert.equal(seen.summary.same, 1)
    assert.deepEqual(seen.summary.added.map((s) => s.id), ['imp-b'])
    assert.equal(seen.summary.conflicts, 0, 'nothing here differs from the backup: nothing to choose')
  })

  await check('a backup that has the recording replaces the one on this device (the backup wins)', async () => {
    const mine = new File([bytes.slice(0, 5)], 'mine.m4a', { type: 'audio/mp4' })
    const db = database([record('imp-a', { audio: mine })])
    const blob = await make([record('imp-a', { audio: new File([bytes], 'theirs.m4a', { type: 'audio/mp4' }) })], {})
    await restoreWith(blob, { storage: new MemoryStorage(), choice: RESTORE_REPLACE, db })
    assert.equal(db.db.get('imp-a').audio.name, 'theirs.m4a')
    assert.equal(db.db.get('imp-a').audio.size, bytes.length)
  })

  await check('without a dialog the plain question names the real song and entry counts', async () => {
    const saved = globalThis.HTMLDialogElement, realConfirm = globalThis.confirm
    let asked = ''
    globalThis.HTMLDialogElement = undefined
    globalThis.confirm = (text) => { asked = text; return true }
    try {
      assert.equal(await chooseRestore({ created: WHEN.toISOString(), songCount: 3, keyCount: 12, added: [], replaced: [], storageChanged: [], conflicts: 0 }), RESTORE_REPLACE)
      assert.match(asked, /3 songs and 12 saved settings and progress entries/)
    } finally { globalThis.HTMLDialogElement = saved; globalThis.confirm = realConfirm }
  })

  await check('keep both adds a recording this device lacks to the same song instead of dropping it', async () => {
    const theirs = new File([bytes], 'theirs.m4a', { type: 'audio/mp4' })
    const db = database([record('imp-a')])
    const blob = await make([record('imp-a', { audio: theirs })], { 'lumi.streak.count': '4' })
    const r = await restoreWith(blob, { storage: new MemoryStorage({ 'lumi.streak.count': '7' }), choice: RESTORE_KEEP_BOTH, db })
    assert.equal(r.songs, 1)
    assert.equal(db.db.size, 1, 'no second copy of an identical song')
    assert.equal(db.db.get('imp-a').audio.size, bytes.length)
  })

  await check('a second restore while one is running is refused and writes nothing', async () => {
    const db = database([])
    const blob = await make([record('imp-a')], { 'lumi.streak.count': '4' })
    let release
    const gate = new Promise((resolve) => { release = resolve })
    const storage = new MemoryStorage()
    const first = restoreWith(blob, { storage, choice: async () => { await gate; return RESTORE_REPLACE }, db })
    await new Promise((resolve) => setTimeout(resolve, 20))
    await assert.rejects(restoreWith(blob, { storage, choice: RESTORE_REPLACE, db }), /Another backup is being restored/)
    assert.equal(db.db.size, 0)
    release()
    assert.equal((await first).restored, true)
    assert.equal(db.db.size, 1)
  })

  await check('clipping song text passes damaged records through so they are left out and named, not a crash', async () => {
    assert.equal(importer.clipSongText(null), null)
    const r = await createBackup({ songs: [null, record('imp-a')], storage: new MemoryStorage(), now: WHEN })
    assert.equal(r.songs, 1); assert.equal(r.skipped.length, 1)
  })

  // ---------- cancel, replace ----------
  await check('cancel writes nothing, in the new form and the old boolean form', async () => {
    for (const choice of [RESTORE_CANCEL, 'something else', false]) {
      const storage = new MemoryStorage({ 'lumi.streak.count': '9' }), before = storage.snapshot()
      const db = database([record('imp-a', { title: 'Mine' })])
      const blob = await make([record('imp-a'), record('imp-b')], { 'lumi.streak.count': '4' })
      const r = await restoreWith(blob, { storage, choice, db })
      assert.equal(r.restored, false)
      assert.deepEqual(storage.snapshot(), before)
      assert.equal(db.calls.saves, 0)
      assert.equal(db.db.get('imp-a').title, 'Mine')
    }
    const storage = new MemoryStorage({ 'lumi.streak.count': '9' })
    const db = database([])
    const old = await restoreBackup(asFile(await make([record('imp-a')], { 'lumi.streak.count': '4' })), { storage, saveSongs: db.saveSongs, confirm: async () => false })
    assert.deepEqual(old, { restored: false, songs: 0, keys: 0 })
    assert.equal(db.calls.saves, 0)
    const ok = await restoreBackup(asFile(await make([record('imp-a')], { 'lumi.streak.count': '4' })), { storage, saveSongs: db.saveSongs, confirm: async () => true })
    assert.deepEqual(ok, { restored: true, songs: 1, keys: 1 })
    assert.equal(storage.getItem('lumi.streak.count'), '4')
  })

  await check('replace still replaces: the backup wins for songs and entries, and the summary says what differs and what is newer here', async () => {
    const storage = new MemoryStorage({ 'lumi.streak.count': '9', 'lumi.best.s': '5', 'lumi.keepme': '1', 'lumi.days': JSON.stringify({ '2026-12-01': 3 }) })
    const db = database([record('imp-a', { title: 'Edited here', edited: NEWER }), record('imp-c')])
    const blob = await make([record('imp-a'), record('imp-b')], { 'lumi.streak.count': '4', 'lumi.best.s': '2', 'lumi.days': JSON.stringify({ '2026-11-05': 1 }) })
    const seen = {}
    const r = await restoreWith(blob, { storage, choice: RESTORE_REPLACE, db }, seen)
    assert.deepEqual(r, { restored: true, songs: 2, keys: 3 })
    assert.equal(db.db.get('imp-a').title, 'Song imp-a')
    assert.ok(db.db.has('imp-b') && db.db.has('imp-c'))
    assert.equal(storage.getItem('lumi.streak.count'), '4')
    assert.equal(storage.getItem('lumi.best.s'), '2', 'replace means the backup wins, even with a lower score')
    assert.equal(storage.getItem('lumi.keepme'), '1', 'what the backup does not hold stays')
    const s = seen.summary
    assert.deepEqual(s.replaced, [{ id: 'imp-a', title: 'Song imp-a', keepsAudio: false, localNewer: true }])
    assert.deepEqual(s.storageChanged.sort(), ['lumi.best.s', 'lumi.days', 'lumi.streak.count'])
    assert.equal(s.progressNewer, true, 'a day played after the backup was made')
    assert.equal(s.conflicts, 4)
    const text = restoreText(s)
    assert.match(text.lines.join('\n'), /1 song differs from the copy on this device \(Song imp-a\)/)
    assert.match(text.lines.join('\n'), /Edited on this device after the backup was made: Song imp-a/)
    assert.match(text.lines.join('\n'), /3 progress or settings entries differ/)
    assert.match(text.recordings, /Recordings already on this device are kept when the backup has none/)
    assert.ok(![text.lead, text.recordings, text.explain, ...text.lines].join('').includes('—'), 'no em dashes in the copy')
  })

  // ---------- keep both ----------
  await check('keep both adds the backup’s different songs as copies with a valid unique id, never touches the originals, and keeps the better score', async () => {
    const local = {
      'lumi.streak.count': '9', 'lumi.best.s': '5', 'lumi.best.t': '1', 'lumi.bestacc.s': '70', 'lumi.game.q': '2', 'lumi.lesson.l.PLAY': '1', 'lumi.exercise.e.0.both': '4',
      'lumi.fav.a': 'true', 'lumi.days': JSON.stringify({ '2026-11-01': 10, '2026-11-02': 1 }), 'lumi.only.here': '1'
    }
    const theirs = {
      'lumi.streak.count': '4', 'lumi.best.s': '2', 'lumi.best.t': '3', 'lumi.bestacc.s': '90', 'lumi.game.q': '1', 'lumi.lesson.l.PLAY': '3', 'lumi.exercise.e.0.both': '2',
      'lumi.fav.a': 'false', 'lumi.fav.b': 'true', 'lumi.days': JSON.stringify({ '2026-11-01': 2, '2026-11-03': 5 }), 'lumi.new.key': '1'
    }
    const storage = new MemoryStorage(local)
    const mine = new File([bytes], 'mine.m4a', { type: 'audio/mp4' })
    const db = database([record('imp-a', { title: 'My version', audio: mine, edited: NEWER }), record('imp-same')])
    const blob = await make([record('imp-a'), record('imp-same'), record('imp-b'), record('imp-a-r1abc2def')], theirs)
    const seen = {}
    const before = db.db.get('imp-a')
    const r = await restoreWith(blob, { storage, choice: RESTORE_KEEP_BOTH, db, now: 1800000000000 }, seen)
    assert.equal(r.restored, true)
    assert.equal(db.db.get('imp-a'), before, 'the song on this device is not replaced')
    assert.equal(db.db.get('imp-a').audio, mine)
    const copies = [...db.db.keys()].filter((id) => !['imp-a', 'imp-same', 'imp-b', 'imp-a-r1abc2def'].includes(id))
    assert.deepEqual(copies, ['imp-a-r' + (1800000000000).toString(36)])
    assert.match(copies[0], /^[A-Za-z0-9_-]{1,80}$/)
    assert.equal(db.db.get(copies[0]).title, 'Song imp-a (restored)')
    assert.equal(db.db.get(copies[0]).audio, null, 'a copy does not take the recording of the original')
    assert.ok(db.db.has('imp-b'), 'a song that is not here is added as it is')
    assert.equal(r.songs, 3, 'imp-same already is here, so it gets no second copy')
    assert.equal(seen.summary.same, 1)
    const get = (k) => storage.getItem(k)
    assert.equal(get('lumi.streak.count'), '9', 'this device wins for everything that is not a score')
    assert.equal(get('lumi.best.s'), '5'); assert.equal(get('lumi.best.t'), '3'); assert.equal(get('lumi.bestacc.s'), '90')
    assert.equal(get('lumi.game.q'), '2'); assert.equal(get('lumi.lesson.l.PLAY'), '3'); assert.equal(get('lumi.exercise.e.0.both'), '4')
    assert.equal(get('lumi.fav.a'), 'true'); assert.equal(get('lumi.fav.b'), 'true')
    assert.deepEqual(JSON.parse(get('lumi.days')), { '2026-11-01': 10, '2026-11-02': 1, '2026-11-03': 5 })
    assert.equal(get('lumi.only.here'), '1'); assert.equal(get('lumi.new.key'), '1')
    assert.equal(r.keys, 6, 'only the keys that changed were written (best.t, bestacc.s, lesson, fav.b, days, new.key)')
  })

  await check('a copy’s id stays within 80 characters, never stacks suffixes, and avoids ids in this device and in the backup', async () => {
    const long = 'x'.repeat(80)
    const id = copySongId(long, new Set([long]), 1800000000000)
    assert.ok(id.length <= 80 && /^[A-Za-z0-9_-]{1,80}$/.test(id) && id !== long && id.endsWith('-r' + (1800000000000).toString(36)))
    assert.equal(copySongId('imp-a-r1abc2def', new Set(), 1800000000000), 'imp-a-r' + (1800000000000).toString(36))
    const taken = new Set(['imp-a', 'imp-a-r' + (1800000000000).toString(36)])
    assert.equal(copySongId('imp-a', taken, 1800000000000), 'imp-a-r' + (1800000000001).toString(36))
    // end to end: both an 80-character id and a title near the limit survive
    const db = database([record(long, { title: 'T'.repeat(300) })])
    const blob = await make([record(long, { title: 'U'.repeat(300) })], {})
    await restoreWith(blob, { storage: new MemoryStorage(), choice: RESTORE_KEEP_BOTH, db, now: 1800000000000 })
    const added = [...db.db.values()].filter((s) => s.id !== long)
    assert.equal(added.length, 1)
    assert.ok(added[0].id.length <= 80 && added[0].title.length <= 300 && added[0].title.endsWith(' (restored)'))
    assert.ok(await readBackup(asFile(await make([added[0]], {}))), 'the copy can be backed up again')
  })

  await check('keep both merges course progress, guided steps and context bests without losing either side, and checks the result', async () => {
    const rec = (accuracy, stars, tries, at) => ({ accuracy, stars, tries, at })
    const courseA = { version: 1, lessons: { l1: { a: rec(0.9, 3, 2, 5), b: rec(0.5, 1, 1, 5) } }, exams: { e1: { percent: 70, passed: false, tries: 1, at: 5 } }, unlocked: [2], seconds: 100 }
    const courseB = { version: 1, lessons: { l1: { a: rec(0.6, 2, 4, 9), c: rec(1, 5, 1, 9) }, l2: { x: rec(0.8, 3, 1, 9) } }, exams: { e1: { percent: 90, passed: true, tries: 2, at: 9 } }, unlocked: [2, 3], seconds: 50 }
    const merged = JSON.parse(mergedStorageValue('lumi.course', JSON.stringify(courseA), JSON.stringify(courseB)))
    assert.deepEqual(merged.lessons.l1.a, rec(0.9, 3, 4, 9))
    assert.deepEqual(merged.lessons.l1.b, rec(0.5, 1, 1, 5)); assert.deepEqual(merged.lessons.l1.c, rec(1, 5, 1, 9)); assert.ok(merged.lessons.l2.x)
    assert.deepEqual(merged.exams.e1, { percent: 90, passed: true, tries: 2, at: 9 })
    assert.deepEqual(merged.unlocked, [2, 3]); assert.equal(merged.seconds, 100)
    const stepsA = { '1-4': { 'right.PLAY.60': { passed: false, best: 0.4, tries: 3 } } }
    const stepsB = { '1-4': { 'right.PLAY.60': { passed: true, best: 0.9, tries: 1 } }, '5-8': { 'left.PLAY.80': { passed: true, best: 1, tries: 1 } } }
    assert.deepEqual(JSON.parse(mergedStorageValue('lumi.guided.progress.song', JSON.stringify(stepsA), JSON.stringify(stepsB))),
      { '1-4': { 'right.PLAY.60': { passed: true, best: 0.9, tries: 3 } }, '5-8': { 'left.PLAY.80': { passed: true, best: 1, tries: 1 } } })
    const ctxA = { 'both.song.all': { acc: 80, stars: 3, rate: 1, keys: 49, at: 5 }, 'left.song.all': { acc: 60, stars: 2, rate: 1, keys: 49, at: 5 } }
    const ctxB = { 'both.song.all': { acc: 85, stars: 3, rate: 1, keys: 49, at: 9 }, 'right.part.all': { acc: 70, stars: 2, rate: 1, keys: 49, at: 9 } }
    assert.deepEqual(JSON.parse(mergedStorageValue('lumi.bestctx.song', JSON.stringify(ctxA), JSON.stringify(ctxB))),
      { 'both.song.all': ctxB['both.song.all'], 'left.song.all': ctxA['left.song.all'], 'right.part.all': ctxB['right.part.all'] })
    // nothing to change: null; a missing local value takes the backup's; a damaged one too; a value that would not pass the checks is not written
    assert.equal(mergedStorageValue('lumi.best.s', '5', '5'), null)
    assert.equal(mergedStorageValue('lumi.best.s', null, '5'), '5')
    assert.equal(mergedStorageValue('lumi.best.s', '{oops', '5'), '5')
    assert.equal(mergedStorageValue('lumi.best.s', '5', '"x"'), null)
    assert.equal(mergedStorageValue('lumi.best.s', '2', '4'), '4')
    assert.equal(mergedStorageValue('lumi.best.s', '2', '7'), null, 'a result the restore would refuse is not written')
    for (const bad of ['__proto__', 'constructor']) {
      const polluted = JSON.parse(`{"version":1,"lessons":{"${bad}":{"x":${JSON.stringify(rec(1, 1, 1, 1))}}},"exams":{},"unlocked":[],"seconds":0}`)
      const out = JSON.parse(mergedStorageValue('lumi.course', JSON.stringify(courseA), JSON.stringify(polluted)) ?? JSON.stringify(courseA))
      assert.equal(Object.keys(out.lessons).includes(bad), false)
    }
    assert.equal(Object.prototype.x, undefined)
  })

  // ---------- atomic ----------
  await check('a failed song save rolls the settings back and writes no song, for replace and for keep both', async () => {
    for (const choice of [RESTORE_REPLACE, RESTORE_KEEP_BOTH]) {
      const storage = new MemoryStorage({ 'lumi.streak.count': '9', 'lumi.best.s': '1' }), before = storage.snapshot()
      const db = database([record('imp-a', { title: 'Mine' })])
      db.calls.fail = true
      const blob = await make([record('imp-a'), record('imp-b')], { 'lumi.streak.count': '4', 'lumi.best.s': '6', 'lumi.new': '1' })
      await assert.rejects(restoreWith(blob, { storage, choice, db }), /disk full/)
      assert.deepEqual(storage.snapshot(), before, choice)
      assert.equal(db.db.size, 1); assert.equal(db.db.get('imp-a').title, 'Mine')
    }
  })

  await check('planRestore only reads: same input, same answer, nothing written', async () => {
    const storage = new MemoryStorage({ 'lumi.best.s': '5' }), before = storage.snapshot()
    const plan = await readBackup(asFile(await make([record('imp-a'), record('imp-b')], { 'lumi.best.s': '2' })))
    const existing = [record('imp-a', { title: 'Mine' })]
    const a = planRestore(plan, existing, storage), b = planRestore(plan, existing, storage)
    assert.deepEqual(a, b)
    assert.deepEqual(storage.snapshot(), before)
    assert.equal(a.replaced.length, 1); assert.equal(a.added.length, 1); assert.deepEqual(a.storageChanged, ['lumi.best.s'])
    assert.equal(planRestore(plan, [], storage).conflicts, 1, 'only the changed entry')
    assert.equal(planRestore(plan).conflicts, 0, 'without this device’s data there is nothing to compare')
  })

  // ---------- text length, importer ----------
  await check('the importer cuts metadata text to the length a backup takes, and keeps the edited time', async () => {
    const long = 'T'.repeat(301)
    const rec = importer.importedRecord({ ...record('imp-x'), title: long, artist: 'A'.repeat(400), album: 'B'.repeat(301), importNotice: 'N'.repeat(500),
      parts: [{ index: 0, name: long, channel: 0 }, null, 'x'], edited: 1800000000000 })
    assert.equal(rec.title.length, 300); assert.equal(rec.artist.length, 300); assert.equal(rec.album.length, 300)
    assert.equal(rec.importNotice.length, 400); assert.equal(rec.parts[0].name.length, 300); assert.equal(rec.parts[0].index, 0)
    assert.equal(rec.edited, 1800000000000)
    assert.equal('edited' in importer.importedRecord({ ...record('imp-y'), edited: 'soon' }), false)
    assert.equal('edited' in importer.importedRecord(record('imp-y')), false)
    const emoji = importer.clipText('a'.repeat(299) + '\u{1F600}')
    assert.equal(emoji.length, 299, 'a character is never cut in half')
  })

  const longTrack = () => record('imp-long', { parts: [{ index: 0, name: 'T'.repeat(301), channel: 0, program: 0, hand: null }] })
  await check('a song with a 301-character track name still backs up (the name is cut to 300), also from storage that already holds it', async () => {
    const made = await createBackup({ songs: [longTrack(), record('imp-b', { title: 'S'.repeat(305) })], storage: new MemoryStorage({ 'lumi.streak.count': '2' }), now: WHEN })
    assert.deepEqual(made.skipped, [])
    assert.equal(made.songs, 2)
    const plan = await readBackup(asFile(made.blob))
    assert.equal(plan.songs[0].parts[0].name, 'T'.repeat(300))
    assert.equal(plan.songs[1].title.length, 300)
  })

  // ---------- automatic backup ----------
  const fakeHost = () => {
    const calls = [], chunks = []
    const request = async (op, params = {}) => { calls.push(op); if (op === 'autoBackupBegin') return 'tok-12345678'; if (op === 'autoBackupChunk') chunks.push(Buffer.from(params.data, 'base64')); return true }
    return { request, calls, chunks }
  }
  const NOW = new Date(2026, 10, 22, 12, 0)
  await check('the automatic backup sends a song with a long track name (cut), clears an earlier warning, and stores no timestamp until saved', async () => {
    const storage = new MemoryStorage({ 'lumi.streak.count': '2', [AUTO_BACKUP_ISSUE_KEY]: JSON.stringify({ at: 1, songs: 1, settings: 0, skipped: [{ kind: 'song', title: 'Old', reason: 'x' }] }) })
    const host = fakeHost()
    assert.equal(await runAutoBackup({ listSongs: async () => [longTrack()], storage, request: host.request, now: NOW }), 'saved')
    assert.equal(storage.getItem(AUTO_BACKUP_ISSUE_KEY), null)
    assert.equal(storage.getItem(AUTO_BACKUP_KEY), String(NOW.getTime()))
    const plan = await readBackup(new File([Buffer.concat(host.chunks)], 'a.keylightbackup'))
    assert.equal(plan.songs.length, 1); assert.equal(plan.songs[0].parts[0].name.length, 300)
  })

  await check('when something cannot be included the automatic backup is paused: nothing is sent, the time stays, the issue is stored, and a clean save clears it', async () => {
    const storage = new MemoryStorage({ 'lumi.streak.count': '2' })
    const host = fakeHost()
    const broken = { ...record('imp-broken'), title: 'Broken', notes: [] }
    assert.equal(await runAutoBackup({ listSongs: async () => [record('imp-b'), broken], storage, request: host.request, now: NOW }), 'partial')
    assert.deepEqual(host.calls, [], 'the last good backup in the Files folder is not replaced or rotated')
    assert.equal(storage.getItem(AUTO_BACKUP_KEY), null)
    const issue = readAutoBackupIssue(storage)
    assert.equal(issue.songs, 1); assert.equal(issue.settings, 0); assert.equal(issue.skipped[0].title, 'Broken'); assert.equal(issue.at, NOW.getTime())
    assert.equal(autoBackupIssueText(issue), 'Automatic backup paused: 1 song could not be included (Broken). Your last good backup is kept.')
    assert.ok(!AUTO_BACKUP_ISSUE_KEY.startsWith('lumi.'), 'the warning never travels inside a backup')
    // again the next time the page hides: the time was not moved, so it tries at once
    assert.equal(await runAutoBackup({ listSongs: async () => [record('imp-b'), broken], storage, request: host.request, now: NOW }), 'partial')
    assert.equal(await runAutoBackup({ listSongs: async () => [record('imp-b')], storage, request: host.request, now: NOW }), 'saved')
    assert.equal(storage.getItem(AUTO_BACKUP_ISSUE_KEY), null)
    assert.equal(host.calls[0], 'autoBackupBegin')
    // a damaged setting alone does not pause it (one stale value must not stop every later backup): it is left out, the rest is saved
    const odd = new MemoryStorage({ 'lumi.days': 'not json', 'lumi.streak.count': '2' }), host2 = fakeHost()
    assert.equal(await runAutoBackup({ listSongs: async () => [record('imp-b')], storage: odd, request: host2.request, now: NOW }), 'saved')
    assert.equal(host2.calls[0], 'autoBackupBegin')
    assert.equal(odd.getItem(AUTO_BACKUP_ISSUE_KEY), null)
    assert.equal(autoBackupIssueText({ songs: 0, settings: 1, skipped: [] }), 'Automatic backup paused: 1 saved setting could not be included. Your last good backup is kept.')
    // the stored list holds at most 10 names: the count of the rest comes from the song total, not the list
    const ten = Array.from({ length: 10 }, (_v, i) => ({ kind: 'song', title: 'S' + i, reason: '' }))
    assert.match(autoBackupIssueText({ songs: 14, settings: 0, skipped: ten }), /14 songs could not be included \(S0, S1 and 12 more\)\./)
    for (const text of [autoBackupIssueText({ songs: 4, settings: 1, skipped: [{ kind: 'song', title: 'A', reason: '' }, { kind: 'song', title: 'B', reason: '' }, { kind: 'song', title: 'C', reason: '' }] })]) {
      assert.match(text, /4 songs and 1 saved setting could not be included \(A, B and 2 more\)\./)
      assert.ok(!text.includes('—'))
    }
    assert.equal(readAutoBackupIssue(new MemoryStorage({ [AUTO_BACKUP_ISSUE_KEY]: '{oops' })), null)
    assert.equal(readAutoBackupIssue(new MemoryStorage()), null)
  })

  await check('a Jam draft alone is not progress worth a backup', async () => {
    const host = fakeHost()
    const storage = new MemoryStorage({ 'lumi.jam.draft': '{"v":1}' })
    assert.equal(await runAutoBackup({ listSongs: async () => [], storage, request: host.request, now: NOW }), 'nothing')
    assert.deepEqual(host.calls, [])
  })

  // ---------- Android size limit ----------
  const fakeBig = (size, name = 'big.m4a') => { const f = new File([bytes], name, { type: 'audio/mp4' }); Object.defineProperty(f, 'size', { value: size }); return f }
  const bigLibrary = () => [record('imp-a', { audio: fakeBig(200 * 1024 * 1024) }), record('imp-c', { audio: fakeBig(100 * 1024 * 1024, 'c.m4a') }), record('imp-b')]
  await check('the phone limit applies on Android too: recordings are left out with the same notice (and the desktop has no limit)', async () => {
    assert.equal(manualBackupMaxBytes({ IS_ANDROID: true }), SHARE_LIMIT_BYTES)
    assert.equal(manualBackupMaxBytes({ IS_IOS: true }), SHARE_LIMIT_BYTES)
    assert.equal(manualBackupMaxBytes({}), Infinity)
    const result = await createBackup({ songs: bigLibrary(), storage: new MemoryStorage({ 'lumi.streak.count': '2' }), maxBytes: manualBackupMaxBytes({ IS_ANDROID: true }) })
    assert.equal(result.notice, RECORDINGS_TOO_LARGE); assert.equal(result.recordingsLeftOut, 2); assert.ok(result.blob.size <= SHARE_LIMIT_BYTES)
    // the real button, with the platform forced to Android (platform.js reads ?platform=android)
    const container = new FakeEl('div'), notices = [], downloads = []
    const realCreate = document.createElement
    document.createElement = (tag) => { const el = realCreate(tag); if (tag === 'a') { el.click = () => downloads.push(el) } return el }
    const controls = mountBackupControls(container, { listSongs: async () => bigLibrary(), saveSongs: async () => {}, storage: new MemoryStorage({ 'lumi.streak.count': '2' }), notice: (m) => notices.push(m), onRestored() {} })
    await controls.backup.onclick()
    document.createElement = realCreate
    assert.equal(downloads.length, 1)
    assert.match(notices[0], /Backup download requested: 3 songs/)
    assert.ok(notices[0].endsWith(RECORDINGS_TOO_LARGE), notices[0])
  })

  // ---------- the dialog ----------
  const summaryWith = (extra = {}) => ({ created: WHEN.toISOString(), songCount: 2, keyCount: 3, added: [], replaced: [], same: 0, audioKept: 0, storageChanged: [], storageAdded: [], progressNewer: false, conflicts: 0, ...extra })
  const conflicting = () => summaryWith({ replaced: [{ id: 'a', title: 'Song a', keepsAudio: true, localNewer: false }], storageChanged: ['lumi.best.s'], audioKept: 1, conflicts: 2 })

  await check('the restore dialog: three buttons when something differs, Cancel focused first, and every button answers', async () => {
    for (const [label, want] of [['Replace with backup', RESTORE_REPLACE], ['Keep both', RESTORE_KEEP_BOTH], ['Cancel', RESTORE_CANCEL]]) {
      const outer = new FakeEl('button'); outer.connected = true; document.body.append(outer); outer.focus()
      const asked = chooseRestore(conflicting())
      const [dialog] = dialogs()
      assert.ok(dialog.open); assert.match(dialog.className, /confirm-dialog/)
      assert.deepEqual(labels(dialog), ['Cancel', 'Keep both', 'Replace with backup'])
      assert.equal(document.activeElement.textContent, 'Cancel', 'focus starts on the safe choice')
      assert.equal(dialog.attrs['aria-labelledby'], 'restoreDialogTitle'); assert.equal(dialog.attrs['aria-describedby'], 'restoreDialogText')
      assert.match(dialog.text(), /1 song differs from the copy on this device \(Song a\)/)
      assert.match(dialog.text(), /Recordings already on this device are kept when the backup has none/)
      assert.ok(!dialog.text().includes('—'))
      press(dialog, label)
      assert.equal(await asked, want)
      assert.equal(dialogs().length, 0, 'the dialog removes itself')
      await tick()
      assert.equal(document.activeElement, outer, 'focus goes back to where it was')
      outer.remove()
    }
  })

  await check('Escape cancels, Tab stays inside, and with nothing to choose there is only Restore or Cancel', async () => {
    const asked = chooseRestore(conflicting())
    const [dialog] = dialogs()
    const buttons = dialog.all().filter((e) => e.tag === 'button')
    let prevented = 0
    const tab = (shiftKey) => dialog.emit('keydown', { key: 'Tab', shiftKey, preventDefault: () => prevented++ })
    buttons.at(-1).focus(); tab(false)
    assert.equal(document.activeElement, buttons[0]); assert.equal(prevented, 1)
    tab(true)
    assert.equal(document.activeElement, buttons.at(-1)); assert.equal(prevented, 2)
    buttons[1].focus(); tab(false)
    assert.equal(prevented, 2, 'inside the loop Tab is left to the browser')
    dialog.close()                                     // what Escape does
    assert.equal(await asked, RESTORE_CANCEL)
    const plain = chooseRestore(summaryWith({ added: [{ id: 'b', title: 'B' }] }))
    const [second] = dialogs()
    assert.deepEqual(labels(second), ['Cancel', 'Restore'])
    assert.match(second.text(), /1 song not on this device will be added/)
    assert.ok(!/Keep both|Replace/.test(second.text()))
    press(second, 'Restore')
    assert.equal(await plain, RESTORE_REPLACE)
  })

  await check('Settings > Restore a backup asks with the dialog, keeps both when asked, and says what it did', async () => {
    const storage = new MemoryStorage({ 'lumi.best.s': '2' })
    const db = database([record('imp-a', { title: 'Mine' })])
    const blob = await make([record('imp-a')], { 'lumi.best.s': '4' })
    const container = new FakeEl('div'), notices = [], restored = []
    const controls = mountBackupControls(container, { listSongs: db.listSongs, saveSongs: db.saveSongs, storage, notice: (m) => notices.push(m), onRestored: (r) => restored.push(r) })
    const input = container.all().find((e) => e.tag === 'input')
    input.files = [asFile(blob)]
    const running = input.onchange()
    await tick()
    assert.ok(controls.restore.disabled, 'the buttons wait while the question is open')
    press(dialogs()[0], 'Keep both')
    await running
    assert.equal(controls.restore.disabled, false)
    assert.equal(db.db.size, 2); assert.equal(db.db.get('imp-a').title, 'Mine')
    assert.equal(storage.getItem('lumi.best.s'), '4')
    assert.deepEqual(notices, ['Restored 1 song and your settings and progress']); assert.equal(restored.length, 1)
  })

  await check('Settings shows a warning row while the automatic backup is paused, with a Back up now button', async () => {
    const storage = new MemoryStorage()
    const container = new FakeEl('div')
    const controls = mountBackupControls(container, { listSongs: async () => [], saveSongs: async () => {}, storage, notice() {}, onRestored() {} })
    assert.equal(controls.warning.hidden, true)
    storage.setItem(AUTO_BACKUP_ISSUE_KEY, JSON.stringify({ at: 1, songs: 1, settings: 0, skipped: [{ kind: 'song', title: 'Broken', reason: 'x' }] }))
    controls.showIssue()
    assert.equal(controls.warning.hidden, false)
    assert.equal(controls.warning.attrs.role, 'status')
    assert.equal(controls.warning.all().find((e) => e.tag === 'p').textContent, 'Automatic backup paused: 1 song could not be included (Broken). Your last good backup is kept.')
    assert.equal(controls.backupNow.textContent, 'Back up now')
    storage.removeItem(AUTO_BACKUP_ISSUE_KEY)
    controls.showIssue()
    assert.equal(controls.warning.hidden, true)
  })

  await check('ios-host.js asks with the same dialog, lists the songs here, and sizes backups apart from songs; Android says its limit plainly', async () => {
    const fs = require('node:fs')
    const read = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8')
    const host = read('renderer', 'ios-host.js')
    assert.match(host, /chooseRestore/); assert.match(host, /listSongs: listImported/); assert.match(host, /choose: chooseRestore/)
    assert.match(host, /import \{ SHARE_LIMIT_BYTES \} from '\.\/export-limit\.js'/)
    assert.match(host, /isBackupName\(name\) \? SHARE_LIMIT_BYTES : maxIncomingBytes/)
    assert.ok(!host.includes('confirm(restorePrompt'), 'the old two-way confirm is gone from the Files path')
    // the native hosts are not part of this source tree: their checks run only where those files exist
    const native = (...p) => fs.existsSync(path.join(__dirname, '..', ...p))
    if (native('android', 'host-bootstrap.js')) assert.match(read('android', 'host-bootstrap.js'), /larger than 256 MB, the most Android can save at once/)
    if (native('ios', 'Keylight', 'IncomingFiles.swift') && native('ios', 'Keylight', 'SchemeHandler.swift')) {
      const swift = read('ios', 'Keylight', 'IncomingFiles.swift'), scheme = read('ios', 'Keylight', 'SchemeHandler.swift')
      assert.match(swift, /static let maxBackupBytes = 256 \* 1024 \* 1024/); assert.match(swift, /static let maxExtension = 16/)
      assert.match(scheme, /IncomingStore\.limit\(forName: staged\.info\.name\)/)
    }
    assert.equal(SHARE_LIMIT_BYTES, 256 * 1024 * 1024, 'the page and the Swift host agree on the backup limit')
  })

  console.log(`test-backup-restore: ${n} checks passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })
