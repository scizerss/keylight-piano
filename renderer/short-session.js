import { countText, tr } from './i18n.js'
// A short practice session: up to three parts chosen from where you are weakest, run one after another with the guided practice
// player. The plan is built from the song's weak bars (as Wait-mode drills for the hand in use) and the next guided step not yet
// passed. The unfinished session is kept as lumi.guided.session.<songKey> = { items, index, sig, at } for 24 hours.
export const SESSION_MAX_PARTS = 3
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000
export const KEY = 'lumi.guided.session.'
const HANDS = ['both', 'left', 'right']
const MODES = ['PLAY', 'PRACTISE']
const num = (v) => typeof v === 'number' && Number.isFinite(v)

// A drill: the weakest bar together with the next bar when that one is weak too.
// weak: { <bar index>: count of weak notes }; starts: bar start times; names the span with spanText(a, b).
export function weakDrills(weak, starts, hand, spanText, max = SESSION_MAX_PARTS) {
  const w = weak || {}
  const count = (b) => (typeof w[b] === 'number' && w[b] > 0 ? w[b] : 0)
  const bars = Object.keys(w).map(Number).filter((b) => Number.isInteger(b) && b >= 0 && b < starts.length && count(b) > 0)
    .sort((x, y) => count(y) - count(x) || x - y)
  const taken = new Set()
  const out = []
  for (const a of bars) {
    if (out.length >= max) break
    if (taken.has(a)) continue
    const b = count(a + 1) > 0 && a + 1 < starts.length && !taken.has(a + 1) ? a + 1 : a
    const from = starts[a], to = starts[b + 1] ?? null
    // a part has to run forward: bar starts that do not (a damaged grid) give a part a stored session would refuse
    if (!Number.isFinite(from) || from < 0 || (to != null && !(to > from))) continue
    for (let i = a; i <= b; i++) taken.add(i)
    out.push({ kind: 'drill', label: spanText(a, b), hand, mode: 'PRACTISE', rate: 1, from, to, id: 'drill' })
  }
  return out
}

// plan: up to three parts: the weakest bars first (two, or three when no step is waiting), then the next unpassed guided step.
// step: { section, step } from guided.js (the phrase's next step not yet passed) or null.
export function planSession({ weak, starts, hand, spanText, step }) {
  const room = step ? SESSION_MAX_PARTS - 1 : SESSION_MAX_PARTS
  const items = weakDrills(weak, starts, hand, spanText, room)
  if (step) items.push({ kind: 'step', label: step.label, hand: step.step.hand, mode: step.step.mode, rate: step.step.rate, from: step.step.from, to: step.step.to, id: step.step.id, sectionKey: step.sectionKey })
  return items
}

// "3 parts, about 5 minutes": a Wait-mode part takes about three times its length, a timed one a little over its length at speed.
export function estimateMinutes(items, duration) {
  let seconds = 0
  for (const it of items) {
    const len = Math.max(2, (it.to == null ? duration : Math.min(it.to, duration)) - it.from)
    seconds += (it.mode === 'PRACTISE' ? len * 3 : (len * 1.4) / Math.max(0.3, it.rate)) + 20
  }
  return Math.max(1, Math.round(seconds / 60))
}
export function planText(items, duration) {
  const parts = countText(items.length, '{0} part', '{0} parts')
  const min = estimateMinutes(items, duration)
  return tr('{0}, about {1}', parts, countText(min, '{0} minute', '{0} minutes'))
}

const isItem = (it) => !!it && typeof it === 'object' && (it.kind === 'drill' || it.kind === 'step') && typeof it.label === 'string' && it.label.length > 0 && it.label.length <= 120 &&
  HANDS.includes(it.hand) && MODES.includes(it.mode) && num(it.rate) && it.rate > 0 && it.rate <= 4 && num(it.from) && it.from >= 0 &&
  (it.to === null || (num(it.to) && it.to > it.from)) && typeof it.id === 'string' && it.id.length <= 40 &&
  (it.sectionKey === undefined || it.sectionKey === null || (typeof it.sectionKey === 'string' && it.sectionKey.length <= 40))

// The stored shape is well formed (a backup may carry it; whether it can still be resumed is readSession's question).
export function validSession(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const { items, index, at } = raw
  return Array.isArray(items) && items.length > 0 && items.length <= SESSION_MAX_PARTS && items.every(isItem) &&
    Number.isInteger(index) && index >= 0 && index < items.length && typeof raw.sig === 'string' && raw.sig.length <= 40 && num(at)
}

// A stored session that can still be resumed, or null (expired, the song changed, damaged).
export function readSession(raw, sig, now = Date.now(), duration = Infinity) {
  if (!validSession(raw) || raw.sig !== sig || now - raw.at > SESSION_TTL_MS || now < raw.at - 60000) return null
  if (raw.items.some((it) => it.from >= duration)) return null
  return { items: raw.items, index: raw.index, sig, at: raw.at }
}
// Weak bars can be cleared (practised well since, or progress reset) after a session was stored. A drill whose bars are no longer weak
// is dropped from the parts still to come; a guided step stays. -> the session to resume, or null when nothing is left to do.
export function pruneSession(session, weak, starts) {
  if (!session || !Array.isArray(session.items) || !Array.isArray(starts)) return session
  const w = weak || {}
  const stillWeak = (it) => {
    for (let i = 0; i < starts.length; i++) {
      if (starts[i] < it.from - 1e-3 || (it.to != null && starts[i] >= it.to - 1e-3)) continue
      if (typeof w[i] === 'number' && w[i] > 0) return true
    }
    return false
  }
  const rest = session.items.slice(session.index).filter((it) => it.kind !== 'drill' || stillWeak(it))
  if (!rest.length) return null
  if (rest.length === session.items.length - session.index) return session
  return { ...session, items: session.items.slice(0, session.index).concat(rest) }
}
export const sessionState = (items, index, sig, at = Date.now()) => ({ items, index, sig, at })
export const resumeText = (session) => tr('Resume short session, part {0} of {1}', session.index + 1, session.items.length)
export const partText = (session) => tr('Part {0} of {1}', session.index + 1, session.items.length)
