import { createBleMidiDecoder, encodeBleMidi } from './ble-midi-codec.js'

export const BLE_MIDI_SERVICE = '03b80e5a-ede8-4b33-a751-6ce34ec4c700'
export const BLE_MIDI_CHARACTERISTIC = '7772e5db-3868-4112-a1a9-f2669d106bf3'
const MAX_QUEUE = 64
const connectionsInFlight = new WeakSet()

function aborted() { return new DOMException('Bluetooth connection cancelled', 'AbortError') }

function deadline(operation, milliseconds, label, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(reject, new DOMException(label + ' timed out', 'TimeoutError')), milliseconds)
    const abort = () => finish(reject, aborted())
    function finish(callback, value) {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      callback(value)
    }
    operation.then(value => finish(resolve, value), error => finish(reject, error))
    if (signal?.aborted) abort()
    else signal?.addEventListener('abort', abort, { once: true })
  })
}

function disconnectGatt(device) {
  try { device.gatt.disconnect() } catch {}
}

export function chooseBleMidi(bluetooth) {
  return bluetooth.requestDevice({ filters: [{ services: [BLE_MIDI_SERVICE] }] })
}

export async function openBleMidi(device, {
  signal, now = () => performance.now(), connectTimeout = 3500, writeTimeout = 600,
  invalidInput = () => {}
} = {}) {
  if (!device?.gatt) throw new Error('This device has no Bluetooth MIDI connection')
  if (connectionsInFlight.has(device)) throw new Error('Previous Bluetooth connection is still settling')
  if (signal?.aborted) throw aborted()
  connectionsInFlight.add(device)
  let characteristic, expire = false, connecting = true
  let alive = true, outputAllowed = false
  const decoder = createBleMidiDecoder()
  const queue = []
  const soundingChannels = new Set()
  let timer, writing, outputClosing
  const access = {
    inputs: new Map(), outputs: new Map(), sysexEnabled: false,
    transport: 'bluetooth', onstatechange: null,
    close: async () => {
      await output.close()
      end()
    },
    setOutputAllowed(value) {
      outputAllowed = !!value && !!writePacket && alive
      if (outputAllowed) access.outputs.set(output.id, output)
      else access.outputs.delete(output.id)
      access.onstatechange?.({ port: output })
      return outputAllowed
    }
  }
  const name = (device.name || 'Bluetooth MIDI keyboard').slice(0, 120)
  const input = {
    id: 'bluetooth-midi-input', name, manufacturer: '', type: 'input',
    state: 'connected', connection: 'closed', onmidimessage: null,
    async open() {
      if (!alive) throw new Error('Bluetooth keyboard disconnected')
      input.connection = 'open'
      return input
    },
    async close() {
      input.connection = 'closed'
      input.onmidimessage = null
      decoder.reset()
      return input
    }
  }
  const output = {
    id: 'bluetooth-midi-output', name: name + ' (Bluetooth)', manufacturer: '', type: 'output',
    state: 'connected', connection: 'closed',
    async open() {
      if (outputClosing) await outputClosing
      if (!alive || !outputAllowed) throw new Error('Bluetooth output is unavailable')
      output.connection = 'open'
      return output
    },
    close() {
      if (outputClosing) return outputClosing
      output.connection = 'closed'
      clearQueue()
      outputClosing = flushNoteOffs().finally(() => { outputClosing = null })
      return outputClosing
    },
    clear: clearQueue,
    send(data, timestamp = now()) {
      if (!alive || !outputAllowed || output.connection !== 'open') throw new Error('Bluetooth output is closed')
      const currentTime = now()
      if (!Number.isFinite(timestamp) || timestamp < 0 || timestamp > currentTime + 2000) throw new RangeError('Invalid Bluetooth MIDI timestamp')
      const status = data?.[0]
      if (!Number.isInteger(status) || status < 0x80 || status >= 0xf0) throw new TypeError('Bluetooth output accepts channel messages only')
      timestamp = Math.max(currentTime, timestamp)
      const packet = encodeBleMidi(data, timestamp)[0]
      if (queue.length >= MAX_QUEUE) throw new Error('Bluetooth output queue is full')
      const index = queue.findIndex(item => item.timestamp > timestamp)
      queue.splice(index === -1 ? queue.length : index, 0, { timestamp, packet, channel: status & 15 })
      pump()
    }
  }
  access.inputs.set(input.id, input)
  let writePacket

  function clearQueue() {
    clearTimeout(timer)
    timer = undefined
    queue.length = 0
  }
  function write(packet) {
    if (!alive || !device.gatt.connected) return Promise.reject(new Error('Bluetooth keyboard disconnected'))
    const task = Promise.resolve().then(() => {
      if (!alive || !device.gatt.connected) throw new Error('Bluetooth keyboard disconnected')
      return writePacket(packet)
    })
    return deadline(task, writeTimeout, 'Bluetooth MIDI write')
  }
  function pump() {
    clearTimeout(timer)
    if (writing || !alive || !outputAllowed || output.connection !== 'open' || !queue.length) return
    const delay = queue[0].timestamp - now()
    if (delay > 0) {
      timer = setTimeout(pump, Math.ceil(delay))
      return
    }
    const item = queue.shift()
    soundingChannels.add(item.channel)
    writing = write(item.packet).catch(() => end('Bluetooth MIDI write failed. Reconnect to continue.'))
      .finally(() => { writing = null; pump() })
  }
  async function flushNoteOffs() {
    await writing
    if (!alive || !writePacket || !soundingChannels.size) return
    const timestamp = now()
    const clock = Math.floor(timestamp) & 8191
    const header = 0x80 | (clock >> 7)
    const low = 0x80 | (clock & 127)
    const channels = [...soundingChannels]
    soundingChannels.clear()
    // Fit all three CCs for one channel in one minimum-MTU write.
    try {
      await deadline((async () => {
        for (const ch of channels) {
          if (!alive) return
          await write(Uint8Array.of(header, low, 0xb0 | ch, 64, 0, low, 0xb0 | ch, 123, 0, low, 0xb0 | ch, 120, 0))
        }
      })(), writeTimeout, 'Bluetooth note cleanup')
    } catch { end('Bluetooth MIDI output stopped before all notes could be released.') }
  }

  function onValue(event) {
    if (!alive || input.connection !== 'open' || event.target !== characteristic) return
    const receivedTime = now()
    const messages = decoder.decode(characteristic.value, receivedTime)
    if (!messages) { invalidInput(); return }
    for (const message of messages) {
      if (!alive || input.connection !== 'open') break
      input.onmidimessage?.({ ...message, receivedTime, target: input })
    }
  }
  function onDisconnect() { end('Bluetooth keyboard disconnected. Reconnect to continue.') }
  function end(message) {
    if (!alive) return
    alive = false
    clearQueue()
    soundingChannels.clear()
    decoder.reset()
    input.onmidimessage = null
    input.state = output.state = 'disconnected'
    input.connection = output.connection = 'closed'
    characteristic?.removeEventListener('characteristicvaluechanged', onValue)
    device.removeEventListener('gattserverdisconnected', onDisconnect)
    disconnectGatt(device)
    access.onstatechange?.({ port: input, message })
  }

  try {
    const connection = Promise.resolve().then(() => {
      if (signal?.aborted) throw aborted()
      return device.gatt.connect()
    })
    connection.then(() => {
      if (expire) disconnectGatt(device)
    }, () => {}).finally(() => {
      connecting = false
      if (expire) connectionsInFlight.delete(device)
    })
    const server = await deadline(connection, connectTimeout, 'Bluetooth connection', signal)
    device.addEventListener('gattserverdisconnected', onDisconnect)
    const service = await deadline(server.getPrimaryService(BLE_MIDI_SERVICE), connectTimeout, 'Bluetooth MIDI service', signal)
    characteristic = await deadline(service.getCharacteristic(BLE_MIDI_CHARACTERISTIC), connectTimeout, 'Bluetooth MIDI characteristic', signal)
    if (!characteristic.properties?.notify) throw new Error('This Bluetooth MIDI device does not send notifications')
    characteristic.addEventListener('characteristicvaluechanged', onValue)
    await deadline(characteristic.startNotifications(), connectTimeout, 'Bluetooth MIDI notifications', signal)
    if (signal?.aborted || !alive || !device.gatt.connected) throw aborted()
    if (characteristic.properties.writeWithoutResponse && typeof characteristic.writeValueWithoutResponse === 'function') {
      writePacket = packet => characteristic.writeValueWithoutResponse(packet)
    } else if (characteristic.properties.write && typeof characteristic.writeValueWithResponse === 'function') {
      writePacket = packet => characteristic.writeValueWithResponse(packet)
    }
    access.outputSupported = !!writePacket
    return access
  } catch (error) {
    expire = true
    end()
    throw error
  } finally {
    // A timed-out GATT connect can still resolve later. Keep this device reserved
    // until that attempt settles and its connection is explicitly torn down.
    if (!connecting) connectionsInFlight.delete(device)
  }
}
