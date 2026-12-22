// Playback-speed regression tests: the bounded searches in renderer/scoring.js, renderer/player.js and renderer/scheduler.js
// must give exactly what the plain full scans give. node scripts/test-playback-speed.js
//
// Method: a score made by createScore() is searched with a cursor and sorted bounds; a copy of it that createScore() did
// not make ("twin") has no such state and runs the original full scans, so every operation is run on both and compared.
// Nothing here asserts a duration; speed shows up only as counted reads of note fields.
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

let n = 0
const eq = (actual, expected, msg) => { n++; assert.equal(actual, expected, msg) }
const same = (actual, expected, msg) => { n++; assert.deepStrictEqual(actual, expected, msg) }
const ok = (v, msg) => { n++; assert.ok(v, msg) }

// small seeded generator so a failure repeats
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const f64 = new Float64Array(1), u64 = new BigUint64Array(f64.buffer)
const ulpUp = (x) => { f64[0] = x; u64[0] += x >= 0 ? 1n : -1n; return f64[0] }
const ulpDown = (x) => { f64[0] = x; u64[0] -= x >= 0 ? 1n : -1n; return f64[0] }

const root = path.join(__dirname, '..', 'renderer')
const load = (f) => import(pathToFileURL(path.join(root, f)).href)

// a score that no createScore() made: same data, none of the search state
function twinOf(score) {
  return { ...score, hands: { left: { ...score.hands.left }, right: { ...score.hands.right } }, expected: score.expected.map((e) => ({ ...e })) }
}

function randomNotes(rand, count, { sorted = true, chords = true, long = false } = {}) {
  const notes = []
  let t = 0
  for (let i = 0; i < count; i++) {
    if (!chords || rand() < 0.6) t += Math.round(rand() * 8) * 0.125
    notes.push({ pitch: 48 + Math.floor(rand() * 6), start: t, dur: long && rand() < 0.1 ? 3 + rand() * 40 : 0.1 + rand() * 0.9, hand: rand() < 0.5 ? 'left' : 'right', vel: 90 })
  }
  if (!sorted) for (let i = notes.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [notes[i], notes[j]] = [notes[j], notes[i]] }
  return notes
}

