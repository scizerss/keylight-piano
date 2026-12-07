// Generic MIDI key-light output for keyboards and LED strips outside the ROLI and PartyKeys paths.
// Covers standard Note-On key lighting (single channel, split hands, channel 4), finger-based
// channels used by Raspberry Pi / WLED strips and light-guide bridges, and Polyphonic Aftertouch
// on channel 3 (-3 semitones) used by some smart pianos.
//
// All label strings stay brand-neutral so desktop and iOS share the same copy safely.

export const MIDI_LIGHT_MODES = Object.freeze([
  { id: 'off', label: 'Off', desc: 'Do not send generic MIDI light messages.' },
  { id: 'note-ch1', label: 'Note On (Channel 1)', desc: 'Lights each active note with Note On on MIDI channel 1.' },
  { id: 'split-ch1-2', label: 'Split hands (Ch 1 right, Ch 2 left)', desc: 'Right hand on channel 1, left hand on channel 2.' },
  { id: 'note-ch4', label: 'Channel 4 (Left Ch 3, Right Ch 4)', desc: 'Right hand on channel 4, left hand on channel 3.' },
  { id: 'finger-channels', label: 'Finger channels (LED strips)', desc: 'Left hand on channels 2 to 6 (or 12), right hand on channels 7 to 11 (or 13).' },
  { id: 'aftertouch-ch3-off3', label: 'Poly aftertouch (Ch 3, -3)', desc: 'Polyphonic key pressure on channel 3 shifted down 3 semitones.' }
])

const MODE_IDS = new Set(MIDI_LIGHT_MODES.map((m) => m.id))

// 'casio-ch4' was this mode's first id; it is read as the neutral one so nothing saved or typed by hand breaks
const ALIASES = Object.freeze({ 'casio-ch4': 'note-ch4' })
export function normalizeMidiLightMode(id) {
  if (typeof id === 'string' && ALIASES[id]) id = ALIASES[id]
  return typeof id === 'string' && MODE_IDS.has(id) ? id : 'off'
}

function clampMidi(n) {
  return Math.max(0, Math.min(127, Math.round(n)))
}

// Map one active note { pitch, hand, finger } to wire { type, ch, note, vel }.
// Channels are 0-indexed (0..15 correspond to MIDI channels 1..16).
export function mapLightEvent(mode, item) {
  const m = normalizeMidiLightMode(mode)
  if (m === 'off' || !item || !Number.isInteger(item.pitch) || item.pitch < 0 || item.pitch > 127) return null
  const hand = item.hand === 'left' ? 'left' : item.hand === 'right' ? 'right' : null
  const finger = Number.isInteger(item.finger) && item.finger >= 1 && item.finger <= 5 ? item.finger : 0
  const vel = Number.isInteger(item.vel) ? Math.max(1, Math.min(127, item.vel)) : 100

  if (m === 'note-ch1') return { type: 'note', ch: 0, note: item.pitch, vel }
  if (m === 'split-ch1-2') return { type: 'note', ch: hand === 'left' ? 1 : 0, note: item.pitch, vel }
  if (m === 'note-ch4') return { type: 'note', ch: hand === 'left' ? 2 : 3, note: item.pitch, vel }
  if (m === 'finger-channels') {
    // 0-indexed channels matching standard finger-based key-light receivers:
    // ch 0 default, ch 1..5 left fingers 1..5, ch 6..10 right fingers 1..5, ch 11 left unknown, ch 12 right unknown
    const ch = hand === 'left' ? (finger ? finger : 11)
      : hand === 'right' ? (finger ? 5 + finger : 12)
      : 0
    return { type: 'note', ch, note: item.pitch, vel }
  }
  if (m === 'aftertouch-ch3-off3') {
    const shifted = item.pitch - 3
    if (shifted < 0 || shifted > 127) return null
    return { type: 'aftertouch', ch: 2, note: shifted, vel }
  }
  return null
}

function encodeOn(ev) {
  if (ev.type === 'aftertouch') return [0xA0 | (ev.ch & 0x0f), clampMidi(ev.note), clampMidi(ev.vel)]
  return [0x90 | (ev.ch & 0x0f), clampMidi(ev.note), Math.max(1, clampMidi(ev.vel))]
}

function encodeOff(ev) {
  if (ev.type === 'aftertouch') return [0xA0 | (ev.ch & 0x0f), clampMidi(ev.note), 0]
  return [0x80 | (ev.ch & 0x0f), clampMidi(ev.note), 0]
}

const keyOf = (ev) => `${ev.type}:${ev.ch}:${ev.note}`

