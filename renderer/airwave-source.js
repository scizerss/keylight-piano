import { countText, handSide, tr } from './i18n.js'
// Experimental Airwave (Ultraleap-compatible) fingertip source: settings card, connection
// readiness, key calibration and the tester report. Hardware support is UNVERIFIED:
// this only shows what a tracking service on this computer really delivers.
import { createLeapTracker, makeCalibration, liftDirection } from './leap.js'
import { downloadFile } from './download.js'
import { airwaveMaxOff, attributeFingering } from './coaching.js'
import { WALK, createWalk, finalVerdict, walkPlan } from './airwave-walk.js'
import { dot } from './studio-copy.js'

const place = (value) => String(value ?? '').slice(0, 240).replace(/[\r\n\t]/g, ' ')
const text = (value) => String(value ?? '').slice(0, 120).replace(/[\r\n\t]/g, ' ')

const DRIVER_NAME = tr('Ultraleap camera driver (UltraleapUVCDriver)')
const START_ROLI = tr('Start the ROLI tracking service (com.roli.airwave.service). Opening ROLI Airwave Control alone may leave the service stopped.')
const COMPETITION = tr('Ultraleap Hand Tracking (libtrack_server) is running and may be using the camera. Stop that service, then reopen ROLI Airwave Control and reconnect in Keylight.')
const SHORT_ROLI = '(com.roli.airwave)'   // ambiguous kernel name when ps cannot read the full command

// The driver is installed but not allowed to run yet, or was switched off again. One working
// driver is enough: a leftover from another product or version may wait for approval forever.
const driverOff = (exts) => !!exts?.some((e) => /waiting for user|activated disabled/.test(e.state)) &&
  !exts.some((e) => /activated enabled/.test(e.state))
// Service hints are a one-time observation. Never override attached devices or fresh frames.
function airwaveGuidance(desc, diag) {
  const runtime = desc.native?.runtime
  const roli = runtime === 'roli-airwave'
  const names = diag?.os === 'mac' && Array.isArray(diag.processes) ? diag.processes : null
  const other = names ? names.includes('libtrack_server') : desc.native?.services?.ultraleap
  const running = !names ? desc.native?.services?.roli
    : names.includes('com.roli.airwave.service') ? true : names.includes(SHORT_ROLI) ? null : false
  const waiting = diag?.os === 'mac' && driverOff(diag.extensions)
  if (roli && waiting) {
    if (Number(diag.macos) >= 26) return tr('In System Settings, open General > Login Items & Extensions > ROLI Airwave Control Extensions. Enable the driver extension and reconnect.')
    if (!diag.macos) return tr('Check the driver in System Settings > General > Login Items & Extensions. Look under ROLI Airwave Control Extensions or Driver Extensions. On macOS 14 or earlier, check Privacy & Security.')
    return noDeviceGuidance(diag)
  }
  // The Control app can be present even if its own framework could not load.
  // A working connection to a different LeapC is not evidence that Airwave is using it.
  if (!roli && runtime && running) {
    const mismatch = runtime === 'override'
      ? tr('Check that your custom LeapC matches the active ROLI service, or clear the override and reconnect.')
      : tr('Keylight loaded Ultraleap’s LeapC. Airwave needs the framework in ROLI Airwave Control. Check its installation in Applications and reconnect.')
    return (other ? tr('Ultraleap Hand Tracking (libtrack_server) may be using the camera. Stop that service first. ') : '') + mismatch
  }
  if (other) return roli && running === false
    ? tr('Ultraleap Hand Tracking (libtrack_server) may be using the camera. Stop that service and start the ROLI tracking service (com.roli.airwave.service). Then press Check again.')
    : COMPETITION
  if (roli) {
    if (running && desc.state === 'service-down') return tr('The ROLI tracking service is running but did not respond. Reopen ROLI Airwave Control, check that it sees your hands, then reconnect in Keylight.')
    if (running === false || desc.state === 'service-down') return tr('{0} Then reconnect in Keylight.', START_ROLI)
    return tr('ROLI’s service is responding. Plug Airwave directly into USB, check the driver in ROLI Airwave Control, then reconnect. Export a report if no camera appears.')
  }
  return null
}
// The most specific likely cause the diagnostics support when the service lists no camera, or null.
// `diag` is what the main process collected for the driver check or report; null parts mean a probe was not available.
export function noDeviceGuidance(diag) {
  if (!diag || typeof diag !== 'object') return null
  const exts = Array.isArray(diag.extensions) ? diag.extensions : null
  if (diag.os === 'mac' && exts) {
    const major = Number(diag.macos)
    if (driverOff(exts)) {
      const where = !diag.macos ? tr('On macOS 15 or later: System Settings > General > Login Items & Extensions > Driver Extensions. On macOS 14 or earlier: System Settings > Privacy & Security, then press Allow.')
        : major >= 15 ? tr('Open System Settings > General > Login Items & Extensions > Driver Extensions and switch it on.')
          : tr('Open System Settings > Privacy & Security and press Allow next to the message about the driver.')
      return tr('The {0} is likely installed but not switched on, so the service cannot see the camera. {1} Then wait about 10 seconds.', DRIVER_NAME, where)
    }
    if (!exts.length) return tr('The tracking software\'s camera driver does not seem to be installed, which is a likely reason no camera is listed. Reinstall the tracking software, approve its driver when macOS asks, then press Connect again.')
  }
  const enabled = diag.os !== 'mac' || (exts || []).some((e) => /activated enabled/.test(e.state))
  if (diag.os === 'mac' && Array.isArray(diag.processes) && diag.processes.includes('com.roli.airwave.service')) {
    return diag.processes.includes('libtrack_server') ? COMPETITION
      : tr('ROLI’s tracking service is running. Check hand tracking in ROLI Airwave Control, then reconnect in Keylight.')
  }
  const other = enabled && Array.isArray(diag.processes) ? diag.processes.find((n) => n !== SHORT_ROLI && /roli|luminary|airwave/i.test(n) && !/ultraleap/i.test(n)) : null
  if (other) return tr('The camera driver is on, but another tracking program ({0}) is running. Only one tracking program can use the sensor at a time, so quit {1}, then wait about 10 seconds.', other, other)
  return null
}

