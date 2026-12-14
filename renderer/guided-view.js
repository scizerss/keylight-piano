import { HANDS, HAND_NAME, RATES, stepLabel } from './guided-course.js'
import { dot } from './studio-copy.js'
import { NAME_MAX } from './bookmarks.js'

export function el(doc, tag, cls, text) {
  const element = doc.createElement(tag)
  if (cls) element.className = cls
  if (text != null) element.textContent = text
  return element
}

export function createGuidedView(doc, actions) {
  const button = el(doc, 'button', 'ghost guided-btn hidden', 'Guided practice')
  button.type = 'button'
  button.setAttribute('aria-haspopup', 'dialog')
  button.addEventListener('click', actions.open)
  const bar = doc.querySelector('.player-bottom')
  if (bar) bar.appendChild(button)
  const root = el(doc, 'div', 'guided hidden')
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'guidedTitle')
  const panel = el(doc, 'div', 'guided-panel')
  const head = el(doc, 'div', 'guided-head')
  const title = el(doc, 'h2', 'guided-title')
  title.id = 'guidedTitle'
  const closeBtn = el(doc, 'button', 'link guided-close', 'Close')
  closeBtn.type = 'button'
  closeBtn.addEventListener('click', actions.close)
  head.append(title, closeBtn)
  const body = el(doc, 'div', 'guided-body')
  const verdict = el(doc, 'section', 'guided-verdict hidden')
  const lead = el(doc, 'p', 'guided-lead')
  const primary = el(doc, 'button', 'primary guided-primary', 'Start')
  primary.type = 'button'
  primary.addEventListener('click', actions.start)
  const note = el(doc, 'p', 'guided-note')
  const prefsRow = el(doc, 'div', 'guided-prefs')
  const phraseList = el(doc, 'ol', 'guided-phrases')
  const stepHead = el(doc, 'h3', 'guided-sub')
  const stepList = el(doc, 'ol', 'guided-steps')
  const lists = el(doc, 'div', 'guided-lists')
  const phraseCol = el(doc, 'div', 'guided-col')
  const stepCol = el(doc, 'div', 'guided-col')
  phraseCol.append(el(doc, 'h3', 'guided-sub', 'Phrases'), phraseList)
  stepCol.append(stepHead, stepList)
  lists.append(phraseCol, stepCol)
  // Short session: a plan of up to three parts (guided.js fills it); hidden when there is nothing to plan
  const sessionBox = el(doc, 'section', 'guided-session hidden')
  sessionBox.id = 'guidedSession'
  sessionBox.setAttribute('aria-labelledby', 'guidedSessionHead')
  const sessionHead = el(doc, 'h3', 'guided-sub', 'Short session')
  sessionHead.id = 'guidedSessionHead'
  const sessionText = el(doc, 'p', 'guided-session-text')
  sessionText.setAttribute('role', 'status')
  const sessionPlan = el(doc, 'ol', 'guided-plan')
  const sessionActions = el(doc, 'div', 'guided-session-actions')
  sessionBox.append(sessionHead, sessionText, sessionPlan, sessionActions)
  // Bookmarks: named practice setups for this song (bookmarks.js)
  const marksBox = el(doc, 'section', 'guided-bookmarks')
  marksBox.id = 'guidedBookmarks'
  marksBox.setAttribute('aria-labelledby', 'guidedBookmarksHead')
  const marksHead = el(doc, 'h3', 'guided-sub', 'Bookmarks')
  marksHead.id = 'guidedBookmarksHead'
  const marksForm = el(doc, 'div', 'guided-bm-form')
  const nameWrap = el(doc, 'label', 'guided-bm-field')
  const nameInput = el(doc, 'input')
  nameInput.type = 'text'
  nameInput.id = 'guidedBookmarkName'
  nameInput.maxLength = NAME_MAX
  nameInput.autocomplete = 'off'
  nameInput.setAttribute('autocapitalize', 'sentences')
  nameInput.setAttribute('enterkeyhint', 'done')
  nameWrap.append(el(doc, 'span', null, 'Name'), nameInput)
  const saveBtn = el(doc, 'button', 'ghost guided-bm-save', 'Save current setup')
  saveBtn.type = 'button'
  saveBtn.id = 'guidedBookmarkSave'
  saveBtn.addEventListener('click', actions.saveBookmark)
  nameInput.addEventListener('input', actions.nameTyped)
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); actions.saveBookmark() } })
  marksForm.append(nameWrap, saveBtn)
  const marksMsg = el(doc, 'p', 'guided-note guided-bm-msg')
  marksMsg.setAttribute('role', 'status')
  const marksList = el(doc, 'ul', 'guided-bm-list')
  marksBox.append(marksHead, marksForm, marksMsg, marksList)
  body.append(verdict, lead, primary, note, sessionBox, prefsRow, lists, marksBox)
  panel.append(head, body)
  root.appendChild(panel)
  doc.body.appendChild(root)
  const prefSelect = (label, key, options) => {
    const wrap = el(doc, 'label', 'guided-pref')
    const select = el(doc, 'select')
    for (const [value, text] of options) { const option = el(doc, 'option', null, text); option.value = String(value); select.appendChild(option) }
    select.addEventListener('change', () => actions.preference(key, select.value))
    wrap.append(el(doc, 'span', null, label), select)
    prefsRow.appendChild(wrap)
    return select
  }
  const selects = {
    hand: prefSelect('Hands', 'hand', HANDS.map((hand) => [hand, HAND_NAME[hand]])),
    mode: prefSelect('Start with', 'mode', [['wait', 'Wait mode, then timed'], ['timed', 'Timed only']]),
    rate: prefSelect('Top speed', 'rate', RATES.map((rate) => [rate, Math.round(rate * 100) + '%']))
  }
  const session = { box: sessionBox, text: sessionText, plan: sessionPlan, actions: sessionActions }
  const marks = { box: marksBox, input: nameInput, save: saveBtn, msg: marksMsg, list: marksList }
  return { button, root, closeBtn, primary, title, verdict, lead, note, selects, phraseList, stepList, stepHead, session, marks }
}

