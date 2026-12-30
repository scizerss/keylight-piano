import { countText, noteNames, tr } from '../i18n.js'
// The Jam screen: a loop-and-layer sketchpad. mountJam(root, deps) builds the DOM once, keeps it
// in step with the session (session.js), and runs the playback engine (clock.js, looper.js)
// against the track objects of audio.js.
//
// deps: { audio: { audioContext, initAudio, createTrack, jamFx, click, instrumentList,
//                  sampledPianoStatus? },
//         lights: { show(pitches, colour), clear() } | null,
//         store: { get(key, fallback), set(key, value), remove?(key) },
//         exit(), download?(filename, bytes, mime) }
// Returns { destroy, noteOn, noteOff, bend, press, slide, state }.
import { createClock } from './clock.js'
import { dot } from '../studio-copy.js'
import { eventsInWindow, gridFromClip } from './looper.js'
import { SCALES, inScale, snap, scalePitches } from './scales.js'
import { sessionToMidi } from './midi-export.js'
import { DRUMS } from './drums.js'
import {
  createSession, drumForPitch, barsOf, BEATS_PER_BAR, DRUM_TRACK, DEFAULT_INSTRUMENTS, QUANTISE_CHOICES,
  DRAFT_KEY, parseDraft, describeDraft, createDraftKeeper
} from './session.js'
import { trackLabel } from './session.js'

const STORE_KEY = 'lumi.jam'
const DRAFT_EVERY_MS = 2000   // a take being played is copied to storage this often
// the lock-to-key scale lights sent to the keyboard: right-hand amber in the iPhone/iPad app (Illuminated Studio has no mint), mint elsewhere
const lightColour = () => (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList.contains('studio') ? '#ff8a3d' : '#7cf0c6')
const KEY_NAMES = noteNames.names
const BLACK = new Set([1, 3, 6, 8, 10])
const DRUM_PITCH = [60, 62, 64, 65, 67, 69, 71, 72]   // the key that plays each drum
const mod12 = (n) => ((n % 12) + 12) % 12
const pitchName = (p) => KEY_NAMES[mod12(p)] + (Math.floor(p / 12) - 1)
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const QUANTISE_LABEL = { 0: tr('Off'), 0.5: tr('Eighths'), 0.25: tr('Sixteenths') }

// a screen already mounted on an element is taken down before a new one goes up
const mounted = new WeakMap()
let uid = 0

function makeH(doc) {
  return function h(tag, props, ...kids) {
    const el = doc.createElement(tag)
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue
      if (k === 'class') el.className = v
      else el.setAttribute(k, v === true ? '' : String(v))
    }
    for (const kid of kids.flat()) {
      if (kid === null || kid === undefined || kid === false) continue
      el.appendChild(typeof kid === 'string' ? doc.createTextNode(kid) : kid)
    }
    return el
  }
}

