// Named practice bookmarks: a saved practice setup (bars, loop, hand, speed, mode) for one song, kept on this device only.
// lumi.bookmarks.<songKey> = up to MAX_BOOKMARKS of { id, name, from, to, loop: {a,b,on}, hand, rate, mode, sig, at }.
// sig describes the song's notes, so a bookmark made before the song was edited is not applied to the new version. Pure functions;
// guided.js owns the dialog and app.js applies a setup to the player.
export const MAX_BOOKMARKS = 20
export const NAME_MAX = 40
export const KEY = 'lumi.bookmarks.'
const HANDS = ['both', 'left', 'right']
const MODES = ['PLAY', 'PRACTISE']
const num = (v) => typeof v === 'number' && Number.isFinite(v)

export const songSig = (song) => (song && Array.isArray(song.notes) ? song.notes.length + ':' + Math.round((song.duration || 0) * 100) : '')

export const cleanName = (name) => String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim()

// The setup the player is in right now (what "Save current setup" stores).
export function currentSetup(p) {
  const loop = p.loop || {}
  return {
    from: p.sectionStart || 0, to: p.endAt == null ? null : p.endAt,
    loop: { a: loop.a == null ? null : loop.a, b: loop.b == null ? null : loop.b, on: !!loop.on },
    hand: HANDS.includes(p.handFilter) ? p.handFilter : 'both',
    rate: num(p.rate) ? p.rate : 1,
    mode: p.mode === 'PRACTISE' ? 'PRACTISE' : 'PLAY'
  }
}

// "Bars 9 to 12, left hand" (barAt turns a time into a bar index; starts are the bar start times)
export function suggestName(setup, song, grid, barAt) {
  const n = grid.starts.length
  const looped = setup.loop.on && setup.loop.a != null && setup.loop.b != null
  const from = looped ? setup.loop.a : setup.from
  const to = looped ? setup.loop.b : setup.to
  const whole = !looped && from <= 1e-3 && (to == null || to >= (song.duration || 0) - 1e-3)
  let where = 'Whole song'
  if (!whole) {
    const a = barAt(grid.starts, from)
    const b = Math.min(n - 1, Math.max(a, barAt(grid.starts, (to == null ? song.duration : to) - 1e-3)))
    where = grid.estimated && song.source === 'audio' ? 'This stretch' : (grid.estimated ? 'About ' : '') + (a === b ? (grid.estimated ? 'bar ' : 'Bar ') + (a + 1) : (grid.estimated ? 'bars ' : 'Bars ') + (a + 1) + ' to ' + (b + 1))
  }
  const hand = setup.hand === 'both' ? 'both hands' : setup.hand + ' hand'
  const wait = setup.mode === 'PRACTISE', slow = setup.rate < 1 - 1e-3, pct = Math.round(setup.rate * 100)
  // the longest wording that fits the name limit
  const tries = [
    where + ', ' + hand + (wait ? ', Wait mode' : '') + (slow ? ', ' + pct + '% speed' : ''),
    where + ', ' + hand + (wait ? ', Wait mode' : '') + (slow ? ', ' + pct + '%' : ''),
    where + ', ' + hand + (slow ? ', ' + pct + '%' : ''),
    where + ', ' + hand
  ]
  return cleanName(tries.find((t) => t.length <= NAME_MAX) || tries[tries.length - 1])
}

let counter = 0
const newId = (now) => 'b' + now.toString(36) + (counter++ % 1296).toString(36)

export function makeBookmark(name, setup, song, now = Date.now(), id = newId(now)) {
  return { id, name: cleanName(name) || 'Practice setup', from: setup.from, to: setup.to, loop: { ...setup.loop }, hand: setup.hand, rate: setup.rate, mode: setup.mode, sig: songSig(song), at: now }
}

// One stored bookmark is well formed (it may still be out of date for the song: see usable).
export function isBookmark(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return false
  const loop = b.loop
  return typeof b.id === 'string' && b.id.length > 0 && b.id.length <= 24 && typeof b.name === 'string' && b.name.length > 0 && b.name.length <= NAME_MAX &&
    num(b.from) && b.from >= 0 && (b.to === null || (num(b.to) && b.to > b.from)) &&
    !!loop && typeof loop === 'object' && (loop.a === null || (num(loop.a) && loop.a >= 0)) && (loop.b === null || (num(loop.b) && loop.b >= 0)) &&
    (loop.a === null || loop.b === null || loop.b > loop.a) && typeof loop.on === 'boolean' &&
    HANDS.includes(b.hand) && num(b.rate) && b.rate >= 0.1 && b.rate <= 4 && MODES.includes(b.mode) && typeof b.sig === 'string' && b.sig.length <= 40 && num(b.at)
}

// What is stored for a song: the well formed bookmarks, newest last, at most MAX_BOOKMARKS.
export function readBookmarks(raw) {
  if (!Array.isArray(raw)) return []
  const seen = new Set()
  const out = []
  for (const b of raw) if (isBookmark(b) && !seen.has(b.id)) { seen.add(b.id); out.push(b) }
  return out.slice(0, MAX_BOOKMARKS)
}

// The song is the one the bookmark was made for, and its bars and loop still lie inside it.
export function usable(b, song) {
  if (!isBookmark(b) || !song || b.sig !== songSig(song)) return false
  const d = song.duration || 0
  const inside = (t) => t == null || (t >= 0 && t <= d + 1e-3)
  return b.from < d && inside(b.to) && inside(b.loop.a) && inside(b.loop.b) && (b.loop.a == null || b.loop.b == null || b.loop.b > b.loop.a)
}

export function addBookmark(list, bookmark) {
  const current = readBookmarks(list)
  if (current.length >= MAX_BOOKMARKS) return { ok: false, reason: 'full', list: current }
  return { ok: true, list: [...current, bookmark] }
}
export const removeBookmark = (list, id) => readBookmarks(list).filter((b) => b.id !== id)

// Apply a bookmark to a player without playing: the section, loop, hand, mode and speed, then back to the start of the section.
// wait: the advancement a Wait-mode run uses (the app's setting). Returns true when applied, false when out of date.
export function applyBookmark(p, b, song, wait = 'pauseAndSnap') {
  if (!usable(b, song) || !p || p.song !== song) return false
  p.pause()
  p.setLoop(null, null, false)
  p.setSection(b.from, b.to)
  p.setHandFilter(b.hand)
  p.setMode(b.mode)
  if (b.mode === 'PRACTISE') p.setAdvancement(wait)
  p.setRate(b.rate)
  p.setLoop(b.loop.a, b.loop.b, b.loop.on)
  p.restart(false)
  // a loop-only bookmark (no section: the whole song) waits at the loop's start, not at 0:00. With a section the setup waits at the
  // section's start, as it was saved.
  if (b.loop.on && b.loop.a != null && b.loop.b != null && b.from <= 1e-3 && b.to === null && b.loop.a > 1e-3) p.seek(b.loop.a)
  return true
}
