import { countText, isolate, language, tr } from './i18n.js'
import { entitlement, premium, onChange } from './entitlement.js'
import { IS_NATIVE_HOST } from './platform.js'
import { openExternalAsync } from './host-tools.js'

const TERMS = 'https://keylightpiano.app/terms'
const PRIVACY = 'https://keylightpiano.app/privacy'
const PLAN_ORDER = ['yearly', 'monthly', 'lifetime']
const PLAN_NAMES = { yearly: tr('Yearly'), monthly: tr('Monthly'), lifetime: tr('Lifetime') }

function duration(n, unit) {
  switch (unit) {
    case 'day': return countText(n, '{0} day', '{0} days')
    case 'week': return countText(n, '{0} week', '{0} weeks')
    case 'month': return countText(n, '{0} month', '{0} months')
    case 'year': return countText(n, '{0} year', '{0} years')
    default: return ''
  }
}

// Keep the storefront price (including currency and spacing) exactly as supplied.
// The button and the renewal terms use the same validated plan and eligibility.
export function billingText(product) {
  const price = isolate(product.price)
  if (!product.period) return tr('{0} once', price)
  return product.period === 'month' ? tr('{0} per month', price) : tr('{0} per year', price)
}

export function introductoryOffer(product) {
  if (!product?.period || product.introEligible !== true) return null
  const fallback = product.introText ? { text: product.introText, trial: false } : null
  // Older hosts supplied only the store's English description.
  const legacy = !product.intro && /^(\d+) days? free$/.exec(product.introText)
  const offer = legacy ? { mode: 'freeTrial', value: Number(legacy[1]), unit: 'day', count: 1 } : product.intro
  if (!offer || ![offer.value, offer.count].every(n => Number.isSafeInteger(n) && n > 0)) return fallback
  const total = offer.value * offer.count
  const period = duration(total, offer.unit)
  if (!Number.isSafeInteger(total) || !period) return fallback
  if (offer.mode === 'freeTrial') {
    const days = offer.unit === 'week' ? total * 7 : offer.unit === 'day' ? total : 0
    if (!Number.isSafeInteger(days)) return fallback
    // Keep the original day-based wording on the English purchase sheet.
    if (days && language === 'en') return { text: `${days}-day trial`, button: `Start ${days}-day trial`, trial: true }
    const length = days ? duration(days, 'day') : period
    return { text: tr('Trial ({0})', length), button: tr('Start trial ({0})', length), trial: true }
  }
  if (!offer.price) return fallback
  const price = isolate(offer.price)
  if (offer.mode === 'upFront') return { text: tr('{0} for {1}', price, period), trial: false }
  if (offer.mode === 'payAsYouGo') {
    return { text: tr('{0} every {1} for {2}', price, duration(offer.value, offer.unit), period), trial: false }
  }
  return fallback
}

export function premiumStatusText(status) {
  if (!status.active) return tr('Not active')
  if (status.lifetime) return status.willRenew ? tr('Lifetime access. Your subscription still renews.') : tr('Lifetime access')
  if (status.inGrace) return tr('Check your subscription payment')
  if (!status.expires) return tr('Active')
  const date = new Date(status.expires).toLocaleDateString(language, { dateStyle: 'medium' })
  return status.inTrial ? tr('Trial ends on {0}', date)
    : status.willRenew ? tr('Renews on {0}', date) : tr('Access ends on {0}', date)
}

let open = () => Promise.resolve(false)
export function openPaywall() {
  return IS_NATIVE_HOST && !premium() ? open() : Promise.resolve(premium())
}

