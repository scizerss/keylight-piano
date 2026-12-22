// Standard MIDI File parser: format 0/1, tempo map, parts and hands.
//
// Every note keeps where it came from (track index, track name, channel 0-15,
// program 0-127) and song.parts lists each track + channel that has notes, so an
// import sheet can offer the parts. Hands: two melodic parts are right / left by
// average pitch; one part holding both hands is split at middle C with
// hysteresis; three or more parts each take the hand of their average pitch.
// Channel 10 (drums) is skipped.

import { MAX_LYRIC_TEXT } from './lyrics-model.js'

const BAND = 5   // semitones either side of the split where a note follows its line

// Track names that are not a song's title
const NOT_A_TITLE = /^((acoustic |grand |electric )*piano|track|staff|part|instrument|voice|sequence|untitled|melody|right( hand)?|left( hand)?|rh|lh|bass|drums?|tempo( track| map)?|conductor|control|midi( out)?|new song)? *\d*$|copyright|©|\(c\)|sequenced by/i

export function parseMidi(buffer, opts = {}) {
  const split = opts.split ?? 60
  const dv = new DataView(buffer)
  const size = dv.byteLength
  let pos = 0, boundary=size, events=0, noteCount=0
  const strict=opts.strict===true
  const need=n=>{if(strict&&(!Number.isSafeInteger(n)||n<0||pos+n>boundary))throw new Error('Truncated or malformed MIDI track')}
  const u8 = () => {need(1);return dv.getUint8(pos++)}
  const u16 = () => { const v = dv.getUint16(pos); pos += 2; return v }
  const u32 = () => { const v = dv.getUint32(pos); pos += 4; return v }
  const tag = () => { let s = ''; for (let i = 0; i < 4; i++) s += String.fromCharCode(u8()); return s }
  const vlq = () => { let v = 0, b, count=0; do { if(strict&&++count>4)throw new Error('Invalid MIDI variable-length field');b = u8(); v = v * 128 + (b & 0x7f) } while (b & 0x80); return v }
  // a text meta event as written: line breaks and edge spaces matter to karaoke words
  const rawText = (at, n) => {
    const bytes = new Uint8Array(dv.buffer, dv.byteOffset + at, Math.max(0, Math.min(n, size - at)))
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch {
      let s = ''
      for (const b of bytes) s += String.fromCharCode(b)
      return s
    }
  }
  const text = (at, n) => {
    const bytes = new Uint8Array(dv.buffer, dv.byteOffset + at, Math.max(0, Math.min(n, size - at)))
    let s
    try { s = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch {
      s = ''
      for (const b of bytes) s += String.fromCharCode(b)   // Latin-1, the usual fallback
    }
    return s.replace(/[\0-\x1f]+/g, ' ').trim()
  }

  if (size < 14 || tag() !== 'MThd') throw new Error('Not a MIDI file')
  const hlen = u32(); const format = u16(); const ntracks = u16(); const division = u16()
  if(strict&&(hlen<6||hlen>size-8||format>2||ntracks<1||ntracks>256))throw new Error('Invalid MIDI header or too many tracks')
  pos = 8 + hlen
  // SMPTE files count ticks in frames: a fixed number of seconds per tick
  let smpte = 0
  if (division & 0x8000) {
    const fps = 256 - (division >> 8)
    if(strict&&![24,25,29,30].includes(fps))throw new Error('Invalid MIDI timing')
    smpte = 1 / ((fps === 29 ? 29.97 : fps) * (division & 0xff))
    if (!Number.isFinite(smpte)) throw new Error('Invalid MIDI timing')
  } else if (!division) throw new Error('Invalid MIDI timing')
  const ticksPerBeat = smpte ? 0.5 / smpte : division

  const tempos = []                         // { tick, us }
  let meter = null                          // first time signature { tick, beats, beatType }
  const tracks = []                         // tracks that have notes
  const names = []                          // every track's name, for the title
  const textEvents = []                     // { tick, type: 0x05 lyric | 0x01 text, track, raw }, for the lyrics
  const firstProgram = new Array(16).fill(-1)
  for (let t = 0; t < ntracks && pos + 8 <= size; t++) {
    const id = tag()
    const len = u32()
    // the end is measured from the start of the chunk data, after the length field
    if(strict&&pos+len>size)throw new Error('Truncated MIDI chunk')
    const end = Math.min(size, pos + len)
    if (id !== 'MTrk') { pos = end; t--; continue }   // skip unknown chunks
    const track = { index: t, name: '', notes: [] }
    let instrument = ''                     // meta 0x04, the name when the track has none
    const program = new Array(16).fill(-1)
    const open = new Map()                  // channel * 128 + pitch -> notes still sounding, oldest first
    let tick = 0, running = 0, ended=false
    boundary=end
    try {
      while (pos < end) {
        if(strict&&++events>1000000)throw new Error('MIDI contains too many events')
        tick += vlq()
        need(1)
        let status = dv.getUint8(pos)
        if (status & 0x80) pos++
        else if (!running) { if(strict)throw new Error('Invalid MIDI running status');pos++; continue }   // a data byte with nothing to run on
        else status = running
        if (status === 0xff) {
          const type = u8(), n = vlq()
          need(n)
          if(strict&&[1,3,4,5].includes(type)&&n>1024*1024)throw new Error('MIDI metadata is too large')
          if (type === 0x51 && n === 3) {
            const us = (dv.getUint8(pos) << 16) | (dv.getUint8(pos + 1) << 8) | dv.getUint8(pos + 2)
            if (us >= 20000) tempos.push({ tick, us })   // ignore broken values (over 3000 bpm or 0)
          } else if (type === 0x58 && n >= 2 && (!meter || tick < meter.tick)) {
            meter = { tick, beats: dv.getUint8(pos), beatType: 2 ** Math.min(6, dv.getUint8(pos + 1)) }
          } else if ((type === 0x05 || type === 0x01) && n > 0 && textEvents.length < 100000) {
            textEvents.push({ tick, type, track: t, raw: rawText(pos, n) })
          } else if (type === 0x03 && !track.name) track.name = text(pos, n)
          else if (type === 0x04 && !instrument) instrument = text(pos, n)
          pos += n
          if (type === 0x2f) {if(strict&&n!==0)throw new Error('Invalid MIDI end of track');ended=true;break}           // end of track
        } else if (status === 0xf0 || status === 0xf7) {
          const n = vlq()                   // (read first: vlq moves pos)
          need(n);pos += n                          // sysex: running status carries on past it, as it does past meta events
        } else if (status > 0xf0) {
          const skip=status===0xf2?2:status===0xf1||status===0xf3?1:0;need(skip);pos+=skip   // stray system messages
        } else {
          running = status                  // only channel messages set running status
          const type = status & 0xf0, ch = status & 0x0f
          const bytes=type===0xc0||type===0xd0?1:2
          need(bytes)
          if(strict&&(dv.getUint8(pos)>=128||(bytes===2&&dv.getUint8(pos+1)>=128)))throw new Error('Invalid MIDI data byte')
          if (type === 0x90 || type === 0x80) {
            const pitch = dv.getUint8(pos) & 0x7f, vel = dv.getUint8(pos + 1) & 0x7f; pos += 2
            if (ch === 9) continue          // channel 10 is drums, not piano notes
            const key = ch * 128 + pitch
            if (type === 0x90 && vel > 0) {
              if(strict&&++noteCount>100000)throw new Error('MIDI contains too many notes')
              const note = { pitch, vel, start: tick, end: -1, channel: ch, program: program[ch] }
              track.notes.push(note)
              const list = open.get(key)
              if(strict&&list?.length>=1024)throw new Error('Too many overlapping strikes of one MIDI note')
              if (list) list.push(note); else open.set(key, [note])
            } else {
              // the oldest note of that key ends: a re-struck key written "on, then off"
              // on one tick keeps both strikes
              const list = open.get(key)
              if (list && list.length) list.shift().end = tick
            }
          } else if (type === 0xc0) {
            program[ch] = dv.getUint8(pos) & 0x7f; pos += 1
            if (firstProgram[ch] < 0) firstProgram[ch] = program[ch]
          } else if (type === 0xd0) pos += 1
          else pos += 2
        }
      }
    } catch (e) {
      if (strict || !(e instanceof RangeError)) throw e   // the file is cut short: keep what was read
    }
    if(strict&&!ended)throw new Error('MIDI track is missing its end marker')
    boundary=size
    pos = end
    for (const n of track.notes) if (n.end < 0) n.end = tick   // never released: ends with the track
    names[t] = track.name
    if (!track.name) track.name = instrument
    if (track.notes.length) tracks.push(track)
  }

  if(strict&&(names.length!==ntracks||pos!==size))throw new Error('MIDI track count or file length does not match the header')
  // seconds at each tempo change, so a tick converts with one binary search
  tempos.sort((a, b) => a.tick - b.tick)
  const map = [{ tick: 0, us: 500000, sec: 0 }]
  for (const t of tempos) {
    const last = map[map.length - 1]
    if (t.tick === last.tick) { last.us = t.us; continue }   // same tick: the later one wins
    map.push({ tick: t.tick, us: t.us, sec: last.sec + ((t.tick - last.tick) / division) * (last.us / 1e6) })
  }
  const segAt = (tick) => {
    let lo = 0, hi = map.length - 1
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (map[mid].tick <= tick) lo = mid; else hi = mid - 1 }
    return map[lo]
  }
  const sec = smpte ? (tick) => tick * smpte : (tick) => { const m = segAt(tick); return m.sec + ((tick - m.tick) / division) * (m.us / 1e6) }

  // parts: each track + channel with notes
  const parts = []
  const partOf = new Map()
  for (const tr of tracks) {
    for (const n of tr.notes) {
      if (n.program < 0) n.program = firstProgram[n.channel] >= 0 ? firstProgram[n.channel] : 0
      const key = tr.index * 16 + n.channel
      let part = partOf.get(key)
      if (!part) {
        part = { index: tr.index, name: tr.name, channel: n.channel, program: n.program, noteCount: 0, low: 127, high: 0, hand: 'right', notes: [], sum: 0 }
        partOf.set(key, part)
        parts.push(part)
      }
      part.notes.push(n)
      part.noteCount++
      part.sum += n.pitch
      if (n.pitch < part.low) part.low = n.pitch
      if (n.pitch > part.high) part.high = n.pitch
    }
  }
  if (!parts.length) throw new Error('No notes found in this MIDI file')

  // hands
  const avg = (p) => p.sum / p.noteCount
  if (parts.length === 2) {
    const [hi, lo] = avg(parts[0]) >= avg(parts[1]) ? parts : [parts[1], parts[0]]
    hi.hand = 'right'
    lo.hand = 'left'
  } else if (parts.length === 1) {
    // one line of melody is one hand (the right, unless it lives below the split);
    // anything with chords or two lines is both hands, split
    if (singleLine(parts[0].notes, ticksPerBeat)) parts[0].hand = avg(parts[0]) < split - BAND ? 'left' : 'right'
    else { parts[0].hand = 'both'; splitHands(parts[0].notes, split, ticksPerBeat) }
  } else {
    for (const p of parts) p.hand = avg(p) < 60 ? 'left' : 'right'
  }

  const notes = []
  parts.forEach((p, i) => {
    for (const n of p.notes) {
      const start = sec(n.start)
      const note = {
        pitch: n.pitch, vel: n.vel, start, dur: Math.max(0.05, sec(n.end) - start),
        hand: p.hand === 'both' ? n.hand : p.hand, part: i, track: p.index, channel: n.channel, program: n.program
      }
      if (p.name) note.trackName = p.name
      notes.push(note)
    }
  })
  notes.sort((a, b) => a.start - b.start || a.pitch - b.pitch)
  let duration = 0
  for (const n of notes) if (n.start + n.dur > duration) duration = n.start + n.dur
  // the tempo in force at the first note drives count-in, metronome and band
  let firstTick = Infinity
  for (const p of parts) if (p.notes[0].start < firstTick) firstTick = p.notes[0].start
  const tempo = Math.max(20, Math.min(400, 60e6 / segAt(firstTick).us))
  // a format 0 file's track name, or a format 1 file's tempo track name, is the song's
  const seqName = format === 0 || (tracks[0] && tracks[0].index !== 0) ? names[0] : ''
  return {
    notes, duration, tempo,
    lyrics: midiLyrics(textEvents, names, sec),
    title: seqName && !NOT_A_TITLE.test(seqName) && seqName.length <= 80 ? seqName : '',
    timeSignature: meter && meter.beats ? { beats: meter.beats, beatType: meter.beatType } : null,
    parts: parts.map((p) => ({ index: p.index, name: p.name, channel: p.channel, program: p.program, noteCount: p.noteCount, low: p.low, high: p.high, hand: p.hand }))
  }
}

