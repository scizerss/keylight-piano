import { tr } from './i18n.js'
import { IS_ANDROID, IS_IOS, IS_IOS_BETA, IOS_PAYWALL_ENABLED } from './platform.js'
import { nativeRequest, onNativeEvent } from './android-midi.js'

// Optional device-only preview state. The live app waits for verified StoreKit
// transactions, which also work offline. Backups never include this key.
export const ENTITLEMENT_CACHE_KEY = 'keylight.store-status.v1'
const PLANS = ['monthly', 'yearly', 'lifetime']
const INACTIVE = Object.freeze({
  active: false, plan: null, expires: null, willRenew: false, inGrace: false, inTrial: false, lifetime: false
})
// TODO: Turn off the Android access bypass when the Play Billing adapter is ready.
const ANDROID_PREMIUM_BYPASS = true
function normalize(raw) {
  if (raw?.active === false) return INACTIVE
  if (raw?.active !== true || !PLANS.includes(raw.plan)) return null
  const lifetime = raw.plan === 'lifetime'
  const expires = typeof raw.expires === 'number' && Number.isFinite(new Date(raw.expires).getTime()) ? raw.expires : null
  if (lifetime && raw.lifetime !== true) return null
  return Object.freeze({
    active: true, plan: raw.plan, expires, lifetime,
    willRenew: raw.willRenew === true, inGrace: raw.inGrace === true, inTrial: raw.inTrial === true
  })
}

export function createEntitlement({
  platform, request = nativeRequest, listen = onNativeEvent, getStorage = () => globalThis.localStorage, now = Date.now,
  iosPaywall = IOS_PAYWALL_ENABLED, beta = IS_IOS_BETA, useCachedStatus = true
}) {
  const available = platform === 'ios' && iosPaywall && !beta
  const included = platform === 'desktop' || (platform === 'android' && ANDROID_PREMIUM_BYPASS) || (platform === 'ios' && !available)
  const unavailable = platform === 'android' ? tr('Subscriptions are not available yet.') : tr('Purchases are unavailable.')
  const listeners = new Set()
  let current = INACTIVE
  let revision = 0
  let eventRevision = 0
  let disposed = false
  let expirationTimer
  if (available && useCachedStatus) {
    try {
      const cached = normalize(JSON.parse(getStorage()?.getItem(ENTITLEMENT_CACHE_KEY) ?? 'null'))
      if (cached?.lifetime || cached?.expires > now()) current = cached
    } catch { /* StoreKit will supply the status when storage is unavailable. */ }
  }

  function valid(status) {
    return status.lifetime || status.expires > now() ? status : INACTIVE
  }
  function read() { return valid(current) }

  function apply(raw, pushed = false) {
    const parsed = normalize(raw)
    if (!parsed || disposed) return
    const next = valid(parsed)
    if (pushed) eventRevision++
    revision++
    const changed = Object.keys(next).some((key) => next[key] !== current[key])
    if (useCachedStatus && (changed || revision === 1)) {
      try { getStorage()?.setItem(ENTITLEMENT_CACHE_KEY, JSON.stringify(next)) } catch { /* Fast paint is optional. */ }
    }
    if (!changed) return
    current = next
    scheduleStatusCheck()
    for (const listener of listeners) listener(current)
  }

  const unsubscribe = available ? listen((event) => { if (event?.kind === 'store') apply(event, true) }) : null
  const call = (op, args, timeout) => available ? request(op, args, timeout) : Promise.reject(new Error(unavailable))

  // Opening the sheet while its startup check is in flight needs just one
  // bridge call. A native update invalidates that read even before it settles.
  let refreshing = null
  function refresh() {
    if (!available || disposed) return Promise.resolve(read())
    const before = revision
    if (refreshing?.revision === before) return refreshing.promise
    const promise = (async () => {
      try {
        const result = await call('storeStatus')
        if (before === revision) apply(result)
      } catch (error) {
        if (before === revision && !disposed) throw error
      }
      return read()
    })().finally(() => {
      if (refreshing?.promise === promise) refreshing = null
    })
    refreshing = { revision: before, promise }
    return promise
  }

  // Recheck an expiring subscription even if the app stays in the foreground.
  function scheduleStatusCheck() {
    clearTimeout(expirationTimer)
    if (disposed || current.lifetime || current.expires == null) return
    const remaining = current.expires - now()
    const delay = Math.min(remaining, 0x7fffffff)
    expirationTimer = setTimeout(() => {
      if (current.expires > now()) scheduleStatusCheck()
      else {
        // Expire locally even if the host is suspended or offline. A verified
        // renewal or billing grace period can immediately restore access.
        apply(INACTIVE)
        void refresh().catch(() => {})
      }
    }, delay)
  }
  scheduleStatusCheck()

  return {
    available, unavailable,
    premium: () => included || read().active,
    plan: () => read().plan,
    status: read,
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener) },
    dispose() { disposed = true; refreshing = null; unsubscribe?.(); clearTimeout(expirationTimer); listeners.clear() },
    refresh,
    products: () => call('storeProducts'),
    async buy(plan) {
      if (!PLANS.includes(plan)) throw new TypeError('Unknown purchase plan')
      const before = eventRevision
      const answer = await call('storeBuy', { plan }, 0)
      if (before === eventRevision) apply(answer?.status)
      return answer?.result
    },
    async restore() {
      const before = eventRevision
      const answer = await call('storeRestore', {}, 0)
      if (before === eventRevision) apply(answer)
      return read()
    },
    manage: () => call('storeManage', {}, 0)
  }
}

export const entitlement = createEntitlement({
  platform: IS_IOS ? 'ios' : IS_ANDROID ? 'android' : 'desktop',
  useCachedStatus: false
})
export const { premium, plan, status, onChange } = entitlement
export const tvAllowed = premium
