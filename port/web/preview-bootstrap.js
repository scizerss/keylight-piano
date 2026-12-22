// This distribution is a static web host regardless of its device or URL flags.
Object.defineProperty(globalThis, '__keylightWebPreview', { value: true })
// Ignore native screenshot/test flags before classic scripts (fx.js) read them.
history.replaceState(null, '', location.pathname)
// Hardware stays disabled by the renderer capability gates and page policy.
