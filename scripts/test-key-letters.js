// The letters on the on-screen keys (renderer/key-letters.js, drawn by views.js): never small, never cut, readable on every
// colour a key can have. node scripts/test-key-letters.js
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const dir = path.join(__dirname, '..', 'renderer')
const load = (f) => import(pathToFileURL(path.join(dir, f)).href)
// about what the app's font measures: a capital 0.68 em, a digit 0.6 em, a sharp 0.5 em
const widthOf = (text, size) => [...text].reduce((w, c) => w + (/\d/.test(c) ? 0.6 : c === '♯' ? 0.5 : c === 'E' || c === 'F' ? 0.56 : 0.68), 0) * size
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

async function main() {
  const K = await load('key-letters.js'), T = await load('theme.js')
  const views = fs.readFileSync(path.join(dir, 'views.js'), 'utf8')
  const rgb = (c) => { const m = /^#(..)(..)(..)$/.exec(c); return m ? m.slice(1).map((h) => parseInt(h, 16)) : c.match(/[\d.]+/g).slice(0, 3).map(Number) }
  const over = (ink, bg, a) => ink.map((v, i) => v * a + bg[i] * (1 - a))

  // ---- resting letters ----
  for (let keyW = 6; keyW <= 160; keyW += 0.5) {
    const shown = LETTERS.map((letter) => K.restLetter({ letter, full: letter === 'C' ? 'C4' : '', keyW, widthOf }))
    for (const l of shown) if (l) {
      assert.ok(l.size >= 14, `a letter on a ${keyW} px key is never below 14 px`)
      assert.ok(widthOf(l.text, l.size) <= keyW, `${l.text} stays inside a ${keyW} px key`)
    }
    const rest = shown.slice(1)
    assert.ok(rest.every((l) => !l) || rest.every(Boolean), `a ${keyW} px key: all the letters or none of them, C apart`)
    if (rest[0]) assert.ok(shown[0], 'C is the last letter to go')
  }
  const at = (letter, keyW) => K.restLetter({ letter, full: letter === 'C' ? 'C4' : '', keyW, widthOf })
  assert.equal(at('C', 100).text, 'C4', 'with room, C says which octave')
  assert.equal(at('C', 16).text, 'C', 'a narrow C drops its octave, it is not cut')
  assert.equal(at('D', 11), null)
  assert.ok(at('C', 11), 'two keyboards on a phone still show every C')

  // ---- the key to play next ----
  for (let keyW = 8; keyW <= 160; keyW += 0.5) for (const letter of LETTERS) for (const room of [20, 34, 60, 160]) {
    const l = K.nextLetter({ letter, black: false, keyW, room, widthOf })
    assert.ok(l.size >= (l.plate ? 15 : 16), 'the big letter is bigger than a resting one, or on a plate')
    if (!l.plate) assert.ok(widthOf(l.text, l.size) + 3 <= keyW + 1e-6 && l.size <= room, 'it stays on its key')
  }
  const big = K.nextLetter({ letter: 'E', black: false, keyW: 100, room: 160, widthOf })
  assert.ok(big.size >= at('E', 100).size * 1.7, 'the next letter stands out by size, not only by colour')
  assert.equal(K.nextLetter({ letter: 'F♯', black: true, keyW: 60, room: 100, widthOf }).plate, true, 'a black key always gets the plate')

  // ---- plates never lie on each other in a row, and never go above the line the notes land on ----
  const apart = (list, width, what) => {
    for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1e-6 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 1e-6, `${what}: ${JSON.stringify([a, b])}`)
    for (const p of list) assert.ok(p.x - p.w / 2 >= 0 && p.x + p.w / 2 <= width && p.y >= p.min, what + ': on the stage')
    return list
  }
  const plates = (xs, more = {}) => xs.map((x) => ({ x, was: x, w: 18, h: 21, y: 100, min: 90, ...more }))
  // Each member of a solfege chord must take part in the same placement.
  // A short syllable printed directly on the key used to disappear under
  // the wider plate on its neighbour.
  for (const syllables of [['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'], ['دو', 'ري', 'مي', 'فا', 'صول', 'لا', 'سي']]) {
    const labels = syllables.map((letter, i) => ({
      ...K.nextLetter({ letter, black: false, keyW: 26, room: 50, syllables, widthOf }),
      x: 30 + i * 26, y: 112, min: 40
    }))
    assert.ok(labels.every(l => l.plate), 'all the near neighbours use the stacking code')
    apart(K.stackPlates(labels, 320), 320, 'syllables on narrow adjacent keys')
    const wide = syllables.map(letter => K.nextLetter({ letter, black: false, keyW: 76, room: 80, syllables, widthOf }))
    assert.ok(wide.every(l => !l.plate && widthOf(l.text, l.size) + 3 <= 76.001), 'syllables fit the wider keys')
  }
  apart(K.stackPlates(plates([30, 42, 54, 66]), 320), 320, 'no room for a second row')
  { const l = apart(K.stackPlates(plates([160, 173, 186], { w: 25.7, min: 40 }), 320), 320, 'three black keys side by side on 88 keys (Astra review)'); assert.ok(l.every((p) => Math.abs(p.x - p.was) < 2), 'and none leaves its key') }
  apart(K.stackPlates(plates([14, 20, 26, 32, 38, 44], { w: 24, min: 40 }), 320), 320, 'at the left edge'); apart(K.stackPlates(plates([280, 288, 296, 304], { w: 24, min: 40 }), 320), 320, 'at the right edge')
  apart(K.stackPlates(plates([100, 108, 116, 124], { w: 24, min: 40 }).map((p, i) => ({ ...p, y: i % 2 ? 130 : 100 })), 320), 320, 'white and black keys at different heights')
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let k = 0; k < 400; k++) apart(K.stackPlates(plates(Array.from({ length: 1 + Math.floor(rnd() * 10) }, () => 15 + rnd() * 290).sort((a, b) => a - b), { w: 16 + rnd() * 11, min: rnd() < 0.5 ? 95 : 30 }).map((p) => ({ ...p, y: rnd() < 0.3 ? 128 : 100 })), 320), 320, 'chord ' + k)
  assert.equal(new Set(K.stackPlates([10, 60, 110].map((x) => ({ x, w: 18, h: 21, y: 100, min: 50 }))).map((p) => p.y)).size, 1, 'no stacking without a reason')

  // ---- contrast ----
  const css = fs.readFileSync(path.join(dir, 'glass.css'), 'utf8'), token = (n) => rgb(new RegExp(`${n}:\\s*(#\\w{6})`).exec(css)[1])
  const ink = token('--ink'), white = token('--key-white'), alpha = Number(/KT\.inkLabel = rgba\(PAL\.ink, ([\d.]+)\)/.exec(views)[1])
  for (const face of [white, token('--key-white-off')]) assert.ok(K.contrast(over(ink, face, alpha), face) >= 7.6, 'a resting letter reads at 7.6:1 or better')
  assert.equal(Math.round(K.contrast([255, 255, 255], [0, 0, 0])), 21)
  // both hands' colours, as light and as strong as a key ever shows them
  for (const hand of [T.COLORS.hand.left, T.COLORS.hand.right]) for (let m = 0; m <= 1; m += 0.1) {
    const fill = over(rgb(hand), white, m)
    const c = K.darkInkOn(fill, ink) ? ink : [255, 255, 255]
    assert.ok(K.contrast(fill, c) >= 4.5, `the big letter reads on a key ${Math.round(m * 100)}% ${hand}`)
  }
  assert.ok(K.contrast(rgb(/const PLATE = '(#\w{6})'/.exec(views)[1]), ink) >= 7.6)

  // ---- both keyboards draw them last, once per key ----
  assert.equal((views.match(/^ {2}drawNextLetters\(ctx\)/gm) || []).length, 2, 'the 3D and the flat keyboard')
  assert.match(views, /kBig\[i\] = !freeplay &&/, 'nothing is "next" in the Playground')
  console.log('test-key-letters: ok')
}
main().catch((e) => { console.error(e); process.exit(1) })
