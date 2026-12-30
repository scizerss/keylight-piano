import { countText, listText, noteNames, tr } from './i18n.js'
// "Support my device": a wizard that gathers what we need to add a keyboard to Keylight, shows the
// exact report, and lets the person copy it, save it, or open a GitHub issue. Nothing is sent
// anywhere by Keylight: the person pastes or attaches the report themselves.
//
// The first half of this file is pure (parsing, statistics, the report, the issue link) so
// scripts/test-device-support.js can run it in Node. The second half is the dialog.
import { downloadFile } from './download.js'
import { LIGHT_PROBES, runLightProbeStep } from './midi-lights.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
export const SCHEMA = 'keylight-device-report/1'
export const SCHEMA_REVISION = 2     // new fields are added under the same schema string: this counts them
export const ISSUE_URL = 'https://github.com/scizerss/keylight-piano/issues/new'
export const ISSUE_URL_MAX = 1800
export const SUPPORT_EMAIL = 'support@keylightpiano.app'
export const MAILTO_MAX = ISSUE_URL_MAX   // the same budget as the issue address
export const NAME_MAX = 80
export const NOTE_MAX = 1000
export const INQUIRY = [0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7]
export const EXCLUDED = 'serial numbers, device locations, file paths, user names, song titles, recordings, progress, and the notes you played'

import { sanitizeText } from './sanitize-text.js'
export { sanitizeText }

// a short stable stand-in for a port id: enough to tell two ports apart, nothing to look up
export function idHash(id) {
  let h = 0x811c9dc5
  for (const ch of String(id == null ? '' : id)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(16).padStart(8, '0')
}

/* ---------- MIDI Universal Device Inquiry reply ---------- */
const hexBytes = (bytes) => bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ')
// F0 7E <device> 06 02 <maker: 1 byte, or 00 + 2 bytes> <family 2> <model 2> <version 4> F7
export function parseIdentityReply(data) {
  if (!data || typeof data.length !== 'number') return null
  const bytes = Array.from(data)
  if (bytes.length < 2 || bytes[0] !== 0xf0 || bytes.some((b) => !Number.isInteger(b) || b < 0 || b > 0xff)) return null
  const end = bytes[bytes.length - 1] === 0xf7 ? bytes.length - 1 : bytes.length
  const body = bytes.slice(1, end)               // 7E <device> 06 02 ...
  if (body.length < 4 || body[0] !== 0x7e || body[2] !== 0x06 || body[3] !== 0x02) return null
  if (body.slice(4).some((b) => b > 0x7f)) return null
  const rest = body.slice(4)
  const long = rest[0] === 0
  const makerLen = long ? 3 : 1
  if (rest.length !== makerLen + 8) return null
  const maker = rest.slice(0, makerLen)
  const family = rest.slice(makerLen, makerLen + 2)
  const model = rest.slice(makerLen + 2, makerLen + 4)
  const version = rest.slice(makerLen + 4, makerLen + 8)
  return {
    manufacturerId: hexBytes(maker), family: hexBytes(family), model: hexBytes(model),
    familyCode: family[0] | (family[1] << 7), modelCode: model[0] | (model[1] << 7),
    versionBytes: hexBytes(version), version: version.join('.')
  }
}

/* ---------- capture statistics: numbers only, never the notes ---------- */
const range = () => ({ count: 0, min: null, max: null })
const widen = (r, v) => { r.count++; r.min = r.min == null ? v : Math.min(r.min, v); r.max = r.max == null ? v : Math.max(r.max, v) }
export function newCapture() {
  return { messages: 0, noteOn: 0, noteOff: 0, low: null, high: null, velocity: range(), polyAftertouch: range(), channelPressure: range(),
    pitchBend: range(), cc: {}, channels: {}, noteChannels: {}, held: {}, multi: false, mpeSeen: false, programChange: 0, clock: 0, activeSensing: 0, sysex: 0, sysexHeaders: [], other: 0, ports: {} }
}
// the checklist shows at most USB_MAX devices and the report holds at most USB_MAX: the two never differ
export const USB_MAX = 24
export const MAX_CAPTURE_PORTS = 24, PORT_CC_LIMIT = 16
const portKey = (id) => 'p:' + String(id == null ? '' : id)   // the whole id: two ids that differ late stay two ports
// The first bytes of a system exclusive message say which maker and kind it is, and the rest is the payload (names, serials,
// settings). Only a short prefix is kept, never the rest, and a universal identity reply (7e/7f, which carries a family code and
// firmware) is left out because the Identity section already reports it. At most SYSEX_HEADER_MAX different prefixes are kept.
export const SYSEX_HEADER_BYTES = 5, SYSEX_HEADER_MAX = 8
const SYSEX_HEX = /^f0 (?!7[ef](?: |$))[0-7][0-9a-f]( [0-7][0-9a-f]){0,3}$/
export function sysexHeader(data) {
  if (!data || typeof data.length !== 'number' || data.length < 2 || data[0] !== 0xf0) return null
  const head = []
  for (let i = 0; i < Math.min(SYSEX_HEADER_BYTES, data.length); i++) {
    const b = data[i]
    if (!Number.isInteger(b) || b < 0 || b > 0xff) return null
    if (i === 0) { head.push(b); continue }
    if (b > 0x7f) break                     // F7 or a stray status byte ends it
    head.push(b)
  }
  if (head.length < 2) return null
  if (head[1] === 0x7e || head[1] === 0x7f) return null
  return hexBytes(head)
}
function sysexHeaderAdd(cap, data) {
  const h = sysexHeader(data)
  if (h && !cap.sysexHeaders.includes(h) && cap.sysexHeaders.length < SYSEX_HEADER_MAX) cap.sysexHeaders.push(h)
}
// The reducer keeps counts, extremes and which channels or controllers appeared. It has no list,
// no order and no timing, so there is nothing to play back.
export function captureAdd(cap, data, ccLimit = 32) {
  const status = data && data[0]
  if (!Number.isInteger(status) || status < 0x80) return cap
  cap.messages++
  if (status === 0xf8) { cap.clock++; return cap }
  if (status === 0xfe) { cap.activeSensing++; return cap }
  if (status === 0xf0) { cap.sysex++; sysexHeaderAdd(cap, data); return cap }
  if (status >= 0xf0) { cap.other++; return cap }
  const type = status & 0xf0, ch = (status & 0x0f) + 1
  const d1 = (data[1] || 0) & 0x7f, d2 = (data[2] || 0) & 0x7f
  cap.channels[ch] = true
  if (type === 0x90 && d2 > 0) {
    cap.noteOn++; widen(cap.velocity, d2)
    cap.noteChannels[ch] = true
    // Transient occupancy: how many notes are sounding on each channel right now. Only the two verdicts below are kept.
    cap.held[ch] = (cap.held[ch] || 0) + 1
    if (cap.held[ch] > 1) cap.multi = true
    if (Object.values(cap.held).filter((n) => n > 0).length >= 3) cap.mpeSeen = true
    cap.low = cap.low == null ? d1 : Math.min(cap.low, d1)
    cap.high = cap.high == null ? d1 : Math.max(cap.high, d1)
  } else if (type === 0x80 || type === 0x90) { cap.noteOff++; if (cap.held[ch] > 0) cap.held[ch]-- }
  else if (type === 0xa0) widen(cap.polyAftertouch, d2)
  else if (type === 0xd0) widen(cap.channelPressure, d1)
  else if (type === 0xe0) widen(cap.pitchBend, (d2 << 7) | d1)
  else if (type === 0xb0) {
    if (d1 === 120 || d1 === 123) cap.held[ch] = 0   // all sound off, all notes off: nothing sounds on that channel now
    if (cap.cc[d1] || Object.keys(cap.cc).length < ccLimit) { cap.cc[d1] = cap.cc[d1] || range(); widen(cap.cc[d1], d2) }
  } else if (type === 0xc0) cap.programChange++
  return cap
}
// One message from one input: it counts in the total and in that input's own statistics. The input is
// known only by idHash, and there is room for MAX_CAPTURE_PORTS of them, so memory stays small however
// much is played.
export function captureFeed(cap, data, portId) {
  captureAdd(cap, data)
  if (portId == null) return cap
  const key = portKey(portId)
  let own = cap.ports[key]
  if (!own) { if (Object.keys(cap.ports).length >= MAX_CAPTURE_PORTS) return cap; own = cap.ports[key] = newCapture() }
  captureAdd(own, data, PORT_CC_LIMIT)
  return cap
}
// whatever arrives is rebuilt field by field, so only numbers of the known shape get through
export function normalizeCapture(c, depth = 0) {
  c = c && typeof c === 'object' ? c : {}
  const n = newCapture(), int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null)
  const rng = (r, hi) => { const o = range(); if (r && Number.isInteger(r.count) && r.count > 0 && int(r.min, 0, hi) != null && int(r.max, 0, hi) != null) { o.count = r.count; o.min = r.min; o.max = r.max } return o }
  for (const k of ['messages', 'noteOn', 'noteOff', 'programChange', 'clock', 'activeSensing', 'sysex', 'other']) n[k] = Number.isInteger(c[k]) && c[k] >= 0 ? c[k] : 0
  n.low = int(c.low, 0, 127); n.high = int(c.high, 0, 127)
  n.velocity = rng(c.velocity, 127); n.polyAftertouch = rng(c.polyAftertouch, 127); n.channelPressure = rng(c.channelPressure, 127); n.pitchBend = rng(c.pitchBend, 16383)
  for (const k of Object.keys(c.cc || {}).slice(0, 32)) { const cc = int(Number(k), 0, 127); if (cc != null) { const r = rng(c.cc[k], 127); if (r.count) n.cc[cc] = r } }
  for (const k of Object.keys(c.channels || {})) { const ch = int(Number(k), 1, 16); if (ch != null) n.channels[ch] = true }
  for (const k of Object.keys(c.noteChannels || {})) { const ch = int(Number(k), 1, 16); if (ch != null) n.noteChannels[ch] = true }
  n.mpeSeen = c.mpeSeen === true; n.multi = c.multi === true
  if (Array.isArray(c.sysexHeaders)) for (const h of c.sysexHeaders) if (typeof h === 'string' && SYSEX_HEX.test(h) && !n.sysexHeaders.includes(h) && n.sysexHeaders.length < SYSEX_HEADER_MAX) n.sysexHeaders.push(h)
  if (depth < 1) for (const k of Object.keys(c.ports || {}).slice(0, MAX_CAPTURE_PORTS)) if (/^p:/.test(k)) n.ports[k] = normalizeCapture(c.ports[k], depth + 1)
  return n
}
const span = (r) => (r.count ? { count: r.count, min: r.min, max: r.max } : null)
export function captureSummary(cap) {
  if (!cap) return null
  const ccs = Object.keys(cap.cc).map(Number).sort((a, b) => a - b)
  const headers = Array.isArray(cap.sysexHeaders) ? cap.sysexHeaders.slice(0, SYSEX_HEADER_MAX) : []
  return {
    ...(headers.length ? { sysexHeaders: headers } : {}),
    noteOn: cap.noteOn, noteOff: cap.noteOff, lowestNote: cap.low, highestNote: cap.high,
    velocity: cap.velocity.count ? { min: cap.velocity.min, max: cap.velocity.max } : null,
    polyAftertouch: span(cap.polyAftertouch), channelPressure: span(cap.channelPressure), pitchBend: span(cap.pitchBend),
    modWheel: cap.cc[1] ? { min: cap.cc[1].min, max: cap.cc[1].max } : null,
    sustainPedal: cap.cc[64] ? { min: cap.cc[64].min, max: cap.cc[64].max } : null,
    controllers: ccs.slice(0, 32).map((n) => ({ cc: n, count: cap.cc[n].count, min: cap.cc[n].min, max: cap.cc[n].max })),
    otherControllers: ccs.filter((n) => n !== 1 && n !== 64).map((n) => ({ cc: n, count: cap.cc[n].count, min: cap.cc[n].min, max: cap.cc[n].max })),
    channels: Object.keys(cap.channels).map(Number).sort((a, b) => a - b), messages: cap.messages,
    programChange: cap.programChange, sendsClock: cap.clock > 0, sendsActiveSensing: cap.activeSensing > 0, sysexMessages: cap.sysex
  }
}