export function paintGuidedSteps(doc, view, state) {
  const { current: cur, progress } = state
  view.list.replaceChildren()
  view.head.textContent = cur ? 'Steps for ' + cur.section.label.toLowerCase() : 'Steps'
  if (!cur) return
  for (const step of cur.steps) {
    const status = progress[step.id]?.passed ? 'Done' : step.id === cur.step.id ? 'Next' : 'Later'
    const row = el(doc, 'li', 'guided-step is-' + status.toLowerCase())
    const best = progress[step.id]?.best != null ? dot() + 'best ' + Math.round(progress[step.id].best * 100) + '%' : ''
    row.append(el(doc, 'span', 'guided-step-name', stepLabel(step)), el(doc, 'span', 'guided-step-state', status + best))
    view.list.appendChild(row)
  }
}

const action = (doc, item) => {
  const b = el(doc, 'button', 'ghost guided-session-btn' + (item.danger ? ' danger' : ''), item.label)
  b.type = 'button'
  b.addEventListener('click', item.run)
  return b
}

// model: { hidden, text, plan: [{ name, kind }], results: [{ name, text }], actions: [{ label, run, danger }] }
export function paintSession(doc, view, model) {
  view.box.classList.toggle('hidden', !!model.hidden)
  view.text.textContent = model.hidden ? '' : model.text
  view.plan.replaceChildren()
  for (const item of model.plan || []) {
    const row = el(doc, 'li', 'guided-plan-item' + (item.current ? ' is-current' : ''))
    row.append(el(doc, 'span', 'guided-plan-name', item.name), el(doc, 'span', 'guided-plan-kind', item.kind))
    view.plan.appendChild(row)
  }
  for (const item of model.results || []) {
    const row = el(doc, 'li', 'guided-plan-item')
    row.append(el(doc, 'span', 'guided-plan-name', item.name), el(doc, 'span', 'guided-plan-kind', item.text))
    view.plan.appendChild(row)
  }
  view.plan.classList.toggle('hidden', !view.plan.children.length)
  view.actions.replaceChildren(...(model.actions || []).map((item) => action(doc, item)))
  view.actions.classList.toggle('hidden', !(model.actions || []).length)
}

// items: [{ id, name, meta, ok }]; an out-of-date bookmark can only be deleted
export function paintBookmarks(doc, view, items, run) {
  view.list.replaceChildren()
  view.list.classList.toggle('hidden', !items.length)
  for (const item of items) {
    const row = el(doc, 'li', 'guided-bm' + (item.ok ? '' : ' is-stale'))
    const text = el(doc, 'div', 'guided-bm-text')
    text.append(el(doc, 'span', 'guided-bm-name', item.name), el(doc, 'span', 'guided-bm-meta', item.ok ? item.meta : 'This song changed since you saved this'))
    const buttons = el(doc, 'div', 'guided-bm-buttons')
    if (item.ok) {
      const restore = el(doc, 'button', 'ghost guided-bm-btn', 'Restore')
      restore.type = 'button'
      restore.setAttribute('aria-label', 'Restore ' + item.name)
      restore.addEventListener('click', () => run.restore(item.id))
      buttons.appendChild(restore)
    }
    const remove = el(doc, 'button', 'ghost guided-bm-btn', 'Delete')
    remove.type = 'button'
    remove.setAttribute('aria-label', 'Delete ' + item.name)
    remove.addEventListener('click', () => run.remove(item.id))
    buttons.appendChild(remove)
    row.append(text, buttons)
    view.list.appendChild(row)
  }
}
