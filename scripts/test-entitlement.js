const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')

;(async () => {
  globalThis.location = { search: '?platform=mac' }
  const { createEntitlement, ENTITLEMENT_CACHE_KEY, tvAllowed } = await import('../renderer/entitlement.js')
  const { nativeRequest } = await import('../renderer/android-midi.js')
  const { createBackup, readBackup } = await import('../renderer/backup-format.js')
  const { premiumStatusText } = await import('../renderer/paywall.js')
  const { BETA_NOTICE_SEEN_KEY, UPGRADE_SEEN_KEY, mountBetaNotice } = await import('../renderer/beta-notice.js')
  const values = new Map()
  const storage = {
    get length() { return values.size },
    key: (i) => [...values.keys()][i],
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  }
  const fail = () => assert.fail('Unscheduled store operation')
  const desktop = createEntitlement({ platform: 'desktop', listen: fail, request: fail, getStorage: fail })
  const android = createEntitlement({ platform: 'android', listen: fail, request: fail, getStorage: fail })
  // the launch switch off (the default until App Store Connect is set up): iPhone/iPad are unlocked like desktop
  const iosOff = createEntitlement({ platform: 'ios', iosPaywall: false, listen: fail, request: fail, getStorage: fail })
  assert.equal(iosOff.premium(), true, 'iOS with the paywall switched off is unlocked')
  assert.equal(desktop.premium(), true)
  assert.equal(tvAllowed(), true)
  assert.equal(android.premium(), true)
  assert.equal(android.available, false)
  assert.equal(android.status().active, false)
  await assert.rejects(android.products(), /not available yet/)
  assert.equal(values.size, 0)

  const beta = createEntitlement({ platform: 'ios', iosPaywall: true, beta: true, listen: fail, request: fail, getStorage: fail })
  assert.equal(beta.premium(), true, 'beta unlocks content even when the paywall switch is on')
  assert.equal(beta.available, false, 'beta hides the Premium settings')
  assert.equal((await beta.refresh()).active, false)
  for (const call of [beta.products, () => beta.buy('yearly'), beta.restore, beta.manage]) {
    await assert.rejects(call(), /Purchases are unavailable/)
  }
  beta.dispose()

  class Dialog extends EventTarget {
    open = false
    openings = 0
    showModal() { assert.equal(this.open, false); this.open = true; this.openings++ }
    close() { this.open = false; this.dispatchEvent(new Event('close')) }
  }
  const dialog = new Dialog()
  const label = {}
  const row = { querySelector: () => label, classList: new Set(['hidden']) }
  row.classList.remove = (name) => row.classList.delete(name)
  const description = {}
  const elements = { betaNoticeTitle: {}, betaRecovery: { hidden: true }, betaRestore: { hidden: true }, betaNotice: dialog, openBetaNotice: row, betaNoticeText: description }
  globalThis.document = { getElementById: (id) => elements[id] }
  const noticeStore = {
    get: (key, fallback) => JSON.parse(storage.getItem(key)) ?? fallback,
    set: (key, value) => storage.setItem(key, JSON.stringify(value))
  }
  try {
    const production = mountBetaNotice({ beta: false, store: { get: fail, set: fail } })
    assert.equal(production(), undefined)
    assert.equal(row.classList.has('hidden'), true)
    const direct = mountBetaNotice({ beta: false, paid: true, store: noticeStore })
    assert.equal(direct(), undefined)
    assert.equal(row.classList.has('hidden'), true, 'a new customer does not see beta messaging')
    const showOnce = mountBetaNotice({ beta: true, store: noticeStore })
    assert.equal(row.classList.has('hidden'), false)
    assert.match(description.textContent, /29\.99 USD a year or 4\.99 USD a month/)
    assert.match(description.textContent, /89\.99 USD for Lifetime\./)
    const dismissal = showOnce()
    assert.equal(dialog.openings, 1)
    assert.equal(showOnce(), undefined, 'an open notice is not shown again')
    assert.equal(storage.getItem(BETA_NOTICE_SEEN_KEY), null, 'opening does not mark the notice seen')
    dialog.close()
    await dismissal
    assert.equal(storage.getItem(BETA_NOTICE_SEEN_KEY), 'true')
    assert.equal(showOnce(), undefined)
    const relaunch = mountBetaNotice({ beta: true, store: noticeStore })
    assert.equal(relaunch(), undefined, 'the saved dismissal survives relaunch')
    const reopened = row.onclick()
    assert.equal(dialog.openings, 2, 'Settings reopens a dismissed notice')
    dialog.close()
    await reopened
    let restored = 0
    const after = { beta: false, paid: true, store: noticeStore, restore: () => { restored++ } }
    const migrate = mountBetaNotice(after)
    assert.match(label.textContent, /Moving from the beta/)
    assert.equal(elements.betaRecovery.hidden, false)
    assert.equal(elements.betaRestore.hidden, false)
    assert.match(description.textContent, /songs you added/)
    assert.doesNotMatch(description.textContent, /USD|subscription|saved to/)
    const moving = migrate()
    assert.equal(dialog.open, true)
    assert.equal(migrate(), undefined)
    elements.betaRestore.onclick()
    await moving
    assert.equal(restored, 1)
    assert.equal(storage.getItem(UPGRADE_SEEN_KEY), 'true')
    assert.ok(!UPGRADE_SEEN_KEY.startsWith('lumi.'))
    assert.equal(mountBetaNotice(after)(), undefined, 'the store notice only appears once')
    const manual = row.onclick()
    assert.equal(dialog.open, true)
    dialog.close()
    await manual
  } finally {
    delete globalThis.document
  }

  const now = Date.UTC(2026, 10, 23)
  const trial = { active: true, plan: 'yearly', expires: now + 604800000, inTrial: true, willRenew: true }
  const lifetime = { active: true, plan: 'lifetime', expires: null, lifetime: true }
  const inactive = { active: false }
  const comparePlans = [{ plan: 'yearly', price: '299,00 kr', period: 'year', introEligible: true, introText: '7 days free' }]
  let listener, statusReply, buyReply
  const iOS = { iosPaywall: true,
    platform: 'ios', now: () => now, getStorage: () => storage,
    listen(fn) { listener = fn; return () => { listener = null } },
    async request(op, args, timeout) {
      switch (op) {
        case 'storeStatus': return new Promise((resolve) => { statusReply = resolve })
        case 'storeProducts': return comparePlans
        case 'storeBuy':
          assert.deepEqual(args, { plan: 'yearly' })
          assert.equal(timeout, 0)
          return buyReply
        case 'storeRestore':
          assert.equal(timeout, 0)
          return lifetime
        case 'storeManage':
          assert.equal(timeout, 0, 'subscription management can take as long as a purchase')
          return true
        default: return fail()
      }
    }
  }
  storage.setItem(ENTITLEMENT_CACHE_KEY, JSON.stringify(trial))
  const store = createEntitlement(iOS)
  assert.equal(store.premium(), true, 'cached unexpired trial paints before the bridge replies')
  assert.equal(store.plan(), 'yearly')
  assert.match(premiumStatusText(store.status()), /^Trial ends on /)
  let changes = 0
  const unsubscribe = store.onChange(() => changes++)
  const refresh = store.refresh()
  listener({ kind: 'store', ...inactive })
  statusReply(trial)
  await refresh
  assert.equal(store.premium(), false, 'newer native refund wins over the startup reply')
  assert.equal(store.plan(), null)
  assert.equal(changes, 1)
  listener({ kind: 'store', ...inactive })
  listener({ kind: 'ports', ...trial })
  assert.equal(changes, 1, 'duplicates and unrelated bridge events do not redraw')

  assert.deepEqual(await store.products(), comparePlans)
  for (const result of ['pending', 'cancelled', 'failed']) {
    buyReply = { result, status: inactive }
    assert.equal(await store.buy('yearly'), result)
    assert.equal(store.premium(), false)
  }
  await assert.rejects(store.buy('keylight.premium.yearly'), /Unknown purchase plan/)
  buyReply = { result: 'purchased', status: trial }
  assert.equal(await store.buy('yearly'), 'purchased')
  assert.equal(store.premium(), true)
  listener({ kind: 'store', ...trial, inTrial: false })
  assert.match(premiumStatusText(store.status()), /^Renews on /)
  listener({ kind: 'store', ...trial, inTrial: false, willRenew: false, inGrace: true })
  assert.equal(store.premium(), true, 'verified billing grace retains access')
  listener({ kind: 'store', ...trial, inTrial: false, willRenew: false })
  assert.match(premiumStatusText(store.status()), /^Access ends on /)
  listener({ kind: 'store', ...inactive })
  assert.equal(premiumStatusText(store.status()), 'Not active')
  assert.equal((await store.restore()).lifetime, true)
  assert.equal(store.plan(), 'lifetime')
  assert.equal(premiumStatusText(store.status()), 'Lifetime access')
  assert.equal(await store.manage(), true)
  unsubscribe()
  store.dispose()
  assert.equal(listener, null)

  assert.ok(!ENTITLEMENT_CACHE_KEY.startsWith('lumi.'))
  storage.setItem('lumi.settings', '{}')
  const backup = await createBackup({ storage, songs: [] })
  const decoded = await readBackup(backup.blob)
  assert.deepEqual(decoded.storage, { 'lumi.settings': '{}', [BETA_NOTICE_SEEN_KEY]: 'true' })
  storage.setItem(ENTITLEMENT_CACHE_KEY, JSON.stringify({ ...trial, expires: now }))
  const expired = createEntitlement(iOS)
  assert.equal(expired.premium(), false, 'an expired cache grants no local grace period')
  listener({ kind: 'store', ...inactive })
  assert.equal(JSON.parse(storage.getItem(ENTITLEMENT_CACHE_KEY)).active, false, 'native status replaces the stale cache')
  expired.dispose()
  assert.doesNotThrow(() => createEntitlement({ ...iOS, getStorage: () => { throw new Error('disabled') } }).dispose())

  let time = now, resolveOperation
  for (const cached of [lifetime, trial]) {
    storage.setItem(ENTITLEMENT_CACHE_KEY, JSON.stringify(cached))
    const strict = createEntitlement({ ...iOS, useCachedStatus: false })
    assert.equal(strict.premium(), false, 'a persisted value cannot unlock the shipping app')
    strict.dispose()
  }
  const live = createEntitlement({
    ...iOS, useCachedStatus: false, getStorage: fail, now: () => time,
    request: (op) => op === 'storeStatus'
      ? Promise.reject(new Error('bridge interrupted'))
      : new Promise((resolve) => { resolveOperation = resolve })
  })
  const received = []
  live.onChange((value) => received.push(value.active))
  for (const expires of [null, undefined, 'tomorrow', now, now - 1, NaN, Infinity]) {
    listener({ kind: 'store', ...trial, expires })
    assert.equal(live.premium(), false)
  }
  const pendingBuy = live.buy('yearly')
  listener({ kind: 'store', ...inactive })
  resolveOperation({ result: 'purchased', status: trial })
  await pendingBuy
  assert.equal(live.premium(), false, 'a late purchase response cannot undo a revocation')
  const recovery = live.restore()
  listener({ kind: 'store', ...lifetime })
  resolveOperation(inactive)
  assert.equal((await recovery).lifetime, true, 'a delayed restore cannot undo an approval')
  listener({ kind: 'store', ...trial, expires: now + 5 })
  assert.equal(live.premium(), true)
  time += 5
  assert.equal(live.premium(), false, 'expires even if suspended before timer fires')
  assert.equal(live.plan(), null)
  assert.equal(live.status().active, false)
  await new Promise((resolve) => setTimeout(resolve, 25))
  assert.deepEqual(received, [true, true, false], 'notify on expiration despite a bridge failure')
  listener({ kind: 'store', ...trial, inGrace: true })
  assert.equal(live.premium(), true)
  const abandoned = live.restore()
  live.dispose()
  resolveOperation(inactive)
  await abandoned
  assert.equal(live.premium(), true, 'disposed sessions ignore late responses')

  // A slow store must not spawn parallel reads on every open. Re-check
  // after a native event, and never retry a purchase or restore on timeout.
  const reads = []
  const slow = createEntitlement({
    ...iOS, useCachedStatus: false,
    request: (op, args, timeout) => {
      assert.equal(op, 'storeStatus')
      assert.equal(timeout, undefined, 'status reads keep the bounded bridge timeout')
      return new Promise((resolve, reject) => reads.push({ resolve, reject }))
    }
  })
  const first = slow.refresh()
  assert.equal(first, slow.refresh(), 'same-revision launch and paywall reads are shared')
  listener({ kind: 'store', ...lifetime })
  const second = slow.refresh()
  assert.notEqual(first, second)
  assert.equal(reads.length, 2)
  reads[0].reject(new DOMException('Late reply', 'TimeoutError'))
  assert.equal((await first).lifetime, true, 'a newer event supersedes an old failure')
  assert.equal(second, slow.refresh(), 'late cleanup cannot clear the new request')
  reads[1].resolve(inactive)
  assert.equal((await second).active, false)
  const offline = slow.refresh()
  reads[2].reject(new DOMException('No reply', 'TimeoutError'))
  await assert.rejects(offline, { name: 'TimeoutError' })
  assert.equal(reads.length, 3, 'no automatic retries after timeout')
  const reopened = slow.refresh()
  reads[3].resolve({ ...trial, inGrace: true })
  assert.equal((await reopened).inGrace, true, 'reopening recovers a verified grace period')
  const closing = slow.refresh()
  slow.dispose()
  reads[4].resolve(inactive)
  assert.equal((await closing).inGrace, true)
  await slow.refresh()
  assert.equal(reads.length, 5, 'disposal prevents new reads')

  const realSetTimeout = globalThis.setTimeout
  try {
    globalThis.setTimeout = () => fail()
    globalThis.KeylightNative = { postMessage(raw) {
      const { id, op } = JSON.parse(raw)
      globalThis.__keylightNativeReceive({ id, result: op })
    } }
    assert.equal(await nativeRequest('storeRestore', {}, 0), 'storeRestore', 'native RPC schedules no timer at timeout 0')
  } finally {
    globalThis.setTimeout = realSetTimeout
    delete globalThis.KeylightNative
  }

  const app = readFileSync(require.resolve('../renderer/app.js'), 'utf8')
  const slice = (start, end) => app.slice(app.indexOf(start), app.indexOf(end, app.indexOf(start)))
  const testGate = slice('const STARTER_SONGS', 'const LIBRARY')
    + slice('function openBuiltIn(', 'async function openImported(')
  const { createSongRequests } = await import('../renderer/songloader.js')
  let offers = 0, readFile = null, unlocked = false
  const openLibrary = runInNewContext(testGate + '\n;openLibrary', {
    ...require('./renderer-copy.cjs'),
    songRequests: createSongRequests(() => assert.fail('Unexpected retry')),
    premium: () => unlocked, openPaywall: async () => { offers++; return unlocked },
    fetchLibraryFile: (file) => { readFile = file; return file }, loadSongFile: async () => ({}),
    LIBRARY: [], pushRecent: () => {}, startSong: () => {},
    LESSONS: [{ file: 'c-major-scale.xml' }, { file: 'ode-to-joy.xml' }]   // every built-in lesson's song is free
  })
  await openLibrary('twinkle.xml')
  assert.equal(readFile, 'twinkle.xml')
  await openLibrary('mary-had-a-little-lamb.xml')
  assert.equal(readFile, 'mary-had-a-little-lamb.xml')
  await openLibrary('c-major-scale.xml')
  assert.equal(readFile, 'c-major-scale.xml', 'a song the built-in lessons play is free')
  await openLibrary('fur-elise.xml')
  assert.equal(readFile, 'c-major-scale.xml', 'a song outside the free set still opens the paywall')
  assert.equal(offers, 1)
  unlocked = true
  await openLibrary('fur-elise.xml')
  assert.equal(readFile, 'fur-elise.xml')
  console.log('entitlement: beta bypass and notice, platform adapters, purchase and restore, native updates, backup isolation and page gates passed')
})().catch((error) => { console.error(error); process.exitCode = 1 })
