'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')

const load = () => import('../renderer/midi-lights.js')

test('mode list is brand-neutral and has no em dashes', async () => {
  const { MIDI_LIGHT_MODES, LIGHT_PROBES, normalizeMidiLightMode } = await load()
  const banned = /roli|lumi|partykeys|casio|yamaha|synthesia|theone|mustar|—/i
  for (const m of MIDI_LIGHT_MODES) assert.ok(!banned.test(m.id), 'id leaks a brand: ' + m.id)
  for (const p of LIGHT_PROBES) assert.ok(!banned.test(p.id) && !banned.test(p.mode), 'probe id leaks a brand: ' + p.id)
  for (const m of MIDI_LIGHT_MODES) {
    assert.ok(!banned.test(m.label), 'label leaks brand or em dash: ' + m.label)
    assert.ok(!banned.test(m.desc), 'desc leaks brand or em dash: ' + m.desc)
  }
  for (const p of LIGHT_PROBES) {
    assert.ok(!banned.test(p.label), 'probe label leaks brand or em dash: ' + p.label)
  }
  assert.equal(normalizeMidiLightMode('unknown'), 'off')
  assert.equal(normalizeMidiLightMode('finger-channels'), 'finger-channels')
})

test('mapLightEvent encodes standard, split, Casio Ch4, finger-channel and poly-aftertouch modes', async () => {
  const { mapLightEvent, normalizeMidiLightMode } = await load()
  assert.deepEqual(mapLightEvent('note-ch1', { pitch: 60, hand: 'left' }), { type: 'note', ch: 0, note: 60, vel: 100 })
  assert.deepEqual(mapLightEvent('split-ch1-2', { pitch: 48, hand: 'left' }), { type: 'note', ch: 1, note: 48, vel: 100 })
  assert.deepEqual(mapLightEvent('split-ch1-2', { pitch: 60, hand: 'right' }), { type: 'note', ch: 0, note: 60, vel: 100 })
  assert.equal(normalizeMidiLightMode('casio-ch4'), 'note-ch4', 'the first id still reads')
  assert.deepEqual(mapLightEvent('note-ch4', { pitch: 48, hand: 'left' }), { type: 'note', ch: 2, note: 48, vel: 100 })
  assert.deepEqual(mapLightEvent('note-ch4', { pitch: 60, hand: 'right' }), { type: 'note', ch: 3, note: 60, vel: 100 })

  // Finger-based channels (0-indexed): left 1..5 -> ch 1..5, right 1..5 -> ch 6..10, unknown -> 11 / 12
  assert.deepEqual(mapLightEvent('finger-channels', { pitch: 48, hand: 'left', finger: 1 }), { type: 'note', ch: 1, note: 48, vel: 100 })
  assert.deepEqual(mapLightEvent('finger-channels', { pitch: 52, hand: 'left', finger: 5 }), { type: 'note', ch: 5, note: 52, vel: 100 })
  assert.deepEqual(mapLightEvent('finger-channels', { pitch: 50, hand: 'left' }), { type: 'note', ch: 11, note: 50, vel: 100 })
  assert.deepEqual(mapLightEvent('finger-channels', { pitch: 60, hand: 'right', finger: 1 }), { type: 'note', ch: 6, note: 60, vel: 100 })
  assert.deepEqual(mapLightEvent('finger-channels', { pitch: 67, hand: 'right', finger: 5 }), { type: 'note', ch: 10, note: 67, vel: 100 })
  assert.deepEqual(mapLightEvent('finger-channels', { pitch: 64, hand: 'right' }), { type: 'note', ch: 12, note: 64, vel: 100 })

  // Poly aftertouch Ch 3 with -3 semitone offset
  assert.deepEqual(mapLightEvent('aftertouch-ch3-off3', { pitch: 60, hand: 'right' }), { type: 'aftertouch', ch: 2, note: 57, vel: 100 })
  assert.equal(mapLightEvent('aftertouch-ch3-off3', { pitch: 2, hand: 'left' }), null)
})

