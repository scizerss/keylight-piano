import { readPreferences, resolveLanguage, validNotation } from './language-options.js'
import { makeNoteNames } from './note-names.js'

// Resource paths are app assets. Neither imported settings nor a TV packet can request a URL.
const packs = {
  fr: () => [import('./i18n/core/fr.js'), import('./i18n/course/fr.js')],
  de: () => [import('./i18n/core/de.js'), import('./i18n/course/de.js')],
  ar: () => [import('./i18n/core/ar.js'), import('./i18n/course/ar.js')],
  sv: () => [import('./i18n/core/sv.js'), import('./i18n/course/sv.js')],
  es: () => [import('./i18n/core/es.js'), import('./i18n/course/es.js')],
  'pt-BR': () => [import('./i18n/core/pt-BR.js'), import('./i18n/course/pt-BR.js')]
}

function initialPreferences() {
  // Packaged smoke tests assert the English copy, even on a localized OS.
  if (new URLSearchParams(globalThis.location?.search).has('selftest')) return { choice: 'en', language: 'en', notation: 'abc' }
  let storage
  try { if (typeof window !== 'undefined') storage = window.localStorage } catch { /* private or restricted profile */ }
  const device = globalThis.navigator
  return readPreferences(storage, device?.languages?.length ? device.languages : [device?.language])
}

export const preferences = initialPreferences()
export let language = 'en'
const letters = makeNoteNames('en', 'abc')
export let noteNames = letters
export let languageFailed = false
let messages = {}, lessons = {}, counts = {}, pluralRules = new Intl.PluralRules('en')
let desktopLabels = {}
let conjunctions
let generation = 0

// English with letter names must work even when no optional catalog can load.
function validCatalog(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.values(value).every(s => typeof s === 'string')
}
async function load(language, notation) {
  const empty = { default: {} }
  if (language === 'en' && notation !== 'solfege') return [empty, empty]
  const [core, course] = language === 'en' ? [empty, import('./i18n/course/solfege.js')] : packs[language]()
  let timer
  try {
    return await Promise.race([
      Promise.all([core, course]),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Language unavailable')), 3500) })
    ])
  } finally { clearTimeout(timer) }
}

// Wait before any module constructs a menu or turns the lesson definitions into the
// display course. A failed import keeps the complete English interface available.
// Only the secondary TV window can change languages while it is running.
export async function activateLanguage(tag, notation, doc = globalThis.document) {
  const request = ++generation
  let next = resolveLanguage(tag)
  let core = {}, course = {}, forms = {}, failed = false
  try {
    const [ui, study] = await load(next, notation)
    if (!validCatalog(ui.default) || !validCatalog(study.default)) throw new Error('Invalid language resources')
    core = ui.default
    course = study.default
    forms = ui.counts ?? {}
  } catch {
    next = 'en'
    notation = 'abc'
    failed = true
  }
  if (generation !== request) return false
  language = next
  languageFailed = failed
  messages = desktopLabels[next] ? { ...core, ...desktopLabels[next] } : core
  lessons = course
  counts = forms
  pluralRules = new Intl.PluralRules(language)
  conjunctions = undefined
  noteNames = makeNoteNames(language, validNotation(notation) ? notation : 'abc')
  if (doc?.documentElement) {
    doc.documentElement.lang = language
    doc.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
    if (doc.documentElement.dataset) doc.documentElement.dataset.notation = validNotation(notation) ? notation : 'abc'
  }
  return true
}

export const isolate = value => language === 'ar' ? '\u2068' + value + '\u2069' : String(value)
// An accidental or octave belongs to the note beside it. Keep the Latin
// suffix on the right even when the syllable and the sentence are Arabic.
export function writtenPitch(key, suffix) {
  const name = isolate(noteNames.letter(key))
  return suffix && language === 'ar' ? '\u2066' + name + suffix + '\u2069' : name + suffix
}
// On a piano, the lower note is physically on the left. Isolate both
// endpoints as well as the complete span when embedded in an RTL sentence.
export function noteRange(low, high, separator = '–') {
  const formatPitch = pitch => {
    const name = letters.name(pitch)
    return writtenPitch(name[0], name.slice(1))
  }
  const span = formatPitch(low) + separator + formatPitch(high)
  return language === 'ar' ? '\u2066' + span + '\u2069' : span
}

