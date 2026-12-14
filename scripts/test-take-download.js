// Unit test for main.js isTakeDownload(): node scripts/test-take-download.js
// main.js saves a download without asking only when it is a take of this app: named
// keylight-take-YYYYMMDD-HHMMSS.(mp4|webm|json) AND downloaded from a blob: URL of the
// page's own origin (keylight://app, renderer/app-scheme.cjs). Everything else, the old
// http://127.0.0.1:47821 page included, is left to the normal download flow.
const assert = require('node:assert/strict')
const path = require('node:path')
const { isTakeDownload } = require(path.join(__dirname, '..', 'main.js'))

const ORIGIN = 'keylight://app'
const ID = '4f3c2a1b-9d8e-4c7b-a6f5-0e1d2c3b4a59'
const BLOB = `blob:${ORIGIN}/${ID}`
let n = 0
const yes = (name, url = BLOB, origin = ORIGIN) => { assert.equal(isTakeDownload(name, url, origin), true, `${name} from ${url} should be saved`); n++ }
const no = (name, url = BLOB, origin = ORIGIN) => { assert.equal(isTakeDownload(name, url, origin), false, `${name} from ${url} should be left alone`); n++ }

// takes of this page (a blob URL as the page makes it: blob:keylight://app/<uuid>)
yes('keylight-take-20261030-172642.mp4')
yes('keylight-take-20261030-172642.webm')
yes('keylight-take-20261030-172642.json')
yes('keylight-take-20261030-172642.mp4', `blob:${ORIGIN}/${ID.toUpperCase()}`)
assert.equal(isTakeDownload('keylight-take-20261030-172642.mp4', BLOB), true, 'the app origin is the default'); n++

// other names
no('keylight-take-20261030-172642.mov')
no('keylight-take-20261030-172642.MP4')
no('keylight-take-2026103-172642.mp4')
no('keylight-take-20261030-172642 (1).mp4')
no('keylight-take-20261030-172642.mp4.exe')
no('../keylight-take-20261030-172642.mp4')
no('sub/keylight-take-20261030-172642.mp4')
no('my-video.mp4')
no('')
no(null)

// other places, the old page address among them
no('keylight-take-20261030-172642.mp4', `blob:http://127.0.0.1:47821/${ID}`)
no('keylight-take-20261030-172642.mp4', `blob:keylight://app.evil.com/${ID}`)
no('keylight-take-20261030-172642.mp4', `blob:keylight://evil/${ID}`)
no('keylight-take-20261030-172642.mp4', `blob:keylight://appx/${ID}`)
no('keylight-take-20261030-172642.mp4', `blob:https://example.com/${ID}`)
no('keylight-take-20261030-172642.mp4', `keylight://app/keylight-take-20261030-172642.mp4`)
no('keylight-take-20261030-172642.mp4', `https://example.com/keylight-take-20261030-172642.mp4`)
no('keylight-take-20261030-172642.mp4', 'file:///Users/someone/keylight-take-20261030-172642.mp4')
no('keylight-take-20261030-172642.mp4', 'data:video/mp4;base64,AAAA')
no('keylight-take-20261030-172642.mp4', BLOB + '/more')
no('keylight-take-20261030-172642.mp4', BLOB + '#x')
no('keylight-take-20261030-172642.mp4', `blob:${ORIGIN}/${ID}x`)
no('keylight-take-20261030-172642.mp4', `blob:${ORIGIN}//${ID}`)
// no origin known, or a nonsense one
for (const origin of ['', null, 42, {}]) { assert.equal(isTakeDownload('keylight-take-20261030-172642.mp4', BLOB, origin), false, 'origin ' + origin); n++ }
assert.equal(isTakeDownload('keylight-take-20261030-172642.mp4', undefined, ORIGIN), false, 'no URL'); n++

console.log(`take download filter: ${n} cases pass`)

