const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const net = require('node:net')
const { spawn, execFile } = require('node:child_process')
const { setTimeout: sleep } = require('node:timers/promises')
const { bindExternalNavigation } = require('./renderer/external-links.cjs')
const { collectUsb, createProbeHandler, createCachedCollect } = require('./renderer/usb-probe.cjs')
const { helperPath, createAirwaveBridge, collectDiagnostics } = require('./renderer/airwave-bridge.cjs')
const { createBlocksdSupervisor } = require('./renderer/blocksd-supervisor.cjs')
const appScheme = require('./renderer/app-scheme.cjs')
const { migrationPlan, MARKER_FILE } = require('./renderer/origin-migration.cjs')
const { createMaintenance } = require('./renderer/maintenance-host.cjs')

// Under plain Node (scripts/test-watchdog.js) this file only lends out the blocksd
// watchdog for testing: Electron, and with it the app, loads only under Electron.
const { app, BrowserWindow, session, nativeTheme, screen, shell, ipcMain, protocol, dialog } = process.versions.electron ? require('electron') : {}

const ROOT = path.join(__dirname, 'renderer')
// A tester build names itself in package.json ("keylightBuild": { title, profile, port }) and
// then keeps its own profile folder (so its progress and settings) and window title apart
// from the normal app; its port is the old page address its saved data is moved from
// (renderer/origin-migration.cjs). Normal builds have no such field.
const BUILD = (() => { try { return require('./package.json').keylightBuild || null } catch (_e) { return null } })()
// Keylight runs on macOS and Windows. The few things that differ (blocksd, the window
// frame) check this; everything else is the same code on both.
const IS_WIN = process.platform === 'win32'

// App file log — needed because a Finder-launched app has nowhere to print.
// It lives in the profile folder (test profiles keep their own). Past 5 MB it
// starts over, keeping the last 1 MB of the old one as app.log.old.
let LOG_FILE = null
const LOG_MAX = 5 * 1024 * 1024
let logBytes = 0
function rotateLog() {
  const size = fs.statSync(LOG_FILE).size
  const keep = Math.min(size, 1024 * 1024)
  const buf = Buffer.alloc(keep)
  const fd = fs.openSync(LOG_FILE, 'r')
  try { fs.readSync(fd, buf, 0, keep, size - keep) } finally { fs.closeSync(fd) }
  fs.writeFileSync(LOG_FILE + '.old', buf)
  fs.writeFileSync(LOG_FILE, '')
}
function openLog(dir) {
  LOG_FILE = path.join(dir, 'app.log')
  try {
    fs.mkdirSync(dir, { recursive: true })
    if (fs.existsSync(LOG_FILE)) {
      if (fs.statSync(LOG_FILE).size > LOG_MAX) rotateLog()
      logBytes = fs.statSync(LOG_FILE).size
    }
  } catch (_e) {}
}
function log(...args) {
  const line = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')
  if (LOG_FILE) {
    try {
      const text = `[${new Date().toISOString()}] ${line}\n`
      logBytes += text.length
      if (logBytes > LOG_MAX) { rotateLog(); logBytes = text.length }
      fs.appendFileSync(LOG_FILE, text)
    } catch (_e) {}
  }
  // stdout can be a closed pipe (started from a terminal that went away): writing
  // to it then throws EPIPE, which must not be logged again or it loops forever
  try { console.log(line) } catch (_e) {}
}

// The page is served at keylight://app (renderer/app-scheme.cjs), an address that never
// changes. Up to 0.3.0 it was http://127.0.0.1:47821 (a tester build: its own port), which
// moved to a random port, and so showed empty storage, whenever 47821 was taken. Saved
// data still at that old address is moved across once (renderer/maintenance-host.cjs);
// the old address is then only ever bound for that move.

// ---- blocksd ------------------------------------------------------------------
// Optional blocksd supervision for diagnosis on macOS and Linux (KEYLIGHT_BLOCKSD=1).

const BLOCKSD = path.join(os.homedir(), '.local/bin/blocksd' + (IS_WIN ? '.exe' : ''))
let daemonWindow = null   // the page that gets the daemon's status
let mainWindow = null     // the app's window (hidden maintenance helpers are never it)
const sendDaemonStatus = (st) => { if (daemonWindow && !daemonWindow.isDestroyed()) daemonWindow.webContents.send('daemon:status', st) }
const LED_PORT = 9010
const LED_WS_URL = `ws://127.0.0.1:${LED_PORT}/ws`

// Every 20 s ask blocksd what it sees. Once it has listed no device for a minute
// while macOS still shows the keyboard on USB, restart it, at most once every
// 3 minutes. A daemon that is not running at all is started straight away.
const WATCHDOG = { everyMs: 20000, missingMs: 60000, restartGapMs: 180000, replyMs: 5000 }
// How the keyboard shows up in `ioreg -p IOUSB`; the Piano M reports as LUMI Keys.
const USB_KEYBOARD = /LUMI Keys|\bPiano M\b/

// Number of devices in a blocksd discover reply (0 for anything unreadable).
// The uids are 64-bit and lose precision in JSON.parse, which is fine for counting.
function countDiscoveredDevices(text) {
  try {
    const msg = JSON.parse(text)
    return msg && msg.type === 'discover_response' && Array.isArray(msg.devices) ? msg.devices.length : 0
  } catch (_e) { return 0 }
}

