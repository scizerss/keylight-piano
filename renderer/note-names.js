// Fixed Do. Numbers and pitch spelling stay canonical in scores, MIDI, backups and editors.
const abc = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const fixedDo = {
  ar: ['دو', 'ري', 'مي', 'فا', 'صول', 'لا', 'سي'],
  fr: ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'],
  'pt-BR': ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'],
  default: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si']
}
const natural = [0, 2, 4, 5, 7, 9, 11]
export const pitchClass = pitch => ((pitch % 12) + 12) % 12

export function makeNoteNames(language, notation) {
  const scale = notation === 'solfege' ? fixedDo[language] || fixedDo.default : abc
  // Build once, never per frame. Use a separate label for engraved accidentals.
  const names = [], bars = [], flats = []
  for (let i = 0; i < 12; i++) {
    const index = natural.indexOf(i)
    names.push(index >= 0 ? scale[index] : scale[natural.indexOf(i - 1)] + '#')
    bars.push(names[i].replace('#', '♯'))
    flats.push(index >= 0 ? scale[index] : scale[natural.indexOf(i + 1)] + '♭')
  }
  const byLetter = Object.fromEntries(abc.map((letter, i) => [letter, scale[i]]))
  const letter = key => byLetter[key] ?? key
  const name = p => names[pitchClass(p)] + (Math.floor(p / 12) - 1)
  // Only for a known pitch, scale or chord symbol. Never search song names or prose for letters.
  const symbol = str => String(str).replace(/^[A-G]/, letter)
  return { names, bars, flats, scale, name, letter, symbol }
}

// A text field may receive either the displayed syllable or the international letter.
// Keep the original editor's validation of accidentals, octave and MIDI limits.
export function canonicalPitchInput(text) {
  // Copying a label from right-to-left help can include direction isolates.
  const s = String(text).replace(/[\u2066-\u2069]/g, '').trim().normalize('NFD').replace(/\p{M}/gu, '').replace('♯', '#').replace('♭', 'b')
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
  const m = /^(do|re|mi|fa|sol|la|si|ti|دو|ري|مي|فا|صول|لا|سي)\s*([#b]?\s*-?\d+)$/i.exec(s)
  if (!m) return s
  const key = m[1].toLowerCase()
  const i = key === 'ti' ? 6 : Math.max(fixedDo.ar.indexOf(key), fixedDo.default.findIndex(n => n.toLowerCase() === key))
  return abc[i] + m[2].replace(/\s/g, '')
}
