import assert from 'node:assert/strict'
import { createHash, webcrypto } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const template = await readFile(new URL('../site/service-worker.js', import.meta.url), 'utf8')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const fixture = (page = 'Practice') => new Map([
  ['index.html', [page, 'core']],
  ['app.js', ['export const name = ' + JSON.stringify(page), 'core']],
  ['songs/lesson.xml', ['<score-partwise/>', 'core']],
  ['samples/grand.mp3', ['sample', 'core']],
  ['LICENSE', ['licence', 'core']],
  ['models/basic-pitch/model.json', ['{"weightsManifest":[]}', 'transcription']],
  ['models/basic-pitch/weights.bin', ['weights', 'transcription']],
  ['models/hand_landmarker.task', ['hands', 'camera']]
])

function environment() {
  const data = new Map()
  return {
    data, requests: [], failWrite: null, stall: null,
    online: true, estimate: { usage: 0, quota: 1e8 }, network: new Map(),
    get caches() {
      return {
        keys: async () => [...data.keys()],
        delete: async name => data.delete(name),
        match: async (url, { cacheName }) => data.get(cacheName)?.get(url)?.clone(),
        open: async name => {
          if (!data.has(name)) data.set(name, new Map())
          const entries = data.get(name)
          return {
            keys: async () => [...entries.keys()].map(url => ({ url })),
            put: async (url, response) => {
              if (url === this.failWrite) throw new DOMException('Full', 'QuotaExceededError')
              entries.set(url, response)
            }
          }
        }
      }
    }
  }
}

function worker(env, { scope = 'https://practice.test/play/', release = 'one', content = fixture(),
  packRevisions = { transcription: 'transcription-v1', camera: 'camera-v1' } } = {}) {
  const listeners = new Map()
  const assets = [...content].map(([path, [body, pack]]) => ({ path, pack, size: Buffer.byteLength(body), sha256: hash(body) }))
  const url = path => new URL(path, scope).href
  const cache = pack => 'keylight-offline:' + scope + ':' + pack + ':' + (packRevisions[pack] ?? release)
  function deploy() {
    for (const [path, [body]] of content) env.network.set(url(path), body)
  }
  const self = {
    registration: { scope },
    addEventListener: (name, handler) => listeners.set(name, handler)
  }
  async function fetch(url, options) {
    env.requests.push(url)
    assert.equal(options.redirect, 'error')
    assert.equal(options.cache, 'no-store')
    if (!env.online) throw new TypeError('offline')
    if (env.stall === url) {
      return new Promise((resolve, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true }))
    }
    const body = env.network.get(url)
    const response = new Response(body, {
      status: body === undefined ? 404 : 200,
      headers: { 'Content-Security-Policy': "connect-src 'self'", 'Cross-Origin-Embedder-Policy': 'require-corp' }
    })
    Object.defineProperty(response, 'url', { value: url })
    return response
  }
  vm.runInNewContext(template.replace('/* OFFLINE_INVENTORY */ null',
    () => JSON.stringify({ release, packRevisions, assets })), {
    self, URL, fetch, caches: env.caches, navigator: { storage: { estimate: async () => env.estimate } },
    crypto: webcrypto, Headers, Response, AbortController, setTimeout, clearTimeout
  })
  function lifecycle(type) {
    let lifetime
    listeners.get(type)({ waitUntil: task => { lifetime = task } })
    return lifetime
  }
  function intercept(path, options = { mode: 'cors', method: 'GET' }) {
    let intercepted
    listeners.get('fetch')({
      request: { url: url(path), ...options }, respondWith: task => { intercepted = task }
    })
    return intercepted
  }
  function command(data, { source = scope, onMessage } = {}) {
    const replies = []
    const port = {
      postMessage(message) { replies.push(message); onMessage?.(message, port) },
      close() {}
    }
    let done
    listeners.get('message')({ source: { url: source }, ports: [port], data, waitUntil: task => { done = task } })
    return { port, replies, done: done?.then(() => replies.at(-1)) }
  }
  return { deploy, install: () => lifecycle('install'), activate: () => lifecycle('activate'), intercept, command, url, cache }
}

test('core cache serves root and subpath cold navigations with security headers and core assets', async () => {
  const env = environment()
  const hosts = [worker(env, { scope: 'https://practice.test/' }), worker(env)]
  for (const host of hosts) {
    host.deploy()
    await host.install()
    await host.activate()
    assert.equal(env.data.get(host.cache('core')).size, 6)
    assert.equal((await host.command({ type: 'status' }).done).packs.find(p => p.id === 'core').ready, true)
  }
  assert.equal(env.requests.length, 10)
  env.online = false
  for (const host of hosts) {
    const page = await host.intercept('?launch=standalone', { mode: 'navigate', method: 'GET' })
    assert.equal(await page.text(), 'Practice')
    assert.equal(page.headers.get('Content-Security-Policy'), "connect-src 'self'")
    assert.equal(page.headers.get('Cross-Origin-Embedder-Policy'), 'require-corp')
    assert.equal(await (await host.intercept('songs/lesson.xml')).text(), '<score-partwise/>')
    assert.equal(await (await host.intercept('samples/grand.mp3')).text(), 'sample')
    assert.equal(await (await host.intercept('LICENSE')).text(), 'licence')
    assert.equal((await host.intercept('models/basic-pitch/model.json')).status, 503)
    assert.equal(host.intercept('user-import.mid'), undefined)
    assert.equal(host.intercept('https://different.test/app.js'), undefined)
    assert.equal(host.intercept('blob:https://practice.test/some-import'), undefined)
    assert.equal(host.intercept('app.js', { method: 'POST' }), undefined)
    assert.equal(host.command({ type: 'status' }, { source: 'https://different.test/' }).done, undefined)
    if (host === hosts[1]) assert.equal(host.intercept('/app.js'), undefined)
  }
})

