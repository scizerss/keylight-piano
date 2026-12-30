import { tr } from './i18n.js'
// Which part of an added song each hand plays. A MIDI or MusicXML file with several parts (tracks, instruments) is stored with
// every note as it was read; the choice sits beside it as `partRoles`, one role per part, or null for "as the file has it".
// Applying a choice makes new notes for the player and leaves the stored ones alone, so it can always be changed back.
import { assignFingering } from './fingering.js'

export const PART_ROLES = ['right', 'left', 'both', 'app', 'off']
export const MAX_PARTS = 256
const MIDDLE_C = 60
const plays = (role) => role === 'right' || role === 'left' || role === 'both'

// General MIDI instruments, eight programs to a family
const FAMILIES = [tr('Piano'), tr('Bells and mallets'), tr('Organ or accordion'), tr('Guitar'), tr('Bass'), tr('Strings'), tr('Ensemble or choir'), tr('Brass'), tr('Reed'), tr('Flute or pipe'), tr('Synth lead'), tr('Synth pad'),
  tr('Synth effect'), tr('Folk instrument'), tr('Percussion'), tr('Sound effect')]

// The parts of a stored song, counted from its notes: [{ index, name, instrument, count, low, high, role }], where role is what
// the file itself says. Empty when the song has no parts to choose between (one part, or added by a version that did not keep
// them). A note from no part is one added in the editor: it stays with the hand it was given, whatever the parts do.
export function songParts(rec) {
  const info = rec && Array.isArray(rec.parts) ? rec.parts : null
  if (!info || info.length < 2 || info.length > MAX_PARTS || !Array.isArray(rec.notes)) return []
  const parts = info.map((p, index) => ({
    index, name: typeof p?.name === 'string' ? p.name.trim() : '', instrument: FAMILIES[Math.floor(p?.program / 8)] || '',
    count: 0, low: 127, high: 0, role: 'right', left: 0
  }))
  for (const n of rec.notes) {
    const p = parts[n.part]
    if (!p) continue
    p.count++
    if (n.pitch < p.low) p.low = n.pitch
    if (n.pitch > p.high) p.high = n.pitch
    if (n.hand === 'left') p.left++
  }
  for (const p of parts) {
    p.role = !p.left ? 'right' : p.left === p.count ? 'left' : 'both'
    delete p.left
  }
  return parts.filter((p) => p.count).length > 1 ? parts : []
}

// A choice as it may be stored: one known role per part, with something left for a hand to play, and not simply what the file
// says. Anything else is null.
export function cleanPartRoles(roles, rec) {
  if (!Array.isArray(roles)) return null
  const parts = songParts(rec)
  if (!parts.length || roles.length !== parts.length || !roles.every((r) => PART_ROLES.includes(r))) return null
  // a part with no notes left has nothing to choose
  const out = parts.map((p, i) => (p.count ? roles[i] : p.role))
  if (!parts.some((p, i) => p.count && plays(out[i]))) return null
  return parts.every((p, i) => out[i] === p.role) ? null : out
}

// The hand a note of a part is played by. "both" keeps the hands the file gives; a part written for one hand is split at middle C.
const handOf = (role, fileRole, fileHand, pitch) => (role !== 'both' ? role : fileRole === 'both' ? fileHand : pitch < MIDDLE_C ? 'left' : 'right')

// The notes of a hand's part that another hand's part has already struck: the same key, up to 20 ms after its first attack.
const SAME_MOMENT = 0.02
function doubledNotes(all, roles) {
  const byPitch = new Map(), out = new Set()
  for (const n of all) if (plays(roles[n.part] || n.hand)) { if (!byPitch.has(n.pitch)) byPitch.set(n.pitch, []); byPitch.get(n.pitch).push(n) }
  for (const list of byPitch.values()) {
    list.sort((a, b) => a.start - b.start)
    let first = list[0]
    for (const n of list) if (n.start - first.start <= SAME_MOMENT + 1e-9 && n.part !== first.part) out.add(n); else first = n
  }
  return out
}

