// The light stage (renderer/app.js noteStageFrame): a phone or tablet too slow to draw the song stage steps down, so
// its audio keeps enough of the processor (an iPad 5 on iOS 16 crackled in songs only). Runs the PRODUCTION slice in a
// vm with the DOM, storage and settings faked.
//   node scripts/test-stage-lite.js
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const src = fs.readFileSync(path.join(__dirname, '..', 'renderer/app.js'), 'utf8')
const cut = (from, to) => {
  const i = src.indexOf(from)
  assert.ok(i >= 0, 'app.js has: ' + from)
  const j = src.indexOf(to, i + from.length)
  assert.ok(j > i, 'app.js has, after it: ' + to)
  return src.slice(i, j)
}
const state = cut("const STAGE_LITE_KEY = 'lumi.stageLite'", '\n\n')
const watch = cut('// ---------- the light stage ----------', 'function resize() {')
assert.match(src, /const dpr = stageLite\(\) \? Math\.min\(1, window\.devicePixelRatio \|\| 1\)/, 'resize() draws the light stage at 1x')
assert.match(src, /lite: stageLite\(\)/, 'the song frame tells drawScene about the light stage')
assert.match(src, /noteStageFrame\(ts, drawMs, snap\.playing \|\| snap\.waiting\)/, 'the song frame feeds the watch')

function make({ platform = 'ios', stored = null, fx = undefined, recording = false } = {}) {
  const store = new Map(stored == null ? [] : [['lumi.stageLite', String(stored)]])
  const classes = new Set()
  const pick = { value: 'full' }
  const logs = []
  const ctx = {
    IS_IOS: platform === 'ios', IS_ANDROID: platform === 'android',
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    document: { hidden: false, documentElement: { classList: { add: (c) => classes.add(c) } } },
    settings: { fx },
    isRecording: () => recording,
    $: (id) => (id === 'fxMode' ? pick : null),
    console: { log: (m) => logs.push(m) },
    Math, Number, Object, String
  }
  vm.createContext(ctx)
  vm.runInContext('let stageResizePending = false, stageDpr = 2\n' + state + '\n' + watch +
    '\nglobalThis.t = { noteStageFrame, stageLite, stageThirty, setStageLevel, level: () => stageLevel, pending: () => stageResizePending }', ctx)
  // n frames gap ms apart, each drawing for draw ms, the song running
  let ts = 1000
  const frames = (n, draw, gap = 16.7, running = true) => { for (let i = 0; i < n; i++) { ts += gap; ctx.t.noteStageFrame(ts, draw, running) } }
  return { t: ctx.t, frames, store, classes, pick, logs, ctx }
}

// a fast device: never steps down
{
  const d = make()
  d.frames(500, 3)
  assert.equal(d.t.level(), 0, 'a fast device keeps the full stage')
  assert.equal(d.t.stageLite(), false)
  assert.equal(d.classes.has('fx-lite'), false)
}

// slow drawing: 1x with Lite effects, remembered; still slow at 1x: 30 fps, remembered
{
  const d = make()
  d.frames(15 + 59, 12)
  assert.equal(d.t.level(), 0, 'nothing is judged before the warm-up and 60 frames')
  d.frames(1, 12)
  assert.equal(d.t.level(), 1, 'slow drawing steps down to 1x')
  assert.equal(d.t.stageLite(), true)
  assert.equal(d.t.pending(), true, 'the stage is resized')
  assert.ok(d.classes.has('fx-lite'), 'Lite effects come on')
  assert.equal(d.store.get('lumi.stageLite'), '1', 'slow drawing is remembered')
  assert.equal(d.pick.value, 'lite', 'Settings shows Lite, so picking Full turns it off')
  assert.equal(d.t.stageThirty(), false)
  d.frames(75, 10)
  assert.equal(d.t.level(), 2, 'still slow at 1x: 30 frames a second')
  assert.equal(d.store.get('lumi.stageLite'), '2')
  assert.equal(d.t.stageThirty(), true)
  d.frames(500, 30, 40)
  assert.equal(d.t.level(), 2, 'it never steps further')
  assert.ok(d.logs.some((m) => /STAGE slow: .*now drawn at 1x/.test(m)) && d.logs.some((m) => /now 30 frames a second/.test(m)))
}

// slow frames alone (fast drawing, frames 33 ms apart: Low Power Mode or a busy device): this session only
{
  const d = make()
  d.frames(75, 3, 33.3)
  assert.equal(d.t.level(), 1, 'frames far apart step down too')
  assert.equal(d.store.has('lumi.stageLite'), false, 'but are not remembered')
  d.frames(500, 3, 33.3)
  assert.equal(d.t.level(), 1, 'quick drawing never goes on to 30 fps (Low Power Mode is 30 already)')
}

