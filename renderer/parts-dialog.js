import { countText, tr } from './i18n.js'
// The Parts dialog: who plays each part of an added song (song-parts.js holds the rules). It opens from the result of adding a
// song and from More in the player, and saves nothing until "Use these parts".
import { PART_ROLES, cleanPartRoles, songParts } from './song-parts.js'
import { pitchName } from './editor-model.js'

const ROLE_TEXT = { right: tr('Right hand'), left: tr('Left hand'), both: tr('Both hands'), app: tr('App plays it'), off: tr('Off') }
const plays = (role) => role === 'right' || role === 'left' || role === 'both'
const notesText = (n) => countText(n, '{0} note', '{0} notes')

// "2 of 5 parts for your hands, the app plays 3": the choice in a line, for the import result
export function partsSummary(rec) {
  const parts = songParts(rec).filter((p) => p.count)
  if (!parts.length) return ''
  const roles = cleanPartRoles(rec.partRoles, rec)
  const role = (p) => (roles ? roles[p.index] : p.role)
  const yours = parts.filter((p) => plays(role(p))).length, app = parts.filter((p) => role(p) === 'app').length
  return tr('{0} parts for your hands{1}', yours === parts.length ? tr('All {0}', yours) : tr('{0} of {1}', yours, parts.length), app ? tr(', the app plays {0}', app) : '')
}

// save(id, change, from) stores the choice: change(record) gets the song as it is stored now and returns it with the choice, or throws
// when the song is no longer the one on screen. from: what open() was told, so the caller knows which screen asked. appIsSilent(): the setting that lets the app play along is off
export function mountPartsDialog({ $, save, notice, appIsSilent = () => false }) {
  const dlg = $('partsDialog'), list = $('partsList')
  let rec = null, from = null, parts = [], saving = false

  const chosen = () => parts.map((p) => (p.count ? list.querySelector(`[data-part="${p.index}"]`).value : p.role))
  const say = (text) => { $('partsError').textContent = text }
  function sync() {
    const roles = chosen()
    $('partsSilent').hidden = !(roles.includes('app') && appIsSilent())
    $('partsReset').disabled = parts.every((p, i) => roles[i] === p.role)
    if (parts.some((p, i) => p.count && plays(roles[i]))) say('')
  }
  function row(p, role) {
    const li = document.createElement('li'), text = document.createElement('div'), name = document.createElement('b'), detail = document.createElement('span'), select = document.createElement('select')
    name.textContent = p.name || tr('Part {0}', p.index + 1)
    name.id = 'partName' + p.index; detail.id = 'partDetail' + p.index
    detail.textContent = [p.instrument, notesText(p.count), p.low === p.high ? pitchName(p.low) : tr('{0} to {1}', pitchName(p.low), pitchName(p.high))].filter(Boolean).join(', ')
    select.className = 'imp-input'
    select.dataset.part = p.index
    select.setAttribute('aria-labelledby', name.id)
    select.setAttribute('aria-describedby', detail.id)
    for (const r of PART_ROLES) select.append(new Option(ROLE_TEXT[r], r))
    select.value = role
    select.onchange = sync
    text.append(name, detail)
    li.append(text, select)
    return li
  }
  // the parts and their notes, to tell a song that changed under the dialog
  const layout = (record) => JSON.stringify(songParts(record).map((p) => [p.name, p.count, p.low, p.high, p.role]))
  function busy(on) {
    saving = on
    for (const id of ['partsSave', 'partsClose', 'partsReset']) $(id).setAttribute('aria-disabled', String(on))
    dlg.setAttribute('aria-busy', String(on))
  }
  function open(record, origin = null) {
    parts = songParts(record)
    if (!parts.length || dlg.open) return false
    rec = record; from = origin
    const roles = cleanPartRoles(rec.partRoles, rec)
    list.replaceChildren(...parts.filter((p) => p.count).map((p) => row(p, roles ? roles[p.index] : p.role)))
    say('')
    sync()
    const back = document.activeElement
    dlg.addEventListener('close', () => { rec = null; if (back && back.isConnected && back !== document.body) back.focus() }, { once: true })
    dlg.showModal()
    list.querySelector('select').focus({ preventScroll: true })
    return true
  }

  $('partsReset').onclick = () => {
    if (saving) return
    for (const p of parts) if (p.count) list.querySelector(`[data-part="${p.index}"]`).value = p.role
    sync()
    list.querySelector('select').focus({ preventScroll: true })       // the button has just gone grey
  }
  $('partsClose').onclick = () => { if (!saving) dlg.close() }
  // Escape waits for the save too. (Browsers let the first `cancel` be refused but not a second one, so the key itself is stopped.)
  dlg.addEventListener('keydown', (e) => { if (saving && e.key === 'Escape') e.preventDefault() })
  dlg.addEventListener('cancel', (e) => { if (saving) e.preventDefault() })
  $('partsSave').onclick = async () => {
    if (saving || !rec) return
    const roles = chosen()
    if (!parts.some((p, i) => p.count && plays(roles[i]))) { say(tr('Give at least one part to a hand.')); return }
    const next = cleanPartRoles(roles, rec), before = cleanPartRoles(rec.partRoles, rec)
    if (JSON.stringify(next) === JSON.stringify(before)) { dlg.close(); return }
    const seen = layout(rec)
    busy(true)
    try {
      await save(rec.id, (stored) => {
        if (layout(stored) !== seen) throw new Error(tr('The song changed in the meantime. Close this and open Parts again.'))
        return { ...stored, partRoles: next }
      }, from)
      busy(false)
      dlg.close()
    } catch (e) { say(tr('Could not save the parts: {0}', e.message)); notice(tr('Could not save the parts: {0}', e.message)) } finally { busy(false) }
  }
  return { open }
}
