// The note bars renderer/views.js draws each frame (drawNotes3D, drawNotes) must be exactly what a plain linear scan
// picks, in the same order. Run by scripts/test-playback-speed.js (or: node scripts/test-draw-window.js).
//
// views.js keeps those functions private, so its source is loaded with drawNote3D / drawNote replaced by a recorder
// and the two scans exported. Nothing here asserts a duration; speed shows up only as counted reads of note fields.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

async function loadViews(visits) {
  const dir = path.join(__dirname, '..', 'renderer')
  let src = fs.readFileSync(path.join(dir, 'views.js'), 'utf8')
  const patch = (from, to) => { assert.ok(from.test(src), `views.js no longer matches ${from}`); src = src.replace(from, to) }
  patch(/from '\.\/theme\.js'/, `from '${pathToFileURL(path.join(dir, 'theme.js')).href}'`)
  patch(/from '\.\/i18n\.js'/, `from '${pathToFileURL(path.join(dir, 'i18n.js')).href}'`)
  patch(/from '\.\/key-letters\.js'/, `from '${pathToFileURL(path.join(dir, 'key-letters.js')).href}'`)
  for (const name of ['drawNote3D', 'drawNote']) {
    patch(new RegExp(`function ${name}\\(ctx, n,[^)]*\\) \\{`), '$& globalThis.__drawn.push([n, alpha, waitPulse > 0]); return')
  }
  src += '\nexport { drawNotes3D, drawNotes, layout, keys, P, LOOK, UMAX }\n'
  globalThis.__drawn = visits
  return import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))
}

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
const ulpUp = (x) => { if (x === 0) return Number.MIN_VALUE; f64[0] = x; u64[0] += x > 0 ? 1n : -1n; return f64[0] }
const ulpDown = (x) => { if (x === 0) return -Number.MIN_VALUE; f64[0] = x; u64[0] -= x > 0 ? 1n : -1n; return f64[0] }

