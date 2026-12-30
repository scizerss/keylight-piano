const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

class Port extends EventTarget {
  constructor(id) { super(); this.id = id; this.name = id; this.state = 'connected'; this.messages = [] }
  send(data) { this.messages.push([...data]) }
  clear() {}
}

// Exercise the real asynchronous selection code. A busy keyboard must not
// freeze unrelated accessories or require Retry when a port opens late.
async function latePorts(source, controls, bindControls, choices) {
  const keys = new Port('keys'), lights = new Port('lights'), gesture = new Port('expression')
  const instrument = new Port('synth')
  const opened = []
  for (const p of [keys, lights]) {
    p.connection = 'closed'
    p.open = async () => { opened.push(p); throw new Error('port busy') }
  }
  const state = vm.createContext({
    ...require('./renderer-copy.cjs'),
    midi: { inputs: new Map([[keys.id, keys]]), outputs: new Map([[lights.id, lights]]) },
    performanceControls: controls, settings: {}, IS_WIN: false, IS_IOS: false, IS_NATIVE_HOST: false,
    midiInput: null, midiInput2: null, midiRowInput: null, midiOutput: null, midiOutput2: null,
    keyboardPorts: () => [keys], midiLightOutputs: () => [lights], keyboardChoice() {}, normalizeChoice() {},
    pickPorts: () => ({ input: keys, output: lights }), status() {}, recordDiagnosticFailure() {},
    syncMidiLights() {}, syncKeyboardChoice() {}, fillKbPorts() {}, setTimeout, clearTimeout,
    applyMidiPorts({ input, output }) {
      state.midiInput = input
      state.midiOutput = output
      vm.runInContext(bindControls, state)
    }
  })
  vm.runInContext(source.slice(source.indexOf('const rowPorts = '), source.indexOf('let freeplay = ')), state)
  vm.runInContext(source.slice(source.indexOf('let midiState ='), source.indexOf('function applyMidiPorts(')), state)
  state.bindMidiPorts()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(opened, [keys, lights])
  state.midi.inputs.set(gesture.id, gesture)
  state.midi.outputs.set(instrument.id, instrument)
  state.bindMidiPorts()
  assert.deepEqual(choices('gestureInput'), ['', gesture.id], 'new gesture while waiting for Retry')
  assert.deepEqual(choices('instrumentOutput'), ['', instrument.id], 'new instrument while waiting for Retry')
  keys.connection = 'open'
  state.bindMidiPorts()
  assert.equal(state.midiInput, keys, 'the input can recover while its lights are still down')
  assert.equal(state.midiOutput, null)
  lights.connection = 'open'
  state.bindMidiPorts()
  assert.equal(state.midiOutput, lights, 'an output that opens late is used without Retry')
  assert.equal(vm.runInContext('midiOpenFailure || midiOutputFailure', state), null)
  assert.deepEqual(opened, [keys, lights], 'no repeated open during state changes')
}

