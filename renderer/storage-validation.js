// Shapes written by app.js and guided.js. Unknown settings remain forward compatible.
import { MAX_BOOKMARKS, isBookmark } from './bookmarks.js'
import { validSession } from './short-session.js'
import { CTX_LIMIT } from './practice-bests.js'
import { validLanguage, validNotation } from './language-options.js'
export const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
export const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const text = (v) => typeof v === 'string'
const bool = (v) => typeof v === 'boolean'
const positive = (v) => isNum(v) && v >= 0
const count = (v) => Number.isSafeInteger(v) && v >= 0
const stars = (v) => count(v) && v <= 5
const mapOf = (v, check) => plain(v) && Object.values(v).every(check)
// ids in the course dictionaries: a key that names Object.prototype members is never valid
const RESERVED = ['__proto__', 'constructor', 'prototype']
const idMap = (v, check) => plain(v) && Object.keys(v).every((k) => k !== '' && !RESERVED.includes(k)) && Object.values(v).every(check)
const point = (v) => plain(v) && isNum(v.x) && isNum(v.y)
// lumi.course: course/course-engine.js progress, { version, lessons: {lesson: {item: record}}, exams, unlocked, seconds }
const courseRecord = (r) => plain(r) && isNum(r.accuracy) && r.accuracy >= 0 && r.accuracy <= 1 && stars(r.stars) && count(r.tries) && isNum(r.at)
const courseExam = (e) => plain(e) && isNum(e.percent) && e.percent >= 0 && e.percent <= 100 && bool(e.passed) && count(e.tries) && isNum(e.at) && (e.placement === undefined || bool(e.placement))
const courseProgress = (v) => plain(v) && v.version === 1 && idMap(v.lessons, (items) => idMap(items, courseRecord)) && idMap(v.exams, courseExam) &&
  Array.isArray(v.unlocked) && v.unlocked.every((n) => Number.isInteger(n) && n >= 2 && n <= 99) && positive(v.seconds)
// lumi.jam.draft: an unfinished Jam take { v: 1, track, slot, clip: { lengthBeats, events }, at } (renderer/jam/session.js
// parseDraft is the strict reader; this keeps a backup from carrying junk or more than the caps allow)
const jamEvent = (e) => plain(e) && [e.t, e.dur, e.pitch, e.vel].every(isNum) && (e.lift === undefined || isNum(e.lift)) &&
  (e.g === undefined || (Array.isArray(e.g) && e.g.length <= 2000 && e.g.every((x) => plain(x) && isNum(x.dt) && isNum(x.v) && ['bend', 'press', 'slide'].includes(x.k))))
const jamDraft = (v) => v === null || (plain(v) && v.v === 1 && Number.isInteger(v.track) && v.track >= 0 && v.track < 4 &&
  Number.isInteger(v.slot) && v.slot >= 0 && v.slot < 4 && isNum(v.at) && plain(v.clip) && [4, 8, 16, 32].includes(v.clip.lengthBeats) &&
  Array.isArray(v.clip.events) && v.clip.events.length <= 4000 && v.clip.events.every(jamEvent))
// lumi.bestacc.<file>: best accuracy as a whole percent
const percent = (v) => Number.isInteger(v) && v >= 0 && v <= 100
// lumi.bestctx.<file>: { "<hand>.<span>.<range>.<mode>.<speed>": { acc, stars, rate, keys, at } }, at most CTX_LIMIT contexts
// (the mode and speed parts are optional so a value written before they existed still passes)
const CTX_KEY = /^(both|left|right)\.(song|part)\.(all|keys\d{1,3})(\.(timed|wait)\.(full|slow))?$/
const bestContext = (v) => plain(v) && Object.keys(v).length <= CTX_LIMIT && Object.keys(v).every((k) => CTX_KEY.test(k)) &&
  Object.values(v).every((e) => plain(e) && percent(e.acc) && stars(e.stars) && isNum(e.rate) && e.rate >= 0 && e.rate <= 4 && count(e.keys) && e.keys <= 128 && isNum(e.at))
const bookmarkList = (v) => Array.isArray(v) && v.length <= MAX_BOOKMARKS && v.every(isBookmark) && new Set(v.map((b) => b.id)).size === v.length
// airCalib.w, the full-row correction (leap.js rowCorrection holds the real limits and is applied on load: values out of
// range fall back to the two or three measured keys). Here only the shape counts, so one odd experimental value cannot
// block a whole restore, and a later version's format passes through untouched.
const offsets = (v) => Array.isArray(v) && v.length <= 9 && v.every(isNum)
const rowWalk = (w) => w == null || (plain(w) && count(w.v) && (w.v !== 1 || (offsets(w.d) && offsets(w.y))))
const step = (v) => plain(v) && bool(v.passed) && positive(v.best) && v.best <= 1 && count(v.tries)

