// Browser input and audio activation helpers. No hardware permission requests.
export const KEY_SEMIS = Object.freeze({ KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17, BracketRight: 18 })
export function isTypingTarget(target) {
  return !!(target && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName) || target.closest?.('[role="textbox"], [role="slider"]')))
}
export function noteOffset(event) {
  if (event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) return null
  return Object.hasOwn(KEY_SEMIS, event.code) ? KEY_SEMIS[event.code] : null
}

// One attack per pitch, one release after the last owner leaves. Store the actual
// pitch at press time, so changing range/octave while held cannot strand a voice.
export function createNoteOwners(on, off) {
  const owners = new Map(), counts = new Map()
  function release(id) {
    if (!owners.has(id)) return
    const pitch = owners.get(id)
    owners.delete(id)
    const remaining = counts.get(pitch) - 1
    if (remaining) counts.set(pitch, remaining)
    else { counts.delete(pitch); off(pitch) }
  }
  return {
    has: (id) => owners.has(id),
    pitch: (id) => owners.get(id),
    press(id, pitch) {
      if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127) return
      if (owners.get(id) === pitch) return
      release(id)
      owners.set(id, pitch)
      const count = counts.get(pitch) || 0
      counts.set(pitch, count + 1)
      if (!count) on(pitch)
    },
    release,
    clear() { for (const id of [...owners.keys()]) release(id) },
    clearWhere(predicate) { for (const id of [...owners.keys()]) if (predicate(id)) release(id) }
  }
}

// Invoke create/resume directly inside a trusted event, never after an await.
// A pending resume (autoplay blocked) doesn't prevent another genuine gesture
// from trying again. Only one successful activation primes the saved instrument.
export function createAudioUnlock({ create, report, ready }) {
  let context, primed = false
  let attempt = 0
  const sync = () => {
    const running = context?.state === 'running'
    report(running ? 'running' : context?.state === 'closed' ? 'unavailable' : 'locked')
    if (running && !primed) {
      primed = true
      Promise.resolve().then(() => ready?.(context)).catch(() => {})
    }
    return running
  }
  function activate(event) {
    if (!event?.isTrusted) return false
    if (event.type === 'keydown' && (event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.key === 'Escape')) return false
    try {
      if (!context) {
        context = create()
        context.addEventListener?.('statechange', sync)
      }
      if (sync()) return true
      const id = ++attempt
      Promise.resolve(context.resume()).then(sync, () => { if (id === attempt) sync() })
      return true
    } catch { report('unavailable'); return false }
  }
  return { activate, sync }
}
