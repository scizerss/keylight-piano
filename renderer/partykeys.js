import { tr } from './i18n.js'
// The optional "Need a keyboard?" row: an affiliate link to PartyKeys, shown in the first-run keyboard picker and in
// Settings > Your keyboard. It is always disclosed (the disclosure sits next to the button, in the same block), never
// preselected and never blocks Continue or Skip. The markup lives in index.html (#obPartyKeys, #setPartyKeys); the
// words below are the single source, and scripts/test-partykeys.js checks the page carries exactly these words.
// Where PartyKeys may be named in the iPhone and iPad app: this row only, which sits in keyboard context (AGENTS.md).
// Keep the offer separate from compatibility claims. Test lights checks the connected keyboard.

// The exact address; the same string is in host-policy.js, external-links.cjs, LinkPolicy.java and LinkPolicy.swift.
export const PARTYKEYS_URL = 'https://www.partykeys.com/discount/MMDMAGDY?ref=m7md333magdy'

export const PARTYKEYS_COPY = Object.freeze({
  title: tr('Need a keyboard?'),
  body: tr('PartyKeys makes a 36-key keyboard with lights in every key. Connect by USB or Bluetooth. Try Test lights in Settings to check your setup.'),
  disclosure: tr('Affiliate link: Keylight\'s developer earns a small commission. PartyKeys sent a keyboard so Keylight can support it.'),
  button: tr('See PartyKeys')
})

// The code's offer line, filled in at run time from one place. MMDMAGDY was verified active at 10% off on
// partykeys.com on 2026-12-09 (ongoing affiliate code, no seasonal urgency).
export const SALE_ENDS = 0
export function offerLine(_now = Date.now()) {
  return tr('Code MMDMAGDY takes 10% off at checkout.')
}

/**
 * The picker always shows the row, under a hairline below the choices (the owner asked for it to stay; it used to hide
 * once a MIDI keyboard had connected). Settings always shows it too. Kept as a function so the rule has one home.
 */
export function showInPicker(_settings) {
  return true
}
