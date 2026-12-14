// Unit test for how the page learns a take was saved (renderer/recorder.js saveFiles / trackSave / retrySave):
// node scripts/test-take-saving.js
// With the desktop app (keylightNative.takes.onFile) a take is saved only when both files were reported
// completed; the listener is attached before the first download; a retry downloads only the failed files.
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

let n = 0
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++ }

async function main() {
  const downloads = []   // names, in the order they were asked for
  const order = []       // 'listen' / 'download:<name>', to prove the order
  let listeners = []
  const makeLink = () => {
    const a = { style: {}, href: '', download: '', click() { order.push('download:' + this.download); downloads.push(this.download) }, remove() {} }
    return a
  }
  globalThis.document = { createElement: makeLink, body: { appendChild() {} } }
  const R = await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'recorder.js')).href)

  const native = () => {
    listeners = []
    globalThis.keylightNative = { takes: { onFile(fn) { order.push('listen'); listeners.push(fn); return () => { listeners = listeners.filter((l) => l !== fn) } } } }
  }
  const emit = (info) => { for (const fn of [...listeners]) fn(info) }
  const files = (stem = 'keylight-take-20261030-172642') => [
    { ext: 'mp4', name: stem + '.mp4', blob: new Blob(['video']) },
    { ext: 'json', name: stem + '.json', blob: new Blob(['{}']) }
  ]
  const STEM = 'keylight-take-20261030-172642'
  const tick = () => new Promise((r) => setImmediate(r))
  const reset = () => { downloads.length = 0; order.length = 0 }

  // time limit: at least a minute, longer for big files
  eq(R.saveTimeoutMs(0), 60000); eq(R.saveTimeoutMs(1e6), 60000); assert.ok(R.saveTimeoutMs(10e9) > 60000); n++

  // ---- no desktop app (browser, phone apps, the self-test): saved as soon as it is asked for, as always
  {
    reset(); delete globalThis.keylightNative
    const r = await R.saveFiles(STEM, files())
    eq(r, { ok: true, failed: [], reasons: {}, timedOut: false }); eq(downloads, [STEM + '.mp4', STEM + '.json'])
    globalThis.keylightNative = {}   // a bridge without takes counts as none
    reset()
    eq((await R.saveFiles(STEM, files())).ok, true); eq(downloads.length, 2)
    delete globalThis.keylightNative
  }

  // ---- desktop: the listener is attached before the downloads; both completed => ok
  {
    reset(); native()
    const p = R.saveFiles(STEM, files())
    eq(order, ['listen', 'download:' + STEM + '.mp4', 'download:' + STEM + '.json'], 'listening before the first download')
    // an answer for another take, a repeat and an unknown ext are ignored
    emit({ stem: 'keylight-take-20990101-000000', ext: 'mp4', state: 'failed' })
    emit({ stem: STEM, ext: 'wav', state: 'failed' })
    emit({ stem: STEM, ext: 'json', state: 'completed', bytes: 2 })
    let settled = false; p.then(() => { settled = true }); await tick()
    eq(settled, false, 'still waiting for the video')
    emit({ stem: STEM, ext: 'mp4', state: 'completed', bytes: 5 })
    eq(await p, { ok: true, failed: [], reasons: {}, timedOut: false })
    eq(listeners.length, 0, 'the listener is removed')
  }

  // ---- one file failed: reported by extension with the reason
  {
    reset(); native()
    const p = R.saveFiles(STEM, files())
    emit({ stem: STEM, ext: 'mp4', state: 'failed', reason: 'interrupted' })
    emit({ stem: STEM, ext: 'json', state: 'completed' })
    eq(await p, { ok: false, failed: ['mp4'], reasons: { mp4: 'interrupted' }, timedOut: false })
  }

  // ---- no answer in time: failed as a timeout, and the late answer is ignored
  {
    reset(); native()
    const p = R.saveFiles(STEM, files(), { timeoutMs: 25 })
    emit({ stem: STEM, ext: 'json', state: 'completed' })
    const r = await p
    eq(r, { ok: false, failed: ['mp4'], reasons: { mp4: 'timeout' }, timedOut: true })
    emit({ stem: STEM, ext: 'mp4', state: 'completed' })   // too late, nobody is listening
    eq(listeners.length, 0)
  }

  // ---- a stopTake result: whenSaved, then a retry that downloads only the failed file under the same name
  {
    reset(); native()
    const result = { stem: STEM }
    R.trackSave(result, files())
    eq(order[0], 'listen')
    eq(downloads, [STEM + '.mp4', STEM + '.json'])
    emit({ stem: STEM, ext: 'json', state: 'completed' })
    emit({ stem: STEM, ext: 'mp4', state: 'failed', reason: 'size' })
    eq((await result.whenSaved()).failed, ['mp4']); eq(result.failed, ['mp4'])
    reset()
    const again = R.retrySave(result)
    eq(order, ['listen', 'download:' + STEM + '.mp4'], 'the retry listens first, and downloads only the file that failed')
    emit({ stem: STEM, ext: 'mp4', state: 'failed', reason: 'empty' })
    eq((await again).failed, ['mp4']); eq((await result.whenSaved()).ok, false, 'whenSaved is the latest attempt')
    reset()
    const third = R.retrySave(result)
    emit({ stem: STEM, ext: 'mp4', state: 'completed' })
    const done = await third
    eq({ ok: done.ok, failed: done.failed }, { ok: true, failed: [] }); eq(result.failed, [])
    eq(downloads, [STEM + '.mp4'])
    reset()
    eq((await R.retrySave(result)).ok, true, 'nothing left to retry'); eq(downloads, [])
    eq((await R.retrySave(null)).ok, true); eq((await R.retrySave({})).ok, true)
  }
  console.log(`take saving: ${n} checks pass`)
}

main().catch((e) => { console.error(e); process.exit(1) })