// A part that never plays two notes at once (allowing legato overlaps) is one
// hand's line, not both hands.
function singleLine(notes, ticksPerBeat) {
  const slack = ticksPerBeat / 8
  let together = 0, lastEnd = -Infinity
  for (const n of notes) {
    if (n.start < lastEnd - slack) together++
    if (n.end > lastEnd) lastEnd = n.end
  }
  return together <= notes.length * 0.05
}

// One part holding both hands: split at `split` (middle C) with hysteresis. Notes a
// fourth or more away from it go to their side; nearer ones stay with the hand whose
// line they carry on (within a fifth, under a beat after that hand's last note),
// and the hands never cross inside one chord. notes: in start order, times in ticks.
function splitHands(notes, split, ticksPerBeat) {
  const together = ticksPerBeat / 16      // a chord's notes may be a hair apart
  let lastR = null, lastL = null          // each hand's line: right's lowest note, left's highest
  const carries = (last, p, t) => last && t - last.end < ticksPerBeat && Math.abs(p - last.pitch) <= 7
  for (let i = 0; i < notes.length;) {
    let j = i + 1
    while (j < notes.length && notes[j].start - notes[i].start <= together) j++
    const group = notes.slice(i, j).sort((a, b) => a.pitch - b.pitch)
    const t = notes[i].start
    let right = false
    for (const n of group) {
      const p = n.pitch
      if (!right) {
        if (p >= split + BAND) right = true
        else if (p >= split - BAND) {
          // below the split: left unless it clearly carries on the right hand's line
          // (and the other way round); a tie goes to the hand that played last
          const dR = carries(lastR, p, t) ? Math.abs(p - lastR.pitch) : Infinity
          const dL = carries(lastL, p, t) ? Math.abs(p - lastL.pitch) : Infinity
          if (p < split) right = dR < dL || (dR === dL && dR < Infinity && lastR.at > lastL.at)
          else right = !(dL < dR || (dL === dR && dL < Infinity && lastL.at > lastR.at))
        }
      }
      n.hand = right ? 'right' : 'left'
    }
    for (const n of group) {
      if (n.hand === 'right') {
        if (!lastR || lastR.at !== t) lastR = { pitch: n.pitch, end: n.end, at: t }
        else lastR.end = Math.max(lastR.end, n.end)
      } else if (!lastL || lastL.at !== t) lastL = { pitch: n.pitch, end: n.end, at: t }
      else { lastL.pitch = n.pitch; lastL.end = Math.max(lastL.end, n.end) }
    }
    i = j
  }
}

