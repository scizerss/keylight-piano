// Run with node scripts/test-setup-flow.js. The first-run setup and Connect screen logic (renderer/setup-flow.js,
// renderer/keyboard-profiles.js): steps per choice, Back keeps choices, old saved ids, device rows, the banner, the support email.
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const vm = require('node:vm')

const load = (name) => import(pathToFileURL(path.join(__dirname, '..', 'renderer', name)).href)

test('one ROLI or LUMI choice; old ids map onto the new ones', async () => {
  const P = await load('keyboard-profiles.js')
  assert.deepEqual(P.listProfiles().map((p) => p.id), ['roli', 'partykeys', 'midi', 'screen'])
  for (const old of ['lumi24', 'piano49', 'two24']) assert.equal(P.normalizeChoice(old), 'roli', old)
  assert.equal(P.normalizeChoice('other'), 'midi')
  for (const odd of ['', 'nope', null, undefined, 3]) assert.equal(P.normalizeChoice(odd), '', String(odd))
  assert.equal(P.profileById('lumi24').id, 'roli', 'a saved lumi24 still reads as a choice')
  assert.equal(P.profileById('other').id, 'midi')
  assert.equal(P.profileById('roli').keys, 0, 'ROLI or LUMI leaves the count on Automatic (24, 48 or 49 is read from the keyboard)')
  assert.equal(P.profileById('screen').keys, null)
  // the PartyKeys card: Automatic keys, lights on (beta), a connect step like any keyboard, and the lights wording stays beta until the hardware test
  const party = P.profileById('partykeys')
  assert.deepEqual([party.keys, party.lights, party.detail], [0, true, 'Check with Test lights'])
  assert.deepEqual(P.stepsFor('partykeys'), ['pick', 'connect', 'ready'])
  assert.equal(P.normalizeChoice('partykeys'), 'partykeys')
  assert.doesNotMatch(party.sub + party.detail, /[—–]/, 'no em dash in the card')
  assert.match(P.listProfiles(false, { touch: true }).at(-1).sub, /iPhone or iPad/)
  assert.doesNotMatch(P.listProfiles().at(-1).sub, /iPhone/, 'desktop wording for the on-screen keys')
  for (const p of P.listProfiles()) assert.match(P.glyphSVG(p.glyph), /^<svg /)
  const copy = P.listProfiles(); copy[0].name = 'changed'
  assert.notEqual(P.listProfiles()[0].name, 'changed', 'listProfiles hands out copies')
})

test('steps per choice: a keyboard is connected, the screen finishes at once', async () => {
  const F = await load('setup-flow.js')
  assert.deepEqual(F.planFor('roli'), ['welcome', 'pick', 'connect', 'level', 'ready'])
  assert.deepEqual(F.planFor('midi'), ['welcome', 'pick', 'connect', 'level', 'ready'])
  assert.deepEqual(F.planFor('lumi24'), ['welcome', 'pick', 'connect', 'level', 'ready'], 'old id')
  assert.deepEqual(F.planFor('screen'), ['welcome', 'pick', 'level'], 'on-screen keys: the level question after the picker')
  assert.deepEqual(F.planFor(''), ['welcome', 'pick'], 'nothing chosen yet: the picker is the last step known')
  assert.deepEqual(F.planFor('roli', { first: false }), ['pick', 'connect', 'ready'], 'run from Settings: no welcome and no level question')
  assert.deepEqual(F.planFor('screen', { first: false }), ['pick'], 'run from Settings never asks the level again')
  assert.deepEqual(F.planFor('roli', { connectOnly: true }), ['connect'], 'Settings > Connect a Bluetooth keyboard')
  assert.equal(F.nextStep(F.planFor('roli'), 'welcome'), 'pick')
  assert.equal(F.nextStep(F.planFor('roli'), 'pick'), 'connect')
  assert.equal(F.nextStep(F.planFor('roli'), 'connect'), 'level')
  assert.equal(F.nextStep(F.planFor('roli'), 'level'), 'ready')
  assert.equal(F.nextStep(F.planFor('roli'), 'ready'), null, 'finished')
  assert.equal(F.nextStep(F.planFor('screen'), 'pick'), 'level')
  assert.equal(F.nextStep(F.planFor('screen'), 'level'), null, 'on-screen keys finish from the level question')
  for (const plan of [F.planFor('roli'), F.planFor('screen'), F.planFor('midi', { first: false })]) for (const s of plan) assert.ok(F.SETUP_STEPS.includes(s), s)
})