export function mountPremium() {
  if (!IS_NATIVE_HOST) return
  const settings = document.getElementById('setPremium')
  const settingStatus = settings.querySelector('#premiumStatus')
  const settingMessage = settings.querySelector('#premiumMessage')
  const manage = settings.querySelector('#premiumManage')
  const restore = settings.querySelector('#premiumRestore')
  const upgrade = settings.querySelector('#premiumUpgrade')
  // Beta and purchase-disabled builds have no Premium controls.
  settings.classList.toggle('hidden', !entitlement.available)

  function renderSettings() {
    const status = entitlement.status()
    settingStatus.textContent = entitlement.available ? premiumStatusText(status) : entitlement.unavailable
    upgrade.classList.toggle('hidden', !entitlement.available || premium())
    restore.classList.toggle('hidden', !entitlement.available)
    manage.classList.toggle('hidden', !entitlement.available)
  }
  renderSettings()
  if (!entitlement.available) return

  const dialog = document.getElementById('premiumDialog')
  const plans = dialog.querySelector('#premiumPlans')
  const explanation = dialog.querySelector('#premiumBilling')
  const message = dialog.querySelector('#premiumSheetMessage')
  const buy = dialog.querySelector('#premiumBuy')
  const retry = dialog.querySelector('#premiumRetry')
  const sheetRestore = dialog.querySelector('#premiumSheetRestore')
  let products = []
  let selected = null
  let loading = false
  let loadError = false
  let busy = false
  let awaitingApproval = false
  let opened = null

  function renderSelection() {
    const product = products.find((p) => p.plan === selected)
    const intro = introductoryOffer(product)
    plans.disabled = busy || loading
    buy.hidden = !product
    buy.disabled = busy || loading
    buy.textContent = intro?.trial ? intro.button
      : product?.plan === 'lifetime' ? tr('Buy lifetime access') : tr('Subscribe')
    explanation.hidden = !product
    if (!product) return
    const price = billingText(product)
    explanation.replaceChildren()
    const terms = document.createElement('p')
    terms.textContent = product.period
      ? tr('{0}. Renews automatically. To avoid a charge, cancel in your account settings at least 24 hours before the period ends.', intro ? tr('{0}, then {1}', intro.text, price) : price)
      : tr('{0}. Includes lifetime access.', price)
    explanation.append(terms)
    if (product.period) {
      const founder = document.createElement('p')
      founder.textContent = tr('You keep your launch price while you stay subscribed.')
      explanation.append(founder)
    }
  }

  async function loadPlans() {
    if (loading) return
    loading = true
    loadError = false
    retry.hidden = true
    message.textContent = tr('Loading plans…')
    try {
      const result = await entitlement.products()
      products = PLAN_ORDER.flatMap((plan) => {
        const product = result.find((p) => p?.plan === plan && typeof p.price === 'string' && p.price.trim()
          && p.period === ({ yearly: 'year', monthly: 'month', lifetime: null })[plan])
        return product ? [product] : []
      })
      loadError = !products.length
    } catch {
      loadError = true
    } finally {
      loading = false
    }
    selected = products.some((p) => p.plan === selected) ? selected : products[0]?.plan
    plans.replaceChildren(...products.map((product) => {
      const label = document.createElement('label')
      const radio = document.createElement('input')
      radio.type = 'radio'
      radio.id = 'premiumPlan-' + product.plan
      radio.name = 'premiumPlan'
      radio.checked = selected === product.plan
      radio.onchange = () => { selected = product.plan; renderSelection() }
      const name = document.createElement('strong')
      name.textContent = PLAN_NAMES[product.plan]
      const price = document.createElement('span')
      const billed = billingText(product)
      const intro = introductoryOffer(product)
      price.textContent = intro ? tr('{0}, then {1}', intro.text, billed) : billed
      label.append(radio, name, price)
      return label
    }))
    plans.hidden = !products.length
    retry.hidden = !loadError
    if (!busy) message.textContent = loadError ? tr('Plans could not be loaded. Try again.') : pendingText()
    renderSelection()
  }

  const pendingText = () => awaitingApproval ? tr('Purchase is waiting for approval. You can close this and keep playing.') : ''

  // Only the matching native reply ends a request. A status push can arrive
  // before that reply, and the system sheet can hide the page while buying.
  let op = 0
  const begin = () => { setBusy(true); return ++op }
  const current = (ticket) => ticket === op
  function setBusy(value) {
    busy = value
    manage.disabled = restore.disabled = sheetRestore.disabled = value
    renderSelection()
  }

  async function restoreFrom(output) {
    if (busy) return
    const ticket = begin()
    output.textContent = tr('Restoring purchases…')
    try {
      const result = await entitlement.restore()
      if (current(ticket)) output.textContent = result.active ? tr('Purchases restored.') : tr('No active purchases found.')
    } catch {
      if (current(ticket)) output.textContent = tr('Could not restore purchases. Try again.')
    } finally {
      if (current(ticket)) setBusy(false)
    }
  }

  buy.onclick = async () => {
    if (busy || loading || !selected) return
    const ticket = begin()
    message.textContent = tr('Waiting for purchase…')
    try {
      const result = await entitlement.buy(selected)
      if (!current(ticket)) return
      awaitingApproval = result === 'pending' && !premium()
      if (result === 'purchased') message.textContent = premium() ? '' : tr('Purchase received. Use Restore purchases if access has not appeared yet.')
      else if (result === 'pending' || result === 'cancelled') message.textContent = pendingText()
      else message.textContent = tr('Could not complete the purchase. Try again.')
    } catch {
      if (current(ticket)) message.textContent = tr('Could not complete the purchase. Try again.')
    } finally {
      if (current(ticket)) setBusy(false)
    }
  }

  manage.onclick = async () => {
    if (busy) return
    const ticket = begin()
    settingMessage.textContent = ''
    try {
      if (!await entitlement.manage() && current(ticket)) settingMessage.textContent = tr('Could not open subscription settings.')
    } catch {
      if (current(ticket)) settingMessage.textContent = tr('Could not open subscription settings.')
    } finally {
      if (current(ticket)) setBusy(false)
    }
  }

  upgrade.onclick = openPaywall
  restore.onclick = () => restoreFrom(settingMessage)
  sheetRestore.onclick = () => restoreFrom(message)
  retry.onclick = loadPlans
  for (const [id, url] of [['premiumTerms', TERMS], ['premiumPrivacy', PRIVACY]]) {
    dialog.querySelector('#' + id).onclick = async (event) => {
      event.preventDefault()
      if (!await openExternalAsync(url)) message.textContent = tr('Could not open this link.')
    }
  }
  function closePaywall(unlocked = false) {
    const pending = opened
    opened = null
    if (dialog.open) dialog.close()
    pending?.resolve(unlocked)
  }
  dialog.addEventListener('keydown', (event) => event.stopPropagation())
  for (const type of ['cancel', 'submit']) dialog.addEventListener(type, (event) => {
    event.preventDefault()
    closePaywall()
  })
  dialog.addEventListener('close', () => { if (!dialog.open) closePaywall() })
  onChange(() => {
    renderSettings()
    if (premium()) {
      awaitingApproval = false
      if (dialog.open) closePaywall(true)
    }
  })
  open = () => {
    if (dialog.open) return opened.promise
    if (opened) closePaywall()
    let resolve
    const promise = new Promise((done) => { resolve = done })
    opened = { promise, resolve }
    dialog.showModal()
    if (!busy) {
      // Re-opening after a network or billing interruption rechecks access.
      // This never repeats a purchase, restore or subscription change.
      void entitlement.refresh().catch(() => {})
      selected = null
      products = []
      plans.hidden = true
      plans.replaceChildren()
      renderSelection()
      void loadPlans()
    }
    return promise
  }
  void entitlement.refresh().catch(() => {})
}
