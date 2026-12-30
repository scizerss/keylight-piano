import { tr } from './i18n.js'
// The bars under the player: how the position strip is cut and numbered, and what tapping bars does to the loop. No page, no player.
import { barSpans, LOOP_MIN, NEAR, rateText, timeText } from './practice-tools.js'
export { barSpans }

export const BAR_MIN = 22                 // px a number needs on the strip

export function spanAt(spans, t) {
  let lo = 0, hi = spans.length - 1
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (spans[mid].a <= t + 0.02) lo = mid; else hi = mid - 1 }
  return spans.length ? lo : -1
}
const nameOf = (s) => (s.no > 0 ? String(s.no) : '')
// "Bar 3 of 12", "Before bar 1" in a pickup
export function whereText(spans, i) {
  if (i < 0 || !spans[i]) return ''
  return spans[i].no > 0 ? tr('Bar {0} of {1}', spans[i].no, spans[spans.length - 1].no) : tr('Before bar 1')
}

// Where the strip is cut and what is written over it: { step, cuts: [0..1], labels: [{ at: 0..1, text, from, to }] }. Every bar has its
// number while there is room; a long song is cut every 2, 4, 8... bars instead, each cut with the number of the bar that starts there.
export function stripMarks(spans, width) {
  if (spans.length < 2 || !(width > 0)) return { step: 0, cuts: [], labels: [] }
  const from = spans[0].a, length = spans[spans.length - 1].b - from, first = spans[0].no > 0 ? 0 : 1
  const wide = (width * (spans.length - first ? (spans[spans.length - 1].b - spans[first].a) / (spans.length - first) : 0)) / length
  let step = 1
  while (step * wide < BAR_MIN && step < spans.length) step *= 2
  const cuts = [], labels = []
  for (let i = first; i < spans.length; i += step) {
    const at = (spans[i].a - from) / length
    if (at > 0.0005) cuts.push(at)
    const end = Math.min(spans.length, i + step)
    // the last group can be short: no number where it would run out of the strip
    if (((spans[end - 1].b - spans[i].a) / length) * width >= BAR_MIN * 0.8) labels.push({ at: step === 1 ? at + (spans[i].b - spans[i].a) / length / 2 : at, text: nameOf(spans[i]), from: i, to: end - 1 })
  }
  return { step, cuts, labels }
}

// Which bars a loop covers, when it starts and ends on bar lines: [first, last] or null.
export function loopedBars(spans, loop) {
  if (!loop || !spans.length) return null
  const x = spans.findIndex((s) => Math.abs(s.a - loop.a) < NEAR), y = spans.findLastIndex((s) => Math.abs(s.b - loop.b) < NEAR)
  return x >= 0 && y >= x ? [x, y] : null
}
// Every bar a loop touches, also one it only starts or ends in.
export function touchedBars(spans, loop) {
  if (!loop || !spans.length) return null
  const x = spans.findIndex((s) => s.b > loop.a + NEAR), y = spans.findLastIndex((s) => s.a < loop.b - NEAR)
  return x >= 0 && y >= x ? [x, y] : null
}
// The loop of the bars x to y. Less than LOOP_MIN (a short pickup) gets a little of what is beside it.
function barLoop(spans, x, y) {
  const a = spans[x].a, b = spans[y].b, end = spans[spans.length - 1].b
  return b - a >= LOOP_MIN ? { a, b } : { a: Math.max(spans[0].a, Math.min(a, end - LOOP_MIN)), b: Math.min(end, Math.max(b, a + LOOP_MIN)) }
}
// The one bar a loop is of, also when it was too short to loop alone; -1 for anything else.
export function loneBar(spans, loop) {
  if (!loop) return -1
  const now = loopedBars(spans, loop)
  if (now) return now[0] === now[1] ? now[0] : -1
  return spans.findIndex((s, i) => { const l = s.b - s.a < LOOP_MIN && barLoop(spans, i, i); return l && Math.abs(l.a - loop.a) < 0.011 && Math.abs(l.b - loop.b) < 0.011 })
}
// A tap on a bar: one bar looped stretches to the tapped one, anything else starts again with that bar. Returns the new loop, null
// for a bar that is not there.
export function tapBar(spans, loop, i) {
  if (!spans[i]) return null
  const one = loneBar(spans, loop)
  return one < 0 ? barLoop(spans, i, i) : barLoop(spans, Math.min(one, i), Math.max(one, i))
}

const clock = (t) => { const s = Math.floor(Math.max(0, t) + 1e-6); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
// "bar 7", "bars 7 to 8", or the times when the ends lie between bar lines or the song has none. short: "7 to 8", "0:12 to 0:16".
export function loopName(spans, loop, short = false) {
  if (!loop) return ''
  const at = loopedBars(spans, loop)
  if (!at || !(spans[at[0]].no > 0)) {
    const near = loop.b - loop.a < 10 && !short
    return tr('{0} to {1}', near ? timeText(loop.a) : clock(loop.a), near ? timeText(loop.b) : clock(loop.b))
  }
  const [a, b] = [spans[at[0]].no, spans[at[1]].no]
  if (a === b) return short ? tr('Bar {0}', a) : tr('bar {0}', a)
  return short ? tr('{0} to {1}', a, b) : tr('bars {0} to {1}', a, b)
}
const upper = (t) => t[0].toUpperCase() + t.slice(1)
// What the button under the keys says: { long, short }
export function loopButton(spans, loop, rate) {
  const slow = Math.abs(rate - 1) > 1e-6
  if (loop) {
    const name = upper(loopName(spans, loop))
    return { long: slow ? tr('{0} at {1}', name, rateText(rate)) : name, short: loopName(spans, loop, true) }
  }
  const custom = slow && ![0.5, 0.75].some((r) => Math.abs(r - rate) < 1e-6)
  return custom ? { long: tr('Loop and speed, {0}', rateText(rate)), short: rateText(rate) } : { long: tr('Loop and speed'), short: tr('Loop') }
}
// The sheet's main button
export function loopGo(spans, loop, rate) {
  if (!loop) return spans.length > 1 ? tr('Tap a bar first') : tr('Set a start first')
  return tr('Loop {0} at {1}', loopName(spans, loop), rateText(rate))
}
// How many notes were missed in each bar of `spans`: cells is what result-bars.js counted, by time.
export function missedIn(spans, cells) {
  const out = spans.map(() => 0)
  for (const c of cells || []) {
    if (!c.lost) continue
    const i = spanAt(spans, (c.a + Math.min(c.b, c.a + 0.2)) / 2)
    if (i >= 0) out[i] += c.lost
  }
  return out
}
