// BLE-MIDI 1.0 wraps MIDI messages in a packet header and 13-bit millisecond timestamps.
const CLOCK = 8192
const MAX_PACKET = 512
const MAX_SYSEX = 4096
const SYSEX_GAP = 2000
const channelStatus = status => status >= 0x80 && status < 0xf0
const dataByte = byte => byte < 0x80
const realtime = status => status >= 0xf8 && status !== 0xf9 && status !== 0xfd
const size = status => {
  if (channelStatus(status)) return status >= 0xc0 && status < 0xe0 ? 2 : 3
  if (status === 0xf1 || status === 0xf3) return 2
  if (status === 0xf2) return 3
  return status === 0xf6 || realtime(status) ? 1 : 0
}

export function createBleMidiDecoder() {
  let sysex, absolute, arrival

  function reset() {
    sysex = null
    absolute = null
    arrival = null
  }
  reset()

  function decode(packet, receivedTime = 0) {
    const bytes = packet instanceof DataView
      ? new Uint8Array(packet.buffer, packet.byteOffset, packet.byteLength) : packet
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > MAX_PACKET ||
        (bytes[0] & 0xc0) !== 0x80 || !Number.isFinite(receivedTime)) {
      reset()
      return null
    }
    if (arrival !== null && receivedTime - arrival > SYSEX_GAP) sysex = null
    let i = 1
    let high = (bytes[0] & 63) << 7
    let low = null
    let time = absolute
    let running = 0
    const messages = []

    function readTimestamp() {
      if (i >= bytes.length || dataByte(bytes[i])) throw new Error('Missing timestamp')
      const next = bytes[i++] & 127
      if (low !== null && next < low) high += 128
      low = next
      const raw = (high + low) % CLOCK
      if (time === null) time = raw
      else {
        const expected = time + (arrival === null ? 0 : Math.max(0, receivedTime - arrival))
        const candidate = raw + Math.round((expected - raw) / CLOCK) * CLOCK
        time = Math.max(time, candidate)
      }
      arrival = receivedTime
    }
    function emit(message, timestamp = time) {
      messages.push({ data: Uint8Array.from(message), timestamp })
    }
    function readData(count, message) {
      while (count > 0) {
        if (i >= bytes.length) throw new Error('Incomplete MIDI message')
        if (dataByte(bytes[i])) {
          message.push(bytes[i++])
          count--
        } else {
          // Realtime messages can interrupt a message without cancelling it.
          readTimestamp()
          if (!realtime(bytes[i])) throw new Error('Unexpected MIDI status')
          emit([bytes[i++]])
        }
      }
    }

    try {
      while (i < bytes.length) {
        if (sysex) {
          if (dataByte(bytes[i])) {
            if (sysex.length >= MAX_SYSEX - 1) throw new Error('SysEx too large')
            sysex.push(bytes[i++])
            continue
          }
          readTimestamp()
          const status = bytes[i++]
          if (status === 0xf7) {
            sysex.push(status)
            emit(sysex)
            sysex = null
          } else if (realtime(status)) emit([status])
          else throw new Error('Unexpected status in SysEx')
          continue
        }
        if (!dataByte(bytes[i])) readTimestamp()
        else if (low === null) throw new Error('Packet starts without timestamp')
        if (i >= bytes.length) throw new Error('Timestamp without message')
        let status = bytes[i]
        if (dataByte(status)) {
          if (!running) throw new Error('Missing running status')
          status = running
        } else {
          i++
          if (!realtime(status)) running = channelStatus(status) ? status : 0
        }
        if (status === 0xf0) {
          sysex = [status]
          continue
        }
        const length = size(status)
        if (!length) throw new Error('Unsupported MIDI status')
        const message = [status]
        const timestamp = time
        readData(length - 1, message)
        emit(message, timestamp)
      }
      absolute = time
      // A data-only SysEx continuation also extends the fragment deadline.
      arrival = receivedTime
      return messages
    } catch {
      reset()
      return null
    }
  }
  return { decode, reset }
}

export function encodeBleMidi(message, timestamp, capacity = 20) {
  if (!Array.isArray(message) && !(message instanceof Uint8Array)) throw new TypeError('Expected MIDI bytes')
  if (!Number.isFinite(timestamp) || timestamp < 0 || !Number.isInteger(capacity) || capacity < 5 || capacity > MAX_PACKET) {
    throw new RangeError('Invalid BLE MIDI packet parameters')
  }
  const status = message[0]
  const isSysEx = status === 0xf0
  const end = isSysEx ? message.length - 1 : message.length
  if (!Number.isInteger(status) || (isSysEx
    ? message.length < 2 || message.length > MAX_SYSEX || message[end] !== 0xf7
    : message.length !== size(status))) throw new TypeError('Invalid MIDI message')
  for (let i = 1; i < end; i++) {
    if (!Number.isInteger(message[i]) || message[i] < 0 || message[i] > 127) throw new TypeError('Invalid MIDI data byte')
  }

  const clock = Math.floor(timestamp) % CLOCK
  const header = 0x80 | (clock >> 7)
  const low = 0x80 | (clock & 127)
  if (!isSysEx) return [Uint8Array.of(header, low, ...message)]

  const packets = []
  let packet = [header, low, status]
  for (let i = 1; i < end; i++) {
    if (packet.length === capacity) {
      packets.push(Uint8Array.from(packet))
      packet = [header]
    }
    packet.push(message[i])
  }
  if (packet.length + 2 > capacity) {
    packets.push(Uint8Array.from(packet))
    packet = [header]
  }
  packets.push(Uint8Array.from([...packet, low, 0xf7]))
  return packets
}
