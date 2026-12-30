const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const vm = require('node:vm')

const read = (file) => readFileSync(join(__dirname, '..', file), 'utf8')
const cut = (source, from, to) => {
  const start = source.indexOf(from)
  const end = source.indexOf(to, start + from.length)
  assert.ok(start >= 0 && end > start, from)
  return source.slice(start, end)
}
const turn = () => new Promise((resolve) => setImmediate(resolve))
const deferred = () => {
  let resolve, reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

test('Airwave QA reports a failed launch promptly and removes its isolated profile and fake sensor files', () => {
  const { spawnSync } = require('node:child_process')
  const { mkdtempSync, readdirSync, rmSync } = require('node:fs')
  const root = mkdtempSync(join(require('node:os').tmpdir(), 'qa shutdown-'))
  try {
    const result = spawnSync(process.execPath, [join(__dirname, 'qa-airwave-ui.js'), join(root, 'shots')], {
      env: { ...process.env, TMPDIR: root, TMP: root, TEMP: root, QA_APP: join(root, 'missing-test-app') },
      encoding: 'utf8', timeout: 8000
    })
    assert.ifError(result.error)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /ENOENT/)
    assert.deepEqual(readdirSync(root), ['shots'])
  } finally { rmSync(root, { force: true, recursive: true }) }
})

test('a late close from a cancelled song retry cannot dismiss the next confirmation or steal its focus', async () => {
  const dlg = new EventTarget()
  const pending = [], focused = [], warnings = []
  const focusable = id => ({ focus() { focused.push(id) } })
  const controls = { confirmDialog: dlg, confirmTitle: {}, confirmText: {},
    confirmOk: focusable('ok'), confirmCancel: focusable('cancel') }
  const opener = { ...focusable('opener'), isConnected: true, getClientRects: () => [{}] }
  const document = { activeElement: opener, querySelector: () => dlg.open ? dlg : null }
  dlg.showModal = () => { assert.ok(!dlg.open); dlg.open = true }
  dlg.close = () => { dlg.open = false; pending.push(() => dlg.dispatchEvent(new Event('close'))) }
  const retry = new AbortController()
  const ask = vm.runInNewContext(cut(read('renderer/app.js'), 'function askConfirm(', '// What to try when no keyboard') + '\naskConfirm', {
    ...require('./renderer-copy.cjs'),
    document, screen: 'search', $: id => controls[id],
    songRequests: { cancel: () => retry.abort() },
    haptic: warning => warnings.push(warning), status() {},
    restoreScreenFocus(entry) { focused.push(entry.screen) }
  })
  const failed = ask('Open failed', 'Try again', 'Retry', false, retry.signal)
  assert.deepEqual(focused, ['ok'])
  const deleting = ask('Remove song?', 'This removes it.', 'Remove')
  assert.equal(await failed, false)
  assert.deepEqual(focused, ['ok', 'cancel'])
  assert.deepEqual(warnings, ['warning'])
  pending.shift()()
  assert.ok(dlg.open)
  assert.equal(controls.confirmOk.textContent, 'Remove')
  assert.equal(await ask('Another request', 'Ignored'), false)
  controls.confirmOk.onclick()
  assert.equal(await deleting, true)
  assert.equal(focused.at(-1), 'opener')
  assert.equal(controls.confirmCancel.onclick, null)
  opener.isConnected = false
  const closing = ask('Delete?', 'Details')
  pending.shift()()
  assert.ok(dlg.open)
  dlg.close() // Escape
  pending.shift()()
  assert.equal(await closing, false)
  assert.equal(focused.at(-1), 'search')
  assert.equal(await ask('Failed', '', 'Retry', false, retry.signal), false)
  assert.equal(pending.length, 0)
  assert.equal(dlg.open, false)
})

