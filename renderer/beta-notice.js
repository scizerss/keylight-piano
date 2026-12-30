import { tr } from './i18n.js'
export const BETA_NOTICE_SEEN_KEY = 'lumi.betaNoticeSeen'

// The old notice flag travels in backups. It can offer help but it can never
// grant access. Keep the dismissal local so a backup has no purchase state.
export const UPGRADE_SEEN_KEY = 'keylight.betaUpgradeSeen'
const UPGRADE = tr('Thanks for testing Keylight. Your beta access has ended. You can still play songs you added, starter songs and Level 1. Premium unlocks the rest of the course and song library, new imports and TV mode.')
const RECOVERY = tr('Missing songs or progress? Choose your Keylight backup below or go to Settings, then Data and backup. Restore purchases only checks for a paid plan.')

const FOUNDER_PRICES = { yearly: '29.99 USD', monthly: '4.99 USD', lifetime: '89.99 USD' }
const NOTICE = tr('Thanks for testing Keylight. When the beta ends, Keylight for iPhone and iPad becomes a subscription. ')
  + tr('Early supporters get the founder price: {0} a year or {1} a month, kept for as long as you stay subscribed. ', FOUNDER_PRICES.yearly, FOUNDER_PRICES.monthly)
  + tr('Or pay once: {0} for Lifetime.', FOUNDER_PRICES.lifetime)

export function mountBetaNotice({ beta, paid = false, store, restore }) {
  const upgrading = !beta && paid && store.get(BETA_NOTICE_SEEN_KEY, false) === true
  if (!beta && !upgrading) return () => {}
  const key = upgrading ? UPGRADE_SEEN_KEY : BETA_NOTICE_SEEN_KEY
  const row = document.getElementById('openBetaNotice')
  const dialog = document.getElementById('betaNotice')
  document.getElementById('betaNoticeText').textContent = upgrading ? UPGRADE : NOTICE
  if (upgrading) {
    document.getElementById('betaNoticeTitle').textContent = tr('Moving from the beta')
    row.querySelector('span').textContent = tr('Moving from the beta')
    const help = document.getElementById('betaRecovery')
    help.textContent = RECOVERY
    help.hidden = false
    const action = document.getElementById('betaRestore')
    action.hidden = false
    action.onclick = () => {
      dialog.close()
      restore()
    }
  }
  row.classList.remove('hidden')

  let seen = store.get(key, false) === true
  function open() {
    if (dialog.open) return
    dialog.showModal()
    return new Promise((resolve) => dialog.addEventListener('close', () => {
      if (!seen) {
        seen = true
        store.set(key, true)
      }
      resolve()
    }, { once: true }))
  }
  row.onclick = open
  dialog.addEventListener('keydown', (event) => event.stopPropagation())
  return () => { if (!seen) return open() }
}
