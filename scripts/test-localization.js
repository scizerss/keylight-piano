// Locale integration contracts, no instruments, store session or browser required.
const assert = require('node:assert/strict')
const { readFileSync, readdirSync, existsSync } = require('node:fs')
const { join } = require('node:path')
const root = join(__dirname, '../renderer')
const read = file => readFileSync(join(root, file), 'utf8')
const tokens = s => (s.match(/\{(?:[A-G]|\d+)\}/g) || []).sort()
const sameKeys = (a, b, where) => {
  const keys = x => new Set(Object.keys(x))
  assert.deepEqual(keys(a), keys(b), where)
}
// Compare local accidental names and written symbols on the same pitch.
// A translated D flat must not quietly turn into a D natural or a D sharp.
function spelledNotes(text) {
  const clean = text
    // "un bémol, celui du Si" names the accidental before the pitch.
    .replace(/(?:bémol, celui du|bemol, el de) (\{[A-G]\})/gu, '$1♭')
    .replace(/sostenido, el de (\{[A-G]\})/gu, '$1♯')
    .replace(/(\{[A-G]\}) (?:sharp|dièse|sostenido|sustenido|دييز)(?!\p{L})/gu, '$1♯')
    .replace(/(\{[A-G]\}) (?:flat|bémol|bemol|بيمول)(?!\p{L})/gu, '$1♭')
  return (clean.match(/\{[A-G]\}[♭♯#b]?(?:-?\d+)?/g) || []).map(x => x.replace('#', '♯').replace('b', '♭')).sort()
}
const clean = s => s.replace(/[\u2066-\u2069]/g, '').trim()
const code = /^[a-z][a-z](-[A-Z]{2})?$/
const plain = (s, where) => {
  assert.ok(typeof s === 'string' && s.length > 0 && s.trim() === s, where)
  // Translators supply plain text. Bidi isolates come from the compositor.
  assert.doesNotMatch(s, /[<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]/, where)
  assert.doesNotMatch(s.replace(/\{(?:[A-G]|\d+)\}/g, ''), /[{}]/, where)
}

function checkPreferences({ resolveLanguage, readPreferences, validLanguage, validNotation }, validStoredValue) {
  const readFrom = values => readPreferences({ getItem: key => values[key] ?? null }, ['it-IT', 'fr-CA'])
  const prefs = settings => readFrom({ 'lumi.settings': JSON.stringify(settings) })
  assert.deepEqual(readFrom({}), { choice: 'auto', language: 'fr', notation: 'abc' })
  assert.deepEqual(prefs({ experience: 'new' }), { choice: 'en', language: 'en', notation: 'abc' })
  assert.equal(readFrom({ 'lumi.onboarded': 'true' }).language, 'en')
  assert.equal(readFrom({ 'lumi.settings': '{' }).language, 'en')
  assert.equal(readPreferences({ getItem() { throw Error('private storage') } }, ['ar']).language, 'en')
  assert.equal(prefs({ language: 'auto', notation: 'solfege' }).language, 'fr')
  assert.equal(prefs({ language: 'de', notation: 'abc' }).language, 'de')
  assert.equal(resolveLanguage('auto', ['xx', 'pt-PT']), 'pt-BR')
  assert.equal(resolveLanguage('auto', ['sv_FI', 'pt']), 'sv')
  assert.equal(resolveLanguage('auto', ['en-GB', 'es']), 'en')
  assert.equal(resolveLanguage('auto', ['zz', null, 0]), 'en')
  assert.ok(validStoredValue('lumi.settings', { language: 'pt-BR', notation: 'solfege' }))
  for (const bad of [false, null, 0, 'constructor', '__proto__', ['ar'], '../ar', 'pt', 'ABC', 'DO']) {
    assert.equal(validLanguage(bad), false)
    assert.equal(validNotation(bad), false)
    assert.equal(resolveLanguage(bad, ['ar']), 'en')
    assert.equal(validStoredValue('lumi.settings', { language: bad }), false)
    assert.equal(validStoredValue('lumi.settings', { notation: bad }), false)
  }
}

function checkCourse(source, translated, { originalOptions }, optionOrder, text) {
  let lessons = 0, questions = 0, tasks = 0
  for (const [li, level] of translated.levels.entries()) {
    const before = source.levels[li]
    assert.equal(level.id, before.id)
    assert.equal(level.lessons.length, before.lessons.length)
    lessons += level.lessons.length
    const original = [...before.lessons, before.exam]
    for (const [ci, chapter] of [...level.lessons, level.exam].entries()) {
      const was = original[ci]
      assert.equal(chapter.id, was.id)
      assert.equal(chapter.title, text(was.title))
      assert.equal(chapter.items.length, was.items.length)
      if (was.teach) assert.deepEqual(chapter.teach, was.teach.map(text))
      for (const [i, task] of chapter.items.entries()) {
        tasks++
        const prev = was.items[i]
        assert.equal(task.id, prev.id)
        assert.equal(task.type, prev.type)
        if (task.type !== 'theory') {
          assert.deepEqual(task.params, prev.params, task.id)
          continue
        }
        questions++
        const p = task.params, q = prev.params
        assert.equal(p.answer, q.answer)
        assert.deepEqual(p.options, q.options.map(text))
        assert.deepEqual(originalOptions(p.options), q.options)
        assert.deepEqual(optionOrder(task), optionOrder(prev), task.id)
        // Keep accidentals and Arabic letters when comparing answer choices.
        const norm = s => clean(s).normalize('NFC').replace(/[.!?؟]+$/, '').toLowerCase()
        assert.equal(new Set(p.options.map(norm)).size, p.options.length, task.id + ' indistinguishable answers')
      }
    }
  }
  assert.ok(lessons >= 94 && questions >= 151 && tasks >= 585)
  return [lessons, questions, tasks]
}

// A missing phrase in every dictionary would still pass a pairwise comparison.
// Include the source of static labels and literal translation calls in the check.
// Technical identifiers, URLs and artist credits intentionally keep their spelling.
function checkUIKeys(catalog, languages) {
  // Desktop donation copy lives entirely in the module excluded from mobile.
  const desktop = JSON.parse(read('support.js').match(/const labels = (\{[\s\S]*?\n\})/)[1])
  assert.deepEqual(new Set(Object.keys(desktop)), new Set(languages))
  for (const [locale, entries] of Object.entries(desktop)) {
    sameKeys(desktop.fr, entries, locale + ' desktop labels')
    for (const [key, text] of Object.entries(entries)) {
      plain(text, locale + ' ' + key)
      assert.deepEqual(tokens(text), tokens(key))
      assert.ok(!Object.hasOwn(catalog, key), 'desktop-only text in mobile catalog: ' + key)
    }
  }
  const sources = new Set()
  const add = text => {
    const key = text.trim().replace(/\s+/g, ' ')
    if (/[A-Za-z]{2}/.test(key)) sources.add(key)
  }
  const files = readdirSync(root, { recursive: true })
  const host = '../android/host-bootstrap.js'
  if (existsSync(join(root, host))) files.push(host)
  for (const name of files) {
    const file = name.replaceAll('\\', '/')
    if (!file.endsWith('.js') || /^(vendor|songs|i18n|models|course\/levels)\//.test(file) || file === 'support.js') continue
    const code = read(name)
    // Only string literals. Never evaluate renderer code during source collection.
    const literal = /(['"])((?:\\.|(?!\1)[^\\\r\n])*)\1/g
    for (const call of code.matchAll(/\b(?:tr(?:Html)?\(\s*|countText\([^,\n]+,\s*)/g)) {
      let at = call.index + call[0].length
      for (let i = 0; i < (call[0].startsWith('countText') ? 2 : 1); ++i) {
        if (!/['"]/.test(code[at])) break
        literal.lastIndex = at
        const part = literal.exec(code)
        if (!part || part.index !== at) break
        add(part[2].replace(/\\(['"\\])/g, '$1').replace(/\\[nrt]/g, ' '))
        at = literal.lastIndex + (/^\s*,\s*/.exec(code.slice(literal.lastIndex, literal.lastIndex + 40))?.[0].length || 0)
      }
    }
  }
  // The host can also send filenames or arbitrary error text. Only these exact
  // messages go through the message catalog.
  const hostNotices = read('messages.js').match(/const hostNotices = new Set\(\[([\s\S]*?)\]\)/)[1]
  for (const [, value] of hostNotices.matchAll(/'((?:\\.|[^'\\])*)'/g)) add(value.replace(/\\'/g, "'"))
  const decode = s => s.replace(/&(?:amp|nbsp|lt|gt|quot|#39);/g, a =>
    ({ '&amp;': '&', '&nbsp;': ' ', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[a])
  for (const file of ['index.html', 'tv.html']) {
    const body = read(file).split(/<body\b/)[1]
      .replace(/<!-- desktop-support:(\w+):begin -->[\s\S]*?<!-- desktop-support:\1:end -->/g, '')
      .replace(/<!--[\s\S]*?-->|<(script|style|pre|code|textarea)\b[^>]*>[\s\S]*?<\/\1>/g, '')
    for (const attr of body.matchAll(/\s(?:title|aria-label|aria-description|aria-valuetext|alt|placeholder|data-tooltip)="([^"]+)"/g)) add(decode(attr[1]))
    for (const node of body.matchAll(/>([^<>]+)</g)) add(decode(node[1]))
  }
  assert.ok(sources.size > 2600, 'authored interface text was scanned')
  const unchanged = new Set(['USB', 'BPM', 'Keylight', 'support@keylightpiano.app',
    'github.com/scizerss/keylight-piano', 'GRAB (github.com/demixme/GRAB)', 'KEYLIGHT'])
  const missing = [...sources].filter(k => !unchanged.has(k) && !Object.hasOwn(catalog, k) && !Object.hasOwn(desktop.fr, k))
  assert.deepEqual(missing, [], 'interface text missing from all catalogs')
}

async function checkTransfers() {
  const { pageHeld, holdPage, reloadAfterSave } = await import('../renderer/page-hold.js')
  const before = globalThis.location
  let reloads = 0, release
  globalThis.location = { reload: () => { reloads++ } }
  try {
    assert.equal(pageHeld(), false)
    const transfer = holdPage(() => new Promise(resolve => { release = resolve }))
    assert.equal(pageHeld(), true, 'the hold starts synchronously')
    await assert.rejects(holdPage(() => { throw Error('abort') }), /abort/)
    await assert.rejects(holdPage(async () => { throw Error('save') }), /save/)
    assert.equal(pageHeld(), true, 'other failed operations must not release this transfer')
    await holdPage(() => { reloadAfterSave(); reloadAfterSave() })
    assert.equal(reloads, 0)
    release('saved')
    assert.equal(await transfer, 'saved')
    assert.equal(pageHeld(), false)
    assert.equal(reloads, 1, 'reload once, only after the last operation settles')
    reloadAfterSave()
    assert.equal(reloads, 2)
  } finally { globalThis.location = before }
}

async function main() {
  await checkTransfers()
  globalThis.location = { search: '?platform=win' }
  const opts = await import('../renderer/language-options.js')
  const { validStoredValue } = await import('../renderer/storage-validation.js')
  checkPreferences(opts, validStoredValue)
  const { makeNoteNames } = await import('../renderer/note-names.js')
  const { pitchName, parsePitch } = await import('../renderer/editor-model.js')
  const { pitchLabel } = await import('../renderer/roll-model.js')
  const { COURSE, validateCourse } = await import('../renderer/course/index.js')
  const study = await import('../renderer/course/translated.js')
  const { paintGuidedSteps } = await import('../renderer/guided-view.js')
  const loops = await import('../renderer/loop-bars.js')
  const { optionOrder } = await import('../renderer/course/course-ui.js')
  const { sightStaffSvg } = await import('../renderer/course/exercise-ui.js')
  const { parseKey, sightNoteName, earQuestion, earTruth, exercisePitchLabels } = await import('../renderer/course/exercise-logic.js')
  const major = [0, 2, 4, 5, 7, 9, 11], minor = [0, 2, 3, 5, 7, 8, 10], harmonic = [0, 2, 3, 5, 7, 8, 11]
  assert.deepEqual(exercisePitchLabels(5, harmonic, true), ['F', 'G', 'A♭', 'B♭', 'C', 'D♭', 'E'])
  assert.deepEqual(exercisePitchLabels(6, major, false), ['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯'])
  const { billingText, introductoryOffer, premiumStatusText } = await import('../renderer/paywall.js')
  const m = await import('../renderer/i18n.js')
  const { readBackup } = await import('../renderer/backup-format.js')
  const device = await import('../renderer/device-support.js')
  // These values go into a versioned support report, not only into the UI.
  const goal = 'Learning songs', feature = 'Notes play', colour = 'More than one colour'
  const sample = { date: '2026-03-20', os: { platform: 'darwin' }, about: { goals: [goal], works: [feature] }, lights: { colours: [colour] } }
  const expectedReport = device.reportData(sample)
  assert.deepEqual(expectedReport.device.goals, [goal])
  assert.deepEqual(expectedReport.device.works, [feature])
  assert.deepEqual(expectedReport.lights.colours, [colour])
  assert.equal(expectedReport.os.platform, 'macOS (Darwin kernel)')
  assert.doesNotMatch(read('jam/jam.css'), /\[aria-label[~*^$|]?=/, 'place Jam cards using stable classes')
  for (const file of ['app.js', 'jam/jam-ui.js']) {
    assert.doesNotMatch(read(file), /\b(?:className\s*=|class:\s*)[^\n]*?\btr\(['"] (today|beat)['"]\)/)
  }
  const { tr, trHtml, countText, courseText } = m
  const raw = JSON.stringify(COURSE)
  const sources = {}
  study.translateCourse(COURSE, s => { sources[s] = s; return s })
  const { default: noteTemplates } = await import('../renderer/i18n/course/solfege.js')
  const langs = Object.keys(opts.LANGUAGES)
  const all = langs.filter(key => key !== 'en')
  assert.deepEqual(new Set(all), new Set(['ar', 'fr', 'de', 'es', 'pt-BR', 'sv']))
  assert.deepEqual(readdirSync(join(root, 'i18n/core')).sort(), all.map(k => k + '.js').sort())
  const expected = { en: 'Do Re Mi', fr: 'Do Ré Mi', de: 'Do Re Mi', ar: 'دو ري مي', sv: 'Do Re Mi', es: 'Do Re Mi', 'pt-BR': 'Dó Ré Mi' }
  let checks = 0, stats, coreKeys
  const doc = { documentElement: { dataset: {} } }
  for (const tag of langs) {
    assert.match(tag, code)
    if (tag !== 'en') {
      const { default: core, counts = {} } = await import('../renderer/i18n/core/' + tag + '.js')
      const { default: lessons } = await import('../renderer/i18n/course/' + tag + '.js')
      if (coreKeys) sameKeys(coreKeys, core, tag + ' missing UI messages')
      coreKeys = core
      assert.ok(Object.keys(core).length >= 2750)
      for (const value of [...device.DEVICE_GOALS, ...device.DEVICE_FEATURES, ...device.LIGHT_COLOURS]) {
        assert.ok(Object.hasOwn(core, value), tag + ' missing support option ' + value)
      }
      sameKeys(sources, lessons, tag + ' lesson coverage')
      if (tag === 'fr') {
        // "Passer le test" invites the learner to take the test. This action skips it.
        assert.doesNotMatch(core['Skip test'], /^passer (?:le|ce) test$/i)
        for (const value of [...Object.values(core), ...Object.values(lessons)]) {
          assert.doesNotMatch(value, / [?!;:»]|« /, 'keep French punctuation with its word: ' + value)
        }
      }
      for (const [key, value] of Object.entries(core)) {
        plain(value, tag + ' ' + key)
        assert.deepEqual(tokens(value), tokens(key), tag + ' ' + key)
        assert.deepEqual(spelledNotes(value), spelledNotes(key), tag + ' pitches in ' + key)
        assert.doesNotMatch(key, /Ko-fi|Donate|donation|free on Mac/i, 'desktop copy in a mobile bundle')
      }
      for (const [key, variants] of Object.entries(counts)) {
        const categories = new Intl.PluralRules(tag).resolvedOptions().pluralCategories
        assert.ok(Object.hasOwn(core, key), tag + ' no message for plural form ' + key)
        for (const [category, value] of Object.entries(variants)) {
          assert.ok(categories.includes(category), tag + ' unknown plural category ' + category)
          plain(value, tag + ' ' + category + ' ' + key)
          // The singular and dual can express the count themselves. Keep any
          // secondary arguments, such as a score, pitch, file or other total.
          const secondary = text => tokens(text).filter(v => v !== '{0}')
          assert.deepEqual(secondary(value), secondary(key), tag + ' ' + category + ' ' + key)
        }
      }
      for (const [key, value] of Object.entries(lessons)) {
        plain(value, tag + ' ' + key)
        assert.deepEqual(tokens(value), tokens(noteTemplates[key] ?? key), tag + ' ' + key)
        assert.deepEqual(spelledNotes(value), spelledNotes(noteTemplates[key] ?? key), tag + ' pitches in ' + key)
      }
    }
    for (const notation of ['abc', 'solfege']) {
      assert.equal(await m.activateLanguage(tag, notation, doc), true)
      assert.equal(m.languageFailed, false)
      await assert.rejects(readBackup(new Blob(['bad'])), err => err.message === m.tr('This is not a Keylight backup'))
      // Changing a translated badge must never change its behavior or styling.
      const docStub = { createElement: () => ({ append(...nodes) { this.children = nodes } }) }
      const list = { replaceChildren() { this.rows = [] }, appendChild(row) { this.rows.push(row) } }
      const steps = [1, 2, 3].map(id => ({ id, hand: 'left', mode: 'PRACTISE' }))
      const current = { steps, step: steps[1], section: { label: 'A' } }
      paintGuidedSteps(docStub, { list, head: {} }, { current, progress: { 1: { passed: true } } })
      assert.deepEqual(list.rows.map(row => row.className), ['guided-step is-done', 'guided-step is-next', 'guided-step is-later'])
      assert.deepEqual(list.rows.map(row => row.children[1].textContent), [tr('Done'), tr('Next'), tr('Later')])
      const spans = [{ no: 3, a: 2, b: 4 }, { no: 4, a: 4, b: 6 }]
      const section = { a: 2, b: 6 }
      const range = tr('bars {0} to {1}', 3, 4)
      assert.equal(loops.loopName(spans, section), range)
      assert.equal(loops.loopGo(spans, section, 0.8), tr('Loop {0} at {1}', range, '80%'))
      assert.equal(m.hostNotice('File not found'), m.tr('File not found'))
      assert.equal(m.hostNotice('Bluetooth search failed (3)'), m.tr('Bluetooth search failed ({0})', '3'))
      assert.equal(m.hostNotice('File not found {0} {C}'), 'File not found {0} {C}')
      assert.equal(m.hostNotice('Bluetooth search failed (test)'), 'Bluetooth search failed (test)')
      assert.deepEqual(device.reportData(sample), expectedReport, tag + ' changed support data')
      // A fresh module evaluates constants in the active display language.
      const localized = await import('../renderer/device-support.js?language=' + tag)
      assert.deepEqual(localized.reportData(sample), expectedReport, tag + ' changed native report values')
      assert.equal(m.language, tag)
      assert.equal(doc.documentElement.lang, tag)
      assert.equal(doc.documentElement.dir, tag === 'ar' ? 'rtl' : 'ltr')
      assert.equal(doc.documentElement.dataset.notation, notation)
      assert.deepEqual(m.noteNames, { ...m.noteNames, names: makeNoteNames(tag, notation).names })
      assert.equal(m.noteNames.scale.slice(0, 3).join(' '), notation === 'abc' ? 'C D E' : expected[tag])
      assert.equal(clean(tr('{C}')), m.noteNames.scale[0])
      assert.equal(clean(m.writtenPitch('C', '4')), m.noteNames.name(60))
      for (const [low, high] of [[48, 71], [1, 126], [0, 127]]) {
        const span = m.noteRange(low, high)
        assert.equal(clean(span), m.noteNames.name(low) + '–' + m.noteNames.name(high))
        if (tag === 'ar') assert.match(span, /^\u2066\u2066.*\u2069–\u2066.*\u2069\u2069$/)
      }
      // A sharp-only label sounds plausible but contradicts the signature.
      for (const [key, pitch, letter, index, accidental] of [['F', 70, 'B', 6, '♭'], ['G', 66, 'F', 3, '♯'],
        ['F♯', 65, 'E', 2, '♯'], ['G♭', 71, 'C', 0, '♭']]) {
        const signature = parseKey(key)
        const display = notation === 'solfege' ? m.noteNames.scale[index] : letter
        assert.equal(clean(sightNoteName(pitch, signature)), display + accidental)
        const spoken = sightNoteName(pitch, signature, true)
        assert.equal(clean(spoken), tr(accidental === '♭' ? '{0} flat' : '{0} sharp', display))
        assert.doesNotMatch(spoken, /[♯♭#]/, 'screen readers need a word for the accidental')
        const line = { key: signature, clef: 'treble', bars: 1, beatsPerBar: 4, notes: Array(4).fill(pitch) }
        const label = sightStaffSvg(line).svg.match(/aria-label="([^"]+)"/)[1]
        assert.ok(label.includes(Array(4).fill(spoken).join(', ')), tag + ' ' + key)
      }
      assert.notEqual(m.handAbbreviation('left'), m.handAbbreviation('right'))
      for (let root = 0; root < 12; root++) for (const steps of [major, minor, harmonic]) {
        const labels = exercisePitchLabels(root, steps, steps !== major)
        assert.equal(new Set(labels.map(x => x[0])).size, 7, 'each letter appears once in a diatonic scale')
        for (const [i, label] of labels.entries()) {
          assert.match(label, /^[A-G][♭♯]?$/)
          const rendered = m.noteNames.symbol(label)
          const p = parsePitch(rendered + '4')
          assert.equal(p % 12, (root + steps[i]) % 12, tag + ' ' + rendered)
        }
      }
      assert.equal(tr(' {0} ', 'A{C}{0}'), ' A{C}{0} ')
      assert.equal(tr('constructor'), 'constructor')
      assert.equal(trHtml('A & "B" <C>'), 'A &amp; &quot;B&quot; &lt;C&gt;')
      if (tag !== 'en') assert.notEqual(tr('Settings'), 'Settings')
      const { searchSongs } = await import('../renderer/discover.js?locale=' + tag + '&notation=' + notation)
      const scaleSong = { file: 'c-major-scale.xml', title: tr('{C} Major Scale') }
      const userSong = { file: scaleSong.file, title: 'xyz', importedId: 7 }
      for (const alias of ['C', 'Do', expected[tag].split(' ')[0]]) {
        assert.deepEqual(searchSongs([scaleSong, userSong], alias), [scaleSong], tag + ' ' + alias)
      }
      assert.deepEqual(searchSongs([scaleSong], 'Mi'), [], 'a C scale must not match an unrelated syllable')
      const ode = Object.freeze({ file: 'ode-to-joy.xml', title: 'Ode to Joy' })
      const sameName = [{ file: ode.file, title: 'xyz', imported: true }, { file: ode.file, title: 'xyz', importedId: 7 }]
      const alias = { fr: 'joie', de: 'Freude', sv: 'gladjen', ar: 'نشيد الفرح', es: 'alegria', 'pt-BR': 'alegria', en: 'joy' }
      for (const q of [alias[tag], 'ode to joy']) assert.deepEqual(searchSongs([...sameName, ode], q), [ode], tag + ' ' + q)
      if (tag === 'fr') {
        const twinkle = { file: 'twinkle.xml', title: 'Twinkle Twinkle Little Star' }
        assert.deepEqual(searchSongs([twinkle], 'vous dirai-je'), [twinkle])
        assert.deepEqual(searchSongs([twinkle], 'twinkle'), [twinkle])
      }
      for (let p = 0; p <= 127; p++) {
        const label = pitchName(p)
        assert.equal(m.noteNames.name(p), label)
        assert.equal(pitchLabel(p), label)
        assert.equal(parsePitch(label), p, tag + ' ' + label)
        const octave = String(Math.floor(p / 12) - 1)
        for (const names of [m.noteNames.bars, m.noteNames.flats]) assert.equal(parsePitch(names[p % 12] + octave), p)
        checks++
      }
      assert.equal(parsePitch('Ré♭4'), 61)
      assert.equal(parsePitch('دو♯4'), 61)
      assert.equal(parsePitch('دو♯٤'), 61)
      assert.equal(parsePitch('٦٠'), 60)
      assert.equal(parsePitch('١٢٨'), null)
      assert.equal(parsePitch(tr('{F}#3')), 54, 'copy a pitch and its optional bidi isolates')
      assert.equal(parsePitch(tr('{B}b2')), 46)
      assert.equal(parsePitch(tr('{C}-1')), 0)
      assert.equal(clean(tr('X{0}4, {C}4', '{G}')), 'X{G}4, ' + m.noteNames.scale[0] + '4')
      if (tag === 'ar') assert.match(tr('{F}#3'), /^\u2066\u2068.+\u2069#3\u2069$/)
      assert.equal(parsePitch('Sol#4'), 68)
      assert.equal(parsePitch('Do-2'), null)
      assert.equal(parsePitch('A10'), null)
      assert.equal(parsePitch('Do 128'), null)
      const content = study.translateCourse(COURSE, courseText)
      assert.deepEqual(validateCourse(content), [], tag)
      stats = checkCourse(COURSE, content, study, optionOrder, courseText)
      for (const want of ['higher', 'lower']) for (const value of [0, 0.21, 0.99]) {
        const q = earQuestion('higher-lower', want, () => value)
        assert.equal(earTruth(q), want)
        assert.doesNotMatch(q.why, /\{\d+\}/)
        if (tag !== 'en') assert.doesNotMatch(q.why, /The second note|[Hh]igher notes/)
      }
    }
    const price = '29,00\u00a0kr'
    const plan = { price, period: 'month', introEligible: true, intro: { mode: 'freeTrial', count: 1, unit: 'week', value: 1 } }
    assert.ok(billingText(plan).includes(price))
    assert.ok(billingText({ price }).includes(price))
    const trial = introductoryOffer(plan)
    assert.equal(trial.trial, true)
    assert.match(trial.text, /7/)
    assert.match(trial.button, /7/)
    if (tag === 'en') {
      assert.equal(trial.button, 'Start 7-day trial')
      assert.equal(introductoryOffer({ ...plan, intro: null, introText: '7 days free' }).button, trial.button)
    }
    assert.equal(introductoryOffer({ ...plan, introEligible: false }), null)
    assert.equal(introductoryOffer({ ...plan, period: null }), null)
    assert.equal(introductoryOffer({ ...plan, intro: { ...plan.intro, count: -1 } }), null)
    for (const mode of ['payAsYouGo', 'upFront']) {
      const offer = introductoryOffer({ ...plan, intro: { ...plan.intro, unit: 'month', price, mode } })
      assert.equal(offer.trial, false)
      assert.ok(offer.text.includes(price))
    }
    assert.ok(premiumStatusText({ active: true, expires: 1900000000000, willRenew: true }))
    if (tag === 'ar') {
      const notes = n => countText(n, '{0} note', '{0} notes')
      assert.equal(notes(1), 'نغمة واحدة')
      assert.equal(notes(2), 'نغمتان')
      assert.equal(notes(7), '7 نغمات')
      assert.equal(notes(12), '12 نغمة')
      assert.equal(notes(100), '100 نغمة')
      assert.equal(countText(8, '{0} lesson', '{0} lessons'), '8 دروس')
      assert.equal(countText(3, '{0} short task', '{0} short tasks'), '3 مهام قصيرة')
      assert.equal(countText(4, '{0} beat per bar', '{0} beats per bar'), '4 نبضات في المازورة')
      assert.equal(countText(2, 'Duplicated {0} note', 'Duplicated {0} notes'), 'نُسخت نغمتان')
      assert.equal(countText(2, 'Your turn. Play back {0} note.', 'Your turn. Play back {0} notes.'), 'دورك الآن. أعد عزف النغمتين.')
      assert.equal(countText(6, 'A line of {0} note in {1}. Play note 1.', 'A line of {0} notes in {1}. Play note 1.', 'ري'), 'سطر من 6 نغمات في سلّم ري. اعزف النغمة الأولى.')
      assert.equal(m.handSide('left'), 'اليسرى')
    }
  }
  checkUIKeys(coreKeys, all)
  const previous = globalThis.location.search
  globalThis.location.search = '?selftest=1&platform=win'
  const runner = await import('../renderer/messages.js?runner')
  assert.deepEqual(runner.preferences, { choice: 'en', language: 'en', notation: 'abc' })
  globalThis.location.search = previous
  const stale = m.activateLanguage('sv', 'abc', doc)
  const current = m.activateLanguage('ar', 'solfege', doc)
  assert.deepEqual(await Promise.all([stale, current]), [false, true])
  assert.equal(m.language, 'ar')
  await m.activateLanguage('../bad', 'invalid', doc)
  assert.equal(m.language, 'en')
  assert.equal(m.noteNames.name(60), 'C4')
  assert.equal(JSON.stringify(COURSE), raw)
  console.log('localization: %d languages, %d UI strings, %d lessons, %d questions, %d tasks, %d MIDI round trips', langs.length, Object.keys(coreKeys).length, ...stats, checks)
}

main().catch(error => { console.error(error); process.exitCode = 1 })