test('repeated Electron closes wait for the renderer save and download', async () => {
  const busy = deferred(), save = deferred(), download = deferred()
  const win = new EventEmitter()
  const count = { requests: 0, waits: 0, quits: 0 }
  let closeAllowed
  const close = () => {
    let prevented = false
    win.emit('close', { preventDefault() { prevented = true } })
    return !prevented
  }
  // the page is asked: is a take busy, save it, and (after the downloads) does it still hold an unsaved take
  win.webContents = { executeJavaScript: () => { const n = ++count.requests; return n === 1 ? busy.promise : n === 2 ? save.promise : Promise.resolve(false) } }
  const ctx = {
    app: { quit() { count.quits++; closeAllowed = close() } },
    win, takes: { finished: () => 2, saving: () => 1, idle: (since, files) => {
      // keylightSaveTake already waited for each file's own result: only the downloads still writing are waited for
      assert.equal(since, 2)
      assert.equal(files, 0)
      count.waits++
      return download.promise
    } },
    log() {}, sleep: () => new Promise(() => {})
  }
  vm.runInNewContext(cut(read('main.js'), 'function saveTakeOnClose(', 'function numberEnv(') + 'saveTakeOnClose(win, takes)', ctx)
  assert.equal(close(), false)
  assert.equal(close(), false)
  busy.resolve(true)
  await turn()
  assert.equal(close(), false)
  save.resolve(2)
  await turn()
  assert.equal(close(), false)
  assert.deepEqual(count, { requests: 2, waits: 1, quits: 0 })
  download.resolve(true)
  await turn()
  await turn()
  assert.equal(count.requests, 3, 'the page is asked once more whether a take is still unsaved')
  assert.equal(count.quits, 1)
  assert.equal(closeAllowed, true)
})

test('Bluetooth success cannot override a newer card or another Connect tap', async () => {
  const app = read('renderer/app.js')
  const inFlight = new Map()
  const settings = { kbChoice: 'roli' }
  const ble = {
    since: new Map(), devices: [{ id: 'party', name: 'PartyKeys' }, { id: 'lumi', name: 'LUMI' }],
    api: { bleConnect(id) { const reply = deferred(); inFlight.set(id, reply); return reply.promise } }
  }
  const ctx = {
    ble, settings, midi: null, setup: { open: false }, performance: { now: () => 1 },
    profileById: (id) => ({ id }), normalizeChoice: (id) => id, isPartyPort: (port) => port.name === 'PartyKeys',
    saveSettings() {}, syncKeyboardChoice() {}, haptic() {}, renderSetup() {}, console: { log() {} }
  }
  vm.createContext(ctx)
  const run = (src) => vm.runInContext(src, ctx)
  run(cut(app, 'let keyboardSelectionGeneration', '\n') + '\n' +
    cut(app, 'function bleConnectTo(', '// Flash one keyboard') +
    cut(app, 'function chooseKeyboard(', '// Settings > Your keyboard'))
  run("bleConnectTo('party')")
  await turn()
  ble.since.clear()               // a connected-device event can clear the spinner before the reply
  run("chooseKeyboard('screen')")
  inFlight.get('party').resolve(true)
  await turn()
  assert.equal(settings.kbChoice, 'screen')
  run("bleConnectTo('party'); bleConnectTo('lumi')")
  await turn()
  inFlight.get('lumi').resolve(true)
  inFlight.get('party').resolve(true)
  await turn()
  assert.equal(settings.kbChoice, 'screen', 'the older PartyKeys success is ignored')
  run("bleConnectTo('party')")
  await turn()
  ble.since.clear()
  inFlight.get('party').resolve(true)
  await turn()
  assert.equal(settings.kbChoice, 'partykeys', 'the current success still sets the choice')
})

