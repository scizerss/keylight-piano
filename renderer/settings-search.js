// Settings search: types into #settingsSearch filter the rows of the grouped Settings page (#screen-settings).
// A "unit" is one row of a .kl-group (or a whole card that has no group); it matches on its own text plus an optional data-kw
// (extra words, like "metronome" on the Count-in row). A card whose title matches shows all of its rows. Cards left with no
// match are hidden, and the folded Advanced group opens while a search matches inside it (and closes again afterwards).
// Rows another part of the app hid (the .hidden class: no battery, no camera on a phone) are never shown by a search.
// Accept unaccented searches and Arabic typed without vocalization marks.
const norm = t => String(t || '').toLowerCase().normalize('NFD')
  .replace(/[\p{M}\u0640\u2066-\u2069]+/gu, '')
  .replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/\s+/g, ' ').trim()

export function matchUnits(units, query) {
  const q = norm(query)
  return units.map((u) => !q || norm(u.text + ' ' + (u.kw || '')).includes(q))
}

// Move grouped help text out of the inset surface, keeping each group's footer together.
// trailingOnly (the desktop window): only the help that ends a group moves; help between rows stays beside the row it explains.
export function moveSettingsFooters(root, { trailingOnly = false } = {}) {
  // Groups with an id are shown and hidden by the app (the TV card), so their footers stay inside them.
  for (const group of root.querySelectorAll('#screen-settings .settings-card > .kl-group:not([id])')) {
    let help = [...group.querySelectorAll(':scope > p.cam-help')]
    if (trailingOnly) {
      const tail = []
      for (let el = group.lastElementChild; el && el.matches('p.cam-help'); el = el.previousElementSibling) tail.unshift(el)
      help = tail
    }
    if (help.length) group.after(...help)
  }
}

export function mountSettingsSearch(root = document) {
  const input = root.getElementById('settingsSearch')
  const screen = root.getElementById('screen-settings')
  if (!input || !screen) return { filter() {} }
  const clear = root.getElementById('settingsSearchClear'), none = root.getElementById('settingsNoMatch')
  let advancedWas = null

  const cardsOf = () => [...screen.querySelectorAll('.settings-grid > .settings-card, .settings-grid > .settings-group')]
  const hidden = (el) => el.classList.contains('hidden') || el.getAttribute('aria-hidden') === 'true'

  function filter(raw) {
    const q = norm(raw)
    clear && clear.classList.toggle('hidden', !raw)
    let shown = 0
    for (const card of cardsOf()) {
      const own = hidden(card)
      const title = norm((card.querySelector('h3, summary') || {}).textContent)
      const groups = [...card.querySelectorAll(':scope > .kl-group')]
      if (root.documentElement?.classList.contains('studio')) {
        // A live status can be the next calibration step or a connection
        // warning. Hide only static footers while the matched card is open.
        for (const footer of card.querySelectorAll(':scope > p.cam-help')) {
          footer.classList.toggle('s-off', !!q && footer.getAttribute('role') !== 'status')
        }
      }
      // The Apply row and the notation hint belong to the pair of selectors.
      const all = !q || title.includes(q) || (card.id === 'setLanguage' &&
        norm(card.textContent + ' ' + [...card.querySelectorAll('[data-kw]')].map(el => el.dataset.kw).join(' ')).includes(q))
      let any = false
      for (const group of groups.length ? groups : [card]) {
        const units = group === card ? [card] : group.children
        let groupHit = false
        for (const u of units) {
          const hit = all || (!u.matches('p.cam-help') && norm(u.textContent + ' ' + (u.dataset?.kw || '')).includes(q))
          if (u !== card) u.classList.toggle('s-off', !hit)
          if (hit && !hidden(u)) groupHit = true
        }
        if (group !== card) group.classList.toggle('s-off', !!q && !groupHit)
        if (groupHit && !hidden(group) && !own) any = true
      }
      card.classList.toggle('s-off', !any && !!q)
      if (any || !q) shown++
      if (card.tagName === 'DETAILS' && card.id === 'setAdvanced') {
        if (q && any) { if (advancedWas == null) advancedWas = card.open; card.open = true }
        else if (!q && advancedWas != null) { card.open = advancedWas; advancedWas = null }
      }
    }
    if (none) none.classList.toggle('hidden', !q || shown > 0)
  }
  input.addEventListener('input', () => filter(input.value))
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape' && input.value) { e.stopPropagation(); input.value = ''; filter('') } })
  if (clear) clear.addEventListener('click', () => { input.value = ''; filter(''); input.focus() })
  return { filter }
}