const htmlEntities = { '"': '&quot;', "'": '&#39;', '<': '&lt;', '>': '&gt;', '&': '&amp;' }
const escapeText = text => text.replace(/["'<>&]/g, ch => htmlEntities[ch])
const clean = text => text.trim().replace(/\s+/g, ' ')
const lookup = (dict, key) => Object.hasOwn(dict, key) ? dict[key] : undefined

// The desktop entry point is stripped from both phone bundles, along with
// these labels. Keep the shared language module immutable across windows.
export function addDesktopLabels(labels) {
  desktopLabels = labels
  if (labels[language]) messages = { ...messages, ...labels[language] }
}

// Interpolate only placeholders in the published string. A filename like "{C}{0}"
// is a value, never a new message or pattern. Preserve intentional boundary spaces.
function format(source, args, html) {
  if (language === 'en' && !args.length && !source.includes('{')) return html ? escapeText(source) : source
  const key = clean(source)
  let result = lookup(messages, key) ?? source.trim()
  if (!key) return source
  if (html) result = escapeText(result)
  if (result.includes('{')) result = result.replace(/\{(\d+)\}|\{([A-G])\}([#♯b♭]?(?:-?\d+)?)/g, (all, part, key, suffix) => {
    if (key) return writtenPitch(key, suffix)
    return +part < args.length ? String(args[+part]) : all
  })
  return result === key && key === source ? source
    : source.slice(0, source.length - source.trimStart().length) + result + source.slice(source.trimEnd().length)
}

// Call with authored source strings only. trHtml escapes the catalog text in an HTML
// template. As elsewhere in the template, the caller escapes any untrusted arguments.
export const tr = (source, ...args) => format(source, args, false)
export const trHtml = (source, ...args) => format(source, args, true)
// Exact host messages only. Matching at the point of display leaves native
// error codes and retry logic untouched. Do not format unknown system text,
// filenames or any braces they happen to contain as translation templates.
const hostNotices = new Set([
  'This file is too large to add. The limit is 100 MB.',
  'Keylight can add audio, video, MIDI and MusicXML files',
  'That file could not be opened',
  'Keylight was closed before that file could be added',
  'Too many files are waiting to be added. Finish adding those files and try again.',
  'Could not open Files',
  'File not found',
  'Export failed',
  'Incomplete export',
  'Could not stage the file',
  'Could not write the file (is the storage full?)',
  'Native host unavailable',
  'Native operation timed out',
  'Bluetooth is off',
  'Bluetooth keyboards are not supported on this device',
  'Bluetooth permission is needed',
  'Bluetooth search could not start',
  'Could not connect. Check the keyboard is switched on and close by',
  'Invalid Bluetooth address',
  'Location is off, and this Android version needs it to find Bluetooth devices',
  'Searched too often: wait half a minute and try again',
  'The keyboard did not answer. Switch it on, bring it close and try again',
  'Too many connection attempts: wait a moment',
  'Could not decode that audio file',
  'This audio file took too long to decode. Try another file or convert it to mp3, m4a or wav.',
  'Could not open that audio file',
  'That file has no audio track',
  'The piano cover model files are damaged. Reinstall Keylight.',
  'Keylight restarted while a backup was waiting to be opened, so that backup was removed. Open it again to restore it.',
  'Bluetooth is closed',
  'Too many Bluetooth requests',
  'Finish or cancel pending exports first',
  'Unknown export',
  'Invalid export',
  'Invalid export data',
  'Export size mismatch',
  'Unexpected save location refused',
  'That audio file is empty',
  'Recordings up to 20 minutes can be added',
  'Piano cover model is not installed in this build',
  'Could not load the piano cover model',
  'Could not generate a piano cover for this file',
  'There is not enough memory to make a piano cover right now. Close other apps and try again.'
])
export function hostNotice(message) {
  if (hostNotices.has(message)) return tr(message)
  if (message === 'This backup is too large to open. The limit is 256 MB.') return tr('This backup is too large to open. The limit is {0} MB.', 256)
  const failed = /^Bluetooth search failed \((-?\d+)\)$/.exec(message)
  return failed ? tr('Bluetooth search failed ({0})', failed[1]) : message
}

export function courseText(source) {
  const text = lookup(lessons, source) ?? source
  return text.replace(/\{([A-G])\}([#♯b♭]?(?:-?\d+)?)/g, (_, key, suffix) => writtenPitch(key, suffix))
}

// Keep the full sentence in each language. Languages with additional forms can
// supply just those variants, e.g. two bars in Arabic takes a dual noun.
export function countText(n, singular, plural, ...args) {
  const category = pluralRules.select(n)
  const variant = lookup(counts, plural)?.[category]
  if (typeof variant === 'string') return variant.replace(/\{(\d+)\}/g, (all, i) => String(i === '0' ? n : args[i - 1] ?? all))
  return tr(category === 'one' ? singular : plural, n, ...args)
}

// A known hand adjective in a sentence. Protocol hand IDs remain lowercase English.
export const handSide = hand => hand === 'left' ? tr('left') : hand === 'right' ? tr('right') : ''

// Compact hand labels are local, unlike the physical L/R keyboard shortcuts.
// Both Arabic words begin with ي, so the two buttons use distinct words.
const shortHands = {
  en: ['L', 'R'], fr: ['G', 'D'], de: ['L', 'R'], es: ['I', 'D'],
  ar: ['يسار', 'يمين'], sv: ['V', 'H'], 'pt-BR': ['E', 'D']
}
export const handAbbreviation = hand => shortHands[language][hand === 'left' ? 0 : 1]

export function listText(values) {
  if (values.length < 2) return values[0] ?? ''
  if (typeof Intl.ListFormat !== 'function') return values.join(language === 'ar' ? '، ' : ', ')
  conjunctions ??= new Intl.ListFormat(language)
  return conjunctions.format(values)
}

// Take a snapshot before wiring the page, while it contains only authored HTML.
// This never visits imported titles, device names, lyric text or edited input.
// TV can render the snapshot again after a live language change.
export function staticLabels(root) {
  const labels = []
  const attrs = ['title', 'aria-label', 'aria-description', 'aria-valuetext', 'placeholder', 'alt', 'data-tooltip']
  for (const el of root.querySelectorAll('*')) {
    if (el.matches('script,style,code,textarea,[translate="no"]') || el.closest('[translate="no"]')) continue
    for (const attr of attrs) {
      const source = el.getAttribute(attr)
      if (source) labels.push(() => el.setAttribute(attr, tr(source)))
    }
    for (const child of el.childNodes) {
      if (child.nodeType !== 3 || !/[A-Za-z]{2}/.test(child.data)) continue
      const source = child.data
      // An option defaults to its text as the submitted value. Keep that value stable.
      if (el.localName === 'option' && !el.hasAttribute('value')) el.setAttribute('value', el.value)
      labels.push(() => { child.data = tr(source) })
    }
  }
  return () => {
    for (const apply of labels) apply()
    root.ownerDocument?.documentElement.classList.remove('language-pending')
  }
}
