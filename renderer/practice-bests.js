import { countText, language, tr } from './i18n.js'
// Personal bests by practice context. A run is only compared with runs played the same way: the same hand, the whole song or a
// part of it, all notes on your keys or a short keyboard, Wait mode or timed, full speed or slower. Pure functions only; app.js
// reads and writes the storage keys (lumi.best.<file> stars and lumi.bestacc.<file> for the whole song, lumi.bestctx.<file> for
// every context).
//
// lumi.bestctx.<file> = { "<hand>.<span>.<range>.<mode>.<speed>": { acc, stars, rate, keys, at } }, at most CTX_LIMIT entries.
export const CTX_LIMIT = 12
export const HAND_WORD = { left: tr('Left hand'), right: tr('Right hand') }
const FULL_SPEED = 1 - 1e-3
const EDGE = 1e-3

// Some of the notes the run asked for sit outside the keyboard window, so the app played them for you.
export function notesOutside(notes, { hand = 'both', from = 0, to = null, windowAt, windowKeys }) {
  if (!Array.isArray(notes) || typeof windowAt !== 'function' || !(windowKeys > 0)) return false
  for (const n of notes) {
    if (hand !== 'both' && n.hand !== hand) continue
    if (n.start < from - 1e-4 || (to != null && n.start >= to - 1e-4)) continue
    const low = windowAt(n.start)
    if (!(n.pitch >= low && n.pitch < low + windowKeys)) return true
  }
  return false
}

// run: { hand, sectionStart, endAt, duration, loop: {a,b,on}, loopIteration, skipped, rate, minRate, mode: 'PRACTISE' | 'PLAY', keys, outside }
// -> the run's context, or null when it cannot be told (no player facts).
export function classifyRun(run) {
  if (!run || typeof run !== 'object') return null
  const hand = run.hand === 'left' || run.hand === 'right' ? run.hand : 'both'
  const loop = run.loop || {}
  const section = (run.sectionStart || 0) > EDGE || (run.endAt != null && run.endAt < (run.duration ?? Infinity) - EDGE)
  const looped = !!loop.on && loop.a != null && loop.b != null
  // a run that skipped notes (a seek forward) only played part of the song, and so did one that wrapped a loop even if the loop
  // was turned off before the end (the loop sent it back, so some of the song was played twice or not at all)
  // and one where the hand was switched part way kept the judgements made with the other hand
  const span = section || looped || (run.skipped || 0) > 0 || (run.loopIteration || 0) > 0 || run.handChanged || run.retried ? 'part' : 'song'
  const keys = Number.isFinite(run.keys) ? Math.round(run.keys) : 0
  const range = run.outside && keys > 0 ? 'keys' + keys : 'all'
  const mode = run.mode === 'PRACTISE' ? 'wait' : 'timed'
  // the slowest speed used in the run counts: slowing down part way through makes it a slower run
  const slowest = Math.min(Number.isFinite(run.rate) ? run.rate : 1, Number.isFinite(run.minRate) ? run.minRate : Infinity)
  const speed = slowest >= FULL_SPEED ? 'full' : 'slow'
  return {
    key: [hand, span, range, mode, speed].join('.'), hand, span, range, mode, speed, keys,
    rate: Math.round(Math.min(slowest, 4) * 100) / 100,
    // only these runs can set the song's main best (its stars in the library and its best accuracy)
    main: hand === 'both' && span === 'song' && speed === 'full'
  }
}

// The context of the run that just finished, from the player's state and its summary (what app.js records).
export function contextOf(player, song, summary) {
  if (!player || !song || !summary) return null
  const from = player.sectionStart || 0
  return classifyRun({
    hand: player.handFilter, sectionStart: from, endAt: player.endAt, duration: song.duration, loop: player.loop, loopIteration: player.loopIteration, retried: player.retried,
    handChanged: !!player.handChangedMidRun, skipped: summary.skipped, rate: player.rate, minRate: player.minRate, mode: summary.mode === 'PRACTISE' ? 'PRACTISE' : 'PLAY', keys: player.windowKeys,
    outside: notesOutside(song.notes, { hand: player.handFilter, from, to: player.endAt, windowAt: (t) => player.windowAt(t), windowKeys: player.windowKeys })
  })
}

// Descriptions are derived from the run, never parsed back from their translated labels.
const hasContext = ctx => !!ctx && !!(HAND_WORD[ctx.hand] || ctx.span === 'part' ||
  ctx.mode === 'wait' || ctx.speed === 'slow' || ctx.range !== 'all')

export function contextLabel(ctx, improved = false) {
  if (!hasContext(ctx)) return improved ? tr('New best') : tr('Your best')
  const hand = HAND_WORD[ctx.hand]
  const part = ctx.span === 'part', wait = ctx.mode === 'wait'
  const slow = ctx.speed === 'slow', limited = ctx.range !== 'all'
  // Keep the original English result lines. Other languages use a compact
  // list so that a combined hand + mode + speed never needs English word order.
  if (language === 'en') {
    const words = [hand, part && (hand ? 'section' : 'Section'), wait && 'Wait mode'].filter(Boolean)
    const tail = (slow ? ' at slower speed' : '') + (limited ? ' on your ' + ctx.keys + ' keys' : '')
    const best = (words.length ? words.join(hand && wait && !part ? ', ' : ' ') + ' best' : 'Best') + tail
    return improved ? 'New ' + lower(best) : best
  }
  const context = [hand, part && tr('Section'), wait && tr('Wait mode'), slow && tr('Slower speed'),
    limited && countText(ctx.keys, '{0} key', '{0} keys')].filter(Boolean).join(' · ')
  return improved ? tr('New best · {0}', context) : tr('Best · {0}', context)
}

