// Exercise the real dialog code with queued close events and a local file host.
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const { join } = require('node:path')

function fixture() {
  const pending = [], timers = new Set(), calls = new Map(), files = new Map()
  const nodes = {}, body = {}, fallbacks = []
  const document = {
    body, activeElement: body,
    addEventListener(type, handler) { this[type] = handler },
    getElementById: id => nodes[id],
    querySelector(selector) {
      assert.equal(selector, 'dialog[open]')
      return Object.values(nodes).find(e => e.open)
    },
    createElement(tag) {
      return { tag, setAttribute(name, value) { this[name] = value },
        remove() { const children = nodes.noticesBody.children; children.splice(children.indexOf(this), 1) } }
    }
  }
  for (const id of ['aboutVersion', 'aboutMusic', 'aboutLicences', 'openAbout', 'openShortcuts',
    'shortcutsAbout', 'aboutShortcuts', 'noticesBody', 'other']) {
    nodes[id] = {
      id, classList: { remove() {} }, focus(options) { this.options = options; document.activeElement = this },
      getClientRects: () => [{}], isConnected: true,
      replaceChildren(...items) { this.children = items }, append(...items) { this.children.push(...items) }
    }
  }
  for (const id of ['shortcutsDialog', 'aboutDialog', 'noticesDialog']) {
    nodes[id] = Object.assign(new EventTarget(), {
      open: false,
      dismiss: { focus() { document.activeElement = this } },
      querySelector(selector) { return selector === '.diagnostics-heading button' ? this.dismiss : null },
      showModal() { assert.ok(!document.querySelector('dialog[open]')); this.open = true; document.activeElement = this },
      close() {
        assert.ok(this.open); this.open = false; document.activeElement = body
        pending.push(() => this.dispatchEvent(new Event('close')))
      }
    })
  }
  const run = () => { while (pending.length) pending.shift()() }
  const source = readFileSync(join(__dirname, '../renderer/info-dialogs.js'), 'utf8')
  const mount = vm.runInNewContext(source.replace("import { tr } from './i18n.js'", '').replace('export function mountInfoDialogs', 'function mountInfoDialogs') +
    '\nmountInfoDialogs', {
    ...require('./renderer-copy.cjs'),
    document, URL, AbortController, location: { href: 'https://app.test/renderer/index.html' },
    setTimeout(fn) { timers.add(fn); return fn }, clearTimeout(fn) { timers.delete(fn) },
    async fetch(url) {
      calls.set(url.pathname, (calls.get(url.pathname) || 0) + 1)
      return files.get(url.pathname) || { ok: true, text: () => 'Credit ' + url.pathname }
    }
  })
  mount({ version: '1.4.0', licencesBundled: true, canOpen: () => true, restoreFocus: () => fallbacks.push(1) })
  const parts = () => nodes.noticesBody.children.filter(c => c.tag === 'pre').length
  const enter = () => nodes.openAbout.onclick({ currentTarget: nodes.openAbout })
  const open = () => nodes.aboutLicences.onclick()
  const back = () => { nodes.noticesDialog.close(); run() }
  return { document, nodes, timers, calls, files, run, parts, open, back, enter, fallbacks }
}

test('a failed or stalled credit is retried on reopen, keeping every successful file available', async () => {
  const { files, calls, enter, open, back, parts, nodes, timers } = fixture()
  const missing = '/LICENSES/ROLI-Blocks-ISC.txt', blank = '/LICENSES/Music2MIDI-MIT.txt'
  files.set(missing, { ok: false })
  files.set(blank, { ok: true, text: () => '   ' })
  files.set('/LICENSES/blocksd-ISC.txt', { ok: true, text: () => new Promise(() => {}) })
  files.set('/LICENSES/mutopia-songs.md', { ok: true, text: () => { throw Error('unreadable') } })
  enter()
  const first = open()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(timers.size, 1)
  for (const timeout of timers) timeout()
  await first
  assert.equal(calls.size, 14)
  assert.equal(parts(), 10)
  assert.equal(nodes.noticesBody.children[0].role, 'status')
  assert.match(nodes.noticesBody.children[0].textContent, /retry.*Keyboard light commands/)
  assert.equal(timers.size, 0)
  back(); files.clear(); await open()
  assert.equal(parts(), 14)
  assert.ok(!nodes.noticesBody.children.some(c => c.role === 'status'))
  assert.equal(calls.get(missing), 2)
  assert.equal(calls.get(blank), 2)
  assert.equal(calls.get('/THIRD_PARTY_NOTICES.md'), 1)
  nodes.noticesBody.scrollTop = 5000
  back(); await open()
  assert.equal(nodes.noticesBody.scrollTop, 0)
  assert.equal([...calls.values()].reduce((sum, n) => sum + n, 0), 18)
})

test('a close during loading never paints a stale sheet or starts a duplicate read', async () => {
  const { enter, open, back, files, run, nodes, calls, parts, timers } = fixture()
  let release
  const wait = new Promise(resolve => { release = resolve })
  files.set('/THIRD_PARTY_NOTICES.md', { ok: true, text: () => wait })
  enter()
  const first = open()
  back()
  const second = open()
  run()
  assert.equal(nodes.noticesDialog.open, true)
  release('credit')
  await Promise.all([first, second])
  assert.equal(parts(), 14)
  assert.ok([...calls.values()].every(n => n === 1))
  assert.equal(timers.size, 0)
})

test('opening an info dialog must allow immediate focus even when reversing its exit', () => {
  const css = readFileSync(join(__dirname, '../renderer/glass.css'), 'utf8')
  assert.match(css, /dialog\.info-dialog\[open\],\s*dialog\.info-dialog\[open\]::backdrop\s*\{\s*transition-behavior:\s*normal\s*!important;/)
})

test('return to Licences and then the original button across swaps, without stealing another modal', async () => {
  const { document, nodes, enter, open, back, run, fallbacks } = fixture()
  enter()
  assert.equal(document.activeElement, nodes.aboutDialog.dismiss)
  nodes.aboutShortcuts.onclick()
  assert.equal(document.activeElement, nodes.shortcutsDialog.dismiss)
  nodes.shortcutsAbout.onclick(); run()
  assert.ok(nodes.aboutDialog.open)
  assert.equal(document.activeElement, nodes.aboutDialog.dismiss)
  await open()
  assert.equal(document.activeElement, nodes.noticesDialog.dismiss)
  back()
  assert.equal(document.activeElement, nodes.aboutLicences)
  assert.ok(!nodes.aboutLicences.options?.preventScroll)
  nodes.aboutDialog.close(); run()
  assert.equal(document.activeElement, nodes.openAbout)
  assert.equal(nodes.openAbout.options.preventScroll, true)
  enter(); await open()
  nodes.noticesDialog.close()
  nodes.other.open = true; nodes.other.focus(); run()
  assert.equal(document.activeElement, nodes.other)
  assert.ok(!nodes.aboutDialog.open)
  nodes.other.open = false
  document.keydown({ key: '?', preventDefault() {} })
  nodes.shortcutsAbout.onclick()
  nodes.other.isConnected = false
  nodes.aboutDialog.close(); run()
  assert.equal(fallbacks.length, 1)
})
