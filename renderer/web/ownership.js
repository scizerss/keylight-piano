// Same-origin exclusive ownership. No storage/heartbeat fallback pretending to
// be a lock: browsers without Web Locks remain screen-only.
export const MIDI_LOCK = 'keylight-web-midi-v1'
export function acquireMidiOwnership(locks) {
  if (typeof locks?.request !== 'function') return Promise.resolve({ reason: 'Web Locks unavailable; physical MIDI is disabled in this browser.' })
  return new Promise(resolve => {
    try {
      Promise.resolve(locks.request(MIDI_LOCK, { mode: 'exclusive', ifAvailable: true }, lock => {
        if (!lock) { resolve({ reason: 'MIDI is active in another Keylight tab. Disconnect it there first.' }); return }
        return new Promise(release => resolve({ release }))
      })).catch(() => resolve({ reason: 'Browser MIDI ownership could not be acquired.' }))
    } catch { resolve({ reason: 'Browser MIDI ownership could not be acquired.' }) }
  })
}