const entryOk = (e) => e && typeof e === 'object' && Number.isFinite(e.acc) && e.acc >= 0 && e.acc <= 100
const byWeakest = (map) => (x, y) => (map[x].acc - map[y].acc) || ((map[x].at || 0) - (map[y].at || 0)) || (x < y ? -1 : 1)

// Keep at most `limit` entries: the lowest accuracy goes first, the oldest among equals. `protect` (a key) is never dropped.
export function capContexts(map, limit = CTX_LIMIT, protect = null) {
  const out = {}
  if (!map || typeof map !== 'object' || Array.isArray(map)) return out
  for (const k of Object.keys(map)) if (k !== '__proto__' && entryOk(map[k])) out[k] = map[k]
  const keys = Object.keys(out).filter((k) => k !== protect).sort(byWeakest(out))
  while (Object.keys(out).length > limit && keys.length) delete out[keys.shift()]
  return out
}

// A song played before context bests existed has only lumi.best.<file> / lumi.bestacc.<file>, the old whole-song best. That value is
// the best for a whole-song, both-hands, timed, full-speed run on all keys, and only when nothing since could have raised it from
// a short keyboard: a main run on a short keyboard also raises lumi.bestacc (it earns the song's stars), so once the map holds
// such a run the old value is no longer the all-keys best and is not used.
// -> { acc, stars } to seed the context with, or null.
export function legacyFloor(map, ctx, { acc = 0, stars = 0 } = {}) {
  if (!ctx || !ctx.main || ctx.range !== 'all' || ctx.mode !== 'timed' || !(acc > 0)) return null
  const base = capContexts(map, Infinity)
  if (base[ctx.key]) return null
  // only a short-keyboard run good enough to have written the old value accounts for it
  if (Object.entries(base).some(([k, e]) => k.startsWith('both.song.keys') && k.endsWith('.timed.full') && entryOk(e) && e.acc >= Math.round(acc))) return null
  return { acc: Math.round(acc), stars: Math.max(0, Math.min(5, Math.round(stars))) }
}

// Record a scored run. Never lowers an existing best: a worse run leaves the entry as it was.
// floor: an earlier best for this context that is not in the map yet (see legacyFloor); it counts as the previous best.
// -> { map, prev (best accuracy before, 0 when none), isNew (beat a best that existed) }
export function recordContext(map, ctx, { acc, stars = 0, at = Date.now() }, limit = CTX_LIMIT, floor = null) {
  const base = capContexts(map, Infinity)
  let before = base[ctx.key]
  if (!before && floor && floor.acc > 0) before = { acc: floor.acc, stars: floor.stars || 0, rate: ctx.rate, keys: ctx.keys, at }
  const prev = before ? before.acc : 0
  const now = Math.max(0, Math.min(100, Math.round(acc)))
  if (!before || now > prev) base[ctx.key] = { acc: now, stars: Math.max(0, Math.min(5, Math.round(stars))), rate: ctx.rate, keys: ctx.keys, at }
  else base[ctx.key] = before
  return { map: capContexts(base, limit, ctx.key), prev, isNew: prev > 0 && now > prev }
}

// What the results say about this run's best. info = { label, prev, now, isNew } from recordContext (or the whole-song best).
export function bestInfo(ctx, { prev = 0, now = 0, isNew = false } = {}) {
  return { label: contextLabel(ctx), improvedLabel: isNew ? contextLabel(ctx, true) : '',
    contextual: hasContext(ctx), prev, now, isNew, first: !prev }
}
const lower = t => language === 'en' ? t.charAt(0).toLowerCase() + t.slice(1) : t
// the pill: "Your best 82%" or "New left hand best, was 82%"
export function bestChip(info, sep = ', ') {
  if (!info || !info.prev) return ''
  return info.isNew ? info.improvedLabel + sep + tr('was {0}%', info.prev) : info.label + ' ' + info.prev + '%'
}
// the line under the score: "86% accurate, up from 71%" / "86% accurate, your best is 90%" / "86% accurate, first time through"
// a context best says which one it beat (the Studio caption is the only best line shown there): "New left hand best, up from 71%"
export function bestLead(info, acc, main = true) {
  if (info?.isNew) return info.contextual ? tr('{0}% accurate, {1}, up from {2}%', acc, lower(info.improvedLabel), info.prev)
    : tr('{0}% accurate, up from {1}%', acc, info.prev)
  if (info && info.prev) return tr('{0}% accurate, {1} is {2}%', acc, lower(info.label), info.prev)
  return tr('{0}% accurate, {1}', acc, main ? tr('first time through') : tr('first time this way'))
}
export function bestCaption(info, main = true) {
  if (info?.isNew) return info.contextual ? tr('{0}, up from {1}%', info.improvedLabel, info.prev) : tr('Up from {0}%', info.prev)
  if (info && info.prev) return tr('{0} is {1}%', info.label, info.prev)
  return main ? tr('First time through') : tr('First time this way')
}

// The localStorage keys to remove when an added song is deleted, from the keys present.
// file: the song's file key (imported:<id>); songKey: the guided practice key (the same for added songs).
export function removedSongKeys(allKeys, file, songKey = file) {
  const scores = ['lumi.best.', 'lumi.bestacc.', 'lumi.bestctx.'].map((p) => p + file)
  const exact = new Set(['lumi.fav.' + file, 'lumi.bookmarks.' + songKey, 'lumi.guided.session.' + songKey])
  return allKeys.filter((k) => exact.has(k) || k.startsWith('lumi.guided.session.' + songKey + '.parts-v1.') || scores.some((s) => k === s || k.startsWith(s + '.cover-v1.') || k.startsWith(s + '.parts-v1.')))
}
