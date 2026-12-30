// Renderers wait for the user's language before they build their first menus.
// Message formatting itself is synchronous and can be used without a DOM.
import { activateLanguage, preferences } from './messages.js'
export * from './messages.js'

// The hosts must be able to subscribe to native events immediately, including
// while an optional catalog is still downloading from the local app bundle.
export const languageReady = typeof document !== 'undefined' && document.documentElement
  ? activateLanguage(preferences.language, preferences.notation)
  : Promise.resolve(true)
