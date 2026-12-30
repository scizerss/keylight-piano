// The compact (phone) speed chip in the player HUD: node scripts/test-player-hud.js
// With a custom rate (0.6, 0.8) none of the four buttons is selected; the chip must still show the rate and open the list.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

async function main() {
  const root = path.join(__dirname, '..', 'renderer')
  const hud = await import(pathToFileURL(path.join(root, 'player-hud.js')).href)
  const { formatWaitNotes } = await import(pathToFileURL(path.join(root, 'views.js')).href)
  let n = 0
  const check = (label, fn) => { fn(); n++; process.stdout.write('ok ' + label + '\n') }

  check('Wait notes are spoken in pitch order and grouped by hand', () => {
    assert.equal(formatWaitNotes([]), '')
    assert.equal(formatWaitNotes([{ pitch: 60, hand: 'right' }]), 'Next: C, right hand')
    assert.equal(formatWaitNotes([55, 48, 52].map((pitch) => ({ pitch, hand: 'left' }))), 'Next: C E G, left hand')
    assert.equal(formatWaitNotes([{ pitch: 61 }, { pitch: 43, hand: 'left' }]), 'Next: G, left hand; C sharp, right hand')
    assert.equal(formatWaitNotes([73, 61, 61].map((pitch) => ({ pitch, hand: 'right' }))), 'Next: C sharp 4 C sharp 5, right hand')
  })

  check('the chip names the current rate, custom ones included', () => {
    assert.equal(hud.speedChipLabel(0.6), '60%')
    assert.equal(hud.speedChipLabel(0.8), '80%')
    assert.equal(hud.speedChipLabel(0.5), '50%')
    assert.equal(hud.speedChipLabel(0.75), '75%')
    assert.equal(hud.speedChipLabel(1), '100%')
    assert.equal(hud.speedChipLabel(0.333333), '33%')
    assert.equal(hud.speedChipLabel(NaN), 'Speed')
  })
  check('a tap on the closed chip opens the list, whether or not a button was hit (no button is selected for a custom rate)', () => {
    assert.equal(hud.compactSpeedClick({ compact: true, open: false, onButton: false }), 'open')
    assert.equal(hud.compactSpeedClick({ compact: true, open: false, onButton: true }), 'open')
  })
  check('an open list takes a choice from a button and ignores its padding; the wide layout is untouched', () => {
    assert.equal(hud.compactSpeedClick({ compact: true, open: true, onButton: true }), 'choose')
    assert.equal(hud.compactSpeedClick({ compact: true, open: true, onButton: false }), 'ignore')
    assert.equal(hud.compactSpeedClick({ compact: false, open: false, onButton: true }), 'pass')
  })
  check('the page feeds the chip: app.js sets data-rate and the compact CSS shows it when no button is selected', () => {
    const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8')
    assert.match(app, /speedTrack'\)\.dataset\.rate = speedChipLabel\(/)
    const css = fs.readFileSync(path.join(root, 'player.css'), 'utf8')
    assert.match(css, /\.speed-track\.compact:not\(:has\(button\.on\)\)::before \{ content: attr\(data-rate\)/)
  })
  // ---- the real mount, on a small fake DOM: custom rate 0.6 selects no button ----
  const mkEl = (extra = {}) => {
    const classes = new Set(), listeners = {}, attrs = {}
    const el = {
      listeners, attrs, dataset: {}, style: {}, children: [], hidden: false, parent: null,
      classList: { add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)), contains: (c) => classes.has(c), toggle(c, on) { (on ?? !classes.has(c)) ? classes.add(c) : classes.delete(c) } },
      addEventListener(t, f, cap) { (listeners[t] ||= []).push({ f, cap: !!cap }) },
      setAttribute(k, v) { attrs[k] = String(v) }, getAttribute: (k) => (k in attrs ? attrs[k] : null), removeAttribute(k) { delete attrs[k] },
      closest(sel) { return sel === 'button' && el.tag === 'button' ? el : null },
      contains(o) { return o === el || el.children.includes(o) },
      matches(sel) { return sel === '.compact' && classes.has('compact') },
      querySelector(sel) { return sel === 'button.on' ? el.children.find((c) => c.classList.contains('on')) || null : sel === 'button' ? el.children[0] || null : null },
      focus() { document.activeElement = el }, ...extra
    }
    return el
  }
  const ids = {}
  for (const id of ['btnPlay', 'viewMenu', 'results', 'hudMore', 'hudMoreClose', 'hudScrim', 'hudActions', 'progress', 'progressFill', 'hudLineFill', 'hudTicks']) ids[id] = mkEl({ id })
  ids.viewMenu.classList.add('hidden'); ids.results.classList.add('hidden')
  ids.hudActions.querySelector = () => null
  const track = ids.speedTrack = mkEl({ id: 'speedTrack' })
  const chosen = []
  for (const r of ['wait', '0.5', '0.75', '1']) { const b = mkEl({ tag: 'button' }); b.dataset.speed = r; b.onclick = () => chosen.push(b.dataset.speed); b.parent = track; track.children.push(b) }
  const body = mkEl({ dataset: { screen: 'play' } })
  const observers = [], docEvents = mkEl()
  let checkIdle, now = 0, reducedMotion = true
  ids['screen-play'] = mkEl()
  Object.assign(globalThis, {
    document: { getElementById: (id) => ids[id], body, documentElement: mkEl(), querySelector: () => null, addEventListener: docEvents.addEventListener, activeElement: null },
    matchMedia: (query) => ({ matches: reducedMotion || !query.includes('reduced-motion'), addEventListener() {} }),
    MutationObserver: class { constructor(f) { observers.push(f) } observe() {} },
    setInterval: (f) => { checkIdle = f; return 0 }, requestAnimationFrame: () => 0, performance: { now: () => now }
  })
  const click = (target) => {                       // capture listeners on the track first, then the target's own handler
    let stopped = false
    const e = { target, preventDefault() {}, stopPropagation() { stopped = true } }
    for (const l of track.listeners.click || []) if (l.cap) l.f(e)
    if (!stopped && target.onclick) target.onclick(e)
    for (const l of track.listeners.click || []) if (!stopped && !l.cap) l.f(e)
  }
  const seeks = []
  hud.mountPlayerHud({ seekFraction: (x) => seeks.push(x) })
  check('idle controls expand the canvas but never trigger a new score layout while reading', () => {
    const play = ids.btnPlay, lookup = play.querySelector
    play.querySelector = () => ({ getAttribute: () => '#i-pause' })
    now = 4000
    checkIdle()
    assert.ok(!body.classList.contains('hud-idle'), 'reduced motion keeps the controls in place')
    reducedMotion = false
    checkIdle()
    assert.ok(body.classList.contains('hud-idle'))
    const query = document.querySelector
    document.querySelector = selector => selector.includes('.player-bottom) :focus-visible') ? play : null
    checkIdle()
    assert.ok(!body.classList.contains('hud-idle'), 'never hide a keyboard-focused control')
    document.querySelector = query
    checkIdle()
    assert.ok(body.classList.contains('hud-idle'), 'the controls can hide again after focus leaves')
    ids['screen-play'].classList.add('sheet-only')
    checkIdle()
    assert.ok(!body.classList.contains('hud-idle'))
    ids['screen-play'].classList.remove('sheet-only')
    reducedMotion = true
    play.querySelector = lookup
    checkIdle()
    assert.ok(!body.classList.contains('hud-idle'))
  })
  check('scrubbing follows one pointer and stops when capture is lost', () => {
    const captured = []
    const bar = ids.progress
    bar.setPointerCapture = (id) => captured.push(id)
    const pointer = (type, pointerId, clientX) => {
      for (const l of bar.listeners[type]) l.f({ pointerId, clientX, button: 0 })
    }
    pointer('pointerdown', 1, 5)
    pointer('pointerdown', 2, 10)
    pointer('pointermove', 2, 15)
    pointer('pointercancel', 2, 20)
    pointer('pointermove', 1, 25)
    assert.ok(body.classList.contains('hud-scrubbing'))
    pointer('lostpointercapture', 1, 30)
    pointer('pointermove', 1, 35)
    assert.ok(!body.classList.contains('hud-scrubbing'))
    pointer('pointerdown', 2, 40)
    pointer('pointerup', 2, 45)
    pointer('pointermove', 2, 50)
    assert.deepEqual(seeks, [5, 25, 40])
    assert.deepEqual(captured, [1, 2])
  })
  check('compact chip at rate 0.6: it shows "60%", is reachable, a tap opens the list and choosing a rate applies it', () => {
    track.dataset.rate = hud.speedChipLabel(0.6)       // what app.js does when it syncs the buttons
    assert.equal(track.dataset.rate, '60%')
    assert.ok(track.classList.contains('compact'), 'phone layout')
    assert.equal(track.children.some((b) => b.classList.contains('on')), false, 'no button is selected for a custom rate')
    for (const f of observers) f()
    assert.equal(track.tabIndex, 0, 'the chip itself is focusable'); assert.equal(track.attrs.role, 'button')
    click(track)                                        // a tap on the chip (not on a button)
    assert.ok(track.classList.contains('open'), 'the list opened')
    click(track)                                        // padding of the open list: nothing happens
    assert.ok(track.classList.contains('open'))
    click(track.children[1])                            // 0.5x
    assert.deepEqual(chosen, ['0.5'], 'the rate was applied')
    assert.equal(track.classList.contains('open'), false, 'and the list closed')
  })
  const keyOn = (el, target, key) => {
    const e = { key, target, preventDefault() { this.prevented = true }, stopPropagation() { this.stopped = true } }
    for (const l of el.listeners.keydown || []) l.f(e)
    return e
  }
  check('Escape belongs to the piano roll or tour when either is above More', () => {
    const saved = document.querySelector
    body.classList.add('hud-more')
    for (const selector of ['.rl-overlay', '.tour-root']) {
      document.querySelector = (query) => query.includes(selector) ? {} : null
      assert.ok(!keyOn(docEvents, body, 'Escape').stopped, selector)
    }
    document.querySelector = saved
    assert.ok(keyOn(docEvents, body, 'Escape').stopped)
    assert.ok(!body.classList.contains('hud-more'))
  })
  check('Space opens a custom speed without playing, arrows move focus and Escape returns to the custom chip', () => {
    const e = keyOn(track, track, ' ')
    assert.ok(e.prevented && e.stopped)
    for (const f of observers) f()
    assert.equal(track.attrs.role, undefined, 'no nested buttons')
    assert.equal(document.activeElement, track.children[0])
    keyOn(track, document.activeElement, 'ArrowUp')
    assert.equal(document.activeElement, track.children[3])
    keyOn(track, document.activeElement, 'ArrowDown')
    assert.equal(document.activeElement, track.children[0])
    const esc = keyOn(docEvents, document.activeElement, 'Escape')
    assert.ok(esc.prevented && esc.stopped, 'Escape is not Back while speed choices are open')
    assert.equal(track.attrs.role, 'button')
    assert.equal(document.activeElement, track)
    assert.equal(track.attrs['aria-expanded'], 'false')
    assert.ok(!keyOn(docEvents, track, 'Escape').stopped, 'Back is available again')
  })
  check('the TV remote skips hidden Wait, and Escape reaches a modal above the chip', () => {
    track.children[0].offsetParent = null
    keyOn(track, track, 'Enter')
    assert.equal(document.activeElement, track.children[1])
    keyOn(track, document.activeElement, 'ArrowUp')
    assert.equal(document.activeElement, track.children[3])
    ids.app = { inert: true }
    assert.ok(!keyOn(docEvents, document.activeElement, 'Escape').stopped)
    assert.ok(!track.classList.contains('open'))
    delete ids.app
    delete track.children[0].offsetParent
  })
  check('preset speed buttons retain native Space and announce selection on compact and wide bars', () => {
    const current = track.children[2]
    current.classList.add('on')
    for (const f of observers) f()
    assert.equal(current.attrs['aria-pressed'], 'true')
    assert.equal(track.children[0].attrs['aria-pressed'], 'false')
    assert.equal(current.attrs['aria-expanded'], 'false')
    click(current)
    for (const f of observers) f()
    assert.equal(current.attrs['aria-expanded'], 'true')
    keyOn(docEvents, current, 'Escape')
    assert.equal(document.activeElement, current)
    for (const compact of [true, false]) {
      track.classList.toggle('compact', compact)
      const e = keyOn(track, current, ' ')
      assert.ok(e.stopped && !e.prevented)
    }
  })


  // ---- Loop inside a lesson section, and "Retry 8s" (More sheet, key L): the production functions of renderer/app.js, run on a real Player ----
  const vm = require('node:vm')
  const { Player } = await import(pathToFileURL(path.join(root, 'player.js')).href)
  const appSrc = fs.readFileSync(path.join(root, 'app.js'), 'utf8')
  const loopStart = appSrc.indexOf('function toggleLoop(')
  const loopEnd = appSrc.indexOf('\n// A chip in the player when a remembered setting hides', loopStart)
  assert.ok(loopStart > 0 && loopEnd > loopStart, 'the loop functions are found in app.js')
  const makeSong = (duration) => ({ duration, notes: Array.from({ length: Math.floor(duration) }, (_, i) => ({ pitch: 60 + (i % 12), start: i, dur: 0.5, hand: 'right' })) })
  const world = (duration = 30) => {
    const log = { status: [], syncs: 0, buttons: 0, closeMore: 0 }
    const flags = { hidden: true }
    const dom = {
      app: { inert: false }, viewMenu: { classList: { contains: () => flags.viewMenuHidden === false ? false : true } },
      results: { classList: { contains: () => flags.resultsHidden !== false } }
    }
    const ctx = vm.createContext({
      ...require('./renderer-copy.cjs'),
      player: new Player({}), song: makeSong(duration), screen: 'play', freeplay: false,
      gameMeta: null, exerciseMeta: null, courseExerciseRun: null, practiceRun: null, courseExamRun: () => false,
      guided: { running: () => !!flags.guidedRun }, handGuideRun: null, tourIsOpen: () => !!flags.tour, setup: { open: false },
      viewMenuOpen: () => dom.viewMenu.classList.contains() === false,
      rollEditor: { isOpen: () => !!flags.roll }, lyricsEditor: { isOpen: () => !!flags.lyrics },
      playerHud: { closeMore: () => log.closeMore++ },
      document: { querySelector: (sel) => (flags.overlay && sel.includes(flags.overlay) ? {} : null) },
      $: (id) => dom[id], clock: (t) => Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0'),
      status: (m) => log.status.push(m), syncBacking: () => log.syncs++, syncHudButtons: () => log.buttons++
    })
    vm.runInContext(appSrc.slice(loopStart, loopEnd), ctx, { filename: 'renderer/app.js (production loop and Retry 8s)' })
    ctx.player.load(ctx.song)
    return { ctx, log, flags, dom, p: ctx.player }
  }
  const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`)
  const bounds = (p) => [p.loop.a, p.loop.b]

  check('Loop inside a section stays in the section (setSection 8..12 at 8 was 7.5..15.5)', () => {
    const w = world(); w.p.setSection(8, 12)
    assert.equal(w.p.position, 8)
    w.ctx.toggleLoop()
    assert.deepEqual(bounds(w.p), [8, 12]); assert.equal(w.p.loop.on, true)
    w.ctx.toggleLoop()
    assert.equal(w.p.loop.on, false, 'a second press turns it off')
    w.p.seek(11.9); w.ctx.toggleLoop()
    assert.deepEqual(bounds(w.p), [11.4, 12], 'near the section end it stops at the end')
  })
  check('Loop without a section behaves as before: 0.5 s back, up to 8 s, within the song', () => {
    let w = world(); w.p.seek(20); w.ctx.toggleLoop()
    assert.deepEqual(bounds(w.p), [19.5, 27.5])
    w = world(); w.p.seek(2); w.p.seek(0.2); w.ctx.toggleLoop()
    assert.deepEqual(bounds(w.p), [0, 8])
    w = world(); w.p.seek(29.9); w.ctx.toggleLoop()
    near(w.p.loop.a, 29.4, 'a'); assert.equal(w.p.loop.b, 30)
  })
  check('the recent phrase: up to 8 s ending just after the playhead, a real span near the start, never outside the part', () => {
    const span = (pos, from, end) => { const s = world().ctx.recentLoopSpan(pos, from, end); return s && [s.a, s.b] }
    assert.deepEqual(span(20, 0, 30), [12.5, 20.5])
    assert.deepEqual(span(29.8, 0, 30), [22, 30], 'end of the song')
    assert.deepEqual(span(1, 0, 30), [0, 8], 'near the start it reaches forward instead of a 1.5 s sliver')
    assert.deepEqual(span(3, 0, 30), [0, 8], 'a 3.5 s span is still too short')
    assert.deepEqual(span(3.6, 0, 30), [0, 4.1], 'a 4.1 s span is kept as it is')
    assert.deepEqual(span(9, 8, 12), [8, 12], 'inside a section: from its start to its end')
    assert.deepEqual(span(10, 8, 30), [8, 16], 'section start, forward span')
    assert.deepEqual(span(1, 0, 2), [0, 2], 'a very short part loops all of it')
    assert.equal(span(5, 5, 5), null, 'no span in an empty part')
  })
  check('Retry 8s on a paused song sets a normal loop, seeks to its start, stays paused and says how to stop', () => {
    const w = world(); w.p.seek(20)
    assert.equal(w.ctx.retryRecentBlock(), '')
    assert.equal(w.ctx.retryRecent(), true)
    assert.deepEqual(bounds(w.p), [12.5, 20.5]); assert.equal(w.p.loop.on, true)
    assert.equal(w.p.position, 12.5); assert.equal(w.p.active, false, 'still paused')
    assert.equal(w.p.loopIteration, 1, 'counted as a looped part, like a wrap, so it is never a full-song result')
    assert.equal(w.log.syncs, 1, 'backing track follows the seek'); assert.equal(w.log.closeMore, 1, 'More closes'); assert.ok(w.log.buttons >= 1)
    assert.equal(w.log.status.length, 1)
    assert.match(w.log.status[0], /^Looping 0:13 to 0:21\. Loop off is in Loop and speed\.$/)
    assert.equal(/[\u2013\u2014]/.test(w.log.status[0]), false, 'no dashes in text')
    w.ctx.toggleLoop()
    assert.equal(w.p.loop.on, false, 'the Loop button turns the retry off')
  })
  check('Retry 8s keeps a running song running and a waiting song going, inside a lesson section', () => {
    let t = 100
    let w = world(); w.p.getCtx = () => ({ currentTime: t })
    w.p.seek(10); w.p.playing = true; w.p._anchorAt = t; w.p._anchorPos = 10; t += 10         // the clock now says 20 s
    near(w.p.currentPosition(), 20, 'clock'); assert.equal(w.p.clockRunning, true)
    assert.equal(w.ctx.retryRecent(), true)
    assert.equal(w.p.active, true, 'still running'); assert.equal(w.p.playing, true)
    near(w.p.position, 12.5, 'seeked to the loop start'); assert.deepEqual(bounds(w.p), [12.5, 20.5])
    w = world(); w.p.setMode('PRACTISE'); w.p.seek(20); w.p.playing = false; w.p.waiting = true      // the song waits for the note at 20 s
    assert.equal(w.p.active, true)
    assert.equal(w.ctx.retryRecent(), true)
    assert.equal(w.p.active, true, 'still going: the wait is re-entered from the loop start'); assert.equal(w.p.waiting, false)
    assert.deepEqual(bounds(w.p), [12.5, 20.5], 'the waiting note (20 s) is inside the loop')
    w = world(); w.p.setSection(8, 12); w.p.seek(9)
    assert.equal(w.ctx.retryRecent(), true)
    assert.deepEqual(bounds(w.p), [8, 12]); assert.equal(w.p.position, 8)
  })
  check('Retry 8s is not offered in freeplay, games, exams, exercises, guided steps, editors, setup, results, dialogs, the tour or a finished song', () => {
    const cases = {
      'no song': (w) => { w.ctx.song = null },
      'freeplay': (w) => { w.ctx.freeplay = true },
      'other screen': (w) => { w.ctx.screen = 'exercise' },
      'game': (w) => { w.ctx.gameMeta = { id: 'cascade' } },
      'exercise': (w) => { w.ctx.exerciseMeta = { type: 'scale' } },
      'course exercise': (w) => { w.ctx.courseExerciseRun = { ownerId: 'x' } },
      'practice exercise': (w) => { w.ctx.practiceRun = { activity: 'x' } },
      'exam': (w) => { w.ctx.courseExamRun = () => true },
      'guided step': (w) => { w.flags.guidedRun = true },
      'hand guide': (w) => { w.ctx.handGuideRun = { kind: 'song' } },
      'tour': (w) => { w.flags.tour = true },
      'setup': (w) => { w.ctx.setup.open = true },
      'app inert (overlay)': (w) => { w.dom.app.inert = true },
      'view menu': (w) => { w.flags.viewMenuHidden = false },
      'dialog': (w) => { w.flags.overlay = 'dialog[open]' },
      'speed list open without focus': (w) => { w.flags.overlay = '#speedTrack.open' },
      'TV calibration': (w) => { w.flags.overlay = '#tvCalib:not(.hidden)' },
      'import sheet': (w) => { w.flags.overlay = '#importSheet:not(.hidden)' },
      'results': (w) => { w.flags.resultsHidden = false },
      'note editor': (w) => { w.flags.roll = true },
      'lyrics editor': (w) => { w.flags.lyrics = true },
      'finished': (w) => { w.p.finished = true }
    }
    for (const [name, set] of Object.entries(cases)) {
      const w = world(); w.p.seek(20); set(w)
      assert.notEqual(w.ctx.retryRecentBlock(), '', name + ': a reason is given (the button is disabled)')
      assert.equal(w.ctx.retryRecent(), false, name + ': not applied')
      assert.equal(w.p.loop.on, false, name + ': no loop'); assert.equal(w.p.position, 20, name + ': no seek')
      assert.equal(w.log.status.length, 0, name + ': no status')
    }
    // the button is disabled from that reason and hidden in freeplay (syncHudButtons), and its markup is the More sheet's own
    assert.ok(/retry\.disabled = !!why/.test(appSrc) && /retry\.classList\.toggle\('hidden', freeplay\)/.test(appSrc))
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    const actions = html.slice(html.indexOf('id="hudActions"'), html.indexOf('id="openSettings"'))
    const btn = actions.match(/<button id="btnRetryRecent"[^>]*>.*?<\/button>/s)
    assert.ok(btn, 'the button is inside #hudActions'); assert.match(btn[0], /class="hudbtn"/)
    assert.match(btn[0], /<span class="lbl">Retry 8s<\/span>/); assert.match(btn[0], /aria-label="Retry 8s[^"]*"/); assert.match(btn[0], /title="[^"]*8 seconds[^"]*\(L\)/)
    assert.match(btn[0], /href="#i-retry"/); assert.ok(html.includes('id="i-retry"'), 'a distinct icon from Loop')
    const css = fs.readFileSync(path.join(root, 'player.css'), 'utf8')
    assert.ok(css.includes('.hud-actions > :not(#btnView) { display: none !important; }'), 'outside More only View shows, so Retry is More-only')
  })
  check('the L key: physical KeyL in the player only, never typing, held, modified or blocked, and it is listed in the shortcuts', () => {
    const key = (o = {}) => { const e = { code: 'KeyL', key: 'l', target: { tagName: 'BODY' }, prevented: 0, preventDefault() { e.prevented++ }, ...o }; return e }
    let w = world(); w.p.seek(20)
    const ok = key(); assert.equal(w.ctx.onRetryKey(ok), true); assert.equal(ok.prevented, 1); assert.equal(w.p.loop.on, true)
    for (const [name, e] of Object.entries({
      'handled': key({ defaultPrevented: true }),
      'another key': key({ code: 'KeyK', key: 'k' }), 'held down': key({ repeat: true }), 'shift': key({ shiftKey: true }), 'ctrl': key({ ctrlKey: true }),
      'meta': key({ metaKey: true }), 'alt': key({ altKey: true }), 'composing': key({ isComposing: true }),
      'an input': key({ target: { tagName: 'INPUT' } }), 'a select': key({ target: { tagName: 'SELECT' } }), 'a textarea': key({ target: { tagName: 'TEXTAREA' } }),
      'an editable field': key({ target: { tagName: 'DIV', isContentEditable: true } })
    })) {
      w = world(); w.p.seek(20)
      assert.equal(w.ctx.onRetryKey(e), false, name); assert.equal(e.prevented, 0, name + ': the key is left alone'); assert.equal(w.p.loop.on, false, name)
    }
    w = world(); w.p.seek(20); w.ctx.freeplay = true
    const blocked = key(); assert.equal(w.ctx.onRetryKey(blocked), false); assert.equal(blocked.prevented, 0, 'blocked: the key is left alone'); assert.equal(w.p.loop.on, false)
    const layoutKey = key({ code: 'KeyL', key: 'o' }); w = world(); w.p.seek(20)   // a non-QWERTY layout: the physical key still works
    assert.equal(w.ctx.onRetryKey(layoutKey), true)
    const i = appSrc.indexOf('if (onRetryKey(e)) return'), j = appSrc.indexOf("if (screen !== 'play') return", i - 200)
    assert.ok(i > j && j > 0, 'wired into the player key handler after the screen check')
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    const dlg = html.slice(html.indexOf('id="shortcutsDialog"'))
    assert.match(dlg.slice(0, dlg.indexOf('</dialog>')), /<kbd>L<\/kbd><\/dt><dd>Retry 8s[^<]*<\/dd>/)
    const ex = fs.readFileSync(path.join(root, 'course', 'exercise-ui.js'), 'utf8')
    assert.ok(/KeyL: 14/.test(ex), 'KeyL is an exercise note key: Retry stays off the exercise screen (screen !== play)')
    assert.ok(appSrc.includes("screen !== 'play' || freeplay"), 'and the Retry guard checks the screen')
  })

  process.stdout.write(`\ntest-player-hud: ${n} checks passed\n`)
}
main().catch((e) => { console.error(e); process.exit(1) })
