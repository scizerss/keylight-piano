// Guided practice: a course for any loaded song. The song is cut into phrases (its own
// bars when the score has them, estimated otherwise), and each phrase climbs a ladder:
// each hand in Wait mode, both hands, then timed at rising speeds. A step is passed by a
// real run of exactly that phrase, hand, mode and speed; the notes that went wrong are
// kept per bar so the weak bars can be drilled.
//
// The app owns the player: beginStep({ from, to, hand, mode, rate }) applies those
// settings and plays. This module owns its dialog, its button in the player bar and its
// lumi.guided.* keys.
import { KEY, HAND_NAME, readPrefs, songKey, buildCourse, stepsFor, stepLabel, evaluateRun, weakBars, spanLabel, barAt } from './guided-course.js'
import { el, createGuidedView, paintGuidedSteps, paintSession, paintBookmarks } from './guided-view.js'
import { dot } from './studio-copy.js'
import { KEY as BOOKMARK_KEY, MAX_BOOKMARKS, songSig, cleanName, currentSetup, suggestName, makeBookmark, readBookmarks, usable, addBookmark, removeBookmark, applyBookmark } from './bookmarks.js'
import { KEY as SESSION_KEY, planSession, planText, readSession, pruneSession, sessionState, resumeText, partText } from './short-session.js'
export { RATES, PASS, readPrefs, songKey, barGrid, barAt, spanLabel, buildCourse, stepsFor, stepLabel, evaluateRun, weakBars } from './guided-course.js'
export { songSig } from './bookmarks.js'

