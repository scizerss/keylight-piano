import { tr } from './i18n.js'
// The keyboard-shortcuts and About dialogs. Both are styled <dialog>s in index.html: showModal() makes the
// app behind them inert, focus lands on the Close button and goes back to where it was when they close.
// The licence files are local app resources. Opening the sheet does not contact a server.

const $ = (id) => document.getElementById(id)

// The same promise can serve two quick opens. Keep successes and let a later
// visit retry a missing file, even when the host never finished its response.
function licenceReader() {
  const files = new Map()
  return function read(path) {
    if (files.has(path)) return files.get(path)
    const controller = new AbortController()
    let timer
    const timeout = new Promise(resolve => {
      timer = setTimeout(() => { resolve(null); controller.abort() }, 4000)
    })
    const request = async () => {
      const response = await fetch(new URL(path, location.href), { signal: controller.signal })
      if (response.ok) return (await response.text()).trim()
    }
    const result = Promise.race([request(), timeout]).catch(() => null).then(text => {
      clearTimeout(timer)
      if (!text) files.delete(path)
      return text
    })
    files.set(path, result)
    return result
  }
}

/** True when typing in this element should not trigger a shortcut. */
function typing(t) {
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
}

/**
 * Wire the two dialogs.
 * @param {{version: string, songCount: number, mutopiaCount: number, canOpen: () => boolean}} o
 *   canOpen: false while something else owns the keyboard (the results, the setup)
 *   licencesBundled: the notices files are in the app (iPhone/iPad), so About can show them in a sheet
 */
export function mountInfoDialogs(o) {
  const shortcuts = $('shortcutsDialog'), about = $('aboutDialog')
  if (!shortcuts || !about) return { openShortcuts() {}, openAbout() {} }
  $('aboutVersion').textContent = /^\d/.test(o.version) ? 'v' + o.version : o.version
  const credits = o.licencesBundled ? tr('See Licences and acknowledgements for credits.')
    : tr('See LICENSES/original-songs.md and LICENSES/mutopia-songs.md for credits.')
  $('aboutMusic').textContent = tr('The {0} pieces include Keylight Originals, arrangements of public-domain music and {1} pieces from the Mutopia Project. Each Mutopia piece shows its licence under the title while you play. {2}', o.songCount, o.mutopiaCount, credits)
  const licences = $('aboutLicences'), notices = $('noticesDialog')
  // Each swap closes one modal before opening another. The close event can
  // arrive after the next sheet has opened, or after a quick round trip.
  let active, caller
  function present(dialog, focus) {
    active = dialog
    dialog.showModal()
    // Keep the first control in view. Returning to Licences may need to
    // scroll the panel on a short screen.
    const button = focus || dialog.querySelector('.diagnostics-heading button')
    button?.focus()
  }
  function start(dialog, trigger) {
    if (document.querySelector('dialog[open]')) return false
    caller = trigger || document.activeElement
    present(dialog)
    return true
  }
  function swap(from, to) {
    if (!from.open || active !== from) return
    from.close()
    present(to)
  }
  function closed(dialog) {
    if (dialog.open || active !== dialog) return
    const target = caller
    active = null
    caller = null
    if (document.querySelector('dialog[open]')) return
    if (dialog === notices) {
      caller = target
      present(about, licences)
      return
    }
    if (target && target !== document.body && target.isConnected && !target.disabled && target.getClientRects().length) {
      target.focus({ preventScroll: true })
    } else o.restoreFocus?.()
  }
  const openShortcuts = e => start(shortcuts, e?.currentTarget)
  const openAbout = e => start(about, e?.currentTarget)
  $('shortcutsAbout').onclick = () => swap(shortcuts, about)
  $('aboutShortcuts').onclick = () => swap(about, shortcuts)
  const privacy = $('aboutPrivacy'), error = $('aboutPrivacyError')
  if (privacy && error && o.openPrivacy) {
    let request = 0
    privacy.classList.remove('hidden')
    about.addEventListener('close', () => { request++; error.hidden = true; error.textContent = '' })
    privacy.onclick = async () => {
      const current = ++request
      error.hidden = true
      const opened = await o.openPrivacy()
      if (!opened && current === request && about.open) {
        error.hidden = false
        error.textContent = tr('Could not open the privacy policy. Visit keylightpiano.app/privacy in your browser.')
      }
    }
  }
  // Licences and acknowledgements, in the app: the notices files travel inside the mobile apps (web/THIRD_PARTY_NOTICES.md,
  // LICENSES/), one level above the page. Where they are not bundled (the desktop app has them in its folder, not on the page) the row stays hidden.
  if (o.licencesBundled && licences && notices) {
    const FILES = [
      [tr('Third-party notices'), '../THIRD_PARTY_NOTICES.md'],
      [tr('Salamander Grand Piano recordings (CC BY 3.0)'), '../LICENSES/piano-samples-CC-BY-3.0.txt'],
      [tr('Piano recordings: credits'), '../LICENSES/piano-samples.md'],
      [tr('Keylight Originals'), '../LICENSES/original-songs.md'],
      [tr('Music from the Mutopia Project'), '../LICENSES/mutopia-songs.md'],
      [tr('Keyboard light protocol'), '../LICENSES/PartykeysProtocol-MIT.txt'],
      [tr('Keyboard rendering'), '../LICENSES/blocksd-ISC.txt'],
      [tr('Keyboard light commands'), '../LICENSES/ROLI-Blocks-ISC.txt'],
      [tr('Keyboard connection'), '../LICENSES/ROLILearn4All-MIT.txt'],
      [tr('Outfit font'), 'fonts/OFL.txt'],
      [tr('Basic Pitch and Apache licence'), 'models/basic-pitch/LICENSE'],
      [tr('Piano transcription code'), '../LICENSES/Music2MIDI-MIT.txt'],
      [tr('Sheet music'), 'vendor/opensheetmusicdisplay.LICENSES.txt'],
      [tr('Bundled libraries'), 'vendor/LICENSES.txt']
    ]
    const read = licenceReader()
    const body = $('noticesBody')
    let visit = 0, complete = false
    licences.classList.remove('hidden')
    licences.onclick = async () => {
      if (!about.open || active !== about) return
      const token = ++visit
      swap(about, notices)
      body.scrollTop = 0
      if (complete) return
      const status = document.createElement('p')
      status.setAttribute('role', 'status')
      status.textContent = tr('Loading licence texts…')
      body.replaceChildren(status)
      const texts = await Promise.all(FILES.map(([, path]) => read(path)))
      if (visit !== token || !notices.open || active !== notices) return
      complete = texts.every(Boolean)
      if (complete) status.remove()
      else {
        const missing = FILES.filter((_, i) => !texts[i]).map(([title]) => title)
        status.textContent = tr('Close and reopen Licences to retry. Could not load {0}.', missing.join(', '))
      }
      texts.forEach((text, i) => {
        if (!text) return
        const h = document.createElement('h3'); h.textContent = FILES[i][0]
        const pre = document.createElement('pre'); pre.textContent = text
        body.append(h, pre)
      })
    }
  }
  for (const dialog of [about, shortcuts, notices]) {
    dialog?.addEventListener?.('close', () => closed(dialog))
  }
  const link = (id, fn) => { const b = $(id); if (b) b.onclick = fn }
  link('openShortcuts', openShortcuts)
  link('openAbout', openAbout)
  document.addEventListener('keydown', (e) => {
    if (e.key !== '?' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
    if (typing(e.target) || document.querySelector('dialog[open]') || !o.canOpen()) return
    e.preventDefault()
    openShortcuts()
  })
  return { openShortcuts, openAbout }
}