function keyboardOnUsb(ioregText) {
  return USB_KEYBOARD.test(String(ioregText || ''))
}

// The watchdog's decisions, with all I/O passed in so scripts/test-watchdog.js can
// drive it with fake replies and a fake clock. probe() resolves to blocksd's
// discover reply text, or null when nothing answered; portOpen() then tells a
// stopped daemon (start it) from a hung one (counts as listing nothing).
function createLedWatchdog({ probe, portOpen, readUsb, start, restart, now, log }) {
  let missingSince = null     // since when blocksd has listed nothing while the keyboard is on USB
  let lastStart = -Infinity   // starts of a stopped daemon and restarts of a running one are
  let lastRestart = -Infinity // each limited to one per 3 minutes, so neither can loop
  let state = ''
  // log on changes only, so a steady state is one line in app.log, not one per check
  const enter = (next, message) => {
    if (next !== state) log('[watchdog] ' + message)
    state = next
    return next
  }

  async function tick() {
    const t = now()
    const reply = await probe()
    if (reply === null && !(await portOpen())) {
      missingSince = null
      if (t - lastStart < WATCHDOG.restartGapMs) return enter('down', 'blocksd is still not running')
      lastStart = t
      enter('start', 'blocksd is not running: starting it')
      await start()
      return 'start'
    }
    const devices = reply === null ? 0 : countDiscoveredDevices(reply)
    if (devices > 0) {
      missingSince = null
      return enter('ok', `blocksd sees ${devices} device${devices === 1 ? '' : 's'}`)
    }
    if (!keyboardOnUsb(await readUsb())) {
      missingSince = null
      return enter('unplugged', 'no keyboard on USB (switched off or unplugged)')
    }
    if (missingSince === null) missingSince = t
    const missedFor = t - missingSince
    if (missedFor < WATCHDOG.missingMs) {
      return enter('missing', reply === null ? 'blocksd does not answer while the keyboard is on USB'
        : 'the keyboard is on USB but blocksd lists no device')
    }
    if (t - lastRestart < WATCHDOG.restartGapMs) {
      return enter('waiting', 'blocksd still lists no keyboard; waiting before restarting it again')
    }
    lastRestart = t
    missingSince = null
    enter('restart', `no keyboard on blocksd for ${Math.round(missedFor / 1000)} s while it is on USB: restarting blocksd`)
    await restart()
    return 'restart'
  }

  return { tick }
}

// Resolves true when something accepts connections on the port.
function portOpen(port, timeoutMs = 1000) {
  return new Promise((resolve) => {
    const sock = net.connect({ host: '127.0.0.1', port })
    const done = (open) => { sock.destroy(); resolve(open) }
    sock.setTimeout(timeoutMs, () => done(false))
    sock.once('connect', () => done(true))
    sock.once('error', () => done(false))
  })
}

// Asks blocksd which devices it sees: resolves to the discover reply's text, or
// null when nothing answers within timeoutMs. Uses the global WebSocket (Node 22+,
// so Electron 45's main process has it).
function discoverLedDevices(url, timeoutMs) {
  return new Promise((resolve) => {
    let ws = null
    let timer = null
    const finish = (text) => {
      clearTimeout(timer)
      if (ws) {
        ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null
        try { ws.close() } catch (_e) {}
        ws = null
      }
      resolve(text)
    }
    timer = setTimeout(() => finish(null), timeoutMs)
    try { ws = new WebSocket(url) } catch (_e) { finish(null); return }
    ws.onopen = () => ws.send(JSON.stringify({ type: 'discover', id: 'watchdog' }))
    ws.onmessage = (ev) => {
      const text = String(ev.data)
      if (/"type"\s*:\s*"discover_response"/.test(text)) finish(text)
    }
    ws.onerror = () => finish(null)
    ws.onclose = () => finish(null)
  })
}

function readUsbDevices() {
  return new Promise((resolve) => {
    execFile('/usr/sbin/ioreg', ['-p', 'IOUSB', '-w0'], { timeout: 5000, maxBuffer: 8 * 1024 * 1024 },
      (_err, stdout) => resolve(String(stdout || '')))
  })
}

let blocksdSupervisor = null   // the tracked daemon child (bundled in the Mac app, or a hand-installed blocksd), when we run one