test('createMidiLights diffs updates and clears lit keys on mode switch or clear', async () => {
  const { createMidiLights } = await load()
  const sent = []
  const port = { send: (bytes) => sent.push(bytes) }
  const ctrl = createMidiLights()
  ctrl.setPort(port)
  ctrl.setMode('split-ch1-2')

  ctrl.update([{ pitch: 60, hand: 'right' }, { pitch: 48, hand: 'left' }])
  assert.deepEqual(sent, [
    [0x90, 60, 100],
    [0x91, 48, 100]
  ])

  sent.length = 0
  ctrl.update([{ pitch: 60, hand: 'right' }, { pitch: 48, hand: 'left' }])
  assert.deepEqual(sent, [])

  ctrl.update([{ pitch: 60, hand: 'right' }, { pitch: 55, hand: 'left' }])
  assert.deepEqual(sent, [
    [0x81, 48, 0],
    [0x91, 55, 100]
  ])

  sent.length = 0
  ctrl.setMode('aftertouch-ch3-off3')
  assert.deepEqual(sent, [
    [0x80, 60, 0],
    [0x81, 55, 0]
  ])
  assert.equal(ctrl.state().litCount, 0)

  sent.length = 0
  ctrl.update([{ pitch: 60, hand: 'right' }])
  assert.deepEqual(sent, [[0xA2, 57, 100]])
  sent.length = 0
  ctrl.clear()
  assert.deepEqual(sent, [[0xA2, 57, 0]])
})

test('runLightProbeStep lights test chord and always clears after hold', async () => {
  const { runLightProbeStep } = await load()
  const sent = []
  const port = { send: (bytes) => sent.push(bytes) }
  const res = await runLightProbeStep(port, 'aftertouch-ch3-off3', {
    holdMs: 1,
    sleep: async () => {}
  })
  assert.equal(res.ok, true)
  assert.equal(res.sent, 6)
  assert.deepEqual(sent.slice(0, 3), [[0xA2, 57, 100], [0xA2, 61, 100], [0xA2, 64, 100]])
  assert.deepEqual(sent.slice(3), [[0xA2, 57, 0], [0xA2, 61, 0], [0xA2, 64, 0]])
})

test('resolveLightPort picks the right port and never shares one with another light path', async () => {
  const { resolveLightPort } = await load()
  const kb = { id: 'kb', name: 'Keyboard', state: 'connected' }
  const strip = { id: 'strip', name: 'Strip', state: 'connected' }
  const gone = { id: 'gone', name: 'Gone', state: 'disconnected' }
  const outputs = [kb, strip, gone]
  // off: nothing
  assert.equal(resolveLightPort({ mode: 'off', portId: 'strip', outputs, keyboardOutput: kb, owned: [] }), null)
  assert.equal(resolveLightPort({ mode: 'bogus', portId: '', outputs, keyboardOutput: kb, owned: [] }), null)
  // same as keyboard
  assert.equal(resolveLightPort({ mode: 'note-ch1', portId: '', outputs, keyboardOutput: kb, owned: [] }), kb)
  assert.equal(resolveLightPort({ mode: 'note-ch1', portId: '', outputs, keyboardOutput: null, owned: [] }), null)
  // the keyboard port is owned by full colour or key-light keyboard code: refused
  assert.equal(resolveLightPort({ mode: 'note-ch1', portId: '', outputs, keyboardOutput: kb, owned: [kb] }), null)
  assert.equal(resolveLightPort({ mode: 'note-ch1', portId: 'kb', outputs, keyboardOutput: kb, owned: [kb] }), null)
  // a different, explicitly chosen port is allowed while the keyboard stays owned
  assert.equal(resolveLightPort({ mode: 'finger-channels', portId: 'strip', outputs, keyboardOutput: kb, owned: [kb] }), strip)
  // a chosen port that is unplugged or unknown: nothing, and no silent fall back to the keyboard
  assert.equal(resolveLightPort({ mode: 'note-ch1', portId: 'gone', outputs, keyboardOutput: kb, owned: [] }), null)
  assert.equal(resolveLightPort({ mode: 'note-ch1', portId: 'nope', outputs, keyboardOutput: kb, owned: [] }), null)
  assert.equal(resolveLightPort(), null)
})

