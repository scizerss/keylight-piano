// The build embeds the reviewed asset inventory and release ID here.
const { release, packRevisions, assets } = /* OFFLINE_INVENTORY */ null
const scope = new URL(self.registration.scope)
const prefix = 'keylight-offline:' + scope.href + ':'
const groups = new Map()
const inventory = new Map()
for (const asset of assets) {
  inventory.set(asset.path, asset)
  if (!groups.has(asset.pack)) groups.set(asset.pack, [])
  groups.get(asset.pack).push(asset)
}
const revision = pack => packRevisions[pack] ?? release
const groupPrefix = pack => prefix + pack + ':'
const cacheName = pack => groupPrefix(pack) + revision(pack)
const marker = new URL('./.keylight-offline-complete', scope).href
const assetURL = asset => new URL(asset.path, scope).href
const totalSize = list => list.reduce((size, asset) => size + asset.size, 0)
const unavailable = () => new Response('Asset unavailable for this release.', { status: 503 })
let packJob = false

async function download(asset, signal) {
  const url = assetURL(asset)
  const deadline = new AbortController()
  const timer = setTimeout(() => deadline.abort(), 60000)
  const abort = () => deadline.abort()
  signal?.addEventListener('abort', abort, { once: true })
  try {
    signal?.throwIfAborted()
    const response = await fetch(url, {
      cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: deadline.signal
    })
    if (response.status !== 200 || response.url !== url || !response.body) {
      await response.body?.cancel()
      throw new Error('Download failed: ' + asset.path)
    }
    const reader = response.body.getReader()
    const bytes = new Uint8Array(asset.size)
    let received = 0
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        if (received + value.length > asset.size) {
          await reader.cancel()
          throw new Error('Incorrect asset size: ' + asset.path)
        }
        bytes.set(value, received)
        received += value.length
      }
    } finally {
      reader.releaseLock()
    }
    if (received !== asset.size) throw new Error('Incomplete asset: ' + asset.path)
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    const hex = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
    if (hex !== asset.sha256) throw new Error('Asset verification failed: ' + asset.path)
    const headers = new Headers(response.headers)
    headers.delete('Content-Encoding')
    headers.delete('Vary')
    headers.set('Content-Length', String(bytes.length))
    return new Response(bytes, { headers })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

async function packReady(pack) {
  const name = cacheName(pack)
  if (!await caches.match(marker, { cacheName: name })) return false
  const cache = await caches.open(name)
  const keys = new Set((await cache.keys()).map(request => request.url))
  return groups.get(pack).every(asset => keys.has(assetURL(asset)))
}

async function installPack(pack, { signal, progress } = {}) {
  if (await packReady(pack)) return
  const list = groups.get(pack)
  const total = totalSize(list)
  const name = cacheName(pack)
  await caches.delete(name)
  let storage
  try { storage = await navigator.storage?.estimate?.() } catch {}
  signal?.throwIfAborted()
  if (Number.isFinite(storage?.usage) && Number.isFinite(storage?.quota) &&
      storage.quota - storage.usage < total) {
    throw new Error('Browser storage is too full for this download.')
  }
  try {
    const cache = await caches.open(name)
    let bytes = 0
    progress?.(0, total)
    // Sequential writes bound memory and avoid competing against lesson audio.
    for (const asset of list) {
      signal?.throwIfAborted()
      await cache.put(assetURL(asset), await download(asset, signal))
      bytes += asset.size
      progress?.(bytes, total)
    }
    signal?.throwIfAborted()
    await cache.put(marker, new Response(revision(pack)))
    if (signal?.aborted) throw signal.reason
  } catch (error) {
    await caches.delete(name)
    throw error
  }
}

self.addEventListener('install', event => {
  event.waitUntil(installPack('core'))
})

async function prune(pack, keep) {
  const names = await caches.keys()
  await Promise.all(names.filter(name => name.startsWith(groupPrefix(pack)) && name !== keep)
    .map(name => caches.delete(name)))
}

self.addEventListener('activate', event => {
  // The default lifecycle waits for the old release's tabs to close.
  // Matching optional packs are installed on demand after activation.
  event.waitUntil(prune('core', cacheName('core')).catch(() => {}))
})

function relative(url) {
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return null
  return url.pathname.slice(scope.pathname.length)
}

async function serveAsset(asset) {
  try {
    const options = { cacheName: cacheName(asset.pack) }
    if (await caches.match(marker, options)) {
      const response = await caches.match(assetURL(asset), options)
      if (response) return response
    }
  } catch {}
  try {
    // Keep a running release coherent even after eviction or a deployment.
    // Optional online use does not implicitly save a pack.
    return await download(asset)
  } catch {
    return unavailable()
  }
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  let name = relative(url)
  if (name === null) return
  if (name === '' && request.mode === 'navigate') name = 'index.html'
  const asset = inventory.get(name)
  if (asset) event.respondWith(serveAsset(asset))
})

async function snapshot() {
  const names = await caches.keys()
  return Promise.all([...groups].map(async ([id, list]) => ({
    id, bytes: totalSize(list), ready: await packReady(id),
    stale: names.some(name => name.startsWith(groupPrefix(id)) && name !== cacheName(id))
  })))
}

async function repairCore(progress) {
  const list = groups.get('core')
  const cache = await caches.open(cacheName('core'))
  const keys = new Set((await cache.keys()).map(request => request.url))
  const missing = list.filter(asset => !keys.has(assetURL(asset)))
  let bytes = 0
  const total = totalSize(missing)
  progress(0, total)
  for (const asset of missing) {
    await cache.put(assetURL(asset), await download(asset))
    bytes += asset.size
    progress(bytes, total)
  }
  await cache.put(marker, new Response(release))
}

async function handleMessage(data, port) {
  if (data.type === 'status') {
    port.postMessage({ type: 'done', packs: await snapshot() })
    return
  }
  const { pack } = data
  if (data.type !== 'repair' && (!['download', 'remove'].includes(data.type) || pack === 'core' || !groups.has(pack))) {
    throw new Error('Unknown offline pack action.')
  }
  if (packJob) throw new Error('Another offline pack operation is in progress.')
  packJob = true
  const controller = new AbortController()
  port.onmessage = event => {
    if (event.data?.type === 'cancel') controller.abort()
  }
  try {
    if (data.type === 'repair') {
      await repairCore((bytes, total) => port.postMessage({ type: 'progress', bytes, total }))
    } else if (data.type === 'remove') {
      await prune(pack)
    } else {
      await installPack(pack, {
        signal: controller.signal,
        progress: (bytes, total) => port.postMessage({ type: 'progress', bytes, total })
      })
      await prune(pack, cacheName(pack)).catch(() => {})
    }
    port.postMessage({ type: 'done', packs: await snapshot() })
  } finally {
    packJob = false
  }
}

self.addEventListener('message', event => {
  const port = event.ports[0]
  if (!port || !event.source?.url || relative(new URL(event.source.url)) === null) return
  event.waitUntil(handleMessage(event.data ?? {}, port).catch(error => {
    const message = error.name === 'AbortError' ? 'Download cancelled or timed out.' :
      error.name === 'QuotaExceededError' ? 'Browser storage is too full for this download.' : error.message
    port.postMessage({ type: 'error', message })
  }).finally(() => port.close()))
})
