import { countText, tr } from './i18n.js'
// The results of a song, bar by bar: how clean each bar was, the bars worth another go, and what to say about them. Nothing is
// invented: with too few notes, or no stretch that stands out (timing-coach.js weakSpan), it says so. No page, no player.
import { LOOP_MIN } from './practice-tools.js'
import { barLines, firstFrom, playedNotes, weakSpan } from './timing-coach.js'

export const ENOUGH = 12                 // fewer judged notes than this say nothing about a bar
const FEW_OFF = 0.1                      // share of early and late notes a run may have and still have gone well in every bar

const clock = (t) => { const s = Math.round(Math.max(0, t)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
// What a note says about its bar, by the same rules as the score above the chart (scoring.js summarize). A Wait run counts the notes
// right first time. A run in time counts only notes played in time: one found while the song waited says nothing here, like one jumped over.
const IN_TIME = new Set(['perfect', 'good', 'early', 'late'])
const offNote = (e) => e.kind === 'early' || e.kind === 'late'
function verdict(e, wait) {
  if (e.state === 'missed') return 'lost'
  if (e.state !== 'hit') return null
  if (wait) return e.kind === 'hinted' ? 'lost' : 'clean'
  return !IN_TIME.has(e.kind) ? null : offNote(e) ? 'off' : 'clean'
}

// { cells, weak, judged, total, left, lost, off, wait, counted } for a finished run. cells: one per bar (or per two seconds, counted
// false) with { a, b, no, n, clean, lost, off, left, reached }; weak: [first, last] cell or null. lost: missed, or found with help in
// a Wait run; off: early or late; left: not played, so nothing is known about them.
export function resultBars(score, song, range, wait = false) {
  const all = playedNotes(score, range, () => 0), notes = all.filter((x) => verdict(x.e, wait)), { grid, spans, lines } = barLines(song, range)
  const last = notes.length ? notes[notes.length - 1].t : -Infinity
  const cells = []
  for (let i = 0; i + 1 < lines.length; i++) {
    const a = lines[i], b = lines[i + 1], cell = { a, b, no: spans[i]?.no || 0, n: 0, clean: 0, lost: 0, off: 0, left: 0, reached: false }
    for (const x of all.slice(firstFrom(all, a), firstFrom(all, b))) { const v = verdict(x.e, wait); if (v) { cell.n++; cell[v]++ } else cell.left++ }
    cell.reached = a <= last && (cell.n > 0 || !cell.left)
    cells.push(cell)
  }
  const sum = (key) => cells.reduce((n, c) => n + c[key], 0)
  const span = weakSpan(score, song, range, wait)
  let weak = null
  if (span) {
    let x = cells.findIndex((c) => c.a >= span.a - 1e-4), y = cells.findLastIndex((c) => c.b <= span.b + 1e-4)
    const fine = (c) => c.clean === c.n                       // a rest, or every note right: not part of the trouble
    while (x < y && fine(cells[x])) x++
    while (y > x && fine(cells[y])) y--
    // too short to loop: its neighbour comes along
    while (x >= 0 && y >= x && cells[y].b - cells[x].a < LOOP_MIN && (x > 0 || y + 1 < cells.length)) { if (x > 0) x--; else y++ }
    if (x >= 0 && y >= x && cells.slice(x, y + 1).some((c) => !fine(c))) weak = [x, y]
  }
  return { cells, weak, judged: notes.length, total: all.length, left: all.length - notes.length, lost: sum('lost'), off: sum('off'), wait, counted: grid.exact }
}

// "bar 7", "bars 7 to 8", "0:12 to 0:16"
export function spanName(r, [x, y] = r.weak || []) {
  const a = r.cells[x], b = r.cells[y]
  if (!r.counted) return tr('{0} to {1}', clock(a.a), clock(b.b))
  return a.no === b.no ? tr('bar {0}', a.no) : tr('bars {0} to {1}', a.no, b.no)
}
// { head, text, chart }: the sentence over the chart, the one under it, and whether there is a chart at all
export function barsText(r) {
  if (r.judged < ENOUGH) return { head: tr('Too few notes to say which bars need work.'), text: '', chart: false }
  if (!r.weak) {
    // part of it was jumped over, or played while the song waited: no word about those bars
    const rest = r.wait
      ? countText(r.left, '{0} of the {1} notes was not played.', '{0} of the {1} notes were not played.', r.total)
      : countText(r.left, '{0} of the {1} notes was not played in time with the song.', '{0} of the {1} notes were not played in time with the song.', r.total)
    if (!r.lost && r.off <= r.judged * FEW_OFF && r.left) return { head: tr('What you played went well.'), text: rest, chart: true }
    if (!r.lost && r.off <= r.judged * FEW_OFF) return { head: r.counted ? tr('Every bar went well.') : tr('It went well all the way through.'), text: '', chart: true }
    const none = r.counted ? tr('No bar stands out.') : tr('No part stands out.')
    if (!r.lost) {
      const timing = r.off === r.judged
        ? (r.left ? tr('You hit every note you played, but all of them were early or late.') : tr('You hit every note, but all of them were early or late.'))
        : r.left
          ? countText(r.off, 'You hit every note you played, but {0} was early or late.', 'You hit every note you played, but {0} were early or late.')
          : countText(r.off, 'You hit every note, but {0} was early or late.', 'You hit every note, but {0} were early or late.')
      return { head: none, text: timing, chart: true }
    }
    const missed = r.wait
      ? countText(r.lost, '{0} note was not right first time.', '{0} notes were not right first time.')
      : countText(r.lost, 'You missed {0} note in all.', 'You missed {0} notes in all.')
    return { head: none, text: missed, chart: true }
  }
  const [x, y] = r.weak, a = r.cells[x], b = r.cells[y], one = !r.counted || a.no === b.no
  const name = !r.counted ? spanName(r) : one ? tr('Bar {0}', a.no) : b.no === a.no + 1 ? tr('Bars {0} and {1}', a.no, b.no) : tr('Bars {0} to {1}', a.no, b.no)
  const here = r.cells.slice(x, y + 1).reduce((n, c) => n + c.lost, 0)
  const text = !here ? tr('You hit these notes, but early or late.')
    : r.lost === 1 ? (r.wait ? tr('The one note you did not get right first time was here.') : tr('The one note you missed was here.'))
      : here === r.lost ? (r.wait ? tr('All {0} notes you did not get right first time were here.', r.lost) : tr('All {0} of your missed notes were here.', r.lost))
        : r.wait
          ? countText(here, '{0} of the {1} notes you did not get right first time was here.', '{0} of the {1} notes you did not get right first time were here.', r.lost)
          : countText(here, '{0} of your {1} missed notes was here.', '{0} of your {1} missed notes were here.', r.lost)
  return { head: one ? tr('{0} needs work', name) : tr('{0} need work', name), text, chart: true }
}

// The columns that fit: 1, 2, 4, 8... bars each. { size, cols: [{ from, to, share (null: nothing to play), reached, weak }] }
export function columns(r, most) {
  let size = 1
  while (Math.ceil(r.cells.length / size) > Math.max(1, most)) size *= 2
  const cols = []
  for (let i = 0; i < r.cells.length; i += size) {
    const part = r.cells.slice(i, i + size), n = part.reduce((k, c) => k + c.n, 0)
    cols.push({ from: i, to: i + part.length - 1, share: n ? part.reduce((k, c) => k + c.clean, 0) / n : null, reached: n > 0 || part.some((c) => c.reached), weak: !!r.weak && i <= r.weak[1] && i + part.length - 1 >= r.weak[0] })
  }
  return { size, cols }
}
export const columnNote = (r, size) => (size === 1 ? '' : r.counted ? countText(size, 'Each column is {0} bar', 'Each column is {0} bars') : countText(size * 2, 'Each column is {0} second', 'Each column is {0} seconds'))
export const cellLabel = (r, i) => (r.counted ? String(r.cells[i].no) : clock(r.cells[i].a))

// Which columns get a number: the weak stretch's first and last, then as many others, evenly, as leave `gap` px free. Returns indexes.
export function labelled(cols, colW, gap = 28) {
  const taken = []
  const add = (i) => { if (i >= 0 && i < cols.length && taken.every((j) => Math.abs(i - j) * colW >= gap)) taken.push(i) }
  const w = cols.findIndex((c) => c.weak)
  if (w >= 0) { add(w); add(cols.findLastIndex((c) => c.weak)) }
  const step = [1, 2, 4, 5, 10, 20, 40, 50, 100].find((k) => k * colW >= gap) || cols.length
  for (let i = 0; i < cols.length; i += step) add(i)
  return taken.sort((a, b) => a - b)
}

// The cell a column is named after: its first, but the two ends of the weak stretch say exactly the bars the sentence names.
export function labelCell(r, cols, i) {
  if (!cols[i].weak) return cols[i].from
  return !cols[i - 1]?.weak ? Math.max(cols[i].from, r.weak[0]) : !cols[i + 1]?.weak ? Math.min(cols[i].to, r.weak[1]) : cols[i].from
}

// Where a hand sits on the Early / On time / Late scale: 0 to 100, 50 on the beat.
export const SCALE_MS = 120
export const scaleAt = (ms) => 50 + (Math.max(-SCALE_MS, Math.min(SCALE_MS, ms)) / SCALE_MS) * 50
