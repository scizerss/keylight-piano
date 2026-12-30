import { tr } from './i18n.js'
// The bar chart and the hand scale on the Results screen (result-bars.js counts, this draws).
import { barsText, cellLabel, columnNote, columns, labelCell, labelled, scaleAt } from './result-bars.js'

const COL_MIN = 6, GAP = 2          // px: the narrowest column, and the space after it
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }

// host: #resBars. show(r) with r from resultBars; show(null) clears it.
// onLayout: called when the chart got another width.
export function createBarChart(host, onLayout = () => {}) {
  let shown = null, width = 0
  const head = host.querySelector('.rb-head'), text = host.querySelector('.rb-text'), chart = host.querySelector('.rb-chart'), note = host.querySelector('.rb-note')
  function draw() {
    const r = shown
    if (!r || chart.hidden) return
    width = chart.clientWidth
    if (!width) return
    const { size, cols } = columns(r, Math.floor((width + GAP) / (COL_MIN + GAP))), colW = (width + GAP) / cols.length
    const bars = el('div', 'rb-cols'), nums = el('div', 'rb-nums')
    bars.style.gap = GAP + 'px'
    for (const c of cols) {
      const b = el('i', c.weak ? 'weak' : '')
      if (!c.reached) b.classList.add('unplayed')
      else if (c.share == null) b.classList.add('rest')
      else b.style.setProperty('--h', Math.max(4, Math.round(c.share * 100)) + '%')
      bars.append(b)
    }
    for (const i of labelled(cols, colW, r.counted ? 28 : 36)) {
      const n = el('span', cols[i].weak ? 'weak' : '', cellLabel(r, labelCell(r, cols, i)))
      const at = (i + 0.5) * colW - GAP / 2
      n.style.left = Math.max(6, Math.min(width - 6, at)) + 'px'
      nums.append(n)
    }
    chart.replaceChildren(bars, nums)
    note.textContent = columnNote(r, size)
    note.hidden = !note.textContent
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { if (shown && chart.clientWidth !== width) { draw(); onLayout() } }).observe(chart)
  return {
    show(r) {
      shown = r
      if (!r) { chart.replaceChildren(); return }
      const say = barsText(r)
      head.textContent = say.head
      text.textContent = say.text
      text.hidden = !say.text
      chart.hidden = !say.chart
      note.hidden = true
      const least = r.cells.filter((c) => c.n).reduce((m, c) => (!m || c.clean / c.n < m.clean / m.n ? c : m), null)
      chart.setAttribute('aria-label', tr('Chart of every {0}: how many of its notes were {1}.', r.counted ? tr('bar') : tr('part'), r.wait ? tr('right first time') : tr('right and in time')) +
        (least ? tr(' {0} was the lowest, {1} of {2}.', r.counted ? tr('Bar {0}', least.no) : tr('The part at {0}', cellLabel(r, r.cells.indexOf(least))), least.clean, least.n) : ''))
      draw()
    }
  }
}

// host: .rb-scale. t: timingOf's answer, or null for none. One row for each hand it can speak for.
export function showHands(host, t) {
  const rows = t ? [['left', tr('Left hand'), t.left], ['right', tr('Right hand'), t.right]].filter(([, , h]) => h) : []
  host.hidden = !rows.length
  host.replaceChildren(...rows.map(([id, name, h]) => {
    const row = el('div', 'rb-hand ' + id), track = el('span', 'rb-track'), dot = el('i')
    dot.style.left = scaleAt(h.ms) + '%'
    track.append(dot)
    const ms = Math.round(Math.abs(h.ms) / 5) * 5
    row.append(el('b', '', name), track, el('span', 'sr-only', ms < 15 ? tr('on time') : tr('about {0} milliseconds {1}', ms, h.ms < 0 ? tr('early') : tr('late'))))
    return row
  }))
  if (rows.length) { const ends = el('div', 'rb-ends'); ends.setAttribute('aria-hidden', 'true'); ends.append(el('span', '', tr('Early')), el('span', '', tr('On time')), el('span', '', tr('Late'))); host.append(ends) }
}
