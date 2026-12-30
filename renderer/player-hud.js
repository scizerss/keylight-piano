import { tr } from './i18n.js'
// Player HUD behaviour (presentation only): auto-hide after ~3 s of playing, tap/move/key to wake, the "More" sheet,
// the compact speed popover, drag scrubbing on the progress bar, the idle progress line, the bars on the position strip and what fits
// in the top bar and in the row of speeds, hands and loop.
// It reads the page (body[data-screen], #btnPlay icon, #speedTrack .on) and never touches the player, scoring or audio.
// Styles: player.css. Everything here is a no-op outside the player screen.
import { stripMarks } from './loop-bars.js'
import { rateText } from './practice-tools.js'

const $ = (id) => document.getElementById(id)
const IDLE_MS = 3000

// Only call this for a modal sheet. Its available controls change with the
// current song, keyboard, layout and filters, so read the tab order on demand.
export function trapSheetTab(sheet, e) {
  if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return
  const stops = [...sheet.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length &&
      !el.closest('[inert], [hidden]') && getComputedStyle(el).visibility !== 'hidden')
  const active = sheet.ownerDocument.activeElement
  if (!stops.includes(active) || active === stops[e.shiftKey ? 0 : stops.length - 1]) {
    e.preventDefault()
    stops[e.shiftKey ? stops.length - 1 : 0]?.focus()
  }
}

export function prefersReducedMotion() {
  return document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches
}

// The label of the compact speed chip for a playback rate: 1 -> "100%", 0.6 -> "60%" (a custom rate matches none of the four
// buttons, so the chip must still say what the rate is).
export function speedChipLabel(rate) {
  const r = Number(rate)
  if (!Number.isFinite(r) || r <= 0) return tr('Speed')
  return rateText(r)
}
// What a click inside the compact speed control does: a closed chip opens the list whatever was hit (the chip is the track itself
// when no button is selected); an open list takes a choice from a button and ignores clicks on its padding.
export function compactSpeedClick({ compact, open, onButton }) {
  if (!compact) return 'pass'
  if (!open) return 'open'
  return onButton ? 'choose' : 'ignore'
}

