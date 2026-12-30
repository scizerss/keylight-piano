import { tr } from './i18n.js'
// What the results say about your timing: early or late, by how much and in which hand, and the bars worth another go.
// Only notes played against the running song have a timing (scoring.js stores it as `ms`, real time, so a slow run reads
// the same as a full-speed one). Notes found while the song waited have none. No page, no player.
import { barNumber, barSpans, beatGrid, clampRate, LOOP_MIN, RATE_STEP } from './practice-tools.js'

export const TIMING_MIN = 12          // fewer timed notes than this say nothing about a habit
const HAND_MIN = 8                    // ...and a hand needs this many before it is named
const HALF = 0.5, MOST = 0.8          // share of the notes that were hit: below half nothing is said, below most it is said of those notes only
const CENTRED = 15                    // ms: closer to the beat than this is on the beat
const EVEN = 25, EVEN_FAR = 50        // ms from your own middle: half of the notes, and four in five, for even playing
const HAND_GAP = 20                   // ms between the hands before one is singled out
const DELAY_FROM = 40, DELAY_FAR = 30 // ms: a gap at least this late, with four in five notes this near it, can be the sound, not you
const OFF = 40                        // ms: a note this far out is early or late to the ear
const BOTH_WAYS = 0.25                // share of the notes on each side of the beat that makes "early" or "late" the wrong word
const SPAN = 4                        // bars in one practice loop
const SPAN_MIN = 6                    // notes a span needs, so one slip in a sparse bar is not "the weakest bars"
const WEAK = 0.25                     // average trouble (0 to 1) that is worth a loop
const EDGE = 1e-4                     // the player's own tolerance at a loop's ends

// the value a share `q` of the sorted list lies below (0.5: the middle)
const at = (sorted, q) => { const x = (sorted.length - 1) * q, i = Math.floor(x); return sorted[i] + (x - i) * ((sorted[i + 1] ?? sorted[i]) - sorted[i]) }
const sortedOf = (list) => [...list].sort((a, b) => a - b)
const timed = (e) => e.state === 'hit' && Number.isFinite(e.ms)
function shape(list) {
  const ms = sortedOf(list), middle = at(ms, 0.5), away = sortedOf(ms.map((x) => Math.abs(x - middle)))
  const share = (test) => ms.filter(test).length / ms.length
  return { n: ms.length, ms: middle, spread: at(away, 0.5), far: at(away, 0.8), off: at(sortedOf(ms.map(Math.abs)), 0.5), bothWays: share((x) => x <= -OFF) >= BOTH_WAYS && share((x) => x >= OFF) >= BOTH_WAYS }
}

// { n, ms, spread, far, off, bothWays, caught, left, right }: ms is the middle note (minus: early), spread and far how far half and
// four in five of the notes are from it, off how far a typical note is from the beat, caught the share of the notes that were hit;
// left and right the same for a hand, or null. null: too little was hit in time to say anything.
export function timingOf(score) {
  const all = score?.expected || [], hits = all.filter(timed)
  // Skipped notes and notes found in Wait contain no timing evidence either.
  const caught = hits.length / Math.max(1, all.filter((e) => e.state !== 'pending').length)
  if (hits.length < TIMING_MIN || caught < HALF) return null
  const hand = (left) => { const own = hits.filter((e) => (e.hand === 'left') === left); return own.length >= HAND_MIN ? shape(own.map((e) => e.ms)) : null }
  return { ...shape(hits.map((e) => e.ms)), caught, left: hand(true), right: hand(false) }
}

const about = (ms) => Math.max(5, Math.round(Math.abs(ms) / 5) * 5) + ' ms'
const side = (ms) => (ms < 0 ? tr('early') : tr('late'))
function habit(t) {
  const { left, right } = t
  // the hands pull apart, and each has a habit of its own: that says more than the two together
  if (left && right && !left.bothWays && !right.bothWays && Math.abs(left.ms - right.ms) >= HAND_GAP) {
    const gap = Math.abs(left.ms) - Math.abs(right.ms), far = gap > 0 ? left.ms : right.ms, near = gap > 0 ? right.ms : left.ms
    if (Math.abs(near) >= CENTRED && Math.sign(near) !== Math.sign(far)) return tr('your left hand plays about {0} {1} and your right hand about {2} {3}.', about(left.ms), side(left.ms), about(right.ms), side(right.ms))
    if (Math.abs(gap) >= HAND_GAP) return tr('your {0} hand plays about {1} {2}. Your other hand is closer to the beat.', gap > 0 ? tr('left') : tr('right'), about(far), side(far))
  }
  if (t.bothWays) return tr('some notes come early and others late, often by about {0}.', about(t.off))
  if (Math.abs(t.ms) >= CENTRED) {
    const delay = t.ms >= DELAY_FROM && t.far <= DELAY_FAR && t.caught >= MOST
    return tr('you play about {0} {1}.', about(t.ms), side(t.ms)) + (delay ? tr(' It is very even, so it may be sound delay, for example from Bluetooth.') : '')
  }
  return t.spread <= EVEN && t.far <= EVEN_FAR ? tr('your timing is mostly even and on the beat.') : tr('you are close to the beat overall, but some notes are off by about {0}.', about(t.far))
}
export function timingText(t) {
  if (!t) return ''
  const said = habit(t)
  return t.caught < MOST ? tr('On the notes you hit, {0}', said) : said[0].toUpperCase() + said.slice(1)
}