// What to tell the person for each situation. `os` is 'Mac' | 'Windows' | other.
export function readiness(desc, os = 'Mac', diag = null) {
  const device = desc.native?.device
  const rt = desc.native?.runtime
  const foundRuntime = !!rt && rt !== 'missing' && rt !== 'incompatible'   // a runtime was found and the service answered
  switch (desc.state) {
    case 'off': return { code: 'off', title: tr('Off'), action: os === 'Mac'
      ? tr('Open ROLI Airwave Control, then press Connect to use Airwave for finger tracking.')
      : tr('Press Connect to look for Ultraleap tracking on this computer.') }
    case 'connecting': return { code: 'connecting', title: tr('Connecting…'), action: tr('Checking the tracking library and service.') }
    case 'no-helper': return { code: 'no-helper', title: tr('No tracking helper in this build'),
      action: os === 'Mac' ? tr('This test build carries its helper for Apple-silicon Macs only.')
        : tr('This test build has no helper for {0}, so the Airwave source cannot run here yet.', os) }
    case 'runtime-missing': {
      if (rt === 'incompatible') return { code: 'runtime-missing', title: tr('Incompatible tracking library'),
        action: tr('Update the tracking software and reconnect. Export a report if the problem continues.') }
      const problem = desc.native?.search?.seen?.find((item) => /^(?:untrusted|unloadable):LeapC$/.test(item))
      if (problem) return { code: 'runtime-missing', title: tr('ROLI tracking library could not load'),
        action: tr('{0} Reinstall ROLI Airwave Control from ROLI Connect and reconnect.', problem.startsWith('untrusted') ? tr('The library or its folder failed a permissions check.') : tr('The installed library could not be opened.')) }
      return { code: 'runtime-missing', title: tr('Tracking software not found'),
      action: os === 'Windows'
        ? tr('Install Ultraleap\'s hand tracking software for Windows (it provides LeapC.dll), start it, then press Connect again. Keylight retries every 5 seconds.')
        : tr('For Airwave, install ROLI Airwave Control in Applications and open it once. Keylight retries every 5 seconds. Other sensors can use Ultraleap Gemini V5 or newer.') }
    }
    case 'service-down': return { code: 'service-down', title: tr('Tracking service did not respond'),
      action: airwaveGuidance(desc, diag) || tr('Start the service that came with your tracking software, then reconnect. For Airwave on Mac, use ROLI Airwave Control.') }
    case 'unreachable': return { code: 'unreachable', title: desc.route === 'websocket' ? tr('No tracking service found') : tr('Tracking helper stopped'),
      action: desc.route === 'websocket'
        ? tr('Start Ultraleap\'s tracking service and its WebSocket bridge (127.0.0.1:6437). Keylight retries every 2 seconds.')
        : tr('The helper ended unexpectedly. Keylight restarts it every 2 seconds; export the test report if this keeps happening.') }
    case 'connected':
      return device
        ? { code: 'no-hands', title: tr('Device found, no tracking data yet'),
          action: tr('A {0} device is reported. Hold your hands above the Airwave.', device.class === 'unknown' ? tr('tracking') : device.class) }
        : { code: 'no-device', title: desc.native?.deviceFailed ? tr('Tracking device failed to start') : tr('Service running, no tracking device reported'),
          action: airwaveGuidance(desc, diag) || noDeviceGuidance(diag) || (foundRuntime && !(desc.native.devicesAttached > 0)
            ? tr('Ultraleap has not listed a camera. On Mac, use ROLI Airwave Control for Airwave and reconnect. Export a report if the camera is still missing.')
            : tr('Plug Airwave directly into USB and wait about 10 seconds. If it still does not appear, export a test report.')) }
    default:
      if (!Number.isFinite(desc.lastFrameAgeMs) || desc.lastFrameAgeMs < 0 || desc.lastFrameAgeMs > 2000) return { code: 'quiet', title: tr('Streaming stopped'),
        action: tr('No frames for over 2 seconds. Hold your hands above the sensor, or check the service is still running.') }
      if (!(desc.currentFingers ?? desc.framesWithHands)) return { code: 'no-hands', title: tr('Receiving frames, no hands visible'),
        action: tr('Hold both hands above the Airwave.') }
      return { code: 'tracking', title: tr('Receiving fingertips'), action: '' }
  }
}

const list = (items, show, none) => (items === null || items === undefined ? 'Not available' : items.length ? items.map(show).join('; ') : none)
// Report lines for the diagnostics the main process collected (names and states only).
function diagnosticLines(diag) {
  if (!diag || typeof diag !== 'object') return ['Driver and program checks: Not run (only the app can run them)']
  const ext = (e) => text(e.id) + (e.version ? ' (' + text(e.version) + ')' : '') + (e.state ? ' [' + text(e.state) + ']' : '')
  return [
    ...(diag.os === 'mac' ? [
      'macOS major version: ' + (diag.macos ? text(diag.macos) : 'Not available'),
      'Camera driver extensions (Ultraleap, Leap, ROLI, Luminary, Airwave): ' + list(diag.extensions, ext, 'None found')
    ] : []),
    ...(diag.os === 'windows' ? ['Tracking services: ' + list(diag.services, (s) => text(s.name) + ' [' + text(s.state) + ']', 'None found')] : []),
    'Tracking-related programs running: ' + list(diag.processes, text, 'None found'),
    ...(diag.os === 'mac' ? ['Installed tracking software: ' + list(diag.installed, (c) => place(c.path) + (c.libs.length ? ' (LeapC: ' + c.libs.map(place).join(', ') + ')' : ' (no libLeapC found)'), 'None found')] : [])
  ]
}

// The walk in counts only: no key names, distances or readings. Position (how near the right
// key the finger was) and the live finger rule are separate results and are labelled so.
const WALK_VERDICT = {
  better: 'Better on the new notes, correction applied', straight: 'No clear curve to correct, nothing changed',
  misses: 'Too few new notes lined up, nothing changed', lost: 'A key that lined up before no longer did, nothing changed',
  worse: 'One part of the keyboard lined up less well, nothing changed', unclear: 'Not clearly better, nothing changed',
  uneven: 'Readings too uneven to use, nothing changed', few: 'Too many keys skipped, nothing changed',
  tracking: 'Tracking lost during the check, nothing changed'
}
function walkLines(walk) {
  if (!walk) return []
  const n = (v) => Number.isSafeInteger(v) && v >= 0 ? v : 0
  const r = walk.last
  const lines = ['Full-row correction in use: ' + (walk.inUse ? 'Yes' : 'No'),
    'Walk the keys (experimental), since Keylight opened: finished ' + n(walk.finished) + ', reached a verdict ' + n(walk.judged)]
  if (!r) return lines
  const fit = r.walk || r
  const reasons = Object.entries(r.reasons || {}).filter(([k]) => Object.hasOwn(WALK_REASONS, k) || Object.hasOwn(REASONS, k))
  lines.push('Last walk: ' + (WALK_VERDICT[r.verdict] || 'Not finished'),
    'Last walk readings: ' + n(r.measured) + ' keys measured, ' + n(r.skipped) + ' skipped, ' + n(r.repeats) + ' repeated' +
      (reasons.length ? ' (' + reasons.map(([k, v]) => k + ' ' + n(v)).join(', ') + ')' : ''))
  if (fit.keys) lines.push('Position on walked keys left out of the fit, within 0.4 of a key: before ' + n(fit.before) + '/' + n(fit.keys) + ', after ' + n(fit.after) + '/' + n(fit.keys))
  if (r.notes) {
    const quarters = (list) => list.map(n).join(' ')
    lines.push('Position on ' + n(r.notes) + ' new notes, within 0.4 of a key: earlier calibration ' + n(r.current) + ', two end keys ' + n(r.ends) + ', walk ' + n(r.proposed),
      'New notes lined up by keyboard quarter, low to high: before ' + quarters(r.quartersBefore) + ', after ' + quarters(r.quartersAfter),
      'Finger rule on the same notes, for information only: before ' + n(r.live.before) + ', after ' + n(r.live.after) + '. Too far forward or back: ' + n(r.live.offRow))
  }
  return lines
}