export function mountPlayerHud({ seekFraction, onFit }) {
  const body = document.body
  let lastAct = performance.now()
  const wake = () => { lastAct = performance.now(); body.classList.remove('hud-idle') }
  const onPlay = () => body.dataset.screen === 'play'
  const playing = () => { const u = $('btnPlay') && $('btnPlay').querySelector('use'); return !!u && u.getAttribute('href') === '#i-pause' }
  const waitMode = () => !!document.querySelector('#speedTrack button.on[data-speed="wait"]')
  const overlayOpen = () => body.classList.contains('hud-more') || $('speedTrack').classList.contains('open') ||
    ($('loopPanel') && !$('loopPanel').hidden) || !$('viewMenu').classList.contains('hidden') || !$('results').classList.contains('hidden') ||
    !!document.querySelector('dialog[open], .guided:not(.hidden)') ||
    !!document.querySelector('#screen-play :is(select,input):focus, :is(#topbar, .player-bottom) :focus-visible')
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'touchstart']) document.addEventListener(ev, wake, { passive: true, capture: true })

  // ---- the More sheet ----
  const setMore = (on) => {
    body.classList.toggle('hud-more', on)
    $('hudScrim').hidden = !on
    $('hudMore').setAttribute('aria-expanded', String(on))
    const sheet = $('hudActions')
    sheet.setAttribute('role', on ? 'dialog' : 'group')
    if (on) {
      sheet.setAttribute('aria-modal', 'true')
      $('speedTrack').classList.remove('open')
      $('hudMoreClose').focus({ preventScroll: true })
    } else {
      sheet.removeAttribute('aria-modal')
      if (onPlay() && document.activeElement && sheet.contains(document.activeElement)) $('hudMore').focus({ preventScroll: true })
    }
  }
  $('hudMore').addEventListener('click', () => setMore(!body.classList.contains('hud-more')))
  $('hudMoreClose').addEventListener('click', () => setMore(false))
  $('hudScrim').addEventListener('click', () => setMore(false))
  const modalOpen = () => $('app')?.inert || document.querySelector(
    'dialog[open], .rl-overlay, .tour-root, #tvCalib:not(.hidden), #results:not(.hidden), ' +
    '#onboarding:not(.hidden), #importSheet:not(.hidden), #viewMenu:not(.hidden), .guided:not(.hidden), #loopPanel.is-sheet:not([hidden])')
  const menuOpen = () => body.classList.contains('hud-more') || track.classList.contains('open')
  const closeMenu = () => {
    if (body.classList.contains('hud-more')) setMore(false)
    else if (track.classList.contains('open')) {
      track.classList.remove('open')
      syncChipFocus()
      const chip = track.querySelector('button.on') || track
      chip.focus({ preventScroll: true })
    } else return false
    return true
  }
  document.addEventListener('keydown', (e) => {
    if (!onPlay() || !menuOpen() || e.defaultPrevented || e.isComposing) return
    if (modalOpen()) {
      if (e.key === 'Escape') track.classList.remove('open')
      return
    }
    if (e.key === 'Tab' && body.classList.contains('hud-more')) trapSheetTab($('hudActions'), e)
    if (e.key === 'Escape' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && closeMenu()) {
      e.preventDefault(); e.stopPropagation()
    }
  }, true)
  // choosing a toggle in the sheet leaves it open (you may set several); leaving the player closes it
  new MutationObserver(() => {
    if (!onPlay()) { setMore(false); track.classList.remove('open') }
  }).observe(body, { attributes: true, attributeFilter: ['data-screen'] })

  // ---- compact speed: the chip opens a list ----
  const track = $('speedTrack')
  const speeds = Array.from(track.children).filter((b) => b.dataset.speed)
  // The TV remote has its own Wait control and hides the duplicate in the list.
  const visibleSpeeds = () => speeds.filter((b) => b.offsetParent !== null)
  const openSpeeds = (keyboard) => {
    track.classList.add('open')
    if (keyboard) (track.querySelector('button.on') || visibleSpeeds()[0])?.focus({ preventScroll: true })
  }
  track.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    const action = compactSpeedClick({ compact: track.matches('.compact'), open: track.classList.contains('open'), onButton: !!b })
    if (action === 'open') { openSpeeds(e.detail === 0); e.stopPropagation(); e.preventDefault(); return }
    if (action === 'ignore') { e.stopPropagation(); e.preventDefault(); return }
  }, true)
  // Let the button select its rate before hiding the other choices. Hiding
  // the focused button in capture can drop keyboard focus during layout.
  track.addEventListener('click', (e) => {
    if (track.classList.contains('open') && e.target.closest('button')) track.classList.remove('open')
  })
  // Space belongs to the focused speed button, even on the wide bar. Let the
  // browser click it without also starting or stopping the song.
  track.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.stopPropagation()
      if (e.repeat) { e.preventDefault(); return }
      if (e.target === track && track.matches('.compact') && !track.classList.contains('open')) {
        e.preventDefault()
        openSpeeds(true)
      }
    }
    if (!track.classList.contains('open') || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    const choices = visibleSpeeds()
    if (!choices.length) return
    const next = choices.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1)
    choices[(next + choices.length) % choices.length].focus({ preventScroll: true })
  })
  // At a custom rate (e.g. 0.6x) the closed chip itself is the only control.
  // Drop its button role while the four real buttons are visible.
  const syncChipFocus = () => {
    const compact = track.matches('.compact'), open = track.classList.contains('open')
    const selected = track.querySelector('button.on')
    for (const b of speeds) {
      b.setAttribute('aria-pressed', String(b === selected))
      if (compact && b === selected) b.setAttribute('aria-expanded', String(open))
      else b.removeAttribute('aria-expanded')
    }
    if (compact && !open && !selected) {
      track.tabIndex = 0
      track.setAttribute('role', 'button')
      track.setAttribute('aria-label', tr('Speed {0}', track.dataset.rate || ''))
      track.setAttribute('aria-expanded', 'false')
    } else {
      track.removeAttribute('tabindex'); track.removeAttribute('role'); track.removeAttribute('aria-label'); track.removeAttribute('aria-expanded')
    }
  }
  track.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !track.contains(e.relatedTarget)) track.classList.remove('open')
  })
  new MutationObserver(syncChipFocus).observe(track, { attributes: true, attributeFilter: ['class', 'data-rate'], subtree: true })
  document.addEventListener('pointerdown', (e) => { if (track.classList.contains('open') && !track.contains(e.target)) track.classList.remove('open') }, true)
  // ---- fitting ----
  // The top bar: the parts right of the back button keep their size, so on a narrow bar (iPad 11" upright, a resized window or split
  // view, big text) the hand legend and then the back button itself would run under them. Give way in this order: full legend ->
  // L / R -> Guided practice as an icon -> no legend -> View moves to More.
  const legend = $('handLegend'), left = legend && legend.parentElement, back = $('back'), tools = $('playTools')
  const ios = document.documentElement?.classList.contains('studio')   // the Studio look (iPhone, iPad, Mac and Windows) measures the serif title too
  const title = $('title')
  const titleRange = ios && title ? document.createRange() : null
  let tv = false
  const setCompact = (on) => { track.classList.toggle('compact', on); if (!on) track.classList.remove('open') }
  let fitLater = false
  const fitBar = () => {
    if (legend) legend.classList.remove('is-short', 'is-squeezed')
    body.classList.remove('hud-tight-1', 'hud-tight-2')
    let titleFloor = 0
    if (titleRange && title.offsetParent !== null) {
      titleRange.selectNodeContents(title)
      titleFloor = Math.min(140, titleRange.getBoundingClientRect().width)
    }
    if (!left || !onPlay() || body.classList.contains('freeplay')) return
    const edge = () => left.getBoundingClientRect().right + 0.5
    const legendOn = !!legend && legend.offsetParent !== null && getComputedStyle(legend).position !== 'absolute'
    const fits = () => (!back || back.offsetParent === null || back.getBoundingClientRect().right <= edge()) &&
      (!titleFloor || title.getBoundingClientRect().width + 0.5 >= titleFloor) &&
      (!legendOn || legend.classList.contains('is-squeezed') || legend.getBoundingClientRect().right <= edge())
    const short = (on) => { if (legend) legend.classList.toggle('is-short', on) }
    if (fits()) return
    if (legendOn) { short(true); if (fits()) return; short(false) }
    body.classList.add('hud-tight-1'); if (fits()) return
    if (legendOn) { short(true); if (fits()) return; legend.classList.add('is-squeezed'); if (fits()) return }
    body.classList.add('hud-tight-2')
  }
  // The row of speeds, hands and loop: full words -> short words -> no hands sign -> the loop button as an icon -> the speeds fold into one chip.
  // A short screen (a phone on its side) has one row for everything and starts there, and so does the TV remote.
  const mq = matchMedia('(max-height: 520px)')
  const fitTools = () => {
    const small = mq.matches || tv
    setCompact(small)
    if (!tools) return
    const steps = ['fit-1', 'fit-2', 'fit-3']
    for (const step of steps) tools.classList.toggle(step, small)
    if (small || !onPlay() || !tools.clientWidth) return
    const over = () => tools.scrollWidth > tools.clientWidth + 1
    for (const step of steps) { if (!over()) return; tools.classList.add(step) }
    if (over()) setCompact(true)
  }
  // --hud-bottom: where the bar's content ends (without its fade padding), for chips that sit under it (.play-hint). On iPad the
  // bar starts well below the status bar, so a fixed offset put the "Sheet only" chip over the speed control.
  const measureBar = () => {
    const bar = $('topbar')
    if (!onPlay() || !bar || bar.offsetParent === null) return
    const bottom = Math.round(bar.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(bar).paddingBottom) || 0))
    if (bottom > 0) body.style.setProperty('--hud-bottom', bottom + 'px')
  }
  // ---- the position strip: cut at the bar lines, with their numbers (loop-bars.js) ----
  let spans = [], drawnFor = { spans, width: 0 }, labels = [], bar = -1
  const drawMarks = () => {
    const host = $('hudTicks'), width = $('progress').clientWidth || 0
    if (drawnFor.spans === spans && drawnFor.width === width) return
    drawnFor = { spans, width }
    const m = stripMarks(spans, width), make = (tag, at, text) => { const el = document.createElement(tag); el.style.left = (at * 100).toFixed(3) + '%'; if (text) el.textContent = text; return el }
    labels = m.labels.map((l) => ({ ...l, el: make('b', l.at, l.text) }))
    host.replaceChildren(...m.cuts.map((at) => make('i', at)), ...labels.map((l) => l.el))
    host.classList.toggle('one-each', m.step === 1)
    markBar(bar)
  }
  const markBar = (i) => { bar = i; for (const l of labels) l.el.classList.toggle('now', i >= l.from && i <= l.to) }
  const sync = () => {
    // the More sheet takes the actions out of the bar, and an open speed list is out of the flow: measuring then would undo
    // the fit (and close or blur the list). Fit again when they close, also after a rotation or resize meanwhile.
    if (body.classList.contains('hud-more') || track.classList.contains('open')) fitLater = true
    else { fitLater = false; tv = ios && body.classList.contains('tv-on'); fitBar(); fitTools(); drawMarks() }
    syncChipFocus(); measureBar(); if (onFit) onFit()
  }
  sync(); mq.addEventListener?.('change', sync)
  new MutationObserver(() => requestAnimationFrame(sync)).observe(body, { attributes: true, attributeFilter: ['data-screen'] })
  // the More sheet or the speed list closed after a refit was put off
  new MutationObserver(() => {
    if ((fitLater || (ios && tv !== body.classList.contains('tv-on'))) &&
        !body.classList.contains('hud-more') && !track.classList.contains('open')) sync()
  }).observe(body, { attributes: true, attributeFilter: ['class'] })
  new MutationObserver(() => { if (fitLater && !body.classList.contains('hud-more') && !track.classList.contains('open')) sync() })
    .observe(track, { attributes: true, attributeFilter: ['class'] })
  if (titleRange) new MutationObserver(() => requestAnimationFrame(sync)).observe(title, { childList: true, characterData: true, subtree: true })
  // the hands or the loop button says something longer or shorter now
  if (tools) for (const id of ['btnHands', 'btnLoopPanel']) {
    new MutationObserver(() => requestAnimationFrame(() => { if (!track.classList.contains('open') && !body.classList.contains('hud-more')) { fitTools(); syncChipFocus() } }))
      .observe($(id), { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] })
  }
  if (typeof ResizeObserver === 'function' && left) {
    // fitBar resizes what is observed, so it runs on the next frame, never inside the observer's delivery ("ResizeObserver
    // loop" errors). It starts from the widest layout each time, so the follow-up pass changes nothing and it settles.
    let raf = 0
    const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; sync() }) })
    ro.observe(left); if (legend) ro.observe(legend)
    // the bar's own box: a safe-area or text-size change can move its bottom without resizing .top-left
    if ($('topbar')) ro.observe($('topbar'), { box: 'border-box' })
    ro.observe($('progress'))
    if (tools) ro.observe(tools)
  }

  // ---- drag scrubbing (a click already seeks) ----
  const strip = $('progress')
  let dragPointer = null
  const clearDrag = () => { dragPointer = null; body.classList.remove('hud-scrubbing') }
  strip.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || dragPointer != null) return
    dragPointer = e.pointerId
    body.classList.add('hud-scrubbing')
    try { strip.setPointerCapture(e.pointerId) } catch (_e) { /* not capturable */ }
    seekFraction(e.clientX)
  })
  strip.addEventListener('pointermove', (e) => { if (e.pointerId === dragPointer) seekFraction(e.clientX) })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    strip.addEventListener(type, (e) => { if (e.pointerId === dragPointer) clearDrag() })
  }
  // the pointer already seeked: the browser's follow-up click must not seek twice from a different place
  strip.addEventListener('click', (e) => { e.stopImmediatePropagation() }, true)

  // ---- idle check + the thin progress line ----
  const fill = $('progressFill'), line = $('hudLineFill')
  let interval = null, frame = null
  const tick = () => {
    frame = null
    if (!body.classList.contains('hud-idle')) return
    line.style.width = fill.style.width || '0%'
    frame = requestAnimationFrame(tick)
  }
  const checkIdle = () => {
    // Removing the transport would resize and re-engrave a displayed score
    // twice whenever someone touches a short screen during playback.
    const idle = onPlay() && !$('screen-play').classList.contains('sheet-only') && !prefersReducedMotion() &&
      !body.classList.contains('freeplay') && playing() && !waitMode() && !overlayOpen() &&
      dragPointer == null && performance.now() - lastAct > IDLE_MS
    body.classList.toggle('hud-idle', idle)
    if (idle && frame == null) frame = requestAnimationFrame(tick)
  }
  const startIdleCheck = () => { if (interval == null) interval = setInterval(checkIdle, 250) }
  startIdleCheck()
  globalThis.addEventListener?.('pagehide', () => {
    clearInterval(interval)
    if (frame != null) cancelAnimationFrame(frame)
    interval = frame = null
    clearDrag()
    wake()
  })
  globalThis.addEventListener?.('pageshow', startIdleCheck)

  return {
    wake,
    menuOpen, closeMenu,
    closeMore: () => setMore(false),
    // the bars of the part being played (loop-bars.js barSpans), and the one the song is in now
    setBars(list) { spans = list; bar = -1; drawMarks() },
    setBar(i) { if (i !== bar) markBar(i) }
  }
}