test('the level answer: defaults per path, skip changes nothing, the last screen follows it', async () => {
  const F = await load('setup-flow.js')
  assert.deepEqual(F.EXPERIENCES.map((e) => e.id), ['new', 'some', 'experienced'])
  assert.deepEqual(F.experienceDefaults('new'), { experience: 'new', labels: 'fingers', rate: 0.75, handGuide: 'auto', handGuideRuns: 0 })
  assert.equal(F.experienceDefaults('some').labels, 'names')
  assert.equal(F.experienceDefaults('some').handGuide, 'off')
  assert.equal(F.experienceDefaults('experienced').labels, 'off')
  assert.equal(F.experienceDefaults('experienced').handGuide, 'off')
  for (const odd of ['', 'nope', null, undefined]) assert.deepEqual(F.experienceDefaults(odd), {}, 'skipped: ' + odd)
  assert.equal(F.readyView('new').go, 'lesson')
  assert.equal(F.readyView('some').go, 'lesson')
  assert.equal(F.readyView('some').altGo, 'level', 'Know a little can find its level')
  assert.equal(F.readyView('some').alt, 'Find my level')
  assert.equal(F.readyView('experienced').go, 'songs')
  assert.equal(F.readyView('').go, 'lesson', 'skipped: the first lesson as before')
  for (const id of ['', 'new', 'some', 'experienced']) for (const v of Object.values(F.readyView(id))) if (typeof v === 'string') assert.doesNotMatch(v, /\u2014/)
  assert.deepEqual([...F.GOAL_CHOICES], [5, 10, 15])
})

test('Back returns to the step you came from and keeps the choice', async () => {
  const F = await load('setup-flow.js')
  const settings = { kbChoice: '' }
  let history = ['welcome']
  assert.equal(F.canGoBack(history), false, 'nothing to go back to on the welcome')
  history = F.pushStep(history, F.nextStep(F.planFor(settings.kbChoice), 'welcome'))
  settings.kbChoice = 'roli'
  history = F.pushStep(history, F.nextStep(F.planFor(settings.kbChoice), 'pick'))
  assert.deepEqual(history, ['welcome', 'pick', 'connect'])
  assert.deepEqual(F.pushStep(history, 'connect'), history, 'the same step twice is one entry')
  history = F.backStep(history)
  assert.equal(history.at(-1), 'pick')
  assert.equal(settings.kbChoice, 'roli', 'the choice is still made')
  settings.kbChoice = 'midi'   // change your mind on the way back
  history = F.pushStep(history, F.nextStep(F.planFor(settings.kbChoice), 'pick'))
  assert.deepEqual(history, ['welcome', 'pick', 'connect'])
  history = F.pushStep(history, F.nextStep(F.planFor(settings.kbChoice), 'connect'))
  assert.deepEqual(history, ['welcome', 'pick', 'connect', 'level'])
  history = F.backStep(history)
  assert.equal(history.at(-1), 'connect', 'Back from the level question returns to connect')
  history = F.backStep(F.backStep(F.backStep(history)))
  assert.deepEqual(history, ['welcome'], 'Back never empties the history')
})