// Diff-only MIDI key-light controller. Tracks lit keys and never leaks stuck LEDs on mode switch or stop.
export function createMidiLights({ send } = {}) {
  let mode = 'off'
  let port = null
  let active = new Map() // key -> ev

  function emit(bytes) {
    if (!port) return
    try {
      if (typeof send === 'function') send(port, bytes)
      else if (typeof port.send === 'function') port.send(bytes)
    } catch (_e) { /* a port that went away must not stop the other keys from being let go */ }
  }

  function clear() {
    if (!active.size) return
    for (const ev of active.values()) emit(encodeOff(ev))
    active.clear()
  }

  function setPort(nextPort) {
    if (nextPort === port) return
    clear()
    port = nextPort || null
  }

  function setMode(nextMode) {
    const clean = normalizeMidiLightMode(nextMode)
    if (clean === mode) return
    clear()
    mode = clean
  }

  // Update lit keys from an array of { pitch, hand, finger, vel? }.
  function update(notes) {
    if (mode === 'off' || !port) { clear(); return }
    const next = new Map()
    if (Array.isArray(notes)) {
      for (const item of notes) {
        const ev = mapLightEvent(mode, item)
        if (!ev) continue
        next.set(keyOf(ev), ev)
      }
    }
    for (const [k, ev] of active) {
      if (!next.has(k)) {
        emit(encodeOff(ev))
        active.delete(k)
      }
    }
    for (const [k, ev] of next) {
      const prev = active.get(k)
      if (!prev || prev.vel !== ev.vel) {
        emit(encodeOn(ev))
        active.set(k, ev)
      }
    }
  }

  return {
    setPort,
    setMode,
    update,
    clear,
    state: () => ({ mode, hasPort: !!port, litCount: active.size })
  }
}

// Ordered safe probes for the "Support my device" wizard so users with unknown lighted keyboards
// can test common MIDI light protocols in seconds and report which step lit their keys.
export const LIGHT_PROBES = Object.freeze([
  { id: 'note-ch1', label: 'Standard Note On (Channel 1)', mode: 'note-ch1', notes: [60, 64, 67] },
  { id: 'note-ch4', label: 'Channel 4 key lights', mode: 'note-ch4', notes: [48, 60, 64] },
  { id: 'split-ch1-2', label: 'Split hands (Ch 1 and 2)', mode: 'split-ch1-2', notes: [48, 60, 64] },
  { id: 'finger-channels', label: 'Finger channels (LED strips)', mode: 'finger-channels', notes: [48, 60, 64] },
  { id: 'aftertouch-ch3-off3', label: 'Poly aftertouch (Ch 3, -3)', mode: 'aftertouch-ch3-off3', notes: [60, 64, 67] }
])

export async function runLightProbeStep(port, probeId, {
  holdMs = 800,
  onStart,            // called with a function that lets every lit key go at once (a page that is hiding cannot wait for the timer)
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  send
} = {}) {
  const probe = LIGHT_PROBES.find((p) => p.id === probeId)
  if (!probe || !port) return { ok: false, probeId, sent: 0 }
  let sent = 0, failed = 0
  const ctrl = createMidiLights({
    send: (p, bytes) => {
      sent++
      try {
        if (typeof send === 'function') send(p, bytes)
        else p.send(bytes)
      } catch (_e) { failed++ }
    }
  })
  ctrl.setPort(port)
  ctrl.setMode(probe.mode)
  if (typeof onStart === 'function') onStart(() => ctrl.clear())
  const items = probe.notes.map((pitch, idx) => ({
    pitch,
    hand: pitch < 60 ? 'left' : 'right',
    finger: (idx % 5) + 1,
    vel: 100
  }))
  try {
    ctrl.update(items)
    await sleep(holdMs)
  } finally {
    ctrl.clear()
  }
  return { ok: failed === 0, probeId: probe.id, mode: probe.mode, sent }
}

// Which output port the generic lights use right now, or null when none is safe.
//   mode           the saved light mode ('off' means nothing is sent)
//   portId         the saved output id: '' means "same as the keyboard"
//   outputs        the connected MIDI output ports
//   keyboardOutput the keyboard's own output when portId is empty (may be null)
//   owned          ports another light path already drives (full colour frames, key-light keyboards, note lights)
// A chosen port that is also an owned one is refused: two senders on one port would fight each other.
// A different chosen port is always allowed, so a lighted keyboard can drive a separate LED strip.
export function resolveLightPort({ mode, portId, outputs, keyboardOutput, owned } = {}) {
  if (normalizeMidiLightMode(mode) === 'off') return null
  const live = (p) => !!p && p.state !== 'disconnected'
  const port = portId
    ? (Array.isArray(outputs) ? outputs : []).find((p) => live(p) && p.id === portId) || null
    : (live(keyboardOutput) ? keyboardOutput : null)
  if (!port) return null
  return (Array.isArray(owned) ? owned : []).includes(port) ? null : port
}
