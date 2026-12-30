import { tr } from './i18n.js'
// Sheet music above the falling notes, for songs that come from a MusicXML score and the built-in MIDI pieces (midi-score.js).
//
// OpenSheetMusicDisplay draws the whole score on one long line; the line then slides under a
// fixed playhead. Where the playhead points comes from musicxml.js's own played order and tempo
// map, not from OSMD's repeat logic: the two disagree (OSMD ignores repeat times="3" and follows
// a D.C. written only as words), and the notes on screen follow musicxml.js.

import { secondsAt } from './musicxml.js'
import { COLORS } from './theme.js'

const LIB_URL = 'vendor/opensheetmusicdisplay.min.js'
const MAX_ZOOM = 1.25
const UNIT_PX = 10          // OSMD's unit in pixels at zoom 1
const OPTIONS = {
  backend: 'svg', autoResize: false, renderSingleHorizontalStaffline: true,
  drawingParameters: 'compacttight', drawMetronomeMarks: false,
  drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false,
  drawPartNames: false, drawPartAbbreviations: false, drawMeasureNumbers: true,
  autoGenerateMultipleRestMeasuresFromRestMeasures: false,    // every bar keeps its own place on the line
  followCursor: false, disableCursor: true, defaultColorMusic: '#E4DFD4'
}

// A classic script: the bundle sets a global, and fails when import()ed.
let lib = null
function loadLib() {
  if (lib) return lib
  lib = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = LIB_URL
    s.onload = () => resolve(window.opensheetmusicdisplay)
    s.onerror = () => { lib = null; reject(new Error(tr('the notation library did not load'))) }
    document.head.appendChild(s)
  })
  return lib
}

// Every position on the drawn line, in written order: which measure, how far into it (in
// quarter notes) and at what x. Only valid straight after a render.
function writtenPositions(osmd) {
  const g = osmd.GraphicSheet, px = UNIT_PX * osmd.zoom, rows = []
  for (const c of g.VerticalGraphicalStaffEntryContainers) {
    const es = c.StaffEntries.filter((e) => e && g.isReliableCursorXAnchor(e))
    if (!es.length) continue
    const m = es[0].parentMeasure.parentSourceMeasure
    rows.push({
      measure: m.measureListIndex,
      quarters: (c.AbsoluteTimestamp.RealValue - m.AbsoluteTimestamp.RealValue) * 4,
      x: Math.min(...es.map((e) => e.PositionAndShape.AbsolutePosition.x)) * px,
      notes: es.flatMap((e) => e.graphicalVoiceEntries.flatMap((v) => v.notes.flatMap((n) => {
        const pitch = n.sourceNote.Pitch
        const head = pitch && n.getNoteheadSVGs?.()[n.vfnote?.[1] ?? 0]       // the heads of a chord share one drawing, lowest first
        if (!pitch || !head) return []
        const tie = n.sourceNote.NoteTie
        return [{ pitch: Math.round(69 + 12 * Math.log2(pitch.Frequency / 440)), quarters: n.sourceNote.Length.RealValue * 4, head,
          staff: e.parentMeasure.ParentStaff?.idInMusicSheet ?? 0, grace: !!v.parentVoiceEntry?.IsGrace, held: !!tie && tie.StartNote !== n.sourceNote }]
      })))
    })
  }
  return rows
}