export function mountJam(root, deps) {
  const previous = mounted.get(root)
  if (previous) previous.destroy()

  const doc = root.ownerDocument || document
  const h = makeH(doc)
  const audio = deps.audio || {}
  const store = deps.store || { get: (_k, f) => f, set() {}, remove() {} }
  const lights = deps.lights || null
  const id = ++uid
  let alive = true
  const cleanups = []
  const timers = new Set()
  const keyCleanups = []
  const listen = (target, ev, fn, opts, group = cleanups) => { target.addEventListener(ev, fn, opts); group.push(() => target.removeEventListener(ev, fn, opts)) }
  const listenKey = (target, ev, fn) => listen(target, ev, fn, undefined, keyCleanups)
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn() }, ms); timers.add(t); return t }
  const text = (el, value) => { if (el.textContent !== value) el.textContent = value }
  const setAttr = (el, name, value) => { if (el.getAttribute(name) !== String(value)) el.setAttribute(name, String(value)) }
  const setVal = (el, value) => { if (String(el.value) !== String(value)) el.value = String(value) }
  const toggleClass = (el, name, on) => el.classList.toggle(name, !!on)

  /* ============================== session and sound ============================== */

  let stored = null
  try { stored = store.get(STORE_KEY, null) } catch (_e) { stored = null }
  const session = createSession(stored === null || stored === undefined ? undefined : stored)
  let dirty = false
  let insertedDraft = null
  let awaitingVerification = false
  let saveTimer = 0
  function savedDraftMatches() {
    let saved
    try { saved = store.get(STORE_KEY, null) } catch (_e) {}
    return !!insertedDraft && draftAt(saved?.keptDraft, saved?.tracks) &&
      saved.keptDraft.destination === insertedDraft.destination
  }
  const flush = () => {
    if (saveTimer) { clearTimeout(saveTimer); timers.delete(saveTimer); saveTimer = 0 }
    // The settings store protects an unreadable key from writes until the
    // next successful read. Verify a previous write first, even after Undo.
    if (awaitingVerification && savedDraftMatches() && !dirty) {
      awaitingVerification = false
      return closeDraftBanner()
    }
    if (dirty || awaitingVerification) {
      let written = false
      try {
        const data = JSON.parse(session.serialise())
        // The session write and removal of the recovery copy are separate.
        // Save its identity and destination alongside the loop in the first write.
        checkDraftDestination(data.tracks)
        if (insertedDraft) data.keptDraft = insertedDraft
        written = store.set(STORE_KEY, data) !== false
      } catch (_e) {}
      if (!written) {
        say(tr('Could not save this Jam. Free some space and try again.'))
        return false
      }
      dirty = false
      awaitingVerification = false
    }
    if (insertedDraft) {
      // The first save or a previous cleanup may have failed. Only remove
      // the recovery copy after reading back the exact loop and destination.
      if (!savedDraftMatches()) {
        awaitingVerification = true
        say(tr('Could not verify the saved loop. The recovery copy is still here.'))
        return false
      }
      return closeDraftBanner()
    }
    if (pendingDraft) return true
    // Keep an unfinished take until its slot has reached storage, including
    // when the first successful save happens during pagehide or destroy.
    const phase = session.get().rec.phase
    if (phase !== 'recording' && phase !== 'stopping' && !keeper.clear()) {
      say(tr('Jam saved. Could not clear the recovery copy.'))
      return false
    }
    return true
  }

  // An unfinished take is copied to lumi.jam.draft while it is played; the copy is offered back on the next visit.
  let beatNow = () => 0
  const keeper = createDraftKeeper({ session, store, beat: () => beatNow() })
  // the page is going away (hidden, frozen, closed): save the session and the take at once
  const writeDraft = () => { if (!pendingDraft) keeper.write() }
  const persistNow = () => { flush(); writeDraft() }
  let lastPhase = session.get().rec.phase

  const nowSec = () => {
    const c = audio.audioContext && audio.audioContext()
    return c ? c.currentTime : 0
  }
  let tracks = []
  let fx = null
  let audioProblem = ''
  const instrumentOptions = () => {
    const list = audio.instrumentList ? audio.instrumentList() : []
    let ready = false
    try { ready = !!(audio.sampledPianoStatus && audio.sampledPianoStatus().state === 'ready') } catch (_e) { ready = false }
    return list.filter((i) => i.id !== 'sampled-piano' || ready)
  }
  try {
    if (audio.initAudio) audio.initAudio()
    fx = audio.jamFx()
    const made = []
    try {
      for (const [i, t] of session.get().tracks.entries()) {
        const tr = i === DRUM_TRACK
          ? audio.createTrack({ kind: 'drums', level: t.level, send: t.send })
          : audio.createTrack({ kind: 'notes', instrument: t.instrument, level: t.level, send: t.send })
        made.push(tr)
        if (t.mute) tr.setMute(true)
        if (i !== DRUM_TRACK && !tr.setInstrument(t.instrument)) {
          tr.setInstrument(DEFAULT_INSTRUMENTS[i])
          session.setTrackInstrument(i, DEFAULT_INSTRUMENTS[i])
          dirty = true
        }
      }
    } catch (e) {
      for (const tr of made) { try { tr.dispose() } catch (_e) { /* already gone */ } }
      throw e
    }
    tracks = made
  } catch (_e) {
    audioProblem = tr('Sound could not start. Check the sound output, then open Jam again.')
  }

  /* ============================== engine ============================== */

  const clock = createClock({ now: nowSec, bpm: session.get().bpm })
  clock.swing = session.get().swing
  let pending = []             // { time, run(time) }: gesture changes and note ends of notes with gestures
  let voices = []              // per track: the playback voices still sounding, with the slot they came from
  let lastBarIdx = -1
  let scheduled = 0            // notes and drum hits handed to the tracks since the screen opened
  let sweepTimer = 0
  let tickTimer = 0
  const currentBeat = () => (clock.running ? Math.max(0, clock.beatAt(nowSec())) : 0)
  beatNow = currentBeat

  function sweep() {
    if (!alive || !pending.length) return
    const limit = nowSec() + 0.02
    const due = []
    const rest = []
    for (const e of pending) (e.time <= limit ? due : rest).push(e)
    pending = rest
    due.sort((a, b) => a.time - b.time)
    for (const e of due) { try { e.run(e.time) } catch (_e) { /* a dead voice */ } }
  }

  const trackVoices = (i) => (voices[i] || (voices[i] = []))
  const dropVoice = (i, v) => {
    const list = voices[i]
    if (!list) return
    const k = list.indexOf(v)
    if (k >= 0) list.splice(k, 1)
  }
  // A track whose playing loop changes or stops at a bar line has to let go of the notes it already
  // started: they belong to the old slot and would otherwise ring on past the transition. Release
  // them at the transition's own audio time and drop the gesture timers aimed at them. Voices of the
  // slot that keeps playing are left alone.
  function releaseVoices(i, keepSlot, when) {
    const list = voices[i]
    if (!list || !list.length) return
    const staying = []
    for (const v of list) {
      if (v.slot === keepSlot) { staying.push(v); continue }
      for (const entry of v.timers) {
        const k = pending.indexOf(entry)
        if (k >= 0) pending.splice(k, 1)
      }
      try { v.track.noteOff(v.handle, { when }) } catch (_e) { /* a dead voice */ }
    }
    if (staying.length !== list.length) voices[i] = staying
  }

  function playEvent(i, ev, beat, timeOfBeat, slot) {
    const tr = tracks[i]
    if (!tr) return
    const sw = clock.swungBeat(beat)
    const when = timeOfBeat(sw)
    scheduled++
    if (i === DRUM_TRACK) { tr.hit(ev.pitch, { when, velocity: ev.vel }); return }
    const handle = tr.noteOn(ev.pitch, ev.vel, when)
    if (!handle) return
    const end = timeOfBeat(sw + Math.max(ev.dur, 0.05))
    // remember the voice and the timers that reach it, so a bar line can end it early
    const voice = { slot, handle, track: tr, timers: [] }
    trackVoices(i).push(voice)
    const own = (entry) => { voice.timers.push(entry); return entry }
    if (!ev.g.length) {
      tr.noteOff(handle, { lift: ev.lift, when: end })
      pending.push(own({ time: end, run: () => dropVoice(i, voice) }))
      return
    }
    // a note with gestures is released when its time comes, so the gestures still reach it
    for (const g of ev.g) pending.push(own({ time: timeOfBeat(sw + g.dt), run: () => tr[g.k](handle, g.v) }))
    pending.push(own({ time: end, run: (time) => { tr.noteOff(handle, { lift: ev.lift, when: time }); dropVoice(i, voice) } }))
  }

  function schedule(from, to, timeOfBeat) {
    if (!(to > from)) return
    const st = session.get()
    // The click sounds when the metronome is on, through the count-in (every beat until the bar line a
    // take starts on) and on that bar line itself, so the first beat of the take is marked even with the
    // metronome off; after it the take runs without a click.
    const r = st.rec
    const always = st.prefs.metronome || r.phase === 'armed'
    for (let k = Math.ceil(from); k < to; k++) {
      if (!always && !(r.phase === 'recording' && Math.abs(k - r.startBeat) < 1e-6)) continue
      try { audio.click(k % BEATS_PER_BAR === 0, timeOfBeat(k)) } catch (_e) { /* no audio */ }
    }
    st.tracks.forEach((t, i) => {
      if (t.mute || !t.active.length) return
      const clip = t.slots[t.active[0]]
      if (!clip) return
      for (const { event, beat } of eventsInWindow(clip, from, to)) playEvent(i, event, beat, timeOfBeat, t.active[0])
    })
  }

  // one stretch of beats from the clock: split at bar lines, where queued loop changes and
  // the record state machine move, so a new loop plays from its first beat
  function onWindow({ fromBeat, toBeat, timeOfBeat }) {
    if (!alive) return
    let cursor = fromBeat
    for (let idx = Math.ceil(fromBeat / BEATS_PER_BAR - 1e-9); idx * BEATS_PER_BAR < toBeat; idx++) {
      if (idx <= lastBarIdx) continue
      const bar = idx * BEATS_PER_BAR
      if (bar > cursor) { schedule(cursor, bar, timeOfBeat); cursor = bar }
      lastBarIdx = idx
      const before = session.get().tracks.map((t) => (t.active.length ? t.active[0] : -1))
      if (session.get().rec.phase === 'stopping') writeDraft()
      session.onBar(bar)
      // a track whose playing loop just changed or stopped ends its old notes right here
      const when = timeOfBeat(bar)
      session.get().tracks.forEach((t, i) => {
        const playing = t.active.length ? t.active[0] : -1
        if (playing !== before[i]) releaseVoices(i, playing, when)
      })
    }
    schedule(cursor, toBeat, timeOfBeat)
  }
  const unWindow = clock.onWindow(onWindow)

  function silenceAll() {
    for (const tr of tracks) { try { tr.silence() } catch (_e) { /* disposed */ } }
  }

  function play() {
    if (!alive || clock.running) return
    try { if (audio.initAudio) audio.initAudio() } catch (_e) { /* reported at mount */ }
    const c = audio.audioContext && audio.audioContext()
    if (c && c.state === 'suspended' && c.resume) { try { c.resume() } catch (_e) { /* needs a gesture */ } }
    const st = session.get()
    lastBarIdx = -1
    clock.setBpm(st.bpm)
    clock.swing = st.swing
    clock.start(nowSec() + 0.06)
    session.setPlaying(true)
    sweepTimer = setInterval(sweep, 20)
    tickTimer = setInterval(tick, 50)
  }

  // metronome clicks are scheduled ahead, so they have to be called back when the transport stops
  // or the screen goes away; safe to call more than once
  const cancelClicks = () => { try { if (audio.cancelClicks) audio.cancelClicks() } catch (_e) { /* no audio */ } }

  function stop() {
    cancelClicks()
    if (!clock.running) { session.setPlaying(false); return }
    writeDraft()
    session.setPlaying(false, currentBeat())
    clock.stop()
    clearInterval(sweepTimer); clearInterval(tickTimer)
    sweepTimer = 0; tickTimer = 0
    pending = []
    voices = []
    silenceAll()
    renderPlayhead()
  }

  function tick() {
    if (!alive) return
    session.settle(currentBeat())
    renderPlayhead()
  }

  /* ============================== live playing ============================== */

  const live = new Map()   // `${channel}:${pitch}` -> { ti, handle, used, channel, id }
  const clampVel = (v) => clamp(Math.round(Number(v) || 100), 1, 127)

  function startNote(ti, pitch, vel, channel) {
    const tr = tracks[ti]
    if (!alive || !tr) return
    const key = `${channel}:${pitch}`
    if (live.has(key)) endNote(pitch, 64, channel)
    const st = session.get()
    const velocity = clampVel(vel)
    let used = pitch
    let handle = null
    if (ti === DRUM_TRACK) {
      used = drumForPitch(pitch)
      if (used < 0) return
      tr.hit(used, { velocity })
      flashPad(used, true)
    } else {
      if (st.prefs.snap) used = snap(pitch, st.key, st.scale)
      handle = tr.noteOn(used, velocity)
    }
    live.set(key, { ti, handle, used, channel, pitch, id: key })
    keyDown(pitch, true)
    session.recNoteOn(ti, key, used, velocity, currentBeat())
  }

  function endNote(pitch, lift, channel) {
    const key = `${channel}:${pitch}`
    const n = live.get(key)
    if (!n) return
    live.delete(key)
    const l = clamp(Math.round(Number(lift) || 64), 0, 127)
    if (n.handle && tracks[n.ti]) tracks[n.ti].noteOff(n.handle, { lift: l })
    if (n.ti === DRUM_TRACK && ![...live.values()].some(other => other.ti === DRUM_TRACK && other.used === n.used)) flashPad(n.used, false)
    if (![...live.values()].some(other => other.pitch === pitch)) keyDown(pitch, false)
    session.recNoteOff(n.ti, n.id, l, currentBeat())
  }

  function gesture(channel, kind, value) {
    for (const n of live.values()) {
      if (n.channel !== channel || !n.handle || !tracks[n.ti]) continue
      tracks[n.ti][kind](n.handle, value)
      session.recGesture(n.ti, n.id, kind, value, currentBeat())
    }
  }

  const pressedControls = new Set()
  const releaseControls = () => { for (const release of pressedControls) release() }
  const releaseAllLive = () => {
    releaseControls()
    for (const n of [...live.values()]) endNote(n.pitch, 64, n.channel)
  }

  /* ============================== building the screen ============================== */

  const btn = (label, cls, onClick, aria) => {
    const b = h('button', { type: 'button', class: cls, 'aria-label': aria }, label)
    if (onClick) listen(b, 'click', onClick)
    return b
  }
  const range = (min, max, step, label, onInput) => {
    const r = h('input', { type: 'range', min, max, step, 'aria-label': label, class: 'jam-range' })
    listen(r, 'input', () => onInput(Number(r.value)))
    return r
  }
  const check = (label, onChange) => {
    const input = h('input', { type: 'checkbox' })
    listen(input, 'change', () => onChange(input.checked))
    return { input, label: h('label', { class: 'jam-check' }, input, h('span', {}, label)) }
  }
  const select = (label, options, onChange) => {
    const s = h('select', { 'aria-label': label, class: 'jam-select' }, options.map(([v, t]) => h('option', { value: v }, t)))
    listen(s, 'change', () => onChange(s.value))
    return s
  }
  const field = (label, control) => h('label', { class: 'jam-field' }, h('span', { class: 'jam-field-name' }, label), control)

  const ui = {}
  const page = h('div', { class: 'jam', 'data-focus-root': '' })

  /* ----- header ----- */
  ui.back = btn(tr('Back'), 'ghost jam-btn jam-back', () => { try { deps.exit() } catch (_e) { /* nothing to leave */ } }, tr('Leave Jam'))
  ui.undo = btn(tr('Undo'), 'ghost jam-btn', () => { session.undo() }, tr('Undo the last change'))
  ui.export = btn(tr('Export MIDI'), 'ghost jam-btn', () => exportMidi(), tr('Export MIDI file for this session'))
  ui.new = btn(tr('New'), 'ghost jam-btn', () => askNew(), tr('Start a new session'))
  ui.status = h('p', { class: 'jam-status', 'aria-hidden': 'true' })
  ui.live = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' })
  ui.problem = h('p', { class: 'jam-problem', role: 'alert' }, audioProblem)
  ui.problem.hidden = !audioProblem
  ui.confirm = h('div', { class: 'jam-confirm', role: 'group', 'aria-label': tr('Start a new session') },
    h('p', {}, tr('Start a new session? Every loop you made will be cleared.')),
    btn(tr('Yes, start new'), 'primary jam-btn', () => doNew(), tr('Yes, start a new session')),
    ui.keep = btn(tr('Keep working'), 'ghost jam-btn', () => { ui.confirm.hidden = true; ui.new.focus() }, tr('Keep working')))
  ui.confirm.hidden = true
  page.appendChild(h('header', { class: 'jam-head' },
    ui.back,
    h('h1', { class: 'jam-title', id: `jam-title-${id}` }, tr('Jam')),
    h('div', { class: 'jam-head-actions' }, ui.undo, ui.export, ui.new)))
  /* ----- an unfinished loop saved when the app closed ----- */
  let pendingDraft = null
  const keptDraft = ({ track, slot, at }, destination) => ({ track, slot, at, destination })
  function draftAt(marker, tracks) {
    if (!pendingDraft || !marker || marker.at !== pendingDraft.at || marker.track !== pendingDraft.track ||
        marker.slot !== pendingDraft.slot || !Number.isInteger(marker.destination)) return false
    const clip = tracks?.[marker.track]?.slots?.[marker.destination]
    return !!clip && JSON.stringify(clip) === JSON.stringify(pendingDraft.clip)
  }
  try {
    const raw = store.get(DRAFT_KEY, null)
    pendingDraft = parseDraft(raw)
    if (raw !== null && raw !== undefined && !pendingDraft) keeper.drop()   // junk is never offered
    // A previous Keep can survive an interrupted cleanup. Require both the
    // exact draft and its saved clip, even if it went into a different slot.
    const saved = stored?.keptDraft
    if (draftAt(saved, session.get().tracks)) {
      if (keeper.drop()) pendingDraft = null
      else insertedDraft = keptDraft(pendingDraft, saved.destination)
    }
  } catch (_e) { pendingDraft = null }
  ui.draftText = h('p', { id: `jam-draft-text-${id}` })
  ui.draftAsk = h('p', { id: `jam-draft-ask-${id}` })
  // the visible words are the names (voice control says what it sees); the region and its text say what they are about
  ui.draftKeep = btn(tr('Keep it'), 'primary jam-btn', () => keepDraft(false))
  ui.draftDiscard = btn(tr('Discard'), 'ghost jam-btn', () => discardDraft())
  ui.draftReplace = btn(tr('Replace slot'), 'primary jam-btn', () => keepDraft(true))
  ui.draftBack = btn(tr('Cancel'), 'ghost jam-btn', () => { showDraftAsk(''); ui.draftKeep.focus() })
  ui.draftReplace.setAttribute('aria-describedby', `jam-draft-ask-${id}`)
  ui.draftRow = h('div', { class: 'jam-draft-row' }, ui.draftKeep, ui.draftDiscard)
  ui.draftAskRow = h('div', { class: 'jam-draft-row' }, ui.draftReplace, ui.draftBack)
  ui.draft = h('div', { class: 'jam-confirm jam-draft', role: 'region', 'aria-label': tr('Unfinished loop'), 'aria-describedby': ui.draftText.id },
    ui.draftText, ui.draftAsk, ui.draftRow, ui.draftAskRow)
  ui.draftAsk.hidden = true; ui.draftAskRow.hidden = true
  ui.draft.hidden = !pendingDraft
  if (insertedDraft) showDraftRetry()
  else if (pendingDraft) showDraftOffer()
  page.append(ui.confirm, ui.draft, ui.problem, ui.status, ui.live)

  /* ----- transport ----- */
  ui.play = btn(tr('Play'), 'primary jam-play', () => (clock.running ? stop() : play()), tr('Play'))
  ui.bpmDown = btn('−', 'ghost jam-step', () => session.setBpm(session.get().bpm - 1), tr('Slower by one beat per minute'))
  ui.bpm = h('input', { type: 'number', min: 40, max: 220, step: 1, class: 'jam-num', 'aria-label': tr('Tempo in beats per minute') })
  listen(ui.bpm, 'change', () => session.setBpm(Number(ui.bpm.value)))
  ui.bpmUp = btn('+', 'ghost jam-step', () => session.setBpm(session.get().bpm + 1), tr('Faster by one beat per minute'))
  const taps = []
  ui.tap = btn(tr('Tap'), 'ghost jam-btn', () => {
    const t = Date.now()
    if (taps.length && t - taps[taps.length - 1] > 2000) taps.length = 0
    taps.push(t)
    if (taps.length > 5) taps.shift()
    if (taps.length >= 2) session.setBpm(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)))
  }, tr('Tap tempo'))
  ui.swing = range(0, 60, 1, tr('Swing'), (v) => { session.setSwing(v / 100); clock.swing = v / 100 })
  ui.swingOut = h('output', { class: 'jam-out' })
  ui.metro = btn(tr('Metronome'), 'ghost jam-btn jam-toggle', () => session.setMetronome(!session.get().prefs.metronome), tr('Metronome'))
  ui.readout = h('div', { class: 'jam-readout', 'aria-hidden': 'true' })
  page.appendChild(h('section', { class: 'jam-card jam-transport', 'aria-label': tr('Transport') },
    ui.play,
    h('div', { class: 'jam-tempo', role: 'group', 'aria-label': tr('Tempo') }, ui.bpmDown, ui.bpm, ui.bpmUp, ui.tap),
    h('label', { class: 'jam-field' }, h('span', { class: 'jam-field-name' }, tr('Swing')), ui.swing, ui.swingOut),
    ui.metro, ui.readout))

  /* ----- key, scale, quantise, effects ----- */
  ui.key = select(tr('Key'), KEY_NAMES.map((n, i) => [i, n]), (v) => session.setKey(Number(v)))
  ui.scale = select(tr('Scale'), Object.values(SCALES).map((s) => [s.id, s.name]), (v) => session.setScale(v))
  const lock = check(tr('Scale lock'), (on) => session.setScaleLock(on))
  const snapBox = check(tr('Snap to scale'), (on) => session.setSnap(on))
  ui.lock = lock.input; ui.snap = snapBox.input
  ui.quant = {}
  const quantRow = h('fieldset', { class: 'jam-seg' }, h('legend', {}, tr('Quantise')))
  for (const q of [0, 0.5, 0.25]) {
    const input = h('input', { type: 'radio', name: `jam-q-${id}`, value: q })
    listen(input, 'change', () => { if (input.checked) session.setQuantise(q) })
    ui.quant[q] = input
    quantRow.appendChild(h('label', {}, input, h('span', {}, QUANTISE_LABEL[q])))
  }
  ui.delay = range(0, 100, 1, tr('Delay amount'), (v) => session.setDelay(v / 100))
  ui.reverb = range(0, 100, 1, tr('Reverb amount'), (v) => session.setReverb(v / 100))
  page.appendChild(h('section', { class: 'jam-card jam-music', 'aria-label': tr('Key, scale and effects') },
    field(tr('Key'), ui.key), field(tr('Scale'), ui.scale), lock.label, snapBox.label, quantRow,
    field(tr('Delay'), ui.delay), field(tr('Reverb'), ui.reverb)))

  /* ----- tracks ----- */
  const instruments = instrumentOptions()
  ui.tr = []
  const trackList = h('div', { class: 'jam-tracks' })
  session.get().tracks.forEach((t, i) => {
    const r = { slots: [] }
    r.nameBtn = btn(trackLabel(t), 'ghost jam-trackname', () => session.selectTrack(i), tr('Play on {0}', trackLabel(t)))
    r.inst = i === DRUM_TRACK ? null : select(tr('{0} instrument', trackLabel(t)), instruments.map((x) => [x.id, x.name]), (v) => {
      if (tracks[i] && !tracks[i].setInstrument(v)) { renderTracks(session.get()); return }
      session.setTrackInstrument(i, v)
    })
    r.mute = btn(tr('Mute'), 'ghost jam-btn jam-toggle', () => session.setTrackMute(i, !session.get().tracks[i].mute), tr('Mute {0}', trackLabel(t)))
    r.level = range(0, 100, 1, tr('{0} volume', trackLabel(t)), (v) => session.setTrackLevel(i, v / 100))
    r.send = range(0, 100, 1, tr('{0} effects send', trackLabel(t)), (v) => session.setTrackSend(i, v / 100))
    const slotRow = h('div', { class: 'jam-slots' })
    for (let j = 0; j < 4; j++) {
      const s = {}
      s.tap = h('button', { type: 'button', class: 'jam-slot-tap' }, h('span', { class: 'jam-slot-n' }, String(j + 1)), ' ', s.status = h('span', { class: 'jam-slot-s' }))
      listen(s.tap, 'click', () => session.tapSlot(i, j))
      s.rec = btn(tr('Record'), 'ghost jam-mini', () => recordClick(i, j))
      s.clear = btn(tr('Clear'), 'ghost jam-mini', () => session.clearSlot(i, j))
      slotRow.appendChild(h('div', { class: 'jam-slot' }, s.tap, h('div', { class: 'jam-slot-acts' }, s.rec, s.clear)))
      r.slots.push(s)
    }
    r.row = h('section', { class: 'jam-track', 'aria-label': trackLabel(t) },
      h('div', { class: 'jam-track-head' }, r.nameBtn, r.inst, r.mute),
      h('div', { class: 'jam-track-mix' },
        h('label', { class: 'jam-field' }, h('span', { class: 'jam-field-name' }, tr('Volume')), r.level),
        h('label', { class: 'jam-field' }, h('span', { class: 'jam-field-name' }, tr('Effects')), r.send)),
      slotRow)
    trackList.appendChild(r.row)
    ui.tr.push(r)
  })
  page.appendChild(h('section', { class: 'jam-card jam-track-card', 'aria-label': tr('Tracks') }, h('h2', { class: 'jam-h2' }, tr('Tracks')), trackList))

  /* ----- drums: step grid and pads ----- */
  ui.gridTitle = h('h2', { class: 'jam-h2' })
  ui.gridWrap = h('div', { class: 'jam-gridwrap' })
  const grid = { total: 0, cells: [], focus: { d: 0, s: 0 }, cols: [] }
  ui.pads = []
  const padRow = h('div', { class: 'jam-pads', role: 'group', 'aria-label': tr('Drum pads') })
  DRUMS.forEach((d, i) => {
    const pad = h('button', { type: 'button', class: 'jam-pad' }, h('span', {}, d.name), h('small', {}, DRUM_PITCH[i] === 72 ? tr('{C} (high)') : pitchName(DRUM_PITCH[i]).replace(/\d/, '')))
    bindPress(pad, () => startNote(DRUM_TRACK, DRUM_PITCH[i], 100, `pad${i}`), () => endNote(DRUM_PITCH[i], 64, 'pad' + i))
    padRow.appendChild(pad)
    ui.pads.push(pad)
  })
  ui.drumHelp = h('p', { class: 'jam-help' }, tr('On the drum track the white keys from {C} play the drums: {0}.', DRUMS.map((d, i) => `${i === 7 ? tr('the {C} above') : noteNames.scale[i]} ${d.name.toLowerCase()}`).join(', ')))
  page.appendChild(h('section', { class: 'jam-card jam-drum-card', 'aria-label': tr('Drum pattern') }, ui.gridTitle, ui.gridWrap, padRow, ui.drumHelp))

  function buildGrid(total) {
    grid.total = total
    grid.cells = DRUMS.map(() => [])
    grid.cols = Array.from({ length: total }, () => [])
    const g = h('div', { class: 'jam-grid', role: 'group', 'aria-label': tr('Drum steps. Arrow keys move, Space or Enter switches a step on or off'), style: `--steps:${total}` })
    DRUMS.forEach((d, di) => {
      g.appendChild(h('div', { class: 'jam-grid-name' }, d.name))
      for (let s = 0; s < total; s++) {
        const c = h('button', { type: 'button', class: `jam-cell${s % 4 === 0 ? ' beat' : ''}`, tabindex: di === grid.focus.d && s === grid.focus.s ? 0 : -1 })
        listen(c, 'focus', () => moveGridFocus(di, s, false))
        listen(c, 'click', () => {
          const wasOn = c.getAttribute('aria-pressed') === 'true'
          if (session.toggleDrumStep(di, s) && !wasOn && tracks[DRUM_TRACK]) tracks[DRUM_TRACK].hit(di, { velocity: 90 })
        })
        listen(c, 'keydown', (e) => {
          const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]
          if (e.key === 'Home') { e.preventDefault(); moveGridFocus(di, 0, true) }
          else if (e.key === 'End') { e.preventDefault(); moveGridFocus(di, total - 1, true) }
          else if (step) { e.preventDefault(); moveGridFocus(clamp(di + step[0], 0, 7), clamp(s + step[1], 0, total - 1), true) }
        })
        grid.cells[di].push(c)
        grid.cols[s].push(c)
        g.appendChild(c)
      }
    })
    ui.gridWrap.replaceChildren(g)
  }
  function moveGridFocus(d, s, focus) {
    if (grid.cells[grid.focus.d] && grid.cells[grid.focus.d][grid.focus.s]) grid.cells[grid.focus.d][grid.focus.s].setAttribute('tabindex', '-1')
    grid.focus = { d, s }
    const c = grid.cells[d][s]
    c.setAttribute('tabindex', '0')
    if (focus) c.focus()
  }

  /* ----- keyboard ----- */
  let keyLo = 48
  const keyEls = new Map()
  const kbHost = h('div', { class: 'jam-kbscroll' })
  const jamWindow = doc.defaultView
  let centerKeysFrame = 0
  ui.octDown = btn(tr('Octave down'), 'ghost jam-btn', () => shiftOctave(-12))
  ui.octUp = btn(tr('Octave up'), 'ghost jam-btn', () => shiftOctave(12))
  ui.kbHelp = h('p', { class: 'jam-help' })
  page.appendChild(h('section', { class: 'jam-card jam-keyboard-card', 'aria-label': tr('Keyboard') },
    h('div', { class: 'jam-kbhead' }, h('h2', { class: 'jam-h2' }, tr('Keyboard')), h('div', { class: 'jam-head-actions' }, ui.octDown, ui.octUp)),
    kbHost, ui.kbHelp))

  function centerKeyboard() {
    if (!jamWindow) return
    jamWindow.cancelAnimationFrame(centerKeysFrame)
    centerKeysFrame = jamWindow.requestAnimationFrame(() => {
      centerKeysFrame = 0
      const key = keyEls.get(60) || keyEls.get(keyLo + 12)
      if (key && kbHost.scrollWidth > kbHost.clientWidth) {
        kbHost.scrollLeft = key.offsetLeft + (key.offsetWidth - kbHost.clientWidth) / 2
      }
    })
  }

  const orientation = jamWindow?.matchMedia('(orientation: portrait)')
  if (orientation) listen(orientation, 'change', centerKeyboard)

  function buildKeyboard() {
    releaseControls()
    releaseScreenKeys()
    for (const cleanup of keyCleanups.splice(0)) cleanup()
    keyEls.clear()
    const hi = keyLo + 24
    const pitches = []
    for (let p = keyLo; p <= hi; p++) pitches.push(p)
    const whites = pitches.filter((p) => !BLACK.has(mod12(p)))
    const w = 100 / whites.length
    const kb = h('div', { class: 'jam-kb', role: 'group', 'aria-label': tr('Keyboard from {0} to {1}. Arrow keys move, Space or Enter plays', pitchName(keyLo), pitchName(hi)), style: `--whites:${whites.length}` })
    const order = []
    let whiteIdx = 0
    for (const p of pitches) {
      const black = BLACK.has(mod12(p))
      const k = h('button', { type: 'button', class: black ? 'jam-key black' : 'jam-key white', tabindex: p === keyLo ? 0 : -1, 'data-pitch': p },
        black ? null : h('span', { class: 'jam-key-name' }))
      if (black) k.style.left = `${whiteIdx * w - w * 0.3}%`
      else whiteIdx++
      bindPress(k, () => startNote(session.get().prefs.track, p, 100, 'screen'), () => endNote(p, 64, 'screen'), listenKey)
      listenKey(k, 'keydown', (e) => {
        const at = order.indexOf(p)
        const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: order.length - 1 }[e.key]
        if (to === undefined) return
        e.preventDefault()
        const next = clamp(to, 0, order.length - 1)
        keyEls.get(p).setAttribute('tabindex', '-1')
        const target = keyEls.get(order[next])
        target.setAttribute('tabindex', '0')
        target.focus()
      })
      keyEls.set(p, k)
      order.push(p)
      kb.appendChild(k)
    }
    kbHost.replaceChildren(kb)
    renderKeys(session.get())
    centerKeyboard()
  }
  function shiftOctave(delta) {
    keyLo = clamp(keyLo + delta, 24, 72)
    buildKeyboard()
    say(tr('Keyboard from {0} to {1}', pitchName(keyLo), pitchName(keyLo + 24)))
  }
  function releaseScreenKeys() {
    for (const n of [...live.values()]) if (n.channel === 'screen') endNote(n.pitch, 64, 'screen')
  }
  const keyDown = (pitch, on) => { const k = keyEls.get(pitch); if (k) toggleClass(k, 'down', on) }
  const flashPad = (drum, on) => { const p = ui.pads[drum]; if (p) toggleClass(p, 'down', on) }

  // one handler for pointer (mouse, touch, pen) and keyboard presses on a key or pad
  function bindPress(el, down, up, bind = listen) {
    const pointers = new Set()
    let typed = false
    const reset = () => {
      pointers.clear(); typed = false
      if (pressedControls.delete(reset)) up()
    }
    const begin = () => {
      if (pressedControls.has(reset)) return
      pressedControls.add(reset)
      down()
    }
    bind(el, 'pointerdown', (e) => {
      if (e.button > 0) return
      e.preventDefault()
      try { el.setPointerCapture(e.pointerId) } catch (_e) { /* not needed */ }
      pointers.add(e.pointerId)
      begin()
    })
    const lift = (e) => { if (pointers.delete(e.pointerId) && !pointers.size && !typed) reset() }
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) bind(el, ev, lift)
    bind(el, 'contextmenu', (e) => e.preventDefault())
    bind(el, 'keydown', (e) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return
      e.preventDefault()
      if (!typed) { typed = true; begin() }
    })
    const endTyped = () => {
      typed = false
      if (!pointers.size) reset()
    }
    bind(el, 'keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') endTyped() })
    bind(el, 'blur', endTyped)
    bind(el, 'click', (e) => e.preventDefault())
  }

  root.replaceChildren(page)

  /* ============================== actions ============================== */

  function say(message) { text(ui.live, message); text(ui.status, message) }

  function recordClick(ti, si) {
    const r = session.get().rec
    if (r.phase === 'idle' && pendingDraft) {
      say(tr('Keep or discard the unfinished loop before recording another.'))
      ui.draftKeep.focus()
      return
    }
    if (r.phase === 'idle' && keeper.written && !flush()) return
    const same = r.track === ti && r.slot === si
    if (r.phase === 'armed' && same) session.cancelArm()
    else if (r.phase === 'recording' && same) session.stopRecord()
    else if (r.phase === 'idle' || r.phase === 'armed') {
      if (session.armRecord(ti, si) && !clock.running) play()
    }
  }

  function exportMidi() {
    const bytes = sessionToMidi(session.dataForExport())
    const name = 'jam-session.mid'
    try {
      if (deps.download) deps.download(name, bytes, 'audio/midi')
      else {
        const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/midi' }))
        const a = h('a', { href: url, download: name })
        doc.body.appendChild(a)
        a.click()
        a.remove()
        later(() => URL.revokeObjectURL(url), 1000)
      }
      say(tr('MIDI file saved'))
    } catch (_e) {
      say(tr('The MIDI file could not be saved'))
    }
  }

  function showDraftAsk(message) {
    ui.draftAsk.hidden = ui.draftAskRow.hidden = !message
    ui.draftRow.hidden = !!message
    text(ui.draftAsk, message)
    if (message) text(ui.live, message)   // a region that was hidden a moment ago is often not read: the live region says it
  }
  function closeDraftBanner() {
    if (!keeper.drop()) {
      say(tr('Could not clear the recovery copy. Try again.'))
      return false
    }
    pendingDraft = null
    insertedDraft = null
    showDraftAsk('')
    ui.draft.hidden = true
    if (alive) ui.play.focus()
    return true
  }
  function showDraftRetry() {
    showDraftAsk('')
    text(ui.draftText, tr('Your loop is in the session. The recovery copy is still here until saving finishes.'))
    text(ui.draftKeep, tr('Retry save'))
    ui.draftDiscard.hidden = true
  }
  function showDraftOffer() {
    showDraftAsk('')
    text(ui.draftText, tr('An unfinished loop was saved when Keylight closed ({0}).', describeDraft(pendingDraft, session.get().tracks)))
    text(ui.draftKeep, tr('Keep it'))
    ui.draftDiscard.hidden = false
  }
  function checkDraftDestination(tracks) {
    // Undo, New Jam or replacing a slot can invalidate a pending retry.
    if (insertedDraft && !draftAt(insertedDraft, tracks)) {
      insertedDraft = null
      showDraftOffer()
    }
  }
  function keepDraft(replace) {
    if (!pendingDraft) return
    if (insertedDraft) { flush(); return }
    const r = session.keepDraft(pendingDraft, { replace })
    if (r.ok) {
      insertedDraft = keptDraft(pendingDraft, r.slot)
      if (!flush() && insertedDraft) {
        showDraftRetry()
        ui.draftKeep.focus()
      }
      return
    }
    if (r.why === 'full') {
      const t = session.get().tracks[pendingDraft.track]
      showDraftAsk(tr('Every slot on {0} has a loop. Replace slot {1}? You can undo this.', trackLabel(t), pendingDraft.slot + 1))
      ui.draftReplace.focus()
    } else if (r.why === 'busy') say(tr('Finish the recording first, then keep the unfinished loop'))
    else say(tr('The unfinished loop could not be used'))
  }
  function discardDraft() {
    if (!insertedDraft && closeDraftBanner()) say(tr('Unfinished loop discarded'))
  }

  function askNew() { ui.confirm.hidden = false; ui.keep.focus() }
  function doNew() {
    ui.confirm.hidden = true
    stop()
    releaseAllLive()
    session.reset()
    ui.new.focus()
  }

  /* ============================== rendering ============================== */

  let lastAnnounce = 0
  const applied = { bpm: null, delay: null, reverb: null, lock: null, tracks: [] }

  function renderTransport(st) {
    text(ui.play, st.playing ? tr('Stop') : tr('Play'))
    setAttr(ui.play, 'aria-label', st.playing ? tr('Stop') : tr('Play'))
    toggleClass(ui.play, 'playing', st.playing)
    setVal(ui.bpm, st.bpm)
    setVal(ui.swing, Math.round(st.swing * 100))
    text(ui.swingOut, `${Math.round(st.swing / 0.6 * 100)}%`)
    setAttr(ui.metro, 'aria-pressed', st.prefs.metronome)
    toggleClass(ui.metro, 'on', st.prefs.metronome)
    ui.undo.disabled = !st.canUndo
    renderPlayhead()
  }

  function renderMusic(st) {
    setVal(ui.key, st.key)
    setVal(ui.scale, st.scale)
    ui.lock.checked = st.prefs.scaleLock
    ui.snap.checked = st.prefs.snap
    for (const q of QUANTISE_CHOICES) ui.quant[q].checked = st.prefs.quantise === q
    setVal(ui.delay, Math.round(st.prefs.delay * 100))
    setVal(ui.reverb, Math.round(st.prefs.reverb * 100))
  }

  function slotStatus(st, ti, si) {
    const r = st.rec
    const clip = st.tracks[ti].slots[si]
    if (r.track === ti && r.slot === si) {
      if (r.phase === 'armed') return { state: 'armed', caption: tr('armed'), label: r.skip > 0 ? tr('armed, count-in') : tr('armed') }
      if (r.phase === 'recording' || r.phase === 'stopping' || r.phase === 'closing') return { state: 'recording', caption: tr('recording'), label: r.phase === 'stopping' ? tr('recording, stopping') : tr('recording') }
    }
    if (!clip) return { state: 'empty', label: tr('empty') }
    const bars = countText(barsOf(clip), '{0} bar', '{0} bars')
    const active = st.tracks[ti].active[0] === si
    if (st.queue[ti] === si) return { state: 'queued', caption: tr('Starts next bar'), label: tr('starts at the next bar, {0}', bars) }
    if (active && st.queue[ti] === -1) return { state: 'stopping', caption: tr('Stops next bar'), label: tr('stops at the next bar, {0}', bars) }
    if (active) {
      const caption = st.playing ? tr('playing') : tr('Ready')
      return { state: 'playing', caption, label: tr('{0}, {1}', caption, bars) }
    }
    return { state: 'has', caption: tr('Loop'), label: tr('has a loop, {0}', bars) }
  }

  function renderTracks(st) {
    st.tracks.forEach((t, i) => {
      const r = ui.tr[i]
      toggleClass(r.row, 'sel', st.prefs.track === i)
      toggleClass(r.row, 'muted', t.mute)
      setAttr(r.nameBtn, 'aria-pressed', st.prefs.track === i)
      if (r.inst) setVal(r.inst, t.instrument)
      setAttr(r.mute, 'aria-pressed', t.mute)
      toggleClass(r.mute, 'on', t.mute)
      setVal(r.level, Math.round(t.level * 100))
      setVal(r.send, Math.round(t.send * 100))
      t.slots.forEach((_c, j) => {
        const s = r.slots[j]
        const { state, label, caption } = slotStatus(st, i, j)
        const sel = st.prefs.slots[i] === j
        s.tap.setAttribute('data-state', state)
        toggleClass(s.tap, 'sel', sel)
        setAttr(s.tap, 'aria-label', tr('{0} loop {1} {2}{3}', trackLabel(t), j + 1, label, sel ? tr(', selected') : ''))
        text(s.status, caption || label)
        const recHere = st.rec.phase !== 'idle' && st.rec.track === i && st.rec.slot === j
        let recText = tr('Record')
        let recLabel = tr('Record {0} loop {1}', trackLabel(t), j + 1)
        if (recHere && st.rec.phase === 'armed') { recText = tr('Cancel'); recLabel = tr('Cancel recording {0} loop {1}', trackLabel(t), j + 1) }
        else if (recHere && st.rec.phase === 'recording') { recText = tr('Stop'); recLabel = tr('Stop recording {0} loop {1}', trackLabel(t), j + 1) }
        else if (recHere) { recText = tr('Stopping'); recLabel = tr('{0} loop {1} is stopping', trackLabel(t), j + 1) }
        text(s.rec, recText)
        setAttr(s.rec, 'aria-label', recLabel)
        toggleClass(s.rec, 'live', recHere)
        s.rec.disabled = !recHere && st.rec.phase !== 'idle' && st.rec.phase !== 'armed'
        s.clear.disabled = !t.slots[j]
        setAttr(s.clear, 'aria-label', tr('Clear {0} loop {1}', trackLabel(t), j + 1))
      })
    })
  }

  function renderGrid(st) {
    const slot = st.prefs.slots[DRUM_TRACK]
    const clip = st.tracks[DRUM_TRACK].slots[slot]
    const total = 16 * (clip ? barsOf(clip) : 1)
    if (grid.total !== total) buildGrid(total)
    text(ui.gridTitle, tr('Drum pattern, loop {0}{1}', slot + 1, clip ? '' : tr(' (empty)')))
    const on = gridFromClip(clip || { lengthBeats: BEATS_PER_BAR, events: [] }, 16)
    DRUMS.forEach((d, di) => {
      for (let s = 0; s < total; s++) {
        const c = grid.cells[di][s]
        const isOn = on[di][s] > 0
        setAttr(c, 'aria-pressed', isOn)
        toggleClass(c, 'on', isOn)
        setAttr(c, 'aria-label', tr('{0}, step {1} of {2}, {3}', d.name, s + 1, total, isOn ? tr('on') : tr('off')))
      }
    })
  }

  function renderKeys(st) {
    const drumMode = st.prefs.track === DRUM_TRACK
    const lockOn = st.prefs.scaleLock
    for (const [p, k] of keyEls) {
      const inKey = inScale(p, st.key, st.scale)
      const drum = drumMode ? drumForPitch(p) : -2
      const dim = drumMode ? drum < 0 : lockOn && !inKey
      toggleClass(k, 'dim', dim)
      toggleClass(k, 'root', !drumMode && lockOn && mod12(p - st.key) === 0)
      let name = pitchName(p)
      if (drumMode && drum >= 0) name += `, ${DRUMS[drum].name}`
      else if (dim) name += tr(', outside the scale')
      setAttr(k, 'aria-label', name)
      const label = k.firstChild
      if (label && label.className === 'jam-key-name') text(label, drumMode ? (drum >= 0 ? DRUMS[drum].name : '') : (mod12(p) === 0 ? pitchName(p) : ''))
    }
    const track = st.tracks[st.prefs.track]
    text(ui.kbHelp, tr('Playing on {0}.{1}', trackLabel(track), lockOn && !drumMode ? tr(' Keys outside {0} {1} are dimmed.', KEY_NAMES[st.key], SCALES[st.scale].name.toLowerCase()) : ''))
  }

  function renderPlayhead() {
    const st = session.get()
    let readout = tr('Stopped')
    let step = -1
    if (clock.running) {
      const b = currentBeat()
      readout = st.rec.phase === 'armed' && st.rec.skip > 0 ? tr('Count-in') : tr('Bar {0}{1}Beat {2}', Math.floor(b / BEATS_PER_BAR) + 1, dot(), Math.floor(b % BEATS_PER_BAR) + 1)
      const slot = st.tracks[DRUM_TRACK].active[0]
      const clip = slot === st.prefs.slots[DRUM_TRACK] ? st.tracks[DRUM_TRACK].slots[slot] : null
      if (clip && grid.total) step = Math.floor(((b % clip.lengthBeats) / clip.lengthBeats) * grid.total)
    }
    text(ui.readout, readout)
    if (step !== grid.lastStep) {
      if (grid.lastStep >= 0 && grid.cols[grid.lastStep]) for (const c of grid.cols[grid.lastStep]) toggleClass(c, 'now', false)
      if (step >= 0 && grid.cols[step]) for (const c of grid.cols[step]) toggleClass(c, 'now', true)
      grid.lastStep = step
    }
  }
  grid.lastStep = -1

  // sound and lights follow the session
  function applyAudio(st) {
    if (st.bpm !== applied.bpm || st.prefs.delay !== applied.delay) {
      clock.setBpm(st.bpm)
      if (fx) { try { fx.setDelay({ beats: 0.75, bpm: st.bpm, feedback: 0.35, mix: st.prefs.delay }) } catch (_e) { /* no audio */ } }
      applied.bpm = st.bpm; applied.delay = st.prefs.delay
    }
    if (st.prefs.reverb !== applied.reverb) {
      if (fx) { try { fx.setReverb({ size: 0.5, mix: st.prefs.reverb }) } catch (_e) { /* no audio */ } }
      applied.reverb = st.prefs.reverb
    }
    clock.swing = st.swing
    st.tracks.forEach((t, i) => {
      const tr = tracks[i]
      const a = applied.tracks[i] || (applied.tracks[i] = {})
      if (!tr) return
      if (a.level !== t.level) { tr.setLevel(t.level); a.level = t.level }
      if (a.send !== t.send) { tr.setSend(t.send); a.send = t.send }
      if (a.mute !== t.mute) { tr.setMute(t.mute); if (t.mute) tr.silence(); a.mute = t.mute }
      if (i !== DRUM_TRACK && a.instrument !== t.instrument) { tr.setInstrument(t.instrument); a.instrument = t.instrument }
    })
    const lockKey = st.prefs.scaleLock ? `${st.key}:${st.scale}` : ''
    if (lockKey !== applied.lock) {
      applied.lock = lockKey
      if (lights) {
        try {
          if (lockKey) lights.show(scalePitches(st.key, st.scale, 21, 108), lightColour())
          else lights.clear()
        } catch (_e) { /* no keyboard attached */ }
      }
    }
  }

  function render(st) {
    renderTransport(st)
    renderMusic(st)
    renderTracks(st)
    renderGrid(st)
    renderKeys(st)
    applyAudio(st)
    if (st.announce.n !== lastAnnounce) {
      lastAnnounce = st.announce.n
      say(st.announce.text)
    }
  }

  const unsubscribe = session.subscribe((st) => {
    if (!alive) return
    checkDraftDestination(st.tracks)
    dirty = true
    if (saveTimer) { clearTimeout(saveTimer); timers.delete(saveTimer) }
    saveTimer = later(() => { saveTimer = 0; flush() }, 500)
    // the take ended (committed, closing into its slot, or cancelled): the session is saved first, then the copy goes
    const phase = st.rec.phase
    if ((lastPhase === 'recording' || lastPhase === 'stopping') && phase !== 'recording' && phase !== 'stopping') flush()
    lastPhase = phase
    render(st)
  })

  // a take being played is copied every 2 s; hiding, freezing or closing the page saves everything at once
  const draftTimer = setInterval(() => { if (alive) writeDraft() }, DRAFT_EVERY_MS)
  const suspend = () => { releaseAllLive(); persistNow() }
  listen(doc, 'visibilitychange', () => { if (doc.visibilityState === 'hidden' || doc.hidden) suspend() })
  listen(doc, 'freeze', suspend)
  if (doc.defaultView) {
    listen(doc.defaultView, 'pagehide', suspend)
    listen(doc.defaultView, 'blur', releaseControls)
  }

  buildGrid(16)
  buildKeyboard()
  // the announcement counter starts at the current value: nothing is said on opening
  lastAnnounce = session.get().announce.n
  render(session.get())

  /* ============================== the returned handle ============================== */

  function destroy() {
    if (!alive) return
    if (centerKeysFrame) jamWindow.cancelAnimationFrame(centerKeysFrame)
    releaseAllLive()
    stop()
    cancelClicks()
    alive = false
    mounted.delete(root)
    clock.stop()
    unWindow()
    unsubscribe()
    clearInterval(sweepTimer); clearInterval(tickTimer); clearInterval(draftTimer)
    for (const t of timers) clearTimeout(t)
    timers.clear()
    pending = []
    voices = []
    live.clear()
    for (const tr of tracks) {
      try { tr.silence() } catch (_e) { /* already gone */ }
      try { tr.dispose() } catch (_e) { /* already gone */ }
    }
    tracks = []
    if (lights) { try { lights.clear() } catch (_e) { /* no keyboard attached */ } }
    // stop() above has put a running take into its slot; the session is saved before its copy is removed
    flush()
    for (const cleanup of keyCleanups.splice(0)) cleanup()
    for (const fn of cleanups.splice(0)) fn()
    root.replaceChildren()
  }

  const api = {
    destroy,
    releaseNotes: releaseAllLive,   // let go of every key still sounding (setup opens over a held note)
    noteOn: (pitch, vel = 100, channel = 0) => startNote(session.get().prefs.track, pitch, vel, channel),
    noteOff: (pitch, lift = 64, channel = 0) => endNote(pitch, lift, channel),
    bend: (channel, semis) => gesture(channel, 'bend', semis),
    press: (channel, v) => gesture(channel, 'press', v),
    slide: (channel, v) => gesture(channel, 'slide', v),
    state: () => ({
      alive,
      playing: clock.running,
      beat: currentBeat(),
      session: session.get(),
      heldNotes: live.size,
      pendingGestures: pending.length,
      soundOk: tracks.length === session.get().tracks.length,
      trackCount: tracks.length,
      scheduled
    })
  }
  mounted.set(root, api)
  return api
}