// Lyrics from lyric events (0x05), or, in a karaoke (.kar) file, from its text events (0x01). A karaoke file says so with
// "@KMIDI KARAOKE FILE" (or keeps its words on a track named Words); other text events are chord names, cues and so on.
// "/" or "\\" at the start of a text, or a line break, starts a line. A syllable that does not end in a space carries on into
// the next ("Twin" "kle " is one word); a file with no spaces anywhere writes a word per event.
// Returns [{ t, text, cont?, nl? }] in seconds.
function midiLyrics(events, names, sec) {
  let list = events.filter((e) => e.type === 0x05)
  if (!list.length) {
    const marked = events.some((e) => e.type === 0x01 && /^@KMIDI KARAOKE FILE/i.test(e.raw.trim()))
    const wordTracks = new Set(names.map((n, i) => (/^words?$/i.test((n || '').trim()) ? i : -1)).filter((i) => i >= 0))
    list = events.filter((e) => e.type === 0x01 && !/^@/.test(e.raw) && (marked || wordTracks.has(e.track)))
  }
  if (!list.length) return []
  // one track's words are enough (several tracks often repeat them)
  const first = list[0].track
  if (list.some((e) => e.track !== first)) {
    const counts = new Map()
    for (const e of list) counts.set(e.track, (counts.get(e.track) || 0) + 1)
    let best = first
    for (const [track, n] of counts) if (n > counts.get(best)) best = track
    list = list.filter((e) => e.track === best)
  }
  list.sort((a, b) => a.tick - b.tick)
  let spaced = 0
  for (const e of list) if (/^\s|\s$/.test(e.raw.replace(/[\r\n]/g, ''))) spaced++
  const spaceMode = spaced * 10 >= list.length
  const out = []
  let newLine = false
  for (let i = 0; i < list.length; i++) {
    let raw = list[i].raw
    if (/^[\\/]/.test(raw)) { newLine = true; raw = raw.slice(1) }
    if (/^[\r\n]/.test(raw)) newLine = true
    const endsLine = /[\r\n]\s*$/.test(raw)
    const body = raw.replace(/[\r\n]+/g, ' ').replace(/[\0-\x1f]/g, '')
    const textOut = body.trim()
    const nextRaw = i + 1 < list.length ? list[i + 1].raw : ''
    if (textOut) {
      const t = Math.round(sec(list[i].tick) * 1000) / 1000
      const item = { t, text: textOut.slice(0, MAX_LYRIC_TEXT) }
      if (newLine) item.nl = true
      const wordEnds = !spaceMode || /\s$/.test(body) || /^(\s|[\\/\r\n])/.test(nextRaw) || endsLine || i + 1 === list.length
      if (!wordEnds) item.cont = true
      out.push(item)
      newLine = false
    }
    if (endsLine) newLine = true
  }
  const last = out[out.length - 1]
  if (last && last.cont) delete last.cont
  // the same words twice at one time (two tracks, a doubled event): once
  return out.filter((e, i) => !(i && out[i - 1].t === e.t && out[i - 1].text === e.text))
}
