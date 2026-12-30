import { languageReady } from './i18n.js'

// Keep the native bridge independent of optional language resources. Only the
// UI and the lesson definitions need localized text at module evaluation time.
async function start() {
  await languageReady
  try {
    await import('./app.js')
  } finally {
    await import('./motion.js')
  }
}
void start()