// "One channel per note" is claimed only when notes were heard sounding together on 3 or more channels,
// each channel holding a single note at a time. Anything less is reported as the plain fact (which channels
// notes arrived on). Neither verdict keeps an order or a time.
export const mpeLike = (cap) => !!cap && cap.mpeSeen === true && cap.multi !== true
// Collision-free report ids: the short hash of the port id, with -2, -3 added when two ports hash alike
export function reportIds(ports) {
  const used = new Set()
  return (ports || []).map((p) => {
    const base = idHash(p && p.id)
    let id = base, n = 1
    while (used.has(id)) id = base + '-' + (++n)
    used.add(id)
    return id
  })
}
// one block per input port, in the same terms as the whole-capture summary
export function portSummaries(cap, inputs = []) {
  if (!cap) return []
  const rows = []
  const used = new Set()
  const uniq = (base) => { let id = base, n = 1; while (used.has(id)) id = base + '-' + (++n); used.add(id); return id }
  const seen = new Set()
  const add = (key, base, name) => {
    if (seen.has(key) || rows.length >= MAX_CAPTURE_PORTS) return
    seen.add(key)
    const own = cap.ports && cap.ports[key]
    const sum = own ? captureSummary(own) : null
    rows.push({ id: uniq(base), name, messages: own ? own.messages : 0, ...(sum ? {
      noteOn: sum.noteOn, noteOff: sum.noteOff, lowestNote: sum.lowestNote, highestNote: sum.highestNote, velocity: sum.velocity,
      polyAftertouch: sum.polyAftertouch, channelPressure: sum.channelPressure, pitchBend: sum.pitchBend,
      controllers: sum.controllers.slice(0, PORT_CC_LIMIT), programChange: sum.programChange, channels: sum.channels,
      noteChannels: Object.keys(own.noteChannels || {}).map(Number).sort((a, b) => a - b), sysexMessages: sum.sysexMessages,
      mpeLike: mpeLike(own)
    } : {}) })
  }
  const ids = reportIds(inputs)
  inputs.forEach((p, i) => add(portKey(p.id), ids[i], p.name || ''))
  for (const key of Object.keys(cap.ports || {})) add(key, idHash(key.slice(2)), '')
  return rows
}

/* ---------- the live checklist in step 2: what the keyboard has shown so far ---------- */
export const noteName = (n) => (Number.isInteger(n) && n >= 0 && n <= 127 ? noteNames.names[n % 12] + (Math.floor(n / 12) - 1) : '')
export const CHECKLIST = [
  ['keys', tr('Keys and velocity'), tr('Press a few keys, some softly and some hard')],
  ['sustain', tr('Sustain pedal'), tr('Press and release the pedal')],
  ['bend', tr('Pitch bend or mod wheel'), tr('Move a wheel or lever')],
  ['controls', tr('Extra buttons and controls'), tr('Press any other button, or turn a knob or slider')],
  ['channels', tr('MIDI channels'), tr('Shows up as soon as anything arrives')]
]
const upFirst = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)
// One row per CHECKLIST entry: { id, label, done, detail }. `detail` says what was heard, or what to do while it is not done.
export function checklistItems(cap) {
  const c = cap || newCapture()
  const s = captureSummary(c)
  const hint = Object.fromEntries(CHECKLIST.map(([id, , h]) => [id, h]))
  const out = []
  const add = (id, done, detail) => out.push({ id, label: CHECKLIST.find((x) => x[0] === id)[1], done: !!done, detail: done ? detail : hint[id] })
  const keysDone = s.noteOn > 0 && s.lowestNote != null && s.velocity
  const span = keysDone ? s.highestNote - s.lowestNote + 1 : 0
  add('keys', keysDone, keysDone ? tr('{0} ({1}), velocity {2} to {3}', s.lowestNote === s.highestNote ? noteName(s.lowestNote) : tr('{0} to {1}', noteName(s.lowestNote), noteName(s.highestNote)), countText(span, '{0} key', '{0} keys'), s.velocity.min, s.velocity.max) : '')
  add('sustain', !!s.sustainPedal, tr('Pedal heard'))
  add('bend', !!s.pitchBend || !!s.modWheel, tr('{0} heard', upFirst(listText([s.pitchBend && tr('pitch bend'), s.modWheel && tr('mod wheel')].filter(Boolean)))))
  const more = s.otherControllers.map((x) => x.cc)
  // only real controls and sound changes tick this row: a system message alone is not a button or a dial
  const extras = [more.length ? tr('controls {0}{1}', more.slice(0, 6).join(', '), more.length > 6 ? tr(' and more') : '') : '', s.programChange ? tr('sound change') : ''].filter(Boolean)
  add('controls', extras.length > 0, tr('{0} heard', upFirst(extras.join(', '))))
  if (!extras.length && s.sysexMessages) out[out.length - 1].detail = tr('System message heard; press a button or turn a dial')
  const chans = s.channels
  add('channels', chans.length > 0, `${countText(chans.length, '{0} channel', '{0} channels')} (${chans.slice(0, 16).join(', ')})` + (mpeLike(c) ? tr(', one note per channel') : ''))
  return out
}

/* ---------- the report ---------- */
// These values are part of the versioned report. Only localize the visible labels.
const GOALS = ['Key lights', 'Learning songs', 'Expression (pitch bend, pressure)', 'Playing wirelessly', 'Something else']
const FEATURES = ['Keylight finds my keyboard', 'Notes play', 'Key lights', 'Sustain pedal', 'Pitch bend or pressure']
export const DEVICE_GOALS = GOALS
export const DEVICE_FEATURES = FEATURES

const pickList = (list, allowed) => (Array.isArray(list) ? list.filter((x) => allowed.includes(x)) : [])
const num = (v) => (Number.isFinite(v) ? v : null)
const dateOnly = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d) : new Date().toISOString().slice(0, 10)

