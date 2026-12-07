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