// How much trouble a note was, 0 to 1. Timing counts from your own middle, so a steady delay does not mark every bar. After a Wait
// run (middle null) there is no timing: a note was found at once, or needed help.
function trouble(e, middle) {
  if (e.state === 'missed') return 1
  if (middle === null) return e.state === 'hit' ? (e.kind === 'hinted' ? 1 : 0) : null
  if (!timed(e)) return null           // never reached, or found while the song waited
  return Math.min(1, Math.abs(e.ms - middle) / 150)
}
// first index in the sorted `notes` that starts at `t` or later
function from(notes, t) {
  let lo = 0, hi = notes.length
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (notes[mid].t < t) lo = mid + 1; else hi = mid }
  return lo
}
const settled = (e) => e.state === 'hit' || e.state === 'missed'
// The notes of the part that was played, by time. weigh(e): what a note counts for, null to leave it out.
export function playedNotes(score, range, weigh = (e) => (settled(e) ? 0 : null)) {
  const notes = []
  for (const e of score?.expected || []) { const w = weigh(e); if (w != null && e.start >= range.from - EDGE && e.start < range.end - EDGE) notes.push({ t: e.start, w, missed: e.state === 'missed', e }) }
  return notes.sort((a, b) => a.t - b.t)
}
// Its bars, the same ones the loop panel shows (barSpans); a song without counted bars is cut every two seconds.
export function barLines(song, range) {
  const grid = beatGrid(song), spans = barSpans(grid, range)
  if (!grid.exact) for (let t = range.from; !spans.length || t < range.end - 0.02; t += 2) spans.push({ a: t, b: t + 2 < range.end - 0.02 ? t + 2 : range.end, no: 0 })
  return { grid, spans, lines: spans.length ? [...spans.map((s) => s.a), range.end] : [range.from, range.end] }
}
export const firstFrom = (notes, t) => from(notes, t - EDGE)
// The stretch most worth a loop: up to four bars, or about eight seconds where the song has no counted bars. null: nothing stands
// out, or too few notes were hit in time to know your own middle.
// missed: how much of the trouble is notes never played (the rest was off the beat).
// range: { from, end }, the part of the song that was played. wait: a Wait run, judged by the notes that needed help.
export function weakSpan(score, song, range, wait = false) {
  const hits = (score?.expected || []).filter(wait ? settled : timed)
  if (hits.length < TIMING_MIN || range.end - range.from < LOOP_MIN) return null
  const middle = wait ? null : at(sortedOf(hits.map((e) => e.ms)), 0.5), notes = playedNotes(score, range, (e) => trouble(e, middle))
  // running totals, so a span is one subtraction (a song can have 100 000 notes)
  const sum = [0], lost = [0]
  notes.forEach((n, i) => { sum.push(sum[i] + n.w); lost.push(lost[i] + (n.missed ? 1 : 0)) })
  const { grid, lines } = barLines(song, range)
  let best = null
  for (let i = 0; i + 1 < lines.length; i++) {
    const last = Math.min(lines.length - 1, i + SPAN)
    if (i > 0 && last - i < SPAN) break       // the last full span already reaches the end
    const a = lines[i], b = lines[last], x = from(notes, a - EDGE), y = from(notes, b - EDGE), n = y - x
    if (n < SPAN_MIN || b - a < LOOP_MIN) continue
    const w = (sum[y] - sum[x]) / n
    // of equal spans the first wins: it brings the bar before the trouble as a run-up
    if (w >= WEAK && (!best || w > best.w + 1e-9)) best = { a, b, w, missed: (lost[y] - lost[x]) / (sum[y] - sum[x]) }
  }
  if (!best) return null
  const { a, b, missed } = best
  return { a, b, missed, bars: grid.exact ? [barNumber(grid, a), barNumber(grid, Math.max(a, b - 0.05))] : null }
}

// The speed to practise it at: 80% of the run's, on a 5% step, half speed at the slowest unless you were already below it.
export function coachRate(rate, hasRecording = false) {
  const slow = Math.round((rate * 0.8) / RATE_STEP) * RATE_STEP
  return clampRate(Math.min(rate, Math.max(0.5, slow)), hasRecording)
}
