// Run with node scripts/test-ios-midi.js. The JS side of the iPhone/iPad app against a fake host (the Swift host speaks the
// Android JSON RPC; see ios/Keylight/BridgeMessage.swift and MidiBridge.swift, tested by xcodebuild test).
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const load = (file) => import(pathToFileURL(path.join(__dirname, '..', 'renderer', file)).href)

const ports = [{ id: '0123456789ab:input', type: 'input', name: 'Piano', portName: 'Piano', transport: 'usb', manufacturer: 'Test', version: '' },
  { id: 'ba9876543210:output', type: 'output', name: 'Piano', portName: 'Piano', transport: 'usb', manufacturer: 'Test', version: '' }]
const log = []
let respond = (message) => (message.op === 'list' ? ports : true)
globalThis.KeylightNative = { postMessage(raw) {
  const message = JSON.parse(raw)
  log.push(message)
  queueMicrotask(() => {
    try { globalThis.__keylightNativeReceive({ id: message.id, result: respond(message) }) }
    catch (error) { globalThis.__keylightNativeReceive({ id: message.id, error: error.message }) }
  })
} }

async function main() {
  const realError = console.error; console.error = () => {}   // the adapter logs host errors; expected here
  const ios = await load('ios-midi.js')
  const android = await load('android-midi.js')
  assert.equal(ios.requestMIDIAccess, android.requestMIDIAccess, 'one adapter, one bridge')
  const access = await ios.requestMIDIAccess()
  assert.deepEqual([...access.inputs.keys()], [ports[0].id]); assert.deepEqual([...access.outputs.keys()], [ports[1].id])
  const input = access.inputs.get(ports[0].id), output = access.outputs.get(ports[1].id)

  // requests carry the exact shape the Swift validator accepts
  const seen = []
  input.onmidimessage = (event) => seen.push([...event.data])
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(log.at(-1), { id: log.at(-1).id, op: 'open', port: ports[0].id })
  globalThis.__keylightNativeReceive({ kind: 'data', port: input.id, bytes: [0x90, 60] })
  globalThis.__keylightNativeReceive({ kind: 'data', port: input.id, bytes: [100, 61, 0, 0xf0, 1, 2] })
  globalThis.__keylightNativeReceive({ kind: 'data', port: input.id, bytes: [3, 0xf7, 0xf8] })
  assert.deepEqual(seen, [[0x90, 60, 100], [0x90, 61, 0], [0xf0, 1, 2, 3, 0xf7], [0xf8]])
  output.send([0x90, 64, 100], performance.now() + 20)
  await new Promise((resolve) => setTimeout(resolve, 0))
  const sent = log.at(-1)
  assert.deepEqual(Object.keys(sent).sort(), ['bytes', 'delay', 'id', 'op', 'port']); assert.equal(sent.op, 'send'); assert.deepEqual(sent.bytes, [0x90, 64, 100]); assert.ok(sent.delay >= 0 && sent.delay <= 20)
  for (const op of log) assert.match(op.port ?? 'x:input', /^[0-9a-f]{12}:(input|output)$|^x:input$/)
  // validation on this side too
  assert.throws(() => output.send([]), TypeError); assert.throws(() => output.send([256]), TypeError); assert.throws(() => output.send([1.5]), TypeError)
  assert.throws(() => output.send(new Array(65537).fill(1)), TypeError); assert.throws(() => output.send([1], NaN), TypeError)
  assert.throws(() => input.send([1]), { name: 'InvalidStateError' })
  // a host error rejects, and the page hears it as an error event
  let failed
  access.onerror = (error) => { failed = error }
  respond = () => { throw new Error('MIDI device disconnected') }
  output.send([0x90, 1, 1]); await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(failed.message, 'MIDI device disconnected')
  respond = (message) => (message.op === 'list' ? ports : true)
  // native error event
  failed = null
  globalThis.__keylightNativeReceive({ kind: 'error', error: 'MIDI input overflowed; 3 messages dropped' })
  assert.match(failed.message, /overflowed/)
  // hot-plug: a keyboard appears, then everything goes
  const changes = []
  access.onstatechange = (event) => changes.push([event.port.id, event.port.state])
  const added = { id: 'aaaaaaaaaaaa:input', type: 'input', name: 'Bluetooth keyboard', transport: 'ble', manufacturer: '', version: '' }
  globalThis.__keylightNativeReceive({ kind: 'ports', ports: [...ports, added] })
  assert.ok(access.inputs.has(added.id)); assert.ok(changes.some(([id]) => id === added.id))
  globalThis.__keylightNativeReceive({ kind: 'ports', ports: [] })
  assert.equal(access.inputs.size + access.outputs.size, 0); assert.equal(input.state, 'disconnected')
  assert.throws(() => output.send([0x90, 1, 1]), { name: 'InvalidStateError' })
  globalThis.__keylightNativeReceive({ kind: 'ports', ports })
  assert.equal(access.inputs.get(ports[0].id).state, 'connected')
  const reconnected = access.inputs.get(ports[0].id)
  respond = () => { throw new Error('Could not open the MIDI input') }
  const beforeOpen = log.length
  const opens = [reconnected.open(), reconnected.open()]
  assert.equal(reconnected.connection, 'closed', 'an open request alone does not mark the port open')
  const results = await Promise.allSettled(opens)
  assert.ok(results.every((result) => result.status === 'rejected'))
  assert.equal(log.length - beforeOpen, 1, 'concurrent opens send one request')
  assert.equal(reconnected.connection, 'closed')
  respond = () => true
  await reconnected.open()
  assert.equal(reconnected.connection, 'open', 'retry can succeed after the host rejects an open')
  // events of other bridge consumers (audio) are ignored by the MIDI adapter and reach subscribers
  const heard = []
  const stop = ios.onNativeEvent((event) => heard.push(event.kind))
  globalThis.__keylightNativeReceive({ kind: 'audio', state: 'resume' }); stop()
  assert.ok(heard.includes('audio'))
  // pairing sheet request
  assert.equal(ios.pairBluetooth, undefined, 'the retired native sheet cannot be invoked from the MIDI adapter')
  console.error = realError
  console.log('iOS MIDI: shared adapter, request shapes, stream parsing, send validation, errors, hotplug and pairing passed')
}

