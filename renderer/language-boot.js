// Runs in the head. Avoid a flash of English before the chosen language is ready.
// Always reveal it, even when a device can't load an ES module.
(() => {
  const root = document.documentElement
  root.classList.add('language-pending')
  setTimeout(() => root.classList.remove('language-pending'), 4500)
})()