test('timed finish judges a skipped tail note inside its late window', async () => {
  const { Player } = await import('../renderer/player.js')
  const ctx = { currentTime: 0 }
  const judgements = []
  let results
  const player = new Player({ getCtx: () => ctx, onJudgement: (j) => judgements.push(j.kind), onFinish: (s) => { results = s } })
  player.load({
    notes: [{ pitch: 60, start: 0, dur: 0.8, hand: 'right' }, { pitch: 61, start: 0.95, dur: 0.05, hand: 'left' }],
    tempo: 120, duration: 1
  }, 48)
  player.play({ countIn: false })
  assert.equal(player.noteOn(60).kind, 'perfect')
  ctx.currentTime = 1
  player.tick()
  assert.equal(results.missed, 1)
  assert.equal(results.overallAccuracy, 0.5)
  assert.equal(results.starRating, 1)
  assert.deepEqual(judgements, ['perfect', 'missed'])
})

test('the import decoder drains cancelled work before starting the next file', async () => {
  const { decodeFileAudio } = await import('../renderer/importer.js')
  const decodes = []
  const ctx = { decodeAudioData() { const work = deferred(); decodes.push(work); return work.promise } }
  const file = { name: 'a.wav', arrayBuffer: async () => new ArrayBuffer(2) }
  const abort = new AbortController()
  const before = assert.rejects(decodeFileAudio(ctx, file, abort.signal), { name: 'AbortError' })
  await turn()
  abort.abort()
  const waiting = new AbortController()
  const dropped = assert.rejects(decodeFileAudio(ctx, file, waiting.signal), { name: 'AbortError' })
  waiting.abort()
  const after = decodeFileAudio(ctx, file)
  await dropped
  await turn()
  assert.equal(decodes.length, 1)
  decodes[0].resolve({ duration: 1 })
  await before
  assert.equal(decodes.length, 2)
  decodes[1].resolve({ duration: 2 })
  assert.deepEqual(await after, { duration: 2 })
})

test('audio output skips stale enumeration and never overlaps native sink changes', async () => {
  const source = cut(read('renderer/audio.js'), "let preferredSink = ''", 'function watchOutputs()')
  const enumerations = [], changes = []
  const ctx = {
    sinkId: '', baseLatency: 0,
    async setSinkId(id) { const work = deferred(); changes.push({ id, work }); await work.promise; this.sinkId = id }
  }
  const setOutput = vm.runInNewContext(source.replace('export async ', 'async ') + 'setOutput', {
    ctx, initAudio() {}, console: { log() {} },
    listOutputs: () => { const work = deferred(); enumerations.push(work); return work.promise }
  })
  const selectA = setOutput('a')
  await turn()
  const selectB = setOutput('b')
  enumerations[0].resolve([{ id: 'a' }])
  await turn()
  assert.equal(changes.length, 0)
  assert.equal(await selectA, false)
  enumerations[1].resolve([{ id: 'b' }])
  await turn()
  const selectC = setOutput('c')
  assert.deepEqual(changes.map((change) => change.id), ['b'])
  assert.equal(enumerations.length, 2, 'enumeration for the next sink waits for the earlier native change')
  changes[0].work.reject(new Error('device disappeared'))
  assert.equal(await selectB, false)
  await turn()
  enumerations[2].resolve([{ id: 'c' }])
  await turn()
  assert.deepEqual(changes.map((change) => change.id), ['b', 'c'], 'stale rejection cannot trigger a default change')
  changes[1].work.resolve()
  assert.equal(await selectC, true)
  assert.equal(ctx.sinkId, 'c')
})

