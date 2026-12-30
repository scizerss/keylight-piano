// Stored values, unlike display names, are shared by all hosts and by backups.
export const LANGUAGES = Object.freeze({
  en: 'English', fr: 'Français', de: 'Deutsch', ar: 'العربية',
  sv: 'Svenska', es: 'Español', 'pt-BR': 'Português'
})

export const validLanguage = value => value === 'auto' || (typeof value === 'string' && Object.hasOwn(LANGUAGES, value))
export const validNotation = value => value === 'abc' || value === 'solfege'

export function resolveLanguage(choice, preferred = []) {
  if (choice !== 'auto') return validLanguage(choice) ? choice : 'en'
  for (const tag of preferred) {
    if (typeof tag !== 'string') continue
    const base = tag.toLowerCase().split(/[-_]/)[0]
    if (base === 'pt') return 'pt-BR'
    if (Object.hasOwn(LANGUAGES, base)) return base
  }
  return 'en'
}

export function readPreferences(storage, preferred = []) {
  // People already playing in English should be able to change at their own pace.
  // Read only. The settings store remains responsible for recovery and persistence.
  let saved, existing = true
  try {
    const raw = storage.getItem('lumi.settings')
    saved = JSON.parse(raw)
    existing = raw != null || storage.getItem('lumi.onboarded') === 'true'
  } catch { /* an inaccessible profile must still launch */ }
  const choice = validLanguage(saved?.language) ? saved.language : existing ? 'en' : 'auto'
  const notation = validNotation(saved?.notation) ? saved.notation : 'abc'
  return { choice, language: resolveLanguage(choice, preferred), notation }
}