// Checks blocksd now (starting it if it is not running) and then every 20 s. Test
// profiles (LUMI_USERDATA) only do the first check, so they never restart the
// daemon the real app is using; LUMI_WATCHDOG=1 or 0 forces the periodic check on or off.
// It watches the daemon's port and restarts only the child the app itself started; a blocksd found
// already running is only watched, never touched.
function startLedWatchdog(supervisor) {
  // the daemon's port can change (a retry may pick another): ask for the current one on every check
  const portNow = () => (supervisor && supervisor.port ? supervisor.port : LED_PORT)
  const watchdog = createLedWatchdog({
    probe: () => discoverLedDevices(`ws://127.0.0.1:${portNow()}/ws`, WATCHDOG.replyMs),
    portOpen: () => portOpen(portNow()),
    readUsb: readUsbDevices,
    // our own child restarts itself; the watchdog never starts or stops anything else
    // a daemon that went away (an external one quit, ours gave up): look again, which starts our own if none answers
    start: async () => {
      if (supervisor && (supervisor.external || supervisor.detail === 'failed')) { log('[watchdog] no daemon answers: looking again'); await supervisor.retry() }
      else log('[watchdog] nothing to start: ' + (supervisor ? 'the daemon is ' + supervisor.detail : 'no daemon of ours is running'))
    },
    restart: async () => {
      if (supervisor && !supervisor.external && await supervisor.restart()) return
      log('[watchdog] not restarting a blocksd the app did not start')
    },
    now: () => performance.now(),
    log
  })
  const flag = process.env.LUMI_WATCHDOG
  const periodic = flag ? flag === '1' : !process.env.LUMI_USERDATA
  const check = async () => {
    try { await watchdog.tick() } catch (e) { log('[watchdog] check failed: ' + (e && e.message)) }
    if (periodic) setTimeout(check, WATCHDOG.everyMs)
  }
  check()
}

// The daemon folder inside the packaged Mac app (scripts/package.sh puts it there), or null
function bundledBlocksd() {
  if (IS_WIN || !app || !app.isPackaged || !process.resourcesPath) return null
  const exe = path.join(process.resourcesPath, 'blocksd', 'blocksd')
  return fs.existsSync(exe) ? exe : null
}

// ---- capture --------------------------------------------------------------------

// Screenshot harness: LUMI_SHOT=/path.png captures the page LUMI_SHOT_DELAY ms
// after it loads, then quits.
async function captureShot(win, file) {
  try {
    const img = await win.webContents.capturePage()
    fs.writeFileSync(file, img.toPNG())
    log('[shot] saved ' + file)
  } catch (e) { log('[shot] failed: ' + e.message) }
}

// Body of the PNG encoder threads. nativeImage.toPNG() takes ~80 ms a frame on the
// main thread, longer than a 15 fps frame lasts, so frames arrive as raw BGRA and
// are written as RGB PNGs (frames are opaque) with fast compression here.
function pngEncoderThread() {
  const { parentPort } = require('node:worker_threads')
  const fs = require('node:fs')
  const zlib = require('node:zlib')
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length)
    out.writeUInt32BE(data.length, 0)
    out.write(type, 4, 'latin1')
    data.copy(out, 8)
    out.writeUInt32BE(zlib.crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
    return out
  }
  parentPort.on('message', ({ id, file, width, height, bgra }) => {
    try {
      const src = new Uint8Array(bgra)
      const rgb = Buffer.alloc((width * 3 + 1) * height) // each row: filter byte 0, then RGB
      for (let y = 0, s = 0, d = 0; y < height; y++) {
        d++
        for (let x = 0; x < width; x++, s += 4, d += 3) {
          rgb[d] = src[s + 2]
          rgb[d + 1] = src[s + 1]
          rgb[d + 2] = src[s]
        }
      }
      const header = Buffer.alloc(13)
      header.writeUInt32BE(width, 0)
      header.writeUInt32BE(height, 4)
      header[8] = 8 // bits per channel
      header[9] = 2 // RGB
      fs.writeFileSync(file, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rgb, { level: 1 })), chunk('IEND', Buffer.alloc(0))]))
      parentPort.postMessage({ id })
    } catch (e) { parentPort.postMessage({ id, error: e.message }) }
  })
}

function createPngEncoder(threads) {
  const { Worker } = require('node:worker_threads')
  const workers = Array.from({ length: threads }, () => new Worker(`(${pngEncoderThread})()`, { eval: true }))
  const pending = new Map()
  let nextId = 0
  for (const w of workers) {
    w.on('message', ({ id, error }) => {
      const job = pending.get(id)
      pending.delete(id)
      if (error) job.reject(new Error(error))
      else job.resolve()
    })
  }
  return {
    get backlog() { return pending.size },
    // resolves once the frame is on disk
    encode(file, image) {
      const scale = image.getScaleFactors()[0] || 1
      const { width, height } = image.getSize(scale)
      const bitmap = image.toBitmap({ scaleFactor: scale })
      if (bitmap.length !== width * height * 4) return fs.promises.writeFile(file, image.toPNG())
      const id = nextId++
      const ab = bitmap.byteOffset === 0 && bitmap.byteLength === bitmap.buffer.byteLength ? bitmap.buffer : bitmap.buffer.slice(bitmap.byteOffset, bitmap.byteOffset + bitmap.byteLength)
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        workers[id % workers.length].postMessage({ id, file, width, height, bgra: ab }, [ab])
      })
    },
    close: () => Promise.all(workers.map((w) => w.terminate()))
  }
}