test('backing decodes respect song generations and independent stem selections', async () => {
  const audio = read('renderer/audio.js')
  const decodes = []
  const ctx = { decodeAudioData() { const work = deferred(); decodes.push(work); return work.promise } }
  const source = cut(audio, 'let backingGeneration', '// ---------- imported recording') +
    cut(audio, 'export function clearBacking()', 'export const isBackingPlaying')
  const { loadBackingFile, invalidateBackingLoads, clearBacking, buffers } = vm.runInNewContext(
    source.replaceAll('export ', '') + '({ loadBackingFile, invalidateBackingLoads, clearBacking, buffers: () => ({ backingBuffer, fullBuffer }) })',
    { ctx, backingBuffer: null, fullBuffer: null, initAudio() {}, stopBacking() {} }
  )
  const file = { arrayBuffer: async () => new ArrayBuffer(2) }
  const previousSong = loadBackingFile(file)
  await turn()
  invalidateBackingLoads()
  const replaced = loadBackingFile(file)
  await turn()
  const backing = loadBackingFile(file)
  const full = loadBackingFile(file, 'full')
  await turn()
  decodes[3].resolve({ duration: 4 })
  decodes[2].resolve({ duration: 3 })
  decodes[1].resolve({ duration: 2 })
  decodes[0].reject(new Error('old song decode failure'))
  assert.deepEqual(await Promise.all([previousSong, replaced, backing, full]), [null, null, 3, 4])
  assert.equal(buffers().backingBuffer.duration, 3)
  assert.equal(buffers().fullBuffer.duration, 4)
  const cleared = loadBackingFile(file, 'full')
  await turn()
  clearBacking()
  decodes[4].resolve({ duration: 5 })
  assert.equal(await cleared, null)
  assert.equal(buffers().backingBuffer, null)
  assert.equal(buffers().fullBuffer, null)
})

test('Reduce Motion Results lights the last key once without starting rail or score animation', () => {
  const source = cut(read('renderer/results-motion.js'), 'const root =', '// the dim keyboard')
  const lit = [], labels = []
  const rail = { keys: [{ pc: 0 }, { pc: 1 }, { pc: 2 }], showChord: (on, keys) => lit.push([on, ...keys]) }
  const classList = { contains: (value) => value === 'reduce-motion', add() {}, remove() {} }
  const playResults = vm.runInNewContext(source.replaceAll('export ', '') + 'playResults', {
    STUDIO: true, haptic() {}, document: { documentElement: { classList }, hidden: false, createElement: () => ({ setAttribute() {} }) },
    getComputedStyle: () => ({ getPropertyValue: () => '' }), createKeyLight: () => rail,
    clearTimeout() {}, cancelAnimationFrame() {}, requestAnimationFrame: () => assert.fail('still results must not animate')
  })
  let announced = 0
  const result = playResults({
    host: { classList, clientWidth: 300, prepend() {} }, earned: 3, celebrate: true, target: 100, lastPc: 2,
    setBig: (label) => labels.push(label), ring: { style: {} }, offset: 0, announce: () => { announced++ }
  })
  assert.deepEqual(lit, [[true, 2]])
  assert.deepEqual(labels, ['100%'])
  assert.equal(announced, 1)
  assert.equal(result.finished, true)
})

test('Airwave packaging leaves the original product and user profile alone', () => {
  const { airwaveManifest } = require('./airwave-package.cjs')
  const original = Object.freeze({ productName: 'Keylight', main: 'main.js', version: '1.2.3' })
  const tester = airwaveManifest(original)
  assert.equal(original.productName, 'Keylight')
  assert.equal(original.keylightBuild, undefined)
  assert.equal(tester.main, original.main)
  assert.equal(tester.version, original.version)
  assert.equal(tester.productName, 'Keylight Airwave Test')
  assert.equal(tester.keylightBuild.profile, 'keylight-airwave-test-v2')
  assert.equal(tester.keylightBuild.airwave, true)
  assert.match(read('scripts/package.sh'), /--airwave\) ZIP_ONLY=1; AIRWAVE_TEST=1/)
})