const settingChecks = {
  brightness: isNum, volume: isNum, backingVolume: isNum, countIn: isNum, rate: isNum,
  bendRange: isNum, kbZero: isNum,
  metronome: bool, band: bool, accompany: bool, kbLightsSwap: bool, recordTakes: bool,
  sheet: bool, camMirror: bool, fingerCoaching: bool, tourDone: bool,
  labels: text, view: text, hands: text, waitMode: text, instrument: text, keyboardMode: text,
  language: validLanguage, notation: validNotation,
  fx: (v) => v === 'full' || v === 'lite',
  fingerSource: (v) => v === 'camera' || v === 'airwave',
  kbMidiSeen: bool, kbPort: text, kbLast: text, kbLightsLeft: text, userColor: text, audioOutput: text, camId: text,
  expression: (v) => v === null || bool(v),
  glide: bool,
  kbKeysFor: (v) => mapOf(v, (n) => Number.isInteger(n) && n >= 24 && n <= 88),
  kbBaseFor: (v) => mapOf(v, isNum),
  kbPair: (v) => mapOf(v, (p) => plain(p) && (p.side === 0 || p.side === 1) && isNum(p.low)),
  kbOwnColours: (v) => idMap(v, (j) => plain(j) && mapOf(j.values, isNum) && mapOf(j.written, isNum) && bool(j.dirty) && isNum(j.at)),
  airCalib: (v) => v === null || (plain(v) && (v.c == null ? [v.a, v.b] : [v.a, v.b, v.c]).every((p) => plain(p) && isNum(p.x) && isNum(p.y) && isNum(p.z) && isNum(p.f)) &&
    (v.lift === undefined || v.lift === 1 || v.lift === -1) && (v.n === undefined || Number.isInteger(v.n)) &&
    (v.keyboardId == null || typeof v.keyboardId === 'string') && rowWalk(v.w)),
  camCalib: (v) => v === null || (plain(v) && point(v.a) && point(v.b)),
  freeScale: (v) => plain(v) && isNum(v.root) && count(v.idx),
  // the setup's level answer and the hand placement guide (hand-guide.js)
  experience: (v) => ['', 'new', 'some', 'experienced'].includes(v),
  handGuide: (v) => ['auto', 'always', 'off'].includes(v),
  waitStyle: (v) => ['breathe', 'steady'].includes(v),
  partyColor: (v) => ['one', 'hands', 'rgb'].includes(v),   // Settings > Lights colour on a key-light keyboard (party-lights.js)
  nextStyle: (v) => ['glow', 'pulse', 'buildup', 'off'].includes(v),
  handGuideRuns: count,
  tvSetup: (v) => ['airplay', 'cable'].includes(v),
  tvDelayMs: isNum,  // legacy Screen Mirroring delay
  tvDelayBySetup: (v) => idMap(v, isNum),
  tvSound: (v) => ['tv', 'phone', 'muted'].includes(v),
  tvPhoneNotes: bool,
  tvCalibOffered: bool
}

export function validStoredValue(key, value) {
  switch (key) {
    case 'lumi.settings':
      return plain(value) && Object.entries(value).every(([name, v]) =>
        !Object.hasOwn(settingChecks, name) || settingChecks[name](v))
    case 'lumi.days': return mapOf(value, positive)
    case 'lumi.course': return courseProgress(value)
    case 'lumi.recent':
      return Array.isArray(value) && value.every((v) => plain(v) && text(v.file) && positive(v.at))
    case 'lumi.streak.count': return count(value)
    case 'lumi.streak.last': return value === null || text(value)
    case 'lumi.onboarded':
    case 'lumi.betaNoticeSeen': return bool(value)
    case 'lumi.audioSafeBuffer':
    case 'lumi.supportOfferSeen': return value === 1
    case 'lumi.jam.draft': return jamDraft(value)
    case 'lumi.guided.mode': return value === 'wait' || value === 'timed'
    case 'lumi.guided.hand': return ['both', 'right', 'left'].includes(value)
    case 'lumi.guided.rate': return [0.6, 0.8, 1].includes(value)
    default: break
  }
  if (key.startsWith('lumi.guided.progress.')) return mapOf(value, (section) => mapOf(section, step))
  if (key.startsWith('lumi.guided.weak.')) return mapOf(value, count)
  if (key.startsWith('lumi.guided.section.')) return value === null || text(value)
  if (key.startsWith('lumi.guided.session.')) return value === null || validSession(value)
  if (key.startsWith('lumi.bookmarks.')) return bookmarkList(value)
  if (key.startsWith('lumi.bestacc.')) return percent(value)
  if (key.startsWith('lumi.bestctx.')) return bestContext(value)
  if (/^lumi\.(fav|lessonwatched|lessonpractised)\./.test(key)) return bool(value)
  if (key.startsWith('lumi.exercise.') && key.endsWith('.bpm')) return positive(value)
  if (/^lumi\.(best|game|lesson|exercise)\./.test(key)) return stars(value)
  return true
}
