import { tr } from './i18n.js'
// Generic MIDI key-light output for keyboards and LED strips outside the ROLI and PartyKeys paths.
// Covers standard Note-On key lighting (single channel, split hands, channel 4), finger-based
// channels used by Raspberry Pi / WLED strips and light-guide bridges, and Polyphonic Aftertouch
// on channel 3 (-3 semitones) used by some smart pianos.
//
// All label strings stay brand-neutral so desktop and iOS share the same copy safely.

export const MIDI_LIGHT_MODES = Object.freeze([
  { id: 'off', label: tr('Off'), desc: tr('Do not send generic MIDI light messages.') },
  { id: 'note-ch1', label: tr('Note On (Channel 1)'), desc: tr('Lights each active note with Note On on MIDI channel 1.') },
  { id: 'split-ch1-2', label: tr('Split hands (Ch 1 right, Ch 2 left)'), desc: tr('Right hand on channel 1, left hand on channel 2.') },
  { id: 'note-ch4', label: tr('Channel 4 (Left Ch 3, Right Ch 4)'), desc: tr('Right hand on channel 4, left hand on channel 3.') },
  { id: 'finger-channels', label: tr('Finger channels (LED strips)'), desc: tr('Left hand on channels 2 to 6 (or 12), right hand on channels 7 to 11 (or 13).') },
  { id: 'aftertouch-ch3-off3', label: tr('Poly aftertouch (Ch 3, -3)'), desc: tr('Polyphonic key pressure on channel 3 shifted down 3 semitones.') }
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

// Map one active note to its channel and intensity. Guide velocity is applied at the output.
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

function write(port, bytes) {
  return port.sendConfirmed ? port.sendConfirmed(bytes) : port.send(bytes)
}

// Diff-only MIDI key-light controller. A queued send is provisional until the native bridge replies.
export function createMidiLights({ send = write } = {}) {
  let mode = 'off'
  let port = null
  const active = new Map()
  const pending = new Map()
  const retry = new Map()
  const interrupted = new Map()
  let retryGroupAt = 0

  function change(key, next, group = null) {
    const previous = active.get(key)
    const blocked = retry.get(key)
    if (!group && blocked && blocked.on === !!next && blocked.until > Date.now()) return
    // The native queue writes in order, but replies can overlap. Roll back to
    // the last successful write, never to another provisional change.
    const batch = pending.get(key) || { value: previous, sent: 0, accepted: 0, outstanding: 0 }
    const order = ++batch.sent
    batch.outstanding++
    pending.set(key, batch)
    if (next) active.set(key, next)
    else active.delete(key)
    const settle = (ok) => {
      if (pending.get(key) !== batch) return
      if (ok && order > batch.accepted) { batch.accepted = order; batch.value = next }
      if (order === batch.sent) batch.lastOn = !!next
      if (!ok && group) for (const [k, ev] of group) interrupted.set(k, ev)
      if (--batch.outstanding) return
      pending.delete(key)
      if (batch.accepted === batch.sent) { retry.delete(key); return }
      if (batch.value) active.set(key, batch.value)
      else active.delete(key)
      // One immediate retry on the next update, then cap traffic on a busy port.
      retry.set(key, { on: batch.lastOn, until: blocked ? Date.now() + 250 : 0 })
    }
    try {
      const result = send(port, next ? encodeOn(next) : encodeOff(previous))
      if (result?.then) result.then(() => settle(true), () => settle(false))
      else settle(result !== false)
    } catch (_e) { settle(false) }
  }

  function clear() {
    if (interrupted.size) restoreGuides()
    for (const ev of active.values()) {
      try { send(port, encodeOff(ev))?.catch?.(() => {}) } catch (_e) { /* release the remaining keys */ }
    }
    active.clear()
    pending.clear()
    retry.clear()
    interrupted.clear()
    retryGroupAt = 0
  }

  function restoreGuides() {
    // A partial release can leave pressed guides on, even where individual
    // writes succeeded. Reassert just those guides before releasing them
    // together. A global All Notes Off could also silence the player's piano.
    const previous = new Map(interrupted)
    interrupted.clear()
    for (const [key, ev] of previous) change(key, ev, previous)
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
        // Learning mode routes normal velocities to the piano. Guide lights
        // use velocity 1, with one lamp per pitch regardless of hand/finger.
        if (mode === 'finger-channels') {
          ev.vel = 1
          if (!next.has(ev.note)) next.set(ev.note, ev)
        } else next.set(keyOf(ev), ev)
      }
    }
    const repair = interrupted.size ? new Map(interrupted) : null
    if (repair) {
      if (Date.now() < retryGroupAt) return
      retryGroupAt = Date.now() + 250
      restoreGuides()
    }
    // A learning strip holds pressed guides until the entire chord is
    // released together. This includes timed play over a sustained bass.
    if (mode === 'finger-channels' && (repair || [...active.keys()].some(k => !next.has(k)))) {
      const group = repair || new Map()
      for (const [k, ev] of active) group.set(k, ev)
      for (const k of group.keys()) if (active.has(k)) change(k, null, group)
      if (interrupted.size) return
    }
    // A failed synchronous release restores the entry. Iterate a snapshot so
    // a disconnected device cannot make this loop revisit it indefinitely.
    for (const k of [...active.keys()]) if (!next.has(k)) change(k, null)
    for (const k of retry.keys()) if (!active.has(k) && !next.has(k)) retry.delete(k)
    for (const [k, ev] of next) {
      const prev = active.get(k)
      if (!prev || prev.vel !== ev.vel) {
        change(k, ev)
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
  { id: 'note-ch1', label: tr('Standard Note On (Channel 1)'), mode: 'note-ch1', notes: [60, 64, 67] },
  { id: 'note-ch4', label: tr('Channel 4 key lights'), mode: 'note-ch4', notes: [48, 60, 64] },
  { id: 'split-ch1-2', label: tr('Split hands (Ch 1 and 2)'), mode: 'split-ch1-2', notes: [48, 60, 64] },
  { id: 'finger-channels', label: tr('Finger channels (LED strips)'), mode: 'finger-channels', notes: [48, 60, 64] },
  { id: 'aftertouch-ch3-off3', label: tr('Poly aftertouch (Ch 3, -3)'), mode: 'aftertouch-ch3-off3', notes: [60, 64, 67] }
])

export async function runLightProbeStep(port, probeId, {
  holdMs = 800,
  onStart,            // called with a function that lets every lit key go at once (a page that is hiding cannot wait for the timer)
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  send
} = {}) {
  const probe = LIGHT_PROBES.find((p) => p.id === probeId)
  if (!probe || !port) return { ok: false, probeId, sent: 0 }
  let sent = 0, failed = false, cancelled = false
  let wake
  const aborted = new Promise(resolve => { wake = resolve })
  const replies = []
  const ctrl = createMidiLights({
    send: (p, bytes) => {
      sent++
      try {
        const reply = (send || write)(p, bytes)
        if (reply?.then) replies.push(reply.catch(() => { failed = true }))
        if (reply === false) failed = true
        return reply
      } catch (_e) { failed = true; return false }
    }
  })
  ctrl.setPort(port)
  ctrl.setMode(probe.mode)
  if (typeof onStart === 'function') onStart(() => { cancelled = true; ctrl.clear(); wake() })
  const items = probe.notes.map((pitch, idx) => ({
    pitch,
    hand: pitch < 60 ? 'left' : 'right',
    finger: (idx % 5) + 1,
    vel: 100
  }))
  try {
    if (!cancelled) ctrl.update(items)
    if (!cancelled) await Promise.race([sleep(holdMs), aborted])
  } finally {
    ctrl.clear()
  }
  if (replies.length && !cancelled) {
    let timer
    try {
      await Promise.race([aborted, Promise.all(replies), new Promise(resolve => {
        timer = setTimeout(() => { failed = true; resolve() }, 1200)
      })])
    } finally { clearTimeout(timer) }
  }
  return { ok: !failed && !cancelled, probeId: probe.id, mode: probe.mode, sent }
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