// Every field is copied by name and sanitised: anything else in the input (a serial, a path, a
// song title) has nowhere to go.
export function reportData(input = {}) {
  const redact = Array.isArray(input.redact) ? input.redact.map(String) : []
  const s = (v, max = NAME_MAX) => sanitizeText(v, max, { redact })
  const port = (p, id) => ({ name: s(p && p.name), manufacturer: s(p && p.manufacturer), idHash: id, state: s(p && p.state, 20), connection: s(p && p.connection, 20) })
  const ports = input.ports || {}
  const about = input.about || {}
  // Only the devices the person ticked reach this point (the wizard passes just those); how many were shown is a bare number.
  const hex4 = (v) => (typeof v === 'string' && /^0x[0-9a-f]{4}$/.test(v) ? v : '')
  const probe = input.usb && typeof input.usb === 'object' ? input.usb : null
  const picked = probe && probe.ok ? (Array.isArray(probe.devices) ? probe.devices : []).filter((d) => d && hex4(d.vendorId) && hex4(d.productId)).slice(0, USB_MAX).map((d) => ({
    vendorId: d.vendorId, productId: d.productId, product: s(d.product), manufacturer: s(d.manufacturer),
    bcdDevice: /^\d{1,3}\.\d{1,3}$/.test(d.bcdDevice) ? d.bcdDevice : '', class: s(d.class, 30)
  })) : []
  const usb = !probe ? null : probe.ok
    ? { available: true, source: s(probe.source, 30), shown: Number.isInteger(probe.shown) && probe.shown >= picked.length && probe.shown <= USB_MAX ? probe.shown : picked.length, devices: picked }
    : { available: false, source: '', reason: s(probe.reason, 40) || 'unknown', shown: 0, devices: [] }
  const lights = input.lights || {}
  const keysChosen = input.keys && input.keys.chosen
  return {
    schema: SCHEMA,
    schemaRevision: SCHEMA_REVISION,
    date: dateOnly(input.date),
    app: { version: s(input.app && input.app.version, 40), platform: s(input.app && input.app.platform, 20) },
    os: { platform: ({ darwin: 'macOS (Darwin kernel)', win32: 'Windows', linux: 'Linux' })[input.os && input.os.platform] || s(input.os && input.os.platform, 30), release: s(input.os && input.os.release, 40), arch: s(input.os && input.os.arch, 20), version: s(input.os && input.os.version, 40) },
    device: {
      name: s(about.name),
      goals: pickList(about.goals, GOALS),
      works: pickList(about.works, FEATURES),
      doesNotWork: pickList(about.doesNotWork, FEATURES),
      note: sanitizeText(about.note, NOTE_MAX, { redact, keepLines: true })
    },
    keys: { chosen: keysChosen && keysChosen !== 'auto' && Number.isInteger(Number(keysChosen)) ? Number(keysChosen) : 'auto', app: num(input.keys && input.keys.app) },
    midi: {
      sysex: !!input.sysex,
      inputs: (ports.inputs || []).slice(0, 24).map((p, i, all) => port(p, reportIds(all)[i])),
      outputs: (ports.outputs || []).slice(0, 24).map((p, i, all) => port(p, reportIds(all)[i])),
      identity: (input.identity || []).slice(0, 24).map((r) => ({
        port: s(r.port), manufacturerId: s(r.manufacturerId, 12), family: s(r.family, 8), model: s(r.model, 8), version: s(r.version, 16), versionBytes: s(r.versionBytes, 16)
      }))
    },
    usb,
    capture: input.capture ? (() => { const n = normalizeCapture(input.capture); const sum = captureSummary(n); sum.ports = portSummaries(n, ports.inputs || []).map((r) => ({ ...r, name: s(r.name) })); return sum })() : null,
    lights: {
      route: s(lights.route, 40), tested: !!lights.tested,
      result: ['yes', 'partly', 'no'].includes(lights.result) ? lights.result : '',
      colours: pickList(lights.colours, LIGHT_COLOURS),
      probe: lightProbeData(lights.probe)
    },
    keyLights: keyLightsData(input.keyLights, s)
  }
}
// What a key-light keyboard (the PartyKeys family) was detected as and why its lights are or aren't on. Every field is an enum, a number
// or a short sanitised string: a port name never goes in here (the port lists above already carry it).
const KEY_PROFILES = ['palette71', 'rgb15', 'popu', 'none']
const KEY_STATES = ['none', 'unavailable', 'starting', 'ready', 'sent', 'error']
const KEY_MODES = ['one', 'hands', 'rgb']
const KEY_REASONS = ['unsupported', 'no-output', 'no-sysex', 'unpaired']
function keyLightsData(input, s) {
  if (!input || typeof input !== 'object') return null
  const note = (v) => (Number.isInteger(v) && v >= 0 && v <= 127 ? v : null)
  return {
    profile: KEY_PROFILES.includes(input.profile) ? input.profile : 'none',
    mode: KEY_MODES.includes(input.mode) ? input.mode : 'one',
    state: KEY_STATES.includes(input.state) ? input.state : 'none',
    detail: s(input.detail, 80),
    reason: KEY_REASONS.includes(input.reason) ? input.reason : '',
    sysex: !!input.sysex, paired: !!input.paired,
    low: note(input.low), high: note(input.high),
    units: Number.isInteger(input.units) && input.units >= 0 && input.units <= 8 ? input.units : 0,
    frames: Number.isInteger(input.frames) && input.frames >= 0 ? input.frames : 0
  }
}
// The guided light probe (Support my device, step 2): which of the fixed probe ids were sent and which one the person said lit their keys.
// Only ids from the fixed list get through, so nothing typed can reach the report.
const PROBE_IDS = LIGHT_PROBES.map((p) => p.id)
function lightProbeData(input) {
  const o = input && typeof input === 'object' ? input : {}
  const tested = PROBE_IDS.filter((id) => Array.isArray(o.tested) && o.tested.includes(id))
  const matched = PROBE_IDS.includes(o.matched) ? o.matched : ''
  const lit = PROBE_IDS.filter((id) => Array.isArray(o.lit) && o.lit.includes(id))
  return { tested, lit, matched }
}
const probeLabel = (id) => (LIGHT_PROBES.find((p) => p.id === id) || { label: id }).label
// When several lines lit, the most specific one is the mode that gets used (a finger line implies the plainer ones would also light something)
export const SOFT_SYNTH = /microsoft gs wavetable|wavetable synth|fluidsynth|timidity/i
export const PROBE_PRIORITY = ['finger-channels', 'split-ch1-2', 'note-ch4', 'aftertouch-ch3-off3', 'note-ch1']
export function pickLitProbe(lit) {
  const ids = Array.isArray(lit) ? lit : []
  const id = PROBE_PRIORITY.find((x) => ids.includes(x)) || LIGHT_PROBES.map((p) => p.id).find((x) => ids.includes(x))
  return LIGHT_PROBES.find((p) => p.id === id) || null
}
export const LIGHT_COLOURS = ['More than one colour', 'One colour only', 'Some keys stayed lit afterwards']