// Plain text for a tester to read and send. Counts, flags and device classes only: no
// positions, device identifiers or serials, paths, songs or progress.
export function airwaveReport(snapshot) {
  const d = snapshot.leap || {}
  const n = d.native
  const r = readiness({ state: 'off', ...d }, snapshot.platform, snapshot.diagnostics)
  const yesNo = (v) => (v ? 'Yes' : 'No')
  const midi = snapshot.airwaveMidi && typeof snapshot.airwaveMidi === 'object' ? snapshot.airwaveMidi : null
  const devices = (d.devices || []).map((x) => `${x.kind}${x.attached ? ', attached' : ''}${x.streaming ? ', streaming' : ''}`).join('; ') || 'None reported'
  const dev = n?.device
  const checks = snapshot.checks
  const count = v => Number.isSafeInteger(v) && v >= 0 ? v : 0
  return [
    'Keylight experimental Airwave tracking report',
    'Hardware support is UNVERIFIED. This report only records what the tracking software delivered.',
    'Version: ' + text(snapshot.version),
    'Platform: ' + text(snapshot.platform),
    'Finger source selected: ' + (snapshot.selected ? 'Airwave sensor (experimental)' : 'Camera'),
    'Route: ' + text(d.route || 'none') + ' (' + text(d.endpoint || 'n/a') + ')',
    'Connection state: ' + text(d.state || 'off'),
    'Readiness: ' + r.title,
    ...(r.action ? ['Next step: ' + r.action] : []),
    ...(n ? [
      n.runtime === 'roli-airwave' ? 'Tracking runtime: ROLI Airwave Control (LeapC framework)' :
        'Ultraleap runtime (LeapC): ' + (n.runtime === 'missing' ? 'Not found' : n.runtime === 'incompatible' ? 'Found but missing expected functions'
        : n.runtime ? 'Found (' + text(n.runtime) + ')' : 'Not checked yet'),
      ...(n.services ? ['At connection: com.roli.airwave.service seen: ' + (n.services.roli == null ? 'Unknown' : yesNo(n.services.roli)) +
        ', libtrack_server seen: ' + yesNo(n.services.ultraleap)] : []),
      ...(n.runtime === 'missing' && n.search ? [
        'Ultraleap runtime search: tried ' + (n.search.tried.length ? n.search.tried.map(place).join('; ') : 'nothing reported'),
        'Ultraleap runtime search, seen: ' + (n.search.seen.length ? n.search.seen.map(place).join('; ') : 'no Ultraleap or Leap apps and no libLeapC files')
      ] : []),
      'Tracking device reported: ' + (dev ? 'Yes, class ' + text(dev.class) + ', type code ' + text(dev.typeCode) + (dev.identified ? '' : ' (not identified)') : 'No'),
      ...(n.deviceFailed ? ['Last device event: failed to start'] : []),
      'Device attachments on this helper attempt: ' + (n.devicesAttached || 0) + (n.devicesAttached > 1 ? ' (possibly a reconnect)' : ''),
      'Library message layout check: ' + (n.abiMatch == null ? 'Not reached' : n.abiMatch ? 'Matches (message size only)' : 'MISMATCH'),
      'Helper exit code: ' + (Number.isInteger(n.helperExitCode) ? n.helperExitCode : 'Still running or not started'),
      'Library errors: ' + (n.errors || 0)
    ] : [
      'Protocol version reported: ' + (Number.isInteger(d.serverVersion) ? d.serverVersion : 'Not reported'),
      'Device events: ' + devices
    ]),
    ...diagnosticLines(snapshot.diagnostics),
    'Frames received: ' + (d.frames || 0),
    'Frames with at least one hand: ' + (d.framesWithHands || 0),
    'Frames per second (recent sample): ' + (d.framesPerSecond || 'Not enough recent frames'),
    'Distinct fingers seen (of 10): ' + (d.fingersSeen || 0),
    'Last frame age: ' + (Number.isFinite(d.lastFrameAgeMs) ? d.lastFrameAgeMs + ' ms' : 'No current frame'),
    'Connections lost or refused: ' + (d.connectionsLost || 0),
    'Key calibration set: ' + yesNo(d.calibrated),
    'Calibration points: ' + (d.calibrated ? snapshot.points === 3 ? 3 : 2 : 0),
    ...walkLines(snapshot.walk),
    'Measured lift direction (sensor Y): ' + (d.liftDirection === 1 ? 'Raising a finger increases Y' : d.liftDirection === -1 ? 'Raising a finger decreases Y' : 'Not measured'),
    'Airwave-named MIDI input present: ' + yesNo(midi ? midi.pedal || midi.expression : snapshot.airwaveMidi),
    ...(midi ? [
      'ROLI Piano connected: ' + yesNo(midi.piano),
      'Airwave expression input present: ' + yesNo(midi.expression),
      'Gesture CC received from selected port: ' + yesNo(midi.receiving),
      'Airwave pedal input present: ' + yesNo(midi.pedal) + ', sustain enabled: ' + yesNo(midi.sustainEnabled)
    ] : []),
    'Calibration presses accepted: ' + (snapshot.calibrationAccepted || 0) + ', rejected: ' + (snapshot.calibrationRejected || 0),
    'Right index checks in Settings: ' + (snapshot.aligned || 0) + ' matched out of ' + (snapshot.checked || 0),
    ...(checks ? [
      'Checks since the last connection, calibration change or reset: ' + checkTotals(checks),
      'Matched by keyboard third: ' + ['low', 'middle', 'high'].map((label, i) => {
        const part = checks.thirds[i]
        return label + ' ' + count(part.matched) + '/' + count(part.total)
      }).join(', '),
      'Check reasons: ' + Object.keys(newChecks().reasons).map(k => k + ' ' + count(checks.reasons[k])).join(', ')
    ] : []),
    '',
    'Frames with hands confirm tracking from the selected runtime. Disconnect other sensors to isolate Airwave.',
    'Only playing known keys after calibration can confirm whether the fingertips line up with your keyboard.',
    'A missing device or library does not show that no other interface exists.',
    'Driver and program lines list names and states only, never arguments or home-folder paths.',
    'Excluded: raw video, fingertip coordinates, device serials and ids, file paths from your home folder, song titles,',
    'recordings and progress. Only system install locations under /Applications and /Library are named, for the runtime search.',
    'Nothing is sent automatically. Review it before sharing.'
  ].join('\n')
}

