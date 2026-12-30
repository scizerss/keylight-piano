// Reloading the WebView interrupts the native bridge. Cover the whole lifetime
// of each file operation, including time queued behind a previous operation.
let active = 0
let restoreCommitted = false

export const pageHeld = () => active > 0

export async function holdPage(operation) {
  active++
  try {
    return await operation()
  } finally {
    active--
    if (!active && restoreCommitted) {
      restoreCommitted = false
      location.reload()
    }
  }
}

// A committed restore has to reload. Optional preference changes instead
// check pageHeld() before saving and let the user retry when ready.
export function reloadAfterSave() {
  if (active) restoreCommitted = true
  else location.reload()
}
