import { handSide, tr } from './i18n.js'
import { attributeFingering } from './coaching.js'

export function mountCameraCoach({ settings, save, getTracker, getKeys, getKeyCount, sourceName = () => 'camera' }) {
  const toggle = document.getElementById('coachEnabled')
  const label = document.getElementById('coachFeedback')
  toggle.checked = !!settings.fingerCoaching
  const reset = () => {
    label.hidden = !settings.fingerCoaching
    label.textContent = tr('Finger coaching is advisory. Start and calibrate the {0} to use it.', sourceName())
    label.dataset.state = 'unknown'
  }
  toggle.onchange = () => { settings.fingerCoaching = toggle.checked; save(); reset() }
  reset()
  return {
    reset,
    notePlayed(pitch, note) {
      if (!settings.fingerCoaching) return
      label.hidden = false
      const observation = getTracker()?.getObservation()
      // the camera projection is only tuned for one 24-key row; the experimental Airwave source is
      // calibrated on the actual on-screen keys, so any key count the screen shows is allowed
      const calibratedOnKeys = observation?.source === 'ultraleap'
      if (!calibratedOnKeys && getKeyCount() !== 24) { label.textContent = tr('Camera coaching currently covers one 24-key keyboard.'); label.dataset.state = 'unknown'; return }
      const result = attributeFingering({ pitch, note, keys: getKeys(), observation, now: performance.now() })
      label.dataset.state = result.status
      label.textContent = result.status === 'match' ? tr('Suggested finger {0}: observed {1}, {2} hand.', note.finger, result.observed.finger, handSide(result.observed.side))
        : result.status === 'mismatch' ? tr('Right note. Suggested {0} finger {1}; observed {2} finger {3}.', handSide(note.hand), note.finger, handSide(result.observed.side), result.observed.finger)
          : tr('Finger uncertain: {0}. Your note score is unchanged.', result.statusText)
    }
  }
}
