import { tr } from './i18n.js'
import { loadSampledPiano, sampledPianoStatus, setInstrument, currentInstrument, instrumentList } from './audio.js'

export function mountInstrumentControls({ settings, save, notice, changed }) {
  const selects = ['instrument', 'btnInst'].map((id) => document.getElementById(id))
  const state = document.getElementById('sampleStatus')
  let request = 0
  for (const select of selects) select.replaceChildren(...instrumentList().map((instrument) => Object.assign(document.createElement('option'), { value: instrument.id, textContent: instrument.name })))
  const sync = () => { for (const select of selects) select.value = currentInstrument() }
  const updateStatus = () => {
    const status = sampledPianoStatus()
    state.textContent = status.state === 'loading' ? tr('Loading {0} of {1} recordings', status.loaded, status.total)
      : status.state === 'ready' ? tr('Bundled recordings ready')
        : status.state === 'unavailable' ? tr('Unavailable. Select Sampled piano to retry.') : tr('Bundled recordings, ready to load')
  }
  async function choose(id, persist = true) {
    const token = ++request
    if (id === 'sampled-piano') {
      state.textContent = tr('Loading bundled piano recordings')
      const timer = setInterval(updateStatus, 100)
      let loaded
      try { loaded = await loadSampledPiano() } finally { clearInterval(timer); updateStatus() }
      if (token !== request) return false
      if (loaded.state !== 'ready') {
        updateStatus(); sync()
        notice(loaded.error || tr('The sampled piano could not load. Your previous instrument is still selected.'))
        return false
      }
    }
    if (token !== request) return false
    if (!setInstrument(id)) { sync(); return false }
    if (persist) { settings.instrument = currentInstrument(); save() }
    sync()
    changed(); updateStatus()
    return true
  }
  for (const select of selects) select.onchange = () => choose(select.value)
  updateStatus()
  sync()
  const initial = settings.instrument || 'sampled-piano'
  // Hydration can finish after Settings opens. Only a user selection writes
  // storage, so background sample loading cannot overwrite newer preferences.
  choose(initial, false)
  return { choose, sync }
}