async function main() {
  // Only the DOM and MIDI wire are faked; use the shipped controls and output controller.
  const elements = new Map()
  global.document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { value: '', replaceChildren(...options) { this.options = options } })
      return elements.get(id)
    },
    createElement: () => ({})
  }
  global.window = new EventTarget()
  const { mountPerformanceControls } = await import('../renderer/performance-controls.js')
  const controls = mountPerformanceControls(() => {})
  const instrument = new Port('instrument'), lighting = new Port('lighting')
  controls.updateMidi({ inputs: new Map(), outputs: new Map([[instrument.id, instrument], [lighting.id, lighting]]) }, [], [lighting])
  elements.get('instrumentOutput').value = instrument.id
  elements.get('instrumentOutput').onchange()

  const source = readFileSync(require.resolve('../renderer/app.js'), 'utf8')
  // Both links of a joined keyboard must stay out of gesture and instrument choices.
  const ins = ['in-A', 'in-B', 'expression'].map(id => new Port(id))
  const outs = [new Port('out-A'), new Port('out-B'), instrument]
  const row = { id: 'joined' }
  const map = ports => new Map(ports.map(port => [port.id, port]))
  const apply = source.slice(source.indexOf('function applyMidiPorts('), source.indexOf('async function initMidi()'))
  assert.ok(apply.includes('syncMidiChoices()'))
  const bindControls = source.slice(source.indexOf('function syncMidiChoices()'), source.indexOf('function applyMidiPorts(')) + '\nsyncMidiChoices()'
  assert.ok(bindControls.includes('performanceControls'))
  const routing = {
    performanceControls: controls, midi: { inputs: map(ins), outputs: map(outs) }, syncMidiLights() {}, syncKeyboardChoice() {},
    midiInput: ins[0], midiRowInput: ins[1], midiInput2: null, midiOutput: row, midiOutput2: null,
    midiOpening: null, midiOpenFailure: null, midiOutputFailure: null,
    portsBehind: port => port === row ? outs.slice(0, 2) : port ? [port] : []
  }
  vm.runInNewContext(bindControls, routing)
  const choices = id => elements.get(id).options.map(option => option.value)
  assert.deepEqual(choices('gestureInput'), ['', 'expression'])
  assert.deepEqual(choices('instrumentOutput'), ['', 'instrument'])
  const selected = { input: ins[0], input2: null, rowInput: ins[1], output: row, output2: null }
  // Keep the entire selection reserved if a link is opening, timed out or
  // rejected. A rejected secondary output is no longer in the usable row.
  for (const [phase, active] of [
    ['midiOpening', { midiInput: null, midiRowInput: null, midiOutput: null }],
    ['midiOpenFailure', { midiInput: ins[0], midiRowInput: null, midiOutput: outs[0] }],
    ['midiOutputFailure', { midiInput: ins[0], midiRowInput: ins[1], midiOutput: outs[0] }]
  ]) {
    for (const selection of [selected, { ...selected, input2: ins[1], rowInput: null, output: outs[0], output2: outs[1] }]) {
      vm.runInNewContext(bindControls, { ...routing, ...active, [phase]: { ...selection, failed: [outs[1]] } })
      assert.deepEqual(choices('gestureInput'), ['', 'expression'], phase + ' keyboard inputs stay reserved')
      assert.deepEqual(choices('instrumentOutput'), ['', 'instrument'], phase + ' lighting outputs stay reserved')
    }
  }
  vm.runInNewContext(bindControls, { ...routing, midiInput: null, midiRowInput: null, midiOutput: null })
  assert.deepEqual(choices('gestureInput'), ['', 'in-A', 'in-B', 'expression'], 'ports released after deselection')
  assert.deepEqual(choices('instrumentOutput'), ['', 'out-A', 'out-B', 'instrument'])
  vm.runInNewContext(bindControls, { ...routing })
  // Execute the actual dispatchers without booting the renderer, audio or hardware.
  const single = source.slice(source.indexOf('function handleMidiMessage('), source.indexOf('function handleNoteOn('))
  const paired = source.slice(source.indexOf('const pair = '), source.indexOf('// With a light service,'))
  const local = { notes: [], sustain: [], pressure: [], silenced: [] }
  const context = vm.createContext({
    ...require('./renderer-copy.cjs'),
    performanceControls: controls, settings: { expression: true, bendRange: 48 }, IS_NATIVE_HOST: false,
    setup: { open: false }, rawLogged: 0, base: 48, kbBase: () => context.base,
    saveSettings() {}, midiInput: { id: 'left' }, midiInput2: { id: 'right' },
    mpeFor: () => ({ feed() {}, bendRangeFor: () => null }),   // no keyboard announces anything here
    routeToJam: () => false, jamUi: null,   // the Jam screen is not showing in this slice
    handleNoteOn: (...args) => local.notes.push(['on', ...args]),
    handleNoteOff: (...args) => local.notes.push(['off', ...args]),
    setPolyPressure: (...args) => local.pressure.push(args),
    setSustain: (down) => local.sustain.push(down),
    stopAll: (ch) => local.silenced.push(ch),
    logMidi() {}, logExpr() {}, logRaw() {}, setBend() {}, setPressure() {}, setSlide() {},
    console: { log() {} }
  })
  vm.runInContext(single + paired, context, { filename: 'renderer/app.js (production MIDI dispatch)' })
  const send = (slot, data) => context.pairMessage(slot, new Uint8Array(data))
  const take = () => instrument.messages.splice(0)
  try {
    send(0, [0x92, 50, 100]); send(1, [0x95, 50, 90])
    assert.deepEqual(take(), [[0x92, 50, 100], [0x95, 74, 90]], 'D2: mapped paired notes reach selected output exactly once on original MIDI channels')
    assert.deepEqual(local.notes, [['on', 50, 100, 2], ['on', 74, 90, 21]], 'internal channels retain slot separation')

    context.base = 60
    send(0, [0xA2, 50, 70]); send(1, [0xA5, 50, 80])
    send(0, [0x82, 50, 45]); send(1, [0x95, 50, 0])
    send(0, [0x82, 50, 0]); send(1, [0xA5, 50, 99])
    assert.deepEqual(take(), [[0xA2, 50, 70], [0xA5, 74, 80], [0x82, 50, 45], [0x95, 74, 0]], 'pressure and both release encodings use stored pitches after the row moves; orphan events are silent')

    context.settings.expression = false
    send(1, [0x93, 52, 88]); send(1, [0xA3, 52, 66]); send(1, [0x83, 52, 0])
    assert.deepEqual(take(), [[0x93, 88, 88], [0xA3, 88, 66], [0x83, 88, 0]], 'external pressure is independent of the internal expression setting')

    send(0, [0x91, 55, 100]); send(0, [0x96, 55, 80]); send(1, [0x91, 55, 90])
    send(0, [0xB1, 123, 0]); send(0, [0xB6, 120, 0]); send(1, [0x81, 55, 30])
    assert.deepEqual(local.silenced, [6], 'only CC120 silences sustained voices, scoped to its own channel')
    assert.deepEqual(take(), [[0x91, 67, 100], [0x96, 67, 80], [0x91, 91, 90], [0x81, 67, 0], [0x86, 67, 0], [0x81, 91, 30]], 'all-off releases mapped notes on their channels without killing the other device')

    const pedalFrame = (value) => Array.from({ length: 16 }, (_, ch) => [0xB0 | ch, 64, value])
    send(0, [0xB2, 64, 100]); send(1, [0xB5, 64, 127])
    send(0, [0xB2, 64, 0]); send(1, [0xB5, 64, 90]); send(1, [0xB5, 64, 0])
    assert.deepEqual(take(), [...pedalFrame(127), ...pedalFrame(0)], 'combined pedal transitions reach every performance channel once, even when pedals use different channels')
    assert.equal(local.sustain.at(-1), false)

    send(1, [0xE5, 12, 65]); send(0, [0xD2, 70]); send(0, [0xC2, 4]); send(1, [0xB5, 74, 80])
    send(0, [0xF0, 1, 0xF7])
    assert.deepEqual(take(), [[0xE5, 12, 65], [0xD2, 70], [0xC2, 4], [0xB5, 74, 80]], 'fallback voice messages forward once; SysEx stays off performance output')
    assert.deepEqual(lighting.messages, [], 'performance does not reach lighting output')
    await latePorts(source, controls, bindControls, choices)
    console.log('Late MIDI connections: accessory changes and independent input/output recovery PASS')
    console.log('Paired MIDI: production dispatch, mapped notes/releases/pressure, channel-safe all-off and combined sustain PASS (fake wire only)')
  } finally {
    controls.stop()
    delete global.document
    delete global.window
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1 })