// applySetup(apply): puts a saved bookmark on the player without playing; calls apply(player, waitAdvancement) and returns its result.
export function mountGuided({ getPlayer, getSong, store, beginStep, notice = () => {}, hideResults = null, onExit = () => {}, applySetup = (apply) => apply(getPlayer(), 'pauseAndSnap'), doc = globalThis.document }) {
  let course = null       // for the song below
  let song = null
  let selected = 0        // index into course.sections
  let active = null       // { song, step, sectionKey } while a guided run plays
  let saved = null        // the player's own settings, put back when guided practice ends
  let last = null         // the last run's verdict, shown at the top of the dialog
  let weakBtn = null
  let returnFocus = null
  let session = null      // a short session in flight: { items, index, sig, at, finished, results }
  let sessionDone = null  // the summary of the short session that just ended
  let nameDirty = false   // the bookmark name was typed, so it is no longer replaced by the suggestion

  const { button, root, closeBtn, primary, title, verdict, lead, note, selects, phraseList, stepList, stepHead, session: sessionView, marks } = createGuidedView(doc, {
    open, close, start: startCurrent, saveBookmark, nameTyped: () => { nameDirty = true },
    preference: (key, value) => { store.set(KEY + key, key === 'rate' ? Number(value) : value); last = null; render() }
  })

  // The dialog's keys never reach the player behind it; Escape closes it, Tab stays inside.
  root.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'Tab') {
      const items = focusable()
      if (!items.length) { e.preventDefault(); closeBtn.focus(); return }
      const i = items.indexOf(doc.activeElement)
      // focus outside the controls (on the dialog itself) goes in at the first or last control; the ends wrap
      if (i < 0 || (e.shiftKey ? i === 0 : i === items.length - 1)) { e.preventDefault(); items[e.shiftKey ? items.length - 1 : 0].focus() }
    }
  })

  // Every control that can take focus right now, in page order: the dialog changes (verdict, plan, bookmarks), so it is read each time.
  function focusable() {
    const out = []
    const walk = (node) => {
      for (const child of node.children) {
        if (child.classList.contains('hidden')) continue
        if ((child.tagName === 'BUTTON' || child.tagName === 'SELECT' || child.tagName === 'INPUT') && !child.disabled) out.push(child)
        walk(child)
      }
    }
    walk(root)
    return out
  }

  const progressKey = () => KEY + 'progress.' + songKey(song)
  const bookmarksKey = () => BOOKMARK_KEY + songKey(song)
  const sessionKey = () => SESSION_KEY + songKey(song)
  const weakKey = () => KEY + 'weak.' + songKey(song)
  const sectionKey = () => KEY + 'section.' + songKey(song)
  const progressOf = (key) => store.get(progressKey(), {})[key] || {}
  const nextIn = (s, prefs) => { const steps = stepsFor(s, prefs); const p = progressOf(s.key); return steps.find((x) => !(p[x.id] && p[x.id].passed)) || null }

  function loadCourse() {
    const p = getPlayer()
    song = getSong()
    const reach = p ? (n) => n.pitch >= p.windowAt(n.start) && n.pitch < p.windowAt(n.start) + p.windowKeys : undefined
    course = song && song.notes && song.notes.length ? buildCourse(song, reach) : null
    if (!course) return
    const prefs = readPrefs(store)
    const want = course.sections.findIndex((s) => s.key === store.get(sectionKey(), null))
    const first = course.sections.findIndex((s) => nextIn(s, prefs))
    selected = want >= 0 && nextIn(course.sections[want], prefs) ? want : first >= 0 ? first : Math.max(0, want)
  }

  // The step the primary button plays: the selected phrase's first step not yet passed,
  // or its last step again once all are passed.
  function current() {
    const s = course && course.sections[selected]
    if (!s) return null
    const prefs = readPrefs(store)
    const steps = stepsFor(s, prefs)
    const step = nextIn(s, prefs) || steps[steps.length - 1]
    return step ? { section: s, step: { ...step, from: s.from, to: s.to }, steps } : null
  }

  function render() {
    const prefs = readPrefs(store)
    for (const k of Object.keys(selects)) selects[k].value = String(prefs[k])
    title.textContent = song ? song.title || 'This song' : 'No song'
    renderVerdict()
    const cur = current()
    const anyProgress = course && course.sections.some((s) => Object.keys(progressOf(s.key)).length)
    const guided = last && !last.drill
    primary.disabled = !cur
    primary.textContent = !cur ? 'Nothing to practise' : !nextIn(cur.section, prefs) ? 'Play it again'
      : guided && last.earned && !last.passed ? 'Try again' : guided && last.passed ? 'Next step' : anyProgress ? 'Continue' : 'Start'
    lead.textContent = !course ? 'Load a song with notes to practise it here.'
      : !cur ? 'None of this song’s notes are on your keys for ' + HAND_NAME[prefs.hand].toLowerCase() + '. Choose other hands below.'
      : cur.section.label + dot() + 'step ' + (cur.steps.findIndex((x) => x.id === cur.step.id) + 1) + ' of ' + cur.steps.length + ': ' + stepLabel(cur.step)
    note.textContent = !course ? '' : course.grid.estimated
      ? 'This song has no written bars, so the phrases are estimated from its tempo.'
      : 'Phrases follow the bars of the score.'
    renderPhrases(prefs)
    paintGuidedSteps(doc, { list: stepList, head: stepHead }, { current: cur, progress: cur ? progressOf(cur.section.key) : {} })
    renderSession()
    renderBookmarks()
  }

  // ---------- short session ----------
  const handNote = (it) => HAND_NAME[it.hand] + dot() + (it.mode === 'PRACTISE' ? 'Wait mode' : Math.round(it.rate * 100) + '% speed')
  const planRows = (items, current = -1) => items.map((it, i) => ({ name: it.label, kind: (it.kind === 'drill' ? 'Weak bars' : 'Next step') + dot() + handNote(it), current: i === current }))

  // The plan: the weakest bars as Wait-mode drills for the hand in use, then the next step not yet passed.
  function buildPlan() {
    if (!course) return []
    const p = getPlayer()
    const cur = current()
    const prefs = readPrefs(store)
    const step = cur && nextIn(cur.section, prefs) ? { label: cur.section.label, step: cur.step, sectionKey: cur.section.key } : null
    return planSession({ weak: store.get(weakKey(), {}), starts: course.grid.starts, hand: p ? p.handFilter : 'both', spanText: (a, b) => spanLabel(song, course.grid, a, b), step })
  }

  // A short session left unfinished within the last day for this version of the song; anything else is removed.
  function storedSession() {
    if (!song) return null
    const raw = store.get(sessionKey(), null)
    if (raw == null) return null
    const read = readSession(raw, songSig(song), Date.now(), song.duration)
    // drills for bars that are no longer weak are dropped; with nothing left the stored session goes too
    const ok = read && course ? pruneSession(read, store.get(weakKey(), {}), course.grid.starts) : read
    if (!ok) store.remove(sessionKey())
    else if (ok !== read) store.set(sessionKey(), sessionState(ok.items, ok.index, ok.sig, ok.at))
    return ok
  }
  const saveSession = () => store.set(sessionKey(), sessionState(session.items.map((it) => ({ ...it })), session.index, session.sig, session.at))
  const endSession = () => { session = null; sessionDone = null; if (song) store.remove(sessionKey()) }

  function renderSession() {
    let model = { hidden: true }
    const none = { hidden: true }
    if (!course) model = none
    else if (sessionDone) {
      model = { text: 'Short session done: ' + sessionDone.results.length + (sessionDone.results.length === 1 ? ' part' : ' parts') + ' practised.', results: sessionDone.results, plan: [], actions: [] }
    } else if (session && session.finished != null) {
      const done = session.items[session.finished]
      model = {
        text: 'Part ' + (session.finished + 1) + ' of ' + session.items.length + ' done: ' + done.label + '.',
        plan: planRows(session.items, session.index),
        actions: [
          { label: 'Next part', run: () => startPart(session.index) },
          { label: 'Try this part again', run: () => startPart(session.finished) },
          { label: 'Stop session', run: () => { endSession(); render(); focusFirst() } }
        ]
      }
    } else {
      const stored = storedSession()
      if (stored) {
        model = {
          text: 'You stopped this short session before the end. ' + partText(stored) + ' is next.',
          plan: planRows(stored.items, stored.index),
          actions: [
            { label: resumeText(stored), run: () => { session = { ...stored, finished: null, results: [] }; sessionDone = null; startPart(stored.index) } },
            { label: 'Discard it', run: () => { endSession(); render(); focusFirst() }, danger: true }
          ]
        }
      } else {
        const plan = buildPlan()
        model = plan.length
          ? {
            text: 'Your weakest bars and the next step: ' + planText(plan, song.duration) + '.', plan: planRows(plan),
            actions: [{ label: 'Start short session', run: () => startSession(plan) }]
          }
          : none
      }
    }
    paintSession(doc, sessionView, model)
  }

  function startSession(items) {
    session = { items, index: 0, sig: songSig(song), at: Date.now(), finished: null, results: [] }
    sessionDone = null
    startPart(0)
  }

  function startPart(i) {
    if (!session || !session.items[i]) return
    const it = session.items[i]
    session.index = i
    session.finished = null
    session.at = Date.now()
    saveSession()
    start({ step: { hand: it.hand, mode: it.mode, rate: it.rate, id: it.id, from: it.from, to: it.to }, sectionKey: it.kind === 'step' ? it.sectionKey || null : null, drill: it.kind === 'drill', part: true })
  }

  // a part of the session has been played (counted or not): on to the next, or the summary after the last
  function partDone(r) {
    if (!session) return
    const i = session.index
    const it = session.items[i]
    session.results[i] = { name: it.label, text: r.earned ? Math.round(r.accuracy * 100) + '%' + (r.passed ? ', passed' : '') : 'did not count' }
    if (i + 1 >= session.items.length) {
      sessionDone = { results: session.results.filter(Boolean) }
      session = null
      store.remove(sessionKey())
    } else {
      session.finished = i
      session.index = i + 1
      session.at = Date.now()
      saveSession()
    }
  }

  // ---------- bookmarks ----------
  const marksMeta = (b) => HAND_NAME[b.hand] + dot() + (b.mode === 'PRACTISE' ? 'Wait mode' : Math.round(b.rate * 100) + '% speed') + (b.loop.on ? dot() + 'loop' : '')

  function renderBookmarks() {
    marks.box.classList.toggle('hidden', !course)
    if (!course) return
    const p = getPlayer()
    if (!nameDirty && p) marks.input.value = suggestName(currentSetup(p), song, course.grid, barAt)
    const list = readBookmarks(store.get(bookmarksKey(), []))
    paintBookmarks(doc, marks, list.map((b) => ({ id: b.id, name: b.name, meta: marksMeta(b), ok: usable(b, song) })), { restore: restoreBookmark, remove: deleteBookmark })
  }

  function saveBookmark() {
    const p = getPlayer()
    if (!p || !song || !course) return
    const name = cleanName(marks.input.value)
    if (!name) { marks.msg.textContent = 'Give the bookmark a name first.'; marks.input.focus(); return }
    const r = addBookmark(store.get(bookmarksKey(), []), makeBookmark(name, currentSetup(p), song))
    if (!r.ok) { marks.msg.textContent = 'You can keep ' + MAX_BOOKMARKS + ' bookmarks for a song. Delete one to save another.'; return }
    store.set(bookmarksKey(), r.list)
    nameDirty = false
    render()
    marks.msg.textContent = 'Saved ' + name + '.'
  }

  function deleteBookmark(id) {
    const gone = readBookmarks(store.get(bookmarksKey(), [])).find((b) => b.id === id)
    const rest = removeBookmark(store.get(bookmarksKey(), []), id)
    if (rest.length) store.set(bookmarksKey(), rest)
    else store.remove(bookmarksKey())
    render()
    marks.msg.textContent = gone ? 'Deleted ' + gone.name + '.' : ''
    marks.input.focus()
  }

  // Put the saved setup on the player (bars, loop, hands, speed, mode) without playing, and leave the dialog. The guided run's own
  // memory of the player's earlier settings is dropped first, so closing does not undo what was just restored.
  function restoreBookmark(id) {
    const b = readBookmarks(store.get(bookmarksKey(), [])).find((x) => x.id === id)
    if (!b) return
    if (!usable(b, song)) { render(); marks.msg.textContent = 'This song changed since you saved this. You can delete the bookmark.'; return }
    saved = null
    active = null
    session = null
    last = null
    hide()
    const ok = applySetup((p, wait) => applyBookmark(p, b, song, wait))
    notice(ok ? 'Restored ' + b.name : 'That bookmark could not be restored')
  }

  // the session's first action, else the main button, else (nothing else is enabled) the close button
  function focusFirst() {
    const first = [...(sessionView.actions.children || [])][0] || primary
    const target = first && !first.disabled ? first : (focusable()[0] || closeBtn)
    target.focus()
  }

  function renderVerdict() {
    verdict.replaceChildren()
    verdict.classList.toggle('hidden', !last)
    if (!last) return
    const pct = (x) => Math.round(x * 100) + '%'
    const what = last.reason === 'watch' ? 'Watching doesn’t count as a try'
      : last.reason === 'empty' ? 'There were no notes to play in that run'
        : last.reason === 'changed' ? 'The hand, mode or phrase changed during the run, so it doesn’t count'
          : last.passed ? 'Passed' : 'Not yet'
    verdict.appendChild(el(doc, 'h3', 'guided-verdict-head', what))
    if (last.earned) {
      const measure = last.step.mode === 'PRACTISE' ? 'right first time' : 'in time'
      const text = pct(last.accuracy) + ' ' + measure + ' (' + pct(last.need) + ' passes)' +
        (last.slow ? ', but slower than ' + pct(last.step.rate) + ' speed' : '')
      verdict.appendChild(el(doc, 'p', 'guided-verdict-text', stepLabel(last.step) + ': ' + text))
    }
    const drill = drillFor()
    if (drill) {
      const b = el(doc, 'button', 'ghost guided-drill', 'Practice ' + drill.label.toLowerCase())
      b.type = 'button'
      b.addEventListener('click', () => start({ step: drill.step, sectionKey: null, drill: true }))
      verdict.append(el(doc, 'p', 'guided-verdict-text', 'Needs work: ' + drill.label.toLowerCase()), b)
    }
  }

  function renderPhrases(prefs) {
    phraseList.replaceChildren()
    const weak = store.get(weakKey(), {})
    ;(course ? course.sections : []).forEach((s, i) => {
      const steps = stepsFor(s, prefs)
      const p = progressOf(s.key)
      const done = steps.filter((x) => p[x.id] && p[x.id].passed).length
      const row = el(doc, 'li')
      const b = el(doc, 'button', 'guided-phrase')
      b.type = 'button'
      if (i === selected) b.setAttribute('aria-current', 'step')
      b.disabled = !steps.length
      const status = !steps.length ? 'No notes for these hands' : done === steps.length ? 'Done' : done + ' of ' + steps.length + ' steps'
      const sore = s.key === 'all' ? 0 : Object.keys(weak).filter((k) => { const t = course.grid.starts[k]; return t >= s.from - 1e-4 && (s.to == null || t < s.to - 1e-4) }).length
      b.append(el(doc, 'span', 'guided-phrase-name', s.label), el(doc, 'span', 'guided-phrase-status', status + (sore ? dot() + sore + (sore === 1 ? ' weak bar' : ' weak bars') : '')))
      b.addEventListener('click', () => { selected = i; store.set(sectionKey(), s.key); last = null; render() })
      row.appendChild(b)
      phraseList.appendChild(row)
    })
  }

  // The weakest bar (with its weak neighbour) as a Wait-mode drill for the hand in use.
  function drillFor() {
    if (!course) return null
    const weak = store.get(weakKey(), {})
    const bars = Object.keys(weak).map(Number).sort((x, y) => weak[y] - weak[x] || x - y)
    if (!bars.length) return null
    const a = bars[0], b = weak[a + 1] ? a + 1 : a
    const starts = course.grid.starts
    const p = getPlayer()
    const step = { hand: p ? p.handFilter : 'both', mode: 'PRACTISE', rate: 1, id: 'drill', from: starts[a], to: starts[b + 1] ?? null }
    return { label: spanLabel(song, course.grid, a, b), step }
  }

  // Remember which bars went wrong: bars this run played clean are cleared.
  function recordWeak(player) {
    if (!course || !player.score) return
    const { covered, weak } = weakBars(player.score.expected, course.grid.starts)
    const kept = store.get(weakKey(), {})
    for (const i of covered) delete kept[i]
    for (const w of weak) kept[w.bar] = w.weak
    store.set(weakKey(), kept)
  }

  function start({ step, sectionKey: key, drill = false, part = false }) {
    const p = getPlayer()
    if (!p || !song) return
    if (!part) session = null          // a run of its own ends the short session in the dialog (a stored one stays for resuming)
    sessionDone = null
    if (!saved) saved = { song, mode: p.mode, advancement: p.advancement, hand: p.handFilter, rate: p.rate, from: p.sectionStart || 0, to: p.endAt, loop: { ...p.loop } }
    active = { song, step, sectionKey: key, drill, part }
    hide()
    beginStep({ from: step.from, to: step.to, hand: step.hand, mode: step.mode, rate: step.rate })
  }

  function startCurrent() {
    const cur = current()
    if (cur) { store.set(sectionKey(), cur.section.key); start({ step: cur.step, sectionKey: cur.section.key }) }
  }

  function show() {
    if (!root.classList.contains('hidden')) return
    returnFocus = doc.activeElement
    root.classList.remove('hidden')
    const app = doc.getElementById('app')
    if (app) app.inert = true
    ;(primary.disabled ? closeBtn : primary).focus()
  }

  function hide() {
    if (root.classList.contains('hidden')) return
    root.classList.add('hidden')
    const app = doc.getElementById('app')
    if (app) app.inert = false
    if (returnFocus && returnFocus.focus) returnFocus.focus()
    returnFocus = null
  }

  // Leaving guided practice puts the player back the way it was before the first step.
  function restore() {
    const p = getPlayer()
    if (saved && p && p.song === saved.song) {
      p.setMode(saved.mode)
      p.setAdvancement(saved.advancement)
      p.setHandFilter(saved.hand)
      p.setRate(saved.rate)
      p.setSection(saved.from, saved.to)
      p.setLoop(saved.loop.a, saved.loop.b, saved.loop.on)
      p.restart(false)
      onExit()
    }
    saved = null
  }

  function clearWeakAction() { if (weakBtn) { weakBtn.remove(); weakBtn = null } }

  function open() {
    getPlayer()?.pause()
    if (getSong() !== song || !course) loadCourse()
    sessionDone = null
    marks.msg.textContent = ''
    nameDirty = false
    render()
    show()
  }

  function close() {
    hide()
    active = null
    session = null      // a stored short session stays, so it can be resumed
    restore()
  }

  function reset() {
    hide()
    clearWeakAction()
    active = null
    saved = null
    last = null
    session = null
    sessionDone = null
    nameDirty = false
    course = null
    song = null
    button.classList.add('hidden')
  }

  function onSongLoaded() {
    reset()
    loadCourse()
    button.classList.toggle('hidden', !course)
  }

  // A finished run. true: it was a guided step, judged and shown here (the app shows no
  // results of its own); false: an ordinary run, which may add a weak-bars action to the
  // app's results.
  function onFinish(summary) {
    clearWeakAction()
    const p = getPlayer()
    if (active && (active.song !== getSong() || !p || p.song !== active.song)) { active = null; saved = null }
    if (!active) {
      if (p && song === getSong() && course && summary.mode !== 'WATCH' && p.score && p.score.expected.length) {
        recordWeak(p)
        const drill = hideResults && drillFor()
        const host = drill && doc.querySelector('#results .results-actions')
        if (host) {
          weakBtn = el(doc, 'button', 'ghost guided-weak', 'Practice ' + drill.label.toLowerCase())
          weakBtn.type = 'button'
          weakBtn.addEventListener('click', () => { hideResults(); clearWeakAction(); start({ step: drill.step, sectionKey: null, drill: true }) })
          host.insertBefore(weakBtn, host.lastChild)
        }
      }
      return false
    }
    const { step, sectionKey: key, drill, part } = active
    active = null
    const r = evaluateRun(step, p, summary)
    if (r.earned) recordWeak(p)
    if (r.earned && key) {
      const all = store.get(progressKey(), {})
      const sec = all[key] || (all[key] = {})
      const was = sec[step.id] || { passed: false, best: 0, tries: 0 }
      sec[step.id] = { passed: was.passed || r.passed, best: Math.max(was.best, r.accuracy), tries: was.tries + 1 }
      store.set(progressKey(), all)
      // a finished phrase moves on to the next one with steps left
      const prefs = readPrefs(store)
      if (r.passed && !nextIn(course.sections[selected], prefs)) {
        const nxt = course.sections.findIndex((s) => nextIn(s, prefs))
        if (nxt >= 0) { selected = nxt; store.set(sectionKey(), course.sections[nxt].key) }
      }
    }
    if (part) partDone(r)
    last = { ...r, step, drill }
    notice(r.passed ? stepLabel(step) + ' passed' : r.earned ? 'Not passed yet. Try it again' : 'That run didn’t count')
    render()
    show()
    return true
  }

  function destroy() {
    reset()
    button.remove()
    root.remove()
  }

  // The guided panel and its practice steps own the transport while active.
  const running = () => !!active || !root.classList.contains('hidden')

  return { open, close, reset, onSongLoaded, onFinish, destroy, running, button, root }
}