// Low Power Mode (the iOS host says so): frames 33 ms apart are the system's cap, not a slow device; slow drawing still counts
{
  const d = make()
  d.ctx.__keylightLowPower = true
  d.frames(500, 3, 33.3)
  assert.equal(d.t.level(), 0, 'a fast iPhone in Low Power Mode keeps the full stage')
  d.frames(75, 12, 33.3)
  assert.equal(d.t.level(), 1, 'but slow drawing steps down in Low Power Mode too')
  // Low Power Mode turns off part way through a window: its 33 ms frames are not in the average
  const off = make()
  off.ctx.__keylightLowPower = true
  off.frames(15 + 59, 3, 33.3)
  off.ctx.__keylightLowPower = false
  off.frames(1, 3, 16.7)
  off.frames(120, 3, 16.7)
  assert.equal(off.t.level(), 0, 'frames from Low Power Mode never count after it ends')
}

// Visual effects: Lite and frames far apart with quick drawing: it is 1x already, so no 30 fps
{
  const d = make({ fx: 'lite' })
  d.frames(500, 3, 33.3)
  assert.equal(d.t.level(), 0)
}

// a 90 Hz screen held to 60 frames a second: one every 22 ms, and nothing wrong
{
  const d = make()
  d.frames(500, 1, 22.2)
  assert.equal(d.t.level(), 0)
}

// a take keeps the stage's size: its frames are not judged
{
  const d = make({ recording: true })
  d.frames(500, 20)
  assert.equal(d.t.level(), 0)
}

// gaps over 100 ms (a stall, a pause) are not frames far apart
{
  const d = make()
  d.frames(75, 3, 250)
  assert.equal(d.t.level(), 0)
}

// only a running or waiting song with a drawn stage counts, and a pause starts the warm-up again
{
  const d = make()
  d.frames(300, 20, 16.7, false)
  assert.equal(d.t.level(), 0, 'a paused song is not judged')
  d.frames(70, 20)
  d.frames(1, 20, 16.7, false)
  d.frames(10, 20)
  assert.equal(d.t.level(), 0, 'a pause throws the half-counted frames away')
  for (let i = 0; i < 300; i++) d.t.noteStageFrame(5000 + i * 17, null, true)
  assert.equal(d.t.level(), 0, 'frames that did not draw the stage are not judged')
}

// remembered on this device: the next start is light from its first frame
{
  const d = make({ stored: 1 })
  assert.equal(d.t.level(), 1)
  assert.equal(d.t.stageLite(), true)
  const two = make({ stored: 2 })
  assert.equal(two.t.stageThirty(), true)
  assert.equal(make({ stored: 'junk' }).t.level(), 0, 'a broken stored value is the full stage')
  assert.equal(make({ stored: 9 }).t.level(), 2)
}

// a take never drops to 30 fps (its file has a frame rate)
assert.equal(make({ stored: 2, recording: true }).t.stageThirty(), false)

// Settings: Full turns the watch off and wins over a remembered light stage; Lite gives the light stage
{
  const full = make({ stored: 2, fx: 'full' })
  assert.equal(full.t.stageLite(), false, 'Visual effects: Full wins')
  assert.equal(full.t.stageThirty(), false)
  full.frames(500, 20)
  assert.equal(full.t.level(), 2, 'and nothing is judged')
  full.t.setStageLevel(0, true)
  assert.equal(full.store.has('lumi.stageLite'), false, 'picking Full forgets the remembered stage')
  const lite = make({ fx: 'lite' })
  assert.equal(lite.t.stageLite(), true, 'Visual effects: Lite draws the light stage')
  lite.frames(75, 12)
  assert.equal(lite.t.level(), 2, 'Lite and still slow: straight to 30 fps')
}

// the desktop is never watched (its audio runs in its own process)
{
  const d = make({ platform: 'desktop', stored: 2, fx: 'lite' })
  assert.equal(d.t.level(), 0)
  assert.equal(d.t.stageLite(), false)
  d.frames(500, 30)
  assert.equal(d.t.level(), 0)
}
assert.equal(make({ platform: 'android' }).t.level(), 0)
{
  const a = make({ platform: 'android' })
  a.frames(75, 12)
  assert.equal(a.t.level(), 1, 'Android is watched too')
}

console.log('test-stage-lite: ok')