test('a failed update leaves old controlled pages coherent and a successor activates separately', async () => {
  const env = environment()
  const older = worker(env)
  older.deploy()
  await older.install()
  await older.activate()
  const newer = worker(env, { release: 'two', content: fixture('Next release') })
  newer.deploy()
  env.network.set(newer.url('app.js'), 'corrupt')
  await assert.rejects(newer.install(), /asset|Asset/)
  assert.equal(env.data.has(newer.cache('core')), false)
  assert.equal(await (await older.intercept('index.html')).text(), 'Practice')
  newer.deploy()
  await newer.install()
  assert.equal(await (await older.intercept('index.html')).text(), 'Practice')
  assert.equal(await (await newer.intercept('index.html')).text(), 'Next release')
  await newer.activate()
  assert.equal(env.data.has(older.cache('core')), false)
  env.online = false
  assert.equal(await (await newer.intercept('index.html')).text(), 'Next release')
})

test('optional packs download explicitly, report progress, and survive unrelated core updates', async () => {
  const env = environment()
  const host = worker(env)
  host.deploy()
  await host.install()
  const path = 'models/basic-pitch/weights.bin'
  assert.equal(await (await host.intercept(path)).text(), 'weights')
  assert.equal(env.data.has(host.cache('transcription')), false)
  const job = host.command({ type: 'download', pack: 'transcription' })
  const result = await job.done
  assert.equal(result.packs.find(p => p.id === 'transcription').ready, true)
  const updates = job.replies.filter(r => r.type === 'progress')
  assert.equal(updates[0].bytes, 0)
  assert.equal(updates.at(-1).bytes, updates.at(-1).total)
  const newer = worker(env, { release: 'two', content: fixture('New app') })
  newer.deploy()
  await newer.install()
  await newer.activate()
  env.online = false
  assert.equal(await (await newer.intercept(path)).text(), 'weights')
  const removed = await newer.command({ type: 'remove', pack: 'transcription' }).done
  assert.equal(removed.packs.find(p => p.id === 'transcription').ready, false)
  assert.equal((await newer.intercept(path)).status, 503)
  assert.equal(await (await newer.intercept('index.html')).text(), 'New app')
})

test('quota, same-length corruption, cancellation and concurrent downloads do not expose partial packs', async () => {
  const env = environment()
  const host = worker(env)
  host.deploy()
  await host.install()
  const pack = 'transcription'
  let job = host.command({ type: 'download', pack })
  env.estimate = { quota: 4, usage: 4 }
  assert.match((await job.done).message, /storage is too full/)
  env.estimate = { quota: 1e8, usage: 0 }
  const path = 'models/basic-pitch/weights.bin'
  env.network.set(host.url(path), 'damaged')
  job = host.command({ type: 'download', pack })
  assert.match((await job.done).message, /verification failed/)
  assert.equal(env.data.has(host.cache(pack)), false)
  host.deploy()
  env.failWrite = host.url(path)
  assert.match((await host.command({ type: 'download', pack }).done).message, /storage is too full/)
  env.failWrite = null
  env.stall = host.url(path)
  let started
  const waiting = new Promise(resolve => { started = resolve })
  job = host.command({ type: 'download', pack }, {
    onMessage: message => { if (message.type === 'progress' && message.bytes > 0) started() }
  })
  await waiting
  assert.equal((await host.command({ type: 'status' }).done).packs.find(p => p.id === pack).ready, false)
  assert.match((await host.command({ type: 'download', pack: 'camera' }).done).message, /in progress/)
  job.port.onmessage({ data: { type: 'cancel' } })
  assert.match((await job.done).message, /cancelled/)
  assert.equal(env.data.has(host.cache(pack)), false)
  env.stall = null
  assert.equal((await host.command({ type: 'download', pack }).done).type, 'done')
})

test('changed packs expose old copies for cleanup and core repair preserves remaining bytes', async () => {
  const env = environment()
  const original = worker(env)
  original.deploy()
  await original.install()
  await original.command({ type: 'download', pack: 'transcription' }).done
  const host = worker(env, { release: 'two', packRevisions: { transcription: 'v2', camera: 'camera-v1' } })
  host.deploy()
  await host.install()
  await host.activate()
  const packs = () => host.command({ type: 'status' }).done.then(result => result.packs)
  assert.equal((await packs()).find(p => p.id === 'transcription').stale, true)
  assert.equal((await packs()).find(p => p.id === 'transcription').ready, false)
  await host.command({ type: 'remove', pack: 'transcription' }).done
  assert.equal((await packs()).find(p => p.id === 'transcription').stale, false)
  const core = env.data.get(host.cache('core'))
  core.delete(host.url('app.js'))
  assert.equal((await packs()).find(p => p.id === 'core').ready, false)
  env.online = false
  assert.equal((await host.command({ type: 'repair' }).done).type, 'error')
  assert.equal(await (await host.intercept('index.html')).text(), 'Practice')
  env.online = true
  assert.equal((await host.command({ type: 'repair' }).done).type, 'done')
  assert.equal((await packs()).find(p => p.id === 'core').ready, true)
})
