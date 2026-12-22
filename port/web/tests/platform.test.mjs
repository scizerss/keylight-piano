import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { detectPlatform } from '../../../renderer/platform.js'

const postMessage = () => { throw new Error('unexpected native request') }
const mobile = { KeylightNative: { postMessage } }
const fixtures = [
  ['Mac browser', 'https://example.com/play/', 'MacIntel', 'Safari', 'macOS'],
  ['iPhone Safari', 'https://example.com/play/', 'iPhone', 'iPhone Safari', 'iOS/iPadOS'],
  ['iPad desktop UA', 'https://example.com/play/', 'MacIntel', 'Macintosh Safari', 'iOS/iPadOS', 5],
  ['Android Chrome', 'https://example.com/play/', 'Linux armv8l', 'Android Chrome', 'Android'],
  ['Linux ARM browser', 'https://example.com/play/', 'Linux aarch64', 'Chrome', 'Linux'],
  ['Windows browser', 'https://example.com/play/', 'Win32', 'Chrome', 'Windows'],
]
function fixture(href, platform, userAgent, maxTouchPoints = 0, extras = {}) {
  return { location: new URL(href), navigator: { platform, userAgent, maxTouchPoints, requestMIDIAccess() { throw new Error('unexpected MIDI request') } },
    isSecureContext: true, matchMedia: (query) => ({ matches: /coarse/.test(query) }), ...extras }
}
for (const [name, url, reported, ua, os, touch] of fixtures) test(name + ' stays web despite native-looking flags and bridges', () => {
  const p = detectPlatform(fixture(url + '?platform=ios&appPaywall=1&daemonExpected=1&selftest=1', reported, ua, touch, {
    ...mobile, __keylightIOS: true, keylightNative: { daemon: {} }
  }))
  assert.equal(p.host, 'web')
  assert.equal(p.os, os)
  assert.equal(p.android || p.ios || p.win, false)
  assert.equal(p.touch, true)
  assert.equal(p.query.size, 0)
  assert.equal(p.capabilities.nativeServices, false)
  assert.equal(p.capabilities.webMidiEnabled, false)
  assert.match(p.capabilities.midi, /permission not requested/)
})
test('native scheme and actual bridge fixtures preserve native presentation and queries', () => {
  const win = detectPlatform(fixture('keylight://app/index.html?daemonExpected=1', 'Win32', 'Electron', 0, { keylightNative: { daemon: {} } }))
  assert.equal(win.host, 'electron'); assert.equal(win.win, true); assert.equal(win.query.get('daemonExpected'), '1')
  const ios = detectPlatform(fixture('keylight-app://app/index.html?appPaywall=1', 'MacIntel', 'Safari', 5, { ...mobile, __keylightIOS: true }))
  assert.equal(ios.host, 'ios'); assert.equal(ios.ios, true); assert.equal(ios.query.get('appPaywall'), '1')
  for (const url of ['file:///android_asset/index.html', 'https://appassets.androidplatform.net/assets/index.html']) {
    const p = detectPlatform(fixture(url, 'Linux arm64', 'Android', 0, mobile))
    assert.equal(p.host, 'android'); assert.equal(p.android, true)
    assert.equal(detectPlatform(fixture(url, 'Linux arm64', 'Android')).host, 'web')
  }
  assert.equal(detectPlatform(fixture('keylight://app/index.html', 'Win32', 'Electron', 0, { __keylightWebPreview: true })).host, 'web')
})
test('capability detection does not trigger permission prompts; explains missing and blocked APIs', () => {
  const e = fixture('https://example.com/', 'Linux arm64', 'Chrome')
  e.document = { permissionsPolicy: { allowsFeature: () => false } }
  assert.equal(detectPlatform(e).capabilities.midi, 'blocked by page policy')
  delete e.navigator.requestMIDIAccess
  assert.equal(detectPlatform(e).capabilities.midi, 'browser API unavailable')
  e.isSecureContext = false
  assert.equal(detectPlatform(e).capabilities.midi, 'secure context required')
})
test('renderer entry points return before native, MIDI, camera or microphone access in web mode', async () => {
  const source = await readFile(new URL('../../../renderer/app.js', import.meta.url), 'utf8')
  // Execute the real function bodies with no native service globals. Any access before
  // the return would throw; also check the startup and cover/Airwave construction gates.
  const context = vm.createContext({ IS_WEB: true, IS_IOS: false, IS_NATIVE_HOST: false })
  for (const name of ['initDaemon', 'initMidi', 'startCamera', 'refreshCameraList', 'startSongRecording']) {
    const start = source.indexOf('function ' + name + '(')
    const head = source.slice(start, source.indexOf('\n}', start) + 2)
    vm.runInContext((name === 'initDaemon' ? '' : 'async ') + head, context)
    await context[name]()
  }
  assert.match(source, /if \(!IS_WEB && !q\.has\('nokb'\)\)/)
  assert.match(source, /desktopCover = IS_NATIVE_HOST \|\| IS_WEB \? null/)
  assert.match(source, /airSource = IS_WEB \? .* : mountAirwaveSource/)
})
test('secure same-origin Web MIDI and Web Locks are reported without requesting permission', () => {
  const env = fixture('https://example.com/', 'Linux arm64', 'Chrome')
  env.navigator.locks = { request() { throw new Error('unexpected lock request') } }
  assert.equal(detectPlatform(env).capabilities.webMidiEnabled, true)
  env.document = { permissionsPolicy: { allowsFeature: () => false } }
  assert.equal(detectPlatform(env).capabilities.webMidiEnabled, false)
})