// Calibration always uses the same named finger, so the sensor's own hand and finger labels
// identify it and no height guess is needed.
const CAL_SIDE = 'right', CAL_FINGER = 2
const REASONS = {
  'not-streaming': tr('The tracking service is not sending frames yet.'),
  stale: tr('No fresh hand data at the moment of the press.'),
  'low-confidence': tr('The sensor is not confident which hand this is.'),
  ambiguous: tr('More than one right hand is visible. Keep just your right hand over the keys.'),
  'no-finger': tr('The sensor does not see your right index finger. Hold your right hand above the Airwave.')
}
const LIFT_TIMEOUT_MS = 20000
const DRIVER_LOOK_MS = 4000
const WALK_REASONS = {
  short: tr('Hold the key a little longer.'),
  moving: tr('Your finger was still moving. Press and hold still for a moment.'),
  depth: tr('Play at the same depth as the two calibration keys.'),
  height: tr('Your right index finger was not on the key.'),
  far: tr('Your right index finger was over a different key.')
}
// What the player reads after a walk. Every line that changes nothing says so.
function walkOutcome(r, again, saved = true) {
  const kept = tr('Your calibration is unchanged. ')
  const next = again ? tr('You can walk the keys once more.') : tr('To walk again, start with Calibrate keys.')
  switch (r.verdict) {
    case 'better': return (saved ? tr('Saved. ') : tr('Not saved. The walk works until Keylight closes. ')) +
      tr('{0} of {1} new notes lined up, compared with {2} before. ', r.proposed, r.notes, r.current) +
      tr('This checks where your finger is along the keys. Finger advice uses its own stricter check and is still experimental.')
    case 'straight': return tr('No correction needed. {0}The walk found no bend it could clearly improve.', kept)
    case 'misses': return tr('{0}Only {1} of {2} new notes lined up with the walk, and it needs {3}. {4}', kept, r.proposed, r.notes, WALK.need, next)
    case 'lost': return tr('{0}The walk helped some keys, but one that lined up before no longer did. {1}', kept, next)
    case 'worse': return tr('{0}The walk helped some keys, but part of the keyboard lined up less well. {1}', kept, next)
    case 'unclear': return tr('{0}The walk was not clearly better on the new notes. {1}', kept, next)
    case 'uneven': return tr('{0}The readings were too uneven to use. Check that the sensor sits firmly and the piano is still. {1}', kept, next)
    case 'tracking': return tr('{0}The sensor lost your finger too often on one of the check notes. {1}', kept, next)
    default: return tr('{0}Too many keys were skipped to measure the row. {1}', kept, next)
  }
}
// The piano row while walking. Decoration for the eye: the count, the next key and the
// remaining keys are all in the text beside it.
function walkPicture(keys, view) {
  const left = keys[0].cx - keys[0].w / 2, width = (keys.at(-1).cx + keys.at(-1).w / 2 - left) * 10
  const done = new Set(view.phase === 'walk' ? view.done : []), skipped = new Set(view.phase === 'walk' ? view.skipped : [])
  const draw = (k) => {
    const w = k.w * 10 - (k.black ? 0 : 0.8), x = (k.cx - left) * 10
    const state = k.pitch === view.next ? 'next' : skipped.has(k.pitch) ? 'skipped' : done.has(k.pitch) ? 'done'
      : k.pitch < view.first || k.pitch > view.last ? 'outside' : ''
    return `<rect class="air-key ${k.black ? 'black' : 'white'} ${state}" x="${(x - w / 2).toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${k.black ? 27 : 44}" rx="1"/>` +
      (state === 'next' ? `<circle class="air-next" cx="${x.toFixed(2)}" cy="${k.black ? 20 : 36}" r="2.6"/>` : '')
  }
  // Black keys last: they lie on top of the white ones.
  return `<svg viewBox="0 0 ${width.toFixed(2)} 44" preserveAspectRatio="xMinYMid" focusable="false">${keys.filter((k) => !k.black).map(draw).join('')}${keys.filter((k) => k.black).map(draw).join('')}</svg>`
}

// Only aggregate counts go into the report. The live key name and direction
// of the error stay on this computer.
function newChecks() {
  return {
    matched: 0, missed: 0, unclear: 0,
    thirds: Array.from({ length: 3 }, () => ({ matched: 0, total: 0 })),
    reasons: { match: 0, mismatch: 0, 'missing-finger': 0, 'off-row': 0, ambiguous: 0, stale: 0, 'low-confidence': 0, 'missing-key': 0, other: 0 }
  }
}
const checkTotals = c => tr('{0} matched, {1} missed, {2} unclear', c.matched, c.missed, c.unclear)
const fraction = (k, keys) => (k.cx - keys[0].cx) / (keys.at(-1).cx - keys[0].cx)

// This is the middle of the *measured interval*, even if the calibration
// keys aren't the first and last keys on the piano.
export function middleKey(calib, keys) {
  if (!calib || !keys || keys.length < 2) return null
  const { a, b } = calib
  let best = null, distance = Infinity
  for (const key of keys) {
    if (key.black) continue
    const f = fraction(key, keys), u = (f - a.f) / (b.f - a.f)
    if (u >= 0.30 && u <= 0.70 && Math.abs(u - 0.5) < distance) {
      best = { pitch: key.pitch, f }
      distance = Math.abs(u - 0.5)
    }
  }
  return best
}

function recordKeyCheck(checks, calib, keys, observation, pitch, at, name) {
  const note = { pitch, hand: CAL_SIDE, finger: CAL_FINGER }
  const check = attributeFingering({ pitch, note, keys, observation, now: at })
  const index = observation.fingertips.filter(t => t.side === CAL_SIDE && t.finger === CAL_FINGER)
  let reason = check.reason
  if (reason === 'missing-finger' && index.length === 1 && index[0].confidence >= 0.8 &&
      Math.abs(index[0].off) > airwaveMaxOff(keys.length)) reason = 'off-row'
  const drift = ['match', 'missing-finger', 'ambiguous'].includes(reason)
    ? keyDriftMm(calib, observation.fingertips, keys, pitch) : null
  const estimate = drift == null ? '' : drift === 0 ? tr('Near centre') :
    tr('About {0} mm towards {1} keys', Math.abs(drift), drift > 0 ? tr('higher') : tr('lower'))
  let result, message
  if (reason === 'match') {
    result = 'matched'
    message = tr('Right index matched {0}', name)
  } else if (reason === 'mismatch' || (reason === 'missing-finger' && drift != null)) {
    result = 'missed'
    message = tr('Missed. You played {0}', name)
    if (check.observed) message += tr('. Saw {0} finger {1}', handSide(check.observed.side), check.observed.finger)
  } else {
    result = 'unclear'
    const why = reason === 'off-row' ? tr('Right index too far forward or back. Play at the same depth as during calibration.')
      : reason === 'missing-finger' ? tr('No clear right index reading near this key.') : check.statusText
    message = tr('Unclear. You played {0}. {1}', name, why)
  }
  checks[result]++
  checks.reasons[Object.hasOwn(checks.reasons, reason) ? reason : 'other']++
  const key = keys.find(k => k.pitch === pitch)
  if (key) {
    const f = fraction(key, keys)
    const part = checks.thirds[f < 1 / 3 ? 0 : f < 2 / 3 ? 1 : 2]
    part.total++
    if (result === 'matched') part.matched++
  }
  if (estimate) message += (message.endsWith('.') ? ' ' : '. ') + estimate + '.'
  return { result, message }
}

// An estimate along the sensor's X/Z plane, for a single right-index check.
// Positive always means towards the higher notes, even if sensor X is reversed.
// This local reading is deliberately absent from the exported report.
export function keyDriftMm(calib, fingertips, keys, pitch) {
  if (!calib || !keys || keys.length < 2) return null
  const index = fingertips.filter((tip) => tip.side === CAL_SIDE && tip.finger === CAL_FINGER)
  if (index.length !== 1) return null
  const { t, off, confidence } = index[0]
  if (!(confidence >= 0.8 && Math.abs(off) <= airwaveMaxOff(keys.length) && t >= -0.02 && t <= 1.02)) return null
  const target = keys.find((k) => k.pitch === pitch)
  const span = keys[keys.length - 1].cx - keys[0].cx
  if (!target || !(span > 0)) return null
  const { a, b } = calib
  const extent = Math.hypot(b.x - a.x, b.z - a.z) / Math.abs(b.f - a.f)
  const delta = (t - (target.cx - keys[0].cx) / span) * extent
  return Number.isFinite(delta) ? Math.round(delta) : null
}