async function selection() {
  const fs = require('node:fs')
  const vm = require('node:vm')
  const source = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8')
  const bound = [], failures = [], notices = []
  let complete, fail, opens = 0
  const port = {
    name: 'Piano', connection: 'closed',
    open() {
      opens++
      return new Promise((resolve, reject) => {
        complete = () => { port.connection = 'open'; resolve() }
        fail = reject
      })
    }
  }
  let selected = port
  const context = vm.createContext({
    ...require('./renderer-copy.cjs'),
    midi: { inputs: new Map([['keys', port], ['pedal', { id: 'pedal', name: 'Airwave Pedal' }]]), outputs: new Map() }, midiInput: null, midiInput2: null,
    airwavePort: (await load('airwave.js')).airwavePort,
    performanceControls: null, settings: { kbPort: '', kbChoice: '' }, normalizeChoice: (c) => c || '', IS_IOS: true, IS_WIN: false, IS_NATIVE_HOST: true,
    pickPorts: (inputs) => {
      assert.equal(inputs.length, 1, 'a pedal is not offered as a piano')
      assert.equal(inputs[0], port)
      return { input: selected, output: null }
    },
    partyBound: () => false, syncPartyLights() {},   // key-light keyboards (party-lights.js): not in play here
    applyMidiPorts: ({ input }) => { context.midiInput = input; bound.push(input?.name) },
    syncMidiLights() {}, syncKeyboardChoice() {}, fillKbPorts() {},
    recordDiagnosticFailure: (...args) => failures.push(args), status: (...args) => notices.push(args)
  })
  vm.runInContext(source.slice(source.indexOf('const rowPorts = '), source.indexOf('let freeplay = ')), context)
  vm.runInContext(source.slice(source.indexOf('const keyboardPorts = '), source.indexOf('function fillKbPorts()')), context)
  vm.runInContext(source.slice(source.indexOf('function midiLightOutputs()'), source.indexOf('function midiLightKeyboardOutput()')), context)
  vm.runInContext(source.slice(source.indexOf('let midiState ='), source.indexOf('function applyMidiPorts(')), context)
  const state = () => context.midiConnectionStatus()
  const settle = () => new Promise((resolve) => setImmediate(resolve))
  context.bindMidiPorts()
  assert.equal(state(), 'Connecting...')
  assert.equal(context.midiInput, null)
  context.bindMidiPorts()
  assert.equal(opens, 1, 'statechange during open does not start another attempt')
  fail(new Error('Native open failed'))
  await settle()
  assert.equal(state(), 'Could not connect to Piano. Try again.')
  assert.equal(failures[0][1], 'Open Piano')
  context.bindMidiPorts()
  assert.equal(opens, 1, 'unrelated statechange does not retry a failed open')
  notices[0][1].run()
  assert.equal(state(), 'Connecting...')
  complete()
  await settle()
  assert.equal(state(), 'Keyboard connected')
  assert.deepEqual(bound, [undefined, undefined, undefined, 'Piano'])

  port.connection = 'closed'
  context.bindMidiPorts()
  selected = null
  context.bindMidiPorts()
  complete()
  await settle()
  assert.equal(context.midiInput, null, 'a late acknowledgement cannot bind a disconnected selection')
}

