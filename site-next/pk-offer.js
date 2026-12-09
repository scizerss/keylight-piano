// PartyKeys affiliate offer copy: MMDMAGDY verified active at 10% off on partykeys.com (2026-12-09).
// Kept in one small script so updating the percentage later is a single edit.
const OFFER_COPY = 'See PartyKeys (10% off with code MMDMAGDY)'

function syncOffer() {
  for (const link of document.querySelectorAll('[data-pk-offer]')) {
    const slot = link.querySelector('[data-pk-offer-text]') || link
    slot.textContent = OFFER_COPY
  }
  for (const note of document.querySelectorAll('[data-pk-sale-note]')) note.hidden = false
}

syncOffer()
window.addEventListener('pageshow', syncOffer)
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncOffer() })