// user text in the readable half: nothing that could open a fence, a quote, a table or markup
const md = (v) => String(v == null ? '' : v).replace(/[`~]/g, "'").replace(/</g, '\u2039').replace(/>/g, '\u203a').replace(/\|/g, '\u00a6').replace(/\r?\n/g, ' ')
const dash = (v) => (v === '' || v == null ? '-' : v)
// "macOS 27.0 (Darwin 27.0.0) arm64", or what is known; Windows shows the system's own name string
function systemText(o) {
  const rel = dash(md(o.release)), arch = md(o.arch)
  const head = o.version && /^macOS/.test(o.platform) ? `macOS ${md(o.version)} (Darwin ${rel})` : o.version && o.platform === 'Windows' ? `${md(o.version)} (build ${rel})` : `${dash(md(o.platform))} ${rel}`
  return (head + ' ' + dash(arch)).trim()
}
const rangeText = (r) => (r ? `${r.count} seen, ${r.min}-${r.max}` : 'not seen')

export function buildReport(input) {
  const d = reportData(input)
  const out = []
  const line = (t = '') => out.push(t)
  line('Keylight device report')
  line('schema: ' + d.schema)
  line('date: ' + d.date)
  line()
  line('Device: ' + (md(d.device.name) || 'not given'))
  line('Wants to: ' + (d.device.goals.join(', ') || 'not given'))
  line(`Keylight: ${dash(md(d.app.version))} (${dash(md(d.app.platform))})`)
  line('System: ' + systemText(d.os))
  line('Number of keys: ' + (d.keys.chosen === 'auto' ? 'automatic' : d.keys.chosen) + (d.keys.app ? ` (Keylight uses ${d.keys.app})` : ''))
  line()
  line(`MIDI inputs (${d.midi.inputs.length}):`)
  for (const p of d.midi.inputs) line(`  - ${dash(md(p.name))} | maker: ${dash(md(p.manufacturer))} | id: ${p.idHash} | ${dash(p.state)} | ${dash(p.connection)}`)
  line(`MIDI outputs (${d.midi.outputs.length}):`)
  for (const p of d.midi.outputs) line(`  - ${dash(md(p.name))} | maker: ${dash(md(p.manufacturer))} | id: ${p.idHash} | ${dash(p.state)} | ${dash(p.connection)}`)
  line('System exclusive allowed: ' + (d.midi.sysex ? 'yes' : 'no'))
  line('Identity replies (' + d.midi.identity.length + '):')
  if (!d.midi.identity.length) line('  none')
  for (const r of d.midi.identity) line(`  - ${dash(md(r.port))} | maker ${dash(md(r.manufacturerId))} | family ${dash(r.family)} | model ${dash(r.model)} | firmware ${dash(r.version)}`)
  if (d.usb && !d.usb.available) line('USB probe unavailable: ' + (d.usb.reason === 'not available' ? 'not supported here' : md(d.usb.reason)))
  else line('USB devices: ' + (d.usb ? `${d.usb.devices.length} of ${d.usb.shown} shown (${dash(d.usb.source)}); only the ticked ones are listed` : 'not available'))
  if (d.usb) for (const u of d.usb.devices) line(`  - ${dash(md(u.product))} | maker: ${dash(md(u.manufacturer))} | vendor ${dash(u.vendorId)} | product ${dash(u.productId)} | release ${dash(u.bcdDevice)} | class ${dash(u.class)}`)
  const c = d.capture
  if (c) {
    line('Key press test (statistics only):')
    line(`  notes on/off: ${c.noteOn}/${c.noteOff} | lowest ${dash(c.lowestNote)} | highest ${dash(c.highestNote)} | velocity ${c.velocity ? c.velocity.min + '-' + c.velocity.max : 'none'}`)
    line(`  polyphonic aftertouch: ${rangeText(c.polyAftertouch)} | channel pressure: ${rangeText(c.channelPressure)} | pitch bend: ${rangeText(c.pitchBend)}`)
    line(`  mod wheel: ${c.modWheel ? c.modWheel.min + '-' + c.modWheel.max : 'not seen'} | sustain pedal: ${c.sustainPedal ? c.sustainPedal.min + '-' + c.sustainPedal.max : 'not seen'}`)
    line('  other controllers: ' + (c.otherControllers.map((x) => `CC${x.cc} ${x.min}-${x.max}`).join(', ') || 'none') + ' | channels: ' + (c.channels.join(', ') || 'none'))
    line(`  clock: ${c.sendsClock ? 'yes' : 'no'} | active sensing: ${c.sendsActiveSensing ? 'yes' : 'no'}`)
    if (c.sysexHeaders && c.sysexHeaders.length) line('  system exclusive starts (first bytes only): ' + c.sysexHeaders.join(' | '))
    line('Per input port (the same test, counted separately):')
    for (const p of c.ports) {
      line(`  ${dash(md(p.name))} | id: ${p.id} | messages: ${p.messages}`)
      if (!p.messages) { line('    nothing received'); continue }
      line(`    notes on/off: ${p.noteOn}/${p.noteOff} | lowest ${dash(p.lowestNote)} | highest ${dash(p.highestNote)} | velocity ${p.velocity ? p.velocity.min + '-' + p.velocity.max : 'none'} | channels: ${p.channels.join(', ') || 'none'}${p.mpeLike ? ' | notes sounded together on separate channels, one note each' : p.noteChannels.length >= 3 ? ' | notes arrived on channels ' + p.noteChannels.join(', ') : ''}`)
      line(`    polyphonic aftertouch: ${rangeText(p.polyAftertouch)} | channel pressure: ${rangeText(p.channelPressure)} | pitch bend: ${rangeText(p.pitchBend)}`)
      line('    controllers: ' + (p.controllers.map((x) => `CC${x.cc} ${x.min}-${x.max}`).join(', ') || 'none') + ` | program changes: ${p.programChange} | system exclusive: ${p.sysexMessages}`)
    }
  } else line('Key press test: skipped')
  if (d.lights.probe.tested.length) line(`Light probe: tried ${d.lights.probe.tested.join(', ')} | lit my keys: ${d.lights.probe.matched ? d.lights.probe.matched + ' (' + probeLabel(d.lights.probe.matched) + ')' : 'none of them'}${d.lights.probe.lit.length > 1 ? ' | ticked as lit: ' + d.lights.probe.lit.join(', ') : ''}`)
  line('Lights check: ' + (d.lights.tested ? `${d.lights.result || 'no answer'}${d.lights.colours.length ? ' (' + d.lights.colours.join(', ') + ')' : ''}` : 'skipped') + ` | route: ${dash(md(d.lights.route))}`)
  if (d.keyLights) {
    const k = d.keyLights
    line(`Key lights: profile ${k.profile} | colour mode ${k.mode} | status ${k.state}${k.detail ? ' (' + md(k.detail) + ')' : ''} | system exclusive ${k.sysex ? 'allowed' : 'not allowed'} | input ${k.paired ? 'paired' : 'not paired'}${k.reason ? ' | reason ' + k.reason : ''}`)
    line(`  keys lit: ${k.low == null ? 'not known yet' : k.low + '-' + k.high}${k.units ? ' | units found ' + k.units : ''} | frames written ${k.frames}`)
  }
  line('Works: ' + (d.device.works.join(', ') || 'not given'))
  line('Does not work: ' + (d.device.doesNotWork.join(', ') || 'not given'))
  if (d.device.note) { line('Note:'); for (const l of d.device.note.split('\n')) line('  > ' + md(l)) } else line('Note: none')
  line()
  const json = JSON.stringify(d, null, 2)
  const fence = '`'.repeat(Math.max(3, Math.max(0, ...(json.match(/`+/g) || []).map((r) => r.length)) + 1))   // longer than any run inside
  line(fence + 'json')
  line(json)
  line(fence)
  line()
  line('Excluded: ' + EXCLUDED + '.')
  line('Nothing is sent automatically. Review this report, then paste or attach it yourself.')
  return out.join('\n')
}

export const reportSize = (text) => ({ chars: text.length, bytes: new TextEncoder().encode(text).length })

// the short lines the GitHub issue starts with: counts and answers, never the report itself
export function summaryLines(input) {
  const d = reportData(input)
  const lines = [`MIDI ports: ${d.midi.inputs.length} in, ${d.midi.outputs.length} out`]
  lines.push('Identity reply: ' + (d.midi.identity.length ? d.midi.identity.map((r) => `maker ${r.manufacturerId}`).join('; ') : 'none'))
  if (d.usb && d.usb.devices.length) lines.push(`USB: ${d.usb.devices[0].vendorId}:${d.usb.devices[0].productId}`)
  lines.push('Key press test: ' + (d.capture ? `${d.capture.noteOn} notes` : 'skipped'))
  lines.push('Lights check: ' + (d.lights.tested ? d.lights.result || 'no answer' : 'skipped'))
  if (d.lights.probe.tested.length) lines.push(`Light probe: ${d.lights.probe.tested.length} tried, lit: ${d.lights.probe.lit.length > 1 ? d.lights.probe.lit.join(', ') : d.lights.probe.matched || 'none'}`)
  return lines
}

// A fixed address with a short title and body. Longer text is cut until the whole address fits;
// the report is never in it.
export function buildIssueUrl(input) {
  const d = reportData(input)
  const name = sanitizeText(d.device.name, 40).replace(/%/g, '') || 'my keyboard'
  const title = 'Support request: ' + name
  const head = [`Device: ${name}`, `System: ${[d.os.platform, d.os.release, d.os.arch].filter(Boolean).join(' ') || 'unknown'}`, `Keylight: ${d.app.version || 'unknown'}`, '', ...summaryLines(input).map((l) => '- ' + l), '']
  const tail = 'Please paste or attach the report (Copy report or Save as file in Keylight, Settings, Support my device).'
  const make = (lines) => `${ISSUE_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent([...lines, tail].join('\n').replace(/%/g, ''))}`
  let lines = head
  let url = make(lines)
  while (url.length > ISSUE_URL_MAX && lines.length > 3) { lines = lines.slice(0, -1); url = make(lines) }
  if (url.length > ISSUE_URL_MAX) url = `${ISSUE_URL}?title=${encodeURIComponent('Support request')}&body=${encodeURIComponent(tail)}`
  return url
}

// A typed name can carry a control character or a Unicode line separator; the mail rules refuse those percent-encoded
// (host-policy.js, LinkPolicy.swift), so they are made plain spaces here and a real name never makes the mail invalid.
const mailSafe = (t) => t.replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]/g, (c) => (c === '\n' ? '\n' : ' '))

// The iPhone/iPad alternative to the issue form: a mail to support with the same short lines in the body. The whole
// address is kept under MAILTO_MAX by dropping summary lines, and a literal % is removed first so no value ever reads
// as a twice-encoded one (the link rules in LinkPolicy.swift and host-policy.js refuse that). The report itself is
// never in the mail: the person attaches the shared file.
export function buildSupportMailto(input) {
  const d = reportData(input)
  const name = mailSafe(sanitizeText(d.device.name, 40)).replace(/%/g, '') || 'my keyboard'
  const subject = 'Keyboard support: ' + name
  const head = [`Device: ${name}`, `System: ${[d.os.platform, d.os.release, d.os.arch].filter(Boolean).join(' ') || 'unknown'}`, `Keylight: ${d.app.version || 'unknown'}`, '', ...summaryLines(input).map((l) => '- ' + l), '']
  const tail = 'The full report is ready in Keylight, under Settings, Support my device. Copy the report into this email or attach the saved file.'
  const make = (lines) => 'mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent(mailSafe(subject)) + '&body=' + encodeURIComponent(mailSafe([...lines, tail].join('\n')).replace(/%/g, ''))
  let lines = head
  let url = make(lines)
  while (url.length > MAILTO_MAX && lines.length > 3) { lines = lines.slice(0, -1); url = make(lines) }
  if (url.length > MAILTO_MAX) url = 'mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent('Keyboard support') + '&body=' + encodeURIComponent(tail)
  return url
}