test('the diagnostic package has a dedicated profile and the normal installers use direct lighting', () => {
  const { diagnosticManifest } = require('./blocksd-package.cjs')
  const { airwaveManifest } = require('./airwave-package.cjs')
  const source = Object.freeze({ productName: 'Keylight', name: 'lumi-app', version: '1.4.0' })
  const build = diagnosticManifest(source), airwave = airwaveManifest(source)
  assert.equal(build.keylightBuild.diagnostic, true)
  assert.equal(build.keylightBuild.airwave, undefined)
  assert.equal(source.keylightBuild, undefined)
  assert.equal(build.productName, 'Keylight Lights Diagnostic')
  assert.notEqual(build.keylightBuild.profile, airwave.keylightBuild.profile)
  assert.notEqual(build.keylightBuild.profile, 'lumi-app')
  assert.notEqual(build.keylightBuild.port, 47821)
  assert.notEqual(build.keylightBuild.port, airwave.keylightBuild.port)
  assert.match(read('main.js'), /BUILD\?\.diagnostic \? \{ attempt: false/)
  const dmg = read('scripts/package-dmg.sh')
  assert.match(dmg, /KEYLIGHT_INCLUDE_BLOCKSD:-0/)
  assert.match(dmg, /directly to supported keyboards over MIDI/)
  assert.doesNotMatch(dmg, /manual blocksd setup|starts the bundled light service/)
  assert.match(read('scripts/sign-mac.sh'), /! -L "\$APP\/Contents\/Resources\/blocksd"/)
  assert.doesNotMatch(read('.github/workflows/installers.yml'), /build-blocksd/)
  const heading = read('LICENSES/blocksd-dependencies.md').split('It contains CPython')[0]
  assert.match(heading, /do not bundle this service/)
  assert.ok(read('scripts/blocksd-licenses.py').includes(heading))
})

test('a local light daemon cannot leak into ZIPs, distribution signing, or Airwave', { skip: process.platform === 'win32' }, () => {
  const fs = require('node:fs')
  const { spawnSync } = require('node:child_process')
  const root = fs.mkdtempSync(join(require('node:os').tmpdir(), 'lighting package-'))
  const dir = join(root, 'native/build/darwin-arm64/blocksd')
  const script = cut(read('scripts/package.sh'), 'HAVE_BLOCKSD=0', 'APPS=')
  const run = (flag, ...args) => spawnSync('bash', ['-c', [
    'set -euo pipefail', 'ROOT=$PWD', 'NAME=Keylight', 'uname() { echo arm64; }',
    'lipo() { test "$1" = -verify_arch && test "$2" = arm64 && test "$(cat "$3")" = arm64; }',
    script, 'echo "$HAVE_BLOCKSD/$NAME"'
  ].join('\n'), 'package.sh', ...args], { cwd: root, encoding: 'utf8',
    env: { PATH: process.env.PATH, KEYLIGHT_INCLUDE_BLOCKSD: flag } })
  try {
    fs.mkdirSync(dir, { recursive: true })
    const daemon = join(dir, 'blocksd')
    assert.equal(run('1', '--zip-only').status, 1)
    fs.writeFileSync(daemon, 'x86_64', { mode: 0o755 })
    assert.equal(run('1', '--zip-only').status, 1)
    fs.writeFileSync(daemon, 'arm64')
    for (const args of [[], ['--airwave'], ['--stage-for-signing', '/tmp/Keylight.app']]) {
      assert.equal(run('1', ...args).status, 2)
      assert.equal(run('', ...args).stdout.trim(), '0/Keylight')
    }
    assert.equal(run('yes', '--zip-only').status, 2)
    assert.equal(run('0', '--zip-only').stdout.trim(), '0/Keylight')
    assert.equal(run('1', '--zip-only').stdout.trim(), '1/Keylight Lights Diagnostic')
    const copy = cut(read('scripts/package.sh'), 'if (( HAVE_BLOCKSD )); then', '# Piano cover models')
    assert.match(copy, /blocksd-package\.cjs/)
    assert.match(copy, /ditto "\$BLOCKSD_DIR" "\$RES\/blocksd"/)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('the previous tester ZIP survives failed creation, verification and helper checks', { skip: process.platform === 'win32' }, () => {
  // Exercise the real packaging sequence with local substitutes for Apple tools.
  const fs = require('node:fs')
  const { spawnSync } = require('node:child_process')
  const script = cut(read('scripts/package.sh'), 'DIST="$ROOT/dist"', 'ARCHS=')
  const setup = `
    set -euo pipefail
    # A worker's zsh startup can put system tools before the inherited PATH.
    # Select and verify both substitutes inside the shell that runs the test.
    export PATH="$PWD:$TEST_PATH"
    hash -r
    for tool in ditto codesign; do
      [[ "$(command -v "$tool")" -ef "$PWD/$tool" ]] || { echo "Wrong $tool in fixture" >&2; exit 1; }
    done
    export ROOT=$PWD STAGE="$PWD/work" PKG="$PWD/package" RES="$PWD/resources"
    export NAME='Keylight Airwave Test' VERSION=1 HAVE_HELPER=1 HELPER_REL=helper
    mkdir -p "$RES" "$STAGE"
    printf '%s\\n' '#!/bin/sh' 'test "$1" = --abi || exit 1' 'echo abi >> "$ROOT/steps"' 'if [ "$FAIL" = layout ]; then echo "{}"; else echo "{\\"hand\\":1084,\\"digit\\":184,\\"bone\\":44,\\"trackingEvent\\":48,\\"message\\":20,\\"deviceInfo\\":60}"; fi' > "$RES/$HELPER_REL"
    chmod +x "$RES/$HELPER_REL"
  `
  // Use external commands like the real tools. An early return from a zsh
  // function under errexit can bypass the caller's EXIT trap.
  const ditto = `#!/bin/sh
      set -eu
      for arg in "$@"; do dest=$arg; done
      if [ "$1" = -c ]; then
        echo create >> "$ROOT/steps"
        printf 'new zip' > "$dest"
        [ "$FAIL" != create ] || exit 1
      else
        echo unpack >> "$ROOT/steps"
        dir="$dest/$NAME-$VERSION/$NAME.app/Contents/Resources"
        mkdir -p "$dir"
        cp "$RES/$HELPER_REL" "$dir/$HELPER_REL"
        if [ "$FAIL" = changed ]; then echo '#' >> "$dir/$HELPER_REL"; fi
      fi
  `
  for (const fail of ['create', 'verify', 'changed', 'layout', 'none']) {
    const root = fs.mkdtempSync(join(require('node:os').tmpdir(), 'keylight zip '))
    try {
      const archive = 'Keylight Airwave Test-1-mac.zip'
      const dist = join(root, 'dist'), zip = join(dist, archive)
      fs.mkdirSync(dist)
      fs.writeFileSync(zip, 'working zip')
      fs.writeFileSync(join(root, 'ditto'), ditto, { mode: 0o700 })
      fs.writeFileSync(join(root, 'codesign'), '#!/bin/sh\necho verify >> "$ROOT/steps"\n[ "$FAIL" != verify ]\n', { mode: 0o700 })
      const r = spawnSync(process.platform === 'darwin' ? '/bin/zsh' : '/bin/bash', ['-c', setup + script], {
        cwd: root, env: { FAIL: fail, TEST_PATH: process.env.PATH, HOME: root }, encoding: 'utf8'
      })
      assert.ifError(r.error)
      assert.equal(r.status === 0, fail === 'none', fail + ' ' + r.stderr)
      const steps = ['create', 'unpack', 'verify', 'verify', 'abi']
      const reached = { create: 1, verify: 3, changed: 4, layout: 5, none: 5 }
      assert.deepEqual(fs.readFileSync(join(root, 'steps'), 'utf8').trim().split('\n'), steps.slice(0, reached[fail]), fail)
      assert.deepEqual(fs.readdirSync(dist), [archive], 'no partial packages')
      assert.equal(fs.readFileSync(zip, 'utf8'), fail === 'none' ? 'new zip' : 'working zip', fail)
    } finally { fs.rmSync(root, { force: true, recursive: true }) }
  }
})

test('archive command replaces the existing zip only after the temporary archive succeeds', () => {
  const script = read('scripts/sign-mac.sh')
  assert.match(script, /^set -euo pipefail$/m)
  assert.doesNotMatch(script, /rm -f "\$OUT"/)
  assert.match(script, /OUT_TMP=\$\(mktemp "\$\{OUT\}\.XXXXXX"\)\nditto -c -k --keepParent "\$APP" "\$OUT_TMP"\nmv -f "\$OUT_TMP" "\$OUT"/)
  assert.match(script, /trap .*rm -f "\$OUT_TMP".* EXIT/)
})

test('only the most recent song request can commit, including non-cancellable reads and late failures', async () => {
  const { createSongRequests } = await import('../renderer/songloader.js')
  const starts = [], failures = [], first = deferred(), second = deferred()
  const requests = createSongRequests((kind, err) => { failures.push([kind, err.message]); return false })
  const start = value => { starts.push(value) }
  let signal
  const old = requests.open('song', s => { signal = s; return first.promise }, start)
  const saved = requests.open('saved song', () => second.promise, start)
  assert.equal(signal.aborted, true)
  first.resolve('slow song')
  assert.equal(await old, false)
  assert.equal(await requests.open('lesson', () => 'lesson', start), true)
  second.reject(new Error('late read'))
  assert.equal(await saved, false)
  assert.deepEqual(starts, ['lesson'])
  assert.deepEqual(failures, [])

  const left = deferred()
  const piece = requests.open('piece', () => left.promise, start)
  requests.cancel()
  left.resolve('left the screen')
  assert.equal(await piece, false)
  assert.deepEqual(starts, ['lesson'])
})

test('retry reads the same song exactly once, and leaving during a prompt cancels the retry', async () => {
  const { createSongRequests } = await import('../renderer/songloader.js')
  const starts = [], prompts = [], choice = deferred()
  let reads = 0
  const requests = createSongRequests((kind, error, signal) => {
    prompts.push({ kind, error, signal })
    return prompts.length === 1 ? true : choice.promise
  })
  const start = value => starts.push(value)
  assert.equal(await requests.open('game', async () => {
    if (++reads === 1) throw new Error('unavailable')
    return 'game'
  }, start), true)
  assert.equal(reads, 2)
  assert.equal(prompts[0].kind, 'game')
  const attempt = requests.open('saved song', () => { throw new Error('read') }, start)
  await turn()
  assert.equal(prompts[1].kind, 'saved song')
  requests.cancel()
  assert.equal(prompts[1].signal.aborted, true)
  choice.resolve(true)
  assert.equal(await attempt, false)
  assert.equal(prompts.length, 2)
  assert.deepEqual(starts, ['game'])
})

test('import actions report failures and a storage error does not prevent the library from refreshing', async () => {
  const app = read('renderer/app.js')
  const messages = [], refreshed = [], failures = []
  const { createSongRequests } = await import('../renderer/songloader.js')
  const { removedSongKeys } = await import('../renderer/practice-bests.js')
  const ctx = vm.createContext({
    ...require('./renderer-copy.cjs'),
    removedSongKeys, createSongRequests, retryPlayerLoad: () => assert.fail('Unexpected retry'),
    IS_IOS: true, pendingRecording: null,
    THIS_COMPUTER: 'this device', SETTINGS_WRITE_ERROR: 'Storage unavailable',
    recordDiagnosticFailure(scope, operation, error) { failures.push([scope, operation, error.message]) },
    showSettingsStorageError: (msg) => messages.push(msg),
    status: (msg) => messages.push(msg), premium: () => false,
    openPaywall: async () => { throw new Error('purchase service unavailable') },
    getImported: async () => null, askConfirm: async () => true, deleteImported: async () => {},
    libTiles: new Map(), store: { set() {} }, recent: () => [],
    loadImportedLibrary: async () => { refreshed.push('library'); if (refreshed.length === 1) throw new Error('library unavailable') },
    renderRecent: () => refreshed.push('recent')
  })
  // Throw at Object.keys(storage). A throwing getter on a VM global can
  // report "localStorage is not defined" instead of the storage failure.
  ctx.localStorage = new Proxy({}, { ownKeys() { throw new Error('storage denied') } })
  const actions = vm.runInContext(
    cut(app, 'const songRequests =', 'let libraryReadFailed =') +
    cut(app, 'async function openImportSheet()', 'function showImportSheet()') +
    cut(app, 'async function openImported(', 'async function openFile(') +
    cut(app, 'async function removeImportedSong(', 'function openItem(') +
    '({ openImportSheet, openImported, removeImportedSong })', ctx
  )
  await actions.openImportSheet()
  await actions.openImported('missing')
  await actions.removeImportedSong({ file: 'imported:old', id: 'old', title: 'Old' })
  assert.match(messages[0], /purchase service unavailable/)
  assert.match(messages[2], /library unavailable/)
  assert.deepEqual(failures, [
    ['Storage', 'Refresh saved songs', 'library unavailable'],
    ['Storage', 'Remove saved song progress', 'storage denied']
  ])
  assert.equal(messages[3], 'Storage unavailable')
  assert.deepEqual(refreshed, ['library', 'library', 'recent'])
})

test('maintenance refuses to export an empty storage snapshot after a read failure', async () => {
  for (const storage of [
    { get length() { throw new Error('storage denied') } },
    { length: 1, key: () => 'lumi.settings', getItem() { throw new Error('read refused') } }
  ]) {
    const sent = []
    const ctx = {
      window: { keylightMaintenance: { async call(op, payload) { sent.push({ op, payload }) } } },
      location: { search: '?task=export' }, URLSearchParams, localStorage: storage
    }
    await vm.runInNewContext(read('renderer/maintenance.js'), ctx)
    assert.deepEqual(sent.map(({ op }) => op), ['done'])
    assert.equal(sent[0].payload.ok, false)
    assert.equal(sent[0].payload.error, 'Could not export local settings')
  }
})

test('a stalled audio decode times out and releases the shared import slot', async () => {
  const { decodeFileAudio } = await import('../renderer/importer.js')
  let calls = 0
  const ctx = {
    decodeAudioData() {
      calls++
      if (calls === 1) return new Promise(() => {})
      return Promise.resolve({ duration: 2, sampleRate: 16000 })
    }
  }
  const file = { name: 'a.mp3', size: 128, arrayBuffer: async () => new ArrayBuffer(8) }
  // withDecodeTimeout unrefs its timer; keep the event loop alive on Node 22 while the fake decode stalls
  const keepAlive = setTimeout(() => {}, 5000)
  try {
    await assert.rejects(() => decodeFileAudio(ctx, file, undefined, 25), /took too long to decode/i)
    const ok = await decodeFileAudio(ctx, file, undefined, 200)
    assert.equal(ok.duration, 2)
  } finally {
    clearTimeout(keepAlive)
  }
})

test('partyColorV migration preserves an explicit one-colour setting while defaulting unset values to rgb', () => {
  const app = read('renderer/app.js')
  const migration = cut(app, 'if (!settings.partyColorV) {', '// TV mode (iPhone and iPad only):')
  const run = (saved) => {
    const ctx = { settings: { partyColor: 'rgb', ...saved } }
    vm.runInNewContext(migration, ctx)
    return ctx.settings
  }
  const keptOne = run({ partyColor: 'one' })
  assert.equal(keptOne.partyColor, 'one')
  assert.equal(keptOne.partyColorV, 1)
  const unset = run({ partyColor: undefined })
  assert.equal(unset.partyColor, 'rgb')
  assert.equal(unset.partyColorV, 1)
  const keptRgb = run({ partyColor: 'rgb' })
  assert.equal(keptRgb.partyColor, 'rgb')
  assert.equal(keptRgb.partyColorV, 1)
})