// Demo-video frames: LUMI_FRAMES=<dir> saves frame-00001.png, frame-00002.png, ...
// at LUMI_FRAMES_FPS (15) for LUMI_FRAMES_SECONDS (12), then quits; scripts/record.sh
// turns them into an mp4 and a gif. Frame n is due at (n - 1) / fps seconds: when a
// capture runs late and a frame's slot has already passed (or the encoders fall
// behind), that slot repeats the previous frame, so the frames always play back in
// real time.
async function captureFrames(win, dir, fps, seconds) {
  const total = Math.max(1, Math.round(fps * seconds))
  const step = 1000 / fps
  const frame = (n) => path.join(dir, `frame-${String(n).padStart(5, '0')}.png`)
  const threads = Math.max(2, Math.min(4, os.availableParallelism() - 2))
  const encoder = createPngEncoder(threads)
  const writes = []
  const repeats = [] // [slot, frame it repeats]
  let last = 0
  let size = null
  let captureMs = 0
  try {
    fs.mkdirSync(dir, { recursive: true })
    const t0 = performance.now()
    for (let n = 1; n <= total; n++) {
      const due = t0 + (n - 1) * step
      const wait = due - performance.now()
      if (wait > 0) await sleep(wait)
      if (last && (performance.now() > due + step || encoder.backlog > threads * 3)) {
        repeats.push([n, last])
        continue
      }
      const started = performance.now()
      const img = await win.webContents.capturePage()
      size = size || img.getSize(img.getScaleFactors()[0] || 1)
      writes.push(encoder.encode(frame(n), img))
      captureMs += performance.now() - started
      last = n
    }
    await Promise.all(writes)
    for (const [n, from] of repeats) fs.copyFileSync(frame(from), frame(n))
    log(`[frames] saved ${total} frames (${size.width}x${size.height}, ${fps} fps) to ${dir}: ` +
      `${repeats.length} repeated to keep time, ${Math.round(captureMs / (total - repeats.length))} ms per capture`)
  } catch (e) {
    log('[frames] failed: ' + e.message)
  } finally {
    await encoder.close()
  }
}

// ---- takes ----------------------------------------------------------------------
// The take recorder (renderer/recorder.js) saves a take by downloading its video and
// its JSON sidecar from blob: URLs. Only downloads named like a take AND made from
// this app's own page (a blob: URL of keylight://app, renderer/app-scheme.cjs) are
// handled here: they go straight to LUMI_REC_DIR, or Movies/Keylight, with no
// dialog. Every other download is left alone.
const TAKE_FILE = /^(keylight-take-\d{8}-\d{6})\.(mp4|webm|json)$/
const BLOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function isTakeDownload(filename, url, origin = appScheme.APP_ORIGIN) {
  if (!TAKE_FILE.test(String(filename || '')) || typeof origin !== 'string' || !origin) return false
  const prefix = ('blob:' + origin + '/').toLowerCase()
  const text = String(url || '')
  return text.slice(0, prefix.length).toLowerCase() === prefix && BLOB_ID.test(text.slice(prefix.length))
}

const takeDir = () => process.env.LUMI_REC_DIR || path.join(app.getPath('videos'), 'Keylight')

// Takes: the two files of a take (video and JSON) share one name, and the page is told how each one
// ended ('take:file' { stem, ext, state: 'completed' | 'failed', bytes, reason? }), so it only says "Take saved"
// when it is true and can try a failed file again. A file that did not finish, came out empty or is not the
// size the download said it would be is deleted. A take keeps its entry (so a retry writes the same names)
// until both of its files are saved.
//
// LUMI_REC_QUIT=1 (scripts/record-clip.sh): quit once a take's video and JSON have both
// finished saving (or failed). Returns { finished(), failed(), saving(), idle(since, files, ms) }: idle
// resolves { done, failed } once `files` take files have finished since finished() read `since`, and
// none is still saving (done), or after ms; failed counts the files that failed in that time.
const MAX_TAKE_ENTRIES = 20
const takeFileSettled = (v) => v === 'completed' || v === 'failed'
function createTakeTracker({ origin, dir = takeDir, fsApi = fs, log: say = log, quitWhenDone = () => {} } = {}) {
  const takes = new Map()   // stem -> { suffix, video, json }: a take's two files keep one name; each is 'saving' | 'completed' | 'failed'
  let saving = 0, finished = 0, failed = 0
  const waiters = new Set()
  const wake = () => { for (const w of waiters) w() }
  const entryFor = (stem, folder) => {
    let entry = takes.get(stem)
    if (!entry) {
      // an older take of the same name in that folder is never overwritten
      let suffix = ''
      for (let n = 2; ['mp4', 'webm', 'json'].some((x) => fsApi.existsSync(path.join(folder, `${stem}${suffix}.${x}`))); n++) suffix = '-' + n
      entry = { suffix, video: null, json: null }
      takes.set(stem, entry)
      if (takes.size > MAX_TAKE_ENTRIES) takes.delete(takes.keys().next().value)   // a take nobody retries
    }
    return entry
  }
  return {
    // a download of this page; wc is the page that asked for it. Returns false when it is not a take.
    handle(item, wc) {
      const name = item.getFilename()
      if (!isTakeDownload(name, item.getURL(), origin)) return false
      const [, stem, ext] = name.match(TAKE_FILE)
      const folder = dir()
      const entry = entryFor(stem, folder)
      const slot = ext === 'json' ? 'json' : 'video'
      const file = path.join(folder, `${stem}${entry.suffix}.${ext}`)
      try { fsApi.mkdirSync(folder, { recursive: true }) } catch (e) { say('[take] cannot make ' + folder + ': ' + e.message) }
      item.setSavePath(file)
      entry[slot] = 'saving'
      saving++
      item.once('done', (_ev, state) => {
        let ok = state === 'completed'
        let reason = ok ? '' : String(state)
        let bytes = 0
        if (ok) {
          try { bytes = fsApi.statSync(file).size } catch (_e) { bytes = 0 }
          const total = Number(item.getTotalBytes())
          if (!(bytes > 0)) { ok = false; reason = 'empty' }
          else if (total > 0 && bytes !== total) { ok = false; reason = 'size' }   // only when the download knew its size
        }
        if (ok) say('[take] saved ' + file + ' (' + (bytes / 1e6).toFixed(2) + ' MB)')
        else {
          say('[take] failed to save ' + file + ': ' + reason)
          try { fsApi.rmSync(file, { force: true }) } catch (_e) { /* nothing left to remove */ }
          failed++
        }
        saving--
        finished++
        entry[slot] = ok ? 'completed' : 'failed'
        try { if (wc && !(wc.isDestroyed && wc.isDestroyed())) wc.send('take:file', { stem, ext, state: ok ? 'completed' : 'failed', bytes, ...(ok ? {} : { reason }) }) } catch (_e) { /* the page is gone */ }
        if (entry.video === 'completed' && entry.json === 'completed') takes.delete(stem)   // a failed file keeps its entry for a retry
        if (takeFileSettled(entry.video) && takeFileSettled(entry.json)) quitWhenDone(stem)
        wake()
      })
      return true
    },
    entries: () => new Map([...takes].map(([k, v]) => [k, { ...v }])),
    // takes with a file that failed and was not saved since
    unsaved: () => [...takes.values()].filter((e) => e.video === 'failed' || e.json === 'failed').length,
    finished: () => finished,
    failed: () => failed,
    saving: () => saving,
    idle: (since, files, ms) => new Promise((resolve) => {
      const target = since + files
      const failedAtStart = failed
      const check = () => { if (finished >= target && saving === 0) done() }
      const timer = setTimeout(() => done(), ms)
      function done() { clearTimeout(timer); waiters.delete(check); resolve({ done: finished >= target && saving === 0, failed: failed - failedAtStart }) }
      waiters.add(check)
      check()
    })
  }
}

