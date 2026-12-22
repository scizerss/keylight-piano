const packNames = new Map([
  ['transcription', 'Basic Pitch transcription'],
  ['camera', 'MediaPipe hand tracking'],
  ['advanced-runtime', 'Music2MIDI runtime']
])

const formatSize = bytes => (bytes / (1024 * 1024)).toFixed(1) + ' MiB'

function request(worker, data, { onProgress, onCancel } = {}) {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel()
    let timer
    const finish = (callback, result) => {
      clearTimeout(timer)
      port1.close()
      onCancel?.(null)
      callback(result)
    }
    const resetTimer = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        port1.postMessage({ type: 'cancel' })
        finish(reject, new Error('The offline worker stopped responding. Try again.'))
      }, 90000)
    }
    port1.onmessage = ({ data: message }) => {
      if (message.type === 'done') finish(resolve, message.packs)
      if (message.type === 'error') finish(reject, new Error(message.message))
      if (message.type === 'progress') {
        resetTimer()
        onProgress?.(message.bytes, message.total)
      }
    }
    onCancel?.(() => port1.postMessage({ type: 'cancel' }))
    resetTimer()
    try { worker.postMessage(data, [port2]) }
    catch (error) { finish(reject, error) }
  })
}

export function mountOfflineControls({ panel, status, packs: list, install, update, retry, canUpdate }) {
  panel.classList.remove('hidden')
  const serviceWorker = navigator.serviceWorker
  if (!serviceWorker || !globalThis.isSecureContext) {
    status.textContent = 'Offline setup requires a supported browser on HTTPS or localhost.'
    return
  }

  let registration, installPrompt, cancelDownload, refreshCount = 0
  let busy = false
  let installFailed = false
  let needsRepair = false
  const observed = new WeakSet()
  const scope = new URL('../', import.meta.url)

  function showUpdate() {
    const waiting = !!registration?.waiting && !!serviceWorker.controller
    if (!waiting || !canUpdate() || busy) {
      update.classList.add('hidden')
      return
    }
    update.textContent = 'An update is ready. Close all Piano Practice tabs and app windows, then reopen it.'
    update.classList.remove('hidden')
  }

  function renderPacks(packs) {
    // Keep existing buttons in place so a background refresh preserves focus.
    for (const pack of packs) {
      const name = packNames.get(pack.id)
      if (!name) continue
      let row = list.querySelector('[data-offline-pack="' + pack.id + '"]')
      if (!row) {
        row = document.createElement('div')
        row.dataset.offlinePack = pack.id
        row.className = 'setting-row'
        const actions = document.createElement('div')
        actions.className = 'web-offline-actions'
        actions.append(document.createElement('button'), document.createElement('button'))
        row.append(document.createElement('span'), actions)
        list.append(row)
      }
      const [label, actions] = row.children
      const [download, remove] = actions.children
      label.textContent = name + ' · ' + formatSize(pack.bytes) + (pack.ready ? ' · Saved' : '')
      for (const [button, type, text, visible] of [
        [download, 'download', 'Download', !pack.ready],
        [remove, 'remove', pack.ready ? 'Remove' : 'Remove old copy', pack.ready || pack.stale]
      ]) {
        button.type = 'button'
        button.className = 'ghost'
        button.hidden = !visible
        button.textContent = text
        button.setAttribute('aria-label', text + ' ' + name)
        button.disabled = busy
        button.onclick = event => {
          if (event.isTrusted) void changePack(pack.id, type, name, row)
        }
      }
    }
  }

  async function refresh() {
    showUpdate()
    const worker = serviceWorker.controller || registration?.active
    if (busy || !worker) return
    const revision = ++refreshCount
    try {
      const packs = await request(worker, { type: 'status' })
      if (revision !== refreshCount || busy) return
      const core = packs.find(pack => pack.id === 'core')
      status.textContent = core?.ready
        ? serviceWorker.controller
          ? 'Ready offline · ' + formatSize(core.bytes) + ' of app files and practice content'
          : 'Offline files are saved. Reopen this page once to use them.'
        : 'Offline files are incomplete. Reconnect and choose Repair offline files.'
      if (installFailed) status.textContent += ' The latest offline setup failed. You can retry.'
      needsRepair = !core?.ready
      retry.textContent = needsRepair ? 'Repair offline files' : 'Retry offline setup'
      retry.classList.toggle('hidden', !!core?.ready && !installFailed)
      renderPacks(packs)
    } catch (error) {
      if (revision !== refreshCount || busy) return
      status.textContent = 'Could not check offline storage. ' + error.message
    }
  }

  async function changePack(pack, type, name, row) {
    if (busy) return
    const worker = serviceWorker.controller || registration?.active
    if (!worker) return
    busy = true
    ++refreshCount
    showUpdate()
    list.querySelectorAll('button').forEach(button => { button.disabled = true })
    const actions = document.createElement('div')
    const progress = document.createElement('progress')
    progress.setAttribute('aria-label', name + ' download progress')
    const cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.className = 'ghost'
    cancel.textContent = 'Cancel download'
    cancel.onclick = event => {
      if (!event.isTrusted) return
      cancel.disabled = true
      cancelDownload?.()
    }
    if (type === 'download') {
      actions.append(progress, cancel)
      row.after(actions)
    }
    let completed = false
    try {
      const packs = await request(worker, { type, pack }, {
        onProgress: (bytes, total) => { progress.max = total; progress.value = bytes },
        onCancel: callback => { cancelDownload = callback }
      })
      completed = true
      busy = false
      renderPacks(packs)
    } catch (error) {
      status.textContent = error.message
    } finally {
      busy = false
      actions.remove()
      list.querySelectorAll('button').forEach(button => { button.disabled = false })
      showUpdate()
      if (completed) void refresh()
    }
  }

  function watch(worker) {
    if (!worker || observed.has(worker)) return
    observed.add(worker)
    worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && !registration.waiting && worker !== serviceWorker.controller) {
        installFailed = true
        if (!needsRepair) retry.textContent = 'Retry offline setup'
        retry.classList.remove('hidden')
        if (!registration.active) status.textContent = 'Offline setup failed. Check your connection and available browser storage.'
      }
      if (worker.state === 'installed' || worker.state === 'activated') installFailed = false
      void refresh()
    })
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    installPrompt = event
    install.classList.remove('hidden')
  })
  install.onclick = async event => {
    if (!event.isTrusted || !installPrompt) return
    const prompt = installPrompt
    installPrompt = null
    install.classList.add('hidden')
    try { await prompt.prompt() } catch {}
  }
  window.addEventListener('appinstalled', () => install.classList.add('hidden'))
  window.addEventListener('pagehide', () => cancelDownload?.())
  // Returning to Settings or the tab refreshes storage and update availability.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh() })
  panel.closest('#screen-settings')?.addEventListener('focusin', showUpdate)
  window.addEventListener('online', () => {
    void refresh()
    void registration?.update().catch(() => {})
  })
  serviceWorker.addEventListener('controllerchange', () => { void refresh() })

  async function setup() {
    status.textContent = 'Preparing app files for offline use…'
    retry.classList.add('hidden')
    try {
      if (!registration) {
        registration = await serviceWorker.register(new URL('service-worker.js', scope), {
          scope: scope.href, updateViaCache: 'none'
        })
        registration.addEventListener('updatefound', () => watch(registration.installing))
        watch(registration.installing)
      } else {
        await registration.update()
        watch(registration.installing)
      }
      if (!registration.active && !registration.installing && !registration.waiting) {
        throw new Error('No service worker installed.')
      }
      await refresh()
    } catch {
      status.textContent = 'Offline setup is unavailable. Check your connection and browser settings.'
      retry.classList.remove('hidden')
    }
  }
  retry.onclick = async event => {
    if (!event.isTrusted || busy) return
    // A browser with missing core cache can repopulate it inside the active worker.
    if (needsRepair) {
      const worker = serviceWorker.controller || registration?.active
      if (!worker) return
      retry.disabled = true
      status.textContent = 'Repairing offline files…'
      try { await request(worker, { type: 'repair' }); await refresh() }
      catch (error) {
        status.textContent = error.message
        void registration?.update().catch(() => {})
      }
      finally { retry.disabled = false }
      return
    }
    await setup()
  }
  void setup()
  return () => { void refresh() }
}
