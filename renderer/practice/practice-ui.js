import { countText, tr } from '../i18n.js'
// The Practice hub: one suggestion, then a row per activity in two short lists; the metronome opens under its row. DOM is built with createElement and
// textContent only. Everything that touches the app is injected through `deps`:
//   deps.activities            the registry list (default: ACTIVITIES)
//   deps.getStats() / deps.setStats(stats)   read and write the practice stats (lumi.practice)
//   deps.launch(activity, level)             start an activity: an exercise at a level, or a screen (level is 0); not the metronome
//   deps.now()                               ms for stats timestamps (default Date.now)
//   deps.audio: { init(), now(), click(accent, when), cancelClicks() }   the audio clock and the click sound
//   deps.createClock, deps.setTimer, deps.clearTimer, deps.tapNow   (optional) for tests
// mountPractice(root, deps) -> { refresh(), openMetronome(), stopMetronome(), metronomeRunning(), metronome(), destroy() }
import { ACTIVITIES, suggestLevel, bestAt, parseStats, recordUse, tempoFromTaps, isExercise } from './registry.js'
import { createClock } from '../jam/clock.js'

const BAR_SIZES = [2, 3, 4, 6]
const pct = (x) => Math.round(x * 100) + '%'

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k === 'class') e.className = v
    else if (k === 'text') e.textContent = v
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else e.setAttribute(k, v === true ? '' : v)
  }
  for (const kid of kids) if (kid) e.append(kid)
  return e
}

