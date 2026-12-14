// The logic behind the "This take is not saved yet" bar (app.js owns the elements). Pure functions, so a retry that is still
// running when the take is discarded cannot bring it back, and the bar is never shown while a save is under way.

// A save finished. unsaved: { result } or null; discarded: a WeakSet of results the player threw away.
// ok: the files are on disk. -> { unsaved: what to hold now, replaced: an older unsaved take was dropped, ignored: the result was
// discarded, so a failure is not reported and the take stays gone }.
export function afterSave(unsaved, discarded, result, ok) {
  if (ok) return { unsaved: unsaved && unsaved.result === result ? null : unsaved, replaced: false, ignored: false }
  if (discarded && discarded.has(result)) return { unsaved, replaced: false, ignored: true }
  return { unsaved: { result }, replaced: !!unsaved && unsaved.result !== result, ignored: false }
}

// The player threw the unsaved take away: remember it, so a save still under way cannot revive it.
export function discard(unsaved, discarded) {
  if (unsaved && discarded) discarded.add(unsaved.result)
  return null
}

// The bar shows only when a take is waiting for a decision: not while the dialog is open and not while a save is in flight (its
// buttons would act on a take that is being written).
export const barVisible = ({ unsaved, dialogOpen = false, saving = 0 }) => !!unsaved && !dialogOpen && !(saving > 0)