/* ---------- USB checklist: nothing is guessed to be relevant, but what shares a word with a MIDI port is ticked ---------- */
const GENERIC = new Set(['usb', 'midi', 'device', 'devices', 'port', 'ports', 'input', 'output', 'audio', 'the', 'and', 'for', 'with', 'ltd', 'inc', 'corp', 'corporation', 'company', 'limited', 'gmbh', 'electronics', 'technology', 'technologies', 'generic', 'standard', 'unknown', 'not', 'reported'])
const tokens = (text) => String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !GENERIC.has(t) && !/^\d+$/.test(t))
// one boolean per device: true when its product or maker text shares a word with any MIDI port name or maker
export function defaultUsbPicks(devices, portList) {
  const known = new Set()
  for (const p of portList || []) for (const t of [...tokens(p && p.name), ...tokens(p && p.manufacturer)]) known.add(t)
  return (Array.isArray(devices) ? devices : []).map((d) => !!d && [...tokens(d.product), ...tokens(d.manufacturer)].some((t) => known.has(t)))
}
// the best guess for "Device": the first input that is not a pedal or expression sub-port, else an identity reply's port
export function guessDeviceName(inputs, identity) {
  const SUB = /pedal|expression|sensor|loopback|iac|session|network|through|virtual|bus \d/i
  const first = (inputs || []).find((p) => p && p.name && !SUB.test(p.name))
  if (first) return first.name
  const reply = (identity || []).find((r) => r && r.port)
  return reply ? reply.port : ''
}

/* ---------- a stand-in keyboard for screenshots and the self-test (?devicefake=1) ---------- */
export function fakeMidiAccess({ openDelay = 0, openFails = false } = {}) {
  const listeners = new Set()
  const input = { id: 'fake-in-1', name: 'Example Keyboard', manufacturer: 'Example Maker', state: 'connected', connection: 'closed', type: 'input',
    open: async () => { if (openDelay) await wait(openDelay); if (openFails) throw new Error('refused'); return input },
    listenerCount: () => listeners.size,
    addEventListener: (t, fn) => { if (t === 'midimessage') listeners.add(fn) }, removeEventListener: (t, fn) => listeners.delete(fn) }
  const output = { id: 'fake-out-1', name: 'Example Keyboard', manufacturer: 'Example Maker', state: 'connected', connection: 'closed', type: 'output',
    open: async () => output,
    send(data) {
      if (data[1] === 0x7e && data[3] === 0x06 && data[4] === 0x01) {
        setTimeout(() => { for (const fn of listeners) fn({ data: new Uint8Array([0xf0, 0x7e, 0x00, 0x06, 0x02, 0x00, 0x21, 0x10, 0x04, 0x00, 0x15, 0x00, 0x02, 0x01, 0x00, 0x03, 0xf7]) }) }, 30)
      }
    } }
  return { sysexEnabled: true, inputs: new Map([[input.id, input]]), outputs: new Map([[output.id, output]]), fake: true }
}
export const fakeUsb = async () => ({ ok: true, source: 'system_profiler', devices: [
  { vendorId: '0x1234', productId: '0x0042', product: 'Example Keyboard', manufacturer: 'Example Maker', bcdDevice: '1.05', class: 'audio' },
  { vendorId: '0x1235', productId: '0x1000', product: 'Example Pedal', manufacturer: 'Example Maker', bcdDevice: '1.00', class: '' },
  { vendorId: '0x2936', productId: '0x1202', product: 'Tracking Camera', manufacturer: 'Sensorco', bcdDevice: '3.94', class: '' },
  { vendorId: '0x046d', productId: '0xc077', product: 'USB Optical Mouse', manufacturer: 'Mousecorp', bcdDevice: '72.00', class: '' },
  { vendorId: '0x0781', productId: '0x5581', product: 'USB Drive', manufacturer: 'Diskco', bcdDevice: '1.00', class: '' }],
  os: { platform: 'darwin', release: '27.0.0', arch: 'arm64', version: '27.0' }, redact: [] })

/* ---------- the dialog ---------- */
const STEPS = ['detect', 'test', 'about', 'review', 'send']
const COUNT_CHOICES = [25, 32, 37, 48, 49, 61, 76, 88]
const CAPTURE_MS = 10000, IDENTITY_MS = 1500

