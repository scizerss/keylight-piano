import { LANGUAGES, resolveLanguage } from './language-options.js'
import { languageFailed, preferences, tr } from './i18n.js'
import { makeNoteNames } from './note-names.js'

const RETURN_TO = 'keylight.languageReturn'
function addChoice(select, value, label, lang) {
  const option = new Option(label, value)
  if (lang) option.lang = lang
  option.dir = 'auto'
  select.add(option)
}

export function mountLanguageControls({ save, busy }) {
  const $ = id => document.getElementById(id)
  const menu = $('appLanguage'), welcome = $('welcomeLanguage'), notation = $('noteNaming')
  const actions = $('languageActions'), status = $('languageStatus')
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language]
  const automatic = resolveLanguage('auto', preferred)
  for (const select of [menu, welcome]) {
    if (select === menu) addChoice(select, 'auto', tr('Automatic'))
    for (const [code, label] of Object.entries(LANGUAGES)) {
      // Welcome lists each language once. Preserve automatic selection until
      // the first explicit choice. Settings always offers both options.
      const currentAuto = select === welcome && preferences.choice === 'auto' && code === automatic
      addChoice(select, currentAuto ? 'auto' : code, label, code)
    }
    select.value = preferences.choice
  }
  const automaticName = $('automaticLanguage')
  automaticName.lang = automatic
  automaticName.textContent = LANGUAGES[automatic]
  function showNaming(value) {
    const code = resolveLanguage(menu.value, preferred)
    const syllables = makeNoteNames(code, 'solfege').scale
    notation.replaceChildren()
    addChoice(notation, 'abc', 'A B C', 'en')
    addChoice(notation, 'solfege', syllables.slice(0, 3).join(' '), code)
    notation.value = value
    const hint = $('noteNamingHelp')
    hint.textContent = value === 'solfege'
      ? tr('Fixed Do. C is always {0}, in every key.', syllables[0])
      : tr('International note names: C D E F G A B.')
  }
  const dirty = () => menu.value !== preferences.choice || notation.value !== preferences.notation
  function update() {
    automaticName.hidden = menu.value !== 'auto'
    showNaming(notation.value || preferences.notation)
    actions.classList.toggle('hidden', !dirty())
    status.classList.toggle('hidden', !languageFailed)
    if (languageFailed) status.textContent = tr('This language could not be loaded. Keylight is using English.')
  }
  function apply(fromWelcome) {
    const choice = (fromWelcome ? welcome : menu).value
    const names = fromWelcome ? preferences.notation : notation.value
    if (choice === preferences.choice && names === preferences.notation) return
    const error = busy() ? tr('Finish playing, recording or saving before changing languages or note names.')
      : !save(choice, names) ? tr('Couldn’t save this preference. Please try again.') : ''
    if (error) {
      if (fromWelcome) {
        welcome.value = preferences.choice
        $('obStepCopy').textContent = error
      } else {
        status.textContent = error
        status.classList.remove('hidden')
      }
      return
    }
    try { sessionStorage.setItem(RETURN_TO, fromWelcome ? 'welcome' : 'settings') } catch { /* optional focus restoration */ }
    location.reload()
  }
  update()
  menu.addEventListener('change', update)
  notation.addEventListener('change', update)
  $('applyLanguage').addEventListener('click', () => apply(false))
  welcome.addEventListener('change', () => apply(true))
}

// Restore the actual surface once after a successful reload. Never persist a
// startup route in backups or navigate over a file being opened by the host.
export function languageReturn() {
  try {
    const target = sessionStorage.getItem(RETURN_TO)
    sessionStorage.removeItem(RETURN_TO)
    return target
  } catch { return null }
}