// Those positions in played order and in song seconds: score is what musicxml.js worked out
// (order: written measure per played bar, starts: quarter notes up to each played bar, tempo).
// A bar played twice appears twice, so x jumps back at a repeat; jump marks the first position
// after any jump in the written order (a repeat, a volta, a coda).
// score.heads (a page written from a MIDI file): which notes of the file each notehead stands for. Those heads are due when their
// note is played, which is not always where they are printed: grace notes come early, and in some files the hands drift apart.
export function playedTimeline(rows, score) {
  const own = headTimes(score)
  const byMeasure = new Map()
  for (const r of rows) {
    if (!byMeasure.has(r.measure)) byMeasure.set(r.measure, [])
    byMeasure.get(r.measure).push(r)
  }
  for (const list of byMeasure.values()) list.sort((a, b) => a.quarters - b.quarters)
  const timeline = []
  let jumped = false, early = 0, span = 0
  score.order.forEach((measure, bar) => {
    if (bar && measure !== score.order[bar - 1] + 1) jumped = true
    for (const r of byMeasure.get(measure) || []) {
      const row = { t: secondsAt(score.tempo, score.starts[bar] + r.quarters), x: r.x, jump: jumped }
      if (r.notes) row.notes = r.notes.map((n) => {
        const end = secondsAt(score.tempo, score.starts[bar] + r.quarters + n.quarters)
        const time = own && own(measure, r.quarters, n)
        if (!time) return { ...n, end }
        early = Math.max(early, row.t - time.start)
        return { ...n, start: time.start, end: n.grace ? time.end : Math.min(time.end, time.start + (end - row.t)) }
      })
      for (const n of row.notes || []) span = Math.max(span, n.end - row.t)
      timeline.push(row)
      jumped = false
    }
  })
  // how far ahead of its place a head can be due, and how long after it
  if (timeline.length) Object.defineProperties(timeline, { early: { value: early }, span: { value: span } })
  return timeline
}
// -> (measure, quarters into it, head) => { start, end } in song seconds, or null
function headTimes(score) {
  if (!Array.isArray(score.heads)) return null
  const at = new Map(), key = (bar, staff, pitch, grace) => bar + ':' + staff + ':' + pitch + ':' + (grace ? 1 : 0)
  for (const h of score.heads) {
    const k = key(h.bar, h.staff, h.pitch, h.grace)
    if (!at.has(k)) at.set(k, [])
    at.get(k).push({ quarters: h.at / 384, start: Math.min(...h.notes.map((n) => n.beat)), end: Math.max(...h.notes.map((n) => n.endBeat)), used: false })
  }
  return (measure, quarters, n) => {
    if (n.held) return null
    const list = (at.get(key(measure, n.staff, n.pitch, n.grace)) || []).filter((h) => Math.abs(h.quarters - quarters) < 0.03)
    const h = list.find((x) => !x.used) || list[0]
    if (!h) return null
    h.used = true
    return { start: secondsAt(score.tempo, h.start), end: secondsAt(score.tempo, h.end) }
  }
}

// The x for a moment in the song: gliding between positions, and holding still before a jump
// (a repeat, a volta) rather than sliding across the music in between.
export function timelineX(timeline, pos) {
  if (!timeline.length) return 0
  let lo = 0, hi = timeline.length - 1
  if (pos <= timeline[0].t) return timeline[0].x
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (timeline[mid].t <= pos) lo = mid
    else hi = mid - 1
  }
  const a = timeline[lo], b = timeline[lo + 1]
  if (!b || b.jump || b.x <= a.x || b.t <= a.t) return a.x
  return a.x + (b.x - a.x) * Math.min(1, (pos - a.t) / (b.t - a.t))
}

// Match the actual sounding/waiting notes to their written heads, including repeats,
// chords and tie continuations. The player's note hands remain the source of colour.
export function dueSheetHeads(timeline, pos, due) {
  const pitches = new Map(due.map((n) => [n.pitch, n.hand]))
  const heads = new Map()
  if (!pitches.size) return heads
  let i = 0
  if (timeline.span != null) { let hi = timeline.length; while (i < hi) { const mid = (i + hi) >> 1; if (timeline[mid].t + timeline.span < pos) i = mid + 1; else hi = mid } }
  for (; i < timeline.length; i++) {
    const row = timeline[i]
    if (row.t > pos + 0.04 + (timeline.early || 0)) break
    for (const n of row.notes || []) {
      if ((n.start ?? row.t) > pos + 0.04) continue
      const hand = pitches.get(n.pitch)
      if (n.end > pos && COLORS.hand[hand]) heads.set(n.head, hand)
    }
  }
  return heads
}

export class SheetStrip {
  constructor(box, music) {
    this.box = box
    this.music = music
    this.osmd = null
    this.score = null        // the score now drawn
    this.timeline = []
    this.token = 0           // a slower render of an earlier song can't land on this one
    this.headX = 0
    this.lastX = NaN
    this.baseHeight = 0
    this.litHeads = new Map()
    this.onError = null
    this.beforeDraw = null   // drawing holds the page up (seconds for a long piece): a chance to say so first
  }