test('the Channel 4 probe lights a left-hand key (channel 3) and right-hand keys (channel 4)', async () => {
  const { runLightProbeStep, LIGHT_PROBES } = await load()
  assert.deepEqual(LIGHT_PROBES.find((p) => p.id === 'note-ch4').notes, [48, 60, 64])
  const sent = []
  await runLightProbeStep({ send: (b) => sent.push(b.slice()) }, 'note-ch4', { sleep: () => Promise.resolve() })
  const ons = sent.filter((b) => (b[0] & 0xf0) === 0x90)
  assert.deepEqual(ons.map((b) => [b[0] & 0x0f, b[1]]), [[2, 48], [3, 60], [3, 64]], 'channel 3 for the left hand, channel 4 for the right')
})

test('runLightProbeStep leaves no key lit and a stopped wait ends early', async () => {
  const { runLightProbeStep, LIGHT_PROBES } = await load()
  for (const probe of LIGHT_PROBES) {
    const sent = []
    const port = { send: (b) => sent.push(b.slice()) }
    const res = await runLightProbeStep(port, probe.id, { holdMs: 1, sleep: () => Promise.resolve() })
    assert.equal(res.ok, true)
    const on = sent.filter((b) => (b[0] & 0xf0) === 0x90 || ((b[0] & 0xf0) === 0xa0 && b[2] > 0)).length
    const off = sent.filter((b) => (b[0] & 0xf0) === 0x80 || ((b[0] & 0xf0) === 0xa0 && b[2] === 0)).length
    assert.equal(on, probe.notes.length, probe.id)
    assert.equal(off, on, probe.id + ' turns every light off')
  }
  // a sleep that throws still clears the keys (the dialog closing mid-test)
  const sent = []
  await assert.rejects(runLightProbeStep({ send: (b) => sent.push(b.slice()) }, 'note-ch1', { sleep: () => Promise.reject(new Error('stop')) }))
  assert.equal(sent.filter((b) => b[0] === 0x80).length, 3)
  assert.deepEqual(await runLightProbeStep(null, 'note-ch1'), { ok: false, probeId: 'note-ch1', sent: 0 })
})

test('a port that throws on send never stops the other keys from being let go, and the probe says it failed', async () => {
  const { runLightProbeStep, createMidiLights } = await load()
  const sent = []
  let n = 0
  const flaky = { send: (b) => { n++; if (n === 4) throw new Error('gone'); sent.push(b.slice()) } }   // the first note-off fails
  const res = await runLightProbeStep(flaky, 'note-ch1', { holdMs: 1, sleep: () => Promise.resolve() })
  assert.equal(res.ok, false)
  assert.equal(sent.filter((b) => b[0] === 0x80).length, 2, 'the other two keys were still let go')
  const ctrl = createMidiLights({})
  ctrl.setPort({ send() { throw new Error('gone') } }); ctrl.setMode('note-ch1')
  ctrl.update([{ pitch: 60 }])   // must not throw
  ctrl.clear()
  assert.equal(ctrl.state().litCount, 0)
})

test('finger guides use velocity 1 and one light per key, including the wizard', async () => {
  const { createMidiLights, runLightProbeStep } = await load()
  const sent = []
  const port = { send: bytes => sent.push(bytes) }
  const lights = createMidiLights()
  lights.setMode('finger-channels')
  lights.setPort(port)
  lights.update([{ pitch: 60, hand: 'left', finger: 1 }, { pitch: 60, hand: 'right', finger: 2 }])
  lights.update([{ pitch: 60, hand: 'right', finger: 2, vel: 127 }])
  lights.clear()
  assert.deepEqual(sent, [[0x91, 60, 1], [0x81, 60, 0]], 'release on original channel even if hand changes')
  sent.length = 0
  await runLightProbeStep(port, 'finger-channels', { sleep: async () => {} })
  assert.deepEqual(sent, [[0x91, 48, 1], [0x97, 60, 1], [0x98, 64, 1], [0x81, 48, 0], [0x87, 60, 0], [0x88, 64, 0]])
  lights.setMode('note-ch1')
  lights.update([{ pitch: 60, vel: 79 }])
  assert.deepEqual(sent.at(-1), [0x90, 60, 79])
})

