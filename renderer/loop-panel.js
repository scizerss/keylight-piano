import { tr } from './i18n.js'
// The Loop and speed panel, opened from its button under the keys, and the two loop ends on the position strip. It never stops the
// song. A roomy window shows it in the player's column, over the controls, so it covers no notes; a phone or a short window shows it
// as a sheet from the bottom, with the rest dimmed and the keyboard focus kept inside.
//
// One change of the loop is one commit: dragging an end only moves its marker, and the player hears about it on release.
import { RATE_MAX, rateFloor, stepRate, rateText, beatGrid, stepTime, snapTime, barNumber, moveEdge, setEdgeHere, settleLoop, timeText } from './practice-tools.js'
import { barSpans, loneBar, loopButton, loopGo, loopedBars, spanAt, tapBar, touchedBars } from './loop-bars.js'

const HOLD_FIRST = 420, HOLD_NEXT = 110      // ms: holding a stepper repeats it

// player(), song(): the current ones or null. why(): the reason the panel is not offered now, '' when it is.
// setRate(rate), commit(loop | null): what the app does with a new speed or loop. say(text): the toast. go(loop): play it from its start.
// missed(spans): how many notes were missed in each bar, or null when nothing was played yet.
export function mountLoopPanel({ $, player, song, hasRecording, why, setRate, commit, say, go = () => {}, missed = () => null }) {
  const panel = $('loopPanel'), opener = $('btnLoopPanel')
  const marks = { a: $('loopMarkerA'), b: $('loopMarkerB') }
  let grid = null, gridFor = null, drag = null
  const holds = []            // each stepper's stop()
  const scrim = $('loopScrim'), units = [...($('loopUnit').querySelectorAll?.('button') || [])]
  const roomy = globalThis.matchMedia?.('(min-width: 1000px) and (min-height: 700px)')
  let unit = 'beat', spans = [], spansFor = null, bars = [], lost = null, drawn = null      // drawn: the spans the buttons stand for

  const range = () => ({ from: player().sectionStart || 0, end: player().end })
  // a drag belongs to the song it began on: another song, or a reason not to loop, ends it
  const stale = () => !!drag && (drag.player !== player() || drag.song !== song() || !!why())
  const endDrag = () => { if (drag) { marks[drag.edge].classList.remove('dragging'); drag = null } }
  const now = () => { if (stale()) endDrag(); const l = player()?.loop; return drag ? drag.loop : l && l.on && l.a != null && l.b != null ? { a: l.a, b: l.b } : null }
  const gridNow = () => { const s = song(); if (gridFor !== s) { gridFor = s; grid = beatGrid(s) } return grid }
  const isOpen = () => !panel.hidden

  const spansNow = () => {
    const s = song(), { from, end } = range()
    if (!spansFor || spansFor.s !== s || spansFor.from !== from || spansFor.end !== end) { spansFor = { s, from, end }; spans = barSpans(gridNow(), { from, end }) }
    return spans
  }
  const place = (t) => { const n = barNumber(gridNow(), t); return timeText(t) + (n ? tr(', bar {0}', n) : '') }
  const put = (el, text) => { if (el.textContent !== text) el.textContent = text }

  function sync() {
    const p = player(), s = song()
    const blocked = why()
    opener.hidden = !!blocked
    if (stale()) endDrag()
    if (blocked || !p || !s) { stopHolds(); marks.a.tabIndex = marks.b.tabIndex = -1; if (isOpen()) close(false); return }
    const loop = now()
    const rate = p.rate
    const label = loopButton(spansNow(), loop, rate)
    put($('btnLoopPanelText'), label.long); put($('btnLoopPanelShort'), label.short)
    opener.classList.toggle('on', !!loop)
    opener.setAttribute('aria-label', loop ? tr('{0}, change the loop and speed', label.long) : tr('Loop and speed, {0}', rateText(rate)))
    syncMarks(loop)
    if (!isOpen()) return
    if (drawn !== spans) fill()                       // another song, or another part of it, while the panel was open
    const { from, end } = range(), rec = hasRecording()
    for (const [edge, t, none] of [['a', loop?.a, tr('Song start')], ['b', loop?.b, tr('Song end')]]) {
      const up = edge === 'a' ? 'A' : 'B'
      put($('loopTime' + up), loop ? timeText(t) : none)
      const n = loop ? barNumber(gridNow(), edge === 'b' ? t - 0.05 : t) : 0
      put($('loopBar' + up), n ? tr('bar {0}', n) : '')
      $('loopLess' + up).disabled = !loop || (edge === 'a' && t <= from + 0.01)
      $('loopMore' + up).disabled = !loop || (edge === 'b' && t >= end - 0.01)
    }
    put($('loopSpeedNow'), rateText(rate))
    $('loopSlower').disabled = rate <= rateFloor(rec) + 1e-6
    $('loopFaster').disabled = rate >= RATE_MAX - 1e-6
    $('loopSlower').title = rec && $('loopSlower').disabled ? tr('A recording cannot play slower than 50%') : tr('Slower (5%)')
    $('loopClear').disabled = !loop
    put($('loopGo'), loopGo(spans, loop, rate))
    $('loopGo').disabled = !loop
    syncBars(loop)
  }

  // ---------- the bars to tap ----------
  const find = $('loopFind'), number = $('loopFindNumber'), hint = $('loopFindError')
  const clearFindError = () => { put(hint, ''); number.removeAttribute?.('aria-invalid') }
  function focusBar(i) {
    const b = bars[i]
    if (!b) return
    for (const x of bars) x.tabIndex = x === b ? 0 : -1
    b.focus({ preventScroll: true })
    b.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }
  // Find only moves focus. Enter or a tap on the focused bar chooses it.
  function findBar() {
    if (find.hidden || !isOpen() || why()) return
    const input = number.value.trim()
    const i = /^\d+$/.test(input) ? spans.findIndex(s => s.no === Number(input)) : -1
    if (i < 0) {
      number.setAttribute('aria-invalid', 'true')
      put(hint, tr('Use a bar from {0} to {1}.', spans[0].no, spans[spans.length - 1].no))
      number.focus()
      number.select?.()
      return
    }
    clearFindError()
    focusBar(i)
  }
  $('loopFindGo').addEventListener('click', findBar)
  number.addEventListener('input', clearFindError)
  number.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault(); e.stopPropagation()
    if (!e.repeat) findBar()
  })
  function drawBars() {
    const host = $('loopBars'), doc = panel.ownerDocument, list = spansNow()
    const pick = list.length > 1
    $('loopPick').hidden = !pick
    find.hidden = list.length <= 24
    number.value = ''
    clearFindError()
    if (!find.hidden) number.placeholder = `${list[0].no}-${list[list.length - 1].no}`
    if (!pick) { drawn = list; bars = []; host.replaceChildren?.(); return }
    if (drawn !== list) {
      drawn = list
      bars = list.map((span, i) => {
        const b = doc.createElement('button')
        b.type = 'button'; b.textContent = span.no > 0 ? String(span.no) : '0'; b.tabIndex = -1; b.dataset.i = String(i)
        return b
      })
      host.replaceChildren(...bars)
    }
    const at = Math.max(0, spanAt(list, now()?.a ?? player().currentPosition()))
    bars.forEach((b, i) => { b.tabIndex = i === at ? 0 : -1 })
    const cell = bars[at]                              // open at the loop, or at the bar the song is in
    // The grid is the buttons' offset parent. Preserve the padding for the focus outline.
    host.scrollTop = Math.max(0, cell.offsetTop - bars[0].offsetTop)
  }
  function syncBars(loop) {
    if (!bars.length) return
    const on = loopedBars(spans, loop) || touchedBars(spans, loop), whole = !!loopedBars(spans, loop)
    bars.forEach((b, i) => {
      const inside = !!on && i >= on[0] && i <= on[1], n = lost?.[i] || 0, name = (spans[i].no > 0 ? tr('Bar {0}', spans[i].no) : tr('Before bar 1')) + (n ? tr(', {0} missed', n) : '')
      if (b.getAttribute('aria-pressed') !== String(inside)) b.setAttribute('aria-pressed', String(inside))
      if (b.getAttribute('aria-label') !== name) b.setAttribute('aria-label', name)
      b.classList.toggle('part', inside && !whole && (i === on[0] || i === on[1]))
      b.classList.toggle('missed', n > 0)
    })
    const one = loneBar(spans, loop) >= 0, dots = !!lost && lost.some((n) => n > 0)
    put($('loopHow'), one ? tr('Tap another bar to stretch the loop to it.') : dots ? tr('Tap the bars you want to repeat. A dot marks bars you missed.') : tr('Tap the bars you want to repeat.'))
  }
  $('loopBars').addEventListener('click', (e) => {
    const b = e.target.closest?.('button')
    if (!b || why()) return
    const i = Number(b.dataset.i)
    for (const x of bars) x.tabIndex = x === b ? 0 : -1
    apply(tapBar(spansNow(), now(), i), true)
  })
  // one stop for Tab; the arrows walk the bars
  $('loopBars').addEventListener('keydown', (e) => {
    const i = bars.indexOf(e.target)
    if (i < 0) return
    const row = Math.max(1, bars.findIndex((b) => b.offsetTop > bars[0].offsetTop))
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + row, ArrowUp: i - row, Home: 0, End: bars.length - 1 }[e.key]
    if (next == null) return
    e.preventDefault(); e.stopPropagation()
    focusBar(Math.max(0, Math.min(bars.length - 1, next)))
  })

  // ---------- Move by: a beat or a whole bar ----------
  function setUnit(next) {
    unit = next
    for (const b of units) b.setAttribute('aria-pressed', String(b.dataset.unit === unit))
    const bar = unit === 'bar'
    const earlier = bar ? tr('One bar earlier') : tr('One beat earlier')
    const later = bar ? tr('One bar later') : tr('One beat later')
    for (const [id, label, title] of [
      ['loopLessA', bar ? tr('Loop start one bar earlier') : tr('Loop start one beat earlier'), earlier],
      ['loopMoreA', bar ? tr('Loop start one bar later') : tr('Loop start one beat later'), later],
      ['loopLessB', bar ? tr('Loop end one bar earlier') : tr('Loop end one beat earlier'), earlier],
      ['loopMoreB', bar ? tr('Loop end one bar later') : tr('Loop end one beat later'), later]
    ]) {
      $(id).setAttribute('aria-label', label)
      $(id).title = title
    }
  }
  for (const b of units) b.addEventListener('click', () => setUnit(b.dataset.unit))

  function syncMarks(loop) {
    for (const edge of ['a', 'b']) {
      const el = marks[edge]
      el.tabIndex = loop ? 0 : -1
      if (!loop) continue
      const { from, end } = range()
      el.setAttribute('aria-valuemin', from.toFixed(1))
      el.setAttribute('aria-valuemax', end.toFixed(1))
      el.setAttribute('aria-valuenow', loop[edge].toFixed(1))
      el.setAttribute('aria-valuetext', place(loop[edge]))
    }
  }

  // ---------- moving an end ----------
  function apply(loop, quiet) {
    if (!loop) return
    loop = settleLoop(loop, song()?.notes, range())
    commit(loop)
    sync()
    if (!quiet) say(tr('Looping {0} to {1}', timeText(loop.a), timeText(loop.b)))
  }
  function nudge(edge, dir, unit) {
    const loop = now()
    if (!loop || why()) return
    const next = moveEdge(loop, edge, stepTime(gridNow(), loop[edge], dir, unit), range())
    if (next && (next.a !== loop.a || next.b !== loop.b)) apply(next, true)
  }
  function here(edge) {
    if (why()) return
    const g = gridNow(), at = player().currentPosition()
    apply(setEdgeHere(now(), edge, snapTime(g, at, g.beat * 0.5), range()))
  }

  for (const [edge, up] of [['a', 'A'], ['b', 'B']]) {
    hold($('loopLess' + up), () => nudge(edge, -1, unit))
    hold($('loopMore' + up), () => nudge(edge, 1, unit))
    $('loopHere' + up).addEventListener('click', () => here(edge))
    const el = marks[edge]
    el.addEventListener('keydown', (e) => {
      const dir = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 }[e.key]
      if (!dir) return
      e.preventDefault(); e.stopPropagation()       // the scrubber under it seeks on arrows
      nudge(edge, dir, e.shiftKey || e.key.startsWith('Page') ? 'bar' : 'beat')
    })
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || drag || why()) return
      const loop = now()
      if (!loop) return
      e.stopPropagation(); e.preventDefault()        // not a scrub
      const box = $('progress').getBoundingClientRect(), { from, end } = range()
      drag = { edge, player: player(), song: song(), id: e.pointerId, loop, start: loop, offset: e.clientX - (box.left + ((loop[edge] - from) / (end - from)) * box.width) }
      try { el.setPointerCapture(e.pointerId) } catch (_e) { /* not capturable */ }
      el.focus({ preventScroll: true })
      el.classList.add('dragging')
    })
    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return
      if (stale()) return endDrag()
      const box = $('progress').getBoundingClientRect(), { from, end } = range(), perPx = (end - from) / Math.max(1, box.width)
      const t = from + (e.clientX - drag.offset - box.left) * perPx
      const next = moveEdge(drag.start, edge, e.altKey ? t : snapTime(gridNow(), t, perPx * 9), range())
      if (next) { drag.loop = next; sync() }
    })
    const drop = (keep) => (e) => {
      if (!drag || e.pointerId !== drag.id) return
      const gone = stale(), { loop, start } = drag
      endDrag()
      if (gone) return sync()
      if (keep && (loop.a !== start.a || loop.b !== start.b)) apply(loop); else sync()
    }
    el.addEventListener('pointerup', drop(true))
    el.addEventListener('pointercancel', drop(false))
    el.addEventListener('lostpointercapture', drop(false))
    el.addEventListener('click', (e) => e.stopPropagation())
  }

  // ---------- speed ----------
  const speed = (dir) => { const p = player(); if (p && !why()) { setRate(stepRate(p.rate, dir, hasRecording())); sync() } }
  hold($('loopSlower'), () => speed(-1))
  hold($('loopFaster'), () => speed(1))

  // ---------- open and close ----------
  const sheet = () => !!roomy && !roomy.matches
  // the sheet or the column, also when the window changes size while it is open
  function shape() {
    const on = isOpen() && sheet()
    panel.classList.toggle('is-sheet', on)
    if (on) { panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true') } else { panel.setAttribute('role', 'group'); panel.removeAttribute?.('aria-modal') }
    scrim.hidden = !on
  }
  function focusSheet() {
    if (isOpen() && sheet() && !panel.contains(panel.ownerDocument.activeElement)) {
      (bars.find((b) => b.tabIndex === 0) || $('loopHereA')).focus({ preventScroll: true })
    }
  }
  roomy?.addEventListener?.('change', () => { shape(); focusSheet() })
  function fill() {
    const list = spansNow()
    lost = list.length > 1 ? missed(list) : null
    $('loopUnit').hidden = list.length < 2             // no bar lines: only the beat's length is known
    if (list.length < 2) setUnit('beat')
    drawBars()
  }
  function open() {
    if (why()) return
    panel.hidden = false
    opener.setAttribute('aria-expanded', 'true')
    shape()
    fill()
    sync()
    focusSheet()
  }
  function close(focus = true) {
    if (!isOpen()) return
    stopHolds()
    const inside = panel.contains(panel.ownerDocument.activeElement)
    panel.hidden = true
    opener.setAttribute('aria-expanded', 'false')
    shape()
    if (focus && inside) opener.focus({ preventScroll: true })
  }
  opener.addEventListener('click', () => (isOpen() ? close() : open()))
  scrim.addEventListener('click', () => close())
  $('loopPanelClose').addEventListener('click', () => close())
  $('loopClear').addEventListener('click', () => { commit(null); sync(); $('loopHereA').focus({ preventScroll: true }) })
  $('loopGo').addEventListener('click', () => { const loop = now(); if (!loop || why()) return; close(false); go(loop); $('btnPlay').focus({ preventScroll: true }) })      // Space pauses it
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
    if (!panel.classList.contains?.('is-sheet')) return
    if (e.key !== 'Tab') { if (/^[123lL]$/.test(e.key)) e.stopPropagation(); return }      // the player behind the sheet has its own keys
    const stops = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled)')].filter((b) => b.tabIndex >= 0 && b.offsetParent !== null)
    const edge = e.shiftKey ? stops[0] : stops[stops.length - 1]
    if (panel.ownerDocument.activeElement === edge || !panel.contains(panel.ownerDocument.activeElement)) { e.preventDefault(); (e.shiftKey ? stops[stops.length - 1] : stops[0])?.focus() }
  })

  function stopHolds() { for (const stop of holds) stop() }

  // A press runs once; holding it repeats. The keyboard and assistive tech use the plain click.
  function hold(btn, run) {
    let timer = null, held = false, by = null
    const stop = () => { clearTimeout(timer); timer = null }
    holds.push(stop)
    btn.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return
      held = false; stop(); by = player()
      const again = () => { if (btn.disabled || !isOpen() || why() || by !== player()) return stop(); held = true; run(); timer = setTimeout(again, HOLD_NEXT) }
      timer = setTimeout(again, HOLD_FIRST)
    })
    btn.addEventListener('pointerup', stop)
    for (const type of ['pointerleave', 'pointercancel']) btn.addEventListener(type, () => { stop(); held = false })   // no click follows these
    btn.addEventListener('click', () => { stop(); if (held) { held = false; return } run() })
  }

  return { sync, open, close, isOpen, loop: now, modal: () => isOpen() && sheet() }
}
