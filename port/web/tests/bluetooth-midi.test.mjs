import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { detectPlatform } from '../../../renderer/platform.js'
import { createWebMidi } from '../../../renderer/web/midi.js'
import { createBleMidiDecoder, encodeBleMidi } from '../../../renderer/web/ble-midi-codec.js'
import { BLE_MIDI_SERVICE, BLE_MIDI_CHARACTERISTIC, openBleMidi } from '../../../renderer/web/bluetooth-midi.js'

const click = { isTrusted: true }
const packet = (...bytes) => Uint8Array.of(...bytes)
const midiData = events => events.map(event => [...event.data])
function deferred() {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

test('BLE framing, running status, real-time interleaving and timestamp wrap', () => {
  const decoder = createBleMidiDecoder()
  const padded = packet(0, 0xbf, 0xff, 0x91, 63, 121, 65, 90, 0x80, 0xf8, 0x80, 63, 0, 0)
  const messages = decoder.decode(new DataView(padded.buffer, 1, padded.length - 2), 420)
  assert.deepEqual(midiData(messages), [[0x91, 63, 121], [0x91, 65, 90], [0xf8], [0x91, 63, 0]])
  assert.deepEqual(messages.map(m => m.timestamp), [8191, 8191, 8192, 8192])
  assert.deepEqual(decoder.decode(packet(0x80, 0x81, 0xb1, 64, 127), 421).map(m => m.timestamp), [8193])
  assert.equal(decoder.decode(packet(0x80, 0x82, 63, 0), 422), null, 'running status resets at packet boundaries')
  const midMessage = decoder.decode(packet(0x80, 0x82, 0x90, 60, 0x83, 0xfa, 99))
  assert.deepEqual(midiData(midMessage), [[0xfa], [0x90, 60, 99]])
  assert.deepEqual(midMessage.map(m => m.timestamp), [3, 2])
  const mixed = decoder.decode(packet(0x80, 0x84, 0xc3, 42, 43, 0x85, 0xf2, 1, 2, 0x86, 0xd4, 9))
  assert.deepEqual(midiData(mixed), [[0xc3, 42], [0xc3, 43], [0xf2, 1, 2], [0xd4, 9]])
})

test('short, full-size and fragmented SysEx round trip with conservative MTU', () => {
  const decoder = createBleMidiDecoder()
  for (const length of [2, 17, 19, 20, 21, 73, 4096]) {
    const message = [0xf0, ...Array.from({ length: length - 2 }, (_, i) => i % 128), 0xf7]
    const packets = encodeBleMidi(message, 8191, 20)
    assert.ok(packets.every(bytes => bytes.length <= 20 && bytes.length > 1))
    if (length === 4096) assert.ok(packets.length > 200)
    assert.deepEqual(midiData(packets.flatMap(bytes => decoder.decode(bytes, 10))), [message])
  }
  assert.deepEqual(decoder.decode(packet(0x80, 0x80, 0xf0, 1), 20), [])
  const messages = decoder.decode(packet(0x80, 2, 0x81, 0xf8, 3, 0x82, 0xf7), 21)
  assert.deepEqual(midiData(messages), [[0xf8], [0xf0, 1, 2, 3, 0xf7]])
})

test('malformed frames are rejected without delivering a partial prefix or stale SysEx', () => {
  const decoder = createBleMidiDecoder()
  for (const malformed of [
    packet(0xc0, 0x81, 0x90, 60, 90), packet(0, 0x81, 0x90, 60, 90),
    packet(0x80, 0x81, 0x90, 60), packet(0x80, 0x81, 0xf4),
    packet(0x80, 0x81, 0xf7), packet(0x80, 0x81, 0x90, 60, 90, 0x82),
    packet(0x80, 0x81, 0x90, 60, 0xff), new Uint8Array(513)
  ]) assert.equal(decoder.decode(malformed), null)
  assert.deepEqual(decoder.decode(packet(0x80, 0x80, 0xf0, 1), 0), [])
  assert.equal(decoder.decode(packet(0x80, 1, 0x81, 0xf7), 2500), null)
  assert.deepEqual(decoder.decode(packet(0x80, 0x80, 0xf0, 1), 2501), [])
  decoder.reset()
  assert.equal(decoder.decode(packet(0x80, 1, 0x81, 0xf7), 2502), null)
  assert.deepEqual(decoder.decode(packet(0x80, 0x80, 0xf0), 2503), [])
  for (let i = 0; i < 9; i++) {
    const continuation = new Uint8Array(512)
    continuation[0] = 0x80
    const result = decoder.decode(continuation, 2504 + i)
    if (i === 8) assert.equal(result, null)
    else assert.deepEqual(result, [])
  }
  for (const invalid of [[], [0xf0], [0xf0, 0x80, 0xf7], [0x90, 60, 128], [0x90, 60], [0x80, 60.5, 50]]) {
    assert.throws(() => encodeBleMidi(invalid, 0), TypeError)
  }
})

function hardware({ writable = true } = {}) {
  const device = Object.assign(new EventTarget(), { name: 'Test BLE keyboard' })
  const characteristic = Object.assign(new EventTarget(), {
    properties: { notify: true, writeWithoutResponse: writable },
    async startNotifications() { return this }
  })
  const writes = []
  let writeCount = 0, peak = 0
  characteristic.writeValueWithoutResponse = async bytes => {
    writeCount++
    peak = Math.max(peak, writeCount)
    try {
      writes.push([...bytes])
      await characteristic.delay?.()
    } finally { writeCount-- }
  }
  const service = {
    async getCharacteristic(id) {
      assert.equal(id, BLE_MIDI_CHARACTERISTIC)
      return characteristic
    }
  }
  const gatt = device.gatt = {
    connected: false, connects: 0, disconnects: 0,
    async connect() {
      this.connects++
      await this.connectDelay?.()
      this.connected = true
      return this
    },
    async getPrimaryService(id) {
      assert.equal(id, BLE_MIDI_SERVICE)
      return service
    },
    disconnect() {
      this.disconnects++
      if (!this.connected) return
      this.connected = false
      device.dispatchEvent(new Event('gattserverdisconnected'))
    }
  }
  function notify(bytes) {
    characteristic.value = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    characteristic.dispatchEvent(new Event('characteristicvaluechanged'))
  }
  return { device, characteristic, gatt, writes, notify, peak: () => peak }
}

function locks() {
  let held = false
  return {
    async request(name, options, callback) {
      assert.equal(name, 'keylight-web-midi-v1')
      assert.equal(options.ifAvailable, true)
      if (held) return callback(null)
      held = true
      try { return await callback({ name }) }
      finally { held = false }
    }
  }
}

test('adapter schedules and serializes output, clears it on close, and releases sent channels', async () => {
  const h = hardware()
  const access = await openBleMidi(h.device)
  assert.equal(access.outputs.size, 0)
  const input = [...access.inputs.values()][0]
  await input.open()
  const inputEvents = []
  input.onmidimessage = event => inputEvents.push(event)
  h.notify(packet(0x80, 0x81, 0x92, 60, 90))
  assert.deepEqual(midiData(inputEvents), [[0x92, 60, 90]])
  assert.equal(access.setOutputAllowed(true), true)
  const output = [...access.outputs.values()][0]
  await output.open()
  h.characteristic.delay = () => wait(3)
  output.send([0x92, 60, 90])
  output.send([0x92, 61, 90])
  output.send([0x92, 62, 90], performance.now() + 150)
  await wait(25)
  assert.deepEqual(h.writes.map(p => p.slice(2)), [[0x92, 60, 90], [0x92, 61, 90]])
  await access.close()
  assert.equal(h.peak(), 1)
  const cleanup = h.writes.at(-1)
  assert.deepEqual([cleanup[2], cleanup[3], cleanup[4], ...cleanup.slice(6, 9), ...cleanup.slice(10)], [0xb2, 64, 0, 0xb2, 123, 0, 0xb2, 120, 0])
  assert.equal(h.gatt.connected, false)
  h.notify(packet(0x80, 0x81, 0x92, 61, 90))
  assert.equal(inputEvents.length, 1)
  await wait(155)
  assert.equal(h.writes.length, 3)
})

test('write timeout and physical loss discard queued output and pending SysEx', async () => {
  const h = hardware()
  const access = await openBleMidi(h.device, { writeTimeout: 15 })
  const lost = deferred()
  access.onstatechange = event => { if (event.message) lost.resolve(event) }
  access.setOutputAllowed(true)
  const output = [...access.outputs.values()][0]
  await output.open()
  const hold = deferred()
  h.characteristic.delay = () => hold.promise
  output.send([0x90, 62, 90])
  for (let i = 0; i < 64; i++) output.send([0x90, i, 90])
  assert.throws(() => output.send([0x90, 65, 90]), /queue is full/)
  assert.match((await lost.promise).message, /write failed/)
  hold.resolve()
  await wait(5)
  assert.equal(h.writes.length, 1)
  assert.equal(output.state, 'disconnected')
  assert.equal(h.gatt.connected, false)

  const next = await openBleMidi(h.device)
  const input = [...next.inputs.values()][0]
  await input.open()
  const received = []
  input.onmidimessage = m => received.push(m)
  h.notify(packet(0x80, 0x81, 0xf0, 1))
  h.gatt.disconnect()
  assert.equal(input.state, 'disconnected')
  const reconnected = await openBleMidi(h.device)
  const freshInput = [...reconnected.inputs.values()][0]
  await freshInput.open()
  freshInput.onmidimessage = m => received.push(m)
  h.notify(packet(0x80, 2, 0x82, 0xf7))
  assert.deepEqual(received, [])
  await reconnected.close()
})

test('late connect after timeout or abort is disconnected and cannot race a new attempt', async () => {
  for (const abortEarly of [false, true]) {
    const h = hardware()
    const gate = deferred()
    const abort = new AbortController()
    h.gatt.connectDelay = () => gate.promise
    const starting = openBleMidi(h.device, { connectTimeout: 10, signal: abort.signal })
    await wait(0)
    if (abortEarly) abort.abort()
    await assert.rejects(starting, { name: abortEarly ? 'AbortError' : 'TimeoutError' })
    await assert.rejects(openBleMidi(h.device), /still settling/)
    gate.resolve()
    await wait(0)
    assert.equal(h.gatt.connected, false)
    delete h.gatt.connectDelay
    const fresh = await openBleMidi(h.device)
    await fresh.close()
  }
})

test('OS MIDI and direct BLE share a single transport and ownership lease', async () => {
  const h = hardware()
  const osInput = {
    id: 'os-input', name: h.device.name, state: 'connected', connection: 'closed', type: 'input',
    async open() { this.connection = 'open' }, async close() { this.connection = 'closed' }
  }
  const requests = []
  const navigator = {
    locks: locks(),
    async requestMIDIAccess() { return { inputs: new Map([[osInput.id, osInput]]), outputs: new Map() } },
    bluetooth: { async requestDevice(options) { requests.push(options); return h.device } }
  }
  const options = { navigator, secure: true, bluetoothAllowed: true, visible: () => true }
  const controller = createWebMidi(options)
  const otherTab = createWebMidi(options)
  assert.equal(await controller.connectBluetooth({ isTrusted: false }), false)
  assert.equal(await controller.connect(click), true)
  assert.equal(await controller.connectBluetooth(click), false)
  assert.deepEqual(requests, [])
  assert.equal(await otherTab.connectBluetooth(click), false)
  assert.equal(h.gatt.connects, 0, 'chooser result alone must not open GATT')
  assert.deepEqual(requests, [{ filters: [{ services: [BLE_MIDI_SERVICE] }] }])
  controller.disconnect()
  await wait(0)
  const choosing = controller.connectBluetooth(click)
  assert.equal(requests.length, 2, 'chooser starts during the trusted click')
  assert.equal(await choosing, true)
  const { input } = controller.snapshot()
  assert.equal(await controller.connect(click), false)
  assert.equal(controller.accepts(osInput, [0x90, 60, 90]), false)
  assert.equal(controller.accepts(input, [0x90, 60, 90]), true)
  controller.setChannel(2)
  assert.equal(controller.accepts(input, [0x90, 60, 90]), false)
  assert.equal(controller.accepts(input, [0x92, 60, 90]), true)
  assert.equal(controller.setBluetoothOutput(true, {}), false)
  assert.equal(controller.setBluetoothOutput(true, click), true)
  assert.equal(await controller.claimLights('bluetooth-midi-output', click, { allow: () => true }), false)
  assert.equal(await controller.selectOutput('bluetooth-midi-output'), true)
  h.gatt.disconnect()
  assert.equal(controller.snapshot().input, null)
  assert.equal(controller.snapshot().output, null)
  await wait(0)
  assert.equal(h.gatt.connects, 1, 'no automatic reconnect')
  assert.equal(await controller.connectBluetooth(click, { reconnect: true }), true)
  assert.equal(requests.length, 2, 'trusted reconnect uses the in-memory device grant')
  assert.equal(controller.snapshot().bluetoothOutputAllowed, false)
  h.notify(packet(0x80, 0x80, 0x90, 60))
  assert.equal(controller.snapshot().input, null, 'malformed packet releases the input')
  await wait(0)
})

test('policy, chooser denial, adapter off, stale chooser, and explicit bounded retry', async () => {
  const h = hardware({ writable: false })
  const denied = deferred()
  let navPick = () => denied.promise
  const navigator = { locks: locks(), bluetooth: { requestDevice: () => navPick() } }
  const options = { navigator, secure: true, visible: () => true, reconnectDelay: 1 }
  assert.equal(detectPlatform({ navigator, isSecureContext: true, process }).capabilities.webBluetoothEnabled, false, 'Node fixture remains native')
  for (const candidate of [
    { ...options, bluetoothAllowed: false },
    { ...options, bluetoothAllowed: true, secure: false },
    { ...options, bluetoothAllowed: true, navigator: { bluetooth: navigator.bluetooth } }
  ]) assert.equal(await createWebMidi(candidate).connectBluetooth(click), false)
  const capabilities = document => detectPlatform({ navigator, location: { protocol: 'https:' }, isSecureContext: true, document }).capabilities
  assert.equal(capabilities().webBluetoothEnabled, true)
  assert.equal(capabilities({ permissionsPolicy: { allowsFeature: () => false } }).webBluetoothEnabled, false)

  const controller = createWebMidi({ ...options, bluetoothAllowed: true })
  const choosing = controller.connectBluetooth(click)
  denied.reject(new DOMException('blocked', 'SecurityError'))
  assert.equal(await choosing, false)
  assert.match(controller.snapshot().message, /blocked/)
  await wait(0)
  navPick = () => { throw new DOMException('adapter off', 'NotFoundError') }
  assert.equal(await controller.connectBluetooth(click), false)
  assert.match(controller.snapshot().message, /selected or found/)
  await wait(0)
  const pick = deferred()
  navPick = () => pick.promise
  const pending = controller.connectBluetooth(click)
  await wait(0)
  controller.disconnect()
  pick.resolve(h.device)
  assert.equal(await pending, false)
  assert.equal(h.gatt.connects, 0)
  await wait(0)
  navPick = async () => h.device
  assert.equal(await controller.connectBluetooth(click), true)
  assert.equal(controller.snapshot().bluetoothOutputSupported, false)
  assert.equal(controller.setBluetoothOutput(true, click), false)
  controller.disconnect()
  await wait(0)
  let tries = 0
  h.gatt.connectDelay = () => {
    if (++tries === 1) throw new DOMException('temporary', 'NetworkError')
  }
  assert.equal(await controller.connectBluetooth(click, { reconnect: true }), true)
  assert.equal(tries, 2)
  controller.disconnect()
})
