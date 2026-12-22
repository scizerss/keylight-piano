// Five-way judgement + star rating, aggregated as:
// {score, totalNotes, totalNotesHit, overallAccuracy, perfect, good, early,
//  late, missed, longestStreak, starRating}
// Notes found while the song waits (Practise) have no timing: they are 'cold' when
// found straight away and 'hinted' after a wrong key or a long look at the lit key,
// and a Practise run is rated by its share right first time.
import { COLORS } from './theme.js'

export const WINDOWS = {
  perfect: 0.040,   // +/- 40 ms
  good: 0.090,      // +/- 90 ms
  edge: 0.150       // early/late limit; beyond = missed
}

// Waiting longer than this on a note means the lit key showed you where it was.
export const HINT_AFTER = 1.5

const POINTS = { perfect: 100, good: 80, early: 55, late: 55, cold: 100, hinted: 40, missed: 0 }

// Hidden search state for a score made by createScore/carryOver, kept off the public object (a score is
// serialised, spread and compared by tests). It is trusted only while score.expected is the same array at the
// same length; anything else (a hand-built score, an array that was pushed to) takes the plain full scans below.
//   sorted : every start is finite and non-decreasing, so a judgement window is one contiguous range
//   cursor : every entry before this index is no longer pending (tickMisses starts here)
//   skipped: entries in the 'skipped' state, written only through skipExpected / resetExpected
const META = new WeakMap()

function track(score) {
  const ex = score.expected
  let sorted = true, prev = -Infinity
  for (let i = 0; i < ex.length; i++) {
    const s = ex[i].start
    if (!(Number.isFinite(s) && s >= prev)) { sorted = false; break }
    prev = s
  }
  META.set(score, { ex, len: ex.length, sorted, cursor: 0, skipped: 0 })
  return score
}

function metaOf(score) {
  const m = META.get(score)
  return m && m.ex === score.expected && m.len === score.expected.length ? m : null
}

// first index whose start is >= v (starts are sorted)
function lowerBoundStart(ex, v) {
  let lo = 0, hi = ex.length
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (ex[mid].start < v) lo = mid + 1; else hi = mid }
  return lo
}

export function createScore(notes) {
  return track({
    total: notes.length,
    expected: notes.map((n) => ({ note: n, pitch: n.pitch, start: n.start, hand: n.hand, state: 'pending', wrong: 0 })),
    perfect: 0, good: 0, early: 0, late: 0, missed: 0, cold: 0, hinted: 0, wrong: 0,
    hits: 0, streak: 0, longestStreak: 0, points: 0,
    hands: { left: { hit: 0, miss: 0 }, right: { hit: 0, miss: 0 } }
  })
}

export function judgeHit(score, pitch, t) {
  let best = null, bestDt = Infinity
  const ex = score.expected
  const m = metaOf(score)
  if (m && m.sorted) {
    // t - start only shrinks as start grows, so the entries inside +/- edge are one run: find where it begins
    let lo = 0, hi = ex.length
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (t - ex[mid].start <= WINDOWS.edge) hi = mid; else lo = mid + 1 }
    for (let i = lo; i < ex.length; i++) {
      const e = ex[i]
      const dt = t - e.start
      if (dt < -WINDOWS.edge) break
      if (e.state !== 'pending' || e.pitch !== pitch) continue
      if (Math.abs(dt) <= WINDOWS.edge && Math.abs(dt) < Math.abs(bestDt)) { best = e; bestDt = dt }
    }
  } else {
    for (const e of ex) {
      if (e.state !== 'pending' || e.pitch !== pitch) continue
      const dt = t - e.start
      if (Math.abs(dt) <= WINDOWS.edge && Math.abs(dt) < Math.abs(bestDt)) { best = e; bestDt = dt }
    }
  }
  if (!best) return null
  best.state = 'hit'
  const a = Math.abs(bestDt)
  const kind = a <= WINDOWS.perfect ? 'perfect' : a <= WINDOWS.good ? 'good' : bestDt < 0 ? 'early' : 'late'
  best.kind = kind
  score[kind]++
  score.hits++
  score.points += POINTS[kind]
  score.streak++
  score.longestStreak = Math.max(score.longestStreak, score.streak)
  if (best.hand === 'left') score.hands.left.hit++; else score.hands.right.hit++
  return { kind, hand: best.hand, dt: bestDt }
}