test('keyboard words from keyboardInfo()', async () => {
  const F = await load('setup-flow.js')
  assert.equal(F.keysText({ keys: 24, blocks: 1 }), '24 keys')
  assert.equal(F.keysText({ keys: 48, blocks: 2, joined: true }), '48 keys, two joined')
  assert.equal(F.keysText({ keys: 48, blocks: 2, joined: false }), '48 keys, two keyboards')
  assert.equal(F.keysText({ keys: 49, blocks: 1 }), '49 keys')
  assert.equal(F.keysText({ keys: 0 }), '')
  assert.equal(F.keysText(null), '')
  assert.equal(F.connectedText({ name: 'LUMI Keys', keys: 24, blocks: 1 }), 'Connected: LUMI Keys, 24 keys.')
  assert.equal(F.connectedText(null, 'USB MIDI'), 'Connected: USB MIDI.')
  assert.match(F.connectCopy('roli').copy, /Snap them together/)
  assert.match(F.connectCopy('midi', { ios: true }).copy, /Bluetooth/)
})

test('device rows: connect, pairing prompt, 25 s timeout, identify twins', async () => {
  const F = await load('setup-flow.js')
  const dev = (state, extra = {}) => ({ id: 'a', name: 'LUMI Keys 1', state, ...extra })
  assert.equal(F.rowView(dev('found')).action, 'connect')
  assert.equal(F.rowView(dev('found', { known: true })).status, 'Used before')
  const tapped = F.rowView(dev('found'), { since: 1000, now: 3000 })
  assert.ok(tapped.busy && !tapped.action, 'a tap shows a spinner at once, before the device answers')
  assert.ok(F.rowView(dev('connecting'), { since: 1000, now: 5000 }).busy)
  assert.equal(F.CONNECT_TIMEOUT_MS, 25000)
  const pairing = F.rowView(dev('connecting'), { since: 1000, now: 9000 })
  assert.ok(pairing.busy && !pairing.action)
  assert.match(pairing.status, /tap Pair/)
  assert.ok(F.rowView(dev('connecting'), { since: 1000, now: 25999 }).busy)
  const late = F.rowView(dev('connecting'), { since: 1000, now: 1000 + F.CONNECT_TIMEOUT_MS })
  assert.equal(late.button, 'Try again'); assert.equal(late.tone, 'warn')
  assert.equal(F.rowView(dev('connected'), { since: 1000, now: 99999 }).tone, 'ok', 'connected beats the timeout')
  assert.equal(F.rowView(dev('connected')).action, null, 'one keyboard: nothing to identify')
  assert.equal(F.rowView(dev('connected'), { several: true }).action, 'identify')
  assert.ok(F.rowView(dev('reconnecting')).busy)
  assert.equal(F.rowView(dev('lost')).action, 'connect')
  assert.ok(F.rowView(dev('lost'), { since: 1000, now: 2000 }).busy, 'Connect on a lost keyboard shows the spinner too')
  for (const state of ['connecting', 'found', 'lost']) assert.equal(F.rowView(dev(state), { since: -1, now: 3000 }).button, 'Try again', 'a failed attempt says so at once, even in the first seconds after launch: ' + state)
  assert.equal(F.rowView(dev('lost'), { since: 1000, now: 1000 + F.CONNECT_TIMEOUT_MS }).button, 'Try again', 'and can time out')
  const sorted = F.sortDevices([{ id: '2', name: 'LUMI Keys 2', state: 'found' }, { id: '1', name: 'LUMI Keys 1', state: 'found' }, { id: '3', name: 'ROLI Piano', state: 'connected' }, null])
  assert.deepEqual(sorted.map((d) => d.id), ['3', '1', '2'])
})