  async show(score) {
    if (score === this.score) { this.place(); return true }
    const token = ++this.token
    this.clearHighlights()
    this.score = null
    this.timeline = []
    this.lastX = NaN
    this.music.style.transform = ''
    const { OpenSheetMusicDisplay } = await loadLib()
    if (token !== this.token) return false
    if (!this.osmd) {
      this.osmd = new OpenSheetMusicDisplay(this.music, OPTIONS)
      this.osmd.EngravingRules.SheetMaximumWidth = 400000     // past 32767 px it would wrap
    }
    if (this.beforeDraw) { await this.beforeDraw(); if (token !== this.token) return false }
    const osmd = this.osmd
    // a string needs the prolog to be taken as XML; without one, a Document says it
    const xml = score.xml
    await osmd.load(/^\s*﻿?<\?xml/.test(xml) ? xml : new DOMParser().parseFromString(xml, 'application/xml'))
    if (token !== this.token) return false
    osmd.Zoom = 1
    osmd.render()
    // fit the line to the strip's height (load() put the zoom back to 1, so it's set here)
    const svg = this.music.querySelector('svg')
    this.baseHeight = svg ? parseFloat(svg.getAttribute('height')) : 0
    this.score = score
    this.fit()
    // past OSMD's longest line it wraps, and then x no longer follows the song
    const pages = osmd.GraphicSheet.MusicPages
    if (pages && pages[0] && pages[0].MusicSystems && pages[0].MusicSystems.length > 1) throw new Error(tr('this score is too long to show on one line'))
    this.timeline = playedTimeline(writtenPositions(osmd), score)
    this.score = score
    this.place()
    console.log('SHEET drawn zoom=' + osmd.zoom.toFixed(2) + ' positions=' + this.timeline.length)
    return true
  }

  // Where the playhead sits follows the window's width, read here rather than every frame.
  place() {
    this.fit()
    this.headX = Math.round(this.box.clientWidth * 0.28)
    this.box.style.setProperty('--sheet-head', this.headX + 'px')
    this.lastX = NaN
  }

  // A draw still under way is dropped: the strip it was measuring for has gone.
  cancel() { this.token++; this.clearHighlights() }

  fit() {
    if (!this.score || !this.baseHeight || !this.osmd) return
    const sheetOnly = this.box.classList.contains('sheet-only')
    // Measure the reserved header from CSS. Its size stays put on Play so
    // hiding the hint never triggers another engraving during playback.
    const header = sheetOnly ? this.box.querySelector?.('.sheet-head')?.offsetTop || 0 : 0
    const room = sheetOnly ? this.box.clientHeight - header - (this.score.made ? 56 : 28) : this.music.clientHeight - 4
    if (!(room > 0)) return
    const zoom = Math.min(sheetOnly ? 2.5 : MAX_ZOOM, room / this.baseHeight)
    if (Math.abs(zoom - this.osmd.zoom) < 0.001) return
    this.clearHighlights()
    this.osmd.Zoom = zoom
    this.osmd.render()
    this.timeline = playedTimeline(writtenPositions(this.osmd), this.score)
    this.lastX = NaN
  }

  clearHighlights() {
    for (const head of this.litHeads.keys()) {
      head.classList.remove('sheet-due')
      delete head.dataset.sheetHand
      head.style.removeProperty('--sheet-note-color')
    }
    this.litHeads.clear()
  }

  highlight(pos, due) {
    const heads = dueSheetHeads(this.timeline, pos, due)
    if (heads.size === this.litHeads.size && [...heads].every(([head, hand]) => this.litHeads.get(head) === hand)) return
    this.clearHighlights()
    for (const [head, hand] of heads) {
      head.classList.add('sheet-due')
      head.dataset.sheetHand = hand
      head.style.setProperty('--sheet-note-color', COLORS.hand[hand])
    }
    this.litHeads = heads
  }

  // Called every frame: touches the page only when the line has moved.
  update(pos, due = []) {
    if (!this.timeline.length) return
    this.highlight(pos, due)
    const x = Math.round(timelineX(this.timeline, pos) * 2) / 2
    if (x === this.lastX) return
    this.lastX = x
    // Only the horizontal scroll follows playback. CSS centres the score
    // on the first paint, even before a paused player gets another frame.
    this.music.style.transform = 'translate3d(' + (this.headX - x) + 'px,0,0)'
  }
}
