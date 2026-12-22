// Host identity is independent of browser OS, touch support and screenshot flags.
export function detectPlatform(env = globalThis) {
  const loc = env.location || {}
  const nav = env.navigator || {}
  let protocol = loc.protocol, hostname = loc.hostname
  if (!protocol && loc.href) {
    try { const url = new URL(loc.href); protocol = url.protocol; hostname = url.hostname } catch {}
  }
  const ua = nav.userAgent || ''
  const reported = nav.userAgentData?.platform || nav.platform || ''
  const iosDevice = /iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(reported) && nav.maxTouchPoints > 1)
  const androidDevice = /Android/i.test(ua) || /Android/i.test(reported)
  const os = androidDevice ? 'Android' : iosDevice ? 'iOS/iPadOS' : /Win/i.test(reported || ua) ? 'Windows'
    : /Mac/i.test(reported || ua) ? 'macOS' : /CrOS/i.test(ua) ? 'ChromeOS' : /Linux/i.test(reported || ua) ? 'Linux' : 'Unknown OS'
  const mobileBridge = typeof env.KeylightNative?.postMessage === 'function'
  const androidAsset = protocol === 'https:' && hostname === 'appassets.androidplatform.net'
  const iosHost = protocol === 'keylight-app:' && !!env.__keylightIOS && mobileBridge
  const androidHost = mobileBridge && androidDevice && (androidAsset || protocol === 'file:' || protocol === 'keylight-app:')
  // Native screenshot/test harnesses use custom schemes or Node fixtures, never public HTTP pages.
  const nodeFixture = !!env.process?.versions?.node && (protocol === undefined || protocol === 'keylight-app:')
  const desktopHost = protocol === 'keylight:' || (protocol === 'file:' && !!env.keylightNative) || nodeFixture
  const host = env.__keylightWebPreview ? 'web' : iosHost ? 'ios' : androidHost ? 'android' : desktopHost ? 'electron' : 'web'
  const query = new URLSearchParams(host === 'web' ? '' : loc.search || '')
  const forced = query.get('platform')
  const android = host !== 'web' && (forced ? forced === 'android' : host === 'android')
  const ios = host !== 'web' && (forced ? forced === 'ios' : host === 'ios')
  const win = host !== 'web' && (forced ? forced === 'win' : !android && !ios && os === 'Windows')
  const touch = android || ios || (typeof env.matchMedia === 'function' && env.matchMedia('(pointer: coarse)').matches && !env.matchMedia('(any-pointer: fine)').matches)
  const policy = env.document?.permissionsPolicy || env.document?.featurePolicy
  const allowed = (name) => { try { return policy?.allowsFeature(name) !== false } catch { return true } }
  const feature = (present, permission) => !env.isSecureContext ? 'secure context required' : !present ? 'browser API unavailable'
    : !allowed(permission) ? 'blocked by page policy' : 'available (permission not requested)'
  const capabilities = Object.freeze({
    midi: feature(typeof nav.requestMIDIAccess === 'function', 'midi'),
    bluetooth: feature(typeof nav.bluetooth?.requestDevice === 'function', 'bluetooth'),
    camera: feature(typeof nav.mediaDevices?.getUserMedia === 'function', 'camera'),
    microphone: feature(typeof nav.mediaDevices?.getUserMedia === 'function', 'microphone'),
    audio: typeof (env.AudioContext || env.webkitAudioContext) === 'function',
    downloads: typeof env.URL?.createObjectURL === 'function',
    secure: env.isSecureContext === true,
    nativeServices: host !== 'web',
    // Capability only; browser permission is requested by the explicit connection control.
    webMidiEnabled: host === 'web' && !!env.isSecureContext && typeof nav.requestMIDIAccess === 'function' && allowed('midi') && typeof nav.locks?.request === 'function',
    webBluetoothEnabled: host === 'web' && !!env.isSecureContext && typeof nav.bluetooth?.requestDevice === 'function' &&
      allowed('bluetooth') && typeof nav.locks?.request === 'function',
    webCameraEnabled: false, webMicrophoneEnabled: false
  })
  return { host, os, android, ios, win, touch, query, capabilities }
}
const platform = detectPlatform()
const query = platform.query
export const platformQuery = () => new URLSearchParams(query)
export const HOST = platform.host
export const OS = platform.os
export const IS_WEB = HOST === 'web'
export const IS_ELECTRON = HOST === 'electron'
export const IS_ANDROID = platform.android
export const IS_IOS = platform.ios
export const CAPABILITIES = platform.capabilities
export const PLATFORM_LABEL = IS_WEB ? 'Web browser (' + OS + ')' : IS_ANDROID ? 'Android' : IS_IOS ? 'iOS' : platform.win ? 'Windows' : 'Mac'
export const WEB_MIDI_STATUS = CAPABILITIES.webMidiEnabled ? 'Connect MIDI to request access.' : 'Web MIDI unavailable (' + CAPABILITIES.midi + '; exclusive Web Locks required). Play on screen.'
// ?shot=1 (the simulator's -KeylightScreenshotMode launch argument, DEBUG builds): a deterministic still frame for store screenshots,
// with a lit chord on Home and every animation and transition off. html.shot is what the stylesheets and the motion code read.
export const SHOT_MODE = query.get('shot') === '1'
if (SHOT_MODE && typeof document !== 'undefined' && document.documentElement) document.documentElement.classList.add('shot')
// Illuminated Studio (docs/DESIGN-ILLUMINATED-STUDIO.md): the look of the iPhone/iPad app, now also the Mac and Windows app.
// The class on <html> is the single source of truth, so the CSS and this flag always agree: index.html ships class="studio",
// fx.js (a blocking script in <head>) removes it for ?studio=0 and for Android, and the iOS bundle adds "ios" beside it.
// Guarded so the Node tests, which have no document, can import this file.
export const STUDIO = typeof document !== 'undefined' && !!document.documentElement?.classList.contains('studio')
// The canvas and SVG text that app.js draws itself: the same stack as the page under the Studio look (studio.css sets --font to it off Apple),
// Outfit otherwise. Never keyed on html.win, which app.js adds late.
export const STUDIO_FONT = '"Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif'
export const IS_IOS_BETA = IS_IOS && query.get('appBeta') === '1'
export const IOS_PAYWALL_ENABLED = IS_IOS && query.get('appPaywall') === '1'
// Either phone/tablet app: a native host does MIDI, export, links and the clipboard over the same bridge (android-midi.js).
export const IS_NATIVE_HOST = IS_ANDROID || IS_IOS
export const IS_WIN = platform.win

// "Reset your progress on this Mac?" and the like
export const THIS_COMPUTER = IS_WEB ? 'this browser' : IS_NATIVE_HOST ? 'this device' : IS_WIN ? 'this computer' : 'this Mac'
// where main.js saves takes: app.getPath('videos')/Keylight
export const TAKES_FOLDER = IS_WEB ? 'your browser’s downloads' : IS_NATIVE_HOST ? 'a location you choose' : IS_WIN ? 'Videos › Keylight' : 'Movies › Keylight'

// A touch screen is the way in (a phone or tablet, with no mouse): hints then say "tap" and drop the computer-key shortcuts.
// A Bluetooth keyboard changes nothing here; the shortcuts overlay appears once a real key has been pressed (see android.js).
export const TOUCH = platform.touch

// Apple platforms (iPhone/iPad app, Mac): the page uses the system font (tokens.css `html.apple`); Windows and Android keep their own stack.
export const IS_APPLE = IS_IOS || (!IS_ANDROID && !IS_WIN && ['macOS', 'iOS/iPadOS'].includes(OS))
if (typeof document !== 'undefined' && document.documentElement && IS_APPLE) document.documentElement.classList.add('apple')