test('connection banner: no flicker on reopen, lost, reconnecting, reconnected, never stays', async () => {
  const F = await load('setup-flow.js')
  let s = F.bannerStart()
  s = F.bannerTick(F.bannerEvent(s, { connected: false }, 0), 5000)
  assert.equal(s.show, null, 'no keyboard at launch is not a lost keyboard')
  s = F.bannerEvent(s, { connected: true, name: 'LUMI Keys' }, 100)
  s = F.bannerEvent(s, { connected: false }, 1000)
  s = F.bannerTick(s, 1000 + F.LOST_GRACE_MS - 1)
  assert.equal(s.show, null, 'a port reopening within the grace time shows nothing')
  s = F.bannerEvent(s, { connected: true }, 1600)
  s = F.bannerTick(s, 1700)
  assert.equal(s.show, null, 'and coming straight back is not "Reconnected"')
  s = F.bannerTick(F.bannerEvent(s, { connected: false }, 2000), 2000 + F.LOST_GRACE_MS)
  assert.equal(s.show, 'lost')
  assert.match(F.bannerText(s).text, /^LUMI Keys disconnected\. Turn it back on and Keylight reconnects\.$/)
  s = F.bannerEvent(s, { connected: false, reconnecting: true }, 4000)
  assert.equal(s.show, 'reconnecting'); assert.ok(F.bannerText(s).spin)
  s = F.bannerEvent(s, { connected: true }, 4500)
  assert.equal(s.show, 'reconnected'); assert.equal(F.bannerText(s).text, 'Reconnected')
  s = F.bannerTick(s, 4500 + F.RECONNECTED_MS)
  assert.equal(s.show, null, 'Reconnected goes after 2 s')
  s = F.bannerTick(F.bannerEvent(s, { connected: false }, 10000), 10000 + F.LOST_GRACE_MS)
  s = F.bannerTick(s, 10000 + F.LOST_GRACE_MS + F.SHOW_MAX_MS)
  assert.equal(s.show, null, 'a lost notice does not cover the player for long')
  s = F.bannerTick(s, 30000)
  assert.equal(s.show, null, 'and does not come back by itself')
  s = F.bannerEvent(s, { connected: true }, 40000)
  assert.equal(s.show, 'reconnected', 'coming back after the notice went still says Reconnected')
  // still off long after the notice went: switching it back on says "Reconnecting" again
  s = F.bannerTick(F.bannerEvent(s, { connected: false }, 50000), 50000 + F.LOST_GRACE_MS)
  s = F.bannerTick(s, 50000 + F.LOST_GRACE_MS + F.SHOW_MAX_MS)
  assert.equal(s.show, null)
  s = F.bannerEvent(s, { connected: false, reconnecting: true }, 70000)
  assert.equal(s.show, 'reconnecting', 'a fresh reconnect attempt is shown after the lost notice timed out')
  s = F.bannerEvent(s, { connected: false, reconnecting: false }, 71000)
  assert.equal(s.reconnecting, false, 'a failed attempt clears the reconnecting flag')
  assert.equal(s.show, null, 'and its spinner goes with it')
  // a second loss after reconnecting is a new loss
  s = F.bannerEvent(s, { connected: true }, 80000)
  s = F.bannerTick(F.bannerEvent(s, { connected: false }, 90000), 90000 + F.LOST_GRACE_MS)
  assert.equal(s.show, 'lost', 'each loss gets its own notice')
  for (const show of ['lost', 'reconnecting', 'reconnected']) assert.doesNotMatch(F.bannerText({ show, name: 'X' }).text, /—/)
})

test('support email carries the detected keyboard', async () => {
  const F = await load('setup-flow.js')
  const url = F.supportMailto({ name: 'Mystery Keys 61', keys: 61, platform: 'iPhone', version: '1.0.0' })
  assert.ok(url.startsWith('mailto:support@keylightpiano.app?subject='))
  const q = new URLSearchParams(url.slice(url.indexOf('?') + 1))
  assert.equal(q.get('subject'), 'Keyboard not listed: Mystery Keys 61')
  assert.match(q.get('body'), /Keyboard: Mystery Keys 61\nKeys: 61\nDevice: iPhone\nKeylight: 1\.0\.0/)
  assert.match(F.supportDetails({}), /Keyboard: not detected\nKeys: unknown/)
})

