// Illuminated Studio on the desktop (docs/DESIGN-ILLUMINATED-STUDIO.md): renderer/studio.css is one stylesheet for the iPhone/iPad app, the Mac app
// and the Windows app. This keeps the split honest, so the iOS shell never leaks onto a desktop window and the desktop never edits the iOS look:
//   - studio.css is the LAST stylesheet in index.html (and in the iOS bundle), where ios.css used to be
//   - every top-level rule sits under a /* LOOK */, /* SHELL */ or /* DESKTOP */ tag
//   - SHELL rules start with html.ios only; LOOK rules with html.studio; DESKTOP rules with html.studio:not(.ios), and DESKTOP comes last
//   - no LOOK rule carries a phone sizing or a phone media query (touch heights, orientation, small windows)
//   - the class studio is shipped by index.html and taken off by fx.js, the Android build and the iOS bundle adds ios beside it
// Run: node scripts/test-studio-scope.js
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname, '..')
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8')

// ---- the page: class studio, no flash of the old colour, studio.css last
const html = read('renderer', 'index.html')
assert.match(html, /<html lang="en" class="studio">/, 'index.html ships class="studio" on <html>')
assert.match(html, /<style>html\{background:#04050d\}html\.studio\{background:#0a0b0f\}<\/style>/, 'the pre-paint colour is ebony under html.studio')
const sheets = html.match(/<link rel="stylesheet" href="[^"]+">/g).map((l) => l.match(/href="([^"]+)"/)[1])
assert.equal(sheets[sheets.length - 1], 'studio.css', 'studio.css is the last stylesheet link')
assert.equal(sheets[sheets.length - 2], 'paywall.css', 'right after paywall.css, where ios.css used to be linked')
assert.ok(!sheets.includes('ios.css') && !fs.existsSync(path.join(root, 'renderer', 'ios.css')), 'ios.css is gone')
assert.match(read('main.js'), /width: 1280, height: 820, backgroundColor: '#0a0b0f'/, 'the window is ebony before the page paints')

// ---- the class studio: kept on the desktop and iOS, taken off for Android and ?studio=0 before the first paint
const fx = read('renderer', 'fx.js')
assert.match(fx, /params\.get\('studio'\) === '0'/); assert.match(fx, /params\.get\('platform'\) === 'android'/); assert.match(fx, /\/Android\/i\.test\(navigator\.userAgent\)\) root\.classList\.remove\('studio'\)/)
assert.match(read('renderer', 'platform.js'), /export const STUDIO = typeof document !== 'undefined' && !!document\.documentElement\?\.classList\.contains\('studio'\)/, 'STUDIO reads the class and is safe without a document')
// the native bundles live in the private repository; the public desktop source checks the page only
const exists = (...p) => fs.existsSync(path.join(root, ...p))
if (exists('android', 'app', 'build.gradle')) {
  const gradle = read('android', 'app', 'build.gradle')
  assert.match(gradle, /index\.text\.contains\(' class="studio"'\)\) throw new GradleException/, 'the Android build fails if the class is missing')
  assert.match(gradle, /index\.text = index\.text\.replace\(' class="studio"', ''\)/, 'the Android build strips class="studio"')
  assert.match(gradle, /exclude 'fonts\/SourceSerif4\*'/, 'the Android bundle leaves the desktop title font out')
}
if (exists('ios', 'scripts', 'bundle-renderer.sh')) {
  const bundler = read('ios', 'scripts', 'bundle-renderer.sh')
  assert.ok(bundler.includes('s|<html lang="en" class="studio">|<html lang="en" class="studio ios">|'), 'the iOS bundle adds ios beside studio')
  assert.match(bundler, /grep -q '<html lang="en" class="studio ios">'[^\n]*exit 1/, 'and fails if it could not')
  assert.match(bundler, /last_sheet=[^\n]*\n\[ "\$last_sheet" = '<link rel="stylesheet" href="studio\.css"' \] \|\| \{[^\n]*exit 1/, 'and fails if studio.css is not the last stylesheet')
  assert.ok(!/ios\.css/.test(bundler), 'the iOS bundle no longer injects ios.css')
  assert.match(bundler, /--exclude 'fonts\/SourceSerif4\*'/, 'the iOS bundle leaves the desktop title font out')
}

// ---- a small reader for the top level of a stylesheet: [{ tag, selectors, decls, kind }]
function topLevel(css) {
  const out = []
  let i = 0, tag = null
  const skipString = (j, q) => { for (j++; j < css.length && css[j] !== q; j++) if (css[j] === '\\') j++; return j }
  while (i < css.length) {
    if (/\s/.test(css[i])) { i++; continue }
    if (css.startsWith('/*', i)) {
      const end = css.indexOf('*/', i)
      const text = css.slice(i + 2, end).trim()
      const m = text.match(/^(LOOK|SHELL|DESKTOP)\b/)
      if (m) tag = m[1]
      i = end + 2
      continue
    }
    let j = i, depth = 0
    for (; j < css.length; j++) {
      const c = css[j]
      if (c === '"' || c === "'") { j = skipString(j, c); continue }
      if (c === '(') depth++
      else if (c === ')') depth--
      else if (c === '{' && depth === 0) break
    }
    const head = css.slice(i, j).trim()
    let k = j + 1, d = 1
    for (; k < css.length && d > 0; k++) {
      const c = css[k]
      if (c === '"' || c === "'") { k = skipString(k, c); continue }
      if (css.startsWith('/*', k)) { k = css.indexOf('*/', k) + 1; continue }
      if (c === '{') d++
      else if (c === '}') d--
    }
    const body = css.slice(j + 1, k - 1)
    out.push({ tag, head, body })
    i = k
  }
  return out
}
function selectorsOf(head) {
  const list = []; let depth = 0, cur = ''
  for (const c of head) {
    if (c === '(' || c === '[') depth++
    if (c === ')' || c === ']') depth--
    if (c === ',' && depth === 0) { list.push(cur.trim()); cur = '' } else cur += c
  }
  list.push(cur.trim())
  return list.filter(Boolean)
}
// every rule, nested ones (inside @media and @container) too: { tag, selector, decls, media }
function rulesOf(css) {
  const rules = []
  const walk = (items, media) => {
    for (const { tag, head, body } of items) {
      if (/^@(media|container|supports)\b/.test(head)) walk(topLevel(body).map((r) => ({ ...r, tag })), (media ? media + ' ' : '') + head)
      else if (/^@(font-face|keyframes)\b/.test(head)) rules.push({ tag, selector: head, decls: body, media, at: true })
      else for (const selector of selectorsOf(head)) rules.push({ tag, selector, decls: body.replace(/\/\*[\s\S]*?\*\//g, ''), media })
    }
  }
  walk(topLevel(css), '')
  return rules
}

const css = read('renderer', 'studio.css')
const rules = rulesOf(css)
assert.ok(rules.length > 600, 'the whole stylesheet is read: ' + rules.length + ' selectors')

// every rule is tagged
assert.deepEqual(rules.filter((r) => !r.tag).map((r) => r.selector.slice(0, 80)), [], 'every top-level rule sits under a LOOK, SHELL or DESKTOP tag')

// the three scopes
const bad = { shell: [], look: [], desktop: [] }
for (const r of rules) {
  if (r.at) continue
  if (r.tag === 'SHELL' && !/^html\.ios\b/.test(r.selector)) bad.shell.push(r.selector)
  if (r.tag === 'LOOK' && !(/^html\.studio\b(?!:not\(\.ios\))/.test(r.selector) && !/\bios\b/.test(r.selector.replace(/\.ios-/g, '')))) bad.look.push(r.selector)
  if (r.tag === 'DESKTOP' && !r.selector.startsWith('html.studio:not(.ios)')) bad.desktop.push(r.selector)
}
assert.deepEqual(bad.shell, [], 'SHELL rules use only html.ios')
assert.deepEqual(bad.look, [], 'LOOK rules use html.studio and never name ios')
assert.deepEqual(bad.desktop, [], 'DESKTOP rules all start with html.studio:not(.ios)')
const tags = rules.map((r) => r.tag)
assert.ok(tags.includes('DESKTOP') && tags.lastIndexOf('LOOK') < tags.indexOf('DESKTOP') && tags.lastIndexOf('SHELL') < tags.indexOf('DESKTOP'), 'the DESKTOP section is the end of the file')
assert.ok(rules.filter((r) => r.tag === 'SHELL').length > 150 && rules.filter((r) => r.tag === 'LOOK').length > 300, 'both halves are well populated')

// a LOOK rule never carries what only a phone needs: a touch height, an orientation or a small-window media query, a safe-area padding or a sheet inset
const phoneMedia = /orientation|max-width|max-height|hover: none|pointer: coarse/
assert.deepEqual(rules.filter((r) => r.tag === 'LOOK' && r.media && phoneMedia.test(r.media)).map((r) => r.media + ' { ' + r.selector + ' }'), [], 'no LOOK rule sits in a phone media query')
const touchHeight = /(^|[;\s])(min-)?height:\s*(44|48|50|52)px/
const hudOnPurpose = (r) => /body(\.tv-on)?\[data-screen="play"\]/.test(r.selector)   // the player HUD: 44px on purpose, one console on every screen
assert.deepEqual(rules.filter((r) => r.tag === 'LOOK' && !r.at && touchHeight.test(r.decls) && !hudOnPurpose(r)).map((r) => r.selector), [], 'no LOOK rule sets a 44, 48 or 52px height (the twin html.ios rule does)')
assert.ok(/HUD heights here \(play, edit, guided: 44px\) are on purpose/.test(css), 'the HUD heights say they are on purpose')
const safe = /var\(--sa[tblr]\)/
assert.deepEqual(rules.filter((r) => r.tag === 'LOOK' && !r.at && safe.test(r.selector + r.decls) && !/#results|#screen-exercise|body\[data-screen="play"\]/.test(r.selector)).map((r) => r.selector), [], 'a LOOK rule reads the safe area only where --sat/--sab are 0 on the desktop anyway (Results, the exercise, the player)')

// the tokens: colour tokens and the safe area are LOOK, the type scale is SHELL
const lookTokens = css.slice(css.indexOf('html.studio {'), css.indexOf('\n}', css.indexOf('html.studio {')))
const shellTokens = css.slice(css.indexOf('\nhtml.ios {') + 1, css.indexOf('\n}', css.indexOf('\nhtml.ios {')))
for (const t of ['--ebony: #0a0b0f', '--chassis: #14161d', '--raised: #1e212b', '--ivory: #f2efe8', '--accent: var(--ivory)', '--sat:', '--sar:', '--sab:', '--sal:', '--title-serif:']) assert.ok(lookTokens.includes(t), 'html.studio has ' + t)
for (const t of ['--fs-body-0: 17px', '--fs-display-0: 34px', '--fs-hero:']) assert.ok(shellTokens.includes(t), 'html.ios keeps ' + t)
assert.ok(!/--fs-body-0/.test(lookTokens) && !/--sat:/.test(shellTokens), 'the type scale stays out of html.studio and the safe area out of html.ios')

// the desktop section
const desktopCss = css.slice(css.indexOf('DESKTOP: the Mac and Windows app'))
assert.match(desktopCss, /@font-face \{[^}]*font-family: "Source Serif 4"[^}]*fonts\/SourceSerif4-latin\.woff2/, 'Source Serif 4 is declared')
assert.match(desktopCss, /html\.studio:not\(\.ios\) \{ --title-serif: "Source Serif 4"/, 'it is the title face on the desktop only')
assert.match(desktopCss, /html\.studio:not\(\.ios\):not\(\.apple\) \{ --font: "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif; \}/, 'the Windows stack is keyed on not-Apple, never on .win')
assert.ok(!/html\.win/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'nothing in studio.css keys on html.win (app.js adds it late)')
assert.match(desktopCss, /#nav button\.on, html\.studio:not\(\.ios\) #nav\.has-ind button\.on \{ background: var\(--raised\); color: var\(--ivory\)/, 'the active sidebar item is the raised key')
assert.match(desktopCss, /@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?#nav button:not\(\.on\):hover/, 'sidebar hover is for a mouse only')
assert.match(desktopCss, /\.home-top \{ display: block; \}/, 'Today is one line: Home does not split into two columns')
assert.match(desktopCss, /:hover:not\(:disabled\):not\(:active\) \{ background: var\(--accent-hover\); box-shadow: inset 0 1px 0 #fff/, 'the ivory key keeps its catch-light on hover')
assert.match(desktopCss, /#dropOverlay \{ background: var\(--scrim\); border: 0; box-shadow: inset 0 0 0 1px rgba\(242, 239, 232/, 'the drop overlay is an ebony scrim with an ivory hairline')
assert.match(desktopCss, /scrollbar-color: rgba\(242, 239, 232[^}]*scrollbar-width: thin/, 'scrollbars follow the page')
assert.ok(!/::-webkit-scrollbar/.test(desktopCss.replace(/\/\*[\s\S]*?\*\//g, '')), 'no ::-webkit-scrollbar rule: Chromium 121+ ignores it once scrollbar-color is set')
assert.match(desktopCss, /html\.studio:not\(\.ios\) select option \{ background: var\(--chassis\); color: var\(--ivory\); \}/, 'native select options have their own colours')
for (const r of rules.filter((x) => x.tag === 'DESKTOP' && !x.at && x.media && /hover/.test(x.media))) assert.ok(/hover: hover\) and \(pointer: fine/.test(r.media), 'hover is gated: ' + r.selector)
for (const r of rules.filter((x) => x.tag === 'DESKTOP' && !x.at && /:hover/.test(x.selector) && !/::-webkit-scrollbar/.test(x.selector))) assert.ok(r.media && /hover: hover/.test(r.media), 'a :hover rule is behind (hover: hover): ' + r.selector)
assert.ok(fs.existsSync(path.join(root, 'renderer', 'fonts', 'SourceSerif4-latin.woff2')) && /SIL OPEN FONT LICENSE Version 1\.1/.test(read('renderer', 'fonts', 'SourceSerif4-OFL.txt')), 'the font and its licence are in renderer/fonts')
assert.ok(fs.statSync(path.join(root, 'renderer', 'fonts', 'SourceSerif4-latin.woff2')).size < 120 * 1024, 'the title font stays under 120 KB')
assert.match(read('THIRD_PARTY_NOTICES.md'), /## Source Serif 4 font — SIL Open Font License 1\.1/, 'the notices name the font')
assert.match(html, /the Outfit and Source Serif 4 fonts \(SIL OFL 1\.1\)/, 'the About notices name it too')
if (exists('THIRD_PARTY_NOTICES.mobile.md')) assert.ok(!/Source Serif/.test(read('THIRD_PARTY_NOTICES.mobile.md')), 'the mobile notices do not claim a font the mobile apps do not ship')

// no new motion beyond the design doc: nothing in studio.css loops, blurs, or animates a shadow or a layout property
const code = css.replace(/\/\*[\s\S]*?\*\//g, '')
assert.ok(!/animation:[^;]*infinite/.test(code) && !/@property/.test(code) && !/mix-blend-mode/.test(code) && !/filter:\s*blur\(/.test(code), 'no loops, no @property, no blend modes, no CSS blur')
assert.ok(!/transition|animation|@keyframes/.test(desktopCss.replace(/\/\*[\s\S]*?\*\//g, '')), 'the DESKTOP section adds no motion at all (hover only changes colour, as before)')
assert.ok(!/[–—]/.test(css), 'no en or em dashes in studio.css')

// the other sheets that were html.ios are html.studio now, and only the touch size stayed html.ios
const tvRemote = read('renderer', 'tv-remote.css')
assert.ok(!/html\.ios[^\n]*\{[^}]*(background|color|box-shadow)/.test(tvRemote.replace(/html\.ios body\.tv-on\[data-screen="play"\] #screen-play \.guided-btn \{ min-height: 44px; \}/, '')), 'tv-remote.css: the look is html.studio')
assert.match(tvRemote, /html\.ios body\.tv-on\[data-screen="play"\] #screen-play \.guided-btn \{ min-height: 44px; \}/, 'tv-remote.css: the touch size stays iOS only')
assert.match(read('renderer', 'onboarding.css'), /html\.studio #onboarding \.ob-actions \{ padding-bottom: var\(--s4\); \}/)
assert.match(read('renderer', 'library.css'), /html:not\(\.ios\) #nav \.ios-tab-icon, html:not\(\.ios\) \.ios-symbol \{ display: none; \}/, 'the desktop still hides the iOS tab glyphs')

console.log('studio scope: ok (' + rules.length + ' selectors: ' + ['LOOK', 'SHELL', 'DESKTOP'].map((t) => t + ' ' + rules.filter((r) => r.tag === t).length).join(', ') + ')')
