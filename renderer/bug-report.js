// The same composer runs on the public support page and in the offline app.
// No background submission, web storage, cookies, file access or analytics.
export const REPORT_ADDRESS = 'support@keylightpiano.app'
const mailStart = 'mailto:' + REPORT_ADDRESS + '?subject=Keylight%20bug%20report&body='
const platformNames = ['iOS', 'iPhone', 'iPad', 'Android', 'Mac', 'Windows', 'Website']

// Never take port names, native messages or other free text from diagnostics.
export function reportDetails({ inputs, outputs, keyboards, sampleRate } = {}) {
  const count = (n) => Number.isSafeInteger(n) && n >= 0 && n < 10000 ? n : 'unknown'
  return [
    'MIDI inputs: ' + count(inputs),
    'MIDI outputs: ' + count(outputs),
    'Selected keyboards: ' + count(keyboards),
    'Audio sample rate: ' + (Number.isInteger(sampleRate) && sampleRate >= 8000 && sampleRate <= 384000 ? sampleRate + ' Hz' : 'unknown')
  ].join('\n')
}

function reportContext({ platform = '', version = '', details = null } = {}) {
  const lines = []
  if (platformNames.includes(platform)) lines.push('Platform: ' + platform)
  if (typeof version === 'string' && /^\d{1,5}(?:\.\d{1,5}){1,3}(?:-[a-z0-9.-]{1,34})?(?: \(\d{1,10}\))?$/i.test(version)) lines.push('Keylight: ' + version)
  if (details) lines.push(reportDetails(details))
  return lines.join('\n')
}

export function prepareReport(description, options) {
  if (typeof description !== 'string') return null
  const note = description.replace(/\r\n?/g, '\n')
  if (!note.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2060\ufeff]/g, '').trim()) return null
  const context = reportContext(options)
  const body = context ? note + '\n\n' + context : note
  // The host rejects double encoding (%25), controls, and malformed UTF-8.
  // Never rewrite or truncate the message to make it fit a mailto URL.
  let url = null
  if (body.length <= 1800 && !/[%\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/.test(body)) {
    try {
      const candidate = mailStart + encodeURIComponent(body)
      if (candidate.length <= 1800) url = candidate
    } catch { /* malformed UTF-16: offer a selectable copy */ }
  }
  return { body, context, url }
}

// The public site can use this file on its own. In the app, translate the
// instructions and buttons while preserving the report the user can inspect.
const english = (text, ...args) => text.replace(/\{(\d+)\}/g, (token, n) => args[n] ?? token)
export function mountBugReport(root, { platform, version, getDetails, open, copy, save, share = false, tr = english }) {
  const el = (id) => root.querySelector('#' + id)
  const message = el('bugMessage'), status = el('bugStatus'), action = el('bugEmail')
  const details = el('bugDetails'), include = el('bugInclude'), picker = el('bugPlatform')
  const manual = el('bugManual'), full = el('bugFull'), warning = el('bugPaste')
  const saveButton = el('bugSave'), copyButton = el('bugCopy')
  let snapshot, revision = 0, copied = false
  if (share) saveButton.textContent = tr('Share report')
  const options = () => ({
    platform: picker ? picker.value : platform, version, details: include?.checked ? snapshot : null
  })
  const prepare = () => prepareReport(message.value, options())
  function feedback(text) {
    status.textContent = text
    status.scrollIntoView({ block: 'nearest' })
  }
  function update() {
    revision++
    copied = false
    status.textContent = ''
    message.removeAttribute('aria-invalid')
    manual.hidden = true
    full.value = ''
    const result = prepare()
    const paste = !!result && !result.url
    warning.hidden = !paste
    action.textContent = paste ? tr('Copy for email') : tr('Open email')
    const context = result?.context ?? reportContext(options())
    details.hidden = !context
    details.textContent = context
  }
  function validate() {
    const report = prepare()
    if (!report) {
      message.setAttribute('aria-invalid', 'true')
      status.textContent = tr('Describe what happened first.')
      message.focus()
    }
    return report
  }
  function showManual(report) {
    manual.hidden = false
    full.value = report.body
    full.focus()
    full.select()
    status.textContent = tr('Copy the selected text, then paste it into your email.')
  }
  async function copyReport() {
    const report = validate()
    if (!report) return
    const ticket = ++revision
    try {
      if (await copy(report.body) === false) throw new Error('Clipboard unavailable')
      if (ticket !== revision) return
      copied = true
      feedback(tr('Copied. Paste the report into an email to {0}.', REPORT_ADDRESS))
      if (!report.url) action.textContent = tr('Open email to paste')
    } catch {
      if (ticket !== revision) return
      showManual(report)
      if (!report.url) action.textContent = tr('Open email to paste')
    }
  }
  action.onclick = async () => {
    const report = validate()
    if (!report) return
    if (!report.url && !copied && manual.hidden) return copyReport()
    const ticket = ++revision
    let opened = false
    try { opened = await open(report.url || mailStart + 'Keylight%20bug%20report%0A%0A') !== false } catch { /* no handler */ }
    if (ticket !== revision) return
    feedback(!opened ? tr('No email app opened. Copy or save the report and email it to {0}.', REPORT_ADDRESS)
      : report.url ? tr('Review and send in your email app. If it didn’t open, use Copy report.')
        : tr('Paste your full report before sending. If email didn’t open, write to {0}.', REPORT_ADDRESS))
  }
  copyButton.onclick = copyReport
  saveButton.onclick = async () => {
    const report = validate()
    if (!report) return
    const ticket = ++revision
    try {
      await save(new Blob([report.body], { type: 'text/plain;charset=utf-8' }), 'keylight-bug-report.txt')
      if (ticket === revision) feedback(share ? tr('Check the destination before sharing.') : tr('Save requested. Attach the text file to your email.'))
    } catch {
      if (ticket === revision) feedback(tr('Could not save. Copy the report instead.'))
    }
  }
  message.addEventListener('input', update)
  picker?.addEventListener('change', update)
  include?.addEventListener('change', () => {
    snapshot = include.checked ? getDetails() : null
    update()
  })
  function reset() {
    if (include) include.checked = false
    snapshot = null
    update()
  }
  reset()
  return { reset }
}
