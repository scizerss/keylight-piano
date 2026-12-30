// Which letter a key carries, how large, and where. Sizes and places only: views.js draws them. No page, no canvas.
//
// A resting letter is never smaller than LETTER_MIN. Where a key is too narrow for it the letter is left out instead of cut: the Cs
// lose their octave first, then the other letters go, so two joined keyboards on a phone still show where every C is.
// The key to play next has one big letter; where even that does not fit, and on black keys, it sits on a small plate.
export const LETTER_MIN = 14
export const NEXT_MIN = 16              // the big letter stays on its key down to this size
const SIDE = 3                          // px of key left free beside a letter, both sides together
const clamp = (lo, v, hi) => Math.max(lo, Math.min(hi, v))

export const restSize = (keyW) => clamp(LETTER_MIN, keyW * 0.19, 26)
export const nextSize = (keyW) => clamp(22, keyW * 0.34, 48)
export const plateSize = (keyW) => clamp(15, keyW * 0.36, 26)

// widthOf(text, size, weight): how wide the text is in the font it is drawn with.
// white keys: { text, size, weight } or null for none. full: the name with its octave ("C4"), given for the Cs only.
export function restLetter({ letter, full = '', keyW, widthOf, isC = letter === 'C', syllables }) {
  const size = restSize(keyW), weight = isC ? 700 : 600
  const fits = (text) => widthOf(text, size, weight) + SIDE <= keyW
  if (isC) return full && fits(full) ? { text: full, size, weight } : widthOf(letter, size, weight) <= keyW ? { text: letter, size, weight } : null
  // one width for all of them (the widest letter's), so a keyboard never shows some letters and not others
  return (syllables ? syllables.every(fits) : fits('G')) ? { text: letter, size, weight } : null
}

// The big letter. room: the free height of the key's face, in px. plate: it does not go on the key itself.
export function nextLetter({ letter, black, keyW, room, widthOf, syllables }) {
  if (!black) {
    let size = Math.min(nextSize(keyW), room * 0.82)
    // If a wide syllable needs a plate on this keyboard, its neighbours
    // must use the same collision handling. Otherwise Mi can hide part of Fa.
    let width = widthOf(letter, 100, 700)
    if (syllables) for (const name of syllables) width = Math.max(width, widthOf(name, 100, 700))
    const w = width / 100
    size = Math.min(size, (keyW - SIDE) / w)
    if (size >= NEXT_MIN) return { text: letter, size, weight: 700, plate: false }
  }
  const size = plateSize(keyW)
  return { text: letter, size, weight: 700, plate: true, w: widthOf(letter, size, 700) + 8, h: size + 6 }
}

// Plates side by side never touch. One that would lie on its neighbour goes one row up; where both rows are taken (or there is no room
// for a second row) the plates of a row move apart, each as little as it can. list: [{ x, w, h, y, min }] from left to right, x and y
// the centre, min the highest centre allowed; width: the stage's. Changes x and y, returns the list. Two rows at most.
const PLATE_GAP = 2
export function stackPlates(list, width = Infinity) {
  if (!list.length) return list
  const tall = Math.max(...list.map((p) => p.h)), high = Math.min(...list.map((p) => p.y)), up = high - tall - PLATE_GAP
  const ends = [-Infinity, -Infinity], rows = [[], []], two = up >= Math.max(...list.map((p) => p.min))
  for (const p of list) {
    const left = p.x - p.w / 2, fits = (r) => left >= ends[r] + PLATE_GAP
    // plates of white and black keys start at different heights: one row is only free of the other when it is above all of it
    const row = !two || fits(0) ? 0 : fits(1) || ends[1] < ends[0] ? 1 : 0
    ends[row] = Math.max(ends[row] + PLATE_GAP + p.w, p.x + p.w / 2)
    rows[row].push(p)
  }
  if (rows[1].length) for (const p of rows[1]) p.y = up
  for (const row of rows) spread(row, width)
  return list
}
// Least movement for boxes in a row: neighbours that would touch become one block around the middle of where they wanted to be.
function spread(row, width) {
  if (!row.length) return
  const off = []; let at = 0
  row.forEach((p, i) => { at += i ? row[i - 1].w / 2 + PLATE_GAP + p.w / 2 : 0; off.push(at) })
  const blocks = []
  row.forEach((p, i) => {
    let b = { sum: p.x - off[i], n: 1 }
    while (blocks.length && blocks[blocks.length - 1].sum / blocks[blocks.length - 1].n > b.sum / b.n) { const a = blocks.pop(); b = { sum: a.sum + b.sum, n: a.n + b.n } }
    blocks.push(b)
  })
  const last = row.length - 1, lo = row[0].w / 2 + PLATE_GAP, hi = width - row[last].w / 2 - PLATE_GAP - off[last]
  let i = 0
  for (const b of blocks) for (let k = 0; k < b.n; k++, i++) row[i].x = Math.max(lo, Math.min(hi, b.sum / b.n)) + off[i]
}

// ---------- contrast ----------
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
export const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
export function contrast(a, b) {
  const x = luminance(a), y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
// true when dark ink reads better than white on this colour
export const darkInkOn = (fill, ink) => contrast(fill, ink) >= contrast(fill, [255, 255, 255])