module.exports = async function testDrawWindow() {
  let count = 0
  const visits = []
  const views = await loadViews(visits)
  const { drawNotes3D, drawNotes, layout, keys, P, LOOK, UMAX } = views

  const gradient = { addColorStop() {} }
  const ctx = {
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {}
  }
  const WS = 48
  layout(ctx, 1200, 800, WS, false, 1)

  const tMax3D = (pos) => pos + (P.dTop * UMAX) / P.speed
  const tMaxFlat = (pos) => pos + LOOK * UMAX

  // the reference: every note, the frame's filters, far-to-near in 3D and near-to-far in Classic, white lanes first
  function linear(flat, s, notes, pos) {
    const out = []
    const waitList = s.waiting && Array.isArray(s.waitNotes) ? s.waitNotes : null
    const tMax = flat ? tMaxFlat(pos) : tMax3D(pos)
    const order = flat ? notes : notes.slice().reverse()
    // a list sorted by start never drew a note starting more than the longest duration before pos (matters for a NaN duration)
    const maxDur = notes.reduce((m, x) => (x.dur > m ? x.dur : m), 0)
    const floor = notes.every((x, i) => Number.isFinite(x.start) && (!i || x.start >= notes[i - 1].start)) ? pos - maxDur - 0.05 : -Infinity
    for (const black of [false, true]) {
      for (const x of order) {
        if (flat ? x.start > tMax : x.start >= tMax) continue
        if (x.start + x.dur <= pos || x.start < floor) continue
        const k = keys[x.pitch - WS]
        if (!k || k.black !== black || (waitList && waitList.includes(x))) continue
        out.push([x, s.handFilter && s.handFilter !== 'both' && x.hand !== s.handFilter ? 0.38 : 1, false])
      }
    }
    if (waitList) {
      for (const black of [false, true]) {
        for (const x of waitList) { const k = keys[x.pitch - WS]; if (k && k.black === black) out.push([x, 1, true]) }
      }
    }
    return out
  }

  function check(notes, pos, label, s = {}) {
    for (const flat of [false, true]) {
      const want = linear(flat, s, notes, pos)
      visits.length = 0
      if (flat) drawNotes(ctx, s, notes, 'CLASSIC', pos, 0)
      else drawNotes3D(ctx, s, notes, 'CASCADE', pos, 0.5)
      const where = `${label} ${flat ? 'classic' : '3d'} @${pos}`
      count++
      assert.equal(visits.length, want.length, `${where}: number of bars`)
      for (let i = 0; i < want.length; i++) {
        assert.ok(visits[i][0] === want[i][0] && visits[i][1] === want[i][1] && visits[i][2] === want[i][2], `${where}: bar ${i}`)
      }
    }
  }

  function randomNotes(rand, len) {
    const out = []
    let t = 0
    for (let i = 0; i < len; i++) {
      if (rand() > 0.3) t += rand() * 0.2
      const r = rand()
      const dur = r < 0.003 ? 30 + rand() * 300 : r < 0.02 ? 3 + rand() * 20 : 0.05 + rand() * 0.6
      // some pitches fall outside the 24 keys
      out.push({ pitch: WS - 2 + Math.floor(rand() * 28), start: t, dur, hand: rand() < 0.5 ? 'left' : 'right' })
    }
    return out
  }

  // ---------- random songs, random seeks, hand filter and wait list ----------
  for (const sorted of [true, false]) {
    for (let seed = 1; seed <= 12; seed++) {
      const rand = rng(seed * 613 + (sorted ? 0 : 1))
      const notes = randomNotes(rand, [0, 1, 127, 128, 129][seed - 1] ?? 300 + Math.floor(rand() * 900))
      if (!sorted) for (let i = notes.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [notes[i], notes[j]] = [notes[j], notes[i]] }
      const last = notes.reduce((m, x) => Math.max(m, x.start + x.dur), 0)
      for (let step = 0; step < 40; step++) {
        const pos = step === 0 ? 0 : step === 1 ? -4 : step === 2 ? last + 1 : rand() * (last + 2) - 1
        const waiting = rand() < 0.3 && notes.length > 0
        const waitNotes = waiting ? [0, 1, 2].map(() => notes[Math.floor(rand() * notes.length)]) : []
        check(notes, pos, `random ${sorted ? 'sorted' : 'unsorted'}/${seed}`, { waiting, waitNotes, handFilter: ['both', 'left', 'right'][Math.floor(rand() * 3)] })
      }
    }
  }

  // ---------- long held notes over many ended ones, across block edges ----------
  {
    const notes = Array.from({ length: 2000 }, (_, i) => ({ pitch: WS + (i % 24), start: i * 0.25, dur: 0.2, hand: 'right' }))
    for (const i of [0, 127, 128, 255, 700]) notes[i].dur = 10000
    notes[1000].dur = 100
    for (const pos of [0, 31.9, 32, 63.95, 100, 250, 300, 349.9, 350, 350.1, 499.95, 600, 12000]) check(notes, pos, 'held')
    for (const i of [1, 126, 129, 383, 384, 1000, 1999]) {
      const x = notes[i], end = x.start + x.dur
      for (const pos of [end, ulpDown(end), ulpUp(end)]) check(notes, pos, `end of ${i}`)
    }
  }

  // ---------- the top edge: start === tMax is left out in 3D and drawn in Classic ----------
  for (const pos of [0, 1.7, 40, 123.456]) {
    for (const tMax of [tMax3D(pos), tMaxFlat(pos)]) {
      const notes = [ulpDown(tMax), tMax, tMax, ulpUp(tMax)].map((start, i) => ({ pitch: WS + i * 2, start, dur: 1, hand: 'left' }))
      notes.unshift({ pitch: WS + 9, start: pos - 500, dur: 1000, hand: 'right' })
      check(notes, pos, 'top edge')
    }
  }

  // ---------- non-finite timing falls back to the plain scan ----------
  {
    const base = () => Array.from({ length: 400 }, (_, i) => ({ pitch: WS + (i % 24), start: i * 0.1, dur: 0.3, hand: 'right' }))
    for (const [label, edit] of [
      ['endless note', (x) => { x[3].dur = Infinity }],
      ['NaN duration', (x) => { x[200].dur = NaN }],
      ['NaN start at the middle', (x) => { x[200].start = NaN }],
      ['start at -Infinity', (x) => { x[0].start = -Infinity; x[0].dur = Infinity }],
      ['unsorted with a NaN start', (x) => { x[5].start = NaN; x[300].start = 0 }]
    ]) {
      const notes = base()
      edit(notes)
      for (const pos of [0, 19.9, 20, 20.2, 21]) check(notes, pos, label)
    }
  }

  // ---------- the index follows the notes ----------
  {
    const notes = Array.from({ length: 600 }, (_, i) => ({ pitch: WS + (i % 24), start: i, dur: 0.5, hand: 'right' }))
    check(notes, 400, 'before edits')
    notes[0].dur = 1000
    check(notes, 400, 'first note lengthened')
    notes[300].dur = 1000
    check(notes, 450, 'middle note lengthened')
    notes[599] = { ...notes[599], start: 599, dur: 1000 }
    check(notes, 700, 'last note replaced')
    notes.push({ pitch: WS + 1, start: 600, dur: 900, hand: 'left' })
    check(notes, 800, 'note added')
    notes[0].start = 900
    check(notes, 800, 'now unsorted')
  }

  // ---------- a held note does not make every frame walk the song ----------
  {
    const N = 50000
    let reads = 0
    const notes = Array.from({ length: N }, (_, i) => {
      const dur = i === 0 ? 1e6 : 0.05
      return { pitch: WS + (i % 24), start: i * 0.01, hand: 'right', get dur() { reads++; return dur } }
    })
    for (const draw of [(pos) => drawNotes3D(ctx, {}, notes, 'CASCADE', pos, 0.5), (pos) => drawNotes(ctx, {}, notes, 'CLASSIC', pos, 0)]) {
      draw(0)   // builds the index
      reads = 0
      for (const pos of [10, 120, 250, 400, 499]) {
        visits.length = 0
        draw(pos)
        count++
        assert.ok(visits.some((v) => v[0] === notes[0]), `the held note is drawn at ${pos}`)
      }
      count++
      assert.ok(reads < N / 2, `5 frames over a held note and ${N} notes read ${reads} durations (a full walk reads over ${N * 5})`)
    }
  }

  delete globalThis.__drawn
  return count
}

if (require.main === module) {
  module.exports().then((c) => console.log(`draw window: ${c} checks passed`)).catch((e) => { console.error(e); process.exit(1) })
}