// Wait-mode hit: the player found the right key while the song waited, so timing
// is not judged. `waited` is how long the song had been waiting (seconds): the
// note is right first time ('cold') unless a wrong key went down while its group
// waited or the wait ran past HINT_AFTER, then it needed the hint ('hinted').
// The first pending entry of `note`: entries copy their note's start, so on a sorted score only the entries sharing
// that start are looked at, and a miss there still falls back to the full search.
function pendingEntryOf(score, note) {
  const ex = score.expected
  const m = metaOf(score)
  const s = note && note.start
  if (m && m.sorted && Number.isFinite(s)) {
    for (let i = lowerBoundStart(ex, s); i < ex.length && ex[i].start <= s; i++) {
      if (ex[i].note === note && ex[i].state === 'pending') return ex[i]
    }
  }
  return ex.find((x) => x.note === note && x.state === 'pending')
}

// Has this note been hit (Wait mode asks per note of a group, so it must not scan the song)?
export function isHit(score, note) {
  const ex = score.expected
  const m = metaOf(score)
  const s = note && note.start
  if (m && m.sorted && Number.isFinite(s)) {
    for (let i = lowerBoundStart(ex, s); i < ex.length && ex[i].start <= s; i++) {
      if (ex[i].note === note && ex[i].state === 'hit') return true
    }
    return false
  }
  return ex.some((e) => e.note === note && e.state === 'hit')
}

export function markHit(score, note, waited = 0) {
  const e = pendingEntryOf(score, note)
  if (!e) return null
  const kind = e.wrong > 0 || waited > HINT_AFTER ? 'hinted' : 'cold'
  e.state = 'hit'
  e.kind = kind
  score[kind]++
  score.hits++
  score.points += POINTS[kind]
  // the streak counts notes you knew, so a hint ends it
  score.streak = kind === 'cold' ? score.streak + 1 : 0
  score.longestStreak = Math.max(score.longestStreak, score.streak)
  score.hands[e.hand === 'left' ? 'left' : 'right'].hit++
  return { kind, pitch: e.pitch, hand: e.hand, dt: 0 }
}

// A key the waiting group does not contain: counted per press, and every note of
// the group still to find will count as hinted.
export function markWrong(score, notes) {
  score.wrong++
  const ex = score.expected
  const m = metaOf(score)
  if (m && m.sorted && notes.length) {
    let lo = Infinity, hi = -Infinity
    for (const n of notes) {
      const s = n && n.start
      if (!Number.isFinite(s)) { lo = NaN; break }
      if (s < lo) lo = s
      if (s > hi) hi = s
    }
    if (lo === lo) {   // every note has a start: only entries starting between the earliest and the latest can match
      for (let i = lowerBoundStart(ex, lo); i < ex.length && ex[i].start <= hi; i++) {
        if (ex[i].state === 'pending' && notes.includes(ex[i].note)) ex[i].wrong++
      }
      return
    }
  }
  for (const e of ex) if (e.state === 'pending' && notes.includes(e.note)) e.wrong++
}

function miss(score, e, missedNow) {
  e.state = 'missed'
  e.kind = 'missed'
  score.missed++
  score.streak = 0
  score.hands[e.hand === 'left' ? 'left' : 'right'].miss++
  missedNow.push(e)
}

export function tickMisses(score, t = Infinity) {
  const missedNow = []
  const ex = score.expected
  const m = metaOf(score)
  if (m && m.sorted) {
    // starts are sorted, so the first pending entry still inside its window ends the scan, and everything before
    // it is settled for good (only resetExpected makes an entry pending again, and it rewinds the cursor)
    let i = m.cursor
    for (; i < ex.length; i++) {
      const e = ex[i]
      if (e.state !== 'pending') continue
      if (e.start + WINDOWS.edge >= t) break
      miss(score, e, missedNow)
    }
    m.cursor = i
    return missedNow
  }
  for (const e of ex) {
    if (e.state !== 'pending' || e.start + WINDOWS.edge >= t) continue
    miss(score, e, missedNow)
  }
  return missedNow
}

// Mark a pending entry as skipped (the playhead jumped past it). The one place that writes 'skipped', so summarize()
// can count them without scanning. Returns whether it changed anything.
export function skipExpected(score, e) {
  if (!e || e.state !== 'pending') return false
  e.state = 'skipped'
  const m = metaOf(score)
  if (m) m.skipped++
  return true
}