async function exports() {
  const { exportBlob, safeName } = await load('ios-export.js')
  const { pageHeld } = await load('page-hold.js')
  assert.equal(pageHeld(), false)
  const transfers = new Map(), saved = []
  respond = (message) => {
    switch (message.op) {
      case 'exportBegin': assert.match(message.name, /^[A-Za-z0-9][A-Za-z0-9._ -]{0,127}$/); assert.match(message.mime, /^[a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*$/); transfers.set(String(message.id), { ...message, chunks: [] }); return String(message.id)
      case 'exportChunk': { assert.equal(pageHeld(), true); const bytes = Buffer.from(message.data, 'base64'); assert.ok(bytes.length <= 32768); transfers.get(message.token).chunks.push(bytes); return true }
      case 'exportFinish': { const t = transfers.get(message.token); saved.push({ name: t.name, mime: t.mime, bytes: Buffer.concat(t.chunks) }); return true }
      default: return true
    }
  }
  const bytes = Uint8Array.from({ length: 70001 }, (_, i) => i % 256)
  await exportBlob(new Blob([bytes], { type: 'video/mp4;codecs=avc1' }), 'Take: Für Elise.mp4')
  assert.equal(saved[0].name, 'Take- Fur Elise.mp4'); assert.equal(saved[0].mime, 'video/mp4'); assert.deepEqual(saved[0].bytes, Buffer.from(bytes))
  await exportBlob(new Blob(['x']), 'a.bin'); assert.equal(saved[1].mime, 'application/octet-stream')
  for (const hostile of ['../../etc/passwd', '.hidden', '', '///', 'a..b', 'é']) assert.match(safeName(hostile), /^[A-Za-z0-9][A-Za-z0-9._ -]*$/, hostile)
  assert.ok(!safeName('a..b').includes('..'))
  await assert.rejects(exportBlob({ size: 256 * 1024 * 1024 + 1, type: '' }, 'big.mp4'), RangeError)
  respond = (message) => { if (message.op === 'exportChunk') throw new Error('Invalid export data'); return message.op === 'exportBegin' ? 'tokentoken' : true }
  const before = log.length
  await assert.rejects(exportBlob(new Blob(['x']), 'a.bin'), /Invalid export data/)
  assert.equal(log.at(-1).op, 'exportAbort'); assert.ok(log.length > before)
  assert.equal(pageHeld(), false, 'aborting an iOS export releases the page')
  respond = (message) => (message.op === 'list' ? ports : true)
  console.log('iOS export: chunked delivery, name and MIME tidying, size limit and abort on failure passed')
}

async function pairing() {
  const { mountPairing } = await load('ios-ble.js')
  class Node { constructor(tag) { this.tag = tag; this.kids = []; this.attrs = {}; this.classes = new Set(); this.className = '' }
    setAttribute(k, v) { this.attrs[k] = v; if (k === 'id') this.id = v }
    append(...k) { this.kids.push(...k) }
    get classList() { return { toggle: (c, on) => (on ? this.classes.add(c) : this.classes.delete(c)), contains: (c) => this.classes.has(c) || this.className.split(' ').includes(c) } }
    insertAdjacentElement(where, el) { this.inserted = (this.inserted || []).concat([[where, el]]) } }
  globalThis.MutationObserver = class { observe() {} }
  const anchor = new Node('p'); anchor.id = 'kbHelp'; anchor.classes.add('hidden')
  const doc = { createElement: (t) => new Node(t), getElementById: (id) => (id === 'kbHelp' ? anchor : null) }
  const notes = []
  const mounted = mountPairing({ host: { request: (op) => { notes.push(op); return Promise.resolve(false) } }, notify: (m) => notes.push(m), doc })
  assert.deepEqual(anchor.inserted.map(([w]) => w), ['beforebegin', 'afterend'])
  assert.equal(mounted.hint.classes.has('hidden'), true)
  anchor.classes.delete('hidden'); await mounted.pair()
  assert.deepEqual(notes, ['Open Settings and choose Connect a Bluetooth keyboard to scan again.'])
  console.log('iOS pairing: unavailable picker gives a recovery path without opening a native sheet')
}

// The Bluetooth keyboard API (ios-ble.js) against a fake iOS host: request shapes, event checking, the connect-screen handoff.
async function ble() {
  const b = await load('ios-ble.js')
  assert.equal(b.bleAvailable(), false, 'not the iOS host without webkit message handlers')
  globalThis.webkit = { messageHandlers: { keylight: {} } }
  assert.equal(b.bleAvailable(), true)
  const id = '6F1C2A3B-4D5E-4F60-8172-93A4B5C6D7E8'
  respond = (message) => (message.op === 'bleConnect' ? message.device === id : message.op === 'bleList' ? { bluetooth: 'on', devices: [{ id, name: 'LUMI Keys 1', rssi: -60, state: 'connected', known: true }] } : true)
  b.bleScan(true); await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(log.at(-1), { id: log.at(-1).id, op: 'bleScan', on: true })
  assert.equal(await b.bleConnect(id), true); assert.deepEqual(log.at(-1), { id: log.at(-1).id, op: 'bleConnect', device: id })
  const before = log.length
  assert.equal(await b.bleConnect('../x'), false); assert.equal(await b.bleConnect(id.toLowerCase()), false); assert.equal(log.length, before, 'bad ids never reach the host')
  await b.bleForget(id); assert.equal(log.at(-1).op, 'bleForget')
  assert.deepEqual((await b.bleList()).devices[0], { id, name: 'LUMI Keys 1', rssi: -60, state: 'connected', known: true })
  const events = []
  const off = b.onBle((ev) => events.push(ev))
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(events.map((e) => e.type), ['state', 'devices'], 'the latest state is replayed to a new listener')
  events.length = 0
  globalThis.__keylightNativeReceive({ kind: 'bleState', bluetooth: 'off' })
  globalThis.__keylightNativeReceive({ kind: 'bleState', bluetooth: 'maybe' })
  globalThis.__keylightNativeReceive({ kind: 'bleDevices', devices: [{ id, name: 'LUMI Keys 2', rssi: null, state: 'reconnecting', known: true }, { id: 'bad', state: 'found' }, { id, state: 'weird' }] })
  assert.deepEqual(events, [{ type: 'state', bluetooth: 'off' }, { type: 'devices', devices: [{ id, name: 'LUMI Keys 2', rssi: null, state: 'reconnecting', known: true }] }])
  off(); globalThis.__keylightNativeReceive({ kind: 'bleState', bluetooth: 'on' }); assert.equal(events.length, 2)
  // the Settings button: a late acknowledgement still succeeds. No listener must never trigger a second pairing surface
  const win = new EventTarget()
  const host = { request: (op) => { log.push({ op }); return Promise.resolve(true) } }
  win.addEventListener('keylight:open-connect', (e) => e.preventDefault(), { once: true })
  let n = log.length
  assert.equal(await b.openConnect(host, () => {}, win), true); assert.equal(log.length, n)
  win.addEventListener('keylight:open-connect', (e) => setTimeout(() => e.detail.ack(), 100), { once: true })
  assert.equal(await b.openConnect(host, () => {}, win), true); assert.equal(log.length, n, 'a late ack within 300 ms still counts')
  const started = Date.now()
  const instructions = []
  assert.equal(await b.openConnect(host, (m) => instructions.push(m), win), false)
  assert.equal(log.length, n, 'no call to the removed system sheet')
  assert.match(instructions[0], /Settings.*scan again/)
  assert.ok(Date.now() - started >= 290)
  delete globalThis.webkit
  respond = (message) => (message.op === 'list' ? ports : true)
  console.log('iOS Bluetooth: scan/connect/forget/list requests, strict ids, checked events, connect screen without a system sheet')
}

// The Xcode build phase must put every renderer file (the 76 illustrated covers above all) into the app's web folder.
function bundle() {
  const fs = require('node:fs'), os = require('node:os'), { spawnSync } = require('node:child_process')
  const root = path.join(__dirname, '..')
  if (!fs.existsSync(path.join(root, 'ios', 'scripts', 'bundle-renderer.sh'))) { console.log('iOS bundle copy: skipped (the iOS project is kept in a private repository)'); return }
  const probe = spawnSync('sh', ['-c', 'command -v rsync && command -v perl'])
  if (probe.status !== 0) { console.log('iOS bundle copy: skipped (rsync or perl missing)'); return }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'kl-bundle-'))
  try {
    const run = spawnSync('bash', [path.join(root, 'ios', 'scripts', 'bundle-renderer.sh')], { env: { ...process.env, SRCROOT: path.join(root, 'ios'), TARGET_BUILD_DIR: out, UNLOCALIZED_RESOURCES_FOLDER_PATH: 'Keylight.app' }, encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    const web = path.join(out, 'Keylight.app', 'web', 'renderer')
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)).map((f) => path.join(e.name, f)) : [e.name]))
    // the camera is never used on iOS: the hand tracker's library and model are left out of the app (handtrack.js loads them only from the camera path)
    // the Source Serif 4 title font is the Mac and Windows face (New York is the system serif here), so it stays out too
    const cameraOnly = (f) => f.startsWith('vendor/mediapipe') || f.startsWith('vendor/onnxruntime-web') || f === path.join('models', 'hand_landmarker.task') || f.startsWith(path.join('fonts', 'SourceSerif4'))
    // donations are desktop only: their two modules stay out (support.css and device-support.js ship)
    const desktopOnly = (f) => f === 'support.js' || f === 'support-reminder.js'
    const wanted = walk(path.join(root, 'renderer')).filter((f) => !f.endsWith('.cjs') && path.basename(f) !== 'package.json' && path.basename(f) !== '.DS_Store' && !f.split(path.sep).some((p) => p.startsWith('.')) && !cameraOnly(f) && !desktopOnly(f))   // hidden files and folders are not bundled
    assert.ok(!fs.existsSync(path.join(web, 'vendor', 'mediapipe')) && !fs.existsSync(path.join(web, 'models', 'hand_landmarker.task')), 'the camera-only files stay out of the iOS bundle')
    assert.ok(!fs.existsSync(path.join(web, 'vendor', 'onnxruntime-web')), 'the desktop piano cover runtime stays out of the iOS bundle')
    assert.ok(!fs.readdirSync(path.join(web, 'fonts')).some((f) => f.startsWith('SourceSerif4')), 'the desktop title font and its licence stay out of the iOS bundle')
    const missing = wanted.filter((f) => !fs.existsSync(path.join(web, f)))
    assert.deepEqual(missing, [], 'files missing from the bundle')
    const covers = ['cover-art.js', 'cover-prints.js']      // covers are generated: the generator and the songs' prints ship instead of pictures
    for (const f of covers) assert.equal(fs.statSync(path.join(web, f)).size, fs.statSync(path.join(root, 'renderer', f)).size, f)
    assert.ok(!fs.existsSync(path.join(web, 'covers')), 'no cover pictures in the bundle')
    assert.ok(!walk(web).some((f) => f.endsWith('.cjs')), 'desktop-only files stay out')
    const page = fs.readFileSync(path.join(web, 'index.html'), 'utf8')
    assert.match(page, /ios-host\.js/)
    assert.match(page, /<html lang="en" class="studio ios">/, 'the page carries both classes: the Studio look and the iPhone/iPad shell')
    assert.deepEqual(page.match(/<link rel="stylesheet" href="[^"]*"/g).slice(-1), ['<link rel="stylesheet" href="studio.css"'], 'studio.css is the last stylesheet, as ios.css was')
    assert.ok(!/ios\.css/.test(page) && !fs.existsSync(path.join(web, 'ios.css')), 'no ios.css in the bundle')
    for (const f of ['support.js', 'support-reminder.js']) assert.ok(!fs.existsSync(path.join(web, f)), `${f} stays out of the iOS bundle`)
    for (const f of ['support.css', 'device-support.js', 'device-support.css']) assert.ok(fs.existsSync(path.join(web, f)), `${f} is in the iOS bundle`)
    assert.doesNotMatch(page, /desktop-support:|ko-fi|donat|data-support|supportReminder|supportDialog|support-card|home-support|aboutSupport|support(-reminder)?\.js/i, 'no donation entry point in the iOS page')
    for (const kept of ['href="support.css"', 'id="deviceDialog"', 'id="diagnosticsDialog"', 'data-go="achievements"', 'id="setHelp"', 'id="aboutShortcuts"', 'src="start.js"']) assert.ok(page.includes(kept), `${kept} stays in the iOS page`)
    const start = fs.readFileSync(path.join(web, 'start.js'), 'utf8')
    for (const module of ['motion.js', 'app.js']) {
      assert.ok(fs.statSync(path.join(web, module)).size > 0 && start.includes(`import('./${module}')`), module + ' is bundled and loaded')
    }
    const policy = fs.readFileSync(path.join(web, 'host-policy.js'), 'utf8')
    assert.ok(policy.includes('const DESKTOP_SUPPORT = new Set([])') && !/ko-fi/i.test(policy), 'the iOS host policy has no donation link')
    console.log(`iOS bundle copy: ${wanted.length} renderer files, ${covers.length} cover files, bootstrap added`)
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
}

main().then(selection).then(exports).then(pairing).then(ble).then(bundle).catch((error) => { console.error(error); process.exit(1) })