function handleTakeDownloads(origin) {
  const tracker = createTakeTracker({
    origin,
    quitWhenDone: (stem) => {
      if (process.env.LUMI_REC_QUIT === '1') { log('[take] both files of ' + stem + ' are done: quitting (LUMI_REC_QUIT)'); setTimeout(() => app.quit(), 200) }
    }
  })
  session.defaultSession.on('will-download', (_e, item, wc) => { tracker.handle(item, wc) })
  return tracker
}

// A take still recording when the window closes (Cmd+Q, the close button) is saved
// before the app goes: the page stops it and downloads it (window.keylightSaveTake,
// renderer/app.js) and the close waits until the files are saved. A page that does not say
// within 2 s whether it has a take is closed anyway. If a take still could not be saved the
// player is asked whether to quit anyway; Stay keeps the window open and closing works again later.
function saveTakeOnClose(win, takes) {
  const page = async (code, ms, fallback) => {
    try { return await Promise.race([win.webContents.executeJavaScript(code, true), sleep(ms).then(() => fallback)]) } catch (_e) { return fallback }
  }
  const confirmQuit = async () => {
    try {
      const { response } = await dialog.showMessageBox(win, {
        type: 'warning', buttons: ['Quit', 'Stay'], defaultId: 1, cancelId: 1,
        message: 'A take could not be saved. Quit anyway?',
        detail: 'Stay to try saving it again.'
      })
      return response === 0
    } catch (_e) { return false }
  }
  win.on('close', createCloseHandler({ page, takes, confirmQuit, quit: () => app.quit() }))
}

// page(code, ms, fallback) runs code in the page; confirmQuit() resolves true to quit. Returns the 'close' handler.
function createCloseHandler({ page, takes, confirmQuit, quit, log: say = log }) {
  let asked = false
  let allowClose = false
  const busyCode = 'typeof window.keylightTakeBusy === "function" && window.keylightTakeBusy()'
  return function onClose(e) {
    if (allowClose) return null
    e.preventDefault()
    if (asked) return null
    asked = true
    const since = takes.finished()
    return (async () => {
      try {
        if (await page(busyCode, 2000, false)) {
          say('[take] the window is closing: saving the take first')
          const files = await page('window.keylightSaveTake()', 300000, 0)
          // keylightSaveTake has already waited for each file's own result (take:file); only downloads still writing are waited for here
          if (takes.saving() > 0) {
            const r = await takes.idle(since, 0, 60000)
            if (!(r === true || !!(r && r.done))) say('[take] gave up waiting for the take to save')
          }
          // Is a take still unsaved? The page is asked every time: it knows whether it still holds one (a saved or discarded take is not
          // asked about), whatever the download counts say (a file that never started a download is not counted as failed here).
          if (await page(busyCode, 2000, false)) {
            say('[take] the take could not be saved: asking whether to quit')
            if (!(await confirmQuit())) { asked = false; return false }   // Stay: closing asks again next time
          }
        } else if (takes.saving() > 0) {
          say('[take] the window is closing: letting the last take finish saving')
          await takes.idle(since, 0, 60000)
        }
      } catch (error) {
        say('[take] close handling failed: ' + (error && error.message))
      }
      allowClose = true
      quit()
      return true
    })()
  }
}