;(async () => {
  const scoring = await load('scoring.js')
  const { createScore, judgeHit, markHit, markWrong, tickMisses, carryOver, resetExpected, skipExpected, summarize, isHit, WINDOWS } = scoring
  const { Player } = await load('player.js')
  const { SongScheduler } = await load('scheduler.js')

  // ---------- scoring: bounded searches equal the full scans ----------
  for (const variant of ['sorted', 'chords', 'unsorted', 'noStart']) {
    for (let seed = 1; seed <= 60; seed++) {
      const rand = rng(seed * 7919 + variant.length)
      const notes = randomNotes(rand, 5 + Math.floor(rand() * 60), { sorted: variant !== 'unsorted', chords: variant !== 'sorted' })
      if (variant === 'noStart') notes[Math.floor(rand() * notes.length)].start = undefined
      const a = createScore(notes), b = twinOf(a)
      let t = -0.3
      for (let step = 0; step < 80; step++) {
        const pick = notes[Math.floor(rand() * notes.length)]
        const op = Math.floor(rand() * 7)
        const edge = WINDOWS.edge
        const around = [0, edge, -edge, ulpUp(edge), ulpDown(edge), edge / 2, 0.04, 0.09]
        const tt = pick.start + (rand() < 0.5 ? 1 : -1) * around[Math.floor(rand() * around.length)]
        if (op === 0) same(judgeHit(a, pick.pitch, tt), judgeHit(b, pick.pitch, tt), `${variant}/${seed}: judgeHit`)
        else if (op === 1) { t = rand() < 0.15 ? t - 1 : t + rand() * 0.8; same(tickMisses(a, t).map((e) => e.start), tickMisses(b, t).map((e) => e.start), `${variant}/${seed}: tickMisses`) }
        else if (op === 2) { const w = rand() * 3; same(markHit(a, pick, w), markHit(b, pick, w), `${variant}/${seed}: markHit`) }
        else if (op === 3) { const group = notes.filter((x) => x.start === pick.start); same(markWrong(a, group), markWrong(b, group), `${variant}/${seed}: markWrong`) }
        else if (op === 4) { const i = Math.floor(rand() * a.expected.length); eq(skipExpected(a, a.expected[i]), skipExpected(b, b.expected[i]), `${variant}/${seed}: skipExpected`) }
        else if (op === 5) { const i = Math.floor(rand() * a.expected.length); resetExpected(a, a.expected[i]); resetExpected(b, b.expected[i]) }
        else { eq(isHit(a, pick), isHit(b, pick), `${variant}/${seed}: isHit`); for (const mode of [undefined, 'PLAY', 'PRACTISE']) same(summarize(a, mode), summarize(b, mode), `${variant}/${seed}: summarize ${mode}`) }
        same(a, b, `${variant}/${seed} step ${step} op ${op}: the whole score matches the full-scan twin`)
      }
    }
  }

  // markHit on its own, over many more rounds
  for (let seed = 1; seed <= 60; seed++) {
    const rand = rng(seed * 104729)
    const notes = randomNotes(rand, 40, { sorted: seed % 3 !== 0 })
    const a = createScore(notes), b = twinOf(a)
    for (let step = 0; step < 60; step++) {
      const pick = notes[Math.floor(rand() * notes.length)]
      const waited = rand() * 3
      same(markHit(a, pick, waited), markHit(b, pick, waited), `markHit ${seed}/${step}`)
      if (rand() < 0.2) { const i = Math.floor(rand() * a.expected.length); resetExpected(a, a.expected[i]); resetExpected(b, b.expected[i]) }
      if (rand() < 0.1) { markWrong(a, [pick]); markWrong(b, [pick]) }
    }
    same(a, b, `markHit ${seed}: scores match`)
  }

  // ---------- scoring: timing boundaries are exact ----------
  {
    const notes = [{ pitch: 60, start: 1, dur: 0.5, hand: 'right' }, { pitch: 60, start: 1.2, dur: 0.5, hand: 'right' }, { pitch: 62, start: 3, dur: 0.5, hand: 'left' }]
    const e = WINDOWS.edge
    for (const t of [1 + e, 1 - e, 1 + 0.04, 1 - 0.04, 1 + 0.09, 1 - 0.09, ulpUp(1 + e), ulpDown(1 - e)]) {
      const a = createScore(notes), b = twinOf(a)
      same(judgeHit(a, 60, t), judgeHit(b, 60, t), `judgeHit at ${t}`)
      same(a, b, `score after judgeHit at ${t}`)
    }
    eq(judgeHit(createScore(notes), 60, 1.0399).kind, 'perfect', 'inside the perfect window')
    eq(judgeHit(createScore(notes), 60, 1.05).kind, 'good', 'inside the good window')
    eq(judgeHit(createScore(notes), 62, 3.1).kind, 'late', 'late inside the edge')
    eq(judgeHit(createScore(notes), 62, 2.9).kind, 'early', 'early inside the edge')
    eq(judgeHit(createScore(notes), 62, 3.2), null, 'outside every window is no hit')
    // a note exactly edge away is inside, one ulp further is outside (both searches agree)
    for (const t of [3 + e, ulpUp(3 + e), 3 - e, ulpDown(3 - e)]) { const a = createScore(notes), b = twinOf(a); same(judgeHit(a, 62, t), judgeHit(b, 62, t), `edge ${t}`) }
    // starts where t - start is exactly the edge, and a hair either side, found by search so the float arithmetic is the real one
    let exact = 0
    for (let k = 0; k < 4000; k++) {
      const s = k / 64, t = s + e
      if (t - s !== e) continue
      exact++
      const sc = [{ pitch: 70, start: s, hand: 'right' }, { pitch: 70, start: s + 5, hand: 'right' }]
      for (const tt of [t, ulpUp(t), ulpDown(t)]) {
        const a1 = createScore(sc), b1 = twinOf(a1)
        same(judgeHit(a1, 70, tt), judgeHit(b1, 70, tt), `exact edge ${s}/${tt}`)
        const a2 = createScore(sc), b2 = twinOf(a2)
        same(tickMisses(a2, tt).map((x) => x.start), tickMisses(b2, tt).map((x) => x.start), `exact miss edge ${s}/${tt}`)
      }
      const early = [{ pitch: 70, start: t, hand: 'right' }]   // the same distance on the early side
      for (const tt of [s, ulpUp(s), ulpDown(s)]) { const a3 = createScore(early), b3 = twinOf(a3); same(judgeHit(a3, 70, tt), judgeHit(b3, 70, tt), `exact early edge ${t}/${tt}`) }
    }
    ok(exact >= 3, `${exact} starts hit the edge exactly`)
    // the closer of two candidates wins, the earlier index on a tie
    const a = createScore([{ pitch: 60, start: 1, hand: 'right' }, { pitch: 60, start: 1.1, hand: 'right' }])
    eq(judgeHit(a, 60, 1.05).dt, 1.05 - 1, 'a tie goes to the earlier note')
    // tickMisses: a note is missed only once strictly more than edge behind
    const c = createScore([{ pitch: 60, start: 1, hand: 'right' }])
    eq(tickMisses(c, 1 + e).length, 0, 'not missed at exactly start + edge')
    eq(tickMisses(c, ulpUp(1 + e)).length, 1, 'missed one ulp later')
    eq(tickMisses(c, Infinity).length, 0, 'a missed note is not missed twice')
    // NaN t behaves as before (every pending note counts as missed)
    const d = createScore([{ pitch: 60, start: 1, hand: 'right' }, { pitch: 61, start: 2, hand: 'right' }]), dd = twinOf(d)
    same(tickMisses(d, NaN).map((x) => x.pitch), tickMisses(dd, NaN).map((x) => x.pitch), 'NaN time matches the full scan')
  }

  // ---------- scoring: unsorted scores fall back and still judge right ----------
  {
    const a = createScore([{ pitch: 60, start: 2, hand: 'right' }, { pitch: 60, start: 1, hand: 'right' }])
    eq(judgeHit(a, 60, 1.02).dt, 1.02 - 1, 'unsorted: the note near t is found wherever it sits')
    eq(a.expected[1].state, 'hit', 'unsorted: the right entry was hit')
    eq(tickMisses(a, 5).length, 1, 'unsorted: the other one is missed')
    const g = createScore([{ pitch: 60, hand: 'right' }])
    eq(tickMisses(g, 1).length, 1, 'a note with no start is still handled by the plain scan')
  }

  // A Wait hit can precede a timed section. Keep its practice judgement,
  // but do not credit it in the timed result or either hand's accuracy.
  {
    const notes = ['right', 'left', 'right', 'left', 'right', 'left'].map((hand, start) =>
      ({ hand, pitch: 60 + start, start, dur: 0.5 }))
    const a = createScore(notes)
    markHit(a, notes[0])
    eq(summarize(a, 'PRACTISE').totalNotesHit, 1, 'Wait counts the opening note')
    eq(summarize(a, 'PLAY').totalNotesHit, 0, 'switching to Play excludes the Wait note')
    markHit(a, notes[1], 60)
    judgeHit(a, 62, 2)
    skipExpected(a, a.expected[3])
    tickMisses(a, 4.6)
    const original = twinOf(a)
    const timed = scoring.resultHands(a, 'PLAY')
    same(timed, { left: { hit: 0, miss: 2 }, right: { hit: 1, miss: 2 } }, 'waited, hinted, skipped, missed and pending notes')
    eq(timed.left.hit + timed.right.hit, summarize(a, 'PLAY').totalNotesHit, 'both hands agree with the timed total')
    same(scoring.resultHands(a, 'PRACTISE'), a.hands, 'practice keeps untimed hits')
    same(a, original, 'displaying results leaves judgements untouched')
    same(scoring.resultHands(null, 'PLAY'), { left: { hit: 0, miss: 0 }, right: { hit: 0, miss: 0 } }, 'no player')
  }

  // ---------- scoring: skipped counts ----------
  {
    const notes = [0, 1, 2, 3, 4].map((s) => ({ pitch: 60, start: s, dur: 0.5, hand: 'right' }))
    const a = createScore(notes)
    eq(summarize(a).skipped, 0, 'nothing skipped yet')
    skipExpected(a, a.expected[0]); skipExpected(a, a.expected[1]); skipExpected(a, a.expected[1])
    eq(summarize(a).skipped, 2, 'skipping twice counts once')
    judgeHit(a, 60, 2)
    eq(skipExpected(a, a.expected[2]), false, 'a hit note is not skipped')
    eq(summarize(a).skipped, 2, 'the count only holds skipped notes')
    resetExpected(a, a.expected[0])
    eq(summarize(a).skipped, 1, 'resetting a skipped note takes it out of the count')
    eq(a.expected[0].state, 'pending', 'and makes it pending again')
    // carryOver keeps the skipped notes that stay playable, counts them, and drops the rest
    const carried = carryOver(a, notes.slice(1, 4))
    eq(summarize(carried).skipped, 1, 'carried: one skipped note is still in the set')
    eq(carried.expected.filter((e) => e.state === 'skipped').length, summarize(carried).skipped, 'carried count equals the states')
    // a hand-built score (no createScore) counts by scanning
    const hand = { total: 2, expected: [{ state: 'skipped' }, { state: 'pending' }], perfect: 0, good: 0, early: 0, late: 0, missed: 0, cold: 0, hinted: 0, wrong: 0, hits: 0, streak: 0, longestStreak: 0, points: 0, hands: { left: { hit: 0, miss: 0 }, right: { hit: 0, miss: 0 } } }
    eq(summarize(hand).skipped, 1, 'an untracked score counts skipped by scanning')
    // an array that grew is no longer trusted: the count is scanned again
    const g = createScore(notes)
    skipExpected(g, g.expected[0])
    g.expected.push({ note: {}, pitch: 1, start: 9, hand: 'left', state: 'skipped', wrong: 0 })
    eq(summarize(g).skipped, 2, 'a changed length falls back to scanning')
    // a replaced array too
    const h = createScore(notes)
    skipExpected(h, h.expected[0])
    h.expected = h.expected.map((e) => ({ ...e, state: 'skipped' }))
    eq(summarize(h).skipped, 5, 'a replaced array falls back to scanning')
  }

  // ---------- player: active / upcoming / groups / hits equal the plain scans ----------
  const refActive = (notes, pos) => notes.filter((x) => pos >= x.start - 1e-4 && pos < x.start + x.dur)
  const refUpcoming = (notes, pos) => {
    const out = []; let t = null
    for (const x of notes) {
      if (x.start <= pos + 1e-4) continue
      if (t == null) t = x.start
      if (x.start > t + 1e-3) break
      if (x.start - pos <= 2.0) out.push(x)
    }
    return out
  }
  const refFirstGroup = (groups, t) => { for (let i = 0; i < groups.length; i++) if (groups[i].time >= t - 1e-4) return i; return groups.length }
  const song = (notes, extra = {}) => ({ title: 't', tempo: 120, duration: Math.max(1, ...notes.map((x) => x.start + x.dur)) + 1, notes, ...extra })
  const mk = (ctx = { currentTime: 0 }) => ({ ctx, player: new Player({ getCtx: () => ctx }) })

  for (const variant of ['sorted', 'long', 'unsorted']) {
    for (let seed = 1; seed <= 25; seed++) {
      const rand = rng(seed * 31 + variant.length)
      const count = variant === 'long' ? 700 : 40 + Math.floor(rand() * 120)
      const notes = randomNotes(rand, count, { sorted: variant !== 'unsorted', long: variant === 'long' })
      if (variant === 'long') { notes.unshift({ pitch: 40, start: 0, dur: 5000, hand: 'left', vel: 80 }); notes.splice(300, 0, { ...notes[300], pitch: 41, start: notes[300].start, dur: 200 }) }
      const { player } = mk()
      player.load(song(notes), 36)
      const last = player.speedNotes[player.speedNotes.length - 1].start
      const probes = [-1, 0, last, last + 100, NaN, Infinity]
      for (const nn of player.speedNotes) probes.push(nn.start, nn.start - 1e-4, ulpUp(nn.start - 1e-4), ulpDown(nn.start - 1e-4), nn.start + nn.dur, ulpDown(nn.start + nn.dur), nn.start + 1e-4, nn.start + nn.dur / 2)
      for (const pos of probes) {
        same(player.activeNotes(pos), refActive(player.speedNotes, pos), `${variant}/${seed}: activeNotes ${pos}`)
        same(player.upcomingNotes(pos), refUpcoming(player.speedNotes, pos), `${variant}/${seed}: upcomingNotes ${pos}`)
        eq(player._firstGroupAtOrAfter(pos), refFirstGroup(player._groups, pos), `${variant}/${seed}: _firstGroupAtOrAfter ${pos}`)
      }
    }
  }

  // a long held note (a drone, a pedal) keeps sounding however far into the song we are
  {
    const notes = []
    for (let i = 0; i < 2000; i++) notes.push({ pitch: 60 + (i % 5), start: i * 0.25, dur: 0.2, hand: 'right', vel: 90 })
    notes.unshift({ pitch: 36, start: 0, dur: 10000, hand: 'left', vel: 70 })
    notes.splice(1000, 0, { pitch: 37, start: 249.9, dur: 100, hand: 'left', vel: 70 })
    notes.sort((a, b) => a.start - b.start)
    const { player } = mk()
    player.load(song(notes), 36)
    for (const pos of [0, 100.1, 250, 300, 349.9, 349.95, 349.9 + 100, 499]) {
      const got = player.activeNotes(pos)
      same(got, refActive(player.speedNotes, pos), `drone: ${pos}`)
      ok(got.some((x) => x.pitch === 36), `the drone still sounds at ${pos}`)
    }
    ok(player.activeNotes(300).some((x) => x.pitch === 37), 'a pedal from the middle of the song sounds inside its span')
    ok(!player.activeNotes(350.1).some((x) => x.pitch === 37), 'and stops at its end')
  }

  // a drone from the start does not make every frame walk the song: only blocks that reach the playhead are read
  {
    const N = 20000
    let reads = 0
    const notes = Array.from({ length: N }, (_, i) => {
      const o = { pitch: 60 + (i % 5), hand: 'right', vel: 80 }
      let dur = i === 0 ? 1e6 : 0.1
      Object.defineProperty(o, 'dur', { get() { reads++; return dur }, set(v) { dur = v }, enumerable: true })
      o.start = i * 0.01
      return o
    })
    const { player } = mk()
    player.load(song(notes), 36)
    player.activeNotes(0)   // builds the index
    reads = 0
    for (const pos of [10, 50, 100, 150, 199.5]) {
      const got = player.activeNotes(pos)
      ok(got[0] === notes[0], `the drone sounds at ${pos}`)
    }
    ok(reads < N / 4, `5 frames over a drone and ${N} notes read ${reads} durations (a full walk would read ${N * 5})`)
  }

  // the index follows the notes: a new list, a changed length or an edited note is searched fresh
  {
    const { player } = mk()
    player.load(song([0, 1, 2, 3].map((s) => ({ pitch: 60, start: s, dur: 0.5, hand: 'right' }))), 36)
    eq(player.activeNotes(1.2).length, 1, 'one note sounds at 1.2')
    player.speedNotes = [{ pitch: 61, start: 1, dur: 5, hand: 'right' }, { pitch: 62, start: 1.1, dur: 5, hand: 'right' }]
    eq(player.activeNotes(1.2).length, 2, 'a replaced list is indexed again')
    player.speedNotes.push({ pitch: 63, start: 1.15, dur: 5, hand: 'right' })
    eq(player.activeNotes(1.2).length, 3, 'a longer list is indexed again')
    player.speedNotes[2] = { pitch: 64, start: 0.5, dur: 5, hand: 'right' }   // out of order now: plain scan
    same(player.activeNotes(1.2), refActive(player.speedNotes, 1.2), 'an unsorted list is scanned in order')
    player.speedNotes[2].start = 1.15
    player.speedNotes[2].dur = 0.01
    same(player.activeNotes(1.2), refActive(player.speedNotes, 1.2), 'an edited last note is seen')
  }

  // ---------- player: sorted and unsorted playback, hands, speed, seeks, loops keep the score exact ----------
  {
    const checkScore = (p, label) => {
      const ex = p.score.expected
      eq(summarize(p.score, p.mode).skipped, ex.filter((e) => e.state === 'skipped').length, `${label}: skipped count equals the entries`)
      eq(p.score.total, p.playableNotes().length, `${label}: the score follows the playable notes`)
      for (const e of ex) ok(['pending', 'hit', 'missed', 'skipped'].includes(e.state), `${label}: known state`)
      same(p.activeNotes(p.position), refActive(p.speedNotes, p.position), `${label}: activeNotes`)
      same(p.upcomingNotes(p.position), refUpcoming(p.speedNotes, p.position), `${label}: upcomingNotes`)
      for (const g of p._groups) for (const x of g.notes) eq(p._isHit(x), ex.some((e) => e.note === x && e.state === 'hit'), `${label}: _isHit`)
    }
    for (const sorted of [true, false]) {
      for (let seed = 1; seed <= 20; seed++) {
        const rand = rng(seed * 977 + (sorted ? 1 : 2))
        const notes = randomNotes(rand, 60, { sorted, long: true })
        const ctx = { currentTime: 100 }
        const judged = []
        const p = new Player({ getCtx: () => ctx, onJudgement: (j) => judged.push(j) })
        p.load(song(notes), 48)
        p.setMode(rand() < 0.5 ? 'PLAY' : 'PRACTISE')
        p.play({ countIn: false })
        for (let step = 0; step < 60; step++) {
          const op = Math.floor(rand() * 9)
          ctx.currentTime += rand() * 0.6
          if (op === 0) p.seek(rand() * p.song.duration)
          else if (op === 1) p.setRate(0.5 + Math.floor(rand() * 4) * 0.25)
          else if (op === 2) p.setHandFilter(['both', 'left', 'right'][Math.floor(rand() * 3)])
          else if (op === 3) { const a = rand() * p.song.duration * 0.5; p.setLoop(a, a + 0.5 + rand() * 3, true) }
          else if (op === 4) p.setLoop(null, null, false)
          else if (op === 5) { p.setWindowStart(36 + 12 * Math.floor(rand() * 3)); if (!p.active) p.play({ countIn: false, quiet: true }) }
          else if (op === 6) p.noteOn(48 + Math.floor(rand() * 6))
          else if (op === 7 && rand() < 0.3) p.setSection(0, rand() < 0.5 ? null : p.song.duration * 0.7)
          else if (op === 8 && !p.active) p.play({ countIn: false })
          p.tick()
          checkScore(p, `${sorted ? 'sorted' : 'unsorted'}/${seed}/${step}/op${op}`)
          if (p.mode !== 'WATCH' && p.score && !p.waiting && p.clockRunning) {
            const pos = p.currentPosition()
            ok(p.score.expected.every((e) => e.state !== 'pending' || e.start + WINDOWS.edge >= pos), `${sorted ? 'sorted' : 'unsorted'}/${seed}/${step}: no overdue pending note after a tick`)
          }
        }
      }
    }
  }

  // seeking back and looping replay notes judged earlier (cursor rewinds), forward seeks skip the ones passed
  {
    const ctx = { currentTime: 0 }
    const p = new Player({ getCtx: () => ctx })
    const notes = [0, 1, 2, 3, 4, 5].map((s) => ({ pitch: 60, start: s, dur: 0.5, hand: 'right', vel: 90 }))
    p.load(song(notes), 48)
    p.setMode('PLAY')
    p.play({ countIn: false })
    ctx.currentTime = 3.5; p.tick()
    eq(p.score.missed, 4, 'four notes rolled off by 3.5 s')
    p.seek(1)
    eq(p.score.missed, 1, 'a seek back puts the later notes back (only the one before stays missed)')
    eq(p.score.expected.filter((e) => e.state === 'pending').length, 5, 'the earlier note stays judged and the others replay')
    ctx.currentTime = 10; p.tick()
    eq(p.score.missed, 6, 'they roll off again from the rewound position')
    p.seek(4.5)
    eq(summarize(p.score).skipped, 0, 'those notes were missed, not skipped')
    p.seek(0)
    p.restart(false)
    p.seek(5)
    eq(summarize(p.score).skipped, 5, 'jumping ahead skips what was passed')
    p.seek(2)
    eq(summarize(p.score).skipped, 2, 'seeking back to 2 s makes the later skipped notes pending again (0 and 1 stay skipped)')
    p.seek(0)
    eq(summarize(p.score).skipped, 0, 'and back to the start clears them')
    // loop wrap: a second pass judges the same notes once
    p.setLoop(1, 3, true)
    p.seek(1)
    ctx.currentTime = 100
    p.play({ countIn: false, quiet: true })
    p._anchorAt = ctx.currentTime; p._anchorPos = 1
    ctx.currentTime += 2.2; p.tick()
    eq(p.loopIteration, 1, 'the loop wrapped')
    eq(p.score.expected.filter((e) => e.state === 'missed').length, 0 + p.score.missed, 'missed count matches the entries after a wrap')
    eq(summarize(p.score).skipped, p.score.expected.filter((e) => e.state === 'skipped').length, 'skipped count after a wrap')
  }

  // changing the hand keeps judgements of notes that stay playable and counts skipped ones once
  {
    const ctx = { currentTime: 0 }
    const p = new Player({ getCtx: () => ctx })
    const notes = [
      { pitch: 60, start: 0, dur: 0.5, hand: 'right' }, { pitch: 48, start: 0, dur: 0.5, hand: 'left' },
      { pitch: 62, start: 1, dur: 0.5, hand: 'right' }, { pitch: 50, start: 1, dur: 0.5, hand: 'left' },
      { pitch: 64, start: 2, dur: 0.5, hand: 'right' }, { pitch: 52, start: 2, dur: 0.5, hand: 'left' }
    ]
    p.load(song(notes), 48)
    p.setMode('PLAY')
    p.seek(1.5)
    eq(summarize(p.score).skipped, 4, 'four notes are behind the playhead')
    p.setHandFilter('left')
    eq(summarize(p.score).skipped, 2, 'the left hand has two of them')
    eq(p.score.total, 3, 'three left notes in the score')
    p.setHandFilter('both')
    eq(summarize(p.score).skipped, p.score.expected.filter((e) => e.state === 'skipped').length, 'back to both: the count matches')
    eq(summarize(p.score).skipped, 4, 'the earlier notes behind the playhead are skipped again')
  }

  // ---------- player: accompaniment list is reused until something it depends on changes ----------
  {
    const ctx = { currentTime: 0 }
    const p = new Player({ getCtx: () => ctx })
    const rand = rng(5)
    const notes = randomNotes(rand, 120)
    for (let i = 0; i < 20; i++) notes.push({ pitch: 100 + (i % 3), start: i, dur: 0.2, hand: 'right', vel: 90 })
    notes.sort((a, b) => a.start - b.start)
    p.load(song(notes), 48)
    const refAcc = () => p.song.notes.filter((x) => !(p.handFilter === 'both' || x.hand === p.handFilter) || !p._reachable(x))
    const first = p.accompanimentNotes()
    same(first, refAcc(), 'accompaniment: first call')
    eq(p.accompanimentNotes(), first, 'the same array comes back while nothing changed')
    p.play({ countIn: false }); p.pause(); p.seek(1); p.setRate(0.75); p.setMode('PRACTISE')
    eq(p.accompanimentNotes(), first, 'transport changes keep it')
    p.setHandFilter('left')
    ok(p.accompanimentNotes() !== first, 'a hand change builds a new list')
    same(p.accompanimentNotes(), refAcc(), 'accompaniment: after a hand change')
    p.setWindowStart(60)
    same(p.accompanimentNotes(), refAcc(), 'accompaniment: after the keys moved')
    p.windowStart = 48   // moved without a reindex, as a window part does in tick()
    same(p.accompanimentNotes(), refAcc(), 'accompaniment: after the window moved with no reindex')
    p.handFilter = 'right'   // set without a reindex
    same(p.accompanimentNotes(), refAcc(), 'accompaniment: after the hand was set directly')
    p.setHandFilter('both')
    p.load(song(notes.slice(0, 50)), 48)
    same(p.accompanimentNotes(), refAcc(), 'accompaniment: after a new song')
    // window parts
    p.load(song(notes.map((x) => ({ ...x })), { windows: [{ at: 0, start: 48 }, { at: 10, start: 60 }] }))
    same(p.accompanimentNotes(), refAcc(), 'accompaniment: window parts')
    const before = p.accompanimentNotes()
    p.setWindowStart(p.windowStart + 12)
    same(p.accompanimentNotes(), refAcc(), 'accompaniment: window parts after an octave move')
    ok(p.accompanimentNotes() !== before, 'and it is a new list')
  }

  // ---------- scheduler ----------
  const sink = () => {
    const calls = { notes: [], clicks: [], bass: [], hat: [], cancels: 0 }
    return { calls, note: (pitch, vel, when, dur) => calls.notes.push({ pitch, vel, when, dur }), cancel: () => { calls.cancels++ }, click: (a, at) => calls.clicks.push({ a, at }), bass: (pitch, d, at) => calls.bass.push({ pitch, at }), hat: (a, at) => calls.hat.push({ a, at }) }
  }
  const fakePlayer = (clock, notes, over = {}) => ({
    epoch: 0, song: { title: 't', tempo: 120, duration: 1000, notes }, mode: 'WATCH', rate: 1, clockRunning: true, position: 0, end: 1000,
    _anchorAt: clock.currentTime, _anchorPos: 0, _countInUntil: 0, _countInStart: 0, _countInRunBeats: 0, countIn: 0, loop: { a: null, b: null, on: false }, metronome: { on: false },
    accompanimentNotes() { return notes }, nextWaitTime() { return Infinity }, renderPosition() { return this._anchorPos + Math.max(0, clock.currentTime - this._anchorAt) * this.rate },
    timeAt(pos) { return this._anchorAt + (pos - this._anchorPos) / this.rate }, ...over
  })
  // the scheduler's note and band loops as they were before the bounds (full walks), for a side-by-side run
  class WalkScheduler {
    constructor(out) { this.out = out; this.epoch = -1; this.cursor = 0; this.fresh = true; this.sources = null }
    pump(player, opts) {
      const now = opts.ctx.currentTime, until = now + 0.2
      if (player.epoch !== this.epoch) {
        this.out.cancel(); this.epoch = player.epoch
        this.cursor = player.clockRunning ? player.renderPosition() : player.position
        this.fresh = true
        this.sources = player.mode === 'WATCH' ? player.song.notes : (opts.accompany ? player.accompanimentNotes() : [])
      }
      let horizon = player._anchorPos + Math.max(0, until - player._anchorAt) * player.rate
      horizon = Math.min(horizon, player.nextWaitTime(), player.end + 0.001)
      if (horizon <= this.cursor) return
      const from = this.cursor
      const lo = this.fresh ? from - 1e-6 : from
      this.fresh = false
      for (const n of this.sources) {
        if (n.start < lo) continue
        if (n.start >= horizon) break
        this.out.note(n.pitch, n.vel, player.timeAt(n.start), n.dur / player.rate)
      }
      if (opts.band) {
        for (const ev of opts.band) {
          if (ev.time < lo || ev.time >= horizon) continue
          const at = player.timeAt(ev.time)
          if (ev.pitch) this.out.bass(ev.pitch, 0.3 / player.rate, at)
          this.out.hat(ev.accent, at)
        }
      }
      this.cursor = horizon
    }
  }
  const runPumps = (notes, band, { clockStep = 0.1, steps = 60, jumpAt = -1, Sched = SongScheduler, mode = 'WATCH' } = {}) => {
    const clock = { currentTime: 10 }
    const out = sink(), sch = new Sched(out)
    const p = fakePlayer(clock, notes, { mode })
    for (let i = 0; i < steps; i++) {
      clock.currentTime += clockStep
      if (i === jumpAt) { p._anchorPos = 3; p._anchorAt = clock.currentTime; p.epoch++ }
      sch.pump(p, { ctx: clock, accompany: true, band })
    }
    return out.calls
  }
  const key = (c) => [...c.notes.map((x) => x.pitch + '@' + x.when.toFixed(6) + '/' + x.dur.toFixed(6)), ...c.bass.map((x) => 'b' + x.pitch + '@' + x.at.toFixed(6)), ...c.hat.map((x) => 'h@' + x.at.toFixed(6))]

  {
    for (const [label, mkNotes, mkBand] of [
      ['sorted', (r) => randomNotes(r, 200), (b) => b],
      ['unsorted notes', (r) => { const x = randomNotes(r, 200); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] } return x }, (b) => b],
      ['unsorted band', (r) => randomNotes(r, 200), (b) => b.slice().reverse()],
      ['tied starts', (r) => randomNotes(r, 200, { chords: true }), (b) => b],
      ['a start that is not a number', (r) => { const x = randomNotes(r, 50); x[20].start = NaN; return x }, (b) => b]
    ]) {
      for (const seed of [11, 12, 13]) {
        const rand = rng(seed)
        const notes = mkNotes(rand)
        const band = mkBand(Array.from({ length: 60 }, (_, i) => ({ time: i * 0.25, pitch: i % 2 ? 36 : 0, accent: i % 4 === 0 })))
        for (const mode of ['WATCH', 'PLAY']) {
          for (const jumpAt of [-1, 30]) {
            const got = runPumps(notes, band, { jumpAt, mode }), want = runPumps(notes, band, { jumpAt, mode, Sched: WalkScheduler })
            same(key(got), key(want), `scheduler ${label}/${seed}/${mode}/jump${jumpAt}: same events in the same order as the full walk`)
          }
        }
      }
    }
    const base = randomNotes(rng(11), 200)
    const sorted = runPumps(base, null, { steps: 400 })
    ok(sorted.notes.length > 20, 'the sorted run queued notes')
    const seen = new Map()
    for (const x of sorted.notes) { const k = x.pitch + '@' + x.when.toFixed(6); seen.set(k, (seen.get(k) || 0) + 1) }
    const dupStarts = new Map()
    for (const x of base) { const k = x.pitch + '@' + (10 + x.start).toFixed(6); dupStarts.set(k, (dupStarts.get(k) || 0) + 1) }
    for (const [k, v] of seen) eq(v, dupStarts.get(k), `${k} is queued as many times as the song has it`)
    eq(sorted.notes.length, base.filter((x) => x.start < 40.19).length, 'every note before the horizon is queued once')
  }

  // exact edges: a note on lo is queued by a fresh start, one a hair under is not (after the first pump), one on the horizon waits
  {
    const clock = { currentTime: 10 }
    const out = sink(), sch = new SongScheduler(out)
    const notes = [{ pitch: 60, start: 2 - 5e-7, dur: 1, vel: 9 }, { pitch: 61, start: 2, dur: 1, vel: 9 }, { pitch: 62, start: 2.2, dur: 1, vel: 9 }]
    const p = fakePlayer(clock, notes, { _anchorPos: 2, position: 2, _anchorAt: 10 })
    sch.pump(p, { ctx: clock, accompany: true, band: null })
    same(out.calls.notes.map((x) => x.pitch), [60, 61], 'a fresh start takes the note a hair under its position, and not the one on the horizon')
    sch.pump(p, { ctx: clock, accompany: true, band: null })
    same(out.calls.notes.map((x) => x.pitch), [60, 61], 'a second pump at the same time does not queue the horizon note early')
    clock.currentTime = 10.1
    sch.pump(p, { ctx: clock, accompany: true, band: null })
    same(out.calls.notes.map((x) => x.pitch), [60, 61, 62], 'and is queued once when reached')
  }

  // a note exactly on the horizon of one pump is queued by the next (dyadic numbers, so the sums are exact)
  {
    const clock = { currentTime: 0 }
    const out = sink(), sch = new SongScheduler(out)
    const p = fakePlayer(clock, [{ pitch: 60, start: 0.1, dur: 1, vel: 9 }, { pitch: 61, start: 0.2, dur: 1, vel: 9 }, { pitch: 62, start: 0.3, dur: 1, vel: 9 }], { _anchorAt: 0 })
    sch.pump(p, { ctx: clock, accompany: true, band: [{ time: 0.2, pitch: 40, accent: true }] })
    same(out.calls.notes.map((x) => x.pitch), [60], 'first pump: the note on the horizon waits')
    eq(out.calls.hat.length, 0, 'and so does a band hit on it')
    clock.currentTime = 0.1
    sch.pump(p, { ctx: clock, accompany: true, band: [{ time: 0.2, pitch: 40, accent: true }] })
    same(out.calls.notes.map((x) => x.pitch), [60, 61, 62].slice(0, out.calls.notes.length), 'second pump queues in order')
    ok(out.calls.notes.some((x) => x.pitch === 61), 'the note that sat on the old horizon is queued now')
    eq(out.calls.hat.length, 1, 'and the band hit on it too')
  }

  // the scheduler does not read the song's history again at every pump, nor re-check a list it already knows at every wait
  {
    const N = 20000
    let reads = 0
    const notes = Array.from({ length: N }, (_, i) => {
      const o = { pitch: 60, vel: 80, dur: 0.1, hand: 'right' }
      let s = i * 0.01
      Object.defineProperty(o, 'start', { get() { reads++; return s }, set(v) { s = v }, enumerable: true })
      return o
    })
    const clock = { currentTime: 10 }
    const out = sink(), sch = new SongScheduler(out)
    const p = fakePlayer(clock, notes, { _anchorPos: 100, position: 100 })
    sch.pump(p, { ctx: clock, accompany: true, band: null })   // builds the list's sortedness once
    reads = 0
    for (let i = 0; i < 20; i++) { clock.currentTime += 0.1; sch.pump(p, { ctx: clock, accompany: true, band: null }) }
    ok(reads < 2000, `20 pumps deep into a ${N}-note song read ${reads} starts (not a walk from the start each time)`)
    reads = 0
    for (let i = 0; i < 5; i++) { p.epoch++; clock.currentTime += 0.1; sch.pump(p, { ctx: clock, accompany: true, band: null }) }   // a wait epoch
    ok(reads < 2000, `5 epoch changes on the same list read ${reads} starts (no re-index)`)
    // a different list is checked again
    reads = 0
    p.song = { ...p.song, notes: notes.slice() }
    p.epoch++; clock.currentTime += 0.1; sch.pump(p, { ctx: clock, accompany: true, band: null })
    ok(reads >= N, 'a new array is checked once')
  }

  // ---------- the real Player and scheduler together: waiting through a long song reuses the accompaniment ----------
  {
    const rand = rng(21)
    const notes = randomNotes(rand, 400)
    const ctx = { currentTime: 0 }
    const p = new Player({ getCtx: () => ctx })
    p.load(song(notes), 48)
    p.setHandFilter('right')
    p.setMode('PRACTISE')
    const out = sink(), sch = new SongScheduler(out)
    p.play({ countIn: false })
    const lists = new Set()
    for (let i = 0; i < 40; i++) {
      ctx.currentTime += 0.1
      p.tick()
      sch.pump(p, { ctx, accompany: true, band: null })
      lists.add(sch.sources)
      if (p.waiting) for (const pitch of [...p.needPitches]) p.noteOn(pitch)
    }
    eq(lists.size, 1, 'waits and resumes keep the same accompaniment list')
    const left = new Set(p.accompanimentNotes())
    ok(out.calls.notes.length > 0, 'the other hand was played')
    ok(p.song.notes.filter((x) => x.hand === 'left').every((x) => left.has(x)), 'the other hand is in the list')
  }

  // ---------- views: the note bars drawn each frame equal a plain linear scan ----------
  n += await require('./test-draw-window')()

  console.log(`playback speed: ${n} assertions passed (scoring bounds vs full scans, boundaries, unsorted and skipped, player searches, accompaniment reuse, scheduler, drawn note window)`)
})().catch((e) => { console.error(e); process.exit(1) })