test('a refused note-on or release is retried and an old native reply cannot erase a new light', async () => {
  const { createMidiLights } = await load()
  const lights = createMidiLights()
  const chord = [{ pitch: 60 }]
  const sent = []
  let busy = true
  lights.setMode('note-ch1')
  lights.setPort({ send(bytes) { if (busy) throw Error('busy'); sent.push(bytes) } })
  lights.update(chord)
  assert.equal(lights.state().litCount, 0)
  busy = false
  lights.update(chord)
  busy = true
  lights.update([])
  busy = false
  lights.update([])
  assert.deepEqual(sent, [[0x90, 60, 100], [0x80, 60, 0]])
  const pending = []
  lights.setPort({ sendConfirmed(bytes) { return new Promise((resolve, reject) => pending.push({ bytes, resolve, reject })) } })
  lights.update(chord)
  pending[0].reject(Error('MIDI temporarily busy'))
  await new Promise(resolve => setImmediate(resolve))
  lights.update(chord)
  assert.equal(pending.length, 2)
  pending[1].resolve()
  lights.update([])
  lights.update(chord)
  pending[2].reject(Error('late release'))
  pending[3].resolve()
  await new Promise(resolve => setImmediate(resolve))
  lights.update(chord)
  assert.equal(pending.length, 4)
  lights.setPort({ send: bytes => sent.push(bytes) })
  lights.update(chord)
  pending[4].reject(Error('old device'))
  await new Promise(resolve => setImmediate(resolve))
  lights.update(chord)
  assert.equal(sent.length, 3)
})

test('a native failure during the last release fails the probe and cancel never sends stale offs', async () => {
  const { runLightProbeStep } = await load()
  const sent = []
  const port = { async sendConfirmed(bytes) { sent.push(bytes); if (sent.length === 6) throw Error('device unplugged') } }
  const result = await runLightProbeStep(port, 'note-ch1', { sleep: async () => {} })
  assert.equal(result.ok, false)
  assert.equal(sent.length, 6)
  let cancel
  const log = []
  const stopped = await runLightProbeStep({ send: bytes => log.push(bytes) }, 'note-ch1', {
    onStart: fn => { cancel = fn },
    sleep: async () => { cancel(); cancel() }
  })
  assert.equal(stopped.ok, false)
  assert.equal(log.length, 6, 'all off, exactly once')
})

test('Wait releases each finger chord in one batch, even with overlapping bass and no intervening frame', async () => {
  const { Player } = await import('../renderer/player.js')
  const { createMidiLights } = await load()
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../renderer/app.js'), 'utf8')
  const fn = (name, end) => src.slice(src.indexOf('function ' + name + '('), src.indexOf(end, src.indexOf('function ' + name + '(')))
  const ctx = { currentTime: 0 }
  const sent = []
  const midiLights = createMidiLights()
  midiLights.setPort({ send: bytes => sent.push(bytes) })
  midiLights.setMode('finger-channels')
  const song = { tempo: 120, duration: 5, notes: [
    { start: 0, dur: 4, pitch: 48, hand: 'left', finger: 1 },
    { start: 0, dur: .1, pitch: 60, hand: 'right', finger: 1 },
    { start: .25, dur: .2, pitch: 60, hand: 'right', finger: 2 },
    { start: .25, dur: .2, pitch: 64, hand: 'right', finger: 3 }
  ] }
  const env = { settings: { midiLightMode: 'finger-channels' }, song, screen: 'play', handGuideRun: null,
    freeplay: false, midiLightBusy: false, midiLights, tvJudged() {} }
  require('node:vm').runInNewContext(fn('midiLightNotes', 'function updateMidiLights') +
    fn('onJudgement', 'function demoContextBest'), env)
  const p = env.player = new Player({ getCtx: () => ctx, onJudgement: env.onJudgement })
  const frame = () => midiLights.update(env.midiLightNotes(p.tick()))
  p.windowKeys = 88
  p.load(song, 21)
  p.setMode('PRACTISE')
  frame()
  p.startArmed()
  p.noteOn(48)
  ctx.currentTime += .7
  frame()
  assert.deepEqual(sent, [[0x91, 48, 1], [0x96, 60, 1]], 'partial press keeps the whole guide chord')
  env.settings.midiLightMode = 'note-ch1'
  assert.deepEqual([...new Set(env.midiLightNotes(p.snapshot()).map(n => n.pitch))], [60], 'plain LEDs show remaining target')
  env.settings.midiLightMode = 'finger-channels'
  p.noteOn(60)
  assert.deepEqual(sent.slice(2), [[0x81, 48, 0], [0x86, 60, 0]], 'both releases precede the next frame')
  ctx.currentTime += .3
  frame()
  assert.deepEqual(sent.slice(4), [[0x97, 60, 1], [0x98, 64, 1]], 'no previous bass and a fresh channel for the shared pitch')
  p.noteOn(60)
  p.noteOn(64)
  frame()
  assert.equal(midiLights.state().litCount, 0)
  assert.deepEqual(sent.slice(6), [[0x87, 60, 0], [0x88, 64, 0]])
})