function numberEnv(name, fallback, min, max) {
  const v = Number(process.env[name])
  return Number.isFinite(v) && v > 0 ? Math.min(max, Math.max(min, v)) : fallback
}

// Piano cover model files (Music2MIDI as ONNX): tools/music2midi/.cache/onnx in a checkout, the app's resources folder when
// packaged (scripts/package.sh, scripts/package-win.js). KEYLIGHT_COVER_MODELS points a run somewhere else.
function coverModelRoot() {
  // a packaged release serves its own models only; the override is for development and the self-test
  if (process.env.KEYLIGHT_COVER_MODELS && !app.isPackaged) return process.env.KEYLIGHT_COVER_MODELS
  return app.isPackaged ? path.join(process.resourcesPath, 'music2midi-models') : path.join(__dirname, 'tools', 'music2midi', '.cache', 'onnx')
}

// ---- app ------------------------------------------------------------------------

function startApp() {
  // Progress lives in ~/Library/Application Support/lumi-app (%APPDATA%\lumi-app on
  // Windows), the folder the app has always used, whatever the product or bundle is
  // called, so it survives renames and rebuilt bundles. LUMI_USERDATA gives
  // screenshot/test runs their own profile (and their own single-instance lock) so
  // they can run beside the real app.
  let profileError = null
  try { app.setPath('userData', process.env.LUMI_USERDATA || path.join(app.getPath('appData'), BUILD?.profile || 'lumi-app')) } catch (e) { profileError = e }
  openLog(app.getPath('userData'))
  log('--- app start pid=' + process.pid + ' version=' + app.getVersion() + ' packaged=' + app.isPackaged)
  if (profileError) log('could not use the profile folder, using ' + app.getPath('userData') + ': ' + profileError.message)
  process.stdout.on('error', () => {})
  process.on('uncaughtException', (e) => { if (e && e.code !== 'EPIPE') log('UNCAUGHT ' + (e && e.stack || e)) })

  // One instance only: a second click focuses the existing window instead of
  // spawning a rival renderer that fights over the LED daemon.
  if (!app.requestSingleInstanceLock()) { app.quit(); return }
  app.on('second-instance', () => {
    // the app's own window, never a hidden maintenance helper
    const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
    if (win) { if (win.isMinimized()) win.restore(); if (IS_WIN) win.show(); win.focus() }
  })
  // keylight://app must be known before the app is ready (renderer/app-scheme.cjs)
  protocol.registerSchemesAsPrivileged([{ scheme: appScheme.SCHEME, privileges: appScheme.PRIVILEGES }])
  // Headless Ozone otherwise starts with a 1 x 1 display and clamps the test window to it.
  if (process.env.LUMI_SELFTEST && app.commandLine.getSwitchValue('ozone-platform') === 'headless' && !app.commandLine.hasSwitch('screen-info')) {
    app.commandLine.appendSwitch('screen-info', '{1280x820}')
  }
  app.whenReady().then(openWindow)
  // The daemon in the app goes down with it: wait (up to ~2 s) for it to exit, then quit for real.
  // app.exit() paths (self-test, errors) skip before-quit, so 'exit' signals it too.
  let daemonStopped = false
  app.on('before-quit', (event) => {
    if (!blocksdSupervisor || daemonStopped) return
    daemonStopped = true
    event.preventDefault()
    blocksdSupervisor.stop().catch(() => {}).finally(() => app.quit())
  })
  process.on('exit', () => { if (blocksdSupervisor) blocksdSupervisor.stopNow() })
}

// Windows: Electron's default menu bar (File, Edit, View…) hides until Alt is pressed,
// the title bar is dark like the page, and the window fits a small screen (1280x820 is
// taller than a 1080p screen at 150% scaling). Test runs keep off the taskbar.
function windowsWindowOptions(quiet) {
  nativeTheme.themeSource = 'dark'
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  return { width: Math.min(1280, width), height: Math.min(820, height), autoHideMenuBar: true, skipTaskbar: quiet }
}

// LUMI_SELFTEST_QUIT=1 (scripts/selftest.js, CI): the self-test leaves the app running,
// so quit when it reports: exit code 0 after SELFTEST done, 1 when it threw (SELFTEST
// FAIL …) or any check printed a FAIL line, and 2 when it has not finished after
// LUMI_SELFTEST_TIMEOUT seconds (default 300).
function watchSelfTest() {
  if (process.env.LUMI_SELFTEST_QUIT !== '1') return () => {}
  let failed = 0
  let quitting = false
  const quit = (code, why) => {
    if (quitting) return
    quitting = true
    log('[selftest] ' + why + ': quitting with exit code ' + code + ' (LUMI_SELFTEST_QUIT)')
    setTimeout(() => app.exit(code), 300)
  }
  const limit = numberEnv('LUMI_SELFTEST_TIMEOUT', 300, 10, 3600)
  setTimeout(() => quit(2, 'no SELFTEST done after ' + limit + ' s'), limit * 1000).unref()
  return (text) => {
    if (!/^SELFTEST /.test(text)) return
    if (/\bFAIL\b/.test(text)) failed++
    if (text.startsWith('SELFTEST FAIL')) quit(1, 'the self-test failed')
    else if (text === 'SELFTEST done') quit(failed ? 1 : 0, failed ? 'done, with ' + failed + ' FAIL line' + (failed === 1 ? '' : 's') : 'done')
  }
}