test('a Bluetooth row claims only a Bluetooth port with the same name', () => {
  // The pure rule lives inside setupDeviceRows (app.js); run just that slice, as test-pair-midi.js does.
  const source = readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8')
  const slice = source.slice(source.indexOf('const kbName = '), source.indexOf('const taken = new Set()'))
  assert.ok(slice.includes('sameKb') && slice.includes('blePort'), 'the slice still holds the naming rules')
  const ctx = vm.createContext({ __kb: null })
  vm.runInContext(slice + '\n__kb = { kbName, sameKb, blePort }', ctx, { filename: 'renderer/app.js (device row naming)' })
  const { kbName, sameKb, blePort } = ctx.__kb

  assert.equal(kbName('LUMI Keys BLOCK Bluetooth'), 'lumi keys', 'the Mac port suffix and BLOCK both come off')
  assert.ok(sameKb('LUMI Keys BLOCK Bluetooth', 'LUMI Keys 1'), 'a numbered Bluetooth name matches its block port')
  assert.ok(sameKb('LUMI Keys BLOCK', 'LUMI Keys 1'), 'and the port without the suffix does too')
  assert.ok(sameKb('ROLI Piano BLOCK', 'ROLI Piano'), 'the plain containment rule still holds')
  assert.ok(!sameKb('ROLI Piano', 'LUMI Keys 1'), 'different keyboards do not match')
  assert.ok(!sameKb('Bluetooth Keyboard', 'LUMI Keys 1'), 'the generic iOS name never matches')

  assert.equal(blePort({ name: 'LUMI Keys BLOCK', transport: 'usb' }), false, 'a USB port is never claimed by a Bluetooth row')
  assert.equal(blePort({ name: 'LUMI Keys BLOCK', transport: 'ble' }), true)
  assert.equal(blePort({ name: 'LUMI Keys BLOCK' }), true, 'desktop Web MIDI has no transport and goes by the name')
})

test('Set key range reads the end keys in press order even within a single frame', () => {
  const source = readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8')
  const slice = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)))
  const heard = []
  const ctx = vm.createContext({
    performance: { now: () => 10 }, requestAnimationFrame() {}, $: () => ({ children: [] }),
    document: { querySelector: () => null }, drawnKeyIndex: () => -1, onSetupKey: (pitch) => heard.push(pitch),
    held: new Set(), letGoAt: new Map(), noteVel: new Map(), songRecording: null, homeLight: null,
    IS_NATIVE_HOST: false, SCREEN_CHANNEL: 32, screen: 'home', tourIsOpen: () => false, routeToJam: () => false,
    initAudio() {}, noteOn() {}, noteOff() {}, logMidi() {}, tvKeys() {}, learnLengthFromNotes() {}, calibrateFromNote() {}
  })
  vm.runInContext([
    slice('const setup = {', 'const ble ='),
    slice('const heldChannels =', 'function releaseInputs('),
    slice('function setupKeysTick()', 'function drawnKeyIndex('),
    'setup.open = true'
  ].join('\n'), ctx)

  // A tap on the left and a hold on the right, both before the next paint.
  ctx.handleNoteOn(36, 90)
  ctx.handleNoteOff(36)
  ctx.handleNoteOn(84, 90)
  ctx.setupKeysTick()
  assert.deepEqual(heard.splice(0), [36, 84])
  ctx.setupKeysTick()
  assert.deepEqual(heard, [], 'holding a key does not repeat it')
  ctx.handleNoteOff(84)
  ctx.handleNoteOn(84, 80)
  ctx.handleNoteOff(84)
  ctx.handleNoteOn(36, 80)
  ctx.handleNoteOff(36)
  ctx.setupKeysTick()
  assert.deepEqual(heard, [84, 36], 'two short taps keep their order, even with the same timestamp')
})