export function mountDeviceSupport(ctx) {
  const $ = (id) => document.getElementById(id)
  const dialog = $('deviceDialog')
  if (!dialog) return null
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches
  const st = {
    step: 0, detected: false, busy: false, ports: { inputs: [], outputs: [] }, identity: [], sysex: false, usb: null, os: null, redact: [],
    usbPick: new Set(), usbChoice: new Map(), usbReason: '', nameTouched: false, capture: null, capturing: null, lights: { tested: false, result: '', colours: [] }, keys: 'auto',
    probe: { port: '', running: '', tested: [], lit: [], applied: '' },
    about: { name: '', goals: [], works: [], doesNotWork: [], note: '' }
  }
  const fake = !!ctx.fake
  const ios = !!ctx.ios            // iPhone/iPad: no USB probe, and email and share instead of the issue form
  const say = (id, text) => { const el = $(id); if (el) el.textContent = text }
  const ports = (kind) => { const m = ctx.getMidi(); return m ? [...(kind === 'in' ? m.inputs : m.outputs).values()] : [] }
  const portRow = (p) => ({ id: p.id, name: p.name, manufacturer: p.manufacturer, state: p.state, connection: p.connection })

  /* ----- step 1: detect ----- */
  const detectRun = { id: 0, listeners: [], wake: null }
  function cancelDetect() {
    detectRun.id++
    for (const [port, fn] of detectRun.listeners) { try { port.removeEventListener('midimessage', fn) } catch (_e) {} }
    detectRun.listeners = []
    if (detectRun.wake) detectRun.wake()
    if (st.busy) { st.busy = false; $('dsDetectBtn').disabled = false }
  }
  async function detect() {
    if (st.busy) return
    const run = ++detectRun.id
    const alive = () => run === detectRun.id
    st.busy = true
    $('dsDetectBtn').disabled = true
    say('dsDetectState', tr('Looking…'))
    const midi = ctx.getMidi()
    st.ports = { inputs: ports('in').map(portRow), outputs: ports('out').map(portRow) }
    st.sysex = !!(midi && midi.sysexEnabled)
    st.identity = []
    paintDetect()
    if (midi && st.sysex) {
      const heard = new Map()
      for (const input of ports('in')) {
        const fn = (ev) => { const r = parseIdentityReply(ev.data); if (r) heard.set(input.id + '|' + r.manufacturerId + r.family + r.model + r.versionBytes, { port: input.name, ...r }) }
        detectRun.listeners.push([input, fn])          // recorded before anything is awaited
        try { input.addEventListener('midimessage', fn); if (input.open) await input.open() } catch (_e) { try { input.removeEventListener('midimessage', fn) } catch (_e2) {} }
        if (!alive()) return
      }
      for (const output of ports('out')) { try { if (output.open) await output.open(); if (!alive()) return; output.send(INQUIRY) } catch (_e) {} }
      await new Promise((resolve) => { const t = setTimeout(resolve, fake ? 200 : IDENTITY_MS); detectRun.wake = () => { clearTimeout(t); resolve() } })
      detectRun.wake = null
      if (!alive()) return
      for (const [port, fn] of detectRun.listeners) { try { port.removeEventListener('midimessage', fn) } catch (_e) {} }
      detectRun.listeners = []
      st.identity = [...heard.values()]
    }
    try {
      const probe = ios || !ctx.usbProbe ? null : await ctx.usbProbe()
      if (probe && probe.ok) {
        st.usb = probe; st.usbReason = ''; st.os = probe.os; st.redact = probe.redact || []
        // A device keeps the choice the person made for it, also when they ticked nothing at all; only a device
        // seen for the first time gets the default.
        const defaults = defaultUsbPicks(probe.devices, st.ports.inputs.concat(st.ports.outputs))
        probe.devices.forEach((d, i) => { if (!st.usbChoice.has(usbKey(d))) st.usbChoice.set(usbKey(d), defaults[i]) })
        st.usbPick = new Set(probe.devices.slice(0, USB_MAX).map((d, i) => i).filter((i) => st.usbChoice.get(usbKey(probe.devices[i]))))
      } else { st.usb = null; st.usbPick = new Set(); st.usbReason = probe && probe.reason ? String(probe.reason) : ''; if (probe && probe.os) { st.os = probe.os; st.redact = probe.redact || [] } }
    } catch (_e) { st.usb = null; st.usbPick = new Set() }
    if (!alive()) return
    if (!st.nameTouched && !$('dsName').value) {
      $('dsName').value = sanitizeText(guessDeviceName(st.ports.inputs, st.identity), NAME_MAX, { redact: st.redact })
      if ($('dsNameHint')) $('dsNameHint').hidden = !$('dsName').value
    }
    st.detected = true
    st.busy = false
    $('dsDetectBtn').disabled = false
    $('dsDetectBtn').textContent = tr('Look again')
    paintDetect()
  }
  const usbKey = (d) => [d.vendorId, d.productId, d.product].join('|')
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
  function portCard(p, kind) {
    const card = el('li', 'ds-port')
    const top = el('div', 'ds-port-top')
    top.append(el('strong', '', p.name || tr('Unnamed port')), el('span', 'ds-pill' + (p.state === 'connected' ? ' on' : ''), p.state || 'unknown'))
    card.append(top, el('span', 'ds-port-meta', tr('{0} · {1} · id {2} · {3}', kind, p.manufacturer || tr('maker not reported'), idHash(p.id), p.connection || tr('unknown'))))
    return card
  }
  function paintDetect() {
    const list = $('dsPorts')
    list.replaceChildren(...st.ports.inputs.map((p) => portCard(p, 'input')), ...st.ports.outputs.map((p) => portCard(p, 'output')))
    $('dsNoPorts').hidden = st.ports.inputs.length + st.ports.outputs.length > 0
    const id = $('dsIdentity')
    id.replaceChildren()
    if (!st.sysex) id.append(el('p', 'ds-muted', tr('Your keyboard was not asked for its identity: system exclusive messages are not allowed here.')))
    else if (!st.identity.length) id.append(el('p', 'ds-muted', st.detected ? tr('No identity reply. Many keyboards do not send one, and that is fine.') : tr('Asking each port who it is…')))
    for (const r of st.identity) {
      const row = el('div', 'ds-ident')
      row.append(el('strong', '', r.port || tr('Port')), el('span', '', tr('Maker code {0} · family {1} · model {2} · firmware {3}', r.manufacturerId, r.family, r.model, r.version)))
      id.append(row)
    }
    const usb = $('dsUsb')
    usb.replaceChildren()
    if (!st.detected) return
    const where = ctx.platform === 'Android' || ios ? tr('this device') : tr('this computer')
    if (!st.usb) usb.append(el('p', 'ds-muted', tr('USB details: not available on {0}.', where)))
    else if (!st.usb.devices.length) usb.append(el('p', 'ds-muted', tr('No USB devices were listed besides hubs. A Bluetooth keyboard will not appear here.')))
    else {
      usb.append(el('p', 'ds-muted', tr('USB devices found. Tick the ones that belong to your keyboard or its accessories. Only ticked devices go into the report; unticked ones stay on this computer. Unticking a USB device removes its USB line only. The names of your MIDI ports are part of the report: you will see them on the Review step before anything is shared.')))
      const list = el('div', 'ds-usb-list')
      st.usb.devices.slice(0, USB_MAX).forEach((u, i) => {
        const label = el('label', 'ds-check ds-usb')
        const box = el('input'); box.type = 'checkbox'; box.checked = st.usbPick.has(i)
        box.onchange = () => { if (box.checked) st.usbPick.add(i); else st.usbPick.delete(i); st.usbChoice.set(usbKey(u), box.checked) }
        const text = el('span', 'ds-usb-text')
        text.append(el('strong', '', u.product || tr('USB device')), el('span', 'ds-muted', `${u.manufacturer || tr('maker not reported')} · ${String(u.vendorId).slice(2)}:${String(u.productId).slice(2)}`))
        label.append(box, text)
        list.append(label)
      })
      usb.append(list)
      if (st.usb.devices.length > USB_MAX) usb.append(el('p', 'ds-muted', tr('Showing the first {0} of {1} USB devices.', USB_MAX, st.usb.devices.length)))
    }
    paintProbe()
    say('dsDetectState', tr('{0}, {1}', countText(st.ports.inputs.length, '{0} input', '{0} inputs'), countText(st.ports.outputs.length, '{0} output', '{0} outputs')))
  }

  /* ----- step 2: test ----- */
  const capture = { cap: null, timer: null, tick: null }
  // a port the app has not bound is listened to directly; a bound one reaches feed() from the app's handler
  const bound = () => (ctx.boundInputs ? ctx.boundInputs() : [])
  let direct = [], captureRun = 0
  function stopCapture(done = true) {
    captureRun++                                  // an unfinished start() sees this and does nothing more
    clearTimeout(capture.timer); clearInterval(capture.tick)
    for (const [port, fn] of direct) { try { port.removeEventListener('midimessage', fn) } catch (_e) {} }
    direct = []
    if (!st.capturing) return
    st.capturing = null
    $('dsCaptureBtn').textContent = done ? tr('Run it again') : tr('Start')
    $('dsCaptureBar').style.setProperty('--p', '0')
    say('dsCaptureLive', '')
    if (done) st.capture = capture.cap
    paintCapture()
  }
  // portId: which input the message came from (counted per input as well as in the total)
  function feed(data, portId) { if (st.capturing && capture.cap) { captureFeed(capture.cap, data, portId); paintLive() } }
  async function startCapture() {
    if (st.capturing) { stopCapture(true); return }
    capture.cap = newCapture()
    st.capturing = true
    const run = ++captureRun
    for (const input of ports('in')) {
      // Every input is listened to, and the binding is read when a message arrives: one the app has
      // bound reaches feed() through the app already, so counting it here too would double it, and one
      // it unbinds mid-test would otherwise be lost.
      const fn = (ev) => { if (!bound().some((p) => p && p.id === input.id)) feed(ev.data, input.id) }
      direct.push([input, fn])                    // recorded before anything is awaited, so any exit cleans it up
      try { input.addEventListener('midimessage', fn); if (input.open) await input.open() } catch (_e) { try { input.removeEventListener('midimessage', fn) } catch (_e2) {} }
      if (run !== captureRun) return
    }
    const started = performance.now()
    $('dsCaptureBtn').textContent = tr('Stop')
    say('dsCaptureState', tr('Press a few keys, move the wheels, use the pedal…{0}', ios ? '' : tr(' (or just move a hand above a sensor)')))
    capture.tick = setInterval(() => $('dsCaptureBar').style.setProperty('--p', String(Math.min(1, (performance.now() - started) / CAPTURE_MS))), 100)
    capture.timer = setTimeout(() => stopCapture(true), CAPTURE_MS)
    paintLive()
  }
  function paintLive() {
    const c = capture.cap
    say('dsCaptureLive', c ? tr('{0} key presses, {1} messages so far', c.noteOn, c.messages) : '')
    scheduleChecklist()
  }
  // The checklist ticks as messages arrive. A burst (a wheel sends hundreds a second) repaints once per frame.
  let checklistQueued = false
  function scheduleChecklist() {
    if (checklistQueued) return
    checklistQueued = true
    const run = () => { checklistQueued = false; if (typeof document !== 'undefined') paintChecklist() }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run); else setTimeout(run, 16)
  }
  function paintChecklist() {
    const list = $('dsChecklist')
    if (!list) return
    const items = checklistItems(st.capturing ? capture.cap : st.capture)
    const rows = items.map((it) => {
      const li = el('li', 'ds-item' + (it.done ? ' done' : ''))
      li.dataset.item = it.id
      const text = el('span', 'ds-item-text')
      text.append(el('strong', '', it.label), el('span', 'ds-muted', it.detail))
      li.append(el('span', 'ds-tick'), text, el('span', 'sr-only', it.done ? tr('Done') : tr('Not yet')))
      return li
    })
    list.replaceChildren(...rows)
  }
  function paintCapture() {
    const s = captureSummary(st.capture)
    const box = $('dsCaptureResult')
    box.replaceChildren()
    paintChecklist()
    if (!s) { say('dsCaptureState', tr('Optional. Takes 10 seconds. Only counts and ranges are kept, never the notes you play.')); return }
    if (!s.messages) { say('dsCaptureState', tr('Nothing arrived from any input. Is it switched on and chosen?')); return }
    say('dsCaptureState', tr('Done. This is all that will be in the report:'))
    const rows = [
      [tr('Key presses'), tr('{0} on, {1} off', s.noteOn, s.noteOff)], [tr('Lowest and highest key'), s.lowestNote == null ? tr('none') : tr('{0} to {1}', s.lowestNote, s.highestNote)],
      [tr('Velocity'), s.velocity ? tr('{0} to {1}', s.velocity.min, s.velocity.max) : tr('none')], [tr('Aftertouch or pressure'), s.polyAftertouch || s.channelPressure ? listText([s.polyAftertouch && tr('per key'), s.channelPressure && tr('whole keyboard')].filter(Boolean)) : tr('not seen')],
      [tr('Pitch bend and mod wheel'), listText([s.pitchBend && tr('pitch bend'), s.modWheel && tr('mod wheel')].filter(Boolean)) || tr('not seen')], [tr('Sustain pedal'), s.sustainPedal ? tr('seen') : tr('not seen')],
      [tr('Other controls'), s.otherControllers.map((x) => 'CC' + x.cc).join(', ') || tr('none')], [tr('Channels'), s.channels.join(', ') || tr('none')]
    ]
    for (const [k, v] of rows) { const r = el('div', 'ds-row'); r.append(el('span', '', k), el('strong', '', v)); box.append(r) }
    // one block per input: which port sent what
    const named = portSummaries(normalizeCapture(st.capture), st.ports.inputs)
    for (const p of named) {
      const blk = el('div', 'ds-port-stats')
      blk.append(el('strong', '', p.name || tr('Input {0}', p.id)))
      if (!p.messages) { blk.append(el('span', 'ds-muted', tr('nothing received'))); box.append(blk); continue }
      const bits = [countText(p.messages, '{0} message', '{0} messages'), p.noteOn ? countText(p.noteOn, '{0} note', '{0} notes') : '', p.channelPressure ? tr('pressure') : '', p.pitchBend ? tr('pitch bend') : '', p.polyAftertouch ? tr('per-key pressure') : '',
        p.controllers.length ? tr('controls {0}', p.controllers.map((x) => 'CC' + x.cc).join(', ')) : '', p.channels.length ? tr('channels {0}', p.channels.join(', ')) : '', p.mpeLike ? tr('notes sounded together on separate channels') : p.noteChannels.length >= 3 ? tr('notes arrived on channels {0}', p.noteChannels.join(', ')) : '']
      blk.append(el('span', 'ds-muted', bits.filter(Boolean).join(' · ')))
      box.append(blk)
    }
  }
  function lightsReady() { return !!(ctx.canTestLights && ctx.canTestLights()) }
  function paintLights() {
    const ready = lightsReady()
    const busy = ready && !!(ctx.lightsBusy && ctx.lightsBusy())
    $('dsLightsBtn').disabled = !ready || busy
    const why = ctx.lightsNote ? ctx.lightsNote() : ''
    say('dsLightsState', busy ? tr('Testing the lights now. Watch your keys.') : ready ? tr('Optional. A light runs across the keys. Nothing new is sent to your keyboard: this is the same test as Test lights in Settings.') : why ? tr('Not available: {0}', why) : tr('Not available: Keylight has no way to light this keyboard yet, which is exactly what the report helps with.{0}', outputsNow().length ? tr(' Try Probe key lights below.') : ''))
    $('dsLightsAsk').hidden = !st.lights.tested
    for (const r of document.querySelectorAll('input[name="dsLights"]')) r.checked = r.value === st.lights.result
    for (const c of document.querySelectorAll('input[name="dsColour"]')) c.checked = st.lights.colours.includes(c.value)
  }
  // the test greys its own button for a moment (Settings' Test lights does too): come back to a ready button when it is over
  function repaintWhenIdle(tries = 0) {
    if (!ctx.lightsBusy || !ctx.lightsBusy() || tries > 60) { paintLights(); return }
    setTimeout(() => repaintWhenIdle(tries + 1), 300)
  }
  function runLights() { if (!lightsReady()) return; st.lights.tested = true; ctx.testLights(); paintLights(); repaintWhenIdle(); const first = document.querySelector('input[name="dsLights"]'); if (first) first.focus() }
  function paintKeys() {
    const sel = $('dsKeys')
    sel.value = String(st.keys)
  }

  /* ----- step 2: guided light probe. It works for any output port, also on keyboards Keylight does not know yet ----- */
  const probeRun = { id: 0, wake: null }
  const probeRows = new Map()     // probe id -> { test, lit }
  const outputsNow = () => st.ports.outputs.filter((p) => p.state !== 'disconnected')
  const probePortObject = () => ports('out').find((p) => p.id === st.probe.port) || null
  const probeBlock = () => { const port = probePortObject(); return port && ctx.probeBlocked ? ctx.probeBlocked(port) || '' : '' }
  const probeLabel = (id) => (LIGHT_PROBES.find((p) => p.id === id) || { label: id }).label
  function buildProbe() {
    const box = $('dsProbeList')
    if (!box) return
    probeRows.clear()
    box.replaceChildren(...LIGHT_PROBES.map((probe) => {
      const row = el('div', 'ds-probe-row')
      const test = el('button', 'mini-btn', tr('Test')); test.type = 'button'
      test.setAttribute('aria-label', tr('Test: {0}', probe.label))
      test.onclick = () => runProbe(probe)
      const label = el('label', 'ds-check ds-probe-lit'); const lit = el('input'); lit.type = 'checkbox'
      lit.setAttribute('aria-label', tr('Keys lit up for: {0}', probe.label))
      lit.onchange = () => { st.probe.lit = LIGHT_PROBES.filter((p) => (p.id === probe.id ? lit.checked : st.probe.lit.includes(p.id))).map((p) => p.id); st.probe.applied = ''; paintProbe() }
      label.append(lit, el('span', '', tr('Lit up')))
      row.append(el('span', 'ds-probe-name', probe.label), test, label)
      probeRows.set(probe.id, { test, lit })
      return row
    }))
  }
  function paintProbe() {
    const wrap = $('dsProbeWrap')
    if (!wrap) return
    const outs = outputsNow()
    wrap.hidden = outs.length === 0
    if (!outs.length) return
    const sel = $('dsProbePort')
    if (!outs.some((p) => p.id === st.probe.port)) {
      // another output now: what was tried and what lit belonged to the one that left
      if (st.probe.port) { st.probe.tested = []; st.probe.lit = []; st.probe.applied = '' }
      const keyboard = guessDeviceName(st.ports.inputs, st.identity)
      // a software synth would play the notes out loud: it is only the default when nothing else is there
      st.probe.port = ((outs.find((p) => keyboard && p.name === keyboard) || outs.find((p) => !SOFT_SYNTH.test(p.name || '')) || outs[0]) || {}).id
    }
    const sig = outs.map((p) => p.id + '|' + p.name).join('\n')
    if (sel.dataset.sig !== sig) {
      sel.dataset.sig = sig
      sel.replaceChildren(...outs.map((p) => { const o = el('option', '', p.name || tr('Unnamed port')); o.value = p.id; return o }))
    }
    sel.value = st.probe.port
    sel.disabled = !!st.probe.running
    const blocked = probeBlock()
    for (const probe of LIGHT_PROBES) {
      const r = probeRows.get(probe.id)
      if (!r) continue
      r.test.disabled = !!st.probe.running || !!blocked
      r.test.textContent = st.probe.running === probe.id ? tr('Testing…') : st.probe.tested.includes(probe.id) ? tr('Test again') : tr('Test')
      r.lit.disabled = !st.probe.tested.includes(probe.id)
      r.lit.checked = st.probe.lit.includes(probe.id)
    }
    const first = pickLitProbe(st.probe.lit)
    const use = $('dsProbeUse')
    use.hidden = !first
    use.disabled = !!st.probe.running
    if (first) use.textContent = tr('Use {0}', first.label)      // says which mode a multi-ticked list will switch on
    const actions = $('dsProbeActions')
    if (actions) actions.hidden = !first
    if (!st.probe.running) {
      if (blocked) say('dsProbeState', blocked)
      else if (!st.probe.tested.length) say('dsProbeState', tr('Optional. Pick the port your keyboard or light strip is on, press Test on each line, and watch your keys. Tick Lit up for any that worked.'))
      else if (!first) say('dsProbeState', tr('If a test lights nothing, try the next one. The report records which ones you tried.'))
    }
    say('dsProbeUseState', st.probe.applied)
  }
  function cancelProbe() {
    probeRun.id++
    if (probeRun.wake) { probeRun.wake(); probeRun.wake = null }
    // only a probe of this wizard: a Test lights run in Settings has its own cancel
    if (st.probe.running) { if (ctx.cancelMidiProbe) ctx.cancelMidiProbe(); st.probe.running = ''; if ($('dsProbeWrap')) paintProbe() }
  }
  async function runProbe(probe) {
    if (st.probe.running || probeBlock()) return
    const port = probePortObject()
    if (!port) { say('dsProbeState', tr('That output is not connected any more. Pick another one.')); return }
    const run = ++probeRun.id
    st.probe.running = probe.id
    st.probe.applied = ''
    paintProbe()
    say('dsProbeState', tr('Sending "{0}" for a moment. Watch your keys.', probe.label))
    let sent = false, busy = false
    try {
      if (port.open && port.connection !== 'open') await port.open()
      if (run === probeRun.id) {
        const holdMs = fake ? 40 : 1200
        // the app's runner keeps the live key lights off the output while the probe runs; without one, the chord is sent here
        const res = ctx.runLightProbe ? await ctx.runLightProbe(port, probe.id, holdMs)
          : await runLightProbeStep(port, probe.id, {
            holdMs,
            sleep: (ms) => new Promise((resolve) => { const t = setTimeout(resolve, ms); probeRun.wake = () => { clearTimeout(t); resolve() } })
          })
        sent = !!(res && res.ok); busy = !!(res && res.busy)
      }
    } catch (_e) { sent = false }
    if (run !== probeRun.id) return           // closed or left the step: its keys were already let go
    probeRun.wake = null
    st.probe.running = ''
    if (sent && !st.probe.tested.includes(probe.id)) st.probe.tested.push(probe.id)
    paintProbe()
    say('dsProbeState', sent ? tr('Sent "{0}". Did your keys light? If so, tick Lit up.', probe.label) : busy ? tr('Another light test is still running. Wait a moment and try again.') : tr('Could not send to that output. Is it switched on and free?'))
    const next = ((r) => r && !r.disabled ? r : null)(probeRows.get(probe.id)?.lit)
    if (sent && next) next.focus()
  }
  async function useProbe() {
    const first = pickLitProbe(st.probe.lit)
    if (!first || !ctx.applyMidiLights || st.probe.running) return
    let res = null
    try { res = await ctx.applyMidiLights(first.mode, st.probe.port) } catch (_e) { res = null }
    const name = (outputsNow().find((p) => p.id === st.probe.port) || {}).name || tr('that output')
    st.probe.applied = !res || res.ok === false ? tr('Could not turn the key lights on. You can choose them in Settings, Keyboard lights.')
      : res.active === false ? (res.refused === false ? tr('Saved, but that output is not connected right now. Reconnect it, or choose another output in Settings, Keyboard lights.') : tr('Saved. Keylight already lights this keyboard itself, so choose a different output in Settings, Keyboard lights to use this.'))
      : tr('Done. Key lights are on, using "{0}" on {1}. You can change this in Settings, Keyboard lights.', first.label, name)
    paintProbe()
    paintLights()      // the Lights check card above now knows whether a way to light the keys exists
  }

  /* ----- step 3: about you ----- */
  function readAbout() {
    st.about.name = sanitizeText($('dsName').value, NAME_MAX, { redact: st.redact })
    st.about.goals = [...document.querySelectorAll('input[name="dsGoal"]:checked')].map((c) => c.value)
    st.about.works = [...document.querySelectorAll('input[name="dsWorks"]:checked')].map((c) => c.value)
    st.about.doesNotWork = [...document.querySelectorAll('input[name="dsNot"]:checked')].map((c) => c.value)
    st.about.note = $('dsNote').value
  }
  function paintCounters() {
    say('dsNoteCount', `${$('dsNote').value.length} / ${NOTE_MAX}`)
  }

  /* ----- steps 4 and 5: review and send ----- */
  // only the ticked USB devices go into the report; the others are counted, never named
  const usbForReport = () => (st.usb ? { ...st.usb, shown: Math.min(st.usb.devices.length, USB_MAX), devices: st.usb.devices.slice(0, USB_MAX).filter((d, i) => st.usbPick.has(i)) } : st.usbReason ? { ok: false, reason: st.usbReason } : null)
  const input = () => ({
    app: { version: ctx.version, platform: ctx.platform }, os: st.os || { platform: ctx.platform, release: '', arch: '' }, redact: st.redact,
    ports: st.ports, identity: st.identity, sysex: st.sysex, usb: usbForReport(), capture: st.capture,
    lights: { ...st.lights, route: ctx.lightRoute ? ctx.lightRoute() : '', probe: { tested: st.probe.tested, lit: st.probe.lit, matched: (pickLitProbe(st.probe.lit) || {}).id || '' } }, keyLights: ctx.keyLights ? ctx.keyLights() : null, keys: { chosen: st.keys, app: ctx.appKeys ? ctx.appKeys() : null },
    about: st.about, date: new Date().toISOString().slice(0, 10)
  })
  const preview = () => { readAbout(); return buildReport(input()) }
  function paintReview() {
    const text = preview()
    $('dsPreview').textContent = text
    const size = reportSize(text)
    say('dsSize', tr('{0} characters, {1} KB', size.chars.toLocaleString(), (size.bytes / 1024).toFixed(1)))
    return text
  }
  async function copyReport() {
    const text = preview()
    try {
      await ctx.copy(text)
      say('dsSendState', ios ? tr('Copied. Paste it into an email or message to us.') : tr('Copied. Paste it into the issue, or into a message to us.'))
      return true
    } catch (_e) { say('dsSendState', ios ? tr('Could not copy. Use Share report instead.') : tr('Could not copy. Use Save as file instead.')); return false }
  }
  function saveReport() {
    const text = preview()
    ;(ctx.download || downloadFile)(new Blob([text], { type: 'text/plain;charset=utf-8' }), `keylight-device-report-${new Date().toISOString().slice(0, 10)}.txt`)
    say('dsSendState', tr('Save requested. Attach the file to your email or public issue.'))
  }
  function openIssue() {
    readAbout()
    const url = buildIssueUrl(input())
    ctx.openLink(url)
    say('dsSendState', tr('The issue form opens in your browser with a short description. Paste or attach the report there.'))
    return url
  }
  // iPhone/iPad: the mail app (a few summary lines, the report is attached by the person) or the share sheet.
  // On the native host the answer is the system's own (did an app really open it), so the message is true.
  async function emailReport() {
    readAbout()
    const url = buildSupportMailto(input())
    let opened
    if (ctx.openLinkAsync) { try { opened = (await ctx.openLinkAsync(url)) !== false } catch (_e) { opened = false } }
    else opened = ctx.openLink(url) !== false
    say('dsSendState', opened
      ? tr('Send the summary in your email app. For the full report, attach the file or paste a copy. If no app opened, email support@keylightpiano.app.')
      : tr('No email app opened. Use Copy report, then email support@keylightpiano.app.'))
    return url
  }
  async function shareReport() {
    if (!ctx.share) return false
    try {
      await ctx.share(preview())
      say('dsSendState', tr('The share sheet is open. Choose Mail to send the report, or save it where you like.'))
      return true
    } catch (_e) {
      say('dsSendState', tr('Could not share the report. Copy it instead.'))
      return false
    }
  }

  /* ----- navigation ----- */
  function go(n) {
    if (st.capturing) stopCapture(false)
    if (STEPS[st.step] === 'test' && n !== st.step) cancelProbe()
    readAbout()
    st.step = Math.max(0, Math.min(STEPS.length - 1, n))
    const name = STEPS[st.step]
    for (const panel of dialog.querySelectorAll('[data-ds-panel]')) panel.hidden = panel.dataset.dsPanel !== name
    dialog.querySelectorAll('#dsSteps button').forEach((b, i) => { b.setAttribute('aria-current', i === st.step ? 'step' : 'false'); b.classList.toggle('done', i < st.step) })
    $('dsBack').hidden = st.step === 0
    $('dsNext').hidden = st.step === STEPS.length - 1
    $('dsNext').textContent = [tr('Next: tests'), tr('Next: about you'), tr('Next: review'), tr('Next: send'), ''][st.step]
    if (name === 'test') { paintCapture(); paintLights(); paintKeys(); paintProbe() }
    if (name === 'review') paintReview()
    $('dsHeading').focus({ preventScroll: true })
    dialog.scrollTop = 0
    const body = dialog.querySelector('.ds-body'); if (body) body.scrollTop = 0
  }
  // close() hides the dialog immediately, but the browser can deliver its
  // close event after a pending light sweep timer. Release the keys in the
  // same turn, and never let a late event cancel a newly opened session.
  let live = dialog.open
  function finishSession() {
    if (!live || dialog.open) return
    live = false
    cancelDetect()
    cancelProbe()
    if (st.capturing) stopCapture(false)
    if (ctx.cancelLights) ctx.cancelLights()
  }
  function open(step = 0) {
    if (!dialog.open) {
      finishSession()
      dialog.showModal()
    }
    live = true
    go(step)
    if (!st.detected && !st.busy) detect()
  }
  dialog.addEventListener('keydown', (e) => e.stopPropagation())
  if (typeof MutationObserver === 'function') {
    new MutationObserver(() => {
      if (dialog.open) live = true
      else finishSession()
    }).observe(dialog, { attributes: true, attributeFilter: ['open'] })
  }
  dialog.addEventListener('close', finishSession)
  $('dsDetectBtn').onclick = detect
  $('dsBack').onclick = () => go(st.step - 1)
  $('dsNext').onclick = () => go(st.step + 1)
  dialog.querySelectorAll('#dsSteps button').forEach((b, i) => { b.onclick = () => go(i) })
  $('dsCaptureBtn').onclick = startCapture
  $('dsLightsBtn').onclick = runLights
  for (const r of document.querySelectorAll('input[name="dsLights"]')) r.onchange = () => { st.lights.result = r.value }
  for (const c of document.querySelectorAll('input[name="dsColour"]')) c.onchange = () => { st.lights.colours = [...document.querySelectorAll('input[name="dsColour"]:checked')].map((x) => x.value) }
  if ($('dsProbePort')) $('dsProbePort').onchange = (e) => { st.probe.port = e.target.value; st.probe.tested = []; st.probe.lit = []; st.probe.applied = ''; paintProbe() }
  if ($('dsProbeUse')) $('dsProbeUse').onclick = useProbe
  buildProbe()
  $('dsKeys').onchange = (e) => { st.keys = e.target.value === 'auto' ? 'auto' : Number(e.target.value) }
  $('dsName').oninput = () => { st.nameTouched = true; if ($('dsNameHint')) $('dsNameHint').hidden = true }
  $('dsNote').oninput = paintCounters
  $('dsCopy').onclick = copyReport
  $('dsSave').onclick = saveReport
  $('dsIssue').onclick = openIssue
  const email = $('dsEmail')
  if (email) { email.hidden = false; email.onclick = emailReport }
  const copyBtn = $('dsCopy')
  if (copyBtn) { copyBtn.classList.remove('primary'); copyBtn.classList.add('ghost') }
  for (const b of document.querySelectorAll('[data-device-support]')) b.addEventListener('click', () => open(0))
  if (ios) {
    // no USB on an iPhone or iPad: the section is hidden, and the probe above already stays unasked
    for (const id of ['dsUsbHead', 'dsUsb', 'dsUsbReviewNote']) { const n = $(id); if (n) n.hidden = true }
    // three ways out: the mail app, the share sheet, the clipboard. No issue form and no save button here (sharing is the save)
    for (const id of ['dsIssue', 'dsSave', 'dsIssueNote']) { const n = $(id); if (n) n.remove() }
    // no hand-tracking sensor reaches a phone or tablet: neither the line about one nor its step hint applies here
    const sensor = $('dsSensorHint'); if (sensor) sensor.remove()
    for (const id of ['dsEmail', 'dsShare', 'dsSendNoteIos']) { const n = $(id); if (n) n.hidden = false }
    const share = $('dsShare')
    if (share) share.onclick = shareReport
    say('dsDetectIntro', tr('Keylight sends a standard identification request to each available MIDI port. It never reads serial numbers.'))
  }
  // choices that need building
  const fill = (id, name, values, cls) => { $(id).replaceChildren(...values.map((v) => { const l = el('label', cls || 'ds-check'); const i = el('input'); i.type = 'checkbox'; i.name = name; i.value = v; l.append(i, el('span', '', tr(v))); return l })) }
  fill('dsGoals', 'dsGoal', GOALS); fill('dsWorks', 'dsWorks', FEATURES); fill('dsNot', 'dsNot', FEATURES)
  $('dsKeys').replaceChildren(...[['auto', tr('Automatic')], ...COUNT_CHOICES.map((n) => [String(n), tr('{0} keys', n)])].map(([v, t]) => { const o = el('option', '', t); o.value = v; return o }))
  $('dsName').maxLength = NAME_MAX
  $('dsNote').maxLength = NOTE_MAX
  paintCounters()

  return { open, go, detect, cancelDetect, feed, preview, copyReport, saveReport, openIssue, emailReport, shareReport, state: () => st, usbForReport, startCapture, stopCapture, readAbout, runLights, runProbe, cancelProbe, useProbe, paintProbe, paintChecklist, paintLights }
}