async function openWindow() {
  // The app lights the keys over MIDI by default. The page still checks for an external
  // blocksd on port 9010. LUMI_NO_KEYBOARD runs (tests, clips) skip both.
  let daemonQuery = ''
  if (!IS_WIN && process.env.LUMI_NO_KEYBOARD !== '1' && process.env.KEYLIGHT_BLOCKSD === '1') {
    const bundled = bundledBlocksd()
    if (bundled || fs.existsSync(BLOCKSD)) {
      blocksdSupervisor = createBlocksdSupervisor({ spawn, executable: bundled || BLOCKSD, log,
        ...(bundled ? { configDir: app.getPath('userData'), pidFile: path.join(app.getPath('userData'), 'blocksd.pid') } : { fixedPort: LED_PORT }),
        env: { PATH: process.env.PATH || '/usr/bin:/bin', HOME: os.homedir(), LANG: 'en_US.UTF-8' },
        onState: (st) => sendDaemonStatus(st) })
      const started = await blocksdSupervisor.start()
      daemonQuery = `daemonExpected=1&daemonStart=${blocksdSupervisor.state}`
      if (bundled) daemonQuery += '&bundledDaemon=1'
      if (started.mode === 'bundled') daemonQuery += `&daemonPort=${started.port}`
      startLedWatchdog(blocksdSupervisor)
    } else log('[daemon] blocksd is not installed at ' + BLOCKSD)
  }
  const { Readable } = require('node:stream')
  protocol.handle(appScheme.SCHEME, appScheme.createAppHandler({ root: ROOT, Readable, modelRoot: coverModelRoot() }))
  // Web MIDI + SysEx, the camera (hand tracking) and the rest are granted to this app's
  // own page only, never to another origin
  const own = appScheme.isAppUrl
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    cb(appScheme.permissionAllowed(permission, details?.requestingUrl ?? wc?.getURL(), details))
  })
  session.defaultSession.setPermissionCheckHandler((_wc, permission, origin, details) => {
    return appScheme.permissionAllowed(permission, origin, details, { check: true })
  })
  const takes = handleTakeDownloads(appScheme.APP_ORIGIN)
  // Test, screenshot and self-test runs must not take the screen from whatever the
  // user is doing (a game, say): no Dock icon, and the window is shown invisible and
  // without activating the app. capturePage still sees the page at full opacity.
  const QUIET = !!(process.env.LUMI_SHOT || process.env.LUMI_FRAMES || process.env.LUMI_SELFTEST || process.env.LUMI_USERDATA)
  if (QUIET && app.dock) app.dock.hide()
  // Keep the compositor active on Ozone's virtual display.
  const headlessSelfTest = !!process.env.LUMI_SELFTEST && app.commandLine.getSwitchValue('ozone-platform') === 'headless'
  const win = new BrowserWindow({
    width: 1280, height: 820, backgroundColor: '#0a0b0f',
    title: BUILD?.title || 'Keylight',
    show: !QUIET || headlessSelfTest,
    ...(IS_WIN ? windowsWindowOptions(QUIET) : {}),
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false,
      preload: path.join(ROOT, 'preload.cjs') }
  })
  bindExternalNavigation(win.webContents, {
    isOwn: own,
    open: (url) => shell.openExternal(url).catch((error) => log('[browser] could not open link: ' + error.message))
  })
  saveTakeOnClose(win, takes)
  daemonWindow = mainWindow = win
  ipcMain.handle('daemon:status', (event) => (own(event.senderFrame?.url) ? (blocksdSupervisor ? blocksdSupervisor.status() : { state: 'none', port: null, reason: '' }) : null))
  // "Try again" on the setup/settings: look for an external daemon again, else start our own
  ipcMain.handle('daemon:retry', async (event) => {
    if (!own(event.senderFrame?.url) || !blocksdSupervisor) return null
    await blocksdSupervisor.retry()
    return blocksdSupervisor.status()
  })
  // Experimental Airwave source: the page may start Keylight's own helper process, only when
  // the person presses Connect, and only the page of this app may ask.
  // the helper gets a minimal environment: the KEYLIGHT_* test overrides and what loading a library needs
  const helperEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('KEYLIGHT_') || ['PATH', 'SystemRoot', 'ProgramFiles'].includes(k)))
  const airwave = createAirwaveBridge({ spawn, log, env: helperEnv,
    findHelper: () => helperPath({ root: __dirname, resourcesPath: process.resourcesPath, packaged: app.isPackaged, exists: fs.existsSync }),
    send: (message) => { if (!win.isDestroyed()) win.webContents.send('airwave:message', message) } })
  ipcMain.handle('airwave:start', (event) => (own(event.senderFrame?.url) ? airwave.start() : { ok: false, reason: 'refused' }))
  ipcMain.handle('airwave:stop', (event) => { if (own(event.senderFrame?.url)) airwave.stop(); return { ok: true } })
  // Why no camera is listed: read-only driver-extension, process-name and install-folder probes, only when the report is exported
  ipcMain.handle('airwave:diagnostics', (event) => (own(event.senderFrame?.url) ? collectDiagnostics({ execFile, fs, release: os.release(), user: os.userInfo().username }) : null))
  // "Support my device": USB descriptors without serials or locations, only when the person opens the step
  ipcMain.handle('device:usb', createProbeHandler({ own, collect: createCachedCollect(() => collectUsb({ spawn })) }))
  win.on('closed', () => { airwave.stop(); ipcMain.removeHandler('airwave:start'); ipcMain.removeHandler('airwave:stop'); ipcMain.removeHandler('airwave:diagnostics'); ipcMain.removeHandler('device:usb') })
  if (QUIET) {
    if (!headlessSelfTest) {
      win.setOpacity(0)
      win.once('ready-to-show', () => win.showInactive())
    }
    // and silent, unless a run asks for sound (LUMI_SOUND=1)
    if (!process.env.LUMI_SOUND) win.webContents.setAudioMuted(true)
    log('[quiet] ' + (headlessSelfTest ? 'virtual window' : 'hidden window') + ', sound ' + (win.webContents.isAudioMuted() ? 'muted' : 'on (LUMI_SOUND)'))
  }
  let query = process.env.LUMI_SELFTEST ? '?selftest=1' : ''
  if (process.env.LUMI_QUERY) query = '?' + process.env.LUMI_QUERY
  if (process.env.LUMI_NO_KEYBOARD === '1') query += (query ? '&' : '?') + 'nokb=1'
  query += (query ? '&' : '?') + 'appVersion=' + encodeURIComponent(app.getVersion())
  if (daemonQuery) query += '&' + daemonQuery

  // Saved data still at the old page address moves across before the page (which reads its
  // settings and course progress as it loads) is opened. The window exists by now, so the
  // hidden helper closing never leaves the app without a window.
  const profileDir = app.getPath('userData')
  const maintenance = createMaintenance({ BrowserWindow, ipcMain, session: session.defaultSession, root: ROOT, profileDir, appOrigin: appScheme.APP_ORIGIN, log })
  let markerText = ''
  try { markerText = fs.readFileSync(path.join(profileDir, MARKER_FILE), 'utf8') } catch (_e) {}
  const move = migrationPlan({ env: process.env, buildPort: BUILD?.port, markerText })
  if (move.attempt) await maintenance.migrate(move).catch((e) => log('[migrate] failed: ' + ((e && e.message) || e)))
  else if (move.reason !== 'already moved') log('[migrate] not moving saved data: ' + move.reason)
  if (win.isDestroyed()) return
  win.loadURL(`${appScheme.APP_ORIGIN}/index.html${query}`)

  // An automatic backup (at most one a day, the last three kept) a little after the page
  // is up, then looked at again every 6 hours for an app left open across days. Self-test,
  // screenshot and video runs skip it unless LUMI_BACKUP=1; LUMI_BACKUP=0 turns it off.
  const backupFlag = process.env.LUMI_BACKUP
  if (backupFlag ? backupFlag === '1' : !(process.env.LUMI_SELFTEST || process.env.LUMI_SHOT || process.env.LUMI_FRAMES)) {
    let backingUp = false
    const backupNow = () => {
      if (win.isDestroyed() || backingUp) return
      backingUp = true
      maintenance.backup().catch((e) => log('[backup] failed: ' + ((e && e.message) || e))).finally(() => { backingUp = false })
    }
    win.webContents.once('did-finish-load', () => {
      setTimeout(backupNow, numberEnv('LUMI_BACKUP_DELAY', 20, 1, 3600) * 1000)
      const every = setInterval(backupNow, 6 * 3600 * 1000)
      win.once('closed', () => clearInterval(every))
    })
  }

  const framesDir = process.env.LUMI_FRAMES
  const shotFile = process.env.LUMI_SHOT
  if (framesDir || shotFile) {
    win.webContents.once('did-finish-load', async () => {
      await sleep(Number(process.env.LUMI_SHOT_DELAY || 3000))
      if (framesDir) {
        await captureFrames(win, framesDir, numberEnv('LUMI_FRAMES_FPS', 15, 1, 60), numberEnv('LUMI_FRAMES_SECONDS', 12, 0.1, 600))
      } else {
        await captureShot(win, shotFile)
      }
      app.quit()
    })
  }
  // Electron 35+ puts the text on the event; older ones passed it as an argument
  const selfTest = watchSelfTest()
  win.webContents.on('console-message', (e, _level, message) => {
    const text = e && e.message !== undefined ? e.message : message
    log('[renderer] ' + text)
    selfTest(String(text))
  })
}

module.exports = { WATCHDOG, createLedWatchdog, countDiscoveredDevices, keyboardOnUsb, discoverLedDevices, portOpen, isTakeDownload, createTakeTracker, createCloseHandler }

if (app) startApp()