// ---- how each file of a take ended: the tracker main.js gives the page (take:file) ------------------------
const { createTakeTracker, createCloseHandler } = require(path.join(__dirname, '..', 'main.js'))
const DIR = '/takes'
const STEM = 'keylight-take-20261030-172642'
function world({ existing = [], origin = ORIGIN } = {}) {
  const files = new Map(existing.map((f) => [path.join(DIR, f), 10]))
  const sent = []
  const quits = []
  const fsApi = {
    existsSync: (p) => files.has(p), mkdirSync() {}, rmSync: (p) => { files.delete(p) },
    statSync: (p) => { if (!files.has(p)) throw new Error('ENOENT'); return { size: files.get(p) } }
  }
  const wc = { isDestroyed: () => false, send: (ch, info) => sent.push([ch, info]) }
  const tracker = createTakeTracker({ origin, dir: () => DIR, fsApi, log() {}, quitWhenDone: (stem) => quits.push(stem) })
  // a download: land(bytes) writes the file the way Electron would and ends the item with `state`
  const download = (name, { total = 0, wcOverride } = {}) => {
    let done = null
    const item = {
      path: '', getFilename: () => name, getURL: () => BLOB, getTotalBytes: () => total, getReceivedBytes: () => 0,
      setSavePath(p) { this.path = p }, once(ev, fn) { if (ev === 'done') done = fn }
    }
    const took = tracker.handle(item, wcOverride === undefined ? wc : wcOverride)
    return { item, took, end: (state, bytes = 1000) => { if (bytes >= 0 && state !== 'cancelled' && state !== 'interrupted') files.set(item.path, bytes); else if (bytes > 0) files.set(item.path, bytes); done({}, state) } }
  }
  return { files, sent, quits, tracker, download }
}
{
  // a take whose two files both land: told to the page, entry gone, next take of that name would get its own
  const w = world()
  const v = w.download(`${STEM}.mp4`, { total: 1000 }); const j = w.download(`${STEM}.json`)
  assert.equal(v.took, true); assert.equal(v.item.path, path.join(DIR, `${STEM}.mp4`)); assert.equal(j.item.path, path.join(DIR, `${STEM}.json`))
  v.end('completed', 1000); j.end('completed', 50)
  assert.deepEqual(w.sent, [['take:file', { stem: STEM, ext: 'mp4', state: 'completed', bytes: 1000 }], ['take:file', { stem: STEM, ext: 'json', state: 'completed', bytes: 50 }]]); n += 3
  assert.equal(w.tracker.entries().size, 0, 'both saved: the entry is dropped'); assert.equal(w.tracker.finished(), 2); assert.equal(w.tracker.failed(), 0); n += 3
  assert.deepEqual(w.quits, [STEM]); n++
  // not a take: left alone
  assert.equal(w.download('my-video.mp4').took, false); n++
}
{
  // a failed file is deleted, told to the page as failed, and its retry keeps the same name
  const w = world({ existing: [`${STEM}.mp4`] })   // an older take of the same name is in the folder
  const v = w.download(`${STEM}.mp4`); const j = w.download(`${STEM}.json`)
  assert.equal(v.item.path, path.join(DIR, `${STEM}-2.mp4`), 'never overwrites an older take'); assert.equal(j.item.path, path.join(DIR, `${STEM}-2.json`)); n += 2
  j.end('completed', 40)
  v.end('interrupted', 500)
  assert.equal(w.files.has(path.join(DIR, `${STEM}-2.mp4`)), false, 'the partial file is deleted'); n++
  assert.deepEqual(w.sent[1], ['take:file', { stem: STEM, ext: 'mp4', state: 'failed', bytes: 0, reason: 'interrupted' }]); n++
  assert.equal(w.tracker.failed(), 1); assert.deepEqual(w.tracker.entries().get(STEM), { suffix: '-2', video: 'failed', json: 'completed' }); n += 2
  assert.deepEqual(w.quits, [STEM], 'a settled take (failed or not) lets a LUMI_REC_QUIT run end'); n++
  const again = w.download(`${STEM}.mp4`, { total: 700 })   // the retry
  assert.equal(again.item.path, path.join(DIR, `${STEM}-2.mp4`), 'the retry writes the same name'); n++
  again.end('completed', 700)
  assert.equal(w.sent[2][1].state, 'completed'); assert.equal(w.tracker.entries().size, 0, 'saved at last: entry dropped'); n += 2
  // and a later take of the same stem would now have to avoid -2 too
  assert.equal(w.download(`${STEM}.json`).item.path, path.join(DIR, `${STEM}-3.json`)); n++
}
{
  // sizes: only compared when the download knew its size; an empty file is never a saved take
  const w = world()
  const a = w.download(`${STEM}.mp4`, { total: 1000 }); a.end('completed', 999)
  assert.equal(w.sent[0][1].state, 'failed'); assert.equal(w.sent[0][1].reason, 'size'); n += 2
  const b = w.download(`${STEM}.mp4`, { total: 0 }); b.end('completed', 123)
  assert.equal(w.sent[1][1].state, 'completed', 'unknown total: no size check'); n++
  const c = w.download(`${STEM}.json`, { total: -1 }); c.end('completed', 0)
  assert.equal(w.sent[2][1].state, 'failed'); assert.equal(w.sent[2][1].reason, 'empty'); n += 2
  // a file that is not there after 'completed' is a failure too
  const d = w.download(`${STEM}.json`); d.item.path = ''; w.files.delete(path.join(DIR, `${STEM}.json`))
  d.end('completed', -1)
  assert.equal(w.sent[3][1].state, 'failed'); n++
  // a page that is gone cannot be told, and nothing throws
  const e = w.download(`${STEM}.json`, { wcOverride: { isDestroyed: () => true, send() { throw new Error('gone') } } })
  e.end('completed', 5)
  assert.equal(w.sent.length, 4); n++
}
;(async () => {
  // idle: reports failures, not only that files finished
  const w = world()
  const v = w.download(`${STEM}.mp4`); const j = w.download(`${STEM}.json`)
  const since = 0
  const waiting = w.tracker.idle(since, 2, 2000)
  j.end('completed', 10); v.end('cancelled')
  assert.deepEqual(await waiting, { done: true, failed: 1 }); n++
  assert.deepEqual(await w.tracker.idle(w.tracker.finished(), 0, 50), { done: true, failed: 0 }, 'nothing started since: idle at once'); n++
  const x = w.download(`${STEM}.mp4`)
  assert.deepEqual(await w.tracker.idle(w.tracker.finished(), 1, 30), { done: false, failed: 0 }, 'a file still saving: gives up at the deadline'); n++
  x.end('completed', 9)

  // ---- closing the window: Stay keeps it open and the next close asks again --------------------------------
  const closer = ({ busy, saveFiles = 2, quitAnswers, saving = 0, unsaved = 0 }) => {
    const log = { events: [], codes: [], confirms: 0, quits: 0, prevented: 0 }
    const busyQueue = [...busy]
    const page = async (code) => {
      log.codes.push(code)
      if (code.includes('keylightSaveTake')) return saveFiles
      return busyQueue.length ? busyQueue.shift() : false
    }
    const takes = { finished: () => 0, saving: () => saving, unsaved: () => unsaved, idle: async () => ({ done: true, failed: 0 }) }
    const answers = [...quitAnswers]
    const onClose = createCloseHandler({ page, takes, confirmQuit: async () => { log.confirms++; return answers.shift() }, quit: () => { log.quits++ }, log() {} })
    const close = () => { const ev = { preventDefault: () => { log.prevented++ } }; return { ev, done: onClose(ev) } }
    return { log, close }
  }
  {
    // no take: quits at once, still holds the window until it does
    const c = closer({ busy: [false], quitAnswers: [] })
    const a = c.close(); await a.done
    assert.equal(c.log.quits, 1); assert.equal(c.log.confirms, 0); assert.equal(c.log.prevented, 1); n += 3
    const again = c.close()
    assert.equal(again.done, null, 'once it is closing, further closes pass'); assert.equal(c.log.prevented, 1); n += 2
  }
  {
    // a take that saves fine: no dialog
    const c = closer({ busy: [true, false], quitAnswers: [] })
    await c.close().done
    assert.equal(c.log.quits, 1); assert.equal(c.log.confirms, 0); n += 2
  }
  {
    // a take that could not be saved: Stay, then closing works again; Quit then goes
    const c = closer({ busy: [true, true, true, true], quitAnswers: [false, true], unsaved: 1 })
    const first = c.close()
    assert.equal(await first.done, false); assert.equal(c.log.quits, 0); assert.equal(c.log.confirms, 1); n += 3
    const second = c.close()
    assert.notEqual(second.done, null, 'after Stay the window asks again'); assert.equal(c.log.prevented, 2); n += 2
    assert.equal(await second.done, true); assert.equal(c.log.quits, 1); assert.equal(c.log.confirms, 2); n += 2
  }
  {
    // a failed file main still remembers, but the player threw that take away: nothing to ask about
    const c = closer({ busy: [true, false], quitAnswers: [], unsaved: 1 })
    await c.close().done
    assert.equal(c.log.quits, 1); assert.equal(c.log.confirms, 0); n += 2
    // the page started no files and still holds a take: ask even though main knows of no failure
    const d = closer({ busy: [true, true], quitAnswers: [true], saveFiles: 0 })
    await d.close().done
    assert.equal(d.log.confirms, 1); assert.equal(d.log.quits, 1); n += 2
    // a take that saved fine: the page is asked once more whether it still holds a take, says no, and no dialog shows
    const e = closer({ busy: [true, false], quitAnswers: [] })
    await e.close().done
    assert.equal(e.log.codes.length, 3, 'busy check, save, busy check again'); assert.equal(e.log.confirms, 0); assert.equal(e.log.quits, 1); n += 3
    // files were saved again and every download main saw finished, yet one file never started a download, so the page still
    // holds the take: the dialog still shows (main's counts alone said all was well)
    const f = closer({ busy: [true, true], quitAnswers: [false], unsaved: 0, saveFiles: 1 })
    assert.equal(await f.close().done, false); assert.equal(f.log.confirms, 1); assert.equal(f.log.quits, 0); n += 3
  }
  {
    // two closes in a row while the first is still asking: the second does nothing
    const c = closer({ busy: [true, true], quitAnswers: [true], unsaved: 1 })
    const first = c.close(); const dup = c.close()
    assert.equal(dup.done, null); await first.done
    assert.equal(c.log.quits, 1); assert.equal(c.log.confirms, 1); n += 3
  }
  {
    // nothing recording, but the last take is still being written: waits for it, no dialog
    const c = closer({ busy: [false], quitAnswers: [], saving: 1 })
    await c.close().done
    assert.equal(c.log.quits, 1); assert.equal(c.log.confirms, 0); n++
  }
  console.log(`take download tracking and closing: ${n} cases pass in total`)
})().catch((e) => { console.error(e); process.exit(1) })