// Rebuild for a new playable set (octave or hand change) while keeping every
// judgement already made on notes that are still playable.
export function carryOver(oldScore, notes) {
  const fresh = createScore(notes)
  if (!oldScore) return fresh
  const m = metaOf(fresh)
  const prev = new Map(oldScore.expected.map((e) => [e.note, e]))
  for (const e of fresh.expected) {
    const o = prev.get(e.note)
    if (!o) continue
    e.wrong = o.wrong || 0
    if (o.state === 'pending') continue
    e.state = o.state; e.kind = o.kind
    if (o.state === 'skipped') m.skipped++
    const h = fresh.hands[e.hand === 'left' ? 'left' : 'right']
    if (o.state === 'hit') { fresh[o.kind]++; fresh.hits++; fresh.points += POINTS[o.kind] || 0; h.hit++ }
    else if (o.state === 'missed') { fresh.missed++; h.miss++ }
  }
  fresh.streak = oldScore.streak
  fresh.longestStreak = oldScore.longestStreak
  fresh.wrong = oldScore.wrong || 0
  return fresh
}

// Put a judged note back to pending (a loop or a backwards seek replays it),
// taking its earlier judgement out of the totals so each note counts once.
export function resetExpected(score, e) {
  const m = metaOf(score)
  if (m) {
    m.cursor = 0   // this entry may sit before the cursor
    if (e.state === 'skipped' && m.skipped > 0) m.skipped--
  }
  if (e.state === 'hit') {
    score[e.kind] = Math.max(0, score[e.kind] - 1)
    score.hits = Math.max(0, score.hits - 1)
    score.points = Math.max(0, score.points - (POINTS[e.kind] || 0))
    const h = score.hands[e.hand === 'left' ? 'left' : 'right']; h.hit = Math.max(0, h.hit - 1)
  } else if (e.state === 'missed') {
    score.missed = Math.max(0, score.missed - 1)
    const h = score.hands[e.hand === 'left' ? 'left' : 'right']; h.miss = Math.max(0, h.miss - 1)
  }
  e.state = 'pending'
  e.kind = null
  e.wrong = 0
}

// mode: the mode the run was played in. PRACTISE rates the share right first
// time (in time, or found with no hint). PLAY counts only notes played in time,
// so notes found while an earlier Practise stretch waited don't make a Challenge.
// Without a mode a score with wait-mode notes reads as Practise.
export function summarize(score, mode) {
  // Notes skipped by seeking forward count as not played: skipping most of a
  // song must not earn stars.
  const m = metaOf(score)
  const skipped = m ? m.skipped : score.expected.filter((e) => e.state === 'skipped').length
  const timed = score.perfect + score.good + score.early + score.late
  const waited = score.cold + score.hinted
  const judged = timed + waited + score.missed + skipped
  const practise = mode === 'PRACTISE' || (mode == null && waited > 0)
  const inTime = mode === 'PLAY'
  const hits = inTime ? timed : score.hits
  const firstTimeHits = timed + score.cold
  const firstTime = judged ? firstTimeHits / judged : 0
  const overallAccuracy = practise ? firstTime : judged ? hits / judged : 0
  const noteAccuracy = overallAccuracy
  const rhythmAccuracy = timed ? (score.perfect + score.good) / timed : 0
  const starRating = starsFor(overallAccuracy)
  return {
    score: Math.round(score.points),
    totalNotes: score.total,
    totalNotesHit: hits,
    overallAccuracy,
    perfect: score.perfect, good: score.good, early: score.early,
    late: score.late, missed: score.missed, skipped,
    cold: score.cold, hinted: score.hinted, wrong: score.wrong,
    firstTime, firstTimeHits,
    longestStreak: score.longestStreak,
    noteAccuracy,
    rhythmAccuracy,
    starRating,
    mode: mode || (practise ? 'PRACTISE' : null)
  }
}

// Only run when opening Results. A player can switch out of Wait partway
// through a song. PLAY credits timed hits only, as in summarize() above.
export function resultHands(score, mode) {
  const hands = { left: { hit: 0, miss: 0 }, right: { hit: 0, miss: 0 } }
  if (mode !== 'PLAY' || !score?.expected) return score?.hands || hands
  for (const note of score.expected) {
    if (note.state === 'pending') continue
    const side = note.hand === 'left' ? hands.left : hands.right
    if (note.state === 'hit' && (note.kind === 'perfect' || note.kind === 'good' || note.kind === 'early' || note.kind === 'late')) side.hit++
    else side.miss++   // missed, skipped, or previously found while waiting
  }
  return hands
}

export function starsFor(accuracy) {
  if (accuracy >= 0.995) return 5
  if (accuracy >= 0.95) return 4
  if (accuracy >= 0.85) return 3
  if (accuracy >= 0.70) return 2
  if (accuracy >= 0.50) return 1
  return 0
}

export function judgementColor(kind) {
  return COLORS.scoring[kind] || COLORS.scoring.missed
}
