// Unit test for renderer/practice-bests.js and its storage shapes: node scripts/test-practice-bests.js
// Context personal bests: how a run is classified, when a best may change, the results wording, the 12-entry cap, the keys
// removed with a song, the storage validators and the keep-both backup merge cap.
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const load = (f) => import(pathToFileURL(path.join(__dirname, '..', 'renderer', f)).href)
const tests = []
const test = (name, fn) => tests.push({ name, fn })

;(async () => {
  const B = await load('practice-bests.js')
  const V = await load('storage-validation.js')
  const F = await load('backup-format.js')
  const whole = { hand: 'both', sectionStart: 0, endAt: null, duration: 100, loop: { a: null, b: null, on: false }, skipped: 0, rate: 1, minRate: 1, mode: 'PLAY', keys: 49, outside: false }

  test('a whole-song both-hands full-speed run is the main context', () => {
    const c = B.classifyRun(whole)
    assert.equal(c.key, 'both.song.all.timed.full')
    assert.equal(c.main, true)
    assert.equal(B.classifyRun({ ...whole, mode: 'PRACTISE' }).key, 'both.song.all.wait.full')
  })

  test('hand, section, loop, skipped notes and speed each change the context and take the main best away', () => {
    assert.equal(B.classifyRun({ ...whole, hand: 'left' }).key, 'left.song.all.timed.full')
    assert.equal(B.classifyRun({ ...whole, hand: 'right' }).main, false)
    assert.equal(B.classifyRun({ ...whole, sectionStart: 8 }).key, 'both.part.all.timed.full')
    assert.equal(B.classifyRun({ ...whole, endAt: 40 }).span, 'part')
    assert.equal(B.classifyRun({ ...whole, endAt: 100 }).span, 'song', 'a section that ends with the song is the whole song')
    assert.equal(B.classifyRun({ ...whole, loop: { a: 4, b: 8, on: true } }).span, 'part')
    assert.equal(B.classifyRun({ ...whole, loop: { a: 4, b: 8, on: false } }).span, 'song', 'a loop that is off does not shorten the run')
    assert.equal(B.classifyRun({ ...whole, skipped: 3 }).span, 'part', 'seeking forward skipped notes')
    for (const r of [{ rate: 0.8, minRate: 0.8 }, { rate: 1, minRate: 0.5 }, { rate: 0.9995, minRate: 0.9995 }]) {
      const c = B.classifyRun({ ...whole, ...r }, 'x')
      assert.equal(c.speed, r.rate === 0.9995 ? 'full' : 'slow', JSON.stringify(r))
    }
    assert.equal(B.classifyRun({ ...whole, rate: 1, minRate: 0.7 }).main, false, 'slowing down mid-run is a slow run')
    assert.equal(B.classifyRun({ ...whole, rate: 1, minRate: 0.7 }).rate, 0.7)
    assert.equal(B.classifyRun({ ...whole, rate: 1, minRate: Infinity }).speed, 'full', 'a run with no recorded slowdown')
  })

  test('a short keyboard run still counts for the main best and carries its key count', () => {
    const c = B.classifyRun({ ...whole, outside: true, keys: 37 })
    assert.equal(c.key, 'both.song.keys37.timed.full')
    assert.equal(c.main, true)
    assert.equal(c.range, 'keys37')
    assert.equal(B.classifyRun({ ...whole, outside: true, keys: 0 }).range, 'all')
  })

  test('notesOutside looks at the played hand and span only', () => {
    const notes = [{ pitch: 60, start: 0, hand: 'right' }, { pitch: 30, start: 2, hand: 'left' }, { pitch: 100, start: 9, hand: 'right' }]
    const base = { windowAt: () => 48, windowKeys: 37 }
    assert.equal(B.notesOutside(notes, { ...base }), true)
    assert.equal(B.notesOutside(notes, { ...base, hand: 'right', from: 0, to: 5 }), false)
    assert.equal(B.notesOutside(notes, { ...base, hand: 'left' }), true)
    assert.equal(B.notesOutside(notes, { ...base, hand: 'right', from: 5 }), true)
    assert.equal(B.notesOutside(notes, { windowAt: () => 24, windowKeys: 88 }), false)
    assert.equal(B.notesOutside(null, base), false)
  })

  test('labels say what the best is for', () => {
    const l = (r) => B.contextLabel(B.classifyRun({ ...whole, ...r }))
    assert.equal(l({}), 'Your best')
    assert.equal(l({ hand: 'left' }), 'Left hand best')
    assert.equal(l({ hand: 'right', endAt: 40 }), 'Right hand section best')
    assert.equal(l({ endAt: 40 }), 'Section best')
    assert.equal(l({ rate: 0.8, minRate: 0.8 }), 'Best at slower speed')
    assert.equal(l({ outside: true, keys: 49 }), 'Best on your 49 keys')
    assert.equal(l({ mode: 'PRACTISE' }), 'Wait mode best')
    assert.equal(l({ hand: 'left', mode: 'PRACTISE', rate: 0.6, minRate: 0.6 }), 'Left hand, Wait mode best at slower speed')
    assert.equal(B.contextLabel(null), 'Your best')
    for (const text of ['Your best', 'Left hand best', 'Best at slower speed', 'Best on your 49 keys']) assert.ok(!/[—–]/.test(text))
  })

  const left = B.classifyRun({ ...whole, hand: 'left' })
  const main = B.classifyRun(whole)

  test('a best is only compared inside its own context and never lowered', () => {
    let r = B.recordContext({}, left, { acc: 82, stars: 3, at: 1 })
    assert.deepEqual(r.map, { 'left.song.all.timed.full': { acc: 82, stars: 3, rate: 1, keys: 49, at: 1 } })
    assert.equal(r.prev, 0); assert.equal(r.isNew, false)
    const lower = B.recordContext(r.map, left, { acc: 70, stars: 1, at: 2 })
    assert.deepEqual(lower.map['left.song.all.timed.full'], { acc: 82, stars: 3, rate: 1, keys: 49, at: 1 }, 'a worse run leaves the entry alone')
    assert.equal(lower.prev, 82); assert.equal(lower.isNew, false)
    const higher = B.recordContext(r.map, left, { acc: 90, stars: 4, at: 3 })
    assert.equal(higher.isNew, true); assert.equal(higher.prev, 82); assert.equal(higher.map['left.song.all.timed.full'].acc, 90)
    const other = B.recordContext(r.map, main, { acc: 50, stars: 1, at: 4 })
    assert.equal(other.prev, 0, 'the whole-song context has no earlier run, so no best to beat')
    assert.equal(other.map['left.song.all.timed.full'].acc, 82)
    assert.equal(B.recordContext({}, left, { acc: 101.4, stars: 9, at: 1 }).map[left.key].acc, 100)
    assert.equal(B.recordContext({}, left, { acc: 101.4, stars: 9, at: 1 }).map[left.key].stars, 5)
  })

  test('at most 12 contexts are kept: the lowest accuracy goes first, then the oldest; the newest run stays', () => {
    let map = {}
    for (let i = 0; i < 12; i++) map = B.recordContext(map, { ...main, key: `both.part.keys${20 + i}.timed.full`, keys: 20 + i }, { acc: 50 + i, at: 100 + i }).map
    assert.equal(Object.keys(map).length, 12)
    const next = B.recordContext(map, left, { acc: 10, stars: 0, at: 500 })
    assert.equal(Object.keys(next.map).length, 12)
    assert.ok(next.map[left.key], 'the run just played is kept even with the lowest accuracy')
    assert.ok(!next.map['both.part.keys20.timed.full'], 'the weakest other entry went')
    const tie = { a: { acc: 60, at: 5 }, b: { acc: 60, at: 3 }, c: { acc: 70, at: 1 } }
    assert.deepEqual(Object.keys(B.capContexts(tie, 2)).sort(), ['a', 'c'], 'equal accuracy: the older goes')
    assert.deepEqual(B.capContexts({ x: { acc: 'no' }, __proto__x: 1, ok: { acc: 5, at: 1 } }), { ok: { acc: 5, at: 1 } })
    assert.deepEqual(B.capContexts(null), {})
    assert.deepEqual(B.capContexts([1, 2]), {})
  })

  test('the results wording follows the context and never claims a whole-song best for a part', () => {
    const first = B.bestInfo(left, { prev: 0, now: 80, isNew: false })
    assert.equal(B.bestChip(first), '')
    assert.equal(B.bestLead(first, 80, false), '80% accurate, first time this way')
    assert.equal(B.bestLead(first, 80, true), '80% accurate, first time through')
    assert.equal(B.bestCaption(first, false), 'First time this way')
    const held = B.bestInfo(left, { prev: 82, now: 70, isNew: false })
    assert.equal(B.bestChip(held), 'Left hand best 82%')
    assert.equal(B.bestLead(held, 70), '70% accurate, left hand best is 82%')
    assert.equal(B.bestCaption(held), 'Left hand best is 82%')
    const beat = B.bestInfo(left, { prev: 82, now: 90, isNew: true })
    assert.equal(B.bestChip(beat, ' · '), 'New left hand best · was 82%')
    assert.equal(B.bestLead(beat, 90), '90% accurate, new left hand best, up from 82%')
    assert.equal(B.bestCaption(beat), 'New left hand best, up from 82%', 'a part, hand or slow best names itself where the Studio look shows only the caption')
    assert.equal(B.bestCaption(B.bestInfo(main, { prev: 71, now: 86, isNew: true })), 'Up from 71%', 'the whole-song caption is the old one')
    const mainBeat = B.bestInfo(main, { prev: 71, now: 86, isNew: true })
    assert.equal(B.bestChip(mainBeat, ' · '), 'New best · was 71%', 'the whole-song wording is the old one')
    assert.equal(B.bestChip(B.bestInfo(main, { prev: 71, now: 60 })), 'Your best 71%')
    const part = B.contextLabel(B.classifyRun({ ...whole, endAt: 40 }))
    assert.equal(B.bestChip(B.bestInfo(B.classifyRun({ ...whole, endAt: 40 }), { prev: 75, now: 70 })), part + ' 75%')
    assert.equal(B.bestChip(B.bestInfo(B.classifyRun({ ...whole, outside: true, keys: 49 }), { prev: 90, now: 80 })), 'Best on your 49 keys 90%')
    assert.equal(B.bestChip(B.bestInfo(B.classifyRun({ ...whole, rate: 0.6, minRate: 0.6 }), { prev: 70, now: 60 })), 'Best at slower speed 70%')
  })

  test('removing an added song takes its context bests, bookmarks and short session, cover variants included', () => {
    const f = 'imported:abc'
    const keys = [
      'lumi.best.' + f, 'lumi.bestacc.' + f, 'lumi.bestctx.' + f, 'lumi.best.' + f + '.cover-v1.beginner.48-72', 'lumi.bestctx.' + f + '.cover-v1.beginner.48-72',
      'lumi.bestacc.' + f + '.cover-v1.x', 'lumi.fav.' + f, 'lumi.bookmarks.' + f, 'lumi.guided.session.' + f,
      'lumi.best.imported:abcd', 'lumi.bestctx.imported:abcd', 'lumi.bookmarks.imported:abcd', 'lumi.guided.session.other', 'lumi.guided.progress.' + f, 'lumi.settings'
    ]
    assert.deepEqual(B.removedSongKeys(keys, f), keys.slice(0, 9))
    assert.deepEqual(B.removedSongKeys(['lumi.bookmarks.k', 'lumi.guided.session.k', 'lumi.bookmarks.' + f], f, 'k'), ['lumi.bookmarks.k', 'lumi.guided.session.k'])
  })

  const entry = (acc, at = 1) => ({ acc, stars: 2, rate: 1, keys: 49, at })
  test('storage: bestacc is a whole percent, bestctx a capped map of exact entries', () => {
    const ok = (k, v) => V.validStoredValue(k, v)
    assert.equal(ok('lumi.bestacc.s', 82), true)
    for (const bad of [-1, 101, 82.5, '82', null, NaN]) assert.equal(ok('lumi.bestacc.s', bad), false, String(bad))
    assert.equal(ok('lumi.bestctx.s', { 'left.song.all.timed.full': entry(80), 'both.part.keys49.wait.slow': entry(70) }), true)
    assert.equal(ok('lumi.bestctx.s', { 'both.song.all': entry(80) }), true, 'a value written before mode and speed were part of the key')
    for (const bad of [
      { 'both.song': entry(80) }, { 'feet.song.all.timed.full': entry(80) }, { 'both.song.all.timed.full': { ...entry(80), acc: 101 } },
      { 'both.song.all.timed.full': { ...entry(80), acc: 80.5 } }, { 'both.song.all.timed.full': { ...entry(80), stars: 6 } }, { 'both.song.all.timed.full': { ...entry(80), keys: -1 } },
      { 'both.song.all.timed.full': { acc: 80 } }, { 'both.song.all.timed.full': 5 }, [], null, 'x', { 'both.song.all.timed.full': { ...entry(80), at: 'x' } }
    ]) assert.equal(ok('lumi.bestctx.s', bad), false, JSON.stringify(bad))
    const many = {}
    for (let i = 0; i < 13; i++) many[`both.part.keys${i + 20}.timed.full`] = entry(50)
    assert.equal(ok('lumi.bestctx.s', many), false, '13 contexts are over the limit')
    delete many['both.part.keys20.timed.full']
    assert.equal(ok('lumi.bestctx.s', many), true)
    assert.equal(ok('lumi.best.s', 3), true)
    assert.equal(ok('lumi.best.s', 9), false)
  })

  test('A6: keep-both merges bestctx and keeps it at 12 entries (highest accuracy, then newest)', () => {
    const a = {}, b = {}
    for (let i = 0; i < 10; i++) a[`both.part.keys${20 + i}.timed.full`] = entry(50 + i, 10)
    for (let i = 0; i < 10; i++) b[`left.part.keys${20 + i}.wait.full`] = entry(60 + i, 20 + i)
    b['both.part.keys20.timed.full'] = entry(95, 30)          // beats the local one
    const out = JSON.parse(F.mergedStorageValue('lumi.bestctx.song', JSON.stringify(a), JSON.stringify(b)))
    assert.equal(Object.keys(out).length, 12)
    assert.equal(out['both.part.keys20.timed.full'].acc, 95)
    assert.ok(V.validStoredValue('lumi.bestctx.song', out), 'the merged value passes the restore check')
    const accs = Object.values(out).map((e) => e.acc).sort((x, y) => x - y)
    assert.ok(accs[0] >= 56, 'the weakest went first: ' + accs.join(','))
    // small maps are untouched
    const small = JSON.parse(F.mergedStorageValue('lumi.bestctx.song', JSON.stringify({ 'both.song.all.timed.full': entry(80, 5) }), JSON.stringify({ 'left.song.all.timed.full': entry(60, 6) })))
    assert.deepEqual(Object.keys(small).sort(), ['both.song.all.timed.full', 'left.song.all.timed.full'])
  })

  // ---------- review fixes ----------
  const accOf = (map, ctx) => (map[ctx.key] || {}).acc
  const run = (ctx, acc, map, store = {}) => {
    // what app.js does for a scored run: compare with this context only, then record it
    const floor = ctx.mode === 'timed' ? B.legacyFloor(map, ctx, { acc: store.bestacc || 0, stars: store.best || 0 }) : null
    return B.recordContext(map, ctx, { acc, stars: 3, at: 5 }, undefined, floor)
  }

  test('1: a short-keyboard run and an all-keys run never compare with each other', () => {
    const keys24 = B.classifyRun({ ...whole, outside: true, keys: 24 })
    const keys49 = B.classifyRun({ ...whole, outside: true, keys: 49 })
    const all = B.classifyRun(whole)
    let map = run(keys24, 95, {}).map
    assert.equal(accOf(map, keys24), 95)
    // an 88-key run after a 24-key run is a first time this way: no "Your best 95%"
    const r = run(all, 80, map, { bestacc: 95, best: 3 })
    assert.deepEqual([r.prev, r.isNew], [0, false], 'the 24-key run does not stand in for the all-keys best')
    map = r.map
    assert.equal(accOf(map, all), 80)
    // and the other way round: the 24-key best is still its own
    const again = run(keys24, 90, map, { bestacc: 95 })
    assert.deepEqual([again.prev, again.isNew], [95, false])
    // a different short keyboard is another context
    assert.equal(run(keys49, 70, map).prev, 0)
    // short keyboards still earn the song's main best
    assert.equal(keys24.main, true)
  })

  test('1: a song with no context bests yet compares an all-keys run with the old whole-song best', () => {
    const all = B.classifyRun(whole)
    const first = run(all, 80, {}, { bestacc: 92, best: 4 })
    assert.deepEqual([first.prev, first.isNew], [92, false], 'old best 92% stands')
    assert.equal(accOf(first.map, all), 92, 'the context keeps the better value, not the worse run')
    const better = run(all, 96, {}, { bestacc: 92, best: 4 })
    assert.deepEqual([better.prev, better.isNew], [92, true])
    assert.equal(accOf(better.map, all), 96)
    // the fallback is only for the timed all-keys whole-song context
    const left = B.classifyRun({ ...whole, hand: 'left' })
    assert.equal(B.legacyFloor({}, left, { acc: 92 }), null)
    assert.equal(B.legacyFloor({}, B.classifyRun({ ...whole, mode: 'PRACTISE' }), { acc: 92 }), null)
    assert.equal(B.legacyFloor({}, B.classifyRun({ ...whole, outside: true, keys: 24 }), { acc: 92 }), null, 'a short keyboard has no legacy best')
    assert.equal(B.legacyFloor({}, all, { acc: 0 }), null)
    // a context that already has its own entry wins over the legacy value
    assert.equal(B.legacyFloor({ [all.key]: { acc: 50, stars: 1, rate: 1, keys: 49, at: 1 } }, all, { acc: 92 }), null)
    // once a short-keyboard main run is in the map, lumi.bestacc may come from it and is no longer trusted for all keys
    const withKeys = { 'both.song.keys24.timed.full': { acc: 95, stars: 3, rate: 1, keys: 24, at: 1 } }
    assert.equal(B.legacyFloor(withKeys, all, { acc: 95 }), null)
    // a weaker short-keyboard run could not have written the old value: the legacy best stays the all-keys floor
    assert.deepEqual(B.legacyFloor({ 'both.song.keys24.timed.full': { acc: 70, stars: 2, rate: 1, keys: 24, at: 1 } }, all, { acc: 92, stars: 4 }), { acc: 92, stars: 4 })
    // other contexts in the map (a left-hand run) do not take the legacy best away
    assert.deepEqual(B.legacyFloor({ 'left.song.all.timed.full': { acc: 70, stars: 2, rate: 1, keys: 49, at: 1 } }, all, { acc: 92, stars: 4 }), { acc: 92, stars: 4 })
  })

  test('2: a run that wrapped a loop is a part of the song even when the loop was switched off', () => {
    const c = B.classifyRun({ ...whole, loop: { a: 4, b: 8, on: false }, loopIteration: 2 })
    assert.equal(c.span, 'part'); assert.equal(c.main, false); assert.equal(c.key, 'both.part.all.timed.full')
    assert.equal(B.classifyRun({ ...whole, loopIteration: 0 }).main, true)
    assert.equal(B.classifyRun({ ...whole }).main, true, 'no loopIteration given')
  })

  test('2: Player resets loopIteration for a new run, and contextOf passes it on', async () => {
    const { Player } = await load('player.js')
    const { normalise } = await load('songloader.js')
    const notes = []
    for (let i = 0; i < 16; i++) notes.push({ pitch: 60 + (i % 5), start: i * 0.5, dur: 0.4, hand: 'right' })
    const song = normalise('Loop', { title: 'Loop', notes, tempo: 120, timeSignature: { beats: 4, beatType: 4 }, duration: 8 })
    const ctx = { currentTime: 0, outputLatency: 0, baseLatency: 0 }
    const p = new Player({ getCtx: () => ctx, onFinish: () => {} })
    p.windowKeys = 49
    p.load(song)
    assert.equal(p.loopIteration, 0)
    p.setLoop(1, 3, true)
    p.seek(2.9); p.play({ countIn: false })
    for (let i = 0; i < 200 && p.loopIteration === 0; i++) { ctx.currentTime += 0.05; p.tick() }
    assert.ok(p.loopIteration >= 1, 'the loop wrapped')
    p.setLoop(null, null, false)   // loop turned off before the end
    const sum = { skipped: 0, mode: 'PLAY' }
    const ctxNow = B.contextOf(p, song, sum)
    assert.equal(ctxNow.span, 'part'); assert.equal(ctxNow.main, false)
    p.restart(false)
    assert.equal(p.loopIteration, 0, 'restart is a new run')
    assert.equal(B.contextOf(p, song, sum).span, 'song')
    // a new score (section change) and a new song start clean too
    p.setLoop(1, 3, true); p.seek(2.9); p.play({ countIn: false })
    for (let i = 0; i < 200 && p.loopIteration === 0; i++) { ctx.currentTime += 0.05; p.tick() }
    assert.ok(p.loopIteration >= 1)
    p.setSection(0, null)
    assert.equal(p.loopIteration, 0)
    p.loopIteration = 3; p.load(song)
    assert.equal(p.loopIteration, 0)
  })

  test('3: a hand switched mid-attempt makes the run a part; picking a hand before play does not', async () => {
    assert.equal(B.classifyRun({ ...whole, hand: 'left', handChanged: true }).span, 'part')
    assert.equal(B.classifyRun({ ...whole, hand: 'left', handChanged: true }).main, false)
    const { Player } = await load('player.js')
    const { normalise } = await load('songloader.js')
    const notes = []
    for (let i = 0; i < 16; i++) notes.push({ pitch: 60 + (i % 5), start: i * 0.5, dur: 0.4, hand: i % 2 ? 'left' : 'right' })
    const song = normalise('Hands', { title: 'Hands', notes, tempo: 120, timeSignature: { beats: 4, beatType: 4 }, duration: 8 })
    const ctx = { currentTime: 0, outputLatency: 0, baseLatency: 0 }
    const p = new Player({ getCtx: () => ctx, onFinish: () => {} })
    p.windowKeys = 49
    p.load(song)
    const sum = { skipped: 0, mode: 'PLAY' }
    // ordinary selection before anything is played, including changing it back and forth, stays a whole-song hand run
    p.setHandFilter('left'); p.setHandFilter('right'); p.setHandFilter('both')
    assert.equal(p.handChangedMidRun, false)
    p.setHandFilter('left')
    assert.equal(B.contextOf(p, song, sum).key, 'left.song.all.timed.full')
    // switching to the same hand while playing changes nothing
    p.play({ countIn: false })
    for (let i = 0; i < 10; i++) { ctx.currentTime += 0.05; p.tick() }
    p.setHandFilter('left')
    assert.equal(p.handChangedMidRun, false)
    // a real change while the attempt is running carries its judgements: part, never the whole-song best
    p.play({ countIn: false })
    for (let i = 0; i < 10; i++) { ctx.currentTime += 0.05; p.tick() }
    p.setHandFilter('both')
    assert.equal(p.handChangedMidRun, true)
    let c = B.contextOf(p, song, sum)
    assert.equal(c.span, 'part'); assert.equal(c.main, false); assert.equal(c.key, 'both.part.all.timed.full')
    // restart, a new section and a new song each start a clean attempt
    p.restart(false)
    assert.equal(p.handChangedMidRun, false)
    assert.equal(B.contextOf(p, song, sum).main, true)
    p.play({ countIn: false }); for (let i = 0; i < 10; i++) { ctx.currentTime += 0.05; p.tick() }
    p.setHandFilter('right'); assert.equal(p.handChangedMidRun, true)
    p.setSection(0, null)
    assert.equal(p.handChangedMidRun, false, 'setSection already starts a fresh score and now clears the flag')
    p.setHandFilter('left'); p.seek(1); p.setHandFilter('both')
    assert.equal(p.handChangedMidRun, true, 'paused with progress still counts as mid-attempt')
    p.load(song)
    assert.equal(p.handChangedMidRun, false)
  })

  let failed = 0
  for (const t of tests) {
    try { await t.fn(); console.log('ok   ' + t.name) } catch (e) { failed++; console.log('FAIL ' + t.name + '\n     ' + (e && e.stack || e)) }
  }
  console.log(`${tests.length - failed}/${tests.length} passed`)
  process.exit(failed ? 1 : 0)
})()