const SVGNS = 'http://www.w3.org/2000/svg'
// 24x24 line icons, one list of path strings each (built with createElementNS, no markup strings)
const ICONS = {
  playground: ['M4 17V8l5 3 3-6 3 6 5-3v9', 'M4 20h16'],
  jam: ['M4 12a8 8 0 0 1 14-5.3', 'M20 12a8 8 0 0 1-14 5.3', 'M18 3v4h-4', 'M6 21v-4h4'],
  ear: ['M7 9a5 5 0 0 1 10 0c0 3-3 3.5-3 6.5a2.5 2.5 0 0 1-5 0', 'M12 9a1.5 1.5 0 0 1 1.5 1.5'],
  echo: ['M4 12h3l3-6v12l-3-6', 'M14 9a4 4 0 0 1 0 6', 'M17 6.5a8 8 0 0 1 0 11'],
  rhythm: ['M8 3h8l2 18H6z', 'M12 17 16 7', 'M9.5 12h5'],
  sight: ['M3 7h18M3 11h18M3 15h18M3 19h18', 'M9 3v18'],
  toolbox: ['M3 5h18v14H3z', 'M8 5v14M13 5v14M18 5v14', 'M6 5v8M11 5v8M16 5v8'],
  games: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 12h.01'],
  metronome: ['M9 3h6l3 18H6z', 'M12 17 15 8', 'M10 13h4']
}
function icon(id, cls = 'pr-ic') {
  const svg = document.createElementNS(SVGNS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false')
  for (const d of ICONS[id] || ICONS.games) { const path = document.createElementNS(SVGNS, 'path'); path.setAttribute('d', d); svg.append(path) }
  return svg
}
// The two lists, in the order they are read. An activity that is in neither goes at the end of the second.
export const GROUPS = [
  { name: tr('Train'), ids: ['ear', 'echo', 'rhythm', 'sight'] },
  { name: tr('Play and make'), ids: ['playground', 'jam', 'toolbox', 'games', 'metronome'] }
]

export function mountPractice(root, deps) {
  const activities = deps.activities || ACTIVITIES
  const nowMs = deps.now || (() => Date.now())
  const audio = deps.audio
  const mkClock = deps.createClock || createClock
  const setTimer = deps.setTimer || ((fn, ms) => setTimeout(fn, ms))
  const clearTimer = deps.clearTimer || ((id) => clearTimeout(id))
  const tapNow = deps.tapNow || (() => performance.now())
  const stats = () => parseStats(deps.getStats())
  const picks = new Map()                  // exercise id -> its level picker, Start button and line

  /* ----- the metronome ----- */
  const metro = { bpm: 80, bpb: 4, accent: true, running: false, beat: -1, clock: null, off: null, timers: new Set(), taps: [] }
  let ui = null                            // the metronome's controls, set by buildMetronome

  function paintBeat() {
    if (!ui) return
    ui.dots.forEach((d, i) => {
      d.classList.toggle('now', metro.running && i === metro.beat)
      d.classList.toggle('first', i === 0)
    })
    ui.beatText.textContent = metro.running && metro.beat >= 0 ? tr('Beat {0} of {1}', metro.beat + 1, metro.bpb) : tr('Stopped')
  }
  function paintMetro() {
    if (!ui) return
    ui.tempo.value = String(metro.bpm)
    ui.slider.value = String(metro.bpm)
    ui.slider.setAttribute('aria-valuetext', tr('{0} beats per minute', metro.bpm))
    for (const b of ui.bars) b.setAttribute('aria-pressed', String(Number(b.dataset.n) === metro.bpb))
    ui.accent.checked = metro.accent
    ui.toggle.textContent = metro.running ? tr('Stop') : tr('Start')
    ui.toggle.setAttribute('aria-label', metro.running ? tr('Stop the metronome') : tr('Start the metronome'))
    ui.toggle.classList.toggle('primary', !metro.running)
    ui.toggle.classList.toggle('ghost', metro.running)
    ui.panel.classList.toggle('running', metro.running)
    if (ui.line) ui.line.textContent = metro.running ? tr('Running at {0}', metro.bpm) : ui.idle      // the row says so when the controls are closed
    paintBeat()
  }
  function buildDots() {
    ui.dotRow.replaceChildren(...Array.from({ length: metro.bpb }, () => el('span', { class: 'pr-dot' })))
    ui.dots = [...ui.dotRow.children]
  }
  function onWindow({ fromBeat, toBeat, timeOfBeat }) {
    for (let b = Math.ceil(fromBeat - 1e-9); b < toBeat - 1e-9; b++) {
      const when = timeOfBeat(b)
      const inBar = ((b % metro.bpb) + metro.bpb) % metro.bpb
      audio.click(metro.accent && inBar === 0, when)
      const id = setTimer(() => { metro.timers.delete(id); metro.beat = inBar; paintBeat() }, Math.max(0, (when - audio.now()) * 1000))
      metro.timers.add(id)
    }
  }
  function startMetro() {
    if (metro.running) return
    audio.init()
    metro.clock = mkClock({ now: () => audio.now(), bpm: metro.bpm, beatsPerBar: metro.bpb })
    metro.off = metro.clock.onWindow(onWindow)
    metro.clock.start()
    metro.running = true
    metro.beat = -1
    deps.setStats(recordUse(stats(), 'metronome', nowMs()))
    paintMetro()
  }
  function stopMetro() {
    if (!metro.running && !metro.clock) return
    if (metro.off) metro.off()
    if (metro.clock) metro.clock.stop()
    metro.off = null; metro.clock = null
    for (const id of metro.timers) clearTimer(id)
    metro.timers.clear()
    try { audio.cancelClicks() } catch { /* no audio yet */ }
    metro.running = false
    metro.beat = -1
    paintMetro()
  }
  function setTempo(v) {
    const n = Math.min(220, Math.max(40, Math.round(Number(v)) || metro.bpm))
    metro.bpm = n
    if (metro.clock) metro.clock.setBpm(n)
    paintMetro()
  }
  function setBar(n) {
    if (!BAR_SIZES.includes(n) || n === metro.bpb) return
    const was = metro.running
    stopMetro()
    metro.bpb = n
    buildDots()
    paintMetro()
    if (was) startMetro()
  }
  function tap() {
    const t = tapNow()
    metro.taps = metro.taps.filter((x) => t - x <= 2000)
    metro.taps.push(t)
    const bpm = tempoFromTaps(metro.taps)
    if (bpm) setTempo(bpm)
  }

  function buildMetronome(activity) {
    const tempo = el('input', { type: 'number', id: 'prTempo', min: 40, max: 220, step: 1, inputmode: 'numeric', class: 'pr-num' })
    const slider = el('input', { type: 'range', min: 40, max: 220, step: 1, class: 'pr-slider', 'aria-label': tr('Tempo slider, 40 to 220 beats per minute') })
    const bars = BAR_SIZES.map((n) => el('button', { type: 'button', class: 'pr-seg', 'data-n': n, 'aria-pressed': 'false', 'aria-label': countText(n, '{0} beat per bar', '{0} beats per bar'), text: String(n), onclick: () => setBar(n) }))
    const accent = el('input', { type: 'checkbox', id: 'prAccent', checked: true })
    const toggle = el('button', { type: 'button', class: 'ghost pr-start', onclick: () => (metro.running ? stopMetro() : startMetro()), text: tr('Start') })
    const dotRow = el('div', { class: 'pr-dots', 'aria-hidden': 'true' })
    const beatText = el('span', { class: 'pr-beattext', text: tr('Stopped') })
    const step = (d, label, glyph) => el('button', { type: 'button', class: 'pr-step', 'aria-label': label, text: glyph, onclick: () => setTempo(metro.bpm + d) })
    const panel = el('div', { class: 'pr-metro', id: 'prMetro', role: 'group', 'aria-label': tr('Metronome controls'), hidden: true },
      el('div', { class: 'pr-tempo' },
        el('label', { for: 'prTempo', class: 'pr-lab', text: tr('Tempo (beats per minute)') }),
        el('div', { class: 'pr-dial' }, step(-1, tr('Slower by one beat per minute'), '\u2212'), tempo, step(1, tr('Faster by one beat per minute'), '+')),
        el('span', { class: 'pr-unit', 'aria-hidden': 'true', text: 'BPM' }),
        el('button', { type: 'button', class: 'ghost pr-tap', text: tr('Tap tempo'), 'aria-label': tr('Tap tempo: tap along with the beat'), onclick: tap })),
      slider,
      el('div', { class: 'pr-dots-wrap' }, dotRow, beatText),
      el('div', { class: 'pr-opts' },
        el('div', { class: 'pr-row' }, el('span', { class: 'pr-lab', id: 'prBarsLab', text: tr('Beats per bar') }), el('div', { class: 'pr-segs', role: 'group', 'aria-labelledby': 'prBarsLab' }, ...bars)),
        el('label', { class: 'pr-check' }, accent, el('span', { text: tr('Accent on beat one') }))),
      el('div', { class: 'pr-acts' }, toggle))
    tempo.addEventListener('change', () => setTempo(tempo.value))
    slider.addEventListener('input', () => setTempo(slider.value))
    accent.addEventListener('change', () => { metro.accent = accent.checked })
    ui = { panel, tempo, slider, bars, accent, toggle, dotRow, beatText, dots: [], line: null, idle: activity.line }
    buildDots()
    paintMetro()
    return panel
  }

  /* ----- the hub ----- */
  const chevron = () => { const svg = document.createElementNS(SVGNS, 'svg'), path = document.createElementNS(SVGNS, 'path'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'pr-chev'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', 'm9 5 7 7-7 7'); svg.append(path); return svg }
  // The row says how you did at the level it will start, or what the exercise is.
  function paintRow(a) {
    const p = picks.get(a.id), level = Number(p.select.value), best = bestAt(stats(), a.id, level)
    p.line.textContent = best === null ? a.line : tr('Best {0}', pct(best))          // at the level beside it
    p.go.setAttribute('aria-label', tr('{0}. {1}. Start level {2}', a.title, p.line.textContent, level))
  }
  const face = (a, line) => [el('span', { class: 'pr-tile', 'aria-hidden': 'true' }, icon(a.id)), el('span', { class: 'pr-text' }, el('span', { class: 'pr-title', text: a.title }), ' ', line)]
  function item(a) {
    const line = el('span', { class: 'pr-line', text: a.line })
    if (a.panel === 'metronome') {
      const panel = buildMetronome(a)
      const go = el('button', { type: 'button', class: 'pr-go', 'data-act': 'open', 'aria-expanded': 'false', 'aria-controls': 'prMetro', onclick: () => showMetro(ui.panel.hidden) }, ...face(a, line), chevron())
      ui.line = line; ui.row = go
      return el('li', { class: 'pr-item pr-fold', 'data-id': a.id }, go, panel)
    }
    if (!isExercise(a)) return el('li', { class: 'pr-item', 'data-id': a.id }, el('button', { type: 'button', class: 'pr-go', 'data-act': 'start', onclick: () => launch(a, 0) }, ...face(a, line), chevron()))
    const select = el('select', { class: 'pr-select', 'data-act': 'level', 'aria-label': tr('{0} level', a.title) })
    for (let l = 1; l <= a.levels; l++) select.append(el('option', { value: String(l), text: tr('Level {0}', l) }))
    const go = el('button', { type: 'button', class: 'pr-go', 'data-act': 'start', onclick: () => launch(a, Number(select.value)) }, ...face(a, line))
    select.addEventListener('change', () => paintRow(a))
    picks.set(a.id, { select, go, line, activity: a })
    return el('li', { class: 'pr-item', 'data-id': a.id }, go, select)
  }
  function showMetro(on) {
    if (!ui) return
    ui.panel.hidden = !on
    ui.row.setAttribute('aria-expanded', String(on))
  }
  const launch = (a, level) => deps.launch(a, level)

  /* the suggestion: the exercise played least (registry order breaks ties), else the one not played for longest */
  function recommend() {
    const s = stats()
    const list = activities.filter(isExercise)
    if (!list.length) return null
    const plays = (a) => (s.items[a.id] ? s.items[a.id].plays : 0)
    const at = (a) => (s.items[a.id] ? s.items[a.id].lastAt : 0)
    return list.reduce((best, a) => (plays(a) < plays(best) || (plays(a) === plays(best) && plays(a) > 0 && at(a) < at(best)) ? a : best), list[0])
  }
  const reco = el('section', { class: 'pr-reco', 'aria-labelledby': 'prRecoTitle' })
  function paintReco() {
    const a = recommend()
    reco.hidden = !a
    if (!a) return
    const level = suggestLevel(stats(), a.id)
    reco.replaceChildren(
      el('span', { class: 'pr-tile pr-tile-l', 'aria-hidden': 'true' }, icon(a.id)),
      el('div', { class: 'pr-reco-text' },
        el('p', { class: 'pr-reco-cap', text: tr('Next for you, about 5 minutes') }),
        el('h2', { class: 'pr-reco-title', id: 'prRecoTitle', text: tr('{0}, level {1}', a.title, level) })),
      el('button', { type: 'button', class: 'primary btn-l pr-reco-go', 'data-act': 'reco', 'aria-label': tr('Start {0}, level {1}', a.title, level), text: tr('Start'), onclick: () => launch(a, suggestLevel(stats(), a.id)) }))
  }

  /** Repaint the suggestion, the suggested levels and the best results from the stored stats (the metronome keeps running and keeps its settings). */
  function refresh() {
    const s = stats()
    for (const [id, p] of picks) {
      const suggested = suggestLevel(s, id)
      for (const o of p.select.options) { const is = Number(o.value) === suggested; o.textContent = is ? tr('Level {0} ★', o.value) : tr('Level {0}', o.value); o.setAttribute('aria-label', is ? tr('Level {0}, suggested', o.value) : tr('Level {0}', o.value)) }   // short enough for a phone's select
      // Leaving a round early doesn't change the learner's choice. Only
      // adopt a new suggestion when a round was recorded or progress reset.
      const plays = s.items[id]?.plays || 0
      if (p.plays !== plays) p.select.value = String(suggested)
      p.plays = plays
      paintRow(p.activity)
    }
    paintReco()
  }

  const placed = new Set(GROUPS.flatMap((g) => g.ids)), rest = activities.filter((a) => !placed.has(a.id))
  const lists = GROUPS.map((g, i) => {
    const mine = [...g.ids.map((id) => activities.find((a) => a.id === id)).filter(Boolean), ...(i === GROUPS.length - 1 ? rest : [])]
    return mine.length ? el('section', { class: 'pr-group', 'aria-labelledby': 'prGroup' + i }, el('h2', { class: 'pr-sec', id: 'prGroup' + i, text: g.name }), el('ul', { class: 'pr-list' }, ...mine.map(item))) : null
  })
  root.replaceChildren(el('div', { class: 'pr-page' }, reco, el('div', { class: 'pr-groups' }, ...lists),
    el('p', { class: 'pr-lead', text: tr('Practice never changes your course progress, and every minute counts toward today’s goal.') })))
  refresh()

  return {
    refresh,
    openMetronome() { showMetro(true); return ui?.panel || null },
    stopMetronome: stopMetro,
    metronomeRunning: () => metro.running,
    metronome: () => ({ running: metro.running, bpm: metro.bpm, beatsPerBar: metro.bpb, accent: metro.accent, beat: metro.beat }),
    destroy() { stopMetro(); root.replaceChildren() }
  }
}