// -> { notes, appNotes }: what the hands play and what only the app plays. Without a choice, the stored notes themselves.
export function applyPartRoles(rec) {
  const roles = cleanPartRoles(rec.partRoles, rec)
  if (!roles) return { notes: rec.notes, appNotes: null }
  const parts = songParts(rec), notes = [], appNotes = [], doubled = doubledNotes(rec.notes, roles)
  for (const n of rec.notes) {
    const role = roles[n.part] || n.hand
    if (role === 'off') continue
    if (role === 'app') { appNotes.push({ ...n }); continue }
    const hand = roles[n.part] ? handOf(role, parts[n.part].role, n.hand, n.pitch) : n.hand
    // two parts on one key at one moment: it can be pressed once, so the second is the app's (else it could only be missed)
    if (doubled.has(n)) { appNotes.push({ ...n }); continue }
    notes.push({ ...n, hand })
  }
  // other notes in a hand mean other fingers; a hand that plays what it always did keeps them (they may be printed in the score)
  for (const hand of ['left', 'right']) {
    const now = notes.filter((n) => n.hand === hand), before = new Set(rec.notes.filter((n) => n.hand === hand).map((n) => n.part))
    const same = now.length === rec.notes.filter((n) => n.hand === hand).length && now.every((n) => before.has(n.part))
    if (!same) for (const n of now) delete n.finger
  }
  assignFingering(notes, { tempo: rec.tempo })
  return { notes, appNotes: appNotes.length ? appNotes : null }
}

// The note editors show the hands as they are played, not as the file had them. forEditing gives them such a song (each note
// remembers the file's hand in `fileHand`); afterEditing turns the edited one back into what is stored. A hand set in the
// editor always counts: its part then keeps the hands as they were on screen, and a note taken from a part the app plays (or
// that is off) leaves that part and goes to the hand it was given.
export function forEditing(rec) {
  const roles = rec && cleanPartRoles(rec.partRoles, rec)
  if (!roles) return rec
  const parts = songParts(rec)
  return { ...rec, notes: rec.notes.map((n) => (roles[n.part] ? { ...n, fileHand: n.hand, hand: plays(roles[n.part]) ? handOf(roles[n.part], parts[n.part].role, n.hand, n.pitch) : n.hand } : n)) }
}
export function afterEditing(edited, before) {
  const roles = before && cleanPartRoles(before.partRoles, before)
  if (!roles || !Array.isArray(edited.notes)) return edited
  const fileRoles = songParts(before).map((p) => p.role), next = [...roles]
  const notes = edited.notes.map((n) => ({ ...n }))
  roles.forEach((role, part) => {
    const own = notes.filter((n) => n.part === part)
    const changed = own.filter((n) => n.fileHand && n.hand !== (plays(role) ? handOf(role, fileRoles[part], n.fileHand, n.pitch) : n.fileHand))
    if (!changed.length) for (const n of own) n.hand = n.fileHand || n.hand
    else if (plays(role) || changed.length === own.length) next[part] = own.every((n) => n.hand === own[0].hand) ? own[0].hand : 'both'
    else for (const n of changed) delete n.part
  })
  const partRoles = cleanPartRoles(next, { ...edited, notes })
  const lostPicker = !partRoles && !songParts({ ...edited, notes }).length
  for (const [i, n] of notes.entries()) {
    // With no picker left (e.g. all other parts deleted), there is no role to
    // reapply the player's hand on reload. Store exactly what the editor shows.
    if (lostPicker) n.hand = edited.notes[i].hand
    delete n.fileHand
  }
  return { ...edited, notes, partRoles }
}

// The part of a storage key that keeps the results of one choice apart from the others; '' for the file's own parts, so
// everything saved before still counts.
export function partsSuffix(roles) {
  if (!Array.isArray(roles) || !roles.length) return ''
  let hash = 0x811c9dc5
  for (const c of roles.join(',')) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0
  return '.parts-v1.' + hash.toString(16).padStart(8, '0')
}