export function mountAirwaveSource({ settings, save, getKeys, keyboard = () => null, keyboardId = () => keyboard()?.id || null, inSettings = () => true,
  noteName = String, notice, platform, version, airwaveMidi, ids = {} }) {
  const el = (id) => document.getElementById(ids[id] || id)
  const select = el('fingerSource'), toggle = el('airToggle'), calibrate = el('airCalibrate'),
    exportBtn = el('airReport'), statusEl = el('airStatus'), helpEl = el('airHelp'), calEl = el('airCalState'),
    framesEl = el('airFrames'), handsEl = el('airHands'), runtimeEl = el('airRuntime'), checkEl = el('airKeyCheck')
  const middle = el('airMiddle'), undo = el('airTwoKeys'), reset = el('airReset')
  const recovery = el('airRecovery'), retry = el('airRetry')
  const walkBtn = el('airWalk'), walkUndo = el('airWalkUndo'), walkSkip = el('airWalkSkip'), walkPanel = el('airWalkPanel'),
    walkNote = el('airWalkNote')
  let lastProblem = null
  let generation = 0, attempt = 0, diagnostics = null
  const leap = createLeapTracker({ onState: (state) => {
    if (state === 'off' || state === 'connecting') { attempt++; diagnostics = null }
    render()
  } })
  let step = null              // null | 'a' | 'b' | 'lift' | 'middle' | 'raise' | 'repeat' | 'walk'
  let first = null, second = null, liftTimer = null, liftSamples = [], liftDeadline = 0, calibKeys = 0
  let firstKeyboard = null, firstPitch = null, target = null, sample = null
  // One walk and what came of it. Outcome, limit and Restore belong to the exact keys that were
  // measured, middle key included, so any new measurement starts clean and an old one keeps its
  // limit. The two totals never go back: a report shows every attempt.
  let walk = null, unwatch = null, walkProblem = null
  let walked = null            // { base, result, text } the last outcome
  const taken = new Map()      // base -> { walks, final } how often each calibration was walked
  let removed = null           // { base, w } an undone correction that Restore walk can put back
  let walksFinished = 0, walksJudged = 0
  const baseOf = (calib) => calib ? JSON.stringify([calib.a, calib.b, calib.c || null, calib.lift]) : null
  const belongs = (thing, calib = leap.calib) => !!thing && !!calib && thing.base === baseOf(calib)
  const attempts = () => taken.get(baseOf(leap.calib))
  const canWalkAgain = () => !attempts() || (!attempts().final && attempts().walks < WALK.walks)
  let checks = newChecks()
  const resetChecks = () => {
    checks = newChecks()
    checkEl.textContent = ''
    checkEl.dataset.result = ''
  }
  const rememberKeyboard = (keys) => {
    firstKeyboard = keyboardId()
    firstPitch = keys[0].pitch
    calibKeys = keys.length
  }
  const cancelCalibration = () => {
    if (liftTimer !== null) clearInterval(liftTimer)
    unwatch?.()
    walk = unwatch = walkProblem = null
    liftTimer = null; liftSamples = []; step = first = second = firstKeyboard = firstPitch = target = sample = null
  }
  const changedSincePress = (keys) => step && step !== 'a' &&
    (keyboardId() !== firstKeyboard || keys?.length !== calibKeys || keys?.[0]?.pitch !== firstPitch)
  // The saved calibration `leap.calib` was made from. Another one can take its place while the
  // card is open, and a step that builds on the old one must not outlive it.
  let loaded = null
  const dropStaleCalibration = (keys = getKeys()) => {
    const saved = settings.airCalib
    if (!saved && !leap.calib && !step) return
    if (step && (!keys || changedSincePress(keys) || !inSettings() || leap.state !== 'streaming' || !leap.fresh(2000) ||
        ((walk || target) && saved !== loaded))) {
      const walking = step === 'walk'
      cancelCalibration()
      notice(walking ? tr('Walk stopped. Your calibration is unchanged. Check the keyboard and tracking connection, then try again.')
        : tr('Calibration stopped. Check the keyboard and tracking connection, then try again.'))
    }
    // Keep the last measurement while unplugged. A different keyboard can
    // have the same model name and key count, but a different physical pose.
    if (keys && saved?.lift && saved.n === keys.length && (saved.keyboardId ?? null) === keyboardId()) {
      if (!leap.calib || saved !== loaded) {
        if (leap.calib) resetChecks()
        loaded = saved
        const base = makeCalibration(saved.a, saved.b, saved.lift)
        const key = saved.c && middleKey(base, keys)
        const withMiddle = key && key.f === saved.c.f && makeCalibration(saved.a, saved.b, saved.lift, { c: saved.c })
        // A damaged or foreign correction is ignored. The measured keys still stand.
        const withWalk = saved.w && walkPlan(base, keys) &&
          makeCalibration(saved.a, saved.b, saved.lift, { c: withMiddle ? saved.c : null, w: saved.w })
        leap.calib = withWalk || withMiddle || base
      }
      return
    }
    if (leap.calib) resetChecks()
    leap.calib = null
    checkEl.textContent = ''
  }
  let accepted = 0, rejected = 0
  const probes = () => globalThis.keylightNative?.airwave?.diagnostics
  // When Airwave keeps failing on a Mac, look once at the camera driver: after a restart or an
  // update macOS may be waiting for the person to allow it. Read-only, one look per failure,
  // however often the helper retries. Which services run is already refreshed on every retry.
  let trouble = null           // { since, asked, driver }
  const watchTrouble = (code) => {
    if (code === 'connecting') return
    if (platform !== 'Mac' || !['service-down', 'no-device'].includes(code)) { trouble = null; return }
    trouble ||= { since: performance.now(), asked: false, driver: null }
    if (trouble.asked || performance.now() - trouble.since < DRIVER_LOOK_MS || !probes()) return
    trouble.asked = true
    const mine = trouble
    probes()({ full: false }).then((found) => {
      if (mine !== trouble || !(Array.isArray(found?.extensions) || Array.isArray(found?.processes))) return
      trouble.driver = { os: 'mac', macos: found.macos, extensions: found.extensions, processes: found.processes }
      render()
    }, () => { /* unknown, not evidence of a problem */ })
  }

  const selected = () => settings.fingerSource === 'airwave'
  // Counts and the picture change on every key, so they stay out of the live region. Only
  // problems, quarter marks and the outcome are announced.
  const say = (message) => { if (walkNote.textContent !== message) walkNote.textContent = message }
  const renderWalk = (view, keys) => {
    const outcome = !step && belongs(walked)
    walkPanel.hidden = !view && !outcome
    el('airWalkLive').hidden = !view
    if (!view) { walkSkip.hidden = true; if (outcome) say(walked.text); else if (!step) say(''); return }
    const walking = view.phase === 'walk'
    el('airWalkCount').textContent = walking ? tr('{0} of {1} white keys', view.count, view.total) : tr('{0} of {1} check notes', view.note - 1, view.notes)
    el('airWalkLeft').textContent = !walking ? tr('Results appear after the last note.')
      : view.left.length > 6 ? tr('Next: {0}. Any order works.', noteName(view.next)) : tr('Still to play: {0}', view.left.map((p) => noteName(p)).join(', '))
    walkSkip.hidden = !walking
    walkSkip.textContent = tr('Skip {0}', noteName(view.next))
    const picture = walkPicture(keys, view)
    if (picture !== renderWalk.last) el('airWalkKeys').innerHTML = renderWalk.last = picture
  }
  const render = () => {
    const focused = document.activeElement
    const keys = getKeys()
    dropStaleCalibration(keys)
    const d = leap.describe()
    const r = readiness(d, platform, diagnostics || trouble?.driver)
    watchTrouble(r.code)
    if (statusEl.textContent !== r.title) statusEl.textContent = r.title
    statusEl.dataset.state = r.code
    // The helper periodically retries on its own. Leave instructions in
    // place and keep the focused button attached through these transitions.
    if (r.code !== 'connecting') {
      lastProblem = d.route === 'native-helper' && ['service-down', 'no-device', 'quiet', 'unreachable'].includes(r.code) ? r : null
    }
    recovery.hidden = !lastProblem
    retry.ariaDisabled = String(r.code === 'connecting')
    retry.textContent = r.code === 'connecting' ? tr('Checking…') : tr('Check again')
    el('airMacSteps').hidden = platform !== 'Mac' || !lastProblem || lastProblem.code === 'quiet'
    const view = walk?.view()
    const directions = {
      a: tr('Calibration 1 of 3: press the centre of a low white key with your right index finger.'),
      b: tr('Calibration 2 of 3: press a high white key at the same depth, at least a third of the keyboard away.'),
      lift: tr('Calibration 3 of 3: lift that same finger about 5 cm straight up and hold still for a moment.'),
      middle: target && tr('Press the centre of {0} with your right index finger, at the same depth as the end keys.', noteName(target.pitch)),
      raise: tr('Lift your right index finger about 5 cm straight up. Wait for the next prompt.'),
      repeat: target && tr('Press {0} again with your right index finger to confirm.', noteName(target.pitch)),
      walk: view && (view.phase === 'walk'
        ? tr('Play each white key once with your right index finger, {0} up to {1}. Aim for the middle and hold until the count goes up.', noteName(view.first), noteName(view.last))
        : tr('Check note {0} of {1}. Play {2} with your right index finger.', view.note, view.notes, noteName(view.next)))
    }
    const help = directions[step] || lastProblem?.action || r.action || (!keys ? tr('Connect a MIDI keyboard to calibrate the keys.')
      : leap.calib ? tr('Play one key with your right index finger to check alignment. Press at the same depth as during calibration.')
        : tr('Press Calibrate keys. Use your right index finger for all three steps.'))
    if (helpEl.textContent !== help) helpEl.textContent = help
    const row = !!leap.calib?.w
    calEl.textContent = row ? tr('Set, full row') : leap.calib?.c ? tr('Set, 3 keys') : leap.calib ? tr('Set') : tr('Not set')
    const plan = !step && !!keys && walkPlan(leap.calib, keys)
    walkBtn.hidden = !plan || row || belongs(removed) || !canWalkAgain()
    walkBtn.disabled = r.code !== 'tracking'
    walkBtn.textContent = attempts() ? tr('Walk again') : tr('Walk the keys')
    walkUndo.hidden = !!step || !keys || !(row || (belongs(removed) && plan))
    walkUndo.textContent = row ? tr('Undo walk') : tr('Restore walk')
    // Say what the walk is before it starts, or what stands in its way on a long keyboard.
    const about = step || !leap.calib || !keys || row || belongs(removed) ? ''
      : !walkBtn.hidden ? tr('Walk the keys is experimental. It measures each white key, asks for 12 new notes and saves only if they line up better.')
        : !plan && keys.filter((k) => !k.black).length >= WALK.minWhites
          ? tr('To walk the keys, calibrate again with white keys nearer both ends of the keyboard.') : ''
    if (el('airWalkAbout').textContent !== about) el('airWalkAbout').textContent = about
    el('airWalkAbout').hidden = !about
    renderWalk(view, keys)
    middle.hidden = !!step || row || !middleKey(leap.calib, keys)
    middle.disabled = r.code !== 'tracking' || !keys
    middle.textContent = leap.calib?.c ? tr('Redo middle key') : tr('Add middle key')
    undo.hidden = !!step || row || !leap.calib?.c
    runtimeEl.parentElement.hidden = !d.native?.runtime || ['off', 'runtime-missing'].includes(d.state)
    runtimeEl.textContent = d.native?.runtime === 'roli-airwave' ? 'ROLI Airwave Control' : d.native?.runtime === 'override' ? tr('Custom LeapC library') : 'Ultraleap'
    const current = d.state === 'streaming' && leap.fresh(2000)
    if (!current || !keys) checkEl.textContent = ''
    // Keep a live region in the accessibility tree before the first note.
    // Hide the previous result on reset or disconnection, not the listener.
    const showCheck = !step && !!leap.calib && current && !!keys
    el('airCheckRow').hidden = !showCheck
    checkEl.parentElement.hidden = !showCheck || !checkEl.textContent
    el('airWaiting').hidden = !!checkEl.textContent
    const hasChecks = !!(checks.matched || checks.missed || checks.unclear)
    el('airCountsRow').hidden = !!step || !leap.calib || (!showCheck && !hasChecks)
    el('airCheckTotals').hidden = !!step || !leap.calib || !hasChecks
    el('airTotals').textContent = checkTotals(checks)
    handsEl.parentElement.hidden = !current
    handsEl.textContent = tr('Left {0}{1}right {2}', d.leftFingers, dot(), d.rightFingers)
    framesEl.textContent = current
      ? tr('{0}{1}{2} fps', countText(d.frames, '{0} frame', '{0} frames'), dot(), d.framesPerSecond || '…')
      : d.frames ? tr('{0} frames received', d.frames) : tr('None yet')
    toggle.textContent = d.state === 'off' ? tr('Connect') : tr('Disconnect')
    calibrate.disabled = !step && (r.code !== 'tracking' || !keys)
    calibrate.textContent = step === 'walk' ? tr('Cancel walk') : step ? tr('Cancel calibration') : tr('Calibrate keys')
    if ((focused === retry && recovery.hidden) || (focused === middle && middle.hidden) ||
        (focused === undo && undo.hidden) || (focused === reset && el('airCheckTotals').hidden) ||
        (focused === walkBtn && walkBtn.hidden) || (focused === walkUndo && walkUndo.hidden) ||
        (focused === walkSkip && (walkSkip.hidden || walkPanel.hidden))) {
      const next = calibrate.disabled ? el('airHeading') : calibrate
      next.focus({ preventScroll: true })
    }
    select.value = selected() ? 'airwave' : 'camera'
  }
  const snapshot = () => ({ version, platform, selected: selected(), leap: leap.describe(),
    airwaveMidi: airwaveMidi(), diagnostics, calibrationAccepted: accepted, calibrationRejected: rejected,
    aligned: checks.matched, checked: checks.matched + checks.missed + checks.unclear,
    checks: structuredClone(checks), points: leap.calib?.c ? 3 : leap.calib ? 2 : 0,
    walk: { inUse: !!leap.calib?.w, finished: walksFinished, judged: walksJudged,
      last: belongs(walked, leap.calib || settings.airCalib) ? structuredClone(walked.result) : null } })

  select.onchange = () => {
    generation++
    settings.fingerSource = select.value === 'airwave' ? 'airwave' : 'camera'
    save()
    if (!selected()) { cancelCalibration(); leap.stop() }
    render()
  }
  toggle.onclick = () => {
    generation++
    cancelCalibration()
    checkEl.textContent = ''
    if (leap.state === 'off') {
      if (!selected()) { settings.fingerSource = 'airwave'; save() }
      leap.resetStats()
      accepted = rejected = 0
      resetChecks()
      leap.start()
    } else leap.stop()
    render()
  }
  calibrate.onclick = () => {
    if (step) cancelCalibration()
    else { step = 'a'; checkEl.textContent = '' }
    render()
  }
  retry.onclick = () => {
    if (!lastProblem || leap.state === 'connecting') return
    generation++
    trouble = null
    leap.reconnect()
  }
  reset.onclick = () => { resetChecks(); render() }
  const applyCalibration = (calib, success, walkResult = null) => {
    leap.calib = calib
    settings.airCalib = loaded = { ...calib, n: calibKeys, keyboardId: firstKeyboard }
    cancelCalibration()
    resetChecks()
    const stored = save() !== false
    notice(stored ? success : tr('Calibration is active for this session. It could not be saved.'))
    if (!stored && belongs(walked)) {
      walked.text = !calib.w ? tr('Not saved. Your earlier calibration is back for now.')
        : walkResult ? walkOutcome(walkResult, false, false) : tr('Not saved. The walk works until Keylight closes.')
    }
    render()
  }
  middle.onclick = () => {
    const keys = getKeys()
    dropStaleCalibration(keys)
    if (step || !inSettings() || !selected() || !keys) return
    if (!leap.fresh(2000)) { render(); notice(tr('Wait for live tracking, then try the middle key again.')); return }
    target = middleKey(leap.calib, keys)
    if (!target) return
    rememberKeyboard(keys)
    step = 'middle'
    checkEl.textContent = ''
    render()
  }
  undo.onclick = () => {
    const keys = getKeys()
    dropStaleCalibration(keys)
    if (step || !leap.calib?.c || !keys) return
    rememberKeyboard(keys)
    const { a, b, lift } = leap.calib
    applyCalibration(makeCalibration(a, b, lift), tr('Original two-key calibration restored'))
  }
  // The correction lives beside the measured keys, so taking it off is just leaving it out.
  walkUndo.onclick = () => {
    const keys = getKeys()
    dropStaleCalibration(keys)
    if (step || !leap.calib || !keys) return
    const { a, b, c = null, w, lift } = leap.calib
    const back = w ? null : belongs(removed) && removed.w
    if (!w && !back) return
    const calib = makeCalibration(a, b, lift, { c, w: back })
    if (!calib) return
    const base = baseOf(calib)
    removed = w ? { base, w } : null
    if (belongs(walked)) walked.text = w ? tr('The walk is off and your earlier calibration is back.') : tr('The walk is on again.')
    rememberKeyboard(keys)
    applyCalibration(calib, w ? tr('Earlier calibration restored') : tr('Walk restored'))
  }
  walkBtn.onclick = () => {
    const keys = getKeys()
    dropStaleCalibration(keys)
    if (step || !inSettings() || !selected() || !keys || leap.calib?.w || !canWalkAgain()) return
    if (!leap.fresh(2000)) { render(); notice(tr('Wait for live tracking, then walk the keys.')); return }
    walk = createWalk({ calib: leap.calib, keys })
    if (!walk) return
    rememberKeyboard(keys)
    step = 'walk'
    checkEl.textContent = ''
    say('')
    unwatch = leap.onFrame((at) => { if (walk.busy && stillWalking()) onWalk(walk.frame(at, leap.sampleFinger(CAL_SIDE, CAL_FINGER, { at }))) })
    // Frames may stop in the middle of a key, and leaving Settings must end the walk promptly.
    liftTimer = setInterval(() => { if (stillWalking()) onWalk(walk.tick(performance.now())) }, 100)
    render()
  }
  // The timer notices within 0.1 s that Settings was left, the keyboard changed or frames stopped.
  // A note, frame or click can come first, so each one looks too: a stale walk must never finish.
  const stillWalking = () => !!walk && stillGoing()
  const stillGoing = () => {
    dropStaleCalibration()
    if (!step) render()
    return !!step
  }
  walkSkip.onclick = () => { if (stillWalking()) onWalk(walk.skip()) }
  // `walk` decides; this only words what happened and, after a clear win, saves it.
  const onWalk = (events) => {
    if (!events.length) return
    let told = false           // one key can fail as the next is pressed: its message comes first
    for (const e of events) {
      const name = e.pitch == null ? '' : noteName(e.pitch), view = walk.view()
      const why = WALK_REASONS[e.reason] || REASONS[e.reason] || ''
      if (e.type === 'accepted' || e.type === 'counted') {
        accepted++
        if (!told && (walkProblem === e.pitch || walkProblem === true)) { walkProblem = null; say('') }
      } else if (e.type === 'again') {
        rejected++
        told = true
        walkProblem = e.pitch
        say(tr('{0} was not counted. {1} Play {2} again, try {3} of {4}.', name, why, name, e.attempt + 1, WALK.tries))
      } else if (e.type === 'skipped') {
        if (told && !e.reason) continue
        if (e.reason) rejected++
        told = true
        walkProblem = true
        say(e.reason ? tr('{0} skipped after {1} tries. {2}', name, WALK.tries, why) : tr('{0} skipped.', name))
      } else if (e.type === 'wrong') {
        rejected++
        if (told) continue
        walkProblem = true
        say(e.wanted != null ? tr('That was {0}. Play {1}.', name, noteName(e.wanted)) : tr('{0} is not part of the walk. Only the white keys count for now.', name))
      } else if (e.type === 'milestone' && walkProblem === null) {
        say(tr('{0} of {1} white keys done.', view.count, view.total))
      } else if (e.type === 'check') {
        walkProblem = null
        say(tr('White keys done. Now play 12 notes to check them.'))
      } else if (e.type === 'done') {
        finishWalk(e)
        return
      }
    }
    render()
  }
  const finishWalk = ({ verdict, calib }) => {
    const base = baseOf(leap.calib), final = finalVerdict(verdict), result = walk.result
    taken.set(base, { walks: (taken.get(base)?.walks || 0) + 1, final })
    walksFinished++
    if (final) walksJudged++
    walked = { base, result: { ...result, verdict }, text: '' }
    walked.text = walkOutcome(walked.result, canWalkAgain())
    if (calib) { removed = null; applyCalibration(calib, tr('Full-row calibration saved'), walked.result); return }
    cancelCalibration()
    render()
  }
  exportBtn.onclick = async () => {
    // Keep the failure the player chose to report. A helper can retry faster
    // than the system checks finish, without the player ending the session.
    const mine = generation, started = attempt, observed = snapshot()
    let result = null
    exportBtn.disabled = true
    try { const run = probes(); result = run ? await run({ full: true }) : null } catch (_e) { /* unavailable */ }
    exportBtn.disabled = false
    if (mine !== generation) { notice(tr('Tracking changed during the check. Export the report again.')); return }
    if (started === attempt) { diagnostics = result; render() }
    downloadFile(new Blob([airwaveReport({ ...observed, diagnostics: result })], { type: 'text/plain;charset=utf-8' }), 'keylight-airwave-report.txt')
    notice(tr('Airwave report download requested. Review it before sharing.'))
  }
  // Step 3: wait for the same finger to be lifted and held steady, then fix which way "up" is.
  const watchLift = () => {
    const rest = second.y
    liftDeadline = performance.now() + LIFT_TIMEOUT_MS
    liftSamples = []
    liftTimer = setInterval(() => {
      if (!stillGoing() || step !== 'lift') return
      if (performance.now() > liftDeadline) { cancelCalibration(); rejected++; notice(tr('Could not see the finger lifted. Start the calibration again.')); render(); return }
      const got = leap.sampleFinger(CAL_SIDE, CAL_FINGER)
      // On a tilted keyboard, sliding along the key row can change Y more
      // than a lift. All four samples must stay near the second key in X/Z.
      if (!got.ok || Math.hypot(got.point.x - second.x, got.point.z - second.z) > 35 ||
          Math.abs(got.point.y - rest) < 25) { liftSamples = []; return }
      liftSamples.push(got.point.y)
      liftSamples = liftSamples.slice(-4)
      if (liftSamples.length < 4 || Math.max(...liftSamples) - Math.min(...liftSamples) > 10) return
      const raised = liftSamples.reduce((sum, y) => sum + y, 0) / liftSamples.length
      const calib = makeCalibration(first, second, liftDirection(rest, raised))
      if (!calib) { cancelCalibration(); rejected++; notice(tr('The lift was unclear. Start the calibration again.')); render(); return }
      applyCalibration(calib, tr('Airwave key calibration saved'))
    }, 150)
  }
  // Wait for a real lift between taps. Two MIDI messages from one press
  // (or a cached frame) must not count as two measurements.
  const watchMiddleLift = () => {
    liftDeadline = performance.now() + LIFT_TIMEOUT_MS
    liftTimer = setInterval(() => {
      if (!stillGoing() || step !== 'raise') return
      if (performance.now() > liftDeadline) {
        cancelCalibration()
        rejected++
        notice(tr('Could not see a lift. Your previous calibration is unchanged.'))
        render()
        return
      }
      const { ok, point } = leap.sampleFinger(CAL_SIDE, CAL_FINGER)
      if (!ok || (point.y - sample.y) * leap.calib.lift < 25 ||
          Math.hypot(point.x - sample.x, point.z - sample.z) > 35) return
      clearInterval(liftTimer)
      liftTimer = null
      step = 'repeat'
      render()
    }, 60)
  }
  const takeMiddle = point => {
    const { a, b, lift } = leap.calib
    if (!makeCalibration(a, b, lift, { c: point })) {
      rejected++
      notice(tr('That press was too far from the calibrated row. Check the key and press at the same depth as the end keys.'))
      return
    }
    if (step === 'middle') {
      sample = point
      accepted++
      step = 'raise'
      watchMiddleLift()
      render()
      return
    }
    // Measure both samples against the original endpoints, including on a
    // redo. A previous correction must not influence its replacement.
    const dx = b.x - a.x, dz = b.z - a.z
    const apart = Math.abs((point.x - sample.x) * dx + (point.z - sample.z) * dz) / Math.hypot(dx, dz)
    if (apart > 8 || Math.abs(point.y - sample.y) > 15) {
      rejected++
      sample = null
      step = 'middle'
      notice(tr('The two readings differed. Try both presses again. Your calibration is unchanged.'))
      render()
      return
    }
    const c = { f: point.f, x: (sample.x + point.x) / 2, y: (sample.y + point.y) / 2, z: (sample.z + point.z) / 2 }
    const calib = makeCalibration(a, b, lift, { c })
    if (!calib) { rejected++; cancelCalibration(); notice(tr('Middle key not saved. Try again.')); render(); return }
    accepted++
    applyCalibration(calib, tr('Middle key saved. Check the keys on both sides.'))
  }
  const timer = setInterval(render, 1000)   // frame counters and "stopped streaming" are time based
  render()

  const api = {
    tracker: leap,
    selected,
    keyboardChanged: render,
    report: () => airwaveReport(snapshot()),
    // Called for every genuine key press. During calibration the press fixes where a known
    // key is in the sensor's space; it never changes what is played or scored.
    onNoteOn(pitch, at = performance.now()) {
      if (!selected() || !inSettings()) return false
      if (!step) {
        if (!leap.calib || leap.state !== 'streaming') return false
        dropStaleCalibration()
        if (!leap.calib) return false
        const keys = getKeys(), observation = leap.getObservation()
        const check = recordKeyCheck(checks, leap.calib, keys, observation, pitch, at, noteName(pitch))
        checkEl.dataset.result = check.result
        checkEl.textContent = check.message
        render()
        return true
      }
      if (step === 'lift' || step === 'raise') return true
      // Both of these build on the calibration in use, which may just have been replaced.
      if ((walk || target) && !stillGoing()) return true
      const keys = getKeys()
      if (changedSincePress(keys)) { render(); return true }
      if (step === 'walk') {
        onWalk(walk.press(pitch, at, leap.sampleFinger(CAL_SIDE, CAL_FINGER, { at }), (using) => leap.getObservation(using)))
        return true
      }
      const index = keys ? keys.findIndex((key) => key.pitch === pitch) : -1
      if (index < 0 || keys.length < 2) { notice(tr('Check the connected keyboard and its range, then press the key again.')); return true }
      if (target && pitch !== target.pitch) {
        rejected++
        notice(tr('Press the white key {0} with your right index finger.', noteName(target.pitch)))
        return true
      }
      const f = fraction(keys[index], keys)
      const got = leap.sampleFinger(CAL_SIDE, CAL_FINGER, { at })
      if (!got.ok) { rejected++; notice(REASONS[got.reason] || tr('Press again')); return true }
      const point = { ...got.point, f }
      if (target) { takeMiddle(point); return true }
      if (step === 'a') {
        first = point; step = 'b'; accepted++
        rememberKeyboard(keys)
        render()
        return true
      }
      if (!makeCalibration(first, point, 1)) { rejected++; notice(tr('Those presses were too close together. Try a key further away.')); return true }
      accepted++
      second = point
      step = 'lift'
      render()
      watchLift()
      return true
    },
    stop() { generation++; clearInterval(timer); cancelCalibration(); leap.stop() }
  }
  window.addEventListener('pagehide', api.stop)
  return api
}