test('a changing timed finger chord releases pressed guides together before relighting the bass', async () => {
  const lights = (await load()).createMidiLights()
  const sent = []
  lights.setMode('finger-channels')
  lights.setPort({ send(bytes) { sent.push(bytes) } })
  const bass = { pitch: 48, hand: 'left', finger: 1 }
  const short = { pitch: 60, hand: 'right', finger: 1 }
  lights.update([bass, short])
  lights.update([bass, short])
  lights.update([bass, { ...short, pitch: 64 }])
  lights.update([{ ...short, pitch: 64 }])
  lights.clear()
  assert.deepEqual(sent, [
    [0x91, 48, 1], [0x96, 60, 1], [0x81, 48, 0], [0x86, 60, 0],
    [0x91, 48, 1], [0x96, 64, 1], [0x81, 48, 0], [0x86, 64, 0],
    [0x96, 64, 1], [0x86, 64, 0]
  ])
})

test('overlapping rejected releases and relights retain the last successful send in either reply order', async () => {
  const { createMidiLights } = await load()
  for (const reversed of [true, false]) {
    const lights = createMidiLights()
    const pending = []
    lights.setMode('note-ch1')
    lights.setPort({ sendConfirmed(bytes) { return new Promise((resolve, reject) => pending.push({ bytes, resolve, reject })) } })
    lights.update([{ pitch: 60 }])
    pending[0].resolve()
    await Promise.resolve()
    lights.update([])
    lights.update([{ pitch: 60, vel: 80 }])
    for (const idx of reversed ? [2, 1] : [1, 2]) pending[idx].reject(Error('busy'))
    await new Promise(resolve => setImmediate(resolve))
    lights.update([])
    assert.deepEqual(pending[3]?.bytes, [0x80, 60, 0])
    pending[3].resolve()
  }
})

test('a partially rejected batch of finger releases is repaired before the next chord', async () => {
  const lights = (await load()).createMidiLights()
  const sent = []
  lights.setMode('finger-channels')
  lights.setPort({ send(bytes) { sent.push(bytes); return sent.length !== 4 } })
  lights.update([{ pitch: 48 }, { pitch: 60, hand: 'right', finger: 1 }])
  lights.update([])
  lights.update([{ pitch: 60, hand: 'right', finger: 2 }])
  assert.deepEqual(sent.slice(-3), [[0x80, 48, 0], [0x86, 60, 0], [0x97, 60, 1]])
  assert.equal(lights.state().litCount, 1)
})

test('cancelling while awaiting a native probe reply releases the wizard immediately', async () => {
  const { runLightProbeStep } = await load()
  let cancel
  const result = runLightProbeStep({ sendConfirmed() { return new Promise(() => {}) } }, 'note-ch1',
    { onStart(fn) { cancel = fn }, sleep: async () => {} })
  await new Promise(resolve => setImmediate(resolve))
  cancel()
  const done = await Promise.race([result, new Promise(resolve => setImmediate(() => resolve(null)))])
  assert.equal(done?.ok, false)
  assert.equal(done?.sent, 6)
})
