// Unit test for renderer/bookmarks.js and renderer/short-session.js: node scripts/test-bookmarks.js
// Named practice bookmarks (save, validate, invalidate when the song changes, apply to a real player) and the short session
// (plan, time estimate, resume, 24 hour expiry, invalidation), plus their storage shapes.
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const load = (f) => import(pathToFileURL(path.join(__dirname, '..', 'renderer', f)).href)
const tests = []
const test = (name, fn) => tests.push({ name, fn })

;(async () => {
  const BM = await load('bookmarks.js')
  const SS = await load('short-session.js')
  const GC = await load('guided-course.js')
  const V = await load('storage-validation.js')
  const { Player } = await load('player.js')
  const { normalise } = await load('songloader.js')

  const eightBars = (title = 'Test song') => {
    const notes = []
    for (let b = 0; b < 8; b++) {
      for (let q = 0; q < 4; q++) notes.push({ pitch: 64 + q, start: b * 2 + q * 0.5, dur: 0.4, hand: 'right' })
      notes.push({ pitch: 52, start: b * 2, dur: 1.8, hand: 'left' })
    }
    return normalise(title, { title, notes, tempo: 120, timeSignature: { beats: 4, beatType: 4 }, duration: 16, bars: Array.from({ length: 8 }, (_, i) => i * 2) })
  }
  const song = eightBars()
  const grid = GC.barGrid(song)
  const setup = { from: 16 - 8, to: 12, loop: { a: null, b: null, on: false }, hand: 'left', rate: 0.8, mode: 'PRACTISE' }

  test('the name is suggested from the setup and kept short and plain', () => {
    assert.equal(BM.suggestName({ ...setup, from: 8, to: 12, rate: 1, mode: 'PLAY' }, song, grid, GC.barAt), 'Bars 5 to 6, left hand')
    assert.equal(BM.suggestName({ ...setup, from: 4, to: 6, rate: 1, mode: 'PLAY', hand: 'right' }, song, grid, GC.barAt), 'Bar 3, right hand')
    assert.equal(BM.suggestName({ from: 0, to: null, loop: { a: null, b: null, on: false }, hand: 'both', rate: 1, mode: 'PLAY' }, song, grid, GC.barAt), 'Whole song, both hands')
    assert.equal(BM.suggestName({ ...setup, from: 0, to: null }, song, grid, GC.barAt), 'Whole song, left hand, Wait mode, 80%')
    assert.equal(BM.suggestName({ ...setup, loop: { a: 12, b: 16, on: true } }, song, grid, GC.barAt), 'Bars 7 to 8, left hand, Wait mode, 80%')
    assert.ok(BM.suggestName(setup, song, grid, GC.barAt).length <= BM.NAME_MAX)
    assert.equal(BM.cleanName('  a\u0000b \n c  '), 'a b c')
    assert.equal(BM.cleanName('x'.repeat(80)).length, BM.NAME_MAX)
    assert.equal(BM.cleanName(null), '')
  })

  const player = () => {
    const ctx = { currentTime: 0, outputLatency: 0, baseLatency: 0 }
    const p = new Player({ getCtx: () => ctx, onFinish: () => {} })
    p.windowKeys = 49
    p.load(song)
    return p
  }

  test('currentSetup reads the player; a bookmark made from it validates and applies without playing', () => {
    const p = player()
    p.setSection(8, 12); p.setHandFilter('left'); p.setMode('PRACTISE'); p.setRate(0.8); p.setLoop(8.5, 11, true)
    const cur = BM.currentSetup(p)
    assert.deepEqual(cur, { from: 8, to: 12, loop: { a: 8.5, b: 11, on: true }, hand: 'left', rate: 0.8, mode: 'PRACTISE' })
    const b = BM.makeBookmark('  Bars 5 to 6 ', cur, song, 1000, 'id1')
    assert.deepEqual(b, { id: 'id1', name: 'Bars 5 to 6', ...cur, sig: BM.songSig(song), at: 1000 })
    assert.equal(BM.isBookmark(b), true)
    assert.equal(BM.usable(b, song), true)
    const q = player()
    assert.equal(BM.applyBookmark(q, b, song, 'pauseAndSnap'), true)
    assert.equal(q.sectionStart, 8); assert.equal(q.endAt, 12); assert.equal(q.handFilter, 'left'); assert.equal(q.mode, 'PRACTISE')
    assert.equal(q.rate, 0.8); assert.deepEqual(q.loop, { a: 8.5, b: 11, on: true })
    assert.equal(q.active, false, 'restoring never starts playback')
    assert.equal(q.position, 8, 'it waits at the start of the section')
    assert.equal(q.advancement, 'pauseAndSnap')
    // a timed bookmark leaves Wait mode behind
    const t = BM.makeBookmark('Timed', { ...cur, mode: 'PLAY', loop: { a: null, b: null, on: false } }, song, 1, 'id2')
    assert.equal(BM.applyBookmark(q, t, song), true)
    assert.equal(q.mode, 'PLAY'); assert.equal(q.advancement, 'continuous'); assert.equal(q.loop.on, false)
  })

  test('a bookmark made for another version of the song is out of date and never applied', () => {
    const b = BM.makeBookmark('Old', BM.currentSetup(player()), song, 1, 'id1')
    const edited = { ...song, notes: [...song.notes, { pitch: 60, start: 3, dur: 0.2, hand: 'right' }] }
    assert.equal(BM.usable(b, edited), false, 'a note was added')
    assert.equal(BM.usable(b, { ...song, duration: 12 }), false, 'the song got shorter')
    assert.equal(BM.usable({ ...b, from: 20, to: null }, song), false, 'bars beyond the end')
    assert.equal(BM.usable({ ...b, loop: { a: 1, b: 40, on: true } }, song), false)
    assert.equal(BM.usable({ ...b, loop: { a: 5, b: 3, on: true } }, song), false)
    const p = player()
    assert.equal(BM.applyBookmark(p, b, edited), false)
    assert.equal(BM.applyBookmark(p, b, null), false)
    assert.equal(p.sectionStart, 0, 'nothing was changed')
    const other = player(); other.load(eightBars('Other'))
    assert.equal(BM.applyBookmark(other, b, song), false, 'the player holds a different song')
  })

  test('bookmarks are capped at 20 per song and deleted by id', () => {
    let list = []
    for (let i = 0; i < 20; i++) { const r = BM.addBookmark(list, BM.makeBookmark('b' + i, BM.currentSetup(player()), song, i, 'id' + i)); assert.equal(r.ok, true); list = r.list }
    assert.equal(list.length, 20)
    const full = BM.addBookmark(list, BM.makeBookmark('one more', BM.currentSetup(player()), song, 99, 'idx'))
    assert.deepEqual([full.ok, full.reason, full.list.length], [false, 'full', 20])
    list = BM.removeBookmark(list, 'id3')
    assert.equal(list.length, 19); assert.ok(!list.some((b) => b.id === 'id3'))
    assert.equal(BM.addBookmark(list, BM.makeBookmark('now', BM.currentSetup(player()), song, 99, 'idy')).ok, true)
  })

  test('damaged stored bookmarks are dropped when read; ids stay unique', () => {
    const good = BM.makeBookmark('Good', BM.currentSetup(player()), song, 1, 'g')
    const read = BM.readBookmarks([good, { ...good, id: 'x', hand: 'feet' }, { ...good, id: 'y', name: '' }, { ...good, id: 'z', rate: 9 }, null, 5, { ...good }, { ...good, id: 'w', to: 0 }])
    assert.deepEqual(read.map((b) => b.id), ['g'])
    assert.deepEqual(BM.readBookmarks('nope'), [])
    assert.deepEqual(BM.readBookmarks({ 0: good }), [])
  })

  test('storage: lumi.bookmarks.* and lumi.guided.session.* have exact shapes', () => {
    const good = BM.makeBookmark('Good', BM.currentSetup(player()), song, 1, 'g')
    assert.equal(V.validStoredValue('lumi.bookmarks.s', [good]), true)
    assert.equal(V.validStoredValue('lumi.bookmarks.s', []), true)
    for (const bad of [{}, 'x', null, [{ ...good, mode: 'WATCH' }], [{ ...good, loop: null }], [good, good], [{ ...good, name: 'x'.repeat(41) }], Array.from({ length: 21 }, (_, i) => ({ ...good, id: 'i' + i })), [{ ...good, from: -1 }], [{ ...good, sig: 5 }]]) {
      assert.equal(V.validStoredValue('lumi.bookmarks.s', bad), false, JSON.stringify(bad).slice(0, 60))
    }
    const item = { kind: 'drill', label: 'Bars 3–4', hand: 'left', mode: 'PRACTISE', rate: 1, from: 4, to: 8, id: 'drill' }
    const step = { kind: 'step', label: 'Bars 1–4', hand: 'right', mode: 'PLAY', rate: 0.6, from: 0, to: 8, id: 'right.PLAY.60', sectionKey: '1-4' }
    const session = { items: [item, step], index: 1, sig: 'sig', at: 5 }
    assert.equal(V.validStoredValue('lumi.guided.session.s', session), true)
    assert.equal(V.validStoredValue('lumi.guided.session.s', null), true, 'a cleared value is accepted')
    for (const bad of [
      { ...session, index: 2 }, { ...session, items: [] }, { ...session, items: [item, item, item, item] }, { ...session, items: [{ ...item, kind: 'x' }] },
      { ...session, items: [{ ...item, hand: 'feet' }] }, { ...session, sig: 3 }, { ...session, at: 'now' }, { ...session, index: 0.5 }, 'x', [], { ...session, items: [{ ...item, to: 2 }] }
    ]) assert.equal(V.validStoredValue('lumi.guided.session.s', bad), false, JSON.stringify(bad).slice(0, 70))
  })

  // ---------- short session ----------
  const starts = grid.starts
  const spanText = (a, b) => GC.spanLabel(song, grid, a, b)

  test('the plan: the weakest bars as Wait-mode drills for the hand in use, then the next step; at most three parts', () => {
    const weak = { 2: 4, 3: 2, 6: 3, 0: 1 }
    const step = { label: 'Bars 1–4', sectionKey: '1-4', step: { hand: 'right', mode: 'PRACTISE', rate: 1, id: 'right.PRACTISE.100', from: 0, to: 8 } }
    const items = SS.planSession({ weak, starts, hand: 'left', spanText, step })
    assert.equal(items.length, 3)
    assert.deepEqual(items.map((i) => i.kind), ['drill', 'drill', 'step'])
    assert.deepEqual(items[0], { kind: 'drill', label: 'Bars 3–4', hand: 'left', mode: 'PRACTISE', rate: 1, from: 4, to: 8, id: 'drill' }, 'the weakest bar with its weak neighbour')
    assert.equal(items[1].label, 'Bar 7'); assert.equal(items[1].to, 14)
    assert.equal(items[2].sectionKey, '1-4'); assert.equal(items[2].hand, 'right')
    // no step waiting: three drills; no weak bars: just the step; nothing: no plan
    assert.equal(SS.planSession({ weak, starts, hand: 'both', spanText, step: null }).length, 3)
    assert.deepEqual(SS.planSession({ weak: {}, starts, hand: 'both', spanText, step }).map((i) => i.kind), ['step'])
    assert.deepEqual(SS.planSession({ weak: {}, starts, hand: 'both', spanText, step: null }), [])
    assert.deepEqual(SS.planSession({ weak: { 99: 3, '-1': 2, x: 1 }, starts, hand: 'both', spanText, step: null }), [], 'bars outside the song are ignored')
    // bars already in an earlier drill are not drilled twice
    assert.deepEqual(SS.weakDrills({ 1: 5, 2: 4 }, starts, 'both', spanText).map((d) => d.label), ['Bars 2–3'])
    assert.equal(items.every((i) => V.validStoredValue('lumi.guided.session.s', { items: [i], index: 0, sig: 's', at: 1 })), true, 'every item passes the storage check')
  })

  test('the plan says how many parts and about how long, in plain words', () => {
    const one = [{ kind: 'drill', hand: 'both', mode: 'PRACTISE', rate: 1, from: 0, to: 2, id: 'drill', label: 'Bar 1' }]
    assert.equal(SS.planText(one, 16), '1 part, about 1 minute')
    const three = [
      { ...one[0], from: 0, to: 8 }, { ...one[0], from: 8, to: null },
      { kind: 'step', hand: 'both', mode: 'PLAY', rate: 0.6, from: 0, to: 8, id: 'x', label: 'x' }
    ]
    assert.match(SS.planText(three, 16), /^3 parts, about \d+ minutes$/)
    assert.ok(SS.estimateMinutes(three, 16) >= 2)
    assert.ok(!/[—–]/.test(SS.planText(three, 16)))
  })

  const items = [
    { kind: 'drill', label: 'Bars 3–4', hand: 'left', mode: 'PRACTISE', rate: 1, from: 4, to: 8, id: 'drill' },
    { kind: 'step', label: 'Bars 1–4', hand: 'right', mode: 'PLAY', rate: 0.6, from: 0, to: 8, id: 'right.PLAY.60', sectionKey: '1-4' }
  ]
  const now = 1_000_000_000_000
  test('a stored session resumes within 24 hours for the same song and not otherwise', () => {
    const sig = BM.songSig(song)
    const stored = SS.sessionState(items, 1, sig, now)
    const ok = SS.readSession(stored, sig, now + 60_000, 16)
    assert.equal(ok.index, 1); assert.equal(ok.items.length, 2)
    assert.equal(SS.resumeText(ok), 'Resume short session, part 2 of 2')
    assert.equal(SS.partText(ok), 'Part 2 of 2')
    assert.ok(SS.readSession(stored, sig, now + SS.SESSION_TTL_MS, 16), 'just inside 24 hours')
    assert.equal(SS.readSession(stored, sig, now + SS.SESSION_TTL_MS + 1, 16), null, 'older than 24 hours')
    assert.equal(SS.readSession(stored, sig + 'x', now, 16), null, 'the song changed')
    assert.equal(SS.readSession(stored, sig, now - 3_600_000, 16), null, 'saved in the future: the clock moved, so it is not trusted')
    assert.equal(SS.readSession(stored, sig, now, 4), null, 'a part starts beyond the end of a shorter song')
    for (const bad of [null, 5, [], { ...stored, index: 2 }, { ...stored, items: [] }, { ...stored, items: [{ ...items[0], hand: 'x' }] }, { ...stored, sig: 4 }]) assert.equal(SS.readSession(bad, sig, now, 16), null)
  })

  // ---------- review fixes ----------
  test('3: a loop-only bookmark waits at the loop start, not at 0:00', () => {
    const q = player()
    const loopOnly = BM.makeBookmark('Loop', { from: 0, to: null, loop: { a: 6, b: 10, on: true }, hand: 'both', rate: 1, mode: 'PLAY' }, song, 1, 'lo')
    assert.equal(BM.applyBookmark(q, loopOnly, song), true)
    assert.deepEqual(q.loop, { a: 6, b: 10, on: true })
    assert.equal(q.position, 6, 'the playhead sits at the loop start')
    assert.equal(q.active, false)
    // a loop starting at 0 stays at 0; a switched-off loop and a section bookmark still wait at the section start
    const atZero = BM.makeBookmark('Zero', { from: 0, to: null, loop: { a: 0, b: 4, on: true }, hand: 'both', rate: 1, mode: 'PLAY' }, song, 1, 'z')
    assert.equal(BM.applyBookmark(q, atZero, song), true); assert.equal(q.position, 0)
    const off = BM.makeBookmark('Off', { from: 0, to: null, loop: { a: 6, b: 10, on: false }, hand: 'both', rate: 1, mode: 'PLAY' }, song, 1, 'o')
    assert.equal(BM.applyBookmark(q, off, song), true); assert.equal(q.position, 0)
    const sec = BM.makeBookmark('Sec', { from: 8, to: 12, loop: { a: 8.5, b: 11, on: true }, hand: 'both', rate: 1, mode: 'PLAY' }, song, 1, 's')
    assert.equal(BM.applyBookmark(q, sec, song), true); assert.equal(q.position, 8)
  })

  test('7: bookmarks with a negative or inverted loop are not well formed, in the list and in storage', () => {
    const good = BM.makeBookmark('Good', BM.currentSetup(player()), song, 1, 'g')
    for (const loop of [{ a: -1, b: 4, on: true }, { a: 2, b: -3, on: false }, { a: 8, b: 4, on: true }, { a: 4, b: 4, on: true }]) {
      const bad = { ...good, id: 'bad', loop }
      assert.equal(BM.isBookmark(bad), false, JSON.stringify(loop))
      assert.deepEqual(BM.readBookmarks([good, bad]).map((b) => b.id), ['g'])
      assert.equal(V.validStoredValue('lumi.bookmarks.s', [bad]), false, 'restore refuses it too')
    }
    for (const loop of [{ a: null, b: null, on: false }, { a: 0, b: 4, on: true }, { a: 3, b: null, on: false }]) assert.equal(BM.isBookmark({ ...good, loop }), true, JSON.stringify(loop))
  })

  test('7: weak drills need a positive weak count and a bar span that runs forward', () => {
    const labels = (weak, st = starts) => SS.weakDrills(weak, st, 'both', spanText).map((d) => d.label)
    assert.deepEqual(labels({ 2: 0 }), [], 'a zero count is not a weak bar')
    assert.deepEqual(labels({ 2: -3, 3: 1 }), ['Bar 4'], 'a negative count is not weak, and does not join a neighbour')
    assert.deepEqual(labels({ 2: 'x', 3: null }), [])
    assert.deepEqual(labels({ 2: 3, 3: 0 }), ['Bar 3'], 'a neighbour with a zero count is not added')
    // a damaged grid (a bar that does not start after the one before) never gives a part the session check refuses
    const odd = [0, 2, 2, 6, 5, 10]
    const drills = SS.weakDrills({ 1: 5, 2: 4, 3: 3, 4: 2 }, odd, 'both', (a, b) => 'Bars ' + a + ' to ' + b)
    assert.ok(drills.length > 0)
    for (const d of drills) {
      assert.ok(d.to == null || d.to > d.from, JSON.stringify(d))
      assert.equal(V.validStoredValue('lumi.guided.session.s', { items: [d], index: 0, sig: 's', at: 1 }), true, 'valid for storage: ' + JSON.stringify(d))
    }
    const real = SS.weakDrills({ 0: 2, 6: 1, 7: 5 }, starts, 'right', spanText)
    assert.deepEqual(real.map((d) => d.label), ['Bar 8', 'Bar 1', 'Bar 7'], 'weakest first; bar 8 is already drilled, so bar 7 stands alone')
    assert.equal(real[0].to, null, 'the last bar runs to the end')
  })

  test('5: pruneSession drops drills whose bars are no longer weak and keeps steps and finished parts', () => {
    const d1 = { kind: 'drill', label: 'Bars 3–4', hand: 'left', mode: 'PRACTISE', rate: 1, from: 4, to: 8, id: 'drill' }
    const d2 = { kind: 'drill', label: 'Bar 7', hand: 'left', mode: 'PRACTISE', rate: 1, from: 12, to: 14, id: 'drill' }
    const step = { kind: 'step', label: 'Bars 1–4', hand: 'right', mode: 'PLAY', rate: 0.6, from: 0, to: 8, id: 'right.PLAY.60', sectionKey: '1-4' }
    const sess = (items, index = 0) => ({ items, index, sig: 's', at: 1 })
    const same = sess([d1, d2])
    assert.equal(SS.pruneSession(same, { 2: 3, 6: 1 }, starts), same, 'nothing changed: the same object')
    assert.deepEqual(SS.pruneSession(same, { 6: 1 }, starts).items, [d2])
    assert.equal(SS.pruneSession(same, {}, starts), null)
    assert.equal(SS.pruneSession(same, { 2: 0 }, starts), null, 'a zero count is not weak')
    const mixed = SS.pruneSession(sess([d1, d2, step], 1), {}, starts)
    assert.deepEqual(mixed.items, [d1, step]); assert.equal(mixed.index, 1)
    assert.equal(SS.pruneSession(sess([d1, d2], 1), { 2: 5 }, starts), null, 'the only part left has no weak bars')
    assert.deepEqual(SS.pruneSession(sess([step]), {}, starts).items, [step])
    assert.ok(SS.validSession(mixed), 'what is stored stays valid')
  })

  test('4: the unsaved take bar: a discarded take stays gone, and the bar hides while a save is in flight', async () => {
    const T = await load('take-unsaved.js')
    const r1 = {}, r2 = {}
    const gone = new WeakSet()
    // a failed save holds the take; a second failure of another take replaces it
    let a = T.afterSave(null, gone, r1, false)
    assert.deepEqual([a.unsaved && a.unsaved.result === r1, a.replaced, a.ignored], [true, false, false])
    a = T.afterSave(a.unsaved, gone, r2, false)
    assert.deepEqual([a.unsaved.result === r2, a.replaced], [true, true])
    // a save that works clears only its own take
    assert.equal(T.afterSave({ result: r1 }, gone, r1, true).unsaved, null)
    assert.equal(T.afterSave({ result: r2 }, gone, r1, true).unsaved.result, r2)
    // Discard while a retry is under way: the late failure does not bring the take back
    let unsaved = { result: r1 }
    unsaved = T.discard(unsaved, gone)
    assert.equal(unsaved, null); assert.equal(gone.has(r1), true)
    const late = T.afterSave(unsaved, gone, r1, false)
    assert.deepEqual([late.unsaved, late.ignored], [null, true])
    assert.equal(T.afterSave(null, gone, r1, true).unsaved, null, 'a late success is fine too')
    assert.equal(T.discard(null, gone), null)
    // the bar
    assert.equal(T.barVisible({ unsaved: { result: r1 } }), true)
    assert.equal(T.barVisible({ unsaved: { result: r1 }, saving: 1 }), false, 'hidden while a retry is saving')
    assert.equal(T.barVisible({ unsaved: { result: r1 }, dialogOpen: true }), false)
    assert.equal(T.barVisible({ unsaved: null }), false)
  })

  let failed = 0
  for (const t of tests) {
    try { await t.fn(); console.log('ok   ' + t.name) } catch (e) { failed++; console.log('FAIL ' + t.name + '\n     ' + (e && e.stack || e)) }
  }
  console.log(`${tests.length - failed}/${tests.length} passed`)
  process.exit(failed ? 1 : 0)
})()
