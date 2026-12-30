import { holdPage, pageHeld, reloadAfterSave } from './page-hold.js'
import { countText, handAbbreviation, handSide, hostNotice, language, listText, noteNames, noteRange, preferences, staticLabels, tr, trHtml } from './i18n.js'
import { EXERCISE_ROOTS, exercisePitchLabels } from './course/exercise-logic.js'
import { mountLanguageControls, languageReturn } from './language-controls.js'
import { COLORS, NOTE_VIEWS, NOTE_LABELS } from './theme.js'
import { copyText, openExternal, openExternalAsync, usbProbe } from './host-tools.js'
import { IS_WIN, IS_ANDROID, IS_IOS, STUDIO, STUDIO_FONT, IS_IOS_BETA, IOS_PAYWALL_ENABLED, SHOT_MODE, IS_NATIVE_HOST, TOUCH } from './platform.js'
import { enterPlayer, leavePlayer } from './ios-orientation.js'
import { mountIncomingFile, serializeSongImports } from './incoming-file.js'
import { generatePianoCover } from './piano-cover-import.js'
import { createDesktopCoverBridge, decodeToMono16k } from './piano-cover-desktop.js'
import { coverKeyRange as coverRange, playerWindowStart } from './cover-keys.js'
import { recordingTime, recordingMessages, startBrowserRecording } from './song-recorder.js'
import { requestMIDIAccess as requestAndroidMIDIAccess, nativeRequest as androidRequest, onNativeEvent as androidEvents } from './android-midi.js'
import { Player, fitWindow, timeUntil } from './player.js'
import { drawScene, formatWaitNotes, noteColor, noteName, spokenNote, physicalKeys, setKeyCount } from './views.js'
import { createSongRequests, loadSongFile, noteGroups } from './songloader.js'
import { assignFingering } from './fingering.js'
import { applyPartRoles, cleanPartRoles, partsSuffix, songParts, afterEditing, forEditing } from './song-parts.js'
import { mountPartsDialog, partsSummary } from './parts-dialog.js'
import { parseMusicXml } from './musicxml.js'
import { SheetStrip, playedTimeline, timelineX, dueSheetHeads } from './sheet.js'
import { LedDaemon, bundledDaemon, daemonStart } from './daemon.js'
import { mountDiagnostics } from './diagnostics.js'
import { mountBugReport } from './bug-report.js'
import { mountDeviceSupport, fakeMidiAccess, fakeUsb, mpeLike } from './device-support.js'
import { MIDI_LIGHT_MODES, LIGHT_PROBES, normalizeMidiLightMode, createMidiLights, resolveLightPort, runLightProbeStep } from './midi-lights.js'
import { mountGuided } from './guided.js'
import { afterSave, discard, barVisible } from './take-unsaved.js'
import { classifyRun, contextOf, recordContext, legacyFloor, bestInfo, bestChip, bestLead, bestCaption, removedSongKeys } from './practice-bests.js'
import { mountInstrumentControls } from './instrument-controls.js'
import { mountPerformanceControls } from './performance-controls.js'
import { mountCameraCoach } from './camera-coach.js'
import { mountAirwaveSource } from './airwave-source.js'
import { airwaveMaxOff } from './coaching.js'
import { airwavePort } from './airwave.js'
import { mountEditor } from './editor.js'
import { mergeEdited } from './editor-model.js'
import { mountRoll } from './roll-editor.js'
import { lyricsFingerprint, mountLyricsEditor } from './lyrics-editor.js'
import { lyricsOfSong, syncedText } from './lyrics-model.js'
import { createNav } from './nav.js'
import { listProfiles, profileById, normalizeChoice, readGenericEndKeys, glyphSVG } from './keyboard-profiles.js'
import { SETUP_STEPS, planFor, nextStep, pushStep, backStep, canGoBack, keysText, connectCopy, rowView, sortDevices, supportDetails, EXPERIENCES, GOAL_CHOICES, normalizeExperience, experienceDefaults, readyView } from './setup-flow.js'
import { guideTargets, startPositionKey, cTargets, HandGuide, autoOffUpdate, handGuideOn } from './hand-guide.js'
import { mountHandGuideView } from './hand-guide-view.js'
import { mountConnBanner } from './conn-banner.js'
import { PARTYKEYS_URL, offerLine as partyKeysOffer, showInPicker as showPartyKeysInPicker } from './partykeys.js'
import { mountKeyboardLink } from './keyboard-link-ui.js'
import { haptic, hapticSequence, setHapticsEnabled } from './haptics.js'
import { mountSheetDrag } from './sheet-drag.js'
import { mountSettingsSearch, moveSettingsFooters } from './settings-search.js'
import { BackupError, mountBackupControls } from './backup.js'
import { validStoredValue } from './storage-validation.js'
import { mountReminders } from './reminders.js'
import { SongScheduler } from './scheduler.js'
import { HandTracker, listCameras, BONES, TIPS } from './handtrack.js'
import { isHit, resultHands, summarize } from './scoring.js'
import { createTVLink, DEFAULT_DELAY_MS } from './tv-link.js'
import { tvNow, MAX_DELAY_MS } from './tv-sync.js'
import { CALIB, makeSchedule, resultFromTaps } from './tv-calibrate.js'
import { Voice } from './instruments.js'
import {
  initAudio, audioContext, playNote, noteOn, noteOff, stopAll, click,
  loadBackingFile, invalidateBackingLoads, hasBacking, playBacking, stopBacking,
  setBackingVolume, setVolume, setOutputMuted, muteForMicrophone, pickStem,
  setInstrument, currentInstrument, instrumentList, setBend, setPressure, setSlide,
  setPolyPressure, setBendRange, activeVoiceCount, voiceState, setSustain, sustainDown,
  loadRecording, unloadRecording, hasRecording, playRecording, pauseRecording, recordingPosition, nudgeRecording,
  listOutputs, setOutput, latencyInfo, scheduleNote, cancelScheduled, cancelClicks, pendingClicks,
  createTrack, jamFx, sampledPianoStatus, jamVoiceCount
} from './audio.js'
import {
  importFile, saveImported as dbSaveSong, saveImportedBatch as dbSaveSongs, listImported as dbListSongs,
  getImported as dbGetSong, deleteImported as dbDeleteSong, isAudioFile, isLyricsFile, parseLrc, checkImportSize, isSafeCover, rearrangeCover, coverScoreFile, decodeFileAudio
} from './importer.js'
import {
  clearLights, noteBursts,
  beginApiMode, setLightingMode, turnOffAllKeys, setKeyOn, setKeyOff, endApiMode, LIGHTING_MODE,
  velocityForColour
} from './lights.js'
import { createPartyLights, planParty, partyProfileFor } from './party-lights.js'
import { BlocksLink, looksBlanked, isBlocksPacket, parseIdentity, routeRowLights, RowLightsWait, rowsDisagree } from './blocks.js'
import { NOTE_GAMES, ROUND_SECONDS, HINT_AFTER_SECONDS, nextQuestion, isRight, matchingPitches, starsFor, staffSvg, pitchClass } from './notegames.js'
import {
  startTake, stopTake, isRecording, takeBusy, logMidi, onTakeChange, takeElapsed, takeFrameDrawn,
  pickMimeType, MIME_TYPES, TAKE_NAME, mp4Timeline, audioEdit, AAC_PRIMING, retrySave
} from './recorder.js'
import { MUTOPIA_SONGS, mutopiaCredit, applyTempoScale, addMidiScore } from './songs-mutopia.js'
import { SONG_SECONDS } from './song-durations.js'
import { SONG_RANGES } from './song-ranges.js'
import { canMissSongs, fitsKeys, rangeOf } from './song-fit.js'
import { ambientColors, coverArt, coverSignature, fingerprintOf } from './cover-art.js'
import { COVER_PRINTS } from './cover-prints.js'
import { cleanGoal, goalProgress, crossedGoal, levelsPresent, composersOf, cleanFilter, applyFilter, countLabel, erasPresent, moodsPresent, lengthsPresent, filterCount, panelFilterCount, storableFilter, searchWords, searchRank, matchesActivity, myLevels, levelLine, ORIGINALS, libraryTag, artistLabel } from './discover.js'
import { mountInfoDialogs } from './info-dialogs.js'
import { COURSE, emptyProgress, recordItemResult, recordExamResult, serializeProgress } from './course/index.js'
import { mountCourse } from './course/course-ui.js'
import { premium, tvAllowed, onChange as onEntitlementChange } from './entitlement.js'
import { mountPremium, openPaywall } from './paywall.js'
import { mountBetaNotice } from './beta-notice.js'
import { buildPieceSong, pieceHand, requiredHand, noteGameAccuracy, passText, PLAYER_TYPES, EXERCISE_TYPES } from './course/runners.js'
import { mountExercise, padSvg } from './course/exercise-ui.js'
import { mountPractice } from './practice/practice-ui.js'
import { mountJam } from './jam/jam-ui.js'
import { downloadFile } from './download.js'
import { createMpeState } from './mpe-zones.js'
import { mountPlayerHud, prefersReducedMotion, speedChipLabel, trapSheetTab } from './player-hud.js'
import { mountLoopPanel } from './loop-panel.js'
import { beatGrid, clampRate, rateText } from './practice-tools.js'
import { coachRate, timingOf, timingText } from './timing-coach.js'
import { barSpans, missedIn, spanAt, whereText } from './loop-bars.js'
import { ENOUGH, resultBars, spanName } from './result-bars.js'
import { createBarChart, showHands } from './result-bars-view.js'
import { mountTour, maybeStartTour, startTour, closeTour, tourIsOpen } from './tour.js'
import { mountHomeLight, handsFromNotes } from './home-light.js'
import { enterScreen, installBackSwipe } from './ios-motion.js'
import { playResults, mountResultsRail } from './results-motion.js'
import { dot, starSlots, starsShown } from './studio-copy.js'
import { isProgressKey } from './progress-keys.js'
import { ACTIVITIES, STATS_KEY, parseStats, recordResult, recordUse, railPicks, suggestLevel, HARDER_AT } from './practice/registry.js'

/* ============================== state ============================== */
// Platform detection also runs in the early native bridge, before the catalog is ready.
const THIS_COMPUTER = IS_NATIVE_HOST ? tr('this device') : IS_WIN ? tr('this computer') : tr('this Mac')
const TAKES_FOLDER = IS_NATIVE_HOST ? tr('a location you choose') : IS_WIN ? 'Videos › Keylight' : 'Movies › Keylight'
const $ = (id) => document.getElementById(id)
const canvas = $('stage')
const ctx2d = canvas.getContext('2d')
// the pixel ratio the stage was last sized for: a take keeps the stage's size (and this
// ratio) when the window's ratio changes, and everything is drawn with it until it ends
let stageDpr = window.devicePixelRatio || 1
let stageResizePending = false
// the light stage on a slow phone or tablet (noteStageFrame): 0 full, 1 drawn at 1x, 2 also 30 frames a second
const STAGE_LITE_KEY = 'lumi.stageLite'
const STAGE_WATCHED = IS_IOS || IS_ANDROID
let stageLevel = STAGE_WATCHED ? (() => { try { return Math.min(2, Math.max(0, Math.trunc(Number(localStorage.getItem(STAGE_LITE_KEY))) || 0)) } catch (_e) { return 0 } })() : 0
const stageWatch = { warm: 0, frames: 0, draw: 0, gap: 0, gaps: 0, lastTs: 0 }
let lastStageDraw = 0
const STAGE_SLOW_DRAW_MS = 8, STAGE_SLOW_GAP_MS = 26, STAGE_WARMUP = 15, STAGE_FRAMES = 60

// Built-in songs. cover: no longer used (covers are generated, see cover-art.js); level: the difficulty badge.
// The free set: the two starter songs plus every song the built-in lessons play. The lesson files are
// derived from LESSONS (at call time: LESSONS is defined further down) so the guided lesson path can
// never drift out of the free set when the lesson list changes.
const STARTER_SONGS = new Set(['twinkle.xml', 'mary-had-a-little-lamb.xml'])
const libraryAllowed = (file) => premium() || STARTER_SONGS.has(file) || LESSONS.some((lesson) => lesson.file === file)
// The library file the current course/placement piece was loaded from ('' when it is not one): those
// pieces play without the library gate, so the note editors use this to keep a paid piece out of a
// free user's imported library. startCoursePiece sets it; resetSession clears it.
let sessionLibraryFile = ''
// A free user may play a paid library piece from a placement exam, but both note editors save the
// current song as a new imported song: refuse that so the piece cannot be kept for free.
const editorBlocked = () => {
  if (premium() || song?.importedId) return false
  const file = song?.file || sessionLibraryFile
  return !!file && !libraryAllowed(file)
}
const LIBRARY = [
  { file: 'c-major-scale.xml', title: tr('{C} Major Scale'), artist: 'Exercise', cover: 'covers/c-major-scale.png', level: 'Level 1', genre: 'Exercise', hands: 'right' },
  { file: 'twinkle.xml', title: 'Twinkle Twinkle Little Star', artist: 'Traditional', cover: 'covers/twinkle.png', level: 'Level 1', genre: 'Traditional', hands: 'both', era: 'Traditional', moods: ['Tender', 'Calm'] },
  { file: 'mary-had-a-little-lamb.xml', title: 'Mary Had a Little Lamb', artist: 'Traditional', cover: 'covers/mary-had-a-little-lamb.png', level: 'Level 1', genre: 'Traditional', hands: 'both', era: 'Traditional', moods: ['Playful'] },
  { file: 'ode-to-joy.xml', title: 'Ode to Joy', artist: 'Beethoven', cover: 'covers/ode-to-joy.png', level: 'Level 1', genre: 'Classical', hands: 'both', era: 'Classical', moods: ['Bright', 'Grand'] },
  { file: 'jingle-bells.xml', title: 'Jingle Bells', artist: 'James Lord Pierpont', cover: 'covers/jingle-bells.png', level: 'Level 1', genre: 'Traditional', hands: 'both', era: 'Traditional', moods: ['Bright', 'Playful'] },
  { file: 'au-clair-de-la-lune.xml', title: 'Au clair de la lune', artist: 'Traditional', cover: 'covers/au-clair-de-la-lune.png', level: 'Level 1', genre: 'Traditional', hands: 'both', era: 'Traditional', moods: ['Calm', 'Tender'] },
  { file: 'frere-jacques.xml', title: 'Frère Jacques', artist: 'Traditional', cover: 'covers/frere-jacques.png', level: 'Level 2', genre: 'Traditional', hands: 'both', era: 'Traditional', moods: ['Playful'] },
  { file: 'when-the-saints.xml', title: 'When the Saints Go Marching In', artist: 'Traditional', cover: 'covers/when-the-saints.png', level: 'Level 2', genre: 'Traditional', hands: 'both', era: 'Traditional', moods: ['Bright', 'Playful'] },
  { file: 'happy-birthday.xml', title: 'Happy Birthday', artist: 'Mildred & Patty Hill', cover: 'covers/happy-birthday.png', level: 'Level 2', genre: 'Traditional', hands: 'both', era: 'Traditional', moods: ['Bright'] },
  { file: 'amazing-grace.xml', title: 'Amazing Grace', artist: 'Traditional', cover: 'covers/amazing-grace.png', level: 'Level 2', genre: 'Traditional', hands: 'both', era: 'Traditional', moods: ['Calm', 'Tender'] },
  { file: 'morning-mood.xml', title: 'Morning Mood', artist: 'Grieg', cover: 'covers/morning-mood.png', level: 'Level 2', genre: 'Classical', hands: 'both', era: 'Romantic', moods: ['Calm', 'Tender'] },
  { file: 'brahms-lullaby.xml', title: "Brahms' Lullaby", artist: 'Brahms', cover: 'covers/brahms-lullaby.png', level: 'Beginner', genre: 'Classical', hands: 'right', era: 'Romantic', moods: ['Calm', 'Tender'] },
  { file: 'scarborough-fair.xml', title: 'Scarborough Fair', artist: 'Traditional', cover: 'covers/scarborough-fair.png', level: 'Beginner', genre: 'Traditional', hands: 'right', era: 'Traditional', moods: ['Melancholy', 'Calm'] },
  { file: 'silent-night.xml', title: 'Silent Night', artist: 'Gruber', cover: 'covers/silent-night.png', level: 'Beginner', genre: 'Traditional', hands: 'right', era: 'Traditional', moods: ['Calm', 'Tender'] },
  { file: 'auld-lang-syne.xml', title: 'Auld Lang Syne', artist: 'Traditional', cover: 'covers/auld-lang-syne.png', level: 'Beginner', genre: 'Traditional', hands: 'right', era: 'Traditional', moods: ['Tender', 'Melancholy'] },
  { file: 'greensleeves.xml', title: 'Greensleeves', artist: 'Traditional', cover: 'covers/greensleeves.png', level: 'Easy', genre: 'Traditional', hands: 'right', era: 'Traditional', moods: ['Melancholy', 'Tender'] },
  { file: 'canon-in-d.xml', title: 'Canon in D', artist: 'Pachelbel', cover: 'covers/canon-in-d.png', level: 'Easy', genre: 'Classical', hands: 'right', era: 'Baroque', moods: ['Calm', 'Grand'] },
  { file: 'minuet-in-g.xml', title: 'Minuet in G', artist: 'Petzold', cover: 'covers/minuet-in-g.png', level: 'Easy', genre: 'Classical', hands: 'right', era: 'Baroque', moods: ['Playful', 'Bright'] },
  { file: 'fur-elise.xml', title: 'Für Elise', artist: 'Beethoven', cover: 'covers/fur-elise.png', level: 'Easy', genre: 'Classical', hands: 'right', era: 'Classical', moods: ['Tender', 'Melancholy'] },
  // short modern pieces written for Keylight (tools/songs/originals.mjs, LICENSES/original-songs.md)
  { file: 'original-paper-boat-morning.xml', title: 'Paper Boat Morning', artist: 'Keylight Originals', cover: 'covers/original-paper-boat-morning.png', level: 'Beginner', genre: 'Modern', hands: 'both', era: 'Modern', moods: ['Calm', 'Tender'] },
  { file: 'original-last-bus-light-rain.xml', title: 'Last Bus, Light Rain', artist: 'Keylight Originals', cover: 'covers/original-last-bus-light-rain.png', level: 'Beginner', genre: 'Modern', hands: 'both', era: 'Modern', moods: ['Calm', 'Melancholy'] },
  { file: 'original-lantern-waltz.xml', title: 'Lantern Waltz', artist: 'Keylight Originals', cover: 'covers/original-lantern-waltz.png', level: 'Easy', genre: 'Modern', hands: 'both', era: 'Modern', moods: ['Bright', 'Tender'] },
  { file: 'original-arcade-at-dusk.xml', title: 'Arcade at Dusk', artist: 'Keylight Originals', cover: 'covers/original-arcade-at-dusk.png', level: 'Easy', genre: 'Modern', hands: 'both', era: 'Modern', moods: ['Bright', 'Playful'] },
  { file: 'original-snow-on-the-platform.xml', title: 'Snow on the Platform', artist: 'Keylight Originals', cover: 'covers/original-snow-on-the-platform.png', level: 'Easy', genre: 'Modern', hands: 'both', era: 'Modern', moods: ['Melancholy', 'Tender'] },
  { file: 'original-kettle-blues.xml', title: 'Kettle Blues', artist: 'Keylight Originals', cover: 'covers/original-kettle-blues.png', level: 'Easy', genre: 'Modern', hands: 'both', era: 'Modern', moods: ['Playful', 'Bright'] },
  // advanced piano pieces from the Mutopia Project (MIDI, with credits): see songs-mutopia.js
  ...MUTOPIA_SONGS
]
// the first two levels are shown by name too, so the filter and the badges use one scheme (Beginner, Easy, ...)
const LEVEL_NAMES = {
  'Level 1': tr('First steps'), 'Level 2': tr('Early steps'), Beginner: tr('Beginner'),
  Easy: tr('Easy'), Intermediate: tr('Intermediate'), Advanced: tr('Advanced'), Virtuoso: tr('Virtuoso')
}
const levelName = l => Object.hasOwn(LEVEL_NAMES, l) ? LEVEL_NAMES[l] : l
const LEVELS = ['Level 1', 'Level 2', 'Beginner', 'Easy', 'Intermediate', 'Advanced', 'Virtuoso']   // easiest first (Sort: Level)

const DEFAULTS = {
  brightness: 255, volume: 80, backingVolume: 70,
  countIn: 4, metronome: false, labels: 'off', view: 'CASCADE',
  hands: 'both', rate: 1, band: false, waitMode: 'pauseAndSnap', instrument: 'sampled-piano', keyboardMode: 'Pro', bendRange: 12,
  accompany: true, kbZero: 48, kbPort: '', kbLast: '', kbKeysFor: {}, kbBaseFor: {}, kbPair: {}, kbLightsLeft: '', kbLightsSwap: false, userColor: '#a78bfa', expression: null, glide: false, audioOutput: '',
  recordTakes: false, sheet: false, exactColors: false, goalMin: 10,
  partyColor: 'rgb',   // Settings > Lights colour on a PartyKeys-family keyboard: 'rgb' (the screen's colours, default), 'hands' or 'one' (party-lights.js)
  waitStyle: 'breathe', nextStyle: 'glow',   // keys waiting for you, and the next notes (buildKeyFrame)
  kbChoice: '', kbOwnColours: {}, kbMidiSeen: false, haptics: true, textScale: 1, reduceMotion: 'system',
  tvSetup: 'airplay', tvDelayBySetup: {}, tvSound: 'tv', tvPhoneNotes: false, tvCalibOffered: false,   // TV mode, see the TV section
  tourDone: false,         // the first-lesson spotlight tour (tour.js) has been seen or skipped
  experience: '',          // the setup's "How much piano have you played?": '' (not asked or skipped) | 'new' | 'some' | 'experienced'
  handGuide: 'off',        // "Place your hands" before a song: 'auto' (the setup sets it for brand new players) | 'always' | 'off'
  handGuideRuns: 0,        // 'auto': good runs in a row; five switch it off (hand-guide.js autoOffUpdate)
  midiLightMode: 'off',    // Settings > Keyboard lights > MIDI key lights (midi-lights.js): 'off' sends nothing
  midiLightPort: ''        // the output those lights go to; '' is the keyboard's own output
}

const diagnosticFailures = []
function recordDiagnosticFailure(area, operation, error, includeMessage = false) {
  const detail = includeMessage ? error?.message : error?.name
  diagnosticFailures.push({ area, operation, detail: detail || tr('Unknown error'), at: new Date().toISOString() })
  if (diagnosticFailures.length > 20) diagnosticFailures.shift()
}

const settingReadFailures = new Set()
const SETTINGS_READ_ERROR = tr('Keylight could not read some saved settings or progress. Restart the app and try again.')
const SETTINGS_WRITE_ERROR = tr('Keylight could not save your settings or progress. Restart the app and try again.')
function showSettingsStorageError(message) {
  const notice = $('settingsStorageNotice')
  notice.textContent = message
  notice.classList.toggle('hidden', !message)
}
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k)
      const result = v == null ? d : JSON.parse(v)
      // These collections are read directly by Home, Songs and Practice. A parseable
      // value can still break startup. As with corrupt JSON, keep the original for recovery.
      if (v !== null && (k === 'lumi.recent' || k === 'lumi.days' || k.startsWith('lumi.fav.') ||
        k.startsWith('lumi.guided.progress.') || k.startsWith('lumi.guided.weak.')) &&
        !validStoredValue(k, result)) throw new TypeError('Invalid progress entry')
      if (settingReadFailures.delete(k) && !settingReadFailures.size) showSettingsStorageError('')
      return result
    } catch (error) {
      if (!settingReadFailures.has(k)) recordDiagnosticFailure('Storage', 'Read settings or progress', error)
      settingReadFailures.add(k)
      showSettingsStorageError(SETTINGS_READ_ERROR)
      return d
    }
  },
  set(k, v) {
    if (settingReadFailures.has(k)) return false
    try {
      localStorage.setItem(k, JSON.stringify(v))
      return true
    } catch (error) {
      recordDiagnosticFailure('Storage', 'Save settings or progress', error)
      showSettingsStorageError(SETTINGS_WRITE_ERROR)
      return false
    }
  },
  // a cleared key is removed, never stored as "null"
  remove(k) {
    if (settingReadFailures.has(k)) return false
    try { localStorage.removeItem(k); return true } catch (error) {
      recordDiagnosticFailure('Storage', 'Remove settings or progress', error)
      showSettingsStorageError(SETTINGS_WRITE_ERROR)
      return false
    }
  }
}
const settings = Object.assign({}, DEFAULTS, store.get('lumi.settings', {}))
settings.language = preferences.choice
settings.notation = preferences.notation
// The iPhone, iPad and Android apps have no camera and no Airwave sensor. A backup made on a computer can carry those settings
// (finger coaching, a chosen camera, a camera or sensor calibration): on a phone or tablet they stay off, and are not written back as on.
if (IS_NATIVE_HOST) { settings.fingerCoaching = false; settings.fingerSource = 'camera'; settings.camId = ''; delete settings.camCalib; delete settings.airCalib }
// Piano covers: the iPhone/iPad app makes them with Core ML, Mac and Windows with the Music2MIDI ONNX model in a worker
// (renderer/piano-cover-desktop.js). Android keeps Basic Pitch. A cover that is already saved is re-arranged on every platform
// but Android, wherever it was made.
const HAS_COVERS = !IS_ANDROID
const desktopCover = IS_NATIVE_HOST ? null : createDesktopCoverBridge({
  createWorker: () => new Worker(new URL('./piano-cover-worker.js', import.meta.url), { type: 'module' }),
  decode: (file, signal) => decodeToMono16k(file, signal, decodeFileAudio),
  threads: Math.min(4, navigator.hardwareConcurrency || 2), batch: 8
})
let desktopCoverReady = false            // the model files are installed (a build without them keeps Basic Pitch)
const desktopCoverChecked = desktopCover ? desktopCover.available().then((ok) => { desktopCoverReady = ok; if (ok) document.getElementById('impSimplifyLabel')?.replaceChildren(tr('Simplify solo recordings to melody and bass')) }) : Promise.resolve()
addEventListener('pagehide', () => desktopCover?.dispose())
const canMakeCovers = () => (IS_IOS && globalThis.__keylightCoverModels !== false) || desktopCoverReady

let backupControls
const showBetaNotice = mountBetaNotice({
  beta: IS_IOS_BETA, paid: IOS_PAYWALL_ENABLED, store, restore: () => backupControls.restore.click()
})
const saveSettings = () => store.set('lumi.settings', settings)
// Light style and expression used to be one setting ("Piano" meant no expression)
if (settings.expression == null) settings.expression = settings.keyboardMode !== 'Piano'
delete settings.ledTransport
// The keyboard used to be picked per model; one ROLI choice now works the model out itself (blocks.js).
if (['lumi24', 'piano49', 'two24'].includes(settings.kbChoice)) settings.kbChoice = 'roli'
else if (settings.kbChoice === 'other') settings.kbChoice = 'midi'
settings.goalMin = cleanGoal(settings.goalMin)
// PartyKeys lights: Full colour (the screen's own colours) became the default once it was checked on a real keyboard (red, green,
// blue and white all correct, 2026-11-27). Migrate once via partyColorV only when no explicit setting was saved, keeping saved choices intact.
if (!settings.partyColorV) {
  if (!settings.partyColorPicked && (!settings.partyColor || settings.partyColor === 'rgb')) settings.partyColor = 'rgb'
  settings.partyColorV = 1
}
// TV mode (iPhone and iPad only): the link that sends the TV page its messages. Its functions are in the TV section.
const tvLink = createTVLink({
  enabled: IS_IOS,
  allowed: tvAllowed(),
  locale: { language, notation: preferences.notation },
  getPlayer: () => player,
  getSong: tvSongMeta,
  getScreen: tvScreenInfo,
  getSettings: () => ({ delayMs: tvDelay(), view: settings.view, noteLabels: settings.labels }),
  getKeys: () => ({ held, feedback }),
  onEvent: tvOnEvent
})
const tvOn = () => tvAllowed() && tvLink.isConnected()
// A song is on the player screen: the only case with a remote layout and the notes on the TV (not the Playground).
const playingSong = (name = screen) => name === 'play' && !!player && !!song && !freeplay
// The remote layout starts once the TV page can draw.
const tvLayoutOn = (name = screen) => tvLink.isReady() && playingSong(name)
let tvCal = null          // the sync run on screen: { schedule, taps, finished, timer }
let tvPreviewing = false  // a delay preview is running, so the TV shows the calibrate screen
let tvPreviewToken = 0    // the newest preview; an older one does not end the calibrate screen early
const tvDiagnostics = { scene: { message: 'TV scene: no external display scene received' } }
let tvPreviewTimers = []  // the pending flash and end of a delay preview, so a stop can cancel them

let screen = 'home'
let player = null
let song = null
let loopPanel = null          // loop-panel.js: the Loop & speed panel and the loop's two ends on the scrubber
let playerHud = null          // player-hud.js: auto-hide, More sheet, scrubbing, section ticks
const PLAYER_ANNOUNCE_MS = 700
let playerLive = null
let lastPlayerAnnouncement = -Infinity
let announcedWaitNotes = null
let hudBars = { song: null, spans: [], at: -2 }     // the bars on the position strip, and the one the song is in
let daemon = null
let daemonState = 'checking'
// The opt-in supervised light service reports its state at load and via watchDaemonService.
const BUNDLED_DAEMON = bundledDaemon()
const EXPECT_DAEMON = BUNDLED_DAEMON || new URLSearchParams(location.search).get('daemonExpected') === '1'
const OLD_DAEMON_MESSAGE = tr('An old light service (blocksd) holds the keyboard. Quit it or update to version 0.8 or newer.')
let svcState = daemonStart()
let svcReason = ''
const bundledOk = () => BUNDLED_DAEMON && svcState !== 'failed'
let fakeSupportMidi = null
let deviceSupport = null   // the 'Support my device' wizard (device-support.js)
let kbWasOn = false      // the keyboard chip's last state: a new connection plays the key-light sweep (Home)
let homeLight = null     // the Home hero's key-light rail (home-light.js) (the desktop window rests it on a lit chord)
let midi = null, midiInput = null, midiOutput = null
let midiLightPortNow = null         // the output the generic MIDI key lights use right now (see <midi-lights>)
let midiInput2 = null, midiOutput2 = null    // the second keyboard, on its own USB cable
// Joined blocks on two Bluetooth links (two LUMI Keys snapped together, each block connected): each link carries only its own
// block's keys and lights only its own keys (measured on an iPhone with two LUMI Keys). So the row is one keyboard read from both
// inputs (midiRowInput feeds the first one's handler), and everything sent goes to both links (rowOutput): a block ignores notes
// outside its own range. BLOCKS traffic never goes through rowOutput: each physical port has its own BlocksLink (slot 2 for the
// row's second port), fed only by its own input, and each link drives the block(s) that answer on it.
let midiRowInput = null
let rowSeen = 0
// QA handle (device debugging): which ports the keyboard is bound to
window.keylightMidiState = () => ({ in: midiInput?.name || null, in2: midiInput2?.name || null, row: midiRowInput?.name || null, rowSeen,
  out: midiOutput?.name || null, rowOut: rowPorts.has(midiOutput), out2: midiOutput2?.name || null, twiceRow: !!twiceRow, keys: kbKeys(),
  links: [...blockLinks.values()].map((v) => ({ slot: v.slot, port: v.port?.name || null, keys: v.link.info?.keys || 0, dark: !!v.link.wantDark, saved: v.link.dark?.size || 0 })),
  sink: daemonFrames() ? 'blocksd' : pageDrives() ? 'page' : 'notes',
  lights: [...blockLinks.values()].map((v) => ({ slot: v.slot, port: v.port?.name || null, state: v.link.lightsState(), blocks: v.link.lightsDetails() })),
  pageLights: { ready: pageLights.ready, probing: pageLights.probing, gaveUp: pageLights.gaveUp, why: pageLights.why, blocks: pageLights.blocks.map((b) => b.serial) } })
const rowPorts = new WeakMap()
let rowOut = null
let secondOnlyRowOut = null
function rowOutput(a, b) {
  const cached = a ? rowOut : secondOnlyRowOut
  if (cached && cached.a === a && cached.b === b) return cached.port
  const port = new Proxy(a || b, {
    get(t, k) {
      if (k === 'send') return (data, ts) => { t.send(data, ts); if (a) { try { b.send(data, ts) } catch (_e) {} } }
      if (k === 'clear') return () => { try { a?.clear?.() } catch (_e) {} try { b.clear?.() } catch (_e) {} }
      const v = Reflect.get(t, k, t)
      return typeof v === 'function' ? v.bind(t) : v
    }
  })
  const row = { a, b, port }
  rowPorts.set(port, row)
  if (a) rowOut = row
  else secondOnlyRowOut = row
  return port
}
// The physical ports behind an output: the row's two links for rowOutput, else the port itself.
const portsBehind = (port) => { const row = rowPorts.get(port); return row ? [row.a, row.b].filter(Boolean) : port ? [port] : [] }
let freeplay = false
let feedback = new Map()        // pitch -> { kind, until }
let missedBlink = new Map()     // pitch -> until
let backingName = null
let fullName = null
let lastFrame = 0
let drawErrorLogged = false
let bandEvents = []
let bandPos = 0
let litNotes = new Map()
const scheduler = new SongScheduler()
let ledOverrideUntil = 0     // a light ceremony owns the keys until then
let importedSongs = []       // records from the on-disk library (newest first)
let importedLibraryLoaded = false
const songRequests = createSongRequests(retryPlayerLoad, (kind, error) => {
  recordDiagnosticFailure('Player', 'Start ' + kind, error)
  status(tr('Couldn’t start this {0}. Try another one.', kind))
})
let libraryReadFailed = false
let pendingLibraryRead = null
const LIBRARY_READ_ERROR = tr('Keylight could not read your saved songs. Nothing was deleted. In Songs, choose Reload saved songs to try again.')
const LIBRARY_WRITE_ERROR = tr('Keylight could not save the change to your songs. Restart the app and try again.')
let backdropImg = null       // imported cover, drawn blurred behind the notes
let backingEpoch = -1        // player epoch the recording was last synced to
let recordingEpoch = -1      // same, for an imported song's own recording
let recordingUntil = null   // an early Wait hit can move this stop without moving the clock
let mediaToken = 0           // bumped per song, so late loads from the last song are ignored
let showLyrics = true
let ceremonyTimers = []
function cancelCeremony() {
  for (const t of ceremonyTimers) clearTimeout(t)
  ceremonyTimers = []
  ledOverrideUntil = 0
}
let exerciseMeta = null        // {type, tonic, hand} when playing a toolbox exercise
let exercise = null            // the exercise on screen (echo, rhythm, ear, sight), see course/exercise-ui.js
let courseExerciseRun = null   // {ownerId, item} while a course exercise is on screen
let practiceRun = null         // {activity, level} while a Practice exercise is on screen; its result goes to 'lumi.practice' only
let practiceUi = null          // the Practice screen (practice/practice-ui.js)
let jamUi = null               // the Jam screen while it is showing (jam/jam-ui.js): keyboard input goes to it, not to the synth
let jamLit = new Set()         // pitches Jam's scale lock asks the keyboard to light
let courseRun = null           // {ownerId, item} while a course item plays; the result is kept in 'lumi.course'
let lastSummary = null
let lastMode = 'PLAY'
let instrumentControls = null
let performanceControls = null
let cameraCoach = null
let airSource = null
let keyboardGeometry = null

const TONICS = EXERCISE_ROOTS.map(noteNames.symbol)
const SCALE_STEPS = [0, 2, 4, 5, 7, 9, 11, 12]
const CHORD_STEPS = [0, 4, 7, 12]
// What the Scales & chords screen can practise. steps: semitones above the key, played up and back.
const TB_TYPES = {
  scale: { title: key => tr('{0} major scale', key), steps: SCALE_STEPS },
  minor: { title: key => tr('{0} natural minor scale', key), steps: [0, 2, 3, 5, 7, 8, 10, 12] },
  harmonic: { title: key => tr('{0} harmonic minor scale', key), steps: [0, 2, 3, 5, 7, 8, 11, 12] },
  five: { title: key => tr('{0} five-finger pattern', key), steps: [0, 2, 4, 5, 7] },
  chord: { title: key => tr('{0} major arpeggio', key), steps: CHORD_STEPS },
  minorarp: { title: key => tr('{0} minor arpeggio', key), steps: [0, 3, 7, 12] },
  cadence: { title: key => tr('{0} I–IV–V–I chords', key), chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]] }
}
const tbInfo = () => TB_TYPES[tb.type] || TB_TYPES.scale
const tb = { type: 'scale', tonic: 0, hand: 'both' }

// Guided lessons: three steps per lesson, unlocking
// sequentially, stars persisted per step.
let lessonMeta = null
let searchTerm = ''
const LESSONS = [
  { id: 'first-notes', title: tr('Your first notes'), get sub() { return tr('{C} major scale{0}up one octave', dot()) }, file: 'c-major-scale.xml', from: 0, to: 6 },
  { id: 'twinkle', title: tr('Twinkle, both hands'), get sub() { return tr('Traditional{0}first line, both hands', dot()) }, file: 'twinkle.xml', from: 0, to: 10 },
  { id: 'ode', title: tr('Ode to Joy phrase'), get sub() { return 'Beethoven' + dot() + tr('first phrase, both hands') }, file: 'ode-to-joy.xml', from: 0, to: 9.23 },
  { id: 'jingle', title: tr('Jingle Bells chorus'), get sub() { return tr('Traditional{0}first half of the chorus, both hands', dot()) }, file: 'jingle-bells.xml', from: 0, to: 16 },
  { id: 'grace', title: tr('Amazing Grace'), get sub() { return tr('Traditional{0}first two lines, slow, both hands', dot()) }, file: 'amazing-grace.xml', from: 0, to: 18 }
]
const LESSON_STEPS = ['WATCH', 'PRACTISE', 'PLAY']

// Arcade levels, easiest first.
const GAMES = [
  { id: 'springboard', name: tr('Warm-up'), file: 'twinkle.xml', rate: 1, threshold: 0.60, get sub() { return tr('Traditional{0}gentle', dot()) } },
  { id: 'cascade', name: tr('Cascade'), file: 'ode-to-joy.xml', rate: 1, threshold: 0.70, get sub() { return 'Beethoven' + dot() + tr('steady') } },
  { id: 'rainbow', name: tr('Rainbow Run'), file: 'jingle-bells.xml', rate: 1, threshold: 0.75, get sub() { return tr('Traditional{0}bouncy', dot()) } },
  { id: 'superluminal', name: tr('Lightspeed'), file: 'canon-in-d.xml', rate: 0.75, threshold: 0.80, get sub() { return 'Pachelbel' + dot() + tr('fast') } }
]
let gameMeta = null
function gameBest(id) { return store.get('lumi.game.' + id, 0) }
const guided = mountGuided({
  getPlayer: () => player,
  getSong: () => freeplay || exerciseMeta || lessonMeta || gameMeta || courseRun ? null : song,
  store, notice: status, hideResults, onExit: () => syncHudButtons(),
  beginStep: ({ from, to, hand, mode, rate }) => {
    cancelSongGuide()
    hideResults(); cancelCeremony(); player.pause()
    player.setLoop(null, null, false)
    player.setSection(from, to); player.setHandFilter(hand); player.setMode(mode)
    if (mode === 'PRACTISE') player.setAdvancement(settings.waitMode || 'pauseAndSnap')
    player.setRate(rate); player.restart(false); syncHudButtons()
    if (settings.experience === 'new') { handGuideStartPlayer = null; playFresh() }
    else if (mode !== 'PRACTISE') player.play()   // Wait mode is armed: the first key starts it
  },
  // a saved practice setup is put back without playing: the dialog closes and the player waits at the start of it
  applySetup: (apply) => {
    cancelSongGuide()
    hideResults(); cancelCeremony()
    handGuideStartPlayer = null
    const ok = apply(player, settings.waitMode || 'pauseAndSnap')
    syncHudButtons()
    return ok
  }
})
let editorOpened = null       // the stored record the note editor was opened on, to tell what was edited (editor-model.js mergeEdited)
async function songForEditing(signal) {
  const current = song
  if (!current?.importedId) return current
  const stored = await getImported(current.importedId, signal)
  if (signal?.aborted || !stored || song !== current) return null
  editorOpened = stored
  const cover = current.coverArrangement && stored.coverRaw
  return {
    ...forEditing(stored), ...(cover && { notes: current.notes, coverArrangement: current.coverArrangement }),
    importedId: current.importedId
  }
}
async function saveEditedSong(edited) {
  const opened = editorOpened
  const record = edited.id && opened?.id === edited.id
    ? await updateStoredSong(edited.id, (stored) => ({ ...mergeEdited(afterEditing(edited, opened), opened, stored), edited: Date.now() }))
    : await saveImported({ ...edited, edited: Date.now() })
  await loadImportedLibrary()
  await openImported(record.id)
}
const editor = mountEditor({
  getSong: songForEditing,
  saveSong: saveEditedSong,
  notice: status
})
// Piano roll: the main note editor. "Song details" inside it saves, then opens the form editor above.
const rollEditor = mountRoll({
  getSong: songForEditing,
  saveSong: saveEditedSong,
  notice: status,
  audio: { noteOn: (p, v) => { initAudio(); noteOn(p, v, 0) }, noteOff: (p) => noteOff(p, 0) },
  pushOverlay: (close) => nav.pushOverlay(close),
  openDetails: () => editor.open()
})

window.keylightRoll = rollEditor   // self-test and QA handle on the piano roll

const lyricsEditor = mountLyricsEditor({
  load: (target) => getImported(target.importedId),
  begin: beginLyricTiming,
  save: saveSongLyrics,
  notice: status
})
window.keylightLyricsEditor = lyricsEditor

const course = mountCourse({
  host: $('screen-course'), homeHost: $('courseHome'), goto: (name) => showScreen(name), notice: (m) => status(m),
  confirm: (title, text, ok) => askConfirm(title, text, ok, false), runItem: (item, ctx) => runCourseItem(item, ctx),
  pushOverlay: (close) => nav.pushOverlay(close), usesScreenKeys: () => usesScreenKeys(),
  getExperience: () => settings.experience, premium,
  openPaywall: () => { songRequests.cancel(); return openPaywall() },
  onView: (el, from, to) => {
    // The map, lessons and theory pages share one screen.
    songRequests.cancel()
    enterScreen(el, to === 'map' || from === 'theory' ? 'back' : 'forward')
  }
})

// First-lesson spotlight tour (tour.js): shown once over the first lesson, replayable from Help. It holds playback while it shows.
mountTour({
  settings, save: saveSettings,
  hasLights: () => framesDrive() || hasNoteLightPort(),
  // never over the setup / Connect screen, the results, a dialog, or a song that is playing
  canStart: () => !(player && player.active) && !setup.open && !$('app').inert && !handGuideRun && $('results').classList.contains('hidden') && !document.querySelector('dialog[open]'),
  hold: () => {
    const held = player, was = !!(held && held.active)
    if (was) { held.pause(); syncBacking() }
    // only back onto the same song, and only while the player is still on screen
    return () => { if (was && player === held && !held.active && document.body.dataset.screen === 'play') { held.play(); syncBacking() } }
  }
})
// Quick tour (Help on iPhone/iPad, About elsewhere): the current player, or the first lesson's watch piece
function replayTour() {
  const guard = () => !setup.open && !$('app').inert && !handGuideRun
  if (handGuideRun) endHandGuide('cancel')
  if (document.body.dataset.screen === 'play' && song) return startTour({ guard })
  const first = COURSE.levels[0].lessons[0]
  course.startItem(first.id, (first.items.find((i) => i.params && i.params.watchFirst) || first.items[0]).id)   // the watch piece, not "Meet your fingers"
  return startTour({ guard })
}
$('replayTour').onclick = replayTour
$('replayTourAbout').onclick = replayTour
if (IS_IOS) $('replayTourAbout').classList.add('hidden')

/* ============================== boot ============================== */
// Phone header: the large title collapses into the 44px bar once the page has scrolled (body.scrolled; tokens.css does the rest).
function initHeaderCollapse() {
  const host = document.getElementById('screen')
  if (!host) return
  let on = false
  // A phone title floats above the scrolling page. Reserve its measured
  // height, including wrapped lines, and keep that space when it collapses.
  const titles = $('title').closest('.titles')
  new ResizeObserver(([entry]) => {
    if (!on && entry.contentRect.height && getComputedStyle(titles).position === 'absolute') {
      host.style.setProperty('--page-title-height', Math.ceil(entry.contentRect.height) + 'px')
    }
  }).observe(titles)
  host.addEventListener('scroll', (e) => {
    const t = e.target
    if (!t || !t.classList || !t.classList.contains('screen') || t.classList.contains('hidden')) return
    const next = t.scrollTop > 24
    if (next !== on) { on = next; document.body.classList.toggle('scrolled', on) }
  }, { capture: true, passive: true })
  new MutationObserver(() => {
    requestAnimationFrame(() => {
      const el = document.getElementById('screen-' + document.body.dataset.screen)
      on = !!el && el.scrollTop > 24
      document.body.classList.toggle('scrolled', on)
    })
  }).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] })
}

function boot() {
  const q = new URLSearchParams(location.search)
  if (IS_WIN || IS_NATIVE_HOST) applyWindowsPage()
  document.documentElement.classList.toggle('touch', TOUCH)
  initHeaderCollapse()
  if (IS_NATIVE_HOST) {
    // touch.css keys its phone/tablet rules on .android; the iPhone/iPad app shares them (and adds .ios for its own)
    document.documentElement.classList.add('android')
    $('aboutLicence').textContent = tr('Proprietary. Keylight is an independent project.')
    $('aboutProjectRow')?.remove()
    if (IS_IOS) { document.documentElement.classList.add('ios'); applyIOSPage(); tvInitIOS() }
    $('impLookup').checked = false; $('impLookup').disabled = true; $('impLookup').closest('label').classList.add('hidden')   // this build makes no network calls
    applyMobileExclusions()   // no camera, hand tracking, Airwave sensor or gesture input in the iPhone, iPad and Android apps, and About says what is left
    $('fingerSource').value = 'camera'
    // "your computer" reads wrong on a phone or tablet; the words keep their capitalisation at a sentence start
    for (const p of document.querySelectorAll('#deviceDialog p')) p.textContent = p.textContent.replace(/\b([Yy]our|[Tt]his) computer\b/g, '$1 device')
    $('exactHint').textContent = tr('Lights each key in its true colour from MIDI notes. Experimental: if the keys stop lighting, turn it off.')
    if ($('obOctaveHint')) $('obOctaveHint').textContent = tr('In the player, use − to move down an octave and + to move up.')
    // the shortcuts overlay is for a keyboard: it is offered once a real key has been pressed (a Bluetooth or USB keyboard)
    document.addEventListener('keydown', (e) => { if (e.code && e.key !== 'Unidentified' && e.key !== 'Process') document.documentElement.classList.add('has-keys') }, true)
    if (!IS_IOS) {
      $('aboutLine').textContent = tr('Piano lessons with falling notes, sheet music and glowing keys.')
      const mission = document.querySelector('.about-mission')
      if (mission) mission.textContent = mission.textContent.replace(/^Free, open-source piano/, 'Piano')
    }
  }
  staticLabels(document.body)()
  for (const side of ['left', 'right']) {
    document.querySelector('.hl-' + side + ' .hl-short').textContent = handAbbreviation(side)
  }
  wireUI()
  mountLanguageControls({
    busy: () => pageHeld() || songUpdates.size > 0 || window.keylightTakeBusy?.() || activeSongImport || songRecording || pendingRecording ||
      editingImportedNotes() || lyricsEditor.isOpen() || lyricsEditor.hasUnsavedChanges || midiLightBusy ||
      player?.active || jamUi?.state().playing || backupControls?.backup?.disabled || $('premiumRestore')?.disabled ||
      $('premiumDialog')?.open,
    save: (language, notation) => {
      if (!store.set('lumi.settings', { ...settings, language, notation })) return false
      Object.assign(settings, { language, notation })
      return true
    }
  })
  if (typeof ResizeObserver === 'function') {
    // Sheet only hides the canvas. Its score can still change size when the
    // safe area arrives, controls reflow or the hand hint wraps after rotation.
    const stageObserver = new ResizeObserver(() => { stageResizePending = true })
    stageObserver.observe(canvas.parentElement)
    stageObserver.observe($('sheetStrip'))
    stageObserver.observe($('sheetStrip').querySelector('.sheet-head'))
    // Keep a notice with a recovery action below a wrapping hand or view hint.
    new ResizeObserver(([entry]) => {
      const height = entry.target.offsetHeight
      if (height) document.body.style.setProperty('--hint-height', height + 'px')
    }).observe($('playHint'))
    document.body.classList.add('stage-follows')
  }
  playerLive = document.createElement('div')
  playerLive.className = 'sr-only'
  playerLive.setAttribute('aria-live', 'polite')
  playerLive.setAttribute('aria-atomic', 'true')
  document.body.append(playerLive)
  if (IS_IOS || IS_ANDROID) applyMobileInstrumentNames()
  playerHud = mountPlayerHud({ seekFraction: (x) => {
    if (!player || !song) return
    const r = $('progress').getBoundingClientRect(), from = player.sectionStart || 0
    const frac = Math.max(0, Math.min(1, (x - r.left) / Math.max(1, r.width)))
    player.seek(Math.max(from, Math.min(player.end, from + frac * (player.end - from)))); syncBacking()
  }, onFit: () => { if (viewMenuOpen()) placeViewMenu() } })   // the bar re-fit can move or hide #btnView under an open menu
  loopPanel = mountLoopPanel({
    $, player: () => player, song: () => song, hasRecording: () => !!song?.audio, why: loopPanelBlock,
    setRate: setFineSpeed, commit: commitLoop, say: status, go: playLoop, missed: missedBars
  })
  if (q.has('notation')) settings.sheet = q.get('notation') === '1'   // notation=1: for screenshots
  if ([...KB_SIZES, 48].includes(Number(q.get('keys')))) settings.kbKeysFor[kbLabel()] = Number(q.get('keys'))   // keys=49 or 48: the longer keyboards, for screenshots
  restoreKeysAt()
  applyKeyCount()
  fillKbPorts()
  const ob = $('onboarding')
  const skipOb = q.has('demo') || q.has('quiz') || q.has('screen') || q.has('tb') || q.has('importdemo') || q.has('freeplay') || q.has('selftest') || q.has('perf')
  // setup=welcome|pick|connect|ready (or 1..4) opens the setup at that step even once it is done (screenshots, support)
  if (q.has('setup')) openSetup(Number(q.get('setup')) || q.get('setup') || 'welcome')
  else if (ob && !store.get('lumi.onboarded', false) && !skipOb) {
    openSetup('welcome')
    // the first frame is the welcome: no fade-in over Home (closeSetup gives later opens their fade back)
    ob.style.setProperty('animation', 'none', 'important')
  }
  if (!setup.open && !skipOb && store.get('lumi.onboarded', false)) void showBetaNotice()
  // open the audio output now, so the first key you press doesn't wait for it
  initAudio()
  // instrument=<id> plays this run on that instrument (demo clips; the setting is left as it
  // is); exprdemo=1 needs one that answers pressure and bend, so it brings the cello
  const runInstrument = q.get('instrument') || (q.get('exprdemo') ? 'cello' : '')
  if (runInstrument) setInstrument(runInstrument)
  setOutput(settings.audioOutput || '')
  setVolume(settings.volume / 100)
  setBackingVolume(settings.backingVolume / 100)
  // nokb=1 (LUMI_NO_KEYBOARD=1, as scripts/record-clip.sh runs): no MIDI and no key lights,
  // so a test or clip run neither hears someone playing the keyboard nor takes its lights
  // and settings from the app they are playing in
  if (!q.has('nokb')) { if (!IS_NATIVE_HOST) initDaemon(); initMidi() }
  // Bluetooth keyboards (Android only): loaded on demand, so no other platform runs any of it
  if (IS_ANDROID && !q.has('nokb')) import('./android-ble.js').then(({ mountBle }) => mountBle({ host: { request: androidRequest, subscribe: androidEvents }, notify: (m) => status(m) }))
    .catch((e) => console.log('Bluetooth keyboard setup failed: ' + e.message))
  // Bluetooth keyboards on iOS are paired in the system sheet; the page only offers the button
  if (IS_IOS && !q.has('nokb')) import('./ios-ble.js').then(({ mountPairing }) => mountPairing({ host: { request: androidRequest }, notify: (m) => status(m) }))
    .catch((e) => console.log('Bluetooth pairing setup failed: ' + e.message))
  if (IS_NATIVE_HOST) document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { tvLink.resnapshot(true); return }
    pauseRecording(); stopBacking(); stopMidiLightTests()
    player?.pause(); releaseInputs(); clearNoteLights(); syncHudButtons()
  })
  renderLibrary()
  renderRecent()
  updateHome()
  loadImportedLibrary()
  requestAnimationFrame(frame)
  setInterval(pumpAudio, 25)
  if (q.get('demo')) {
    openLibrary(q.get('demo') + '.xml').then((opened) => {
      if (!opened || !player) return
      const pos = Number(q.get('pos') || 0)
      if (pos) player.seek(pos)
      if (q.get('mode')) setMode(q.get('mode'))
      if (q.get('view')) { settings.view = q.get('view'); player.setView(settings.view); applySheet(); syncHudButtons() }
      if (q.get('labels')) { settings.labels = q.get('labels'); player.setNoteLabels(settings.labels); syncHudButtons() }
      // hands=left|right|both: the hand to practise, as the Hands button sets it (not saved)
      if (['left', 'right', 'both'].includes(q.get('hands'))) { settings.hands = q.get('hands'); player.setHandFilter(settings.hands); syncHudButtons() }
      // speed=0.5|0.75|1 plays slower, as the speed track does (a demo clip's half-speed run)
      if (['0.5', '0.75', '1'].includes(q.get('speed'))) setSpeed(q.get('speed'))
      autoplayDemo(q)
      if (q.get('res')) {
        showResults({ overallAccuracy: 0.86, noteAccuracy: 0.86, rhythmAccuracy: 0.76, totalNotes: 42, totalNotesHit: 36, perfect: 24, good: 8, early: 2, late: 2, missed: 6, longestStreak: 11, starRating: 4, ...(q.get('res') === 'best' ? { newBest: true, bestBefore: 71 } : {}), ...demoContextBest(q.get('res')) })   // res=best: a new personal best (the keyboard sweep), for screenshots
      }
    })
  }
  if (q.get('freeplay') !== null && q.get('freeplay') !== undefined && q.has('freeplay')) {
    startFreeplay(Number(q.get('freeplay') || 0))
    // rec=<seconds> records the Playground too (scripts/record-clip.sh), starting autoplay
    // ms after load; fpdemo=1 plays a chord progression in it, so the take has the chord names;
    // exprdemo=1 presses into and wiggles a key (pressure, vibrato, a bend glide)
    const recSecs = Number(q.get('rec')) || 0
    if (recSecs > 0 || q.get('fpdemo') || q.get('exprdemo')) setTimeout(() => {
      if (!freeplay) return
      if (recSecs > 0 && beginTake('rec query')) setTimeout(() => endTake('rec ' + recSecs + ' s'), recSecs * 1000)
      if (q.get('fpdemo')) playFreeplayDemo()
      if (q.get('exprdemo')) playExpressionDemo()
    }, Math.max(400, Number(q.get('autoplay')) || 0))
  }
  if (q.get('style')) setLightStyle(q.get('style'), false)
  if (q.get('chip')) openSongsOn(q.get('chip'))
  const returnTo = languageReturn()
  if (q.get('screen')) showScreen(q.get('screen'))
  if (returnTo === 'settings' && !setup.open && !q.has('demo') && !q.has('selftest')) {
    showScreen('settings')
    requestAnimationFrame(() => { if (screen === 'settings') $('appLanguage').focus() })
  } else if (returnTo === 'welcome' && setup.open) {
    requestAnimationFrame(() => { if (setup.open) $('welcomeLanguage').focus() })
  }
  { const g = NOTE_GAMES.find((x) => x.id === q.get('quiz')); if (g) startQuiz(g) }   // quiz=<id>: a note game, for screenshots
  if (q.has('quizdemo')) setInterval(() => { if (quiz && !quiz.over) quizPress(quiz.q.pitch) }, 1000)   // quizdemo=1: it answers itself, for clips
  if (q.get('tb')) {
    tb.type = q.get('tb')
    tb.tonic = Number(q.get('tonic') || 0)
    tb.hand = q.get('hand') || 'both'
    renderToolbox()
  renderLessons()
  renderGames()
    if (q.get('start')) startExercise()
  }
  if (location.search.includes('selftest')) runSelfTest()
  if (q.has('perf')) runPerfProbe()
  // importdemo=1 adds a synthesised recording through the import sheet (Basic Pitch finds
  // its notes); importdemo=play then opens the song, at pos (4 s unless given), and takes
  // mode, autoplay and rec as demo= does, counted from when the song opens, since the
  // transcription takes a while (scripts/record-clip.sh). lookup=0 turns the sheet's online
  // cover and lyrics search off for the run, so the song is all the app's own work.
  if (q.get('importdemo')) {
    if (q.get('lookup') === '0') $('impLookup').checked = false
    const tune = [55, 60, 64, 60, 64, 62, 60, 57, 55, 55, 60, 64, 60, 64, 62, 67]
    synthTestRecording('Traditional - Amazing Grace.wav', tune).then((f) => handleImportFile(f)).then(() => {
      if (q.get('importdemo') === 'play' && importedRecord) {
        closeImportSheet()
        openImported(importedRecord.id).then((opened) => {
          if (!opened || !player) return
          player.seek(Number(q.get('pos') || 4))
          if (q.get('mode')) setMode(q.get('mode'))
          autoplayDemo(q)
        })
      }
    })
  }
  if (q.get('sheet')) openImportSheet()
}

/* ============================== scripted demo clips ============================== */
// autoplay=1 (or a delay in ms) starts the open song playing: used by scripts/record.sh.
// rec=<seconds> also records that much of it as a take, whatever the setting
// (scripts/record-clip.sh)
function autoplayDemo(q) {
  const recSecs = Number(q.get('rec')) || 0
  if (q.get('autoplay')) setTimeout(() => {
    if (!player || player.active) return
    if (recSecs > 0 && beginTake('rec query')) setTimeout(() => endTake('rec ' + recSecs + ' s'), recSecs * 1000)
    togglePlay()
    startDemoScripts(q)
  }, Math.max(400, Number(q.get('autoplay')) || 0))
}
// Demo-only (scripts/record-clip.sh), each inactive without its query. A take records the
// stage alone, so what they show must be in the notes themselves.
// waitdemo=<ms>: a stand-in player for Wait mode. Once the song has waited <ms> on the
// same keys it presses them (through handleNoteOn, as the keyboard would) and lets go
// ~200-250 ms later, so the take has the pause, the hit and its sound. It only presses
// what the song waits for, which the hand filter already narrows to the hand practised.
// viewcycle=<ms>: the next note view every <ms> (Cascade, Rainbow, Colornote, Classic).
// handcycle=<ms>: the next hand every <ms> (left, right, both), playing straight on.
function startDemoScripts(q) {
  const waitMs = Number(q.get('waitdemo')) || 0
  if (waitMs > 0) {
    let key = '', since = 0
    const offs = new Map()
    setInterval(() => {
      if (!player || !player.waiting || !player.needPitches.size) { key = ''; return }
      const need = [...player.needPitches].sort((a, b) => a - b)
      const now = performance.now()
      if (need.join(',') !== key) { key = need.join(','); since = now; return }
      if (now - since < waitMs) return
      key = ''
      for (const p of need) {
        if (offs.has(p)) { clearTimeout(offs.get(p)); handleNoteOff(p) }   // a repeat before its release
        handleNoteOn(p, 68 + Math.round(Math.random() * 20))
        offs.set(p, setTimeout(() => { offs.delete(p); handleNoteOff(p) }, 200 + Math.random() * 50))
      }
    }, 8)
  }
  const viewMs = Number(q.get('viewcycle')) || 0
  if (viewMs > 0) {
    let i = Math.max(0, NOTE_VIEWS.indexOf(settings.view))
    setInterval(() => {
      if (!player) return
      i = (i + 1) % NOTE_VIEWS.length
      settings.view = NOTE_VIEWS[i]; player.setView(settings.view); syncHudButtons()
    }, viewMs)
  }
  const handMs = Number(q.get('handcycle')) || 0
  if (handMs > 0) {
    const order = ['left', 'right', 'both']
    let i = Math.max(0, order.indexOf(player ? player.handFilter : settings.hands))
    setInterval(() => {
      if (!player) return
      i = (i + 1) % order.length
      const wasActive = player.active      // setHandFilter pauses: carry on playing
      settings.hands = order[i]; player.setHandFilter(settings.hands)
      if (wasActive) player.play({ quiet: true })
      pumpAudio(); syncHudButtons()
    }, handMs)
  }
}
// fpdemo=1: C, Am, F, G (a bass note under each, held ~1.2 s), then a C chord held under a
// little tune of its own notes (so the name stays C), played through handleNoteOn/Off so
// the Playground names each chord as it sounds.
function playFreeplayDemo() {
  const steps = [
    [0.3, [48, 55, 60, 64], 1.2], [1.6, [57, 60, 64, 69], 1.2], [2.9, [53, 57, 60, 65], 1.2], [4.2, [55, 59, 62, 67], 1.2],
    [5.5, [48, 52, 55], 3.2],
    [5.8, [67], 0.28], [6.15, [64], 0.28], [6.5, [60], 0.28], [6.85, [64], 0.28], [7.2, [67], 0.28], [7.55, [64, 67], 0.9]
  ]
  for (const [at, pitches, dur] of steps) {
    pitches.forEach((p, i) => {
      const t = at * 1000 + i * 14       // a hand lands a few ms apart, low to high
      setTimeout(() => { if (freeplay) handleNoteOn(p, 66 + Math.round(Math.random() * 22)) }, t)
      setTimeout(() => handleNoteOff(p), t + dur * 1000)
    })
  }
}

// exprdemo=1: what pressing into and wiggling a key does, sent through handleMidiMessage on
// a channel of the note's own, as the keyboard sends it in MPE mode. E4 swells with pressure,
// holds full pressure and lets go (~2.7 s; the rest and the full stretch each last at least a
// period of the cello's 1.6 Hz chorus beat there, so the swell stands clear of it); G4 sings
// with vibrato (pitch bend wiggled +/-0.4 semitone at 5.5 Hz, ~2.4 s), then glides up a tone
// and back (~1.5 s). Bend and pressure go back to rest at the end.
function playExpressionDemo() {
  const CH = 1
  if (!settings.expression) console.log('EXPRDEMO pitch bend and pressure are off in Settings: the notes will play flat')
  const send = (bytes) => { if (freeplay) handleMidiMessage(bytes) }
  const range = settings.bendRange || 12
  const bendMsg = (semis) => {
    const raw = Math.max(0, Math.min(16383, Math.round(8192 + (semis / range) * 8192)))
    return [0xE0 | CH, raw & 0x7f, raw >> 7]
  }
  const pressMsg = (v) => [0xD0 | CH, Math.max(0, Math.min(127, Math.round(v * 127)))]
  const ease = (u) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, u)))) / 2   // 0..1, smooth at both ends
  const VIB = { from: 3.35, cycles: 13, hz: 5.5, semis: 0.4 }
  VIB.to = VIB.from + VIB.cycles / VIB.hz                          // ends on a zero crossing
  const GLIDE = { from: VIB.to + 0.1, up: 0.55, hold: 0.4, down: 0.55, semis: 2 }
  const end2 = GLIDE.from + GLIDE.up + GLIDE.hold + GLIDE.down + 0.12
  // [start, end, pitch, velocity, pressure(t), bend(t)], t in seconds from the start
  const notes = [
    [0.3, 3.05, 64, 72, (t) => ease((t - 0.95) / 0.65) * (1 - ease((t - 2.3) / 0.65)), () => 0],
    [3.25, end2, 67, 80, (t) => 0.55 * ease((t - 3.25) / 0.25), (t) => {
      if (t >= VIB.from && t < VIB.to) {
        const depth = VIB.semis * ease((t - VIB.from) / 0.3) * ease((VIB.to - t) / 0.15)
        return depth * Math.sin(2 * Math.PI * VIB.hz * (t - VIB.from))
      }
      const g = t - GLIDE.from
      if (g < 0) return 0
      if (g < GLIDE.up) return GLIDE.semis * ease(g / GLIDE.up)
      if (g < GLIDE.up + GLIDE.hold) return GLIDE.semis
      return GLIDE.semis * (1 - ease((g - GLIDE.up - GLIDE.hold) / GLIDE.down))
    }]
  ]
  const t0 = performance.now()
  let on = null, lastP = -1, lastB = ''
  const tick = setInterval(() => {
    const t = (performance.now() - t0) / 1000
    const n = notes.find(([a, b]) => t >= a && t < b) || null
    if (n !== on) {
      if (on) send([0x80 | CH, on[2], 0])
      on = n
      if (n) {
        send(bendMsg(0)); send(pressMsg(0)); lastP = 0; lastB = bendMsg(0).join()
        send([0x90 | CH, n[2], n[3]])
      }
    }
    if (on) {
      const p = pressMsg(on[4](t)), b = bendMsg(on[5](t))
      if (p[1] !== lastP) { send(p); lastP = p[1] }
      if (b.join() !== lastB) { send(b); lastB = b.join() }
    }
    if (t >= end2 + 0.05) {
      clearInterval(tick)
      send(bendMsg(0)); send(pressMsg(0))
      setTimeout(() => console.log('EXPRDEMO done voices=' + activeVoiceCount() + ' held=' + held.size + ' bend=' + JSON.stringify(voiceState(CH, 67))), 600)
    }
  }, 8)
}

/* ============================== first-run setup ============================== */
// Welcome, how you play, connect (with the sound check and the lights), ready; then Lesson 1. setup-flow.js holds
// the pure parts (steps, Back, row and banner words). Every step after the welcome has Back and keeps the choices
// made. lumi.onboarded is only set at the end, so quitting halfway brings the setup back next time. The connect
// step also opens on its own (openConnect) from Settings and from 'keylight:open-connect' (ios-ble.js).
const setup = {
  open: false, step: 0, history: [], first: true, connectOnly: false, openedAt: 0, timer: 0, raf: 0,
  heard: null,        // the last note the keyboard sent on the connect step
  heardAt: 0,
  ranging: false,     // "Set key range": waiting for the far-left key, then the far-right one
  lowKey: null,       // ...the far-left key pressed
  wrongKey: null,     // ...or the key that was neither
  rangeDone: false,
  sidesDone: false,   // two keyboards on two links: which one is on the left
  pressOf: new Map(), // two keyboards: pitch -> the keyboard and note of its last press
  swept: false, sweepAt: 0,
  seen: new Set(), lastTick: 0, glow: new Array(14).fill(0),
  returnFocus: null,  // what had focus before the setup opened (Settings)
  level: '',          // the level step's answer, applied on Continue (Skip leaves settings alone)
  goal: 0             // ...and the optional daily goal (0: not chosen)
}
// Bluetooth keyboards on iOS (ios-ble.js, when the host has the new bridge): the live list and when Connect was tapped
const ble = { api: null, bluetooth: 'on', devices: [], since: new Map(), scanning: false }
let keyboardSelectionGeneration = 0
const keysRange = () => noteRange(kbBase(), kbBase() + kbKeys() - 1)
const setText = (el, text) => { if (el && el.textContent !== text) el.textContent = text }
const SETUP_CHECK = '<svg><use href="#i-check"/></svg>'
let connBanner = null   // conn-banner.js: lost / reconnecting / reconnected, app-wide (mounted in wireFirstRunUI)
let keyboardLinkUI = null

// What the keyboard is: keyboardInfo() (the topology reader) when it is there, else what the MIDI ports say
function setupKeyboardInfo() {
  if (typeof keyboardInfo === 'function') { try { const info = keyboardInfo(); if (info) return info } catch { /* fall through */ } }
  const on = !!(midiInput && midiInput.state !== 'disconnected')
  return { connected: on, family: on ? (KB_PORT.test(kbLabel()) || KB_MAKER.test(midiInput.name || '') ? 'roli' : isPartyPort(midiInput) ? 'partykeys' : 'midi') : null,
    name: on ? midiInput.name + (midiInput2 ? ' + ' + midiInput2.name : '') : '', keys: on ? kbKeys() : 0, blocks: midiInput2 ? 2 : 1, joined: false, lights: !!midiOutput, models: [], octave: null }
}

// step: a name from SETUP_STEPS, or (older links, ?setup=N) a number counted from 1
function openSetup(step = 'welcome', { connectOnly = false } = {}) {
  songRequests.cancel()
  const ob = $('onboarding')
  if (!ob) return
  const now = performance.now()
  const again = store.get('lumi.onboarded', false)
  const name = typeof step === 'number' ? (SETUP_STEPS[step - 1] || 'welcome') : SETUP_STEPS.includes(step) ? step : 'welcome'
  // the page behind must not react to keys played here ("play a key to test"): no tour, no menu, no playing or waiting song
  closeTour({ markDone: false, resume: false })   // first, so focus is back on a real control before it is remembered
  if (!setup.open) setup.returnFocus = document.activeElement
  if (viewMenuOpen()) closeViewMenu()
  if (player && player.active) { player.pause(); clearMidiLights(); stopBacking(); pauseRecording() }
  if (handGuideRun) endHandGuide('cancel')   // nothing floats over the setup
  if (jamUi) { try { jamUi.releaseNotes() } catch (_e) { /* already gone */ } }   // keys held in Jam must not keep sounding over the test
  ble.since.clear()   // a Connect tap from an earlier visit is not pending now
  Object.assign(setup, { open: true, openedAt: now, first: !again, connectOnly, history: [], level: normalizeExperience(settings.experience), goal: 0, heard: null, heardAt: 0, ranging: false, lowKey: null, wrongKey: null, rangeDone: false, sidesDone: false, swept: false, sweepAt: 0, seen: new Set(held), lastTick: now })
  ob.classList.remove('hidden')
  // a first run is left step by step; once it has been done, or from Settings, it can just be closed
  $('obClose').classList.toggle('hidden', !again && !connectOnly)
  $('obVolume').value = String(settings.volume)
  setText(ob.querySelector('.range-out[for="obVolume"]'), settings.volume + '%')
  $('app').inert = true
  connBanner?.suppress(true)
  clearInterval(setup.timer)
  setup.timer = setInterval(setupPoll, 500)
  cancelAnimationFrame(setup.raf)
  setup.raf = requestAnimationFrame(setupKeysTick)
  goSetupStep(name)
  if (STUDIO && name === 'welcome') setupIntro(true)      // the light runs as the welcome appears, every time it appears
  console.log('SETUP open step=' + SETUP_STEPS[setup.step] + (connectOnly ? ' (connect only)' : ''))
}
// iPhone/iPad (Illuminated Studio A5, v3 P9): as the welcome appears light runs along the keys once (under 1.0s, the CSS .intro rules in
// studio.css) and the three middle keys stay lit: that is the Keylight mark. A tap or reduced motion shows the mark at once.
let introTimer = 0
let introDone = () => {}
function setupIntro(first) {
  const ob = $('onboarding'), box = $('obKeys')
  introDone()
  box.dataset.mark = '1'
  markSetupKeys()
  const calm = prefersReducedMotion() || document.documentElement.classList.contains('reduce-motion') || document.documentElement.classList.contains('shot') || document.documentElement.classList.contains('fx-lite')
  ob.classList.remove('intro')
  if (!first || calm) return
  void box.offsetWidth
  ob.classList.add('intro')
  const done = () => { clearTimeout(introTimer); ob.classList.remove('intro'); ob.removeEventListener('pointerdown', done, true); introDone = () => {} }
  introDone = done
  ob.addEventListener('pointerdown', done, true)
  introTimer = setTimeout(done, 900)
}
// the three middle drawn keys: cobalt on the left half, amber on the right (the same split as the rail on Home)
function markSetupKeys() {
  const box = $('obKeys'), keys = box.children, n = keys.length
  for (const k of keys) k.classList.remove('mk-l', 'mk-r', 'hr')
  box.style.setProperty('--step', Math.min(30, Math.floor(500 / Math.max(1, n - 1))) + 'ms')   // the run always ends inside 900ms, 14 keys or 29
  if (n < 6) return
  const mid = Math.floor(n / 2)
  for (let i = mid; i < n; i++) keys[i].classList.add('hr')
  for (const i of [mid - 2, mid - 1, mid]) keys[i].classList.add(i < mid ? 'mk-l' : 'mk-r')
}
// Settings > Connect a Bluetooth keyboard, the "No keyboard" chip: the connect step on its own
const openConnect = () => openSetup('connect', { connectOnly: true })

function closeSetup({ resume = true } = {}) {
  introDone()
  setup.open = false
  keyboardLinkUI?.leaveSetup()
  clearTimeout(setup.pickTimer)
  clearInterval(setup.timer)
  cancelAnimationFrame(setup.raf)
  bleScanning(false)
  $('onboarding').classList.add('hidden')
  $('onboarding').style.removeProperty('animation')
  $('app').inert = false
  connBanner?.suppress(false)
  const back = setup.returnFocus
  setup.returnFocus = null
  if (back && back.isConnected && back !== document.body) back.focus({ preventScroll: true })
  if (resume) homeLight?.resume()     // a first run's launch sweep waits until the setup is out of the way; a rail the setup covered repaints (finishSetup resumes it itself, once it knows Home stays)
}

// go: true or 'lesson' (the course's first lesson), 'level' (the placement test), 'songs', or false (Home)
async function finishSetup(go) {
  const first = !store.get('lumi.onboarded', false)
  if (setup.first) applySetupLevel()   // the level answer waits until the end, so Back + Skip can still undo it
  store.set('lumi.onboarded', true)
  closeSetup({ resume: false })
  console.log('SETUP done keyboard=' + (settings.kbChoice || 'none') + ' level=' + (settings.experience || 'none') + ' heard=' + (setup.heard != null) + ' sides=' + setup.sidesDone + ' range=' + setup.rangeDone)
  const betaNotice = showBetaNotice()
  if (betaNotice) await betaNotice
  if (go === true || go === 'lesson') course.openStep()   // the course's first lesson
  else if (go === 'level') course.findMyLevel()
  else if (go === 'songs') { showScreen('search', { tab: true }); window.dispatchEvent(new Event('keylight:first-run-complete')) }
  else { showScreen('home'); homeLight?.resume(); status(first ? tr('Welcome to Keylight. Pick a lesson or a song to start') : tr('Pick a lesson or a song to start')); window.dispatchEvent(new Event('keylight:first-run-complete')) }
}

// The level step's answer: the defaults it implies (setup-flow.js experienceDefaults) and the daily goal.
// Settings > Your level does the same later.
function applyExperience(experience) {
  const patch = experienceDefaults(experience)
  if (!patch.experience) return false
  Object.assign(settings, patch)
  saveSettings()
  if (player) { player.setNoteLabels(settings.labels); if (player.mode !== 'PRACTISE') player.setRate(settings.rate) }
  syncHudButtons()
  syncLevelSettings()
  dismissExperienceCard()
  course.refreshExperience()
  return true
}
function applySetupLevel() {
  if (setup.level) applyExperience(setup.level)
  if (setup.goal) { settings.goalMin = cleanGoal(setup.goal); saveSettings(); $('goalMin').value = String(settings.goalMin); updateGoal() }
  console.log('SETUP level=' + (setup.level || 'skipped') + ' goal=' + (setup.goal || 'unchanged'))
}
// Settings > Practice: Your level and Hand placement
function syncLevelSettings() {
  const lv = $('experienceSel'), hg = $('handGuideSel')
  if (lv) lv.value = normalizeExperience(settings.experience)
  if (hg) hg.value = ['auto', 'always', 'off'].includes(settings.handGuide) ? settings.handGuide : 'off'
}

// step: a name (or an index into SETUP_STEPS, for the self-tests). back: going back pops the history instead of adding to it.
function goSetupStep(step, { back = false } = {}) {
  clearTimeout(setup.pickTimer)
  if (typeof step === 'number') step = SETUP_STEPS[step]
  if (!SETUP_STEPS.includes(step)) step = 'pick'
  setup.step = SETUP_STEPS.indexOf(step)
  setup.history = back ? backStep(setup.history) : pushStep(setup.history, step)
  if (setup.history.at(-1) !== step) setup.history = pushStep(setup.history, step)
  if (step === 'connect') { setup.ranging = false; setup.lowKey = null; setup.wrongKey = null; setup.swept = false }
  bleScanning(step === 'connect')
  renderSetup()
  const card = $('onboarding').querySelector('.ob-card')
  card.classList.remove('enter', 'back')
  void card.offsetWidth
  card.classList.add('enter')
  card.classList.toggle('back', back)
  $('onboarding').scrollTop = 0
  $('onboarding').querySelector('.ob-side').scrollTop = 0
  $('obStepTitle').focus({ preventScroll: true })
}
const setupPlan = () => planFor(settings.kbChoice, { first: setup.first, connectOnly: setup.connectOnly })
const setupNext = () => {
  const step = SETUP_STEPS[setup.step]
  if (setup.connectOnly) return closeSetup()   // "Done"
  if (step === 'ready') return finishSetup(setupReady().go)
  if (step === 'pick' && normalizeChoice(settings.kbChoice) === 'screen' && !setup.first) return closeSetup()   // from Settings: back there (a first run asks the level next)
  const next = nextStep(setupPlan(), step)
  if (!next) return finishSetup(step === 'level' ? setupReady().go : true)
  haptic('light')
  goSetupStep(next)
}
// Back: the step you came from (choices are kept in settings)
function setupBack() {
  if (!canGoBack(setup.history)) return
  haptic('light')
  goSetupStep(backStep(setup.history).at(-1), { back: true })
}
// The quiet link under the main button: "Play on screen" on the welcome, "Play on screen for now" while connecting, "Go to Home" when ready
const setupSkip = () => {
  const step = SETUP_STEPS[setup.step]
  if (setup.connectOnly) return closeSetup()
  if (step === 'welcome') { chooseKeyboard('screen'); return finishSetup(false) }
  if (step === 'ready') return finishSetup(false)
  if (!setup.first) return closeSetup()   // from Settings: back where you were
  if (step === 'connect') { haptic('light'); return goSetupStep('level') }   // the first lesson works with the on-screen keys; the keyboard choice is kept for later
  if (step === 'level') {
    setup.level = ''; setup.goal = 0
    dismissExperienceCard()
    const next = nextStep(setupPlan(), 'level')
    return next ? goSetupStep(next) : finishSetup(true)
  }
  finishSetup(false)
}
// "Find my level" on the last screen (Know a little)
const setupAlt = () => {
  const view = setupReady()
  if (view.altGo) finishSetup(view.altGo)
}
// The last screen follows the answer on this first run (not applied yet), else the saved one
const setupReady = () => readyView(setup.first ? setup.level : settings.experience)

// Twice a second: keyboards come and go while the setup is open, a Connect tap times out, and the lights sweep once connected
function setupPoll() {
  if (!setup.open) return
  renderSetup()
  if (SETUP_STEPS[setup.step] === 'connect' && !setup.swept && setupKeyboardInfo().connected) {
    const lights = setupLightsState()
    if (lights === 'on' || lights === 'midi') { setup.swept = true; sweepSetupLights() }
  }
}

// The light style's own sweep (drawStylePreview) runs along the keys, and along the drawn ones
function sweepSetupLights() {
  const lights = setupLightsState()
  if (lights === 'party') { runPartyLightTest(); return }   // only when asked ("Show the lights again"): never on connect
  if (lights !== 'on' && lights !== 'midi') return
  if (lights === 'midi') midiLightSweep()
  setup.sweepAt = performance.now()
  stylePreviewAt = setup.sweepAt
  const keys = $('obKeys')
  keys.classList.remove('sweep')
  void keys.offsetWidth
  keys.classList.add('sweep')
}

function setupLightsState() {
  if (framesDrive()) return 'on'
  // a key-light keyboard: lit by SysEx through the party controller, never swept on connect (no automatic Note Ons or frames)
  if (partyBound()) return partyUsable() ? 'party' : partyLights && partyStatus.state === 'starting' ? 'checking' : 'no-light-port'
  if (pageLights.pending || pageLights.probing) return 'checking'
  // No light service for this keyboard: it lights keys from MIDI notes ('midi'), once
  // its MIDI output is found ('no-output' until then; 'checking' while MIDI starts)
  if (noteLightsOnly()) return hasNoteLightPort() ? 'midi' : midiInput ? 'no-light-port' : !midi && performance.now() - setup.openedAt < 3000 ? 'checking' : 'no-output'
  return daemonState === 'no-device' ? 'no-device' : daemonState === 'checking' ? 'checking' : 'off'
}

// New presses, read each frame from held and letGoAt (handleNoteOn / handleNoteOff keep
// them), so a tap shorter than a frame still counts. The drawn keys light under your fingers.
function setupKeysTick() {
  if (!setup.open) return
  setup.raf = requestAnimationFrame(setupKeysTick)
  const now = performance.now()
  const fresh = [...held].filter((p) => !setup.seen.has(p))
  for (const [p, t] of letGoAt) if (t > setup.lastTick && !setup.seen.has(p) && !held.has(p)) fresh.push(p)
  setup.seen = new Set(held)
  setup.lastTick = now
  for (const p of fresh) onSetupKey(p)
  for (const p of held) { const i = drawnKeyIndex(p); if (i >= 0) setup.glow[i] = now + 60 }
  for (const p of fresh) { const i = drawnKeyIndex(p); if (i >= 0) setup.glow[i] = Math.max(setup.glow[i], now + 200) }
  const keys = $('obKeys').children
  for (let i = 0; i < keys.length; i++) {
    const on = setup.glow[i] > now
    if (keys[i].classList.contains('down') !== on) keys[i].classList.toggle('down', on)
  }
}
// Which of the drawn white keys a note lands on (a black key lights the white key below it)
function drawnKeyIndex(pitch) {
  const base = kbBase()
  if (pitch < base || pitch >= base + kbKeys()) return -1
  return Math.max(0, countWhiteKeys(base, pitch - base + 1) - 1)
}

function countWhiteKeys(base, keys) {
  let whites = 0
  for (let p = base; p < base + keys; p++) if (![1, 3, 6, 8, 10].includes((p % 12 + 12) % 12)) whites++
  return whites
}

// A key on the connect step: shown by name (the sound check), then used for "which is on the left" or the key range
function onSetupKey(pitch) {
  if (SETUP_STEPS[setup.step] !== 'connect') return
  if (setup.heard == null) console.log('SETUP heard ' + noteName(pitch))
  setup.heard = pitch
  setup.heardAt = performance.now()
  if (midiInput2 && !setup.sidesDone) onPairSetupKey(pitch)
  else if (setup.ranging && !setup.rangeDone) onRangeKey(pitch)
  renderSetup()
}

// "Set key range": the far-left key, then the far-right one. A ROLI or LUMI keyboard's far-left key is a C and the
// far-right one 23 keys above it (48 on the 49-key ROLI Piano, 47 on two joined); another keyboard can start anywhere.
function onRangeKey(pitch) {
  // 47 apart on a port named for the 24-key keyboards: two joined, unless the light service counts one
  const joinable = KB_PORT.test(kbLabel()) && !(daemon && daemon.ready && daemon.count < 2)
  const generic = normalizeChoice(settings.kbChoice) === 'midi'
  const r = generic ? readGenericEndKeys(setup.lowKey, pitch)
    : readEndKeys(setup.lowKey, pitch, kbBase(), joinable ? KB_JOINED_SIZES : KB_SIZES)
  if (r.done) {
    const shift = setup.lowKey - kbBase()
    if (generic) {
      settings.kbKeysFor[kbLabel()] = r.keys
      settings.kbBaseFor[kbLabel()] = setup.lowKey
      restoreKeysAt()
      if (player) player.setWindowStart(setup.lowKey)
      saveSettings()
      applyKeyCount()
    } else {
      learnKeyCount(r.keys)     // may move the window to fit a loaded song, so the shift comes after
      const litShift = setup.lowKey - kbBase()
      if (litShift) recalibrate(litShift, 'setup: end keys ' + setup.lowKey + ' and ' + pitch)
    }
    rememberKeysAt()
    setup.rangeDone = true
    setup.ranging = false
    console.log('SETUP end keys ' + setup.lowKey + ' and ' + pitch + ': keys play ' + keysRange() + (shift ? ' (was off by ' + shift + ')' : ''))
  } else { setup.lowKey = r.low; setup.wrongKey = r.wrong ?? null }
}

// Two keyboards on two links (not snapped together): one press on the left keyboard says which is which.
// Where each one's keys are is followed from what it plays (pairMessage), so no end keys are needed.
function onPairSetupKey(pitch) {
  const press = setup.pressOf.get(pitch)
  if (!press) return
  const left = press.slot
  pair.side[left] = 0
  pair.side[1 - left] = 1
  savePair()
  queuePageLights()      // the row's frame splits by the new sides
  setup.sidesDone = true
  console.log('SETUP two keyboards: left is port ' + (left + 1) + ', from ' + pair.low[left] + '; right from ' + pair.low[1 - left])
}

// The key range's two presses. The far-left key is always a C and the far-right one
// is 23 keys above it (48 on the 49-key ROLI Piano, 47 on two keyboards joined together). Only
// the pair pins the range down: one press of a C can't tell the bottom C from the middle one.
// When done, keys is how many the keyboard has and shift is how far `base` (the range the app
// assumed, kbBase) was off.
function readEndKeys(low, pitch, base, sizes = KB_SIZES) {
  const keys = low == null ? 0 : pitch - low + 1
  if (sizes.includes(keys)) return { done: true, shift: low - base, keys }
  if ((((pitch - base) % 12) + 12) % 12 === 0) return { low: pitch }
  return { low: null, wrong: pitch }
}

// ---------- Bluetooth (iOS) ----------
function bleScanning(on) {
  on = !!(on && ble.api && setup.open)
  if (on === ble.scanning) return
  ble.scanning = on
  try { ble.api.bleScan(on) } catch (e) { console.log('BLE scan ' + (e && e.message)) }
}
function wireBle() {
  if (!IS_IOS) return
  return import('./ios-ble.js').then((mod) => {
    if (typeof mod.onBle !== 'function' || typeof mod.bleAvailable !== 'function' || !mod.bleAvailable()) return
    ble.api = mod
    mod.onBle((ev) => {
      if (!ev) return
      if (ev.type === 'state') ble.bluetooth = ev.bluetooth || 'on'
      if (ev.type === 'devices') {
        ble.devices = Array.isArray(ev.devices) ? ev.devices : []
        // a Connect tap is settled once the keyboard is connected (or the system took over reconnecting it); a tap on a
        // lost keyboard keeps its spinner or its "Try again" through the scan updates that keep arriving
        for (const d of ble.devices) if (d.state === 'connected' || d.state === 'reconnecting') ble.since.delete(d.id)
        // a known keyboard coming back on its own: the banner says so (the MIDI port then reports the rest)
        const back = ble.devices.find((d) => d.state === 'reconnecting')
        if (back && !midiInput) connBanner?.update({ connected: false, reconnecting: true, name: back.name })
        else if (!back && !midiInput && connBanner?.state.reconnecting && !ble.devices.some((d) => d.state === 'connected')) connBanner.update({ connected: false, reconnecting: false })   // that attempt ended
      }
      renderSetup()
    })
    if (setup.open && SETUP_STEPS[setup.step] === 'connect') bleScanning(true)
  }).catch((e) => console.log('BLE not available: ' + (e && e.message)))
}
function bleConnectTo(id) {
  if (!ble.api) return
  const generation = ++keyboardSelectionGeneration
  // connecting a PartyKeys by hand means it is the keyboard you want lit, even with a LUMI still switched on
  const dev = ble.devices.find((d) => d.id === id)
  const party = !!dev && isPartyPort({ name: dev.name })
  const pickedHere = () => {
    if (generation !== keyboardSelectionGeneration) return
    if (party === (normalizeChoice(settings.kbChoice) === 'partykeys')) return
    if (party) settings.kbChoice = 'partykeys'
    else if (normalizeChoice(settings.kbChoice) === 'partykeys' && /lumi|piano m|roli/i.test(dev?.name || '')) settings.kbChoice = 'roli'
    else return
    saveSettings(); syncKeyboardChoice(); if (midi) bindMidiPorts()
  }
  const started = performance.now()
  ble.since.set(id, started)
  haptic('light')
  // only this attempt may end its own spinner (an older one can still answer after "Try again")
  const failed = () => { if (ble.since.get(id) === started) ble.since.set(id, -1) }   // -1: this attempt failed (rowView)
  Promise.resolve().then(() => ble.api.bleConnect(id)).then((ok) => { if (ok === false) failed(); else pickedHere() }).catch(failed).finally(renderSetup)
  renderSetup()
}
// Flash one keyboard's lights (worker B's identifyKeyboard), for two that look the same
function identify(which) {
  if (typeof identifyKeyboard === 'function') { try { identifyKeyboard(which); haptic('light') } catch (e) { console.log('identify ' + (e && e.message)) } }
}

// "Keyboard not listed?": the device-support wizard where it exists (also on iPhone/iPad, where it mails or shares the report).
// Without a wizard the details go on the clipboard first, for a mail the person writes.
function keyboardNotListed(e) {
  const wizard = $('deviceDialog') && document.querySelector('[data-device-support]')
  if (wizard) { e.preventDefault(); wizard.click(); return }
  const info = setupKeyboardInfo()
  const query = new URLSearchParams(location.search)
  const details = supportDetails({ name: info.name || (midiInput && midiInput.name) || '', keys: info.keys || 0, platform: IS_IOS ? (Math.min(window.screen.width, window.screen.height) >= 700 ? 'iPad' : 'iPhone') : IS_ANDROID ? 'Android' : IS_WIN ? 'Windows' : 'Mac', version: query.get('appVersion') || '' })
  copyText(details).then(() => status(tr('Your keyboard details are copied. Paste them into the email.'))).catch(() => {})
}

// ---------- the screen ----------
// The device list: Bluetooth keyboards (iOS bridge) and the MIDI ports Keylight can see, each with its state
function setupDeviceRows() {
  const now = performance.now()
  const rows = []
  const live = (p) => p && p.state !== 'disconnected'
  const ports = keyboardPorts()
  const inUse = [midiInput, midiInput2].filter(live)
  // A connected Bluetooth keyboard also shows up as a MIDI port, under its raw name ("LUMI Keys BLOCK" for "LUMI Keys 1"):
  // pair each one with such a port, in order, so it is listed once and Identify reaches its slot
  // same rule as BleNaming.sameKeyboard (Swift): either cleaned name contains the other, so "LUMI Keys 1" matches "LUMI Keys BLOCK"
  const kbName = (n) => String(n || '').replace(/[\x00-\x1f\x7f]/g, ' ').trim().replace(/\s+bluetooth$/i, '').replace(/\s+block$/i, '').trim().toLowerCase()
  // A Bluetooth row may only claim a CoreMIDI port that is Bluetooth itself (iOS and Android say so): a USB port
  // with a similar name is a different keyboard. Desktop Web MIDI has no transport, so it is taken on the name.
  const blePort = (p) => !p.transport || p.transport === 'ble'
  const sameKb = (a, b) => {
    const x = kbName(a), y = kbName(b)
    const ok = (m, n) => !!m && !!n && m !== 'bluetooth keyboard' && n !== 'bluetooth keyboard' && (m.includes(n) || n.includes(m))
    return ok(x, y) || ok(x, y.replace(/\s+\d+$/, ''))   // "LUMI Keys 1" also matches "LUMI Keys BLOCK Bluetooth"
  }
  const taken = new Set()
  if (ble.api) {
    const devs = sortDevices(ble.devices)
    const several = inUse.length > 1 || devs.filter((d) => d.state === 'connected').length > 1   // also one Bluetooth + one USB
    for (const d of devs) {
      let port = null
      if (d.state === 'connected') { port = ports.find((p) => !taken.has(p) && blePort(p) && sameKb(p.name, d.name)) || null; if (port) taken.add(port) }
      const slot = port ? inUse.indexOf(port) : -1
      rows.push({ key: 'b:' + d.id, name: d.name || tr('Bluetooth keyboard'), view: rowView(d, { since: ble.since.get(d.id) ?? 0, now, several }), act: { connect: d.id, identify: slot >= 0 ? String(slot) : d.id } })
    }
  }
  // MIDI ports (USB everywhere; Bluetooth on Mac): the ones in use are connected, the others can be chosen
  for (const p of ports) {
    if (taken.has(p)) continue
    const slot = inUse.indexOf(p)
    const chooseLights = slot === 0 && canChooseLights()
    const view = slot >= 0 ? { status: tr('Connected'), tone: 'ok', busy: false, action: inUse.length > 1 ? 'identify' : null, button: inUse.length > 1 ? tr('Identify') : '' }
      : { status: tr('Found'), tone: 'idle', busy: false, action: 'use', button: tr('Use this') }
    if (chooseLights) { view.action = 'use'; view.button = tr('Enable key lights') }
    rows.push({ key: 'm:' + p.id, name: p.name || tr('MIDI keyboard'), view, act: { use: p.name, identify: String(slot) } })
  }
  return rows
}

function renderDeviceRows(rows, info) {
  const keys = keysText(info)
  const html = rows.map((r) => {
    const status = r.view.tone === 'ok' && keys && rows.filter((x) => x.view.tone === 'ok').length === 1 ? tr('Connected{0}{1}', dot(), keys) : r.view.status
    const btn = !r.view.action ? '' : '<button type="button" class="mini-btn' + (r.view.action === 'connect' || r.view.action === 'use' ? ' go' : '') + '" data-' + r.view.action + '="' + escapeHtml(r.act[r.view.action]) + '">' + r.view.button + '</button>'
    return '<li class="ob-dev" data-tone="' + r.view.tone + '"><span class="ob-dot" aria-hidden="true"></span><span class="ob-dev-text"><b>' + escapeHtml(r.name) + '</b><small>' + escapeHtml(status) + '</small></span>' + btn + '</li>'
  }).join('')
  const list = $('obDevices')
  if (list.dataset.html !== html) { list.dataset.html = html; list.innerHTML = html }
}

// The current step's text, panel and buttons, from the live state. Safe to call any time (fillKbPorts and
// 'keylight:midi' call it while the setup is closed).
function renderSetup() {
  if (!setup.open) return
  keyboardLinkUI?.render()
  const step = SETUP_STEPS[setup.step]
  const ob = $('onboarding')
  if (ob.dataset.step !== step) ob.dataset.step = step
  const choice = normalizeChoice(settings.kbChoice)
  const info = setupKeyboardInfo()
  const kb = info.connected ? 'on' : midiOpening || (!midi && performance.now() - setup.openedAt < 3000) ? 'checking' : 'off'
  const lights = setupLightsState()
  const canLight = lights === 'on' || lights === 'midi' || lights === 'party'
  $('obMidiRetry').classList.toggle('hidden', !(step === 'connect' && (midiOpenFailure || (midiOutputFailure && !framesDrive()) || midiAccessFailed || (partyBound() && partyStatus.state === 'error'))))
  let v
  if (step === 'welcome') {
    v = { title: STUDIO ? tr('Learn piano with light') : tr('Learn piano with light.'), copy: tr('Follow falling notes on a lit keyboard, any MIDI keyboard, or your screen.'), next: tr('Get started'), skip: tr('Play on screen') }
  } else if (step === 'pick') {
    v = { title: tr('How will you play?'), copy: tr('You can change this any time in Settings.'), next: null, skip: null }
    renderPick()
  } else if (step === 'connect') {
    const twoApart = !!midiInput2
    const copy = connectCopy(choice || 'midi', { ios: IS_IOS })
    // Bluetooth says connected a moment before its MIDI port appears: that already counts as connected here
    const bleOn = ble.api ? ble.devices.find((d) => d.state === 'connected') : null
    const linked = info.connected || !!bleOn
    v = linked
      ? { title: tr('You’re connected'), copy: tr('{0}. Play a key to test.', [info.connected ? info.name || (midiInput && midiInput.name) : ble.devices.filter((d) => d.state === 'connected').map((d) => d.name).join(' and '), info.connected ? keysText(info) : ''].filter(Boolean).join(', ')) }
      : { title: copy.title, copy: copy.copy }
    v.next = linked ? (setup.connectOnly ? tr('Done') : tr('Continue')) : null
    v.skip = setup.connectOnly || linked ? null : tr('Play on screen for now')
    // the message line: a failed open, several inputs, the key range, the two keyboards
    const lightProblem = lightFallbackMessage()
    v.check = midiOpening ? ['wait', tr('Connecting…')] : midiOpenFailure || midiAccessFailed ? ['warn', midiConnectionStatus()]
      : kbAsk && !info.connected ? ['warn', tr('Several keyboards found. Tap Use this next to yours.')]
      : setup.ranging ? (setup.wrongKey != null ? ['warn', tr('That was {0}. Start with the key at the far left', noteName(setup.wrongKey))]
        : setup.lowKey == null ? ['wait', tr('Press the key at the far left')] : ['wait', tr('Now press the key at the far right')])
      : setup.rangeDone ? ['ok', tr('Got it: your keys play {0}', keysRange())]
      : twoApart && setup.sidesDone ? ['ok', tr('Got it. Left and right are set.')]
      : lightProblem ? ['warn', lightProblem]
      : lights === 'party' && info.connected ? ['ok', partyStateText()] : null
    // searching, or the Bluetooth radio is off
    const bt = ble.api ? ble.bluetooth : 'on'
    const search = $('obSearch')
    search.classList.toggle('hidden', linked || !!midiOpenFailure || midiAccessFailed)
    const [b, small] = bt === 'off' ? [tr('Bluetooth is off'), tr('Turn it on in Control Center or Settings.')]
      : bt === 'unauthorized' ? [tr('Keylight can’t use Bluetooth'), tr('Allow it in Settings, Keylight, Bluetooth.')]
      : choice === 'partykeys' ? [tr('Looking for keyboards…'), IS_IOS ? tr('Keep it close and switched on.') : tr('Plug it in, or hold the power button for 3 seconds and keep it close.')]
      : kb === 'checking' ? [tr('Looking for keyboards…'), tr('Keep it close and switched on.')]
      : [tr('Looking for keyboards…'), IS_IOS ? tr('Keep it close and switched on.') : tr('Plug it in, or keep it close and switched on.')]
    setText(search.querySelector('b'), b)
    setText(search.querySelector('small'), small)
    renderDeviceRows(setupDeviceRows(), info)
    // connected: what you played, the volume and a test note
    $('obLive').classList.toggle('hidden', !info.connected)
    setText($('obNoteName'), setup.heard != null ? noteName(setup.heard) : '–')
    $('obNoteChip').classList.toggle('hit', setup.heard != null && performance.now() - setup.heardAt < 600)
    $('obPairSide').classList.toggle('hidden', !(twoApart && !setup.sidesDone))
    $('obLightsHint').classList.toggle('hidden', !(info.connected && canLight && choice !== 'midi'))
    $('obSwapLights').classList.toggle('hidden', !(info.connected && twoApart && canLight && canSwapLights()))   // two separate keyboards only
    $('obRangeBox').classList.toggle('hidden', !(info.connected && choice === 'midi' && !twoApart))
    setText($('obRange'), setup.ranging ? tr('Cancel') : setup.rangeDone ? tr('Set key range again') : tr('Set key range'))
    setText($('obRangeText'), setup.ranging ? '' : tr('Keys play {0}', keysRange()))
    // On iOS, MIDI pairing and the sound output are independent.
    $('obScanAgain').classList.toggle('hidden', !IS_IOS || !ble.api || bt !== 'on')
    $('obBluetoothSettings').classList.toggle('hidden', !IS_IOS || bt !== 'unauthorized')
    $('obTipAudio').classList.toggle('hidden', !IS_IOS)
    $('obTrySound').classList.toggle('hidden', !IS_IOS || info.connected)
    $('obTipBt').classList.toggle('hidden', !IS_IOS && choice !== 'roli')
    $('obTipTwo').classList.toggle('hidden', choice === 'midi' || choice === 'partykeys' || partyBound())
    $('obInstall')?.classList.toggle('hidden', !(choice !== 'midi' && choice !== 'partykeys' && !partyBound() && lights !== 'checking' && (BUNDLED_DAEMON ? svcState === 'failed' : lights === 'off')))
    if (BUNDLED_DAEMON && svcState === 'failed') {
      setText($('obInstallIntro'), tr('The key lights could not start in this copy of Keylight ({0}), so the keys light from MIDI notes instead.', svcReason || tr('the light service stopped')))
      setText($('obInstallSummary'), tr('Advanced: install the light service by hand'))
    }
    // Bluetooth headphones are the usual cause of a long output delay
    const ac = audioContext()
    const out = ac ? ac.outputLatency || 0 : 0
    $('obLatency').classList.toggle('hidden', !(info.connected && out > 0.05))
    if (out > 0.05) setText($('obLatency'), tr('Your speakers or headphones add about {0} ms of delay. Wired headphones keep you in time.', Math.round(out * 1000)))
  } else if (step === 'level') {
    renderLevel()
    // on-screen keys end here: the buttons are the last screen's, once there is an answer
    const last = !nextStep(setupPlan(), 'level')
    const ready = readyView(setup.level)
    v = { title: tr('How much piano have you played?'), copy: tr('You can change your level in Settings.'),
      next: setup.level ? (last ? ready.next : tr('Continue')) : null, alt: last && setup.level ? ready.alt : null, skip: tr('Skip') }
  } else {
    renderSetupSummary(info, lights)
    const ready = setupReady()
    v = { title: ready.title, copy: ready.copy, next: ready.next, alt: ready.alt, skip: ready.skip }
  }
  setText($('obStepTitle'), v.title)
  setText($('obStepCopy'), v.copy)
  const chk = $('obCheck')
  chk.classList.toggle('hidden', !v.check)
  if (v.check) {
    if (chk.dataset.state !== v.check[0]) chk.dataset.state = v.check[0]
    setText($('obCheckText'), v.check[1])
  }
  for (const p of ob.querySelectorAll('.ob-panel')) p.classList.toggle('hidden', p.dataset.panel !== step)
  // the port list stays for anything that still reads it; the device rows replace it on screen
  $('obPortRow').classList.add('hidden')
  // Back on every step after the welcome; the progress dots for the steps this run has
  // the dots count pick, connect and ready (a keyboard run) so the picker shows how far there is to go
  const plan = setupPlan().includes('connect') || step === 'pick' ? planFor('roli', { first: setup.first }) : setupPlan()
  const back = $('obBack')
  back.hidden = step === 'welcome' || !canGoBack(setup.history)   // the first step of a run from Settings closes with the X
  const at = plan.indexOf(step)
  for (const li of ob.querySelectorAll('#obSteps li')) {
    const i = plan.indexOf(li.dataset.for)
    li.classList.toggle('hidden', i === -1 || setup.connectOnly || step === 'welcome')
    li.classList.toggle('on', li.dataset.for === step)
    li.classList.toggle('done', i !== -1 && i < at)
  }
  const next = $('obNext'), skip = $('obSkip')
  next.classList.toggle('hidden', !v.next)
  if (v.next) setText(next, v.next)
  next.disabled = false
  skip.classList.toggle('hidden', !v.skip)
  if (v.skip) setText(skip, v.skip)
  const alt = $('obAlt')
  alt.classList.toggle('hidden', !v.alt)
  if (v.alt) setText(alt, v.alt)
  // the drawn keyboard marks the end key to press next
  const keys = $('obKeys').children
  const guide = step === 'connect' && setup.ranging && kb === 'on' ? (setup.lowKey == null ? 0 : keys.length - 1) : -1
  for (let i = 0; i < keys.length; i++) if (keys[i].classList.contains('guide') !== (i === guide)) keys[i].classList.toggle('guide', i === guide)
}

// The picker (#obPick): one card per way to play. Choosing applies it at once (Settings > Number of keys does the same) and moves on.
// the sale line switches by date (partykeys.js)
function syncPartyKeysOffer() { for (const p of document.querySelectorAll('[data-partykeys-offer]')) p.textContent = partyKeysOffer() }
function renderPick() {
  if (typeof syncPartyKeysOffer === 'function') syncPartyKeysOffer()   // typeof: a test runs this function on its own
  const list = $('obPick')
  if (!list) return
  const chosen = normalizeChoice(settings.kbChoice)
  const html = listProfiles(false, { touch: IS_IOS }).map((p) => `<button type="button" role="radio" class="kb-opt" data-kb="${p.id}" aria-checked="${p.id === chosen}"><span class="kb-glyph">${glyphSVG(p.glyph)}</span><span class="kb-text"><b>${p.name}</b><small>${p.sub}</small></span><svg class="kb-go" aria-hidden="true"><use href="#i-chevron"/></svg></button>`).join('')
  if (list.dataset.html !== html) { list.dataset.html = html; list.innerHTML = html }
  $('obPartyKeys')?.classList.toggle('hidden', !showPartyKeysInPicker(settings))   // optional shop row: always offered here (partykeys.js)
}
// The level step (#obLevel): three cards; the answer waits for Continue. The daily goal chips are optional.
function renderLevel() {
  const list = $('obLevel')
  if (!list) return
  // Keep the focused radio mounted while the selection and next step change.
  if (!list.childElementCount) {
    list.innerHTML = EXPERIENCES.map((e, i) => `<button type="button" role="radio" class="kb-opt" data-level="${e.id}"><span class="kb-glyph"><b>${i + 1}</b></span><span class="kb-text"><b>${escapeHtml(e.name)}</b><small>${escapeHtml(e.sub)}</small></span><svg class="kb-go" aria-hidden="true"><use href="#i-chevron"/></svg></button>`).join('')
  }
  for (const [group, field] of [[list, 'level'], [$('obGoal'), 'goal']]) {
    const buttons = [...group.querySelectorAll('[role="radio"]')]
    const selected = buttons.find(b => b.dataset[field] === String(setup[field]))
    for (const b of buttons) {
      const checked = String(b === selected)
      if (b.getAttribute('aria-checked') !== checked) b.setAttribute('aria-checked', checked)
      const stop = b === (selected || buttons[0]) ? 0 : -1
      if (b.tabIndex !== stop) b.tabIndex = stop
    }
  }
}
function chooseKeyboard(id) {
  const p = profileById(id)
  if (!p) return
  keyboardSelectionGeneration++
  settings.kbChoice = p.id
  if (p.keys != null && !$('kbKeys').disabled) {
    $('kbKeys').value = String(p.keys)
    $('kbKeys').onchange({ target: $('kbKeys') })    // exactly what choosing it in Settings does
  }
  saveSettings()
  haptic('select')
  syncKeyboardChoice()
  if (midi) bindMidiPorts()    // the picked keyboard outranks another one that is also connected (pickPorts prefer)
  console.log('SETUP keyboard=' + p.id + ' keys=' + (p.keys == null ? 'unchanged' : p.keys || 'automatic'))
  if (setup.open) renderSetup()
}
// Settings > Your keyboard shows what is connected (model and keys), or the choice made
function syncKeyboardChoice() {
  if (typeof keyboardLinkUI !== 'undefined') keyboardLinkUI?.render()
  const p = profileById(settings.kbChoice)
  const info = typeof keyboardInfo === 'function' ? keyboardInfo() : null
  const live = info && info.connected ? [info.name, keysText(info)].filter(Boolean).join(', ') : ''
  setText($('kbChoiceValue'), live || (p ? p.name : tr('Not chosen yet')))
  const noLights = settings.kbChoice === 'screen' || settings.kbChoice === 'midi' || settings.kbChoice === 'other'
  const hideLights = noLights && !midiOutput && !midiOutput2 && !daemon?.ready && !(typeof genericLightsVisible === 'function' && genericLightsVisible())
  $('setLights').classList.toggle('hidden', hideLights)
  document.querySelector('#settingsJump [data-jump="setLights"]').classList.toggle('hidden', hideLights)
}

// Ready: a row of chips for what was set up
function renderSetupSummary(info, lights) {
  const choice = normalizeChoice(settings.kbChoice)
  const on = info.connected
  const rows = [
    [on || choice === 'screen', on ? info.name || tr('Keyboard') : choice === 'screen' ? tr('On-screen keys') : tr('No keyboard yet')],
    on && keysText(info) ? [true, keysText(info)] : null,
    profileById(choice)?.lights || (on && (lights === 'on' || lights === 'midi' || lights === 'party')) ? [on && (lights === 'on' || lights === 'midi' || lights === 'party'), on && (lights === 'on' || lights === 'midi' || lights === 'party') ? tr('Lights on') : tr('Lights when connected')] : null,
    [settings.volume > 0, settings.volume > 0 ? tr('Sound on') : tr('Sound muted')]
  ].filter(Boolean)
  const html = rows.map(([ok, text]) => `<li data-state="${ok ? 'ok' : 'skip'}"><span class="ob-mark">${SETUP_CHECK}</span><span>${escapeHtml(text)}</span></li>`).join('')
  const list = $('obSummary')
  if (list.dataset.html !== html) { list.dataset.html = html; list.innerHTML = html }
}

function wireFirstRunUI() {
  // octave − / +: the player HUD and Settings, plus Z / X in the player
  $('btnOctDown').onclick = () => shiftOctave(-1)
  $('btnOctUp').onclick = () => shiftOctave(1)
  $('setOctDown').onclick = () => shiftOctave(-1)
  $('setOctUp').onclick = () => shiftOctave(1)
  document.addEventListener('keydown', onOctaveKey)
  syncOctaveUI()
  // setup
  $('runSetup').onclick = () => openSetup('pick')
  $('kbChoose').onclick = () => openSetup('pick')
  // ios-ble.js falls back to Apple's sheet unless the event is taken: say it is (cancel + ack)
  window.addEventListener('keylight:open-connect', (e) => { e.preventDefault(); e.detail?.ack?.(); openConnect() })
  for (const b of document.querySelectorAll('[data-partykeys-open]')) b.onclick = () => openExternal(PARTYKEYS_URL)
  syncPartyKeysOffer()
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncPartyKeysOffer() })   // an app left open past the sale
  $('obPick').addEventListener('click', (e) => {
    const b = e.target.closest('[data-kb]')
    if (!b) return
    chooseKeyboard(b.dataset.kb)
    // a tap is the answer: move on once the card has shown it is picked
    clearTimeout(setup.pickTimer)
    setup.pickTimer = setTimeout(() => { if (setup.open && SETUP_STEPS[setup.step] === 'pick') setupNext() }, 200)
  })
  syncKeyboardChoice()
  $('obLevel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-level]')
    if (!b) return
    setup.level = normalizeExperience(b.dataset.level)
    haptic('select')
    renderSetup()
  })
  $('obGoal').addEventListener('click', (e) => {
    const b = e.target.closest('[data-goal]')
    if (!b) return
    const g = Number(b.dataset.goal)
    setup.goal = GOAL_CHOICES.includes(g) && setup.goal !== g ? g : 0
    haptic('select')
    renderSetup()
  })
  $('obAlt').onclick = setupAlt
  $('obNext').onclick = setupNext
  $('obSkip').onclick = setupSkip
  $('obBack').onclick = setupBack
  $('obClose').onclick = closeSetup
  $('obVolume').oninput = (e) => {
    settings.volume = Number(e.target.value); saveSettings(); setVolume(settings.volume / 100)
    $('volume').value = e.target.value
    setText($('onboarding').querySelector('.range-out[for="obVolume"]'), settings.volume + '%')
    renderSetup()
  }
  $('obTestNote').onclick = () => { initAudio(); noteOn(72, 96, 0); setTimeout(() => noteOff(72, 0), 450) }
  $('obLightsAgain').onclick = () => sweepSetupLights()
  $('obSwapLights').onclick = () => { swapLights(); sweepSetupLights() }
  $('obRange').onclick = () => { Object.assign(setup, { ranging: !setup.ranging, lowKey: null, wrongKey: null, rangeDone: false }); renderSetup() }
  $('obScanAgain').onclick = () => {
    if (!IS_IOS || !setup.open || SETUP_STEPS[setup.step] !== 'connect') return
    bleScanning(false)
    bleScanning(true)
    $('obTrouble').open = false
    $('obSearch').scrollIntoView?.({ block: 'nearest' })
    status(tr('Scanning for Bluetooth keyboards…'))
  }
  $('obBluetoothSettings').onclick = () => {
    if (IS_IOS) void androidRequest('recordOpenSettings').catch(() => status(tr('Allow Bluetooth in Settings, then return to Keylight.')))
  }
  $('obTrySound').onclick = $('obTestNote').onclick
  $('iosSoundTest').onclick = $('obTestNote').onclick
  $('obNotListed').onclick = keyboardNotListed
  $('obDevices').addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.connect != null) bleConnectTo(b.dataset.connect)
    else if (b.dataset.identify != null) identify(/^\d$/.test(b.dataset.identify) ? Number(b.dataset.identify) : b.dataset.identify)
    else if (b.dataset.use != null) { settings.kbPort = b.dataset.use; saveSettings(); bindMidiPorts(); fillKbPorts(); haptic('light') }
  })
  $('swapLights').onclick = () => { swapLights(); runLightTest() }
  if ($('obCopy')) $('obCopy').onclick = async () => {   // not in the iPhone/iPad page
    try { await copyText($('obCode').textContent); status(tr('Copied: paste it into Terminal')) } catch { status(tr('Select the two lines and copy them with ⌘C')) }
  }
  for (const id of ['kbPort', 'obKbPort']) $(id).onchange = (e) => { settings.kbPort = e.target.value; saveSettings(); bindMidiPorts(); fillKbPorts() }
  $('kbRetry').onclick = $('obMidiRetry').onclick = retryMidiOpen
  $('kbKeys').onchange = (e) => {
    const keys = Number(e.target.value)
    if (keys) settings.kbKeysFor[kbLabel()] = keys
    else delete settings.kbKeysFor[kbLabel()]
    if (!player) rememberKeysAt()     // going long: the keys are where the app last followed them
    saveSettings()
    applyKeyCount()
  }
  document.addEventListener('keydown', onSetupKeydown)
  // the engine announces keyboard connection changes; the poll above covers older builds
  window.addEventListener('keylight:midi', (e) => {
    renderSetup()
    const d = e.detail || {}
    if (!midiOpening) connBanner?.update({ connected: !!d.connected, name: setupKeyboardInfo().name || d.name || '' })
  }, true)
  // the keyboard model changing (a second block snapped on or off, keyboardInfo in app.js)
  window.addEventListener('keylight:keyboard', () => { syncKeyboardChoice(); renderSetup() })
  connBanner = mountConnBanner()
}

// In the setup, Return takes the step's main button (focus sits on the step title, where Return does nothing),
// and Escape goes back (or closes a run from Settings).
function onSetupKeydown(e) {
  if (!setup.open || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
  if (e.key === 'Tab') return trapSheetTab($('onboarding'), e)
  const t = e.target
  const group = t.closest?.('#obLevel, #obGoal, #obPick')
  if (group && t.matches('[role="radio"]') && ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
    e.preventDefault()
    const buttons = [...group.querySelectorAll('[role="radio"]')]
    const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1
    const next = e.key === 'Home' ? buttons[0] : e.key === 'End' ? buttons.at(-1)
      : buttons[(buttons.indexOf(t) + delta + buttons.length) % buttons.length]
    next.focus()
    // The keyboard picker advances on activation. Let people explore it first.
    if (group.id !== 'obPick' && next.getAttribute('aria-checked') !== 'true') next.click()
    return
  }
  if (e.repeat) return
  if (e.key === 'Escape') {
    if (canGoBack(setup.history)) { e.preventDefault(); setupBack() }
    else if (setup.connectOnly || store.get('lumi.onboarded', false)) { e.preventDefault(); closeSetup() }
    return
  }
  if (e.key !== 'Enter' || (t && t.closest && t.closest('button, input, select, textarea, a'))) return
  const next = $('obNext')
  if (!next.disabled && !next.classList.contains('hidden')) { e.preventDefault(); setupNext() }
}

// Z / X move the keys an octave in the player (the main keydown handler has Space, 1-3 and Esc)
// shown again: the next frame now, not after the idle wait
document.addEventListener('visibilitychange', () => {
  if (document.hidden || idleFrameTimer == null) return
  clearTimeout(idleFrameTimer)
  idleFrameTimer = null
  requestAnimationFrame(frame)
})

function onOctaveKey(e) {
  if (screen !== 'play' || setup.open || document.querySelector('dialog[open]') || e.repeat || e.metaKey || e.ctrlKey || e.altKey ||
    e.isComposing || e.defaultPrevented || playerHud?.menuOpen()) return
  const t = e.target
  if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
  if (!$('results').classList.contains('hidden') || viewMenuOpen() || loopPanel?.modal()) return
  const k = (e.key || '').toLowerCase()
  if (k !== 'z' && k !== 'x') return
  e.preventDefault()
  shiftOctave(k === 'z' ? -1 : 1)
}

// "Sound delay" in Settings: the browser buffer plus what the output device adds
function showAudioLatency() {
  const el = $('audioLatency')
  if (!el) return
  const l = latencyInfo()
  el.textContent = l.output
    ? Math.round((l.base + l.output) * 1000) + ' ms (' + (l.base * 1000).toFixed(1) + tr(' buffer + ') + Math.round(l.output * 1000) + tr(' output)')
    : tr('Not set')
}

// Settings > Appearance and accessibility: vibration feedback (iPhone/iPad) and the text size slider; the Settings search; haptics on taps
function syncLargeText() {
  const root = document.documentElement
  const userScale = Number(root.style.getPropertyValue('--ts-user')) || 1
  const hostScale = Number(root.style.getPropertyValue('--ts-host')) || 1
  const large = userScale * hostScale >= 1.3
  if (root.classList.contains('ts-large') !== large) root.classList.toggle('ts-large', large)
  queueResultsFit()
}

function applyTextScale() {
  const v = Math.max(0.9, Math.min(1.4, Number(settings.textScale) || 1))
  document.documentElement.style.setProperty('--ts-user', String(v))
  syncLargeText()
}
function wireFeelSettings() {
  setHapticsEnabled(settings.haptics !== false)
  $('hapticsToggle').checked = settings.haptics !== false
  $('hapticsToggle').onchange = (e) => { settings.haptics = e.target.checked; saveSettings(); setHapticsEnabled(settings.haptics); if (settings.haptics) haptic('select') }
  const ts = $('textScale')
  ts.value = String(Math.round((Number(settings.textScale) || 1) * 100))
  ts.oninput = () => { settings.textScale = Number(ts.value) / 100; applyTextScale() }
  ts.onchange = () => { settings.textScale = Number(ts.value) / 100; saveSettings(); applyTextScale() }
  applyTextScale()
  if (IS_IOS) new MutationObserver(syncLargeText).observe(document.documentElement, { attributeFilter: ['style', 'class'] })
  const rm = $('reduceMotion')
  const applyMotion = () => document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion === 'on')
  rm.value = settings.reduceMotion === 'on' ? 'on' : 'system'
  rm.onchange = () => { settings.reduceMotion = rm.value; saveSettings(); applyMotion() }
  applyMotion()
  if (!IS_NATIVE_HOST && !IS_WIN) {
    keyboardLinkUI = mountKeyboardLink({
      api: globalThis.keylightNative?.keyboardLink, document,
      selected: () => normalizeChoice(settings.kbChoice) === 'partykeys',
      inSetup: () => setup.open && SETUP_STEPS[setup.step] === 'connect',
      canListen: () => !!midi && !midiAccessFailed,
      getPorts: () => ({
        online: !!midi && [...midi.inputs.values(), ...midi.outputs.values()].some(p => p.state !== 'disconnected' && isPartyPort(p)),
        playing: !!midiInput && midiInput.state !== 'disconnected' && isPartyPort(midiInput)
      })
    })
  }
  mountSettingsSearch(document)
  // a tap for choosing: tabs, chips, segments, switches and pickers. Never for falling notes or MIDI keys.
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('#nav button, .chips button, .chip-btn, .kl-seg button, .seg button, .level-chips button, button.primary, .kb-opt') : null
    // no tap while recording: the host plays stop feedback only after the microphone is closed
    if (!t || t.disabled || t.classList.contains('kb-opt') || t.id === 'impRecordStop') return
    haptic(t.matches('button.primary') ? 'light' : 'select')
  }, true)
  document.addEventListener('change', (e) => {
    const t = e.target
    if (t && t.closest && t.closest('#screen-settings') && (t.type === 'checkbox' || t.tagName === 'SELECT') && t.id !== 'hapticsToggle') haptic('select')
  }, true)
}

function wireUI() {
  $('homeExperienceChoices').innerHTML = EXPERIENCES.map((e) => `<button class="ghost" type="button" data-level="${e.id}"><b>${escapeHtml(e.name)}</b><small>${escapeHtml(e.sub)}</small><svg class="hx-ch" aria-hidden="true"><use href="#i-chevron"/></svg></button>`).join('')
  $('homeExperienceChoices').onclick = (e) => {
    const choice = e.target.closest('[data-level]')
    if (choice && applyExperience(choice.dataset.level)) $('continuePlay').focus()
  }
  $('homeExperienceDismiss').onclick = () => { dismissExperienceCard(); $('continuePlay').focus() }
  wireKeysUI()
  performanceControls = mountPerformanceControls(status)
  backupControls = mountBackupControls($('backupControls'), { listSongs: listImported, saveSongs: saveImportedBatch, storage: localStorage, notice: status, onRestored: reloadAfterSave })
  mountReminders({ settings, save: saveSettings, notice: status })   // daily practice reminder, iPhone/iPad only
  // a paid library piece opened from a placement exam plays for free, but it cannot be copied into
  // the library as an imported song: the editor is where that copy is saved, so it opens the paywall
  $('editSong').onclick = async () => {
    if (editorBlocked()) { void openPaywall(); return }
    cancelSongGuide()
    guided.close(); player?.pause(); endTake('editing notes')
    try { await rollEditor.open() } catch (error) {
      if (error?.message === LIBRARY_READ_ERROR) return   // readSongStorage already showed recovery steps
      recordDiagnosticFailure('Player', 'Open note editor', error)
      status(tr('Couldn’t open this song'))
    }
  }
  // the same editor opens over the player: More, where the button is, closes first
  $('editSong').addEventListener('click', () => playerHud.closeMore(), true)
  $('btnParts').onclick = async () => {
    if (!canChooseParts()) return
    const current = song
    playerHud.closeMore()
    player?.pause()
    const rec = await getImported(current.importedId).catch(() => null)
    if (rec && song === current) { endTake('choosing parts'); partsDialog.open(rec, 'player') }
  }
  $('impParts').onclick = () => { if (importedRecord) partsDialog.open(importedRecord) }
  $('btnEditLyrics').onclick = () => {
    if (!canEditLyrics()) return
    playerHud.closeMore()
    void lyricsEditor.open(song)
  }
  const onScreenKeys = () => keyboardGeometry && keyboardGeometry.keys[0]?.pitch === player?.windowStart ? keyboardGeometry.keys : null
  let airKeys = null
  const airwaveKeys = () => {
    if (!midiInput || midiInput.state === 'disconnected') return null
    const base = kbBase(), n = kbKeys()
    if (airKeys?.[0]?.pitch !== base || airKeys.length !== n) airKeys = physicalKeys(base, n)
    return airKeys
  }
  const appQuery = new URLSearchParams(location.search)
  const version = appQuery.get('appVersion') || tr('development checkout')
  const build = appQuery.get('appBuild')
  const displayVersion = build ? `${version} (${build})` : version
  airSource = mountAirwaveSource({ settings, save: saveSettings, getKeys: airwaveKeys, notice: status,
    keyboardId: () => midiInput ? JSON.stringify([midiInput.id, midiInput2?.id, midiRowInput?.id]) : null,
    inSettings: () => screen === 'settings', noteName,
    platform: IS_ANDROID ? 'Android' : IS_IOS ? 'iOS' : IS_WIN ? 'Windows' : 'Mac',
    version: displayVersion,
    airwaveMidi: () => performanceControls?.airwaveState() })
  cameraCoach = mountCameraCoach({ settings, save: saveSettings, getTracker: () => (airSource.selected() ? airSource.tracker : tracker),
    getKeys: () => airSource.selected() ? airwaveKeys() : onScreenKeys(), getKeyCount: kbKeys, sourceName: () => (airSource.selected() ? tr('Airwave sensor') : tr('camera')) })
  const bugDialog = $('bugDialog')
  const composer = mountBugReport(bugDialog, {
    tr,
    platform: IS_ANDROID ? 'Android' : IS_IOS ? 'iOS' : IS_WIN ? 'Windows' : 'Mac',
    version: displayVersion,
    getDetails: () => ({
      inputs: midi?.inputs?.size ?? 0, outputs: midi?.outputs?.size ?? 0,
      keyboards: [midiInput, midiInput2].filter(Boolean).length, sampleRate: latencyInfo()?.sampleRate
    }),
    copy: copyText, open: openExternalAsync,
    save: IS_IOS ? async (blob, name) => (await import('./ios-export.js')).exportBlob(blob, name) : downloadFile,
    share: IS_IOS
  })
  $('openBugReport').onclick = () => {
    composer.reset()
    if (!bugDialog.open) bugDialog.showModal()
    bugDialog.scrollTop = 0
  }
  bugDialog.addEventListener('keydown', (event) => event.stopPropagation())
  bugDialog.addEventListener('close', () => $('openBugReport').focus({ preventScroll: true }))
  if (!IS_NATIVE_HOST) $('communityLabel').textContent = tr('Discord community')
  $('openCommunity').onclick = async () => {
    const url = 'https://keylightpiano.app/community'
    $('helpStatus').textContent = await openExternalAsync(url) ? '' : tr('Open {0} in your browser.', url)
  }
  $('contactSupport').onclick = async () => {
    const mail = 'mailto:support@keylightpiano.app?subject=Keylight%20support&body=Hello%20Keylight%2C%0A%0A'
    $('helpStatus').textContent = await openExternalAsync(mail)
      ? tr('If your email app didn’t open, write to support@keylightpiano.app.')
      : tr('No email app opened. Write to support@keylightpiano.app.')
  }
  mountDiagnostics(() => ({
    version: displayVersion,
    platform: IS_ANDROID ? 'Android' : IS_IOS ? 'iOS' : IS_WIN ? 'Windows' : 'Mac',
    midiAvailable: !!midi,
    midiStatus: midiConnectionStatus(),
    inputs: midi ? [...midi.inputs.values()] : [], outputs: midi ? [...midi.outputs.values()] : [],
    keyboard: midiInput?.name, keyboard2: midiInput2?.name,
    range: keysRange(), lightOutput: midiOutput?.name || (midiLightPortNow ? midiLightPortNow.name : undefined),
    lights: { transport: diagTransport(), state: daemonIssue() || genericLightsStatus() || lightFallbackMessage() || (partyBound() ? partyStateText() : '') || daemonState, boards: daemon?.count || 0 },
    audio: latencyInfo(), camera: { running: cameraOn(), calibrated: !!tracker?.calib },
    failures: [...diagnosticFailures], ...performanceControls.describe()
  }), { share: IS_IOS, getNativeLog: IS_IOS ? tvNativeLog : null })
  {
    const query = new URLSearchParams(location.search)
    const fake = query.has('devicefake')     // a stand-in keyboard, for screenshots and the self-test
    deviceSupport = mountDeviceSupport({
      fake, getMidi: () => fakeSupportMidi || (fake ? (fakeSupportMidi = fakeMidiAccess()) : midi),
      platform: IS_ANDROID ? 'Android' : IS_IOS ? 'iOS' : IS_WIN ? 'Windows' : 'Mac', version: query.get('appVersion') || tr('development checkout'),
      usbProbe: () => (fakeSupportMidi ? fakeUsb() : usbProbe()),
      boundInputs: () => [midiInput, midiInput2],
      appKeys: () => kbKeys(),
      lightRoute: () => (pageDrives() ? tr('full colour (in app)') : framesDrive() ? tr('full colour frames') : partyBound() ? (partyUsable() ? tr('key lights ({0})', partyDiagnostics().profile) : tr('none')) : hasNoteLightPort() ? tr('MIDI notes') : midiLightPortNow ? tr('MIDI key lights ({0})', settings.midiLightMode) : tr('none')),
      keyLights: () => (partyBound() ? partyDiagnostics() : null),
      lightsNote: () => (partyBound() && !partyUsable() ? lightFallbackMessage() || partyStateText() : ''),
      canTestLights: () => hasNoteLightPort() || framesDrive() || partyUsable() || !!midiLightPortNow,
      lightsBusy: () => !!$('testLights').disabled || midiLightBusy,
      // the guided light probe: never a Note On to a key-light keyboard (it would be heard as a key press)
      probeBlocked: (port) => (isPartyOut(port) || ownedMidiLightPorts().includes(port) ? tr('Keylight already lights this keyboard itself. Use Light the keys above.') : ''),
      runLightProbe: (port, probeId, holdMs) => runMidiProbe(port, probeId, holdMs),
      cancelMidiProbe: () => cancelMidiProbe(),
      applyMidiLights: (mode, portId) => applyMidiLights(mode, portId),
      testLights: () => runLightTest(),
      cancelLights: () => cancelLightTest(),
      copy: (text) => copyText(text),
      openLink: (url) => openExternal(url),
      openLinkAsync: (url) => openExternalAsync(url),   // the mail flow waits for the real answer
      ios: IS_IOS,
      // iPhone/iPad: the report leaves through the share sheet (renderer/ios-export.js, HostTools.swift)
      share: IS_IOS ? (text) => import('./ios-export.js').then(({ exportBlob }) => exportBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'keylight-device-report.txt')) : null
    })
    window.keylightDeviceSupport = fake || query.has('selftest') ? deviceSupport : undefined
  }
  mountStageTouch()
  if (STUDIO) moveSettingsFooters(document, { trailingOnly: !IS_IOS })   // the help text that ends a group sits under its inset group on every platform that wears the Studio look; on desktop, help between rows stays by its row
  if (IS_IOS) {
    document.querySelector('#topbar .top-actions').append($('openImport'))
    document.querySelector('#onboarding .ob-rain')?.remove()      // P9: no ghost strip of falling notes behind the welcome (the desktop keeps its own)
    buildSongsHeader()
    $('openImport').setAttribute('aria-label', tr('Add a song'))
    mountSheetDrag({ closeImport: closeImportSheet, closeFilters: () => closeFilterSheet(true), closeMore: () => $('hudMoreClose').click() })
  } else if (IS_ANDROID) {
    // Keep Add after Filter in tab order as the two rows fold into one.
    $('openFilters').after($('openImport'))
    $('search').placeholder = tr('Search')
  }
  for (const b of document.querySelectorAll('#nav button')) b.onclick = () => showScreen(b.dataset.screen, { tab: true })
  $('back').onclick = () => {
    const exerciseBack = IS_IOS && screen === 'exercise' && $('screen-exercise').querySelector('.cr-back')
    if (exerciseBack) exerciseBack.click()
    else nav.back()
  }
  $('playHintReset').onclick = resetPlayHint
  $('playHintDismiss').onclick = () => { playHintDismissed = $('playHintText').textContent; syncPlayHint() }
  $('openSettings').onclick = () => showScreen('settings')
  for (const b of document.querySelectorAll('#speedTrack button')) b.onclick = () => setSpeed(b.dataset.speed)
  $('btnWatch').onclick = toggleWatch
  for (const c of document.querySelectorAll('#searchChips [data-chip]')) c.onclick = () => { songRequests.cancel(); searchChip = c.dataset.chip; renderLibrary() }
  for (const c of document.querySelectorAll('#songToggles [data-toggle]')) c.onclick = () => toggleSongs(c.dataset.toggle)
  $('sortBtn').onclick = () => {
    songRequests.cancel()
    const modes = Object.keys(SORT_LABELS)
    sortMode = modes[(modes.indexOf(sortMode) + 1) % modes.length]
    store.set(SORT_KEY, sortMode)
    renderLibrary()
  }
  $('accompanyToggle').checked = settings.accompany !== false
  $('accompanyToggle').onchange = (e) => { settings.accompany = e.target.checked; saveSettings(); if (player) player.epoch++; status(settings.accompany ? tr('The app plays the other hand for you') : tr('Only your own playing sounds')) }
  $('btnPlay').onclick = togglePlay
  $('btnRestart').onclick = () => restartSong()
  $('btnMetro').onclick = () => toggleSetting('metronome')
  $('btnLabels').onclick = cycleLabels
  $('btnHands').onclick = cycleHands
  $('btnView').onclick = toggleViewMenu
  $('btnLoop').onclick = toggleLoop
  $('btnRetryRecent').onclick = () => { retryRecent() }
  // Overlays and the hand guide can close without a transport change.
  $('hudMore').addEventListener('click', syncRetryButton)
  $('selCountIn').onchange = (e) => { settings.countIn = Number(e.target.value); saveSettings(); if (player) player.setCountIn(settings.countIn) }
  for (const t of document.querySelectorAll('[data-go]')) t.onclick = () => tileAction(t.dataset.go)
  $('search').oninput = (e) => { songRequests.cancel(); searchTerm = e.target.value.trim().toLowerCase(); renderLibrary() }
  $('retryLibrary').onclick = async () => {
    const btn = $('retryLibrary')
    if (btn.getAttribute('aria-busy') === 'true') return
    songRequests.cancel()
    btn.setAttribute('aria-busy', 'true')
    try { await loadImportedLibrary() }
    finally { btn.removeAttribute('aria-busy') }
    if (!libraryReadFailed && screen === 'search' && (document.activeElement === btn || document.activeElement === document.body)) focusSearchChip()
  }
  // playground scale picker
  $('fpRoot').innerHTML = NOTE_PCS.map(noteNames.symbol).map((n, i) => `<option value="${i}">${n}</option>`).join('')
  $('fpScale').innerHTML = SCALES.map(([n], i) => `<option value="${i}">${n}</option>`).join('')
  $('fpRoot').onchange = (e) => { freeRoot = Number(e.target.value); syncFreeplayBar() }
  $('fpScale').onchange = (e) => { freeScaleIdx = Number(e.target.value); syncFreeplayBar() }
  // hand tracking
  $('camMirror').checked = !!settings.camMirror
  $('camMirror').onchange = (e) => { settings.camMirror = e.target.checked; saveSettings(); if (tracker) tracker.mirror = settings.camMirror }
  $('camSelect').onchange = (e) => { settings.camId = e.target.value; saveSettings(); if (cameraOn()) startCamera() }
  $('camToggle').onclick = () => (cameraOn() ? stopCamera() : startCamera())
  $('camAuto').onclick = autoCalibrate
  $('camManual').onclick = () => { if (!cameraOn()) { status(tr('Start the camera first')); return } camPicking = 'a'; camStatus(tr('Click the centre of the leftmost key in the picture')) }
  $('camSetupCanvas').onclick = (e) => {
    if (!camPicking || !tracker) return
    const r = e.target.getBoundingClientRect()
    let x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    if (tracker.mirror) x = 1 - x
    if (camPicking === 'a') { tracker._pickA = { x, y }; camPicking = 'b'; camStatus(tr('Now click the centre of the rightmost key')) }
    else {
      tracker.calib = { a: tracker._pickA, b: { x, y } }
      settings.camCalib = tracker.calib; saveSettings(); camPicking = null
      camStatus(tr('Tracking. Keys set.'))
    }
  }
  $('btnCamera').onclick = () => {
    if (!cameraOn()) { showScreen('settings'); status(tr('Start the camera here, then find the keys')); return }
    $('camPip').classList.toggle('hidden')
  }
  refreshCameraList()
  $('openImport').onclick = openImportSheet
  onEntitlementChange(() => {
    renderLibrary()
    updateHome()
    if (screen === 'course') course.render()
  })
  mountPremium()
  wireComposerMenu()
  wireLibraryChrome()
  mountInfoDialogs({
    version: displayVersion,
    restoreFocus: () => restoreScreenFocus({ screen }, false, true),
    songCount: LIBRARY.length, mutopiaCount: MUTOPIA_SONGS.length,
    canOpen: () => $('results').classList.contains('hidden') && !setup.open && !viewMenuOpen(),
    openPrivacy: IS_NATIVE_HOST ? () => openExternalAsync('https://keylightpiano.app/privacy') : null,
    licencesBundled: IS_NATIVE_HOST   // the notices ship inside the iPhone, iPad and Android apps, one level above the page
  })
  for (const host of [$('searchEmpty'), $('bestList'), $('recentList')]) host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-empty]')
    if (!b) return
    if (b.dataset.empty === 'add') openImportSheet()
    else if (b.dataset.empty === 'clear') {
      if (b.dataset.reset === 'search') clearSearch()
      else { clearFilters(); focusSearchChip() }
    } else if (b.dataset.empty === 'matches') {
      songRequests.cancel()
      searchChip = b.dataset.match
      renderLibrary()
      focusSearchChip()
    }
    else if (b.dataset.empty === 'recent') { openSongsOn('songs'); showScreen('search') }
    else { searchTerm = ''; $('search').value = ''; searchChip = 'lessons'; showScreen('search') }
  })
  for (const b of document.querySelectorAll('#settingsJump [data-jump]')) b.onclick = () => jumpSettings(b.dataset.jump)
  $('daemonRetry').onclick = retryDaemon
  $('importClose').onclick = closeImportSheet
  $('impCancel').onclick = closeImportSheet
  $('importFile').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await handleImportFile(f) }
  if (IS_IOS) {
    $('dropZone').hidden = true
    $('impChooseIOS').hidden = false
    $('impChooseIOS').onclick = () => void androidRequest('incomingChoose').catch((error) => status(hostNotice(error.message)))
    if (canMakeCovers()) $('impSimplifyLabel').textContent = tr('Simplify solo recordings to melody and bass')
  }
  wireSongRecorder()
  mountIncomingFile({ handle: async (file, options) => {
    while (songRecording) await songRecording.closed
    return handleImportFile(file, options)
  } })     // files opened in or shared to the app (iPhone and iPad)
  $('impPlay').onclick = async () => {
    if (!await renameImported()) return
    closeImportSheet()
    if (importedRecord) await openImported(importedRecord.id)
  }
  $('impAnother').onclick = async () => { if (await renameImported()) await openImportSheet() }
  $('impTitle').onchange = renameImported
  $('impArtist').onchange = renameImported
  $('impDifficulty').onchange = (event) => void renameImported(event.target.value)
  $('btnSheet').onclick = () => {
    if (IS_IOS && matchMedia('(max-height: 520px) and (orientation: landscape)').matches) return chooseView('SHEET')
    settings.sheet = !settings.sheet
    saveSettings()
    // drawing a score holds everything up for a moment, which playing notes can't wait for
    if (settings.sheet && player && player.clockRunning && song && sheet.score !== song.score) togglePlay()
    applySheet()
    syncHudButtons()
  }
  $('btnLyrics').onclick = () => { showLyrics = !showLyrics; if (song) applySongMedia({ ...song, audio: null, cover: song.cover }); $('btnLyrics').classList.toggle('on', showLyrics); $('btnLyrics').setAttribute('aria-pressed', String(showLyrics)) }
  // drop a song anywhere in the window
  let dragDepth = 0
  window.addEventListener('dragenter', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { dragDepth++; $('dropOverlay').classList.remove('hidden'); $('dropZone').classList.add('over') } })
  window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('dropOverlay').classList.add('hidden'); $('dropZone').classList.remove('over') } })
  window.addEventListener('dragover', (e) => e.preventDefault())
  window.addEventListener('drop', (e) => {
    e.preventDefault()
    dragDepth = 0
    $('dropOverlay').classList.add('hidden'); $('dropZone').classList.remove('over')
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]
    if (f && !songRecording) handleImportFile(f)
  })
  $('backingFile').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return
    const generation = mediaToken
    try {
      const d = await loadBackingFile(f, 'backing')
      if (d == null || mediaToken !== generation) return
      backingName = f.name
      $('backingState').textContent = `${f.name} (${d.toFixed(1)}s)`
      status(tr('Accompaniment attached (piano muted): {0}', f.name))
    } catch (err) { if (mediaToken === generation) status(tr('Could not decode audio: {0}', err.message)) }
  }
  $('fullMixFile').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return
    const generation = mediaToken
    try {
      const d = await loadBackingFile(f, 'full')
      if (d == null || mediaToken !== generation) return
      fullName = f.name
      $('fullState').textContent = `${f.name} (${d.toFixed(1)}s)`
      status(tr('Full mix attached (used in Watch): {0}', f.name))
    } catch (err) { if (mediaToken === generation) status(tr('Could not decode audio: {0}', err.message)) }
  }
  $('waitMode').value = settings.waitMode || 'pauseAndSnap'
  $('waitMode').onchange = (e) => {
    settings.waitMode = e.target.value; saveSettings()
    if (player && player.mode === 'PRACTISE') player.setAdvancement(settings.waitMode)
    status(tr('Practice wait: {0}', settings.waitMode === 'pauseAndSnap' ? tr('wait for the note') : tr('pause & continue')))
  }
  instrumentControls = mountInstrumentControls({ settings, save: saveSettings, notice: status, changed: syncHudButtons })
  const kbdSel = $('kbdMode')
  if (kbdSel) {
    kbdSel.value = settings.keyboardMode
    kbdSel.onchange = (e) => setLightStyle(e.target.value)
  }
  // generic MIDI key lights: the two rows in Keyboard lights (midi-lights.js)
  if ($('midiLightMode')) {
    syncMidiLightUi()
    $('midiLightMode').onchange = (e) => {
      settings.midiLightMode = normalizeMidiLightMode(e.target.value)
      if (settings.midiLightMode === 'off') settings.midiLightPort = ''
      saveSettings()
      syncMidiLights()
      const label = (MIDI_LIGHT_MODES.find((m) => m.id === settings.midiLightMode) || {}).label
      status(settings.midiLightMode === 'off' ? tr('MIDI key lights are off') : midiLightPortNow ? tr('MIDI key lights: {0}', label) : midiLightPortRefused() ? tr('This output is already lit by Keylight.') : tr('MIDI key lights: {0}. Choose an output below, or connect your keyboard', label))
    }
    $('midiLightPort').onchange = (e) => {
      settings.midiLightPort = e.target.value; saveSettings(); syncMidiLights()
      if (settings.midiLightMode !== 'off' && !midiLightPortNow && midiLightPortRefused()) status(tr('This output is already lit by Keylight.'))
    }
  }
  $('userColor').value = settings.userColor
  $('userColor').oninput = (e) => { settings.userColor = e.target.value; saveSettings(); stylePreviewAt = performance.now() }
  $('userColorRow').classList.toggle('hidden', settings.keyboardMode !== 'User')
  // a key-light keyboard: the screen's colours on a direct PartyKeys (One colour through the speaker relay); a change restarts the controller cleanly
  $('partyColor').value = partyColorMode()
  $('partyColor').onchange = (e) => {
    settings.partyColor = ['one', 'hands', 'rgb'].includes(e.target.value) ? e.target.value : 'rgb'
    settings.partyColorPicked = true
    saveSettings()
    syncPartyLights(true)
    refreshPartyUi()
    status(settings.partyColor === 'rgb' ? tr('Lights colour: the same colours as the screen') : settings.partyColor === 'one' ? tr('Lights colour: one colour') : tr('Lights colour: hand colours. This is a try-it option: if the keys look wrong, go back to the screen’s colours'))
  }
  $('exprToggle').checked = !!settings.expression
  $('glideToggle').checked = !!settings.glide
  $('mpeState').textContent = exprStateText()
  $('exprToggle').onchange = (e) => {
    settings.expression = e.target.checked
    diagIn.expr = ''
    saveSettings()
    applyDeviceMode()
    $('mpeState').textContent = exprStateText()
    status(settings.expression ? tr('Pressure on: press into a held key to swell strings, flute and synths') : tr('Pressure off'))
  }
  // Rocking a key sideways bends its pitch: off unless asked for (a piano key doesn't bend)
  $('glideToggle').onchange = (e) => {
    settings.glide = e.target.checked
    diagIn.expr = ''
    saveSettings()
    applyDeviceMode()
    $('mpeState').textContent = exprStateText()
    status(settings.glide ? tr('Pitch bend on: rock a held key left or right to bend it') : tr('Pitch bend off: rocking a key no longer changes its pitch'))
  }
  $('exactColors').checked = !!settings.exactColors
  $('exactColors').onchange = (e) => {
    settings.exactColors = e.target.checked
    saveSettings()
    if (!settings.exactColors) leaveApiMode()
    clearNoteLights()
    status(settings.exactColors ? tr('Exact colours on: each key lights in its true colour') : tr('Exact colours off: keys use the keyboard\'s own colours'))
  }
  const bendSel = $('bendRange')
  if (bendSel) {
    bendSel.value = String(settings.bendRange)
    bendSel.onchange = (e) => { settings.bendRange = Number(e.target.value); saveSettings(); setBendRange(settings.bendRange); syncHudButtons(); applyDeviceMode() }
  }
  setBendRange(settings.bendRange || 12)
  $('bandToggle').checked = !!settings.band
  $('recordTakes').checked = !!settings.recordTakes
  $('recordTakes').onchange = (e) => {
    settings.recordTakes = e.target.checked
    saveSettings()
    if (!settings.recordTakes) endTake('switched off')
    status(settings.recordTakes ? tr('Each run in the player is recorded to {0}', TAKES_FOLDER) : tr('Takes are no longer recorded'))
  }
  $('recPill').onclick = () => { takeDeclined = freeplay ? 'playground' : player; endTake('REC button') }
  onTakeChange(syncRecPill)
  // a take stopped by its time limit isn't followed by a new one of the same run: a song
  // left looping would otherwise be recorded 15 minutes at a time for ever
  onTakeChange((state) => { if (state && state.stopping && state.reason === 'time limit' && takeRun) takeDeclined = takeRun })
  $('bandToggle').onchange = (e) => { settings.band = e.target.checked; saveSettings(); status(settings.band ? tr('Generated band on') : tr('Generated band off')) }
  // show and apply the saved values (the sliders used to come back at their defaults)
  // a light stage this device chose by itself shows as Lite, so picking Full here fires and turns it off
  if (stageLite()) document.documentElement.classList.add('fx-lite')
  $('fxMode').value = settings.fx || (IS_ANDROID || stageLite() ? 'lite' : 'full')
  $('fxMode').onchange = (e) => {
    settings.fx = e.target.value === 'lite' ? 'lite' : 'full'; saveSettings()
    if (settings.fx === 'full' && stageLevel) setStageLevel(0, true)
    stageResizePending = true
    window.keylightSetFx?.(settings.fx); status(tr('Visual effects: {0}', settings.fx === 'lite' ? tr('Lite') : tr('Full')))
  }
  $('goalMin').value = String(settings.goalMin)
  $('goalMin').onchange = (e) => { settings.goalMin = cleanGoal(e.target.value); saveSettings(); updateGoal(); status(tr('Daily goal: {0}', countText(settings.goalMin, '{0} minute', '{0} minutes'))) }
  syncLevelSettings()
  $('experienceSel').onchange = (e) => {
    const id = normalizeExperience(e.target.value)
    if (!id) { settings.experience = ''; saveSettings(); course.refreshExperience(); return status(tr('Level cleared. Your other settings stay as they are')) }
    applyExperience(id)
    const name = EXPERIENCES.find((x) => x.id === id).name
    status(tr('Level: {0}. Finger numbers, speed and hand placement are set to suit it', name))
  }
  $('handGuideSel').onchange = (e) => {
    settings.handGuide = ['auto', 'always', 'off'].includes(e.target.value) ? e.target.value : 'off'
    settings.handGuideRuns = 0
    handGuideShownKey = ''
    saveSettings()
    status(settings.handGuide === 'off' ? tr('Hand placement off') : settings.handGuide === 'always' ? tr('Hand placement before every new hand position') : tr('Hand placement on until you play well'))
  }
  $('goalRing').onclick = () => jumpSettings('setPractice', true)
  wireFeelSettings()
  $('openToolbox').onclick = () => showScreen('toolbox')
  $('brightness').value = String(settings.brightness)
  $('volume').value = String(settings.volume)
  $('backingVolume').value = String(settings.backingVolume)
  $('brightness').oninput = (e) => { settings.brightness = Number(e.target.value); saveSettings(); if (daemonFrames()) daemon.brightness(settings.brightness); lightSink.resend() }
  // Keys waiting for you and the next notes: styles for the full-colour light frames (buildKeyFrame).
  // Changing either previews both styles on the keys for 2.5 s (drawNextPreview).
  $('waitStyle').value = settings.waitStyle || 'breathe'
  $('nextStyle').value = settings.nextStyle || 'glow'
  $('waitStyle').onchange = (e) => { settings.waitStyle = e.target.value; saveSettings(); nextPreviewAt = performance.now() }
  $('nextStyle').onchange = (e) => { settings.nextStyle = e.target.value; saveSettings(); nextPreviewAt = performance.now() }
  $('volume').oninput = (e) => { settings.volume = Number(e.target.value); saveSettings(); setVolume(settings.volume / 100) }
  // Audio output: which device the sound goes to, and how long it takes to get there
  $('outputPicker').classList.toggle('hidden', IS_IOS)
  $('iosSoundRoute').classList.toggle('hidden', !IS_IOS)
  const outSel = $('audioOutput')
  const fillOutputs = async () => {
    const list = await listOutputs()
    outSel.replaceChildren(...list.map((o) => { const el = document.createElement('option'); el.value = o.id; el.textContent = o.label; return el }))
    // a saved output that is unplugged right now stays the choice (sound returns to it
    // when it is back); show that, so picking the default is a real change
    if (settings.audioOutput && !list.some((o) => o.id === settings.audioOutput)) {
      const el = document.createElement('option')
      el.value = settings.audioOutput; el.textContent = tr('Saved output (not connected now)')
      outSel.appendChild(el)
    }
    outSel.value = settings.audioOutput || ''
  }
  let outputSelection = 0
  outSel.onchange = async () => {
    const selection = ++outputSelection
    const label = outSel.selectedOptions[0]?.textContent || tr('System default')
    settings.audioOutput = outSel.value
    saveSettings()
    const ok = await setOutput(settings.audioOutput)
    if (selection !== outputSelection) return
    status(ok ? tr('Sound plays on {0}', label) : tr('That output is not available, using the system default'))
    setTimeout(showAudioLatency, 1500)   // the output figure settles once the device has played a moment
  }
  navigator.mediaDevices.addEventListener('devicechange', fillOutputs)
  fillOutputs()
  $('backingVolume').oninput = (e) => { settings.backingVolume = Number(e.target.value); saveSettings(); setBackingVolume(settings.backingVolume / 100) }
  // Progress and settings reset apart, each after saying what goes: settings hold the
  // keyboard's octave calibration, your light style and colour. Only progress keys go,
  // so favourites, added songs and anything else stored stay.
  $('resetProgress').onclick = async () => {
    if (!(await askConfirm(tr('Reset your progress on {0}?', THIS_COMPUTER), tr('This erases your stars and best scores, lessons, games, Scales & chords, guided practice progress and weak bars, your Practice results, minutes played, your streak and recently played songs. Your settings, guided practice preferences, favourites, practice bookmarks, added songs and Jam sessions are kept.'), tr('Reset progress')))) return
    if (pageHeld()) return status(tr('Wait for the current file operation to finish, then try again.'))
    try {
      for (const k of Object.keys(localStorage)) if (isProgressKey(k)) localStorage.removeItem(k)
    } catch (error) {
      recordDiagnosticFailure('Storage', 'Reset progress', error)
      showSettingsStorageError(SETTINGS_WRITE_ERROR)
      return
    }
    location.reload()
  }
  if ($('resetSettings')) $('resetSettings').onclick = async () => {
    if (!(await askConfirm(tr('Put every setting back to its default?'), tr('This resets sound, lights, practice options, your colour and the keyboard octave calibration. Your progress is kept.'), tr('Reset settings')))) return
    if (pageHeld()) return status(tr('Wait for the current file operation to finish, then try again.'))
    try { localStorage.setItem('lumi.settings', JSON.stringify({ language: settings.language, notation: settings.notation })) } catch (error) {
      recordDiagnosticFailure('Storage', 'Reset settings', error)
      showSettingsStorageError(SETTINGS_WRITE_ERROR)
      return
    }
    if (IS_IOS) await androidRequest('reminderClear').catch(() => {})
    location.reload()
  }
  // results actions
  // Watch again / Try again start by themselves: Wait mode arms (the first key starts it), the rest count in
  $('resAgain').onclick = () => { hideResults(); restartSong(true) }
  $('resPractice').onclick = () => {
    hideResults()
    // Watch → Practise → Challenge (Play), and back to Practise after a Play run
    const target = lastMode === 'WATCH' ? 'PRACTISE' : lastMode === 'PRACTISE' ? 'PLAY' : 'PRACTISE'
    const lesson = lessonMeta && LESSONS.find((l) => l.id === lessonMeta.id)
    if (lesson) return startLessonStep(lesson, target)
    if (courseRun?.item.params.watchFirst && target === 'PRACTISE') {
      $('subtitle').textContent = tr('Course{0}aim for {1}', dot(), passText(courseRun.item))
    }
    setMode(target, { guide: false })
    restartSong(true)
  }
  $('resTimingGo').onclick = practiceWeakSpan
  $('resClose').onclick = $('rbClose').onclick = hideResults
  // progress seek / loop markers
  const seekTo = (pos) => {
    if (!player || !song) return
    const from = player.sectionStart || 0
    player.seek(Math.max(from, Math.min(player.end, pos)))
    syncBacking()
  }
  $('progress').onclick = (e) => {
    if (!player || !song) return
    const r = $('progress').getBoundingClientRect()
    const from = player.sectionStart || 0
    const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    seekTo(from + frac * (player.end - from))
  }
  // arrow keys seek: 5 seconds back or forward
  $('progress').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    if (!player || !song) return
    e.preventDefault()
    seekTo(player.currentPosition() + (e.key === 'ArrowRight' ? 5 : -5))
  })
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.target?.isContentEditable) return
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
    if (document.querySelector('dialog[open]')) return
    if (setup.open) return   // the setup screen covers the app: Space, Escape and 1-3 are not for the player behind it (onSetupKeydown has its own)
    // The results are a dialog: its keys never reach the player behind it (a focused
    // Play button used to restart the finished song on Space)
    if (!$('results').classList.contains('hidden')) {
      if (e.key === 'Tab') {
        resultsRun?.skip()  // a keyboard user must be able to see the next button immediately
        return trapSheetTab($('results'), e)
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        hideResults()
      } else if (e.key === 'Enter' || e.key === ' ') {
        const f = document.activeElement
        const button = f?.tagName === 'BUTTON' && $('results').contains(f)
        // Space scrolls from the heading. Enter retains the shortcut to the main action.
        if (e.key === ' ' && e.shiftKey && (button || f === document.body)) {
          // A button's native Shift+Space would click it on keyup.
          e.preventDefault()
          resultBody.scrollTop -= resultBody.clientHeight - resultFooterHeight
          return
        }
        if (e.key === ' ' && !button && (f !== document.body || !resultsPrimary?.offsetHeight || resultScrollBy(resultsPrimary))) return
        e.preventDefault()
        const btn = button ? f : resultsPrimary
        if (!e.repeat && btn?.offsetHeight && !btn.disabled) btn.click()
      }
      return  // leave native scrolling alone, without running any player shortcuts
    }
    if (viewMenuOpen() && handleViewMenuKey(e)) return
    if (e.repeat || playerHud?.menuOpen() || !$('importSheet').classList.contains('hidden')) {
      if (e.repeat && e.code === 'Space') e.preventDefault()
      return
    }
    if (e.key === 'Escape') {
      if (handGuideRun && handGuideRun.kind === 'intro') return finishHandIntro('back')
      if (screen === 'play' && loopPanel?.isOpen()) return loopPanel.close()      // the panel first, then the song
      if (screen === 'play' || screen === 'exercise' || screen === 'jam' || screen === 'quiz') nav.back()
      return
    }
    if (loopPanel?.modal()) return      // the sheet covers the player: its keys wait
    if (screen !== 'play') return
    if (onRetryKey(e)) return
    if (e.code === 'Space' && !e.target?.closest?.('button, [role="button"], a[href]')) { e.preventDefault(); togglePlay() }
    if (e.key === '1') setMode('WATCH')
    if (e.key === '2') setMode('PRACTISE')
    if (e.key === '3') setMode('PLAY')
  })
  window.addEventListener('resize', () => { resize(); syncHudButtons(); if (viewMenuOpen()) placeViewMenu() })
  // note view picker: built from VIEW_INFO, closed by a click outside it or Escape
  buildViewMenu()
  document.addEventListener('pointerdown', (e) => {
    if (viewMenuOpen() && !$('viewMenu').contains(e.target) && !$('btnView').contains(e.target)) closeViewMenu()
  }, true)
  // a cover that fails to load is removed, so the generated art under it shows instead
  document.addEventListener('error', (e) => {
    const img = e.target
    if (!(img instanceof HTMLImageElement) || !img.classList.contains('c-img')) return
    const src = img.getAttribute('src') || ''
    // a built-in cover gets one more try (a busy start can drop a request); a second failure removes it
    if (!src.startsWith('data:') && !retriedCovers.has(src)) {
      retriedCovers.add(src)
      setTimeout(() => { if (img.isConnected) { img.removeAttribute('src'); img.setAttribute('src', src) } }, 800)
      return
    }
    if (!src.startsWith('data:')) missingCovers.add(src)
    img.remove()
  }, true)
  // UI hook for screenshots: viewmenu=1 opens the view picker once the player is up
  if (new URLSearchParams(location.search).has('viewmenu')) {
    let tries = 0
    const open = () => { if (screen === 'play' && $('btnView').offsetWidth) openViewMenu(); else if (++tries < 80) setTimeout(open, 100) }
    open()
  }
  wireFirstRunUI()
}

/* ============================== playing the on-screen keys by touch ============================== */
// A finger (or a mouse, or a pen) on the keyboard at the foot of the player plays that key, as a MIDI key does:
// handleNoteOn / handleNoteOff, so the sound, the score, the lights and the exercises all hear it. One pointer id
// per finger, so a chord is several fingers; sliding to the next key moves the note; a cancelled touch (the system
// takes the gesture, the window loses focus, the screen is left) lets go, so nothing is left sounding.
const stageFingers = new Map()   // pointerId -> pitch
// MIDI uses channels 0..15 plus 16..31 for a second keyboard. Screen keys
// must never release the same pitch that a physical keyboard is still holding.
const SCREEN_CHANNEL = 32
function stageKeyAt(e) {
  if (screen !== 'play' || !keyboardGeometry) return null
  const r = canvas.getBoundingClientRect()
  if (!r.width) return null
  const x = (e.clientX - r.left) * (canvas.width / stageDpr / r.width), y = (e.clientY - r.top) * (canvas.height / stageDpr / r.height)
  const i = keyboardGeometry.keyAt(x, y)
  const key = i >= 0 ? keyboardGeometry.keys[i] : null
  return key && key.pitch > 0 ? key.pitch : null
}
function stageRelease(id) {
  const pitch = stageFingers.get(id)
  if (pitch === undefined) return
  stageFingers.delete(id)
  if (![...stageFingers.values()].includes(pitch)) handleNoteOff(pitch, SCREEN_CHANNEL)
}
function stagePress(id, pitch) {
  const alreadyDown = [...stageFingers.values()].includes(pitch)
  stageFingers.set(id, pitch)
  if (!alreadyDown) handleNoteOn(pitch, 96, SCREEN_CHANNEL)
}
function stageReleaseAll() { for (const id of [...stageFingers.keys()]) stageRelease(id) }
function mountStageTouch() {
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || screen !== 'play') return
    const pitch = stageKeyAt(e)
    if (pitch == null) return
    e.preventDefault()
    try { canvas.setPointerCapture(e.pointerId) } catch (_e) { /* not needed */ }
    stagePress(e.pointerId, pitch)
  })
  canvas.addEventListener('pointermove', (e) => {
    const held = stageFingers.get(e.pointerId)
    if (held === undefined) return
    const pitch = stageKeyAt(e)
    if (pitch == null || pitch === held) return
    stageRelease(e.pointerId)
    stagePress(e.pointerId, pitch)
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, (e) => stageRelease(e.pointerId))
  const release = () => { stageReleaseAll(); quiz?.releasePad?.() }
  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', () => { if (document.hidden) release() })
}

/* ============================== Android back button ============================== */
// The host asks this when Back is pressed: true when the page used it (closed a dialog, went up a screen),
// false only on Home with nothing to go back to, where the app then leaves. Dialogs and sheets close first (the rules above),
// then the same navigation stack as the on-screen back button and Escape.
globalThis.__keylightBack = () => {
  if (closeTour()) return true
  const dialog = [...document.querySelectorAll('dialog[open]')].pop()
  if (dialog) { if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close(); return true }
  if (!$('results').classList.contains('hidden')) { hideResults(); return true }
  if (setup.open) {
    if (canGoBack(setup.history)) setupBack()
    else if (setup.connectOnly || !setup.first) closeSetup()
    else return false  // Android may leave the first welcome, but cannot skip setup
    return true
  }
  if (!$('importSheet').classList.contains('hidden')) { closeImportSheet(); return true }
  const guidedRoot = document.querySelector('.guided:not(.hidden)')
  if (guidedRoot) { guidedRoot.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); return true }
  if ($('libMenuBtn')?.getAttribute('aria-expanded') === 'true') { $('libMenuBtn').click(); return true }
  if (composerMenuOpen()) { closeComposerMenu(true); return true }
  if (filterSheetOpen()) { closeFilterSheet(true); return true }
  if (viewMenuOpen()) { closeViewMenu(); return true }
  if (screen === 'play' && playerHud?.closeMenu()) return true
  if (screen === 'play' && loopPanel?.isOpen()) { loopPanel.close(); return true }
  return nav.back()
}

/* ============================== screens ============================== */
// Search has no title: its "Search here" pill sits in the middle of the top bar instead
const SCREEN_TITLES = {
  home: ['', ''], course: [tr('Course'), tr('Learn piano step by step')], search: [tr('Songs'), ''], achievements: [tr('Achievements'), tr('Your progress on {0}', THIS_COMPUTER)],
  quiz: ['', ''], exercise: [tr('Course'), tr('Learn piano step by step')], practice: [tr('Practice'), tr('Short exercises, and places to play freely')], jam: [tr('Jam'), tr('Loop and layer your own music')],
  toolbox: [tr('Scales & chords'), tr('Pick a key, then practise it')], games: [tr('Games'), tr('Hit the notes in time, beat the pass mark')],
  settings: [tr('Settings'), tr('Lights, sound and practice')]
}
// Where Back goes lives in nav.js. showScreen records the move on its stack; showScreenNow below
// does the switch (and the clean-up of the screen being left) and is only called by the stack.
// Nav-bar tabs and Home start a fresh stack; everything else pushes. The play screen, a quiz and
// an exercise are never gone back to, and the Course screen keeps its own inner pages (map, lesson,
// exam, theory) and answers Back with its own back button first.
const NAV_SCREENS = {
  home: { save: saveScroll },
  course: {
    save: saveScroll,
    handleBack: () => { const up = $('screen-course').querySelector('.cr-back'); if (up) { up.click(); return true } return false }
  },
  search: {
    save: (e) => { saveScroll(e); e.params = { text: $('search').value, chip: searchChip, only: { ...onlySongs } } }
  },
  achievements: { save: saveScroll },
  practice: { save: saveScroll },
  toolbox: { save: (e) => { saveScroll(e); e.params = { tb: { ...tb } } } },
  games: { save: saveScroll },
  settings: { save: saveScroll },
  play: { transient: true },
  quiz: { transient: true },
  jam: { transient: true },
  exercise: {
    transient: true,
    handleBack: () => { if (!courseExerciseRun) return false; course.returnToOwner(courseExerciseRun.ownerId); return true }
  }
}
const scrollOf = {}           // the last scroll of each screen, so a back swipe can show the screen below where it was left
// The library, course and practice screens can rebuild their buttons while
// away. Remember the control's identity within its rail, not a detached node.
function focusKey(button) {
  if (button.id) return button.id
  const { returnKey, act, item, id } = button.dataset
  if (returnKey) return returnKey
  if (['reco', 'continue', 'home-continue'].includes(act)) return act
  const row = item || id || button.closest('[data-id]')?.dataset.id
  return act && row ? act + ':' + row : ''
}
function saveScroll(entry) {
  const el = $('screen-' + entry.screen)
  if (el) scrollOf[entry.screen] = entry.scroll = el.scrollTop
  const from = document.activeElement
  entry.focus = el?.contains(from) && from.matches('button:focus-visible')
    ? { key: focusKey(from), region: from.closest('[id]')?.id } : null
}
function restoreScreenFocus(entry, back, keyboard) {
  if ($('app').inert || document.querySelector('dialog[open]')) return
  const root = $('screen-' + entry.screen)
  let target
  if (back && entry.focus?.key) {
    const region = $(entry.focus.region)
    if (region && root?.contains(region)) {
      target = region.matches('button') ? region :
        [...region.querySelectorAll('button')].find(btn => focusKey(btn) === entry.focus.key)
    }
    if (!target?.getClientRects().length || target.disabled) target = null
  }
  // Focusing a text field on a phone would summon the on-screen keyboard.
  if (!target && entry.screen === 'search' && !TOUCH && !IS_NATIVE_HOST) target = $('search')
  // Browsers can keep the old button active until the next rendering step.
  const active = document.activeElement
  if (!target && keyboard && (active === document.body || !active?.getClientRects().length || active.closest('.screen.hidden, dialog:not([open])'))) {
    if (entry.screen === 'play') target = $('btnPlay').getClientRects().length ? $('btnPlay') : $('back')
    else if (entry.screen === 'search') target = $('searchChips').querySelector('[aria-pressed="true"]')
    else if (root) { root.tabIndex = -1; target = root }
  }
  if (!target) return
  target.focus({ preventScroll: true })
  if (back && root && target.matches('button')) {
    // Keep an intact scroll position. A different sort order or a rotation
    // can put the same button outside the restored region.
    const box = target.getBoundingClientRect(), view = root.getBoundingClientRect()
    if (box.bottom <= view.top || box.top >= view.bottom || box.right <= view.left || box.left >= view.right) {
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }
}
const nav = createNav({
  screens: NAV_SCREENS,
  initial: 'home',
  onShow: (entry, { back }) => {
    const p = entry.params || {}
    if (back && entry.screen === 'search' && typeof p.text === 'string') {
      $('search').value = p.text
      searchTerm = p.text.trim().toLowerCase()
      if (p.chip) openSongsOn(p.chip, p.only)
    }
    if (back && entry.screen === 'toolbox' && p.tb) Object.assign(tb, p.tb)
    const changed = screen !== entry.screen
    const keyboard = changed && document.activeElement?.matches(':focus-visible') && document.activeElement !== document.body
    if (back) motionKind = 'back'
    showScreenNow(entry.screen)
    const el = $('screen-' + entry.screen)
    if (back && el) el.scrollTop = entry.scroll
    else if (!back && changed && el) el.scrollTop = 0   // a new screen opens at its top, not where the last visit left it
    restoreScreenFocus(entry, back, keyboard)
  }
})
// A song or a course item was just passed: the next time the user is back on Home is a calm moment
// (support.js decides whether to offer the support reminder then).
let calmPending = false
const markCalm = (passed) => { if (passed) calmPending = true }

let motionKind = 'tab'    // how the next screen arrives (ios-motion.js): 'tab' fades, 'forward' drills in, 'back' returns
const cameFrom = {}
function showScreen(name, opts = {}) {
  if (name === 'learn' || name === 'songs' || name === 'library') name = 'search'   // the Songs tab is the search screen
  if (typeof name !== 'string' || !document.getElementById('screen-' + name)) name = 'home'   // never a blank app
  if (name === 'play' && !song && !freeplay) {
    const r = recent()[0]
    const item = r && findSong(r.file)
    if (item) { openItem(item); return }
  }
  motionKind = name === 'home' || opts.tab ? 'tab' : 'forward'
  if (name === 'home' || opts.tab) nav.resetTo(name)
  else nav.go(name)
}
function showScreenNow(name) {
  songRequests.cancel()
  rollEditor.cancelOpen()
  if (name !== 'play' && $('status').matches('.ready-cue, .speed-cue, .wait-cue')) $('status').classList.remove('show')
  if (name !== 'play') lyricsEditor.close()
  closeViewMenu()
  if (name !== 'play') cancelSongGuide()
  if (name === 'play' && !tvLayoutOn(name)) enterPlayer(); else leavePlayer()     // iPhone: the player is held in landscape (free for the TV's remote layout); a no-op elsewhere
  if (name !== 'quiz' && quiz) { quiz.releasePad?.(); quiz = null }
  if (name !== 'exercise' && exercise) { exercise.destroy(); exercise = null }
  if (name !== 'exercise') { courseExerciseRun = null; practiceRun = null }
  if (name !== 'jam' && jamUi) { const j = jamUi; jamUi = null; jamLit = new Set(); j.destroy() }
  if (name !== 'practice' && practiceUi) practiceUi.stopMetronome()      // the metronome only runs while its screen is open
  if (name !== 'quiz' && name !== 'play') courseRun = null
  if (screen === 'play' && name !== 'play') {
    stageReleaseAll()
    announcedWaitNotes = null
    playerLive?.replaceChildren()
    endTake('left the player')
    clearNoteLights()
    if (player && player.active) { player.pause(); clearMidiLights(); stopBacking(); pauseRecording() }
  }
  const prevScreen = screen
  if (prevScreen !== name && motionKind !== 'back') cameFrom[name] = prevScreen    // where a back swipe from here reveals
  screen = name
  if (name === 'play') refreshPlayingCover()
  document.body.dataset.screen = name
  document.body.classList.toggle('freeplay', name === 'play' && freeplay)
  for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden')
  const el = $('screen-' + name)
  if (el) { el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '' }
  if (el && STUDIO && screen !== prevScreen) enterScreen(el, motionKind)
  motionKind = 'tab'
  for (const b of document.querySelectorAll('#nav button')) {
    const active = b.dataset.screen === (name === 'exercise' ? (practiceRun ? 'practice' : 'course') : name)
    b.classList.toggle('on', active)
    if (active) b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  }
  const t = name === 'exercise' && practiceRun ? SCREEN_TITLES.practice : SCREEN_TITLES[name]
  $('subtitle').title = ''
  if (t) { $('title').textContent = t[0]; $('subtitle').textContent = t[1] }
  if (name === 'home') {
    updateHome()
    if (calmPending) { calmPending = false; window.dispatchEvent(new Event('keylight:calm-moment')) }
  }
  if (name === 'settings') showAudioLatency()
  if (name === 'course') course.show()
  if (name !== 'search') closeFilterSheet()
  if (name === 'search') renderLibrary()
  if (name === 'achievements') renderAchievements()
  if (name === 'practice' && practiceUi) practiceUi.refresh()
  if (name === 'jam' && !jamUi) jamUi = mountJam($('screen-jam'), jamDeps())
  if (name === 'games') renderGames()
  if (name === 'toolbox') renderToolbox()
  if (name === 'settings') { refreshProgressUI(); syncKbRange(); if ($('setDiagnostics')?.open) diagDraw() }
  if (name === 'play') { $('title').textContent = song ? song.title : freeplay ? tr('Playground') : tr('Play'); $('subtitle').textContent = song ? (artistLabel(song) || '') : '' }
  resize()
  tvSyncLayout()
  tvSendScreen()
}

/* ---- the interactive back swipe (iPhone, ios-motion.js): the Course lesson, exam and quiz card, and the drill-in screens ---- */
const SWIPE_DRILLS = ['exercise', 'quiz', 'achievements', 'toolbox', 'games']
const swipeBlocked = () => !!document.querySelector('dialog[open], #results:not(.hidden), #onboarding:not(.hidden), #tvCalib:not(.hidden), #importSheet:not(.hidden), .cr-sheet-back, body.filters-open, body.hud-more, .guided:not(.hidden)')
function backSwipeTarget() {
  if (!IS_IOS || screen === 'play' || swipeBlocked() || !nav.canGoBack()) return null
  if (screen === 'course') {
    const v = course.view
    if (v.name === 'map' && !v.itemId) return null
    const cur = $('screen-course')
    return {
      cur,
      prepare() {
        const peek = course.peekBack()
        course.holdRender(true)
        const under = document.createElement('section')
        // the real screen keeps its id for its own styles; the copy under it borrows the same id for the length of the gesture only (inert, hidden from assistive tech)
        under.id = 'screen-course'; under.className = 'screen course'; under.inert = true; under.setAttribute('aria-hidden', 'true')
        under.dataset.view = v.itemId ? 'lesson' : 'map'
        under.innerHTML = (peek && peek.html) || ''
        under.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
        cur.parentElement.appendChild(under)
        under.scrollTop = (peek && peek.scroll) || 0
        return { under, cleanup() { under.remove(); course.holdRender(false) } }
      },
      commit() { course.holdRender(false); course.back() }
    }
  }
  const from = cameFrom[screen]
  if (!SWIPE_DRILLS.includes(screen) || nav.depth() < 2 || !from || from === 'play' || from === screen) return null
  const cur = $('screen-' + screen), below = $('screen-' + from)
  if (!cur || !below) return null
  return {
    cur,
    prepare() {
      const hid = below.classList.contains('hidden')
      below.classList.remove('hidden')                  // mounted again, not rebuilt: its scroll and content are what Back shows
      below.scrollTop = scrollOf[from] || 0
      return { under: below, cleanup() { if (hid && screen !== from) below.classList.add('hidden') } }
    },
    commit() { $('back').click() }
  }
}
installBackSwipe({ target: backSwipeTarget })

function tileAction(go) {
  if (go === 'search' || go === 'learn') return showScreen('search')
  if (go === 'freeplay') return startFreeplay()
  if (go === 'toolbox') return showScreen('toolbox')
  if (go === 'games') return showScreen('games')
  if (go === 'practice') return showScreen('practice', { tab: true })
  if (go === 'achievements') return showScreen('achievements')
}

/* ============================== achievements ============================== */
function totalStars() {
  const covers = new Map()
  let n = 0
  for (const k of Object.keys(localStorage)) {
    if (!/^lumi\.(best|game|lesson|exercise)\./.test(k)) continue
    if (k.endsWith('.bpm') || k.startsWith('lumi.best.lumi.')) continue   // exercise speed / duplicate of the exercise key
    const v = Number(store.get(k, 0))
    if (!Number.isInteger(v) || v < 0 || v > 5) continue
    if (k.startsWith('lumi.best.imported:')) {
      const file = k.split(/\.(?:cover|parts)-v1\./, 1)[0]
      covers.set(file, Math.max(covers.get(file) || 0, v))
    } else n += v
  }
  for (const v of covers.values()) n += v
  return n
}
function practiceWeek(days) {
  const today = new Date()
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - i))
    return { d, secs: days[dayKey(d)] || 0 }
  })
}

function renderAchievements() {
  const days = store.get('lumi.days', {})
  const minutes = Math.round(Object.values(days).reduce((a, b) => a + b, 0) / 60)
  const songs = allSongs()
  const played = songs.filter((l) => bestFor(l.file) > 0).length
  expireStreak()
  const streak = store.get('lumi.streak.count', 0)
  const stars = totalStars()
  $('achStreak').textContent = streak
  $('achMinutes').textContent = minutes
  $('achStars').textContent = stars
  $('achSongs').textContent = played
  // this week, in local days
  const week = $('weekBars')
  week.replaceChildren()
  const vals = practiceWeek(days)
  const max = Math.max(60, ...vals.map((v) => v.secs))
  vals.forEach((v, i) => {
    const el = document.createElement('div')
    el.className = 'day' + (i === 6 ? ' today' : '')
    const day = v.d.toLocaleDateString(language, { weekday: 'long' })
    const duration = Math.round(v.secs / 60)
    const description = day + (language === 'ar' ? '، ' : ', ') + countText(duration, '{0} minute', '{0} minutes')
    el.setAttribute('role', 'img')
    el.setAttribute('aria-label', description)
    el.title = description
    el.innerHTML = '<div class="bar" style="height:0%"></div><span></span>'
    // In Arabic, "short" still returns the entire weekday. The narrow
    // names are distinct and fit all seven days on a small phone.
    el.lastElementChild.textContent = v.d.toLocaleDateString(language, { weekday: language === 'ar' ? 'narrow' : 'short' })
    week.appendChild(el)
    requestAnimationFrame(() => { el.querySelector('.bar').style.height = Math.max(3, (v.secs / max) * 100) + '%' })
  })
  // badges
  const lessonsDone = LESSONS.filter(lessonComplete).length
  const BADGES = [
    { name: tr('First notes'), sub: tr('Play your first song'), on: played >= 1, icon: 'i-keys' },
    STUDIO ? { name: tr('Three stars'), sub: tr('Get 3 stars on a song'), on: songs.some((l) => starsShown(bestFor(l.file)) >= 3), icon: 'i-star' }
      : { name: tr('Five stars'), sub: tr('Get 5 stars on a song'), on: songs.some((l) => bestFor(l.file) >= 5), icon: 'i-star' },
    { name: tr('On a roll'), sub: tr('3-day streak'), on: streak >= 3, icon: 'i-flame' },
    { name: tr('Week warrior'), sub: tr('7-day streak'), on: streak >= 7, icon: 'i-flame' },
    { name: tr('Student'), sub: tr('Finish a lesson'), on: lessonsDone >= 1, icon: 'i-check' },
    { name: tr('Graduate'), sub: tr('Finish every lesson'), on: lessonsDone === LESSONS.length, icon: 'i-trophy' },
    { name: tr('Arcade'), sub: tr('Pass a game'), on: GAMES.some((g) => gameBest(g.id) > 0), icon: 'i-trophy' },
    { name: tr('Hour of music'), sub: tr('Play for 60 minutes'), on: minutes >= 60, icon: 'i-clock' }
  ]
  const bg = $('badgeGrid')
  bg.innerHTML = BADGES.map((b) => `<div class="badge ${b.on ? 'on' : ''}"><div class="b-icon"><svg><use href="#${b.icon}"/></svg></div><div class="b-name">${b.name}</div><div class="b-sub">${b.sub}</div></div>`).join('')
  // best scores
  const bl = $('bestList')
  const rows = songs.map((l) => ({ l, b: bestFor(l.file) })).filter((x) => x.b > 0).sort((a, b) => b.b - a.b)
  bl.innerHTML = rows.length
    ? rows.map(({ l, b }) => `<div class="best-row">${itemCover(l, { size: 'thumb' })}<div class="br-name">${escapeHtml(l.title)}<div class="tile-sub">${escapeHtml(artistLabel(l))}</div></div><span class="g-stars">${starRowHTML(b)}</span></div>`).join('')
    : `<div class="empty" style="padding:24px 0">${trHtml('Finish a song to see your best scores here.')}<div class="empty-actions"><button class="mini-btn" data-empty="lessons">${trHtml('Play a lesson')}</button><button class="mini-btn" data-empty="add">${trHtml('Add a song')}</button></div></div>`
}

/* ============================== library ============================== */
function recent() { return store.get('lumi.recent', []) }
function pushRecent(file) {
  const list = recent().filter((r) => r.file !== file)
  list.unshift({ file, at: Date.now() })
  store.set('lumi.recent', list.slice(0, 6))
}
function bestFor(file, key = 'lumi.best.') {
  const record = file?.startsWith('imported:') ? importedByFile(file) : null
  const arrangement = record?.coverRaw ? record.coverArrangement : null
  const current = HAS_COVERS && arrangement ? { difficulty: arrangement.difficulty, keyRange: coverKeyRange() } : arrangement
  return store.get(key + coverScoreFile(file, current) + (arrangement ? '' : partsSuffix(record?.partRoles)), 0)
}
// A successful library refresh replaces the array and its records. Index the
// new snapshot once, then share it between the grid, rail and progress screens.
let indexedLibrary, libraryByFile
function importedByFile(file) {
  if (indexedLibrary !== importedSongs) {
    libraryByFile = new Map(importedSongs.map(record => [record.file, record]))
    indexedLibrary = importedSongs
  }
  return libraryByFile.get(file)
}
const bestPercentFor = (file) => bestFor(file, 'lumi.bestacc.')     // timed runs of the whole song only: 0 until there is one
// The Studio look shows three stars everywhere (iPhone, iPad, Mac and Windows). Progress is still saved as 0 to 5 (scoring.js,
// course-engine.js, storage-validation.js), so a saved 4 or 5 reads as three, 2 or 3 as two and 1 as one: nothing stored changes.
// starsShown comes from studio-copy.js, the one place that maps a saved rating to what is shown.
const STAR_SLOTS = starSlots()
const starsOffer = (n) => tr('{0} of {1} {2}', starsShown(n), STAR_SLOTS, STAR_SLOTS === 1 ? tr('star') : tr('stars'))
const starRowHTML = (n, cls = '') => Array.from({ length: STAR_SLOTS }, (_, i) => `<svg class="${i < starsShown(n) ? 'on' : ''}"${cls}><use href="#i-star"/></svg>`).join('')

// Covers are drawn from the song itself (cover-art.js): its opening notes on a composer-family colour, no pictures, no text.
// A built-in song's notes come from the generated cover-prints.js, an imported song's from its own record.
// size: 'card' (default) | 'thumb' (about 64px and below) | 'hero'; img: a real picture to lay over it (the import result only);
// level: the teal badge; extra: more overlay markup; lesson: a lesson's art, which stays visibly different from a song's.
function coverHTML(item, { stars = 0, size = 'card', img = null, level = null, extra = '', lesson = false } = {}) {
  const art = coverArt(item, { size, fp: item.imported ? null : COVER_PRINTS[item.file] || null, lesson, hero: size === 'hero' })
  const photo = img ? `<img class="c-img" src="${img}" alt="" draggable="false">` : ''
  const badge = level ? `<span class="c-level">${escapeHtml(level)}</span>` : ''
  const starRow = stars ? `<div class="c-stars" title="${trHtml('Best: {0}', starsOffer(stars))}">${'<svg><use href="#i-star"/></svg>'.repeat(starsShown(stars))}</div>` : ''
  return `<div class="cover${lesson ? ' is-lesson' : ''}" style="background:${art.bg}">${art.svg}${photo}${badge}${starRow}${extra}</div>`
}
const isFav = (file) => store.get('lumi.fav.' + file, false)
const NOTICE_KEY = 'lumi.importNotice.'     // older versions kept the importer's note here; saved records carry it now, this is the fallback
let searchChip = 'songs'                              // 'songs' | 'lessons' | 'games'
let onlySongs = { fav: false, imported: false }       // two of the one-tap filters: off again at every start (the others are part of libFilter)
// Open Songs on something: 'fav' and 'imported' were segments of their own once and still arrive from links and saved places.
function openSongsOn(chip, only) {
  onlySongs = { fav: false, imported: false, ...(only || {}) }
  if (chip in onlySongs) { onlySongs[chip] = true; searchChip = 'songs' } else searchChip = ['lessons', 'games'].includes(chip) ? chip : 'songs'
}
const SORT_KEY = 'lumi.libsort'
const SORT_LABELS = { level: tr('Easiest first'), title: tr('Title'), recent: tr('Recently played') }
let sortMode = (() => { const v = store.get(SORT_KEY, 'level'); return Object.hasOwn(SORT_LABELS, v) ? v : 'level' })()
// Every cover is generated; only the import result may lay the real picture found for a recording over it (opts.photo).
// A picture that fails to load is removed (wireUI) and the generated art shows.
const missingCovers = new Set()      // kept for the error handler below
const retriedCovers = new Set()
// opts.level false hides the level badge (imported songs never have one)
function itemCover(item, opts = {}) {
  const { photo, ...rest } = opts
  return coverHTML(item, { ...rest, img: photo && isSafeCover(item.cover) ? item.cover : null, level: opts.level === false || item.imported ? null : levelName(item.level) })
}
const escapeHtml = (t) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const importedPrints = new WeakMap()
function allSongs() {
  const mine = importedSongs.map((r) => ({
    file: r.file, id: r.id, title: r.title, artist: r.artist || (r.source === 'audio' ? tr('Recording') : tr('Imported')),
    cover: r.cover, imported: true, arranged: !!r.coverRaw, notes: r.notes, tempo: r.tempo, duration: r.duration,
    notice: r.importNotice || store.get(NOTICE_KEY + r.file, ''),
    get fp() {
      if (!importedPrints.has(r)) importedPrints.set(r, fingerprintOf(r))
      return importedPrints.get(r)
    }
  }))
  return [...mine, ...LIBRARY]
}
const findSong = (file) => allSongs().find((l) => l.file === file)
const songLocked = (item) => !item.imported && !libraryAllowed(item.file)
const songLockBadge = (item) => songLocked(item)
  ? `<span class="premium-song-lock" title="${trHtml('Keylight Premium')}"><svg aria-hidden="true"><use href="#i-lock"/></svg></span>` : ''
async function removeImportedSong(item) {
  if (!(await askConfirm(tr('Remove "{0}" from your library?', item.title), tr('The song and its best score are deleted from {0}. This can’t be undone.', THIS_COMPUTER), tr('Remove')))) return
  try { await deleteImported(item.id) } catch { return }
  libTiles.delete(item.file)
  try {
    // scores, context bests (cover variants too), favourite, practice bookmarks and the unfinished short session of this song
    for (const key of removedSongKeys(Object.keys(localStorage), item.file)) localStorage.removeItem(key)
    localStorage.removeItem(NOTICE_KEY + item.file)
  } catch (error) {
    recordDiagnosticFailure('Storage', 'Remove saved song progress', error)
    showSettingsStorageError(SETTINGS_WRITE_ERROR)
  }
  store.set('lumi.recent', recent().filter((r) => r.file !== item.file))
  await loadImportedLibrary()
  renderRecent()
}
function openItem(item) { return item.imported ? openImported(item.id) : openLibrary(item.file) }
function loadImportedLibrary() {
  if (!pendingLibraryRead) pendingLibraryRead = refreshImportedLibrary().finally(() => { pendingLibraryRead = null })
  return pendingLibraryRead
}

async function refreshImportedLibrary() {
  try {
    importedSongs = (await listImported()).sort((a, b) => (b.added || 0) - (a.added || 0))
    importedLibraryLoaded = true
    libraryReadFailed = false
    $('libraryStorageNotice').classList.add('hidden')
  } catch {
    // Leave the last successfully read songs in place.
  }
  renderLibrary(); updateHome()
}

async function readSongStorage(read, signal) {
  try { return await read() } catch (error) {
    if (signal?.aborted) throw error
    recordDiagnosticFailure('Storage', 'Read saved songs', error)
    libraryReadFailed = true
    const notice = $('libraryStorageNotice')
    notice.textContent = LIBRARY_READ_ERROR
    notice.classList.remove('hidden')
    status(LIBRARY_READ_ERROR)
    throw new Error(LIBRARY_READ_ERROR)
  }
}
function writeSongStorage(write) {
  return holdPage(() => saveSongStorage(write))
}
async function saveSongStorage(write) {
  if (pendingLibraryRead) await pendingLibraryRead
  if (libraryReadFailed) {
    status(LIBRARY_READ_ERROR)
    throw new Error(LIBRARY_READ_ERROR)
  }
  try { return await write() } catch (error) {
    if (error instanceof BackupError) throw error
    recordDiagnosticFailure('Storage', 'Write saved songs', error)
    status(LIBRARY_WRITE_ERROR)
    throw new Error(LIBRARY_WRITE_ERROR)
  }
}
const listImported = () => readSongStorage(dbListSongs)
const getImported = (id, signal) => readSongStorage(() => dbGetSong(id), signal)
const saveImported = (record) => writeSongStorage(() => dbSaveSong(record))
// Serialize edits and deletion of the same song. A slow edit must not recreate
// a deleted song, even if a previous operation for that ID failed.
const songUpdates = new Map()
function queueSongChange(id, operation) {
  const run = (songUpdates.get(id) || Promise.resolve()).catch(() => {}).then(operation)
  songUpdates.set(id, run)
  const done = () => { if (songUpdates.get(id) === run) songUpdates.delete(id) }
  run.then(done, done)
  return run
}
function updateStoredSong(id, change) {
  return queueSongChange(id, async () => {
    const stored = await getImported(id)
    if (!stored) throw new Error(tr('This song was removed.'))
    const next = await change(stored)
    return next ? saveImported(next) : stored
  })
}
const saveImportedBatch = (records, checkCurrent) => writeSongStorage(() => dbSaveSongs(records, checkCurrent))
const deleteImported = (id) => queueSongChange(id, () => writeSongStorage(() => dbDeleteSong(id)))

function coverTile(item) {
  if (STUDIO) return libTile(item, 'grid')   // Home rails, Recent and the Songs grid share one tile (Illuminated Studio)
  const b = document.createElement('div')
  b.className = 'cover-tile'
  const extra = item.imported
    ? `<span class="c-badge">${trHtml('YOURS')}</span><span class="c-del" title="${trHtml('Remove from library')}"><svg><use href="#i-close"/></svg></span>`
    : ''
  const fav = isFav(item.file)
  b.innerHTML = `<button class="cover-btn" aria-label="${escapeHtml(item.title + (songLocked(item) ? tr(', Keylight Premium') : ''))}">${itemCover(item, { stars: bestFor(item.file), extra })}</button>
    <div class="tile-meta"><div><div class="tile-name">${escapeHtml(item.title)}${songLockBadge(item)}</div><div class="tile-sub">${escapeHtml(artistLabel(item))}${item.heavy ? `<span class="long-tag" title="${trHtml('A long or note-dense piece: slow it down with the speed buttons')}">${trHtml('Long piece')}</span>` : ''}</div></div>
    <button class="heart ${fav ? 'on' : ''}" title="${trHtml('Favourite')}" aria-label="${trHtml('Favourite')}" aria-pressed="${fav}"><svg><use href="#i-heart"/></svg></button></div>`
  b.querySelector('.cover-btn').dataset.returnKey = 'song:' + item.file
  b.querySelector('.cover-btn').onclick = (e) => {
    if (e.target.closest('.c-del')) {
      e.stopPropagation()
      void removeImportedSong(item).catch((error) => status(tr('Could not remove song: {0}', error.message)))
      return
    }
    openItem(item)
  }
  b.querySelector('.heart').onclick = (e) => {
    e.stopPropagation()
    if (!store.set('lumi.fav.' + item.file, !isFav(item.file))) return status(tr('Could not update your favourites.'))
    renderLibrary()
    renderRecent()
  }
  return b
}

// ---- the Songs tab: a dense grid (or list) of song cards ----
const VIEW_KEY = 'lumi.libview'
let libView = store.get(VIEW_KEY, 'grid') === 'list' ? 'list' : 'grid'
const clock = (secs) => { const t = Math.round(secs); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') }
// The lowest and highest note you would play in a song of your own: with its choice of parts, only the hands' notes.
const ownRanges = new WeakMap()       // by record: the library is read again after every save
function songRange(item) {
  if (!item.imported) return SONG_RANGES[item.file] || null
  const rec = importedByFile(item.file)
  if (!rec) return null
  if (!ownRanges.has(rec)) ownRanges.set(rec, rangeOf(applyPartRoles(rec).notes))
  return ownRanges.get(rec)
}
// A piano cover is arranged for your keys each time it opens. The rest must fit as a whole: a song that would need the octave
// buttons half way through does not.
const songFits = (item) => (HAS_COVERS && item.arranged) || fitsKeys(songRange(item), kbKeys(), keysStayAt() ?? kbWindowZero(), keysStayAt() != null)
const needsMoreKeys = (item) => canMissSongs(kbKeys()) && !!songRange(item) && !songFits(item)
const songSeconds = (item) => (item.imported ? item.duration : SONG_SECONDS[item.file]) || 0
// One card of the Songs grid. The cover button, the title block and the heart are siblings (no button inside a button);
// the cover button stretches over the whole card, the heart and the remove cross sit above it. The level, with the best score once
// there is one, is always written out under the title. Earned stars and the length sit on the art in the grid and as text in the list.
// A tile is rebuilt only when something it shows has changed, so typing in search re-parses no cover SVG.
const libTiles = new Map()      // file -> { sig, node }
function pruneLibTiles(everything) {
  const live = new Set(everything.map((i) => i.file))
  for (const k of libTiles.keys()) if (!live.has(k)) libTiles.delete(k)
}
function libTileCached(item) {
  const sig = [item.file, item.id, item.notice, item.heavy, item.level, item.duration, isFav(item.file), bestFor(item.file), bestPercentFor(item.file), needsMoreKeys(item), libView, premium(), coverSignature(item, item.imported ? null : COVER_PRINTS[item.file])].join('~')
  const hit = libTiles.get(item.file)
  if (hit && hit.sig === sig) return hit.node
  const node = libTile(item)
  libTiles.set(item.file, { sig, node })
  return node
}
function libTile(item, view = libView) {
  const b = document.createElement('div')
  b.className = 'cover-tile lib-tile' + (item.imported ? ' is-imported' : '')
  const secs = songSeconds(item), len = secs ? clock(secs) : ''
  const fav = isFav(item.file)
  const stars = bestFor(item.file), list = view === 'list'
  const starRow = stars ? `<span class="lib-stars" role="img" aria-label="${trHtml('Best: {0}', starsOffer(stars))}">${starRowHTML(stars)}</span>` : ''
  const extra = list ? '' : starRow + (len ? `<span class="lib-len">${len}</span>` : '')
  const levelText = levelLine(item.imported ? tr('Imported') : levelName(item.level || ''), bestPercentFor(item.file))
  const moreKeys = needsMoreKeys(item) ? tr('Needs more keys') : ''
  const artist = item.imported && item.artist === 'Imported' ? '' : artistLabel(item)      // the line below says it
  const notice = item.notice ? `<div class="lib-notice" title="${escapeHtml(item.notice)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg><span>${escapeHtml(item.notice)}</span></div>` : ''
  const premiumLabel = songLocked(item) ? tr(', Keylight Premium') : ''
  b.innerHTML = `<button class="cover-btn" aria-label="${escapeHtml([item.title, artist, levelText, stars ? starsOffer(stars) : '', moreKeys, len].filter(Boolean).join(', ') + premiumLabel)}">${itemCover(item, { level: false, extra, size: list ? 'thumb' : 'card' })}</button>
    <div class="tile-meta"><div><div class="tile-title"><div class="tile-name">${escapeHtml(item.title)}</div>${songLockBadge(item)}</div><div class="tile-sub"><span class="lib-artist">${escapeHtml(artist)}</span>${item.heavy ? `<span class="long-tag" title="${trHtml('A long or note-dense piece: slow it down with the speed buttons')}">${trHtml('Long piece')}</span>` : ''}</div>${levelText ? `<div class="lib-level">${escapeHtml(levelText)}</div>` : ''}${moreKeys ? `<div class="lib-level">${moreKeys}</div>` : ''}${notice}</div></div>
    <span class="lib-trail">${list ? starRow : ''}<span class="lib-len-text">${len}</span></span>
    <button class="heart ${fav ? 'on' : ''}" title="${trHtml('Favourite')}" aria-label="${escapeHtml(tr('Favourite: {0}', item.title))}" aria-pressed="${fav}"><svg><use href="#i-heart"/></svg></button>
    ${item.imported ? `<button class="lib-del" title="${trHtml('Remove from library')}" aria-label="${escapeHtml(tr('Remove from library: {0}', item.title))}"><svg><use href="#i-close"/></svg></button>` : ''}`
  b.querySelector('.cover-btn').dataset.returnKey = 'song:' + item.file
  b.querySelector('.cover-btn').onclick = () => openItem(item)
  const del = b.querySelector('.lib-del')
  if (del) del.onclick = (e) => {
    e.stopPropagation()
    void removeImportedSong(item).catch((error) => status(tr('Could not remove song: {0}', error.message)))
  }
  const heart = b.querySelector('.heart')
  heart.onclick = (e) => {
    e.stopPropagation()
    const on = !isFav(item.file)
    if (!store.set('lumi.fav.' + item.file, on)) return status(tr('Could not update your favourites.'))
    if (onlySongs.fav) renderLibrary()                 // it leaves this list
    else { heart.classList.toggle('on', on); heart.setAttribute('aria-pressed', String(on)) }   // keeps focus and scroll
    libTiles.delete(item.file)   // the cached tile's signature still has the old heart: rebuild it next time
    refreshSongRail()
    renderRecent()
  }
  return b
}
// Sort: easiest first (imported songs, which have no level, last), Title (A to Z) or Recently played (latest first, then the
// rest by title). The choice is remembered.
function sortSongs(list) {
  const byTitle = (a, b) => a.title.localeCompare(b.title)
  let rank = null
  if (sortMode === 'level') rank = (i) => { const r = LEVELS.indexOf(i.level); return r < 0 ? LEVELS.length : r }
  if (sortMode === 'recent') {
    const played = recent().map((r) => r.file)
    rank = (i) => { const r = played.indexOf(i.file); return r < 0 ? played.length : r }
  }
  return [...list].sort(rank ? (a, b) => rank(a) - rank(b) || byTitle(a, b) : byTitle)
}
// Level and composer filters on the song list (remembered between runs)
const FILTER_KEY = 'lumi.libfilter'
// A saved filter from an older version (level and composer only) or a damaged one is cleaned again on every render
let libFilter = (() => { const f = store.get(FILTER_KEY, {}); const t = (v) => (typeof v === 'string' ? v : ''); return { level: t(f && f.level), composer: t(f && f.composer), era: t(f && f.era), mood: t(f && f.mood), length: t(f && f.length), fits: t(f && f.fits), originals: t(f && f.originals), mine: t(f && f.mine) } })()
const chipKeys = new Map()      // chip group id -> the values it was built for
const NO_FILTER = { level: '', composer: '', era: '', mood: '', length: '', fits: '', originals: '', mine: '' }
function setFilter(next) {
  songRequests.cancel()
  libFilter = { ...libFilter, ...(next.level ? { mine: '' } : next.mine ? { level: '' } : {}), ...next }     // one level, or the two at yours
  store.set(FILTER_KEY, storableFilter(libFilter))
  renderLibrary()
}
function clearFilters() {
  onlySongs = { fav: false, imported: false }
  setFilter(NO_FILTER)
}
function clearSearch() {
  songRequests.cancel()
  searchTerm = ''
  $('search').value = ''
  renderLibrary()
  $('search').focus()
}
function focusSearchChip() {
  $('screen-search').scrollTop = 0
  $('searchChips').querySelector('[aria-pressed="true"]')?.focus()
}
// The row of one-tap filters: any of them together.
function toggleSongs(name) {
  if (!(name in onlySongs)) return setFilter({ [name]: libFilter[name] ? '' : 'yes' })
  songRequests.cancel()
  onlySongs[name] = !onlySongs[name]
  renderLibrary()
}
const levelsAtMine = (songs) => myLevels(LEVELS, settings.experience, songs, (i) => starsShown(bestFor(i.file)) >= STAR_SLOTS)
// One group of filter chips: [{ value, label }] with an optional first "all" chip; tapping the chosen one again clears it.
function renderFilterChips(hostId, field, options, allLabel) {
  const host = $(hostId)
  const key = options.map((o) => o.value + '=' + o.label).join('|')
  if (chipKeys.get(hostId) !== key) {
    chipKeys.set(hostId, key)
    host.replaceChildren(...(allLabel ? [{ value: '', label: allLabel }, ...options] : options).map((o) => {
      const b = document.createElement('button')
      b.type = 'button'; b.dataset[field] = o.value; b.textContent = o.label
      b.onclick = () => setFilter({ [field]: o.value && o.value === libFilter[field] ? '' : o.value })
      return b
    }))
  }
  for (const b of host.children) { const on = b.dataset[field] === libFilter[field]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)) }
}
const renderLevelChips = (levels) => renderFilterChips('levelChips', 'level', levels.map((l) => ({ value: l, label: levelName(l) })), tr('All levels'))
let composerList = []
function renderComposerList() {
  const q = $('composerSearch').value.trim().toLowerCase()
  const rows = [{ name: '', label: tr('All composers'), count: allSongs().length }, ...composerList.map((c) => ({ ...c, label: libraryTag(c.name) }))]
    .filter((r) => !q || r.label.toLowerCase().includes(q))
  const host = $('composerList')
  host.replaceChildren(...rows.map((r) => {
    const b = document.createElement('button')
    b.type = 'button'; b.setAttribute('role', 'option'); b.tabIndex = -1; b.dataset.composer = r.name
    b.setAttribute('aria-selected', String(r.name === libFilter.composer))
    b.innerHTML = `<span>${escapeHtml(r.label)}</span><small>${r.count}</small>`
    b.onclick = () => { closeComposerMenu(true); setFilter({ composer: r.name }) }
    return b
  }))
  if (!rows.length) { const p = document.createElement('p'); p.className = 'comp-none'; p.textContent = tr('No composer matches'); host.appendChild(p) }
}
const composerMenuOpen = () => !$('composerPop').classList.contains('hidden')
function openComposerMenu() {
  $('composerSearch').value = ''
  renderComposerList()
  $('composerPop').classList.remove('hidden')
  $('composerBtn').setAttribute('aria-expanded', 'true')
  $('composerSearch').focus({ preventScroll: IS_NATIVE_HOST })
  queueFilterLayout()
}
function closeComposerMenu(focusButton) {
  if (!composerMenuOpen()) return
  $('composerPop').classList.add('hidden')
  $('composerBtn').setAttribute('aria-expanded', 'false')
  if (focusButton) $('composerBtn').focus()
}
function wireComposerMenu() {
  if (IS_NATIVE_HOST) $('composerSearch').placeholder = tr('Composer')
  $('composerBtn').onclick = () => (composerMenuOpen() ? closeComposerMenu(true) : openComposerMenu())
  $('composerSearch').oninput = () => { renderComposerList(); queueFilterLayout() }
  $('composerPop').addEventListener('keydown', (e) => {
    if (e.isComposing || e.defaultPrevented) return
    const opts = [...$('composerList').querySelectorAll('[role="option"]')]
    const i = opts.indexOf(document.activeElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!opts.length) return
      const next = e.key === 'ArrowDown' ? i + 1 : i - 1
      if (next < 0) $('composerSearch').focus()
      else opts[Math.min(next, opts.length - 1)].focus()
    } else if (e.key === 'Enter' && document.activeElement === $('composerSearch')) {
      e.preventDefault()
      const pick = opts.find((o) => o.dataset.composer)
      if (pick) pick.click()
    }
  })
  // Closing an inline picker on pointerdown moves the next row under the
  // finger before release. A swipe must also leave the picker open.
  document.addEventListener(IS_NATIVE_HOST ? 'click' : 'pointerdown', (e) => {
    if (composerMenuOpen() && !$('composerWrap').contains(e.target)) closeComposerMenu(false)
  }, true)
  $('clearFilters').onclick = clearFilters
}

// ---- Songs tab chrome: the filter sheet (phone), the grid / list switch ----
const filterSheetOpen = () => document.body.classList.contains('filters-open')
let filterLayoutFrame = 0
// Android resizes the window for the keyboard. WebKit can leave the layout
// viewport unchanged and pan only the visible portion of the page.
function sizeFilterPanel() {
  const view = window.visualViewport
  const height = view?.height || innerHeight
  const covered = Math.max(0, innerHeight - height - (view?.offsetTop || 0))
  const panel = $('filterBar')
  panel.style.setProperty('--filter-height', height + 'px')
  $('screen-search').style.setProperty('--filter-covered', covered + 'px')
  // Large text can put each footer action on a separate row.
  panel.classList.toggle('fs-short', height <= (document.documentElement.classList.contains('ts-large') ? 600 : 480))
}
// In the inline layout scroll only Songs. scrollIntoView({block:'start'})
// can also pan the entire WebKit page, moving the field behind the iPad
// status bar. The keyboard can already have panned the visual viewport.
function revealInlineComposer(field) {
  const songs = $('screen-search')
  const visibleTop = (window.visualViewport?.offsetTop || 0) + (parseFloat(getComputedStyle($('app')).paddingTop) || 0)
  const top = Math.max(songs.getBoundingClientRect().top, visibleTop)
  const gap = parseFloat(getComputedStyle(songs).scrollPaddingTop) || 0
  songs.scrollTop += field.getBoundingClientRect().top - top - gap
}
function queueFilterLayout() {
  if (!IS_NATIVE_HOST || !filterSheetOpen() || filterLayoutFrame) return
  filterLayoutFrame = requestAnimationFrame(() => {
    filterLayoutFrame = 0
    if (!filterSheetOpen()) return
    sizeFilterPanel()
    const active = document.activeElement
    if (!$('filterBar').contains(active)) return
    if (active === $('composerSearch') && $('filterBar').getAttribute('role') === 'group') {
      revealInlineComposer(active)
      return
    }
    // Keep room for the first result below the field, including when a
    // keyboard resize changes which part of the sheet can scroll.
    active.scrollIntoView({ block: active === $('composerSearch') ? 'start' : 'nearest', inline: 'nearest' })
  })
}
function openFilterSheet() {
  songRequests.cancel()
  document.body.classList.add('filters-open')
  $('openFilters').setAttribute('aria-expanded', 'true')
  // a sheet (modal) on a phone, an inline panel (not modal) on wider windows
  const sheet = matchMedia('(max-width: 699px)').matches
  if (IS_NATIVE_HOST) sizeFilterPanel()
  $('filterBar').scrollTop = 0
  $('filterBar').querySelector('.fs-body').scrollTop = 0
  $('filterBar').setAttribute('role', sheet ? 'dialog' : 'group')
  if (sheet) { $('filterBar').setAttribute('aria-modal', 'true'); $('filterBar').setAttribute('aria-labelledby', 'filterTitle'); $('filterClose').focus({ preventScroll: true }) }
}
function closeFilterSheet(focusButton) {
  if (!filterSheetOpen()) return
  closeComposerMenu(false)
  document.body.classList.remove('filters-open')
  if (IS_NATIVE_HOST) {
    $('filterBar').classList.remove('fs-short')
    $('filterBar').style.removeProperty('--filter-height')
    $('screen-search').style.removeProperty('--filter-covered')
  }
  $('openFilters').setAttribute('aria-expanded', 'false')
  $('filterBar').setAttribute('role', 'group'); $('filterBar').removeAttribute('aria-modal'); $('filterBar').removeAttribute('aria-labelledby')
  if (focusButton) $('openFilters').focus({ preventScroll: true })
}
function setLibView(v) {
  songRequests.cancel()
  libView = v === 'list' ? 'list' : 'grid'
  store.set(VIEW_KEY, libView)
  renderLibrary()
}
function wireLibraryChrome() {
  $('openFilters').onclick = () => (filterSheetOpen() ? closeFilterSheet(true) : openFilterSheet())
  $('filterClose').onclick = $('filterDone').onclick = () => closeFilterSheet(true)
  $('filterScrim').onclick = () => closeFilterSheet(true)
  $('filterClear').onclick = () => { clearFilters() }
  $('viewGrid').onclick = () => setLibView('grid')
  $('viewList').onclick = () => setLibView('list')
  // A list option can have focus despite tabindex=-1. Finish leaving the
  // picker before the sheet trap tries to find it in the tab order.
  document.addEventListener('keydown', (e) => {
    if ((e.key !== 'Tab' && e.key !== 'Escape') || !filterSheetOpen() || e.isComposing || e.defaultPrevented) return
    // On wide screens filters stay inline while another surface owns focus.
    if (setup.open || tourIsOpen() || document.querySelector('dialog[open], .guided:not(.hidden), #importSheet:not(.hidden), #libMenu:not(.hidden), #results:not(.hidden)')) return
    if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      if (composerMenuOpen() && $('composerPop').contains(document.activeElement)) {
        e.preventDefault()
        closeComposerMenu(false)
        $(e.shiftKey ? 'composerBtn' : 'filterClear').focus()
      } else if ($('filterBar').getAttribute('aria-modal') === 'true') trapSheetTab($('filterBar'), e)
    } else if (e.key === 'Escape' && !e.repeat) {
      e.preventDefault(); e.stopPropagation()
      if (composerMenuOpen()) closeComposerMenu(true)
      else closeFilterSheet(true)
    }
  }, true)
  if (IS_NATIVE_HOST) {
    window.addEventListener('resize', queueFilterLayout)
    window.visualViewport?.addEventListener('resize', queueFilterLayout)
    // A pan can move the keyboard edge while the user scrolls past the
    // search field. Reposition the sheet without pulling focus back to it.
    window.visualViewport?.addEventListener('scroll', () => {
      if (filterSheetOpen() && !filterLayoutFrame) sizeFilterPanel()
    })
    // The host can deliver new safe areas after the window resize. Align
    // focus again when the controls have wrapped to their final positions.
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(queueFilterLayout).observe($('filterBar').querySelector('.fs-body'))
    }
  }
  // the sheet is modal only on a phone: when the window changes size, keep the panel open but fix its role
  const narrow = matchMedia('(max-width: 699px)')
  const updateTrigger = () => {
    if (narrow.matches) $('openFilters').setAttribute('aria-haspopup', 'dialog')
    else $('openFilters').removeAttribute('aria-haspopup')
  }
  updateTrigger()
  narrow.addEventListener('change', (m) => {
    updateTrigger()
    if (!filterSheetOpen()) return
    const f = $('filterBar')
    f.setAttribute('role', m.matches ? 'dialog' : 'group')
    if (m.matches) {
      f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-labelledby', 'filterTitle')
      if (!f.contains(document.activeElement)) $('filterClose').focus()
    } else {
      f.removeAttribute('aria-modal'); f.removeAttribute('aria-labelledby')
      // Hiding Close can already have moved focus to the document body.
      const active = document.activeElement
      if (active === document.body || active === document.documentElement || (f.contains(active) && !active.getClientRects().length)) {
        f.querySelector('.fs-body button')?.focus()
      }
    }
    queueFilterLayout()
  })
}

// The Home rail shows the whole library whatever is typed in search: it is rebuilt only when what it shows changes
// (a rename, an edit, a favourite, a best score, a delete, an import), so every such change calls this.
function refreshSongRail(everything = allSongs()) {
  const rail = $('songRail')
  if (!rail) return
  const sig = premium() + '|' + everything.map((i) => [i.file, i.id, levelName(i.level), isFav(i.file), bestFor(i.file), bestPercentFor(i.file), needsMoreKeys(i), coverSignature(i, i.imported ? null : COVER_PRINTS[i.file])].join('~')).join('|')
  if (rail.dataset.sig === sig) return
  rail.dataset.sig = sig
  rail.replaceChildren()
  for (const item of everything) rail.appendChild(coverTile(item))
}
let libraryKeys = 0        // how many keys the library was last drawn for, and where they were (a keyboard the app can't move)
let libraryAt = null
// The keyboard changed: what fits it did too.
function refreshFits() {
  if (libraryKeys && (libraryKeys !== kbKeys() || (libFilter.fits && libraryAt !== keysStayAt()))) renderLibrary()
}
function renderSearchEmpty({ counts, matchedSongs, filterOn, noFavs }) {
  const songs = searchChip === 'songs'
  // Another tab can still point to the Songs tab's filter recovery action.
  if (!songs && !counts.songs && matchedSongs) counts = { ...counts, songs: matchedSongs }
  const filtered = songs && filterOn && matchedSongs > 0 && !!searchTerm
  const clearQuery = !!searchTerm && !filtered
  const offerClear = !noFavs && (filterOn || !!searchTerm)
  const alternatives = clearQuery ? Object.keys(counts).filter(key => counts[key]) : []
  const emptyKind = offerClear ? 'clear' : noFavs ? 'fav' : 'none'
  const typed = ($('search').value || '').trim()
  const excerpt = typed.length > 40 ? Array.from(typed).slice(0, 39).join('') + '…' : typed
  const message = (STUDIO ? {
    clear: ['#i-search', searchTerm ? tr('No match for “{0}”', excerpt) : tr('No song here matches'), searchTerm ? tr('Check the spelling, try a composer, or add the song from your own files.') : tr('Turn off a filter to see more.')],
    fav: ['#i-heart-empty', tr('No saved songs yet'), tr('{0} the heart on any piece to keep it here.', TOUCH ? tr('Tap') : tr('Click'))],
    none: ['#i-note', tr('No songs here'), tr('Nothing matches yet.')]
  } : {
    clear: ['#i-search', searchTerm ? tr('Not in the library yet') : tr('No song here matches'), searchTerm ? tr('Nothing matches that. Try a composer, a mood or part of a title, or add the piece from a file of your own.') : tr('Turn off a filter to see more.')],
    fav: ['#i-heart-empty', tr('No favourites yet'), tr('Tap the heart on any song to keep it here.')],
    none: ['#i-note', tr('No songs here'), tr('Nothing matches yet.')]
  })[emptyKind]
  if (filtered) {
    const labels = [
      onlySongs.fav && tr('Favourites'), onlySongs.imported && tr('Imported'), libFilter.mine && tr('My level'),
      libFilter.fits && tr('Fits my keys'), libFilter.originals && tr('Keylight Originals'), levelName(libFilter.level),
      libraryTag(libFilter.composer), libraryTag(libFilter.era), libraryTag(libFilter.mood), libFilter.length && tr('Length')
    ].filter(Boolean)
    message[1] = matchedSongs === 1 ? tr('1 song hidden by filters') : tr('{0} songs hidden by filters', matchedSongs)
    message[2] = tr('Clear {0} to see {1}.', labels.join(', '), matchedSongs === 1 ? tr('the match') : tr('the matches'))
  } else if (alternatives.length || !songs) {
    message[1] = tr('No {0} match “{1}”', searchChip, excerpt)
    message[2] = alternatives.length ? '' : tr('Check the spelling or try fewer words.')
  }
  $('searchEmptyIcon').firstElementChild.setAttribute('href', message[0])
  $('searchEmptyTitle').textContent = message[1]
  $('searchEmptyText').textContent = message[2]
  $('searchEmptyActions').classList.toggle('hidden', offerClear)
  const actions = $('searchEmptyClear')
  actions.classList.toggle('hidden', !offerClear)
  for (const button of actions.querySelectorAll('[data-match]')) {
    const key = button.dataset.match
    const n = counts[key]
    button.hidden = !alternatives.includes(key)
    button.classList.toggle('is-primary', key === alternatives[0])
    if (!button.hidden) button.textContent = tr('Show {0} {1}', n, n === 1 ? key.slice(0, -1) : key)
  }
  const clear = actions.querySelector('[data-empty="clear"]')
  clear.textContent = clearQuery ? tr('Clear search') : tr('Clear filters')
  clear.dataset.reset = clearQuery ? 'search' : 'filters'
  clear.classList.toggle('is-primary', !alternatives.length)
  const add = actions.querySelector('[data-empty="add"]')
  add.hidden = !songs || !!filtered || !!alternatives.length
  add.textContent = STUDIO ? tr('Add a song') : tr('Import a file')
  const emptyBtn = (k) => $('searchEmptyActions').querySelector(`[data-empty="${k}"]`)
  emptyBtn('add').hidden = emptyKind === 'fav'
  emptyBtn('lessons').hidden = emptyKind !== 'none'
  emptyBtn('recent').hidden = emptyKind !== 'fav'
}

function renderLibrary() {
  const grid = $('libraryGrid')
  grid.replaceChildren()
  // the Imported chip shows once there is something in it (or while it is the one chosen)
  const hasImported = importedSongs.length > 0
  const everything = allSongs()
  const levels = levelsPresent(everything, LEVELS)
  composerList = composersOf(everything)
  const eras = erasPresent(everything), moods = moodsPresent(everything)
  const lengths = lengthsPresent(everything.filter((i) => !i.imported), songSeconds)   // offered only when every built-in song has a known length
  const safe = cleanFilter(libFilter, levels, composerList, { eras, moods, lengths: lengths.map((l) => l.id), fits: canMissSongs(kbKeys()), originals: LIBRARY.some((i) => i.artist === ORIGINALS), mine: true })
  if (importedLibraryLoaded && !libraryReadFailed && Object.keys(NO_FILTER).some((k) => (safe[k] || '') !== (libFilter[k] || ''))) {
    libFilter = safe
    store.set(FILTER_KEY, storableFilter(libFilter))
  }
  // a piano has every key: this one goes even when your own songs could not be read
  if (libFilter.fits && !canMissSongs(kbKeys())) { libFilter = { ...libFilter, fits: '' }; store.set(FILTER_KEY, storableFilter(libFilter)) }
  // search: every typed word must be found (accents and case ignored); better matches come first, then the chosen sort
  const words = searchWords(searchTerm)
  let lib = everything
  let ranks = null
  if (words.length) {
    ranks = new Map()
    lib = everything.filter((i) => { const r = searchRank(i, words, levelName); if (r) ranks.set(i, r); return r > 0 })
  }
  const matchedSongs = lib.length
  if (onlySongs.imported && importedLibraryLoaded && !hasImported) onlySongs.imported = false      // the last one was removed
  if (onlySongs.fav) lib = lib.filter((i) => isFav(i.file))
  if (onlySongs.imported) lib = lib.filter((i) => i.imported)
  const mine = levelsAtMine(LIBRARY)
  lib = applyFilter(lib, libFilter, songSeconds, songFits, mine)
  let shown = sortSongs(lib)
  if (ranks) shown = shown.sort((a, b) => ranks.get(b) - ranks.get(a))      // stable: equal matches keep the chosen sort
  for (const item of shown) grid.appendChild(libTileCached(item))
  refreshSongRail(everything)
  // tiles of songs that are gone (deleted, or not imported any more) leave the cache on every library change
  pruneLibTiles(everything)
  const showSongs = searchChip === 'songs'
  grid.classList.toggle('hidden', !showSongs)
  $('lessonList').classList.toggle('hidden', searchChip !== 'lessons')
  $('searchGames').classList.toggle('hidden', searchChip !== 'games')
  const nFilters = panelFilterCount(libFilter), nOnly = Number(onlySongs.fav) + Number(onlySongs.imported)
  const filterOn = filterCount(libFilter) + nOnly > 0
  renderLessons(words)
  renderGames(words)
  const counts = { songs: lib.length, lessons: $('lessonList').childElementCount, games: $('searchGames').childElementCount }
  const noMatch = !counts[searchChip] && !(showSongs && libraryReadFailed)
  // favourites, with nothing else on and none saved: that is not a filter to turn off
  const noFavs = showSongs && noMatch && onlySongs.fav && !searchTerm && filterCount(libFilter) + nOnly === 1
  $('searchEmpty').classList.toggle('hidden', !noMatch)
  if (noMatch) renderSearchEmpty({ counts, matchedSongs, filterOn, noFavs })
  for (const c of document.querySelectorAll('#searchChips [data-chip]')) {
    c.classList.toggle('on', c.dataset.chip === searchChip)
    c.setAttribute('aria-pressed', String(c.dataset.chip === searchChip))
  }
  $('songToggles').classList.toggle('hidden', !showSongs)
  for (const c of $('songToggles').querySelectorAll('[data-toggle]')) {
    const name = c.dataset.toggle, on = name in onlySongs ? onlySongs[name] : libFilter[name] === 'yes'
    c.classList.toggle('on', on)
    c.setAttribute('aria-pressed', String(on))
    c.classList.toggle('hidden', (name === 'fits' && !canMissSongs(kbKeys())) || (name === 'imported' && !hasImported))
  }
  $('fitsWord').textContent = tr('Fits my {0} keys', kbKeys())
  // the Add a song card is the big invitation until there is a song of your own, then a slim row
  $('openImport').classList.toggle('hidden', !showSongs)
  $('openImport').classList.toggle('is-first', !hasImported)
  $('libAddSub').textContent = hasImported ? (IS_IOS ? tr('From your device, or shared from another app') : tr('Audio, video, MIDI or MusicXML')) : (IS_IOS ? tr('Turn a recording, MIDI or MusicXML file into notes you can play.') : tr('Turn a recording, video, MIDI or MusicXML file into notes you can play.'))
  if (!showSongs) closeFilterSheet(false)
  $('filterBar').classList.toggle('hidden', !showSongs)
  $('openFilters').classList.toggle('hidden', !showSongs)
  $('libMeta').classList.toggle('hidden', !showSongs)
  $('libMenuBtn')?.classList.toggle('hidden', !showSongs)
  $('filterBadge').textContent = nFilters; $('filterBadge').classList.toggle('hidden', !nFilters)
  $('openFilters').classList.toggle('active', nFilters > 0)
  $('openFilters').setAttribute('aria-label', nFilters ? tr('Active filters: {0}', nFilters) : tr('Filter songs'))
  $('filterDone').textContent = lib.length ? tr('Show {0}', countLabel(lib.length)) : tr('Show songs')
  grid.classList.toggle('is-list', libView === 'list')
  for (const [id, v] of [['viewGrid', 'grid'], ['viewList', 'list']]) $(id).setAttribute('aria-pressed', String(libView === v))
  renderLevelChips(levels)
  libraryKeys = kbKeys()
  libraryAt = keysStayAt()
  renderFilterChips('eraChips', 'era', eras.map((e) => ({ value: e, label: libraryTag(e) })))
  renderFilterChips('moodChips', 'mood', moods.map((m) => ({ value: m, label: libraryTag(m) })))
  renderFilterChips('lengthChips', 'length', lengths.map((l) => ({ value: l.id, label: `${l.label} (${l.hint.toLowerCase()})` })))
  $('eraSect').classList.toggle('hidden', !eras.length)
  $('moodSect').classList.toggle('hidden', !moods.length)
  $('lengthSect').classList.toggle('hidden', !lengths.length)
  $('composerLabel').textContent = libraryTag(libFilter.composer) || tr('All')
  $('composerBtn').classList.toggle('active', !!libFilter.composer)
  const count = searchTerm && lib.length < matchedSongs ? tr('{0} of {1}', lib.length, countLabel(matchedSongs)) : countLabel(lib.length)
  $('libCount').textContent = count + (libFilter.mine && !searchTerm ? tr(' at your level, {0}', listText(mine.map(levelName))) : '')
  $('libMeta').classList.toggle('is-filtered', filterOn && !noMatch)
  $('clearFilters').classList.toggle('hidden', !filterOn)
  if (composerMenuOpen()) renderComposerList()
  $('sortLabel').textContent = SORT_LABELS[sortMode] || SORT_LABELS.title
  $('sortBtn').classList.toggle('hidden', !showSongs)
  renderToolbox()
}

function renderRecent() {
  const list = $('recentList')
  list.replaceChildren()
  const items = recent()
  if (!items.length) {
    list.innerHTML = `<div class="empty empty-recent"><span>${trHtml('Songs you play show up here.')}</span><div class="empty-actions"><button class="mini-btn is-primary" data-empty="recent">${trHtml('Pick a song')}</button></div></div>`
    return
  }
  for (const r of items) {
    const item = findSong(r.file)
    if (item) list.appendChild(coverTile(item))
  }
}

function syncExperienceCard() {
  const show = store.get('lumi.onboarded', false) && !normalizeExperience(settings.experience) && !store.get('lumi.experienceCardDismissed', false)
  $('homeExperience').classList.toggle('hidden', !show)
}
function dismissExperienceCard() {
  store.set('lumi.experienceCardDismissed', true)
  syncExperienceCard()
}

// the first lesson's line on Home (the course data keeps its own goal text)
const HOME_FIRST_LINE = { 'l1-find-c': tr('Use the groups of two black keys to find every {C} on your keyboard.') }
function updateHome() {
  syncExperienceCard()
  const hour = new Date().getHours()
  // there is no greeting (Illuminated Studio); the heading stays for screen readers and is hidden by studio.css
  $('greeting').textContent = STUDIO ? tr('Home') : hour < 12 ? tr('Good morning') : hour < 18 ? tr('Good afternoon') : tr('Good evening')
  const streak = store.get('lumi.streak.count', 0)
  $('streakChip').textContent = streak
  $('streakLabel').textContent = streak >= 1 ? tr('day streak') : tr('start a streak')
  $('streakTile').classList.toggle('lit', streak >= 2)
  const days = store.get('lumi.days', {})
  $('minutesChip').textContent = STUDIO
    ? practiceWeek(days).filter(({ secs }) => secs > 0).length
    : Math.floor((days[todayKey()] || 0) / 60)
  if (STUDIO) $('minutesLabel').textContent = tr('days this week')
  const r = recent()[0]
  const item = (r && findSong(r.file)) || LIBRARY.find((l) => l.file === 'twinkle.xml')
  const lead = STUDIO ? course.upNext() : null        // the Studio look: Home leads with the next lesson, not the last song
  $('continueKicker').textContent = STUDIO ? (r ? tr('Last played') : tr('Up next')) : r ? tr('Continue learning') : tr('Start here')
  $('continueTitle').innerHTML = escapeHtml(item.title) + songLockBadge(item)
  const best = bestFor(item.file)
  const heroMeta = STUDIO && best ? `<span class="lib-stars" role="img" aria-label="${trHtml('Best: {0}', starsOffer(best))}">${starRowHTML(best)}</span>`
    : best ? tr('{0} of 5 stars', best) : r && r.file === item.file ? tr('No stars yet') : tr('Not played yet')
  $('continueSub').innerHTML = `${escapeHtml(artistLabel(item))}<span class="hero-meta">${heroMeta}</span>`
  $('continueArt').innerHTML = itemCover(item, { stars: best, size: 'hero' })
  $('continuePlay').onclick = () => openItem(item)
  $('continuePractise').onclick = () => {
    if (songLocked(item)) { songRequests.cancel(); return openPaywall() }
    return openItem(item).then((opened) => { if (opened) setMode('PRACTISE') })
  }
  // first run: Start here leads into the course's first lesson
  if (!r && !Object.keys(course.progress.lessons).length) {
    const first = COURSE.levels[0].lessons[0]
    $('continueTitle').textContent = first.title
    if (STUDIO) {
      const total = COURSE.levels.reduce((n, l) => n + l.lessons.length, 0)
      $('continueKicker').textContent = tr('Lesson 1 of {0}', total)
      $('continueSub').innerHTML = `${escapeHtml(HOME_FIRST_LINE[first.id] || first.goal)}<span class="hero-meta">${trHtml('About {0} min', first.minutes)}</span>`
      $('continuePlay').lastChild.textContent = tr('Start lesson')
    } else {
      $('continueSub').innerHTML = `${escapeHtml(first.goal)}<span class="hero-meta">${trHtml('Lesson 1 of the piano course · {0} min', first.minutes)}</span>`
      $('continuePlay').lastChild.textContent = tr('Start lesson 1')
    }
    $('continuePlay').onclick = () => course.openStep()
    $('continuePractise').classList.add('hidden')
  } else { $('continuePlay').lastChild.textContent = tr('Play'); $('continuePractise').classList.remove('hidden') }
  if (lead) {
    // "Up next": the lesson's own title and goal, one ivory button, and the rail plays the lesson's first bar once (playUpNextBar)
    $('continueKicker').textContent = tr('Up next')
    $('continueTitle').textContent = lead.title
    const meta = lead.kind === 'lesson' ? `<span class="hero-meta">${lead.fresh ? trHtml('About {0} min', lead.minutes) : trHtml('Lesson {0} of {1}{2}{3} min', lead.number, lead.count, dot(), lead.minutes)}</span>` : ''
    $('continueSub').innerHTML = `${escapeHtml((lead.fresh && HOME_FIRST_LINE[lead.id]) || lead.goal)}${meta}`
    $('continueArt').replaceChildren()
    $('continuePlay').lastChild.textContent = lead.kind === 'exam' ? tr('Take the exam') : lead.fresh ? tr('Start lesson') : tr('Continue')
    $('continuePlay').onclick = () => course.openStep()
    $('continuePractise').classList.add('hidden')
  }
  document.body.classList.toggle('lead-lesson', !!lead)
  // the date line replaces the welcome sentence once the first lesson has been started
  const firstRun = !r && !Object.keys(course.progress.lessons).length
  document.body.classList.toggle('first-run', firstRun)
  $('greetingSub').textContent = STUDIO ? '' : firstRun ? tr('Ready to play? Your keys will show you the way.')
    : new Date().toLocaleDateString(language, { weekday: 'long', day: 'numeric', month: 'long' })
  course.refreshHome()
  renderRecent()
  renderPracticeRail()
  updateGoal()
  if (STUDIO) {
    // the Today numbers wait for the first practice; the light field takes the colours of what the hero shows
    document.body.classList.toggle('no-practice', !Object.values(days).some((v) => v > 0))
    const lesson = COURSE.levels[0].lessons[0]
    const amb = lead ? ambientColors({ id: lead.id, title: lead.title }) : firstRun ? ambientColors({ id: lesson.id, title: lesson.title }) : ambientColors(item, item.imported ? null : COVER_PRINTS[item.file] || null)
    ambientCrossfade(amb)
    if (!homeLight) homeLight = mountHomeLight($('continueCard'), { isHome: () => screen === 'home' && !setup.open && !handGuideRun && !tourIsOpen() && !document.querySelector('dialog[open]'), shot: SHOT_MODE, still: !IS_IOS, soundOn: homeRailSoundOn, playNote: homeRailNote })
    // the light takes its colours from the notes of what the hero shows (a lesson names the key it teaches: every C)
    const fp = item.imported ? item.fp || (item.notes ? fingerprintOf(item) : null) : COVER_PRINTS[item.file] || null
    const bar = lead && lead.bar
    homeLight?.setPiece(bar ? new Map(bar.map((n) => [((n.p % 12) + 12) % 12, n.hand])) : firstRun ? new Map([[0, 'r']]) : fp ? handsFromNotes(fp.o) : null)
    homeLight?.launch()
    playUpNextBar(bar)
  }
}
// The rail plays the next lesson's first bar once, 400ms after Home first paints (never under reduced motion, Lite effects or screenshot mode).
let upNextPlayed = false
function playUpNextBar(bar) {
  if (upNextPlayed || !bar || !homeLight || document.hidden) return
  const root = document.documentElement
  const calm = root.classList.contains('shot') || root.classList.contains('fx-lite') || root.classList.contains('reduce-motion') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  if (calm || SHOT_MODE) return
  upNextPlayed = true
  const BEAT = 360
  const rail = homeLight.rail
  // quiet: Home is in front with no sheet, dialog, tour or hand guide over it, and the app is visible
  const quiet = () => screen === 'home' && !document.hidden && !setup.open && !handGuideRun && !tourIsOpen() && !document.querySelector('dialog[open]')
  setTimeout(() => {
    if (!quiet()) { upNextPlayed = false; return }   // the first bar waits for a quiet Home
    for (const n of bar) {
      const key = rail.keys.find((k) => k.semi === ((n.p % 12) + 12) % 12)
      if (!key) continue
      let pressed = false   // only a key this bar pressed is released, so a key held by touch or MIDI stays down
      setTimeout(() => { if (quiet()) { rail.press(key.semi, 0.85); pressed = true } }, n.at * BEAT)
      setTimeout(() => { if (pressed) rail.release(key.semi) }, n.at * BEAT + Math.min(n.beats * BEAT, 300))
    }
  }, 400)
}
// a tap on the rail sounds one note only when the app's sound is on (volume above zero, not muted for a TV), through the app's own audio path
const homeRailSoundOn = () => settings.volume > 0 && !(tvOn() && settings.tvSound === 'muted')
function homeRailNote(pitch) {
  initAudio()
  noteOn(pitch, 84)
  setTimeout(() => noteOff(pitch), 420)
}
// Home's light field: two static gradient layers (#ambient .a and .b) that crossfade by opacity, 500ms, once when the hero item
// changes. No @property, no animated gradient, no loop. The first colours simply are there (no fade in from nothing).
function ambientCrossfade(amb) {
  const body = document.body
  let host = document.getElementById('ambient')
  if (!host) {
    host = document.createElement('div')
    host.id = 'ambient'
    host.setAttribute('aria-hidden', 'true')
    host.innerHTML = '<i class="a"></i><i class="b"></i>'
    body.prepend(host)
  }
  const key = amb.a + '|' + amb.b
  if (body.dataset.ambKey === key) return
  const first = !body.dataset.ambKey
  body.dataset.ambKey = key
  const next = body.dataset.ambFront === 'a' ? 'b' : 'a'
  const layer = host.querySelector('.' + next)
  layer.style.setProperty('--c1', amb.a)
  layer.style.setProperty('--c2', amb.b)
  if (first) host.classList.add('still')
  body.dataset.ambFront = next
  if (first) requestAnimationFrame(() => requestAnimationFrame(() => host.classList.remove('still')))
}

/* ============================== the Songs header on iPhone/iPad (P6) ============================== */
// The title row, the search field with the filter button inside it, the segments and the one-tap filters. Sort, view and Clear filters
// live in ONE menu behind the ... button; every one of them is the same element as before, only moved, so each keeps its id, its handler
// and its state.
function buildSongsHeader() {
  const field = document.querySelector('#topbar .top-search')
  if (field) field.append($('openFilters'))
  $('search').placeholder = tr('Search')
  $('searchChips').parentElement.append($('songToggles'))
  const btn = document.createElement('button')
  btn.type = 'button'; btn.id = 'libMenuBtn'; btn.className = 'iconbtn'
  btn.setAttribute('aria-label', tr('Sort and view')); btn.title = tr('Sort and view'); btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'libMenu')
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.7" fill="currentColor" stroke="none"/></svg>'
  $('openImport').before(btn)
  const menu = document.createElement('div')
  menu.id = 'libMenu'; menu.className = 'lib-menu hidden'; menu.setAttribute('role', 'group'); menu.setAttribute('aria-label', tr('Sort and view'))
  const row = (label, ...els) => { const d = document.createElement('div'); d.className = 'lm-row'; if (label) { const l = document.createElement('span'); l.className = 'lm-l'; l.textContent = label; d.append(l) } d.append(...els); return d }
  menu.append(row(tr('Sort'), $('sortBtn')), row(tr('View'), document.querySelector('.lib-view')), row('', $('clearFilters')))
  document.body.append(menu)
  const place = () => {
    const r = btn.getBoundingClientRect()
    menu.style.setProperty('--lm-top', Math.round(r.bottom + 6) + 'px')
  }
  const open = () => {
    songRequests.cancel()
    place()
    menu.classList.remove('hidden'); btn.setAttribute('aria-expanded', 'true')
    menu.querySelector('button:not(.hidden)')?.focus({ preventScroll: true })
  }
  const close = (focus) => {
    if (menu.classList.contains('hidden')) return
    menu.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false')
    if (focus) btn.focus({ preventScroll: true })
  }
  btn.onclick = () => (menu.classList.contains('hidden') ? open() : close(true))
  // The popover is appended to the body. Return to the trigger before the
  // browser continues tabbing, so the next stop follows it in the header.
  menu.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return
    const buttons = [...menu.querySelectorAll('button:not(:disabled)')].filter(b => b.getClientRects().length)
    if (document.activeElement === (e.shiftKey ? buttons[0] : buttons.at(-1))) close(true)
  })
  document.addEventListener('focusin', (e) => {
    if (!menu.classList.contains('hidden') && !menu.contains(e.target) && e.target !== btn) close(false)
  })
  window.addEventListener('resize', () => { if (!menu.classList.contains('hidden')) place() })
  $('clearFilters').addEventListener('click', () => close(true))
  document.addEventListener('pointerdown', (e) => { if (!menu.classList.contains('hidden') && !menu.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(false) }, true)
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.classList.contains('hidden')) { e.preventDefault(); e.stopPropagation(); close(true) } }, true)
  new MutationObserver(() => close(false)).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] })
}

/* ============================== games ============================== */
const GAME_ART = {
  springboard: 'linear-gradient(200deg,#ffc2d9 0%,#f06aa5 50%,#9b1f63 100%)',
  cascade: 'radial-gradient(ellipse at 50% 120%,#2ec4b6 0%,#0d3b66 60%,#081f33 100%)',
  rainbow: 'linear-gradient(120deg,#ff6b6b,#ffce48,#3dbe74,#3d8bff,#8a5cf0)',
  superluminal: 'radial-gradient(ellipse at 50% 110%,#3b2fb8 0%,#120f3a 70%)',
  'find-the-key': 'linear-gradient(160deg,#ffd27a 0%,#f08a3c 55%,#8f3a12 100%)',
  'read-treble': 'linear-gradient(200deg,#b6f2c4 0%,#3dbe74 50%,#0f5a3a 100%)',
  'read-bass': 'linear-gradient(200deg,#9fd0ff 0%,#3d8bff 50%,#123a8f 100%)'
}
function gameCard(g) {
  const stars = gameBest(g.id)
  const card = document.createElement('button')
  card.className = 'game-card'
  card.dataset.returnKey = 'game:' + g.id
  card.innerHTML = `<div class="g-art" style="background:${GAME_ART[g.id] || GAME_ART.cascade}"><div class="g-name">${g.name}</div></div>
    <div class="g-meta"><span>${trHtml('{0}{1}pass {2}%', g.sub, dot(), Math.round(g.threshold * 100))}</span>
    <span class="g-stars">${starRowHTML(stars)}</span></div>`
  card.onclick = () => startGame(g)
  return card
}
function noteGameCard(g) {
  const stars = gameBest(g.id)
  const card = document.createElement('button')
  card.className = 'game-card'
  card.dataset.returnKey = 'game:' + g.id
  card.innerHTML = `<div class="g-art" style="background:${GAME_ART[g.id]}"><div class="g-name">${g.name}</div></div>
    <div class="g-meta"><span>${g.sub}</span>
    <span class="g-stars">${starRowHTML(stars)}</span></div>`
  card.onclick = () => startQuiz(g)
  return card
}
function renderGames(words = searchWords(searchTerm)) {
  for (const id of ['gameList', 'searchGames']) {
    const wrap = $(id)
    if (!wrap) continue
    wrap.replaceChildren()
    const found = (g) => id === 'gameList' || matchesActivity(g, words)
    for (const g of GAMES) if (found(g)) wrap.appendChild(gameCard(g))
    for (const g of NOTE_GAMES) if (found(g)) wrap.appendChild(noteGameCard(g))
  }
}

/* ============================== note games ============================== */
let quiz = null    // { game, score, until, q, askedAt, over, best }
function showQuizQuestion() {
  const el = $('quizPrompt')
  el.classList.remove('wrong')
  if (quiz.game.kind === 'name') el.textContent = quiz.q.name
  else el.innerHTML = staffSvg(quiz.q.pitch, quiz.game.clef)
  if (quiz.every) showQuizFound()
  else $('quizHelp').textContent = tr('Any octave counts')
}
function showQuizFound() {
  for (const key of $('quizPad').querySelectorAll('.ex-key')) key.classList.toggle('ok', quiz.found.has(Number(key.dataset.p)))
  $('quizHelp').textContent = tr('Keys found: {0} of {1}. Play each {2} once.', quiz.found.size, quiz.targets.size, quiz.q.name)
}
function syncQuizWindow() {
  const base = kbBase(), keys = kbKeys()
  if (base !== quiz.base || keys !== quiz.keys) {
    Object.assign(quiz, { base, keys, targets: new Set(matchingPitches(quiz.q, base, keys)), found: new Set() })
    mountQuizPad()
    return true
  }
  return false
}
function askQuiz(now = performance.now()) {
  quiz.q = nextQuestion(quiz.game, quiz.q)
  quiz.askedAt = now
  quiz.missed = false
  if (quiz.every && !syncQuizWindow()) {
    quiz.targets = new Set(matchingPitches(quiz.q, quiz.base, quiz.keys))
    quiz.found.clear()
  }
  showQuizQuestion()
}
function startQuiz(g, run = null) {
  initAudio()
  const replay = $('quizAgain').matches(':focus-visible')
  quiz?.releasePad?.()
  courseRun = run ? { ownerId: run.ownerId, item: run.item } : null
  quiz = { game: g, every: g.mode === 'every', score: 0, correctKeys: 0, wrong: 0, rounds: run ? run.rounds : 0, course: !!run, until: performance.now() + ROUND_SECONDS * 1000, q: null, askedAt: 0, over: false }
  $('quizAgain').classList.add('hidden')
  $('quizBack').classList.add('hidden')
  $('quizAgain').onclick = () => startQuiz(g, run)
  showScreen('quiz')
  if (!quiz.every) mountQuizPad()
  courseRun = run ? { ownerId: run.ownerId, item: run.item } : null
  $('title').textContent = (quiz.every && run?.item.title) || g.name
  $('subtitle').textContent = run ? tr('Course{0}{1} {2}, one minute', dot(), run.rounds, quiz.every ? tr('rounds') : tr('right answers')) : tr('Games{0}one minute', dot())
  askQuiz()
  updateQuiz()
  if (replay || $('screen-quiz').matches(':focus')) $('quizPad').querySelector('[tabindex="0"]')?.focus({ preventScroll: true })
}
// The timer starts immediately. A desktop player may have neither MIDI nor a
// touch screen, so keep the same playable pad available to every player.
function mountQuizPad() {
  const host = $('quizPad')
  const hadFocus = host.matches(':focus-within')
  quiz.releasePad?.()
  host.classList.remove('hidden')
  host.innerHTML = quiz.every ? padSvg([quiz.base, quiz.base + quiz.keys - 1], { names: false }) : padSvg([60, 71], { names: true })
  // The SVG paints white keys first. Navigate in pitch order instead.
  const keys = [...host.querySelectorAll('.ex-key')].sort((a, b) => Number(a.dataset.p) - Number(b.dataset.p))
  const held = new Map()
  function press(key, source) {
    if (held.has(source) || !quiz || quiz.over) return
    const p = Number(key.dataset.p)
    const alreadyDown = [...held.values()].includes(p)
    held.set(source, p)
    key.classList.add('down')
    if (!alreadyDown) handleNoteOn(p, 96, SCREEN_CHANNEL)
  }
  function release(source) {
    const p = held.get(source)
    if (p === undefined) return
    held.delete(source)
    if ([...held.values()].includes(p)) return
    keys.find(key => Number(key.dataset.p) === p)?.classList.remove('down')
    handleNoteOff(p, SCREEN_CHANNEL)
  }
  quiz.releasePad = () => { for (const source of held.keys()) release(source) }
  host.onpointerdown = (e) => {
    const k = e.target.closest?.('.ex-key')
    if (!k || e.button > 0) return
    e.preventDefault()
    try { k.setPointerCapture(e.pointerId) } catch (_e) { /* not needed */ }
    press(k, e.pointerId)
  }
  host.onpointerup = host.onpointercancel = host.onlostpointercapture = e => release(e.pointerId)
  for (const [i, key] of keys.entries()) {
    key.setAttribute('role', 'button')
    key.setAttribute('aria-label', spokenNote(Number(key.dataset.p), true))
    key.tabIndex = i === 0 ? 0 : -1
    key.onkeydown = e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) press(key, 'keyboard')
        return
      }
      const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: keys.length - 1 }[e.key]
      if (!Number.isInteger(next)) return
      e.preventDefault()
      if (!keys[next]) return
      key.tabIndex = -1
      keys[next].tabIndex = 0
      keys[next].focus()
    }
    key.onkeyup = e => { if (e.key === 'Enter' || e.key === ' ') release('keyboard') }
    key.onblur = () => release('keyboard')
    // VoiceOver can activate the SVG key without sending pointer or key events.
    key.onclick = e => { if (e.detail === 0) { press(key, 'click'); release('click') } }
  }
  if (hadFocus) keys[0]?.focus({ preventScroll: true })
}
function quizPress(pitch, now = performance.now()) {
  if (!quiz || quiz.over || screen !== 'quiz') return
  if (quiz.every && syncQuizWindow()) showQuizQuestion()
  if (quiz.every ? !quiz.targets.has(pitch) : !isRight(quiz.q, pitch)) {
    quiz.wrong++; quiz.missed = true
    haptic('warning')
    $('quizPrompt').classList.add('wrong')
    $('quizHelp').textContent = tr('Try another key')
    return
  }
  if (quiz.every) {
    if (quiz.found.has(pitch)) return
    quiz.found.add(pitch)
    $('quizPrompt').classList.remove('wrong')
    showQuizFound()
    if (quiz.found.size < quiz.targets.size) { haptic('soft'); return }
    quiz.correctKeys += quiz.found.size
  }
  quiz.score++
  haptic('soft')
  if (quiz.rounds && quiz.score >= quiz.rounds) finishQuiz()
  else askQuiz(now)
}
function finishQuiz() {
  quiz.over = true
  const focused = $('quizPad').matches(':focus-within')
  quiz.releasePad?.()
  $('quizPad').classList.add('hidden')
  if (quiz.course && courseRun) {
    finishCourseQuiz()
    if (focused) ($('quizBack').classList.contains('primary') ? $('quizBack') : $('quizAgain')).focus()
    return
  }
  const stars = starsFor(quiz.score)
  if (stars > gameBest(quiz.game.id)) store.set('lumi.game.' + quiz.game.id, stars)
  $('quizPrompt').classList.remove('wrong')
  $('quizPrompt').textContent = '★'.repeat(starsShown(stars)) + '☆'.repeat(STAR_SLOTS - starsShown(stars))
  $('quizHelp').textContent = tr('{0} in a minute', countText(quiz.score, '{0} note', '{0} notes'))
  $('quizAgain').classList.remove('hidden')
  if (focused) $('quizAgain').focus()
}
// Every-key rounds must be completed and accuracy is measured per key.
function finishCourseQuiz() {
  const acc = quiz.every
    ? Math.min(quiz.score / quiz.rounds, noteGameAccuracy(0, quiz.correctKeys, quiz.wrong))
    : noteGameAccuracy(quiz.rounds, quiz.score, quiz.wrong)
  const r = course.record(courseRun.ownerId, courseRun.item, { accuracy: acc, seconds: ROUND_SECONDS })
  courseRun.passed = r.passed
  markCalm(r.passed)
  $('quizPrompt').classList.remove('wrong')
  $('quizPrompt').textContent = Math.round(acc * 100) + '%'
  const result = quiz.every ? tr('{0} of {1} rounds complete, {2} wrong keys', quiz.score, quiz.rounds, quiz.wrong) : tr('{0} right, {1} wrong', quiz.score, quiz.wrong)
  $('quizHelp').textContent = `${result}${dot()}${r.passed ? tr('item passed') : tr('aim for {0}', passText(courseRun.item))}${r.lessonDone ? tr('{0}lesson complete', dot()) : ''}`
  $('quizAgain').classList.remove('hidden')
  const next = course.nextAction(courseRun.ownerId, courseRun.item.id, r.passed)
  $('quizBack').textContent = next.label
  $('quizBack').onclick = next.go
  $('quizBack').classList.remove('hidden')
  $('quizBack').classList.toggle('primary', next.primary)
  $('quizBack').classList.toggle('ghost', !next.primary)
  $('quizAgain').classList.toggle('primary', !next.primary)
  $('quizAgain').classList.toggle('ghost', next.primary)
}
function updateQuiz(now = performance.now()) {
  if (!quiz || quiz.over) return
  if (quiz.every && syncQuizWindow()) showQuizQuestion()
  const left = Math.max(0, Math.ceil((quiz.until - now) / 1000))
  setText($('quizTime'), Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'))
  setText($('quizScore'), quiz.every ? tr('Round {0} of {1}', quiz.score + 1, quiz.rounds) : tr('{0} right', quiz.score))
  if (left <= 0) finishQuiz()
}
// In the course, a wrong key earns a hint. Standalone games give a timed hint.
function quizHintPitches(now = performance.now()) {
  if (!quiz || quiz.over || screen !== 'quiz' || !quiz.q) return []
  if (quiz.course ? !quiz.missed : now - quiz.askedAt < HINT_AFTER_SECONDS * 1000) return []
  const matches = matchingPitches(quiz.q, kbBase(), kbKeys())
  return quiz.every ? matches.filter((p) => !quiz.found.has(p)) : matches
}

async function startGame(g) {
  if (!libraryAllowed(g.file)) { songRequests.cancel(); void openPaywall(); return false }
  return openBuiltIn('game', g.file, (loaded) => {
    song = loaded
    const meta = LIBRARY.find((l) => l.file === g.file) || {}
    song.file = g.file
    song.title = meta.title || song.title
    song.artist = meta.artist || ''
    resetSession({ game: { id: g.id, name: g.name, threshold: g.threshold, rate: g.rate } })
    player = new Player({ getCtx: audioContext, onState: onPlayerState, onJudgement: onJudgement, onFinish: onFinish })
    loadIntoPlayer(song)
    player.setCountIn(settings.countIn)
    player.setMetronome(settings.metronome)
    player.setView(settings.view)
    player.setNoteLabels(settings.labels)
    player.setHandFilter('both')      // a level is played with both hands, whatever Hands is set to
    player.setMode('PLAY')
    player.setRate(g.rate)
    bandEvents = computeBand(song); resetBand(0)
    showScreen('play')
    $('title').textContent = g.name
    $('subtitle').textContent = tr('Arcade{0}{1}pass mark {2}%', dot(), g.rate !== 1 ? tr('{0}% speed{1}', Math.round(g.rate * 100), dot()) : '', Math.round(g.threshold * 100))
    syncHudButtons(); resize()
    status(tr('Game ready. Press Play. Score above {0}% to pass.', Math.round(g.threshold * 100)))
  })
}

/* ============================== lessons ============================== */
function lessonStepKey(lessonId, step) { return `lumi.lesson.${lessonId}.${step}` }
function lessonStepStars(lessonId, step) { return store.get(lessonStepKey(lessonId, step), 0) }
function lessonComplete(lesson) { return lessonStepStars(lesson.id, 'PLAY') >= 2 }
// Watch and Practise keep no stars: each is just done or not (stored apart from star
// ratings; Practise runs from older versions may still have stars).
const watchedKey = (lessonId) => `lumi.lessonwatched.${lessonId}`
const practisedKey = (lessonId) => `lumi.lessonpractised.${lessonId}`
function lessonStepDone(lessonId, step) {
  const flag = step === 'WATCH' ? watchedKey(lessonId) : step === 'PRACTISE' ? practisedKey(lessonId) : null
  return (!!flag && !!store.get(flag, false)) || lessonStepStars(lessonId, step) > 0
}
function lessonUnlocked(index) { return index === 0 || lessonComplete(LESSONS[index - 1]) }

// fallback art for a lesson whose song is not in LIBRARY (every built-in lesson's song is)
const LESSON_ART = [
  'linear-gradient(135deg,#3d8bff,#0064c8)', 'linear-gradient(135deg,#00a482,#0a5c52)',
  'linear-gradient(135deg,#ff5c8a,#a1006b)', 'linear-gradient(135deg,#f5be27,#ff8a3d)',
  'linear-gradient(135deg,#8a5cf0,#3b32c5)'
]
const lessonArt = (lesson, idx) => {
  const item = LIBRARY.find((l) => l.file === lesson.file)
  return item ? itemCover(item, { level: false, lesson: true, size: 'thumb' }) : `<div class="cover" style="background:${LESSON_ART[idx % LESSON_ART.length]}"></div>`
}
const stepLabel = (step) => (step === 'PLAY' ? tr('Challenge') : step === 'PRACTISE' ? tr('Practice') : tr('Watch'))
// The step to open when a lesson card is tapped: the first one not done yet.
function nextLessonStep(lesson) {
  return LESSON_STEPS.find((st) => !lessonStepDone(lesson.id, st)) || 'PLAY'
}
function renderLessons(words = searchWords(searchTerm)) {
  const wrap = $('lessonList')
  if (!wrap) return
  wrap.replaceChildren()
  const list = LESSONS.filter(l => matchesActivity(l, words))
  list.forEach((lesson) => {
    const idx = LESSONS.indexOf(lesson)
    const unlocked = lessonUnlocked(idx)
    const card = document.createElement('div')
    card.className = 'lesson-card' + (unlocked ? '' : ' locked')
    const steps = LESSON_STEPS.map((step) => {
      const stars = step === 'WATCH' ? 0 : lessonStepStars(lesson.id, step)
      const done = lessonStepDone(lesson.id, step)
      const mark = step === 'WATCH' ? (done ? '✓' : '') : (stars ? '★'.repeat(starsShown(stars)) : '')
      return `<button class="step ${done ? 'done' : ''}" data-step="${step}">${stepLabel(step)}<span class="st-stars">${mark}</span></button>`
    }).join('')
    card.innerHTML = `<div class="lc-art">${lessonArt(lesson, idx)}</div><div class="lc-body">
      <div class="lesson-head"><div class="lesson-title">${idx + 1}. ${lesson.title}</div><div>${lessonComplete(lesson) ? '<svg class="done"><use href="#i-check"/></svg>' : unlocked ? '' : '<svg><use href="#i-lock"/></svg>'}</div></div>
      <div class="lesson-sub">${lesson.sub}</div>
      <div class="lesson-steps">${steps}</div>
      <div class="lesson-progress">${lessonComplete(lesson) ? tr('Completed') : unlocked ? tr('Next up') : tr('Finish the previous lesson to unlock')}</div></div>`
    card.querySelectorAll('button.step').forEach((b) => {
      b.dataset.returnKey = 'lesson:' + lesson.id + ':' + b.dataset.step
      b.onclick = () => { if (unlocked) startLessonStep(lesson, b.dataset.step) }
    })
    wrap.appendChild(card)
  })
  const rail = $('lessonRail')
  if (!rail) return
  rail.replaceChildren()
  let done = 0
  LESSONS.forEach((lesson, idx) => {
    const unlocked = lessonUnlocked(idx)
    if (lessonComplete(lesson)) done++
    const t = document.createElement('button')
    t.className = 'lesson-tile' + (unlocked ? '' : ' locked')
    const steps = LESSON_STEPS.map((st) => `<i class="${lessonStepDone(lesson.id, st) ? 'done' : ''}"></i>`).join('')
    t.innerHTML = `<div class="l-art">${lessonArt(lesson, idx)}${unlocked ? '' : '<span class="l-lock"><svg><use href="#i-lock"/></svg></span>'}</div>
      <div class="l-body"><div class="l-num">${trHtml('LESSON {0}', idx + 1)}</div><div class="l-title">${lesson.title}</div><div class="l-sub">${unlocked ? (lessonComplete(lesson) ? tr('Completed') : tr('Next: {0}', stepLabel(nextLessonStep(lesson)))) : tr('Locked')}</div><div class="l-steps">${steps}</div></div>`
    t.onclick = () => { if (unlocked) startLessonStep(lesson, nextLessonStep(lesson)); else status(tr('Finish lesson {0} to unlock this one', idx)) }
    rail.appendChild(t)
  })
  if ($('pathNote')) $('pathNote').textContent = tr('{0} of {1} lessons complete', done, LESSONS.length)
}

async function startLessonStep(lesson, step) {
  if (!libraryAllowed(lesson.file)) { songRequests.cancel(); void openPaywall(); return false }
  return openBuiltIn('lesson', lesson.file, (loaded) => {
    song = loaded
    const meta = LIBRARY.find((l) => l.file === lesson.file) || {}
    song.file = lesson.file
    song.title = meta.title || song.title
    song.artist = meta.artist || ''
    resetSession({ lesson: { id: lesson.id, step } })
    player = new Player({ getCtx: audioContext, onState: onPlayerState, onJudgement: onJudgement, onFinish: onFinish })
    loadIntoPlayer(song)
    player.setCountIn(settings.countIn)
    player.setMetronome(settings.metronome)
    player.setView(settings.view)
    player.setNoteLabels(settings.labels)
    player.setHandFilter('both')      // lessons are played with both hands, whatever Hands is set to
    player.setMode(step)
    if (step === 'PRACTISE') { player.setAdvancement(settings.waitMode || 'pauseAndSnap'); player.setRate(0.75) }
    else player.setRate(1)
    // the lesson's section plays once, then the step ends with a result
    player.setSection(lesson.from, lesson.to)
    // from here on a mode change makes this run that step (set up only now: a new
    // player starts in Play)
    player.onState = (ev) => { onPlayerState(ev); syncLessonStep() }
    showScreen('play')
    $('title').textContent = lesson.title
    $('subtitle').textContent = lessonSubtitle(step, player.rate)
    syncHudButtons(); resize(); status(tr('Lesson: press Play'))
  })
}

// The subtitle under a lesson's title: the step, and its speed when not full speed.
const lessonSubtitle = (step, rate) => stepLabel(step) + (step !== 'WATCH' && Math.abs((rate || 1) - 1) > 1e-3 ? dot() + Math.round(rate * 100) + '%' : '')
// The mode can change during a step (the speed track, or keys 1-3): the run then
// counts as the step actually played, so its result is kept where it belongs.
function syncLessonStep() {
  if (!lessonMeta || !player) return
  lessonMeta.step = player.mode
  const sub = lessonSubtitle(player.mode, player.rate)
  if (screen === 'play' && $('subtitle').textContent !== sub) $('subtitle').textContent = sub
}

/* ============================== toolbox exercises ============================== */
function exerciseKey() { return `lumi.exercise.${tb.type}.${tb.tonic}.${tb.hand}` }
function exerciseStars() { return store.get(exerciseKey(), 0) }

function renderToolbox() {
  const tonicWrap = $('tbTonic')
  if (!tonicWrap) return
  // Keep the focused key in the DOM when changing key, hand or exercise.
  if (!tonicWrap.childElementCount) TONICS.forEach((name, i) => {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = () => { tb.tonic = i; renderToolbox() }
    tonicWrap.appendChild(b)
  })
  const select = (btn, on) => {
    btn.classList.toggle('on', on)
    btn.setAttribute('aria-pressed', String(on))
  }
  for (const [i, btn] of [...tonicWrap.children].entries()) select(btn, tb.tonic === i)
  for (const b of document.querySelectorAll('#tbType button')) {
    select(b, b.dataset.t === tb.type)
    b.onclick = () => { tb.type = b.dataset.t; renderToolbox() }
  }
  for (const b of document.querySelectorAll('#tbHand button')) {
    select(b, b.dataset.h === tb.hand)
    b.onclick = () => { tb.hand = b.dataset.h; renderToolbox() }
  }
  $('tbStart').onclick = startExercise
  $('tbInfo').textContent = `${tbInfo().title(TONICS[tb.tonic])}${dot()}${tb.hand === 'both' ? tr('both hands') : tb.hand === 'left' ? tr('left hand') : tr('right hand')}`
  const stars = exerciseStars()
  $('tbStars').textContent = '★'.repeat(starsShown(stars)) + '☆'.repeat(Math.max(0, STAR_SLOTS - starsShown(stars)))
  // the notes you'll play, in order
  const notesEl = $('tbNotes')
  if (notesEl) {
    const steps = tbInfo().steps || tbInfo().chords.map((c) => c[0])
    const labels = exercisePitchLabels(tb.tonic, steps, ['minor', 'harmonic', 'minorarp'].includes(tb.type))
    notesEl.innerHTML = steps.map((st, i) => `<span class="tb-note" style="animation-delay:${i * 0.04}s;background:${COLORS.playground[(tb.tonic + st) % 12]}">${noteNames.symbol(labels[i])}</span>`).join('')
  }
}

// Each chord in turn, two beats long: the root in the left hand, the chord in the right, each
// in its own octave so that all of it fits on 24 keys in every key.
function makeCadenceSong() {
  const beat = 0.75
  const notes = []
  tbInfo().chords.forEach((chord, i) => {
    const start = i * 2 * beat, dur = 2 * beat * 0.9
    const add = (hand, pitch) => notes.push({ pitch, start, dur, vel: 100, hand })
    if (tb.hand !== 'right') add('left', 48 + (tb.tonic + chord[0]) % 12)
    if (tb.hand !== 'left') for (const step of chord) add('right', 60 + (tb.tonic + step) % 12)
  })
  notes.sort((a, b) => a.start - b.start || a.pitch - b.pitch)
  assignFingering(notes, { tempo: 60 / beat })
  return {
    title: `${tbInfo().title(TONICS[tb.tonic])}${dot()}${tb.hand === 'both' ? tr('both hands') : tb.hand === 'left' ? tr('left hand') : tr('right hand')}`,
    notes, windows: null, duration: 8 * beat, tempo: 60 / beat, artist: tr('Exercise')
  }
}

function makeExerciseSong() {
  if (tbInfo().chords) return makeCadenceSong()
  const steps = tbInfo().steps
  const seq = [...steps, ...[...steps].slice(0, -1).reverse()]
  const interval = 0.5                // one note a beat at 120 BPM
  // the left hand plays an octave below the right
  const part = (hand, t0) => seq.map((step, i) => ({
    pitch: (hand === 'left' ? 48 : 60) + tb.tonic + step, start: t0 + i * interval, dur: interval * 0.85, vel: 100, hand
  }))
  let notes = part(tb.hand === 'left' ? 'left' : 'right', 0)
  let windows = null
  let hands = tb.hand === 'left' ? tr('left hand') : tr('right hand')
  if (tb.hand === 'both') {
    notes = [...part('left', 0), ...part('right', 0)].sort((a, b) => a.start - b.start)
    // Hands together needs both octaves on the keys at once. On 24 keys a one-octave scale
    // or arpeggio an octave apart spans 25, so it is played left hand, then right
    // hand, and the keys move up an octave in the bar's rest between the two.
    const pitches = notes.map((n) => n.pitch)
    const lo = Math.min(...pitches), hi = Math.max(...pitches)
    if (hi < Math.floor(lo / 12) * 12 + kbKeys()) hands = tr('both hands')
    else {
      const leftEnd = seq.length * interval
      notes = [...part('left', 0), ...part('right', leftEnd + 4 * interval)]
      windows = [{ at: 0 }, { at: leftEnd }]
      hands = tr('left, then right')
    }
  }
  assignFingering(notes, { tempo: 120 })   // the notes are 0.5 s apart
  return {
    title: `${tbInfo().title(TONICS[tb.tonic])}${dot()}${hands}`,
    notes,
    windows,
    duration: notes[notes.length - 1].start + interval,
    tempo: 60 / interval,           // the count-in and the click agree with the notes
    artist: tr('Exercise')
  }
}

function startExercise() {
  initAudio()
  resetSession({ exercise: { type: tb.type, tonic: tb.tonic, hand: tb.hand } })
  song = makeExerciseSong()
  song.file = exerciseKey()
  // a left-then-right exercise moves the keyboard up for the right hand (and back on a restart)
  const onWindow = (start) => { if (song) song.fitStart = start; setKeyboardWindow(start) }
  player = new Player({ getCtx: audioContext, onState: onPlayerState, onJudgement: onJudgement, onFinish: onFinish, onWindow })
  loadIntoPlayer(song)
  player.setMode('PRACTISE')
  player.setAdvancement(settings.waitMode || 'pauseAndSnap')
  player.setCountIn(settings.countIn)
  player.setMetronome(settings.metronome)
  player.setView(settings.view)
  player.setNoteLabels(settings.labels)
  player.setHandFilter(tb.hand === 'both' ? 'both' : tb.hand)
  showScreen('play')
  $('title').textContent = song.title
  $('subtitle').textContent = tr('Toolbox exercise')
  syncHudButtons(); resize()
  status(song.windows ? tr('Left hand first, then the keys move up for the right. Press Play.') : tr('Exercise ready. Press Play.'))
}

/* ============================== hand placement (hand-guide.js) ============================== */
// "Meet your fingers" (the course's hand-intro item) and "Place your hands" before a song. The keys light one finger
// at a time (restFrame / buildKeyFrame, and the note lights for keyboards without frames), the card
// (hand-guide-view.js) shows which finger, and handleNoteOn hands every press here while a guide runs, so a guide
// press never starts or scores a song. The app trusts the finger and checks the key.
let handGuideRun = null          // { kind: 'intro'|'song', guide: HandGuide|null, hint, tone, timer, ... }
let handGuideShownKey = ''       // the last start position shown this session (startPositionKey)
let handGuideStartPlayer = null  // beginner guide already offered for the current start
let handGuideAfterIntro = false  // the song started right after a hand-intro skips the guide
let handIntroNextStarted = false // runCourseItem ran (the course moved on by itself after the intro)
const FINGER_WORDS = ['', tr('thumb'), tr('pointer finger'), tr('middle finger'), tr('ring finger'), tr('little finger')]
const noteLetter = (p) => noteName(p).replace(/-?\d+$/, '')
const handGuideView = mountHandGuideView({
  onSkip: () => handGuideSkip(),
  onNext: () => handGuideNext(),
  onKey: (p) => { handleNoteOn(p, 90, 0); setTimeout(() => handleNoteOff(p, 0), 180) }   // the drawn keys play like the real ones
})
const courseExamRun = () => !!(courseRun && COURSE.levels.some((L) => L.exam && L.exam.id === courseRun.ownerId))

// The C for a five-finger position that fits the keys, nearest `prefer` (60 right hand, 48 left); null when none fits.
function fitHandC(start, count, prefer) {
  let best = null
  for (let c = Math.ceil(start / 12) * 12; c + 7 < start + count; c += 12) if (best == null || Math.abs(c - prefer) < Math.abs(best - prefer)) best = c
  return best
}
// C D E F G: right hand 1 -> 5 from C; left hand 5 -> 1 (little finger on C)
function fiveFingerTargets(c, hand) {
  const steps = [0, 2, 4, 5, 7]
  return steps.map((d, i) => ({ pitch: c + d, finger: hand === 'left' ? 5 - i : i + 1, hand }))
}

// ----- the course item -----
function startHandIntro(run) {
  if (handGuideRun) endHandGuide('cancel')
  if (player && player.active) { player.pause(); clearMidiLights(); stopBacking(); syncHudButtons() }
  const hand = run.item.params.hand === 'left' ? 'left' : 'right'
  const start = kbBase(), count = kbKeys()
  const c = fitHandC(start, count, hand === 'left' ? 48 : 60)
  // the drawn keys: the whole row up to 49 keys (one LUMI, two snapped together, a PartyKeys 36 or a 49-key board look like the
  // one on the desk; only C and finger numbers carry labels, so 29 white keys still fit a phone), else two octaves around the hand
  const mini = count <= 49 ? { start, count } : (() => { const s0 = Math.max(start, (c == null ? 60 : c) - 12); return { start: s0, count: Math.min(25, start + count - s0) } })()
  handGuideRun = { kind: 'intro', run, hand, c, mini, start, count, findC: !!run.item.params.findC, step: 'numbers', guide: null, hint: '', tone: '', timer: 0 }
  handGuideRun.unBack = nav.pushOverlay(() => finishHandIntro('back'))
  console.log('HANDGUIDE intro ' + hand + ' window=' + start + '+' + count + ' c=' + c)
  renderHandIntro()
}
function handIntroStep(step) {
  const r = handGuideRun
  if (!r || r.kind !== 'intro') return
  clearTimeout(r.timer)
  Object.assign(r, { step, hint: '', tone: '' })
  if (step === 'findC') {
    const cs = cTargets(r.start, r.count)
    if (!cs.length) return handIntroStep('place')
    r.guide = new HandGuide(cs.map((pitch) => ({ pitch, finger: 0, hand: r.hand })), { anyOf: true })
  } else if (step === 'place') {
    if (r.c == null) { r.guide = null; return handIntroStep('curve') }
    r.guide = new HandGuide(fiveFingerTargets(r.c, r.hand))
  }   // 'curve' keeps the placed keys lit
  renderHandIntro()
}
function renderHandIntro() {
  const r = handGuideRun
  if (!r || r.kind !== 'intro') return
  const handWord = r.hand === 'left' ? tr('Left hand') : tr('Right hand')
  const marks = new Map()
  if (r.guide) for (const [pitch, e] of r.guide.overlay(0, { reduceMotion: true })) marks.set(pitch, e)
  const keys = { ...r.mini, marks }
  let v
  if (r.step === 'numbers') {
    v = { title: tr('Your fingers have numbers'), line: tr('Your thumb is 1 and your little finger is 5, on both hands.'), finger: 'all', keys: null, next: tr('Next') }
  } else if (r.step === 'findC') {
    v = { title: tr('Find {C}'), line: tr('{C} is the white key just left of the two black keys. Press any {C}.'), finger: 0, keys }
  } else if (r.step === 'place') {
    const t = r.guide && r.guide.current()
    v = t
      ? { title: tr('Finger {0} on {1}', t.finger, noteLetter(t.pitch)), line: tr('{0}: press the lit key with your {1}.', handWord, FINGER_WORDS[t.finger]), finger: t.finger, keys }
      : { title: tr('Your hand is in place'), line: tr('Five fingers on five keys, {C} to {G}.'), finger: 'all', keys }
  } else {
    v = { title: tr('Keep your fingers curved'), line: tr('Like holding a small ball, with your wrists level with the keys.'), finger: 'all', keys: r.guide ? keys : null, next: tr('Done'),
      hint: r.c == null ? tr('Your keys don’t reach this hand position yet. Move up an octave to try it later.') : '' }
  }
  handGuideView.show({ mode: 'intro', kicker: r.step === 'place' ? handWord : tr('Meet your fingers'), hand: r.hand, hint: r.hint, tone: r.tone, next: null, skip: tr('Skip'), ...v, ...(r.hint ? { hint: r.hint } : {}) })
}
// how: 'done' | 'skip' record the item and move on; 'back' | 'cancel' just close it (nothing is recorded)
function finishHandIntro(how = 'done') {
  const r = handGuideRun
  if (!r || r.kind !== 'intro') return
  clearTimeout(r.timer)
  r.unBack?.()
  handGuideRun = null
  handGuideView.hide()
  if (how === 'back' || how === 'cancel') { console.log('HANDGUIDE intro ' + how); setTimeout(() => homeLight?.resume(), 0); return }     // the hand guide covered Home: its rail repaints (after the setup, if that is what cancelled it)
  // The intro set the next piece's position for players who only guide on a change.
  handGuideAfterIntro = true
  if (r.c != null) handGuideShownKey = startPositionKey(fiveFingerTargets(r.c, r.hand))
  console.log('HANDGUIDE intro ' + how)
  handIntroNextStarted = false
  course.record(r.run.ownerId, r.run.item, { accuracy: 1 })   // starts the next activity (course-ui.js record)
  if (!handIntroNextStarted && course.view.itemId == null) course.returnToOwner(r.run.ownerId)
}

// ----- before a song -----
// Targets from the opening phrase (fingering.js numbers), for the hand being played, on the keys in view.
function songGuideTargets() {
  if (!player || !song || !Array.isArray(song.notes)) return []
  const from = player.sectionStart || 0
  let notes = song.notes.filter((n) => n && Number.isFinite(n.start) && n.start >= from - 1e-3)
  if (!notes.some((n) => n.finger >= 1)) { notes = notes.map((n) => ({ ...n })); assignFingering(notes, { tempo: song.tempo || 120 }) }
  return guideTargets(notes.map((n) => ({ pitch: n.pitch, time: n.start, hand: n.hand === 'left' ? 'left' : 'right', finger: n.finger })),
    { hand: player.handFilter || 'both', windowStart: player.windowStart, windowKeys: player.windowKeys })
}
// Before a fresh start, guide beginners each time and others when their hand position changes.
// Returns true when the guide took over; `then` runs once it is done or skipped.
function maybeGuideHands(then = null) {
  const after = handGuideAfterIntro
  handGuideAfterIntro = false
  const beginner = settings.experience === 'new'
  if (handGuideRun) return handGuideRun.kind === 'song'
  if ((after && !beginner) || !handGuideOn(settings.handGuide, { experience: settings.experience })) return false
  if (!player || !song || freeplay || screen !== 'play' || player.mode === 'WATCH' || player.active) return false
  if (gameMeta || exerciseMeta || courseExamRun() || document.body.classList.contains('tv-on') || tourIsOpen() || setup.open) return false
  if (!player.finished && player.position > (player.sectionStart || 0) + 1e-3) return false   // a resume, not a start
  const targets = songGuideTargets()
  if (!targets.length) return false
  const key = startPositionKey(targets)
  if (key === handGuideShownKey && (!beginner || handGuideStartPlayer === player)) return false
  handGuideShownKey = key
  handGuideStartPlayer = player
  handGuideRun = { kind: 'song', guide: new HandGuide(targets), then, hint: '', tone: '', timer: 0 }
  console.log('HANDGUIDE song ' + key)
  renderSongGuide()
  syncHudButtons()
  return true
}
function renderSongGuide() {
  const r = handGuideRun
  if (!r || r.kind !== 'song') return
  const t = r.guide.current()
  handGuideView.show(t
    ? { mode: 'song', kicker: tr('Place your hands'), title: tr('Finger {0} on {1}', t.finger, noteLetter(t.pitch)), line: tr('{0}: press the lit key with your {1}.', t.hand === 'left' ? tr('Left hand') : tr('Right hand'), FINGER_WORDS[t.finger]), finger: t.finger, hand: t.hand, hint: r.hint, tone: r.tone, keys: null, next: null, skip: tr('Skip') }
    : { mode: 'song', kicker: tr('Place your hands'), title: tr('Ready'), line: tr('Your hands are in place.'), finger: null, hand: 'right', hint: r.hint, tone: r.tone, keys: null, next: null, skip: null })
}
// reason: 'done' | 'skip' (then runs) | 'cancel' (left the player, another song: nothing runs)
function endHandGuide(reason, runThen = true) {
  const r = handGuideRun
  if (!r) return
  if (r.kind === 'intro') return finishHandIntro(reason)
  clearTimeout(r.timer)
  handGuideRun = null
  handGuideView.hide()
  console.log('HANDGUIDE song ' + reason)
  if (reason === 'cancel') { handGuideStartPlayer = null; return }
  if (runThen && r.then) r.then()
  else if (player && screen === 'play') status(player.armed ? tr('Ready: play the lit key to start. The song waits for you') : tr('Ready. Press Play.'), null, 'ready')
  syncHudButtons()
}
// The hands or the keys changed under "Place your hands": its targets are stale. Start over for the new position
// (armed Wait mode now, else on the next Play).
function reguideAfterChange() {
  if (!handGuideRun || handGuideRun.kind !== 'song') return
  endHandGuide('cancel')
  handGuideShownKey = ''
  setTimeout(() => { if (player && player.armed && screen === 'play') maybeGuideHands() }, 0)
}
function cancelSongGuide() { if (handGuideRun && handGuideRun.kind === 'song') endHandGuide('cancel') }
function handGuideSkip() {
  const r = handGuideRun
  if (!r) return
  haptic('light')
  if (r.kind === 'intro') finishHandIntro('skip')
  else endHandGuide('skip')
}
function handGuideNext() {
  const r = handGuideRun
  if (!r || r.kind !== 'intro') return
  haptic('light')
  if (r.step === 'numbers') handIntroStep(r.findC ? 'findC' : 'place')
  else if (r.step === 'curve') finishHandIntro('done')
}
// A key pressed while a guide runs (handleNoteOn). A wrong key only gets a gentle hint.
function handGuidePress(pitch) {
  const r = handGuideRun
  if (!r || !r.guide) return
  const res = r.guide.press(pitch)
  if (res === 'ignored') return
  const render = r.kind === 'intro' ? renderHandIntro : renderSongGuide
  if (res === 'wrong') {
    Object.assign(r, { tone: 'warn', hint: r.kind === 'intro' && r.step === 'findC' ? tr('That was {0}. Look for the two black keys, then the white key on their left.', noteLetter(pitch)) : tr('That was {0}. Try the lit key.', noteLetter(pitch)) })
    return render()
  }
  haptic('light')
  if (res === 'ok') { Object.assign(r, { hint: '', tone: '' }); return render() }
  clearTimeout(r.timer)
  if (r.kind === 'intro') {
    Object.assign(r, { tone: 'ok', hint: r.step === 'findC' ? tr('That’s {C}. Well found!') : tr('Nice. Your hand is in place.') })
    render()
    r.timer = setTimeout(() => { if (handGuideRun === r) handIntroStep(r.step === 'findC' ? 'place' : 'curve') }, 1200)
  } else {
    Object.assign(r, { tone: 'ok', hint: tr('Off you go!') })
    render()
    r.timer = setTimeout(() => { if (handGuideRun === r) endHandGuide('done') }, 700)
  }
}
// 'auto' turns itself off after five good runs in a row (not Watch, not one hand of a two-hand song, not an exam or game)
function noteHandGuideRun(summary) {
  if (settings.handGuide !== 'auto') return
  // a hand filtered out of a song that has notes for it does not count; a one-hand piece played with that hand does
  const hand = player ? player.handFilter : 'both'
  const filtered = hand !== 'both' && !!(song && song.handCounts && song.handCounts[hand === 'left' ? 'right' : 'left'])
  const counted = !!summary.totalNotes && !!player && !filtered && !gameMeta && !exerciseMeta && !courseExamRun()
  const { runs, turnOff } = autoOffUpdate(settings.handGuideRuns || 0, { accuracy: summary.overallAccuracy || 0, counted })
  settings.handGuideRuns = turnOff ? 0 : runs
  if (turnOff) {
    settings.handGuide = 'off'
    syncLevelSettings()
    console.log('HANDGUIDE auto off')
    setTimeout(() => status(tr('You place your hands well now, so hand placement is off. Turn it back on in Settings, Practice, Hand placement')), 2500)
  }
  saveSettings()
}
// Lights: the next finger pulses in its hand colour, placed keys stay dim; every other key is dark while a guide runs
const GUIDE_PLACED_LEVEL = 0.22
const guideRgb = (e) => hexToRgb(e.hand === 'left' ? COLORS.hand.left : COLORS.hand.right)
function handGuideOverlay(pulseHz = 1) {
  return handGuideRun && handGuideRun.guide ? handGuideRun.guide.overlay(performance.now(), { pulseHz, reduceMotion: prefersReducedMotion() }) : null
}
function drawHandGuide(frame, base) {
  const map = handGuideOverlay()
  if (!map) return
  for (const [pitch, e] of map) {
    const i = pitch - base
    if (i < 0 || i >= frame.length) continue
    const rgb = guideRgb(e)
    frame[i] = brighter(frame[i], e.kind === 'placed' ? dimRgb(rgb, GUIDE_PLACED_LEVEL) : e.on ? rgb : dimRgb(rgb, 0.08))
  }
}
// Keyboards lit by MIDI notes: the pulse toggles once a second at most (Bluetooth MIDI), steady under reduce motion
function addHandGuideNoteLights(desired) {
  const map = handGuideOverlay(0.5)
  if (!map) return
  for (const [pitch, e] of map) {
    const v = noteLightColour(guideRgb(e))
    desired.set(pitch, e.kind === 'placed' || !e.on ? asNext(v) : v)
  }
}
// The player's drawn keys during "Place your hands": the pulsing key as a key to press, placed keys as next notes
function songGuideScene() {
  const map = handGuideRun && handGuideRun.kind === 'song' ? handGuideOverlay() : null
  if (!map) return null
  const need = new Set(), waitNotes = [], placed = []
  for (const [pitch, e] of map) {
    if (e.kind === 'placed') placed.push({ pitch, hand: e.hand, start: -1e6, dur: 0 })
    else { waitNotes.push({ pitch, hand: e.hand, start: -1e6, dur: 0 }); if (e.on) need.add(pitch) }   // start/dur: no falling bar is drawn for it
  }
  return { need, waitNotes, placed }
}

/* ============================== course items ============================== */
// The course hands an item here to play it. Toolbox exercises and pieces run in the practice
// player, note games in the quiz screen; onFinish / finishQuiz report the result to the course.
function runCourseItem(item, ctx) {
  songRequests.cancel()
  const p = item.params
  const run = { ownerId: ctx.ownerId, item }
  handIntroNextStarted = true
  try {
    if (item.type === 'hand-intro') return startHandIntro(run)
    if (item.type === 'notegame') {
      const g = NOTE_GAMES.find((x) => x.id === p.game)
      if (!g) throw new Error('unknown game ' + p.game)
      return startQuiz({ ...g, names: p.names, mode: p.mode }, { ...run, rounds: p.rounds || 10 })
    }
    if (item.type === 'piece') {
      return startCoursePiece(run, ctx.levelNum).then((opened) => {
        // the first lesson's first piece: a short tour of the controls, once (not under the self-test, which drives the page itself)
        if (opened && p.watchFirst && ctx.levelNum === 1 && courseRun && courseRun.item === item && !location.search.includes('selftest')) maybeStartTour()
      })
    }
    if (EXERCISE_TYPES.has(item.type)) return startCourseExercise(run)
    if (PLAYER_TYPES.has(item.type)) {
      Object.assign(tb, { type: p.tb.type, tonic: p.tb.tonic, hand: p.tb.hand })
      startExercise()
      courseRun = run
      $('title').textContent = item.title
      $('subtitle').textContent = tr('Course{0}aim for {1}', dot(), passText(item))
      return
    }
    status(tr('That kind of exercise is coming soon'))
  } catch (e) { status(tr('Could not start: {0}', e.message)) }
}
// echo, rhythm, ear and sight run on their own screen. Every note you play (MIDI, the on-screen keys, the
// computer keys) comes through handleNoteOn, which hands it to exercise.input; the sound it makes there
// is the normal key sound. The caller supplies the host: what saves the result, the labels, where Back goes.
// The course saves with course.record (below); Practice saves into 'lumi.practice' only (startPracticeExercise).
function startCourseExercise(run) {
  const { item, ownerId } = run
  courseExerciseRun = run
  practiceRun = null
  mountExerciseScreen(item, {
    title: course.ownerTitle(ownerId),
    record: (r) => { const res = course.record(ownerId, item, r); markCalm(res && res.passed); return res },
    next: (passed) => course.nextAction(ownerId, item.id, passed),
    back: () => course.returnToOwner(ownerId)
  })
}
function mountExerciseScreen(item, host) {
  initAudio()
  showScreen('exercise')
  if (IS_IOS) $('exerciseBackLabel').textContent = practiceRun ? tr('Practice') : tr('Course')
  const ctxNow = () => { const c = audioContext(); return c ? c.currentTime : 0 }
  const deps = {
    now: () => performance.now(),
    press: (p) => handleNoteOn(p, 90, SCREEN_CHANNEL),
    release: (p) => handleNoteOff(p, SCREEN_CHANNEL),
    schedule: (p, vel, off, dur) => { if (audioContext()) scheduleNote(p, vel, ctxNow() + Math.max(0.01, off), dur) },
    click: (accent, delay) => { if (audioContext()) click(accent, ctxNow() + Math.max(0, delay)) },
    stopSound: () => { cancelScheduled(); cancelClicks() },
    latencyMs: () => Math.min(200, Math.round((latencyInfo().output || 0) * 1000))
  }
  exercise = mountExercise($('screen-exercise'), { item, deps, host })
  $('screen-exercise').scrollTop = 0
}

/* ============================== practice ============================== */
// The Practice tab: Playground, the four exercises as stand-alone rounds, Scales & chords, Games and a metronome.
// A Practice round runs on the same exercise screen as the course, with its own host: the result goes to
// 'lumi.practice' and nothing else. It never sets courseRun or courseExerciseRun, which every course.record
// call site depends on, and it never calls course.record.
const practiceStats = () => parseStats(store.get(STATS_KEY, null))
const savePracticeStats = (stats) => store.set(STATS_KEY, stats)
function startPracticeExercise(activity, level) {
  const item = activity.makeItem(level, Math.random)
  courseExerciseRun = null
  practiceRun = { activity, level, item }
  let last = 0
  const back = () => showScreen('practice')
  mountExerciseScreen(item, {
    title: tr('Back to Practice'),
    againLabel: tr('Again'),
    record: ({ accuracy }) => {
      last = accuracy
      savePracticeStats(recordResult(practiceStats(), activity.id, level, accuracy, Date.now()))
      return { passed: accuracy >= (item.passAt.accuracy ?? 0.8) }
    },
    next: () => (last >= HARDER_AT && level < activity.levels
      ? { label: tr('Harder'), primary: true, go: () => startPracticeExercise(activity, level + 1) }
      : { label: tr('Back to Practice'), primary: false, go: back }),
    back
  })
}
// The Jam screen's connections to the app. Keyboard notes reach it through handleNoteOn/handleNoteOff/handleMidiMessage
// (routeToJam), lights through jamLit (read by idleNoteLights, restFrame and partyTargetBase), saving through the same store as everything else.
function jamDeps() {
  return {
    audio: { audioContext, initAudio, createTrack, jamFx, click, instrumentList, sampledPianoStatus, cancelClicks },
    store,
    // always there: jamLit only says what to light, and each light route (frames, Note On, a PartyKeys) checks its own keyboard. A check
    // made here would leave out a PartyKeys, and any keyboard connected while Jam is open.
    lights: { show: (pitches) => { jamLit = new Set(pitches) }, clear: () => { jamLit = new Set() } },
    exit: () => { nav.back() },
    download: (name, bytes, mime) => downloadFile(new Blob([bytes], { type: mime }), name)
  }
}
const routeToJam = () => screen === 'jam' && !!jamUi && !setup.open && !tourIsOpen()   // setup's "play a key to test" and the tour stay out of Jam
// The keys of the keyboard Jam's scale lock lights (and only those the keyboard has).
function jamLitPitches() {
  if (!jamLit.size || screen !== 'jam') return []
  const base = kbBase(), end = base + kbKeys()
  return [...jamLit].filter((p) => p >= base && p < end)
}
// One launch callback per 'screen' activity of the registry; the registry entry names it by id.
const PRACTICE_SCREENS = {
  playground: () => startFreeplay(),
  toolbox: () => showScreen('toolbox'),
  games: () => showScreen('games'),
  jam: () => { initAudio(); showScreen('jam') },
  metronome: () => {
    showScreen('practice')
    const panel = practiceUi.openMetronome()
    if (panel) {
      panel.scrollIntoView({ block: 'center' })
      panel.querySelector('button')?.focus()
    }
  }
}
function launchPractice(activity, level = 0) {
  if (screen !== 'practice') showScreen('practice', { tab: true })      // Back from the round lands on the Practice tab
  if (activity.kind === 'exercise') return startPracticeExercise(activity, level || suggestLevel(practiceStats(), activity.id))
  const go = PRACTICE_SCREENS[activity.id]
  if (!go) return status(tr('{0} is not available yet', activity.title))
  savePracticeStats(recordUse(practiceStats(), activity.id, Date.now()))
  go()
}
practiceUi = mountPractice($('screen-practice'), {
  activities: ACTIVITIES,
  getStats: () => store.get(STATS_KEY, null),
  setStats: savePracticeStats,
  launch: launchPractice,
  audio: { init: initAudio, now: () => { const c = audioContext(); return c ? c.currentTime : 0 }, click, cancelClicks }
})
const PR_GLYPHS = { playground: 'i-keys', ear: 'i-note', rhythm: 'i-metro', sight: 'i-sheet', echo: 'i-loop', toolbox: 'i-hands', games: 'i-play', jam: 'i-loop', metronome: 'i-metro' }
function renderPracticeRail() {
  const list = $('practiceRailList')
  if (!list) return
  const stats = practiceStats()
  list.replaceChildren(...railPicks(stats, 4).map((a) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'pr-chip'
    b.dataset.id = a.id
    const g = document.createElement('i'); g.className = 'pr-glyph'; g.setAttribute('aria-hidden', 'true')
    g.innerHTML = `<svg><use href="#${PR_GLYPHS[a.id] || 'i-practice'}"/></svg>`
    const t = document.createElement('b'); t.textContent = a.title
    const d = document.createElement('span'); d.textContent = a.kind === 'exercise' ? tr('{0} Level {1} next.', a.blurb, suggestLevel(stats, a.id)) : a.blurb
    b.append(g, t, d)
    b.onclick = () => launchPractice(a)
    return b
  }))
}
async function startCoursePiece(run, levelNum) {
  const { item } = run, p = item.params
  initAudio()
  if (p.song) {
    // lessons name a registered library id; a raw file path from older data still opens
    const meta = LIBRARY.find((l) => l.id === p.song || l.file === p.song) || null
    const file = meta ? meta.file : /\.(xml|musicxml|midi?)$/i.test(p.song) ? p.song : null
    if (!file) { status(tr('That piece is not in the library')); return false }
    return openBuiltIn('piece', file, (s) => {
      if (meta?.tempoScale) applyTempoScale(s, meta.tempoScale)
      return playCoursePiece(run, levelNum, s, file, meta)
    })
  }
  return playCoursePiece(run, levelNum, buildPieceSong(p, item.title))
}
function playCoursePiece(run, levelNum, s, sourceFile = '', meta = null) {
  const { item } = run, p = item.params
  if (typeof cancelSongGuide === 'function') cancelSongGuide()   // typeof: scripts/test-course.js runs this function on its own
  resetSession()
  song = s
  song.file = ''                    // not a library song: no best score, sheet or guided practice for it
  sessionLibraryFile = sourceFile   // set after resetSession cleared it: where a placement/course piece came from
  if (meta && meta.licence) { song.credit = mutopiaCredit(meta); song.creditSource = meta.source; song.heavy = !!meta.heavy }
  song.title = item.title
  song.artist = tr('Course')
  if (levelNum >= 6 && song.notes.length) {
    let low = 127, high = 0
    for (const { pitch } of song.notes) { low = Math.min(low, pitch); high = Math.max(high, pitch) }
    const start = Math.floor(low / 12) * 12
    run.screenWindow = { start, keys: high - start + 1 }
  }
  courseRun = run
  player = new Player({ getCtx: audioContext, onState: onPlayerState, onJudgement: onJudgement, onFinish: onFinish })
  loadIntoPlayer(song)
  player.setMode(p.watchFirst ? 'WATCH' : 'PRACTISE')
  player.setAdvancement(settings.waitMode || 'pauseAndSnap')
  player.setCountIn(p.watchFirst ? 0 : settings.countIn)
  player.setMetronome(settings.metronome)
  player.setView(settings.view)
  player.setNoteLabels(settings.labels)
  player.setHandFilter(pieceHand(p))
  if (p.from != null && p.to != null) player.setSection(p.from, p.to)
  showScreen('play')
  $('title').textContent = item.title
  $('subtitle').textContent = p.watchFirst ? tr('Watch, then play') : tr('Course{0}aim for {1}{2}', dot(), passText(item), song.credit ? dot() + song.credit : '')
  $('subtitle').title = song.credit ? song.credit + (song.creditSource ? ' (' + song.creditSource + ')' : '') : ''
  syncHudButtons(); resize()
  status(p.watchFirst ? tr('Press Play to listen and follow the keys') : tr('Ready: play the lit key to start. The song waits for you'), null, p.watchFirst ? null : 'ready')
  if (!p.watchFirst && typeof maybeGuideHands === 'function') maybeGuideHands()
  return true
}

/* ============================== song loading ============================== */
// A built-in song's file as the loader wants it: MIDI is binary, MusicXML is text
async function fetchLibraryFile(file, signal) {
  const res = await fetch('songs/' + file, { signal })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return /\.midi?$/i.test(file) ? { name: file, arrayBuffer: () => res.arrayBuffer() } : { name: file, text: () => res.text() }
}
function openBuiltIn(kind, file, start, options) {
  return songRequests.open(kind, async signal => loadSongFile(await fetchLibraryFile(file, signal), options), start)
}
function retryPlayerLoad(kind, error, signal) {
  recordDiagnosticFailure('Player', 'Open ' + kind, error)
  const detail = kind === 'saved song'
    ? tr('Keylight couldn’t read your saved songs. Try again or return to the library.')
    : tr('Keylight couldn’t read the file. Try again or choose something else.')
  const title = {
    song: tr('Couldn’t open this song'), 'saved song': tr('Couldn’t open this saved song'),
    game: tr('Couldn’t open this game'), lesson: tr('Couldn’t open this lesson'), piece: tr('Couldn’t open this piece')
  }[kind]
  return askConfirm(title || tr('Couldn’t open this file'), detail, tr('Try again'), false, signal)
}
async function openLibrary(file) {
  if (!libraryAllowed(file)) { songRequests.cancel(); void openPaywall(); return false }
  const meta = LIBRARY.find((l) => l.file === file) || {}
  return openBuiltIn('song', file, (loaded) => {
    song = loaded
    if (song.ticks) addMidiScore(song, meta.id)
    if (meta.tempoScale) applyTempoScale(song, meta.tempoScale)   // Mutopia default tempo (docs/SONG-TEMPOS.md)
    song.file = file
    song.title = meta.title || song.title
    song.artist = meta.artist || ''
    if (meta.licence) { song.credit = mutopiaCredit(meta); song.creditSource = meta.source; song.heavy = !!meta.heavy }
    pushRecent(file)
    startSong()
  }, { ticks: !!meta.mutopiaId })
}

async function openImported(id) {
  return songRequests.open('saved song', signal => getImported(id, signal), async (rec) => {
    if (!rec) status(tr('That song is no longer in your library'))
    if (!rec || libraryReadFailed) {
      const refresh = loadImportedLibrary().catch(error => {
        recordDiagnosticFailure('Storage', 'Refresh saved songs', error)
        status(tr('Saved song library unavailable. Open Songs and try again.'))
      })
      if (!rec) { await refresh; return false }
    }
    if (HAS_COVERS && rec.coverRaw) rec = rearrangeCover(rec, rec.coverArrangement?.difficulty || 'easy', coverKeyRange())
    const { notes, appNotes } = applyPartRoles(rec)
    song = { title: rec.title, artist: rec.artist, notes, appNotes, duration: rec.duration, tempo: rec.tempo,
      timeSignature: rec.timeSignature || null, parts: rec.parts || null, partRoles: appliedRoles(rec), hasParts: !rec.coverRaw && songParts(rec).length > 0, bars: rec.bars || null, score: rec.score || null,
      cover: rec.cover, coverRaw: rec.coverRaw, coverArrangement: rec.coverRaw ? rec.coverArrangement : null, lyricWords: rec.lyricWords, lyrics: rec.lyrics,
      lyricsFromFile: rec.lyricsFromFile, audio: rec.audio, source: rec.source, file: rec.file, importedId: rec.id }
    pushRecent(rec.file)
    startSong()
  })
}

async function openFile(file) {
  return songRequests.open('song', () => loadSongFile(file), (loaded) => {
    song = loaded
    song.file = file.name
    song.artist = song.artist || tr('Imported')   // a score's composer beats the placeholder
    startSong()
  })
}

// Every song, lesson, game or exercise start clears what the last one left behind:
// free play, game/lesson/exercise state and any light ceremony still running.
function resetSession({ exercise = null, lesson = null, game = null } = {}) {
  loopPanel?.close(false)
  lyricsEditor.close()
  sessionLibraryFile = ''   // a practice or inline course piece has no library file behind it
  cancelSongGuide()
  guided.reset()
  performanceControls?.panic()
  cameraCoach?.reset()
  $('editSong').disabled = true
  endTake('another song')
  takeDeclined = null
  mediaToken++
  invalidateBackingLoads()
  unloadRecording()            // the last song's recording; stems attached in Settings stay
  stopBacking()
  recordingEpoch = -1
  backingEpoch = -1
  backdropImg = null
  $('lyrics').classList.add('hidden')
  $('btnLyrics').classList.add('hidden')
  hideSheet()
  freeplay = false
  exerciseMeta = exercise
  courseRun = null
  setKeyCount(kbKeys())
  lessonMeta = lesson
  gameMeta = game
  cancelCeremony()
  hideResults()
}

// Load a song and move the keyboard's octave to the song's window of keys.
function loadIntoPlayer(song, preserveTransport = false) {
  scheduler.reset()
  const range = playerRange()
  setKeyCount(range.keys)
  const start = HAS_COVERS ? song.coverArrangement?.keyRange.lo ?? range.start : range.start
  if (preserveTransport) player.replaceArrangement(song, start, range.keys)
  else {
    player.windowKeys = range.keys
    player.load(song, start)
  }
  song.fitStart = player.windowStart
  if (range.start != null) hintOffKeys(song, range.start)
  setKeyboardWindow(song.fitStart)
  song.handCounts = player.handCounts()     // notes per hand on the keys: Hands skips an empty one
  // a recording cannot play as slowly as notes can, so a slower speed kept from another song stops at its limit
  const rate = settings.rate && settings.rate !== 1 ? (song.audio ? Math.max(settings.rate, clampRate(settings.rate, true)) : settings.rate) : 1
  if (rate !== 1) player.setRate(rate)
}

let lastSongKey = null, playHintDismissed = ''
function startSong() {
  cancelSongGuide()
  handGuideAfterIntro = false   // a library song is never "right after" a lesson's intro
  cancelLightTest()
  resetSession()
  initAudio()
  applySongMedia(song)
  player = new Player({
    getCtx: audioContext,
    onState: onPlayerState,
    onJudgement: onJudgement,
    onFinish: onFinish
  })
  loadIntoPlayer(song)
  player.setCountIn(settings.countIn)
  player.setMetronome(settings.metronome)
  player.setView(settings.view)
  player.setNoteLabels(settings.labels)
  // A different song opens with both hands (a single-hand filter left over from the last song hid half the notes); the view is a preference and stays
  const songKey = String(song.importedId || song.file || song.title || '')
  if (songKey !== lastSongKey) { lastSongKey = songKey; if (settings.hands !== 'both') { settings.hands = 'both'; saveSettings() } playHintDismissed = '' }
  // Hands stays as you set it, but a song without that hand's part opens with both
  const missing = settings.hands !== 'both' && !!song.handCounts && !song.handCounts[settings.hands]
  player.setHandFilter(missing ? 'both' : settings.hands)
  player.setAdvancement(settings.waitMode || 'pauseAndSnap')
  // brand new players (the setup's level answer) start in Wait mode: the song waits for every note
  if (settings.experience === 'new' && !song.audio) player.setMode('PRACTISE')
  bandEvents = computeBand(song); resetBand(0)
  showScreen('play')
  tvSyncLayout()
  $('title').textContent = song.title
  $('subtitle').textContent = [artistLabel(song), countText(song.notes.length, '{0} note', '{0} notes'), song.credit, song.heavy && tr('long piece')].filter(Boolean).join(dot())
  $('subtitle').title = song.credit ? song.credit + (song.creditSource ? ' (' + song.creditSource + ')' : '') : ''
  applySheet()
  syncHudButtons()
  resize()
  status(missing ? noHandPart(settings.hands) : song.source === 'audio' ? tr('Ready. The recording plays along. Press Play.') : player.armed ? tr('Ready: play the lit key to start. The song waits for you') : tr('Ready. Press Play.'), null, missing ? null : song.source === 'audio' ? 'audio-ready' : 'ready')
  guided.onSongLoaded()
  if (player.armed) maybeGuideHands()   // Wait mode starts on the first key: place the hands now
  $('editSong').disabled = false
}

// Sheet music, for a song that has a score: only a song played from the library (a lesson, game
// or exercise has its own steps to follow), and not for an imported MIDI file or a recording: nobody knows
// how those were written down. The built-in MIDI pieces were made from notation, see midi-score.js.
const sheet = new SheetStrip($('sheetStrip'), $('sheetMusic'))
// The line under the staff: where a written-from-MIDI page comes from (while the song stands still, so it never lies on moving
// notes), and what the wait is for while a page is being drawn.
let sheetDrawing = false
function syncSheetNote(moving) {
  const made = !!(song && song.score && song.score.made), note = $('sheetNote')
  const text = sheetDrawing ? tr('Drawing the sheet music') : made ? tr('Made from MIDI. A printed score can differ.') : ''
  const hide = !text || (moving && !sheetDrawing)
  if (note.hidden !== hide) note.hidden = hide
  if (text && note.textContent !== text) note.textContent = text
  note.classList.toggle('is-busy', sheetDrawing)
  const live = sheetDrawing ? text : ''            // spoken once; the line about MIDI is there to be read, not said at every pause
  if ($('sheetLive').textContent !== live) $('sheetLive').textContent = live
}
sheet.beforeDraw = async () => {
  sheetDrawing = true
  syncSheetNote(false)
  // two frames, so the words are on screen before the page stands still; a hidden page has no frames to wait for
  if (document.visibilityState === 'visible') await new Promise((done) => { const t = setTimeout(done, 120); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); done() })) })
}
let sheetErrorLogged = false
const songHasSheet = () => !!(song && song.score && player && !freeplay && !lessonMeta && !gameMeta && !exerciseMeta && !courseRun)
function applySheet() {
  const has = songHasSheet()
  // a plain song without a score keeps the remembered Sheet only view and says why there is nothing to show;
  // lessons, games, exercises and the Playground have their own steps, so they just fall back
  const plain = !!(song && player && !freeplay && !lessonMeta && !gameMeta && !exerciseMeta && !courseRun && !song.score)
  const missing = !has && plain && settings.view === 'SHEET'
  $('sheetMissing').classList.toggle('hidden', !missing)
  if (!has && !missing && settings.view === 'SHEET') {
    settings.view = 'CASCADE'; saveSettings()
    if (player) player.setView(settings.view)
  }
  const only = has && settings.view === 'SHEET'
  $('screen-play').classList.toggle('sheet-only', only)
  $('btnSheet').classList.toggle('hidden', !has)
  $('btnSheet').disabled = only
  const on = has && (settings.sheet || only)
  const box = $('sheetStrip')
  box.classList.toggle('sheet-only', only)
  box.classList.toggle('is-made', on && !!song.score.made)
  box.classList.toggle('hidden', !on)
  resize()
  if (!on) { sheet.cancel(); sheetDrawing = false; return }
  sheet.show(song.score).then((drawn) => { if (drawn) { sheetDrawing = false; syncSheetNote(!!player?.active) } }).catch((e) => {
    sheetDrawing = false
    console.log('SHEET could not draw: ' + (e && e.message))
    status(tr('Could not show the sheet music: {0}', e && e.message))
    box.classList.add('hidden')
    $('screen-play').classList.remove('sheet-only')
    if (settings.view === 'SHEET') chooseView('CASCADE')
    $('btnSheet').classList.add('hidden')    // for this song: others may draw fine
    resize()
  })
}
function hideSheet() {
  sheet.cancel()
  sheetDrawing = false
  $('sheetMissing').classList.add('hidden')
  $('screen-play').classList.remove('sheet-only')
  $('sheetStrip').classList.remove('sheet-only', 'is-made')
  $('btnSheet').classList.add('hidden')
  if (!$('sheetStrip').classList.contains('hidden')) { $('sheetStrip').classList.add('hidden'); resize() }
}
// Per frame, and a failure here must not cost the lights and the HUD that come after it.
function updateSheet(snap) {
  if ($('sheetStrip').classList.contains('hidden')) return
  syncSheetNote(snap.playing || snap.waiting)
  const due = snap.waiting ? (snap.waitNotes || []).filter((n) => snap.needPitches.has(n.pitch)) : snap.activeNotes
  try { sheet.update(snap.position, due) } catch (e) { if (!sheetErrorLogged) { sheetErrorLogged = true; console.log('SHEET update failed: ' + (e && e.message)) } }
}

// An imported recording plays along (in sync with the song clock), its cover
// sits behind the notes, and time-synced lyrics scroll at the top.
function applySongMedia(s) {
  if (s.audio) {
    const tok = mediaToken
    loadRecording(s.audio)
      .then((ok) => {
        if (!ok || tok !== mediaToken) return
        // the recording now plays the song: cancel the stand-in piano and start it
        recordingEpoch = -1
        scheduler.reset()
        syncRecording()
      })
      .catch((e) => status(tr('Could not play the recording: {0}', e.message)))
  }
  if (isSafeCover(s.cover)) {
    const img = new Image()
    img.src = s.cover
    backdropImg = img
  }
  const synced = s.lyrics && s.lyrics.synced && s.lyrics.synced.length && (s.source === 'audio' || s.lyricsFromFile)
  $('btnLyrics').classList.toggle('hidden', !synced)
  $('lyrics').classList.toggle('hidden', !(synced && showLyrics))
  lyricIndex = -2
}

// Keep the recording on the song clock: restart it at every transport change
// (play, pause, seek, wait, loop, speed), starting exactly when the clock does.
function syncRecording() {
  if (!player) return
  if (hasRecording()) {
    const changed = player.epoch !== recordingEpoch
    const until = player.clockRunning
      ? Math.min(player.nextWaitTime(), player.loop.on && player.loop.b != null ? player.loop.b : Infinity, player.end)
      : null
    if (changed || until !== recordingUntil) {
      recordingEpoch = player.epoch
      recordingUntil = until
      if (changed) pauseRecording()
      if (player.clockRunning) playRecording(Math.max(0, player._anchorPos), player.rate, player._anchorAt, until, !changed)
    } else if (player.clockRunning && player.now() > player._anchorAt + 0.3) {
      // media elements drift a little: pull it back when it's audibly off
      const at = recordingPosition()
      const want = player.renderPosition()
      if (at != null && Math.abs(at - want) > 0.08) nudgeRecording(want)
    }
    return
  }
  if (!hasBacking() || player.epoch === backingEpoch) return
  backingEpoch = player.epoch
  stopBacking()
  if (player.clockRunning) playBacking(Math.max(0, player._anchorPos), player.rate, player.mode === 'WATCH', player._anchorAt)
}

// Which hand plays which part of an added song (song-parts.js)
const canChooseParts = () => canEditLyrics() && !song.coverRaw && song.hasParts
// the choice as the player uses it: null when the song is played as the file has it
const appliedRoles = (rec) => (rec.coverRaw ? null : cleanPartRoles(rec.partRoles, rec))
const partsDialog = mountPartsDialog({
  $, notice: status, appIsSilent: () => settings.accompany === false,
  save: async (id, change, from) => {
    const saved = await updateStoredSong(id, (stored) => ({ ...change(stored), edited: Date.now() }))
    if (importedRecord?.id === id) { importedRecord = saved; updateImportResultMeta(saved) }
    await loadImportedLibrary()
    // from the player: play it with the new parts, unless another song has been opened since
    if (from === 'player' && song?.importedId === id) await openImported(id)
  }
})
function canEditLyrics() {
  return !!song?.importedId && !freeplay && !lessonMeta && !gameMeta && !exerciseMeta && !courseRun && !tvLayoutOn()
}

function syncLyricEditorButton() {
  $('btnParts').classList.toggle('hidden', !canChooseParts())
  const button = $('btnEditLyrics')
  const enabled = canEditLyrics()
  const label = song?.lyricWords?.length || song?.lyrics?.synced?.length ? tr('Lyric timing') : tr('Add lyrics')
  button.disabled = !enabled
  button.classList.toggle('hidden', !enabled)
  button.querySelector('.lbl').textContent = label
  button.setAttribute('aria-label', label)
}

function beginLyricTiming(target) {
  if (song !== target || screen !== 'play' || !player || !canEditLyrics()) return null
  cancelSongGuide()
  endTake('editing lyrics')
  const p = player
  p.pause()
  const { mode, advancement, rate, loop, countIn, sectionStart, endAt, position, finished, score, minRate } = p
  p.setMode('WATCH')
  p.setLoop(null, null, false)
  p.setCountIn(0)
  p.setSection(0, null)
  syncRecording()
  return {
    transport: {
      getTime: () => p.currentPosition(),
      isPlaying: () => p.active,
      play: () => { initAudio(); p.play(); syncRecording(); pumpAudio() },
      pause: () => { p.pause(); syncRecording(); pumpAudio() },
      seek: (t) => {
        if (p.finished) p.restart(false)
        p.seek(t)
        syncRecording()
        pumpAudio()
      }
    },
    restore() {
      p.pause()
      p.setMode(mode)
      p.setAdvancement(advancement)
      p.setRate(rate)
      p.setLoop(loop.a, loop.b, loop.on)
      p.setCountIn(countIn)
      p.setSection(sectionStart, endAt)
      p.seek(position)
      p.finished = finished
      p.score = score
      p.minRate = minRate
      syncRecording()
      syncHudButtons()
      updateLyrics(p.currentPosition())
    }
  }
}

async function saveSongLyrics(target, fingerprint, fields) {
  let refused = null
  if (!await getImported(target.importedId)) return { message: tr('This song was removed') }
  await updateStoredSong(target.importedId, (fresh) => {
    if (lyricsFingerprint(fresh) === fingerprint) return { ...fresh, ...fields, edited: Date.now() }
    refused = { message: tr('The lyrics changed while you were editing. Open them again.'), keepOpen: true }
    return null
  })
  if (refused) return refused
  await loadImportedLibrary()
  if (song !== target) return
  Object.assign(song, fields)
  if (fields.lyricWords) showLyrics = true
  applySongMedia({ ...song, audio: null })
  $('btnLyrics').classList.toggle('on', showLyrics)
  $('btnLyrics').setAttribute('aria-pressed', String(showLyrics))
  updateLyrics(player.currentPosition())
  syncHudButtons()
}

let lyricIndex = -2
function updateLyrics(pos) {
  const lines = song && song.lyrics && song.lyrics.synced
  if (!lines || $('lyrics').classList.contains('hidden')) return
  // show a line a moment before it is sung
  let i = -1
  for (let k = 0; k < lines.length; k++) { if (lines[k].t <= pos + 0.25) i = k; else break }
  if (i === lyricIndex) return
  lyricIndex = i
  const now = $('lyNow')
  now.textContent = syncedText(lines, i)
  $('lyNext').textContent = syncedText(lines, i + 1)
  now.classList.remove('swap'); void now.offsetWidth; now.classList.add('swap')
}

/* ============================== hand tracking ============================== */
let tracker = null
let camPicking = null       // manual calibration: null, 'a' (left key), 'b' (right key)
const camStatus = (t) => { const el = $('camStatus'); if (el) el.textContent = t }

async function refreshCameraList() {
  if (IS_NATIVE_HOST) return   // no camera in the iPhone, iPad and Android apps: never ask the system for the list
  try {
    const cams = await listCameras()
    const sel = $('camSelect')
    sel.innerHTML = `<option value="">${trHtml('Default camera')}</option>` + cams.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`).join('')
    sel.value = settings.camId || ''
  } catch (_e) {}
}

async function startCamera() {
  if (IS_NATIVE_HOST) return   // no camera in the iPhone, iPad and Android apps
  tracker = tracker || new HandTracker()
  tracker.onEnded = () => { stopCamera(); camStatus(tr('Camera disconnected')); status(tr('The camera disconnected')) }
  tracker.mirror = !!settings.camMirror
  if (settings.camCalib) tracker.calib = settings.camCalib
  camStatus(tr('Starting…'))
  try {
    await tracker.start(settings.camId || undefined)
    camStatus(tracker.calib ? tr('Tracking') : tr('Tracking. Now find the keys.'))
    $('camToggle').textContent = tr('Stop camera')
    $('camEmpty').classList.add('hidden')
    $('btnCamera').classList.add('on')
    $('btnCamera').setAttribute('aria-pressed', 'true')
    refreshCameraList()   // labels appear once permission is granted
    console.log('HANDS camera started')
  } catch (e) {
    camStatus(tr('Camera unavailable: {0}', e.message))
    console.log('HANDS camera failed: ' + e.message)
  }
}
function stopCamera() {
  if (tracker) tracker.stop()
  $('camToggle').textContent = tr('Start camera')
  $('camEmpty').classList.remove('hidden')
  $('btnCamera').classList.remove('on')
  $('btnCamera').setAttribute('aria-pressed', 'false')
  $('camPip').classList.add('hidden')
  camStatus(tr('Off'))
}
const cameraOn = () => !!(tracker && tracker.running)

// Light one key (or none) so the camera can find it.
function lightKey(i) {
  if (!lightSink.canSend()) return
  const f = Array.from({ length: lightKeys() }, () => [0, 0, 0])
  if (i != null) f[i] = [255, 255, 255]
  lightSink.send(f)
}
// Settings → Test lights. (The keyboard's own buttons are handled in initDaemon.)
function wireKeysUI() {
  $('testLights').onclick = runLightTest
}
// A light runs up the keys in a colour per note and back down in white (2 s), then two
// all-off frames clear any light left stuck on.
const LIGHT_TEST_STEP_MS = 40
function lightTestFrames(base = kbBase()) {
  const steps = 2000 / LIGHT_TEST_STEP_MS
  const frames = []
  for (let f = 0; f < steps; f++) {
    const t = f / (steps - 1)
    const x = (t <= 0.5 ? t * 2 : 2 - t * 2) * (lightKeys() - 1)
    frames.push(Array.from({ length: lightKeys() }, (_, i) => {
      const k = Math.max(0, 1 - Math.abs(i - x) / 2.2)
      return k > 0 ? dimRgb(t <= 0.5 ? stageRgb(base + i) : [255, 255, 255], k) : [0, 0, 0]
    }))
  }
  const off = Array.from({ length: lightKeys() }, () => [0, 0, 0])
  return [...frames, off, off]
}
// The test owns the keys like a ceremony does, so the frame loop waits, then puts the
// current picture back. A key still marked as held (its note-off got lost) is let go too.
function runLightTest() {
  if (partyBound() && !framesDrive()) { runPartyLightTest(); return }
  // only generic MIDI key lights can run this test: a chord, then every key let go
  if (midiLightPortNow && settings.midiLightMode !== 'off' && !framesDrive() && !hasNoteLightPort() && !partyBound()) { void runGenericLightTest(); return }
  // generic MIDI key lights are on but have no usable output: say that, not that the keyboard is unknown
  if (genericLightsOwnState() && !midiLightPortNow) { status(midiLightPortRefused() ? tr('This output is already lit by Keylight.') : tr('Choose a light output port first, or connect your keyboard.')); return }
  if (noteLightsOnly()) { runMidiLightTest(); return }
  // camera set-up lights one key at a time to find them; a sweep would spoil it
  if (performance.now() < ledOverrideUntil && !ceremonyTimers.length) { status(tr('The keys are busy with the camera. Try again in a moment')); return }
  cancelCeremony()
  held.clear(); letGoAt.clear(); tvKeys()
  const frames = lightTestFrames()
  const sweep = frames.length - 2
  const at = (i) => (i < sweep ? i * LIGHT_TEST_STEP_MS : sweep * LIGHT_TEST_STEP_MS + (i - sweep) * 150)
  const done = at(frames.length - 1) + 150
  ledOverrideUntil = performance.now() + done + 100
  ceremonyTimers = frames.map((fr, i) => setTimeout(() => { if (lightSink.canSend()) lightSink.send(fr) }, at(i)))
  lightTestActive = true
  ceremonyTimers.push(setTimeout(() => {
    ledOverrideUntil = 0
    lightTestActive = false
    lightSink.resend()      // resend the current picture even if it matches the last frame
    status(tr('Light test done: every key should have lit up, and stuck lights are cleared'))
  }, done))
  // the button comes back on its own timer: a ceremony that cuts the test short clears the others
  const btn = $('testLights')
  btn.disabled = true
  btn.textContent = tr('Testing…')
  lightTestTimers.push(setTimeout(() => { btn.disabled = false; btn.textContent = tr('Test lights') }, done))
  status(tr('Testing the lights: a light runs across every key and back'))
}
async function autoCalibrate() {
  if (!cameraOn()) { status(tr('Start the camera first')); return }
  if ((IS_WIN || IS_NATIVE_HOST) && !lightSink.canSend()) { status(tr('Finding the keys automatically needs full-colour lighting. Use Click the end keys instead.')); return }
  if (!lightSink.canSend()) { status(tr('The keyboard lights are needed to find the keys')); return }
  cancelCeremony()
  ledOverrideUntil = performance.now() + 4000
  camStatus(tr('Finding the keys…'))
  const ok = await tracker.autoCalibrate(lightKey)
  ledOverrideUntil = 0
  if (ok) { settings.camCalib = tracker.calib; saveSettings(); camStatus(tr('Tracking. Keys found.')); status(tr('Found the keyboard in the camera')) }
  else camStatus(tr('Could not see the lit keys. Try "Click the end keys".'))
}

// Draw the camera picture with the hands and the calibrated key row on top.
function drawCamera(canvas) {
  if (!cameraOn() || !canvas) return
  const v = tracker.video
  if (!v.videoWidth) return
  const r = canvas.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  if (canvas.width !== Math.round(r.width * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr) }
  const g = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  g.save()
  if (tracker.mirror) { g.translate(W, 0); g.scale(-1, 1) }
  g.drawImage(v, 0, 0, W, H)
  const P = (p) => [p.x * W, p.y * H]
  if (tracker.calib) {
    const [ax, ay] = P(tracker.calib.a), [bx, by] = P(tracker.calib.b)
    g.strokeStyle = 'rgba(244,239,231,.8)'; g.lineWidth = 2 * dpr; g.setLineDash([6 * dpr, 5 * dpr])
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([])
    for (const [x, y] of [[ax, ay], [bx, by]]) { g.fillStyle = '#f5be27'; g.beginPath(); g.arc(x, y, 5 * dpr, 0, Math.PI * 2); g.fill() }
  }
  for (const h of tracker.hands) {
    const col = h.side === 'left' ? COLORS.hand.left : COLORS.hand.right
    g.strokeStyle = col; g.lineWidth = 2.5 * dpr
    for (const [i, j] of BONES) { const [x1, y1] = P(h.points[i]), [x2, y2] = P(h.points[j]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke() }
    TIPS.forEach((idx) => { const [x, y] = P(h.points[idx]); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 4.5 * dpr, 0, Math.PI * 2); g.fill() })
  }
  g.restore()
}

// Fingers over the on-screen keys: { pitch -> { side, finger } }, from the camera.
function fingerHover(geo) {
  const out = new Map()
  const src = airSource?.selected() ? airSource.tracker : cameraOn() ? tracker : null
  if (!src || !src.calib || !geo || !geo.keys || !geo.keys.length) return out
  const k0 = geo.keys[0], kN = geo.keys[geo.keys.length - 1]
  const maxOff = src === airSource?.tracker ? airwaveMaxOff(kbKeys()) : 0.12 * 24 / kbKeys()
  for (const f of src.fingertipsOverKeys(maxOff)) {
    const x = k0.cx + f.t * (kN.cx - k0.cx)
    // nearest key; a black key only when the tip is close to its centre
    let best = null, bestD = Infinity
    for (const k of geo.keys) {
      const d = Math.abs(k.cx - x) * (k.black ? 1.6 : 1)
      if (d < bestD) { bestD = d; best = k }
    }
    if (best && !out.has(best.pitch)) out.set(best.pitch, { side: f.side, finger: f.finger, cx: best.farCx != null ? best.farCx : best.cx })
  }
  return out
}
function drawFingerBadges(g, geo, hover) {
  for (const [, h] of hover) {
    const x = h.cx, y = geo.kbTop - 18
    g.fillStyle = h.side === 'left' ? COLORS.hand.left : COLORS.hand.right
    g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#141312'; g.font = '700 12px ' + (STUDIO ? STUDIO_FONT : 'Outfit, system-ui'); g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(String(h.finger), x, y + 0.5)
  }
}

/* ============================== add a song ============================== */
let importedRecord = null
let activeSongImport = null
let songRecording = null
let importOpener = null
let importResultSave = Promise.resolve(true)
const editingImportedNotes = () => rollEditor.isOpen() || !!document.querySelector('dialog.ed[open]')

function coverKeyRange() { return coverRange(kbKeys(), keysStayAt() ?? kbWindowZero()) }

function refreshPlayingCover() {
  if (!HAS_COVERS || screen !== 'play' || !player || !song?.coverArrangement || editingImportedNotes()) return
  let next
  try { next = rearrangeCover(song, song.coverArrangement.difficulty, coverKeyRange()) } catch (error) {
    status(error.message)
    return
  }
  if (next === song) return
  song = next
  loadIntoPlayer(song, true)
  const hand = player.handFilter
  if (hand !== 'both' && !song.handCounts[hand]) {
    const wasActive = player.active
    player.setHandFilter('both')
    if (wasActive) player.play({ countIn: false, quiet: true })
  }
  bandEvents = computeBand(song)
  resetBand(player.currentPosition())
  $('subtitle').textContent = [artistLabel(song), countText(song.notes.length, '{0} note', '{0} notes')].filter(Boolean).join(dot())
  syncBacking()
  syncHudButtons()
  resize()
}

async function openImportSheet() {
  songRequests.cancel()
  try {
    const recovery = IS_IOS && pendingRecording && globalThis.keylightIncomingFile?.isPendingTake?.(pendingRecording.result.file)
    if (!recovery && !premium() && !await openPaywall()) return
    if ((recovery || premium()) && !activeSongImport && !pendingRecording?.saving) {
      if (songRecording?.closeAfterStop) {
        songRecording.closeAfterStop = false
        importOpener = document.activeElement
        $('importSheet').classList.remove('hidden')
        $('importClose').focus()
        return
      }
      showImportSheet()
      if (pendingRecording) openSongRecorder()
    }
  } catch (error) { status(tr('Could not open the import sheet: {0}', error.message)) }
}
function showImportSheet() {
  importedRecord = null
  if ($('importSheet').classList.contains('hidden')) importOpener = document.activeElement
  $('importSheet').classList.remove('hidden')
  $('impProgress').classList.add('hidden')
  $('impResult').classList.add('hidden')
  $('impSources').hidden = false
  $('impShareHelp').hidden = true
  $('impShare').hidden = !IS_IOS
  $('importTitle').textContent = tr('Add a song')
  $('importClose').focus()
}
function closeImportSheet() {
  if (activeSongImport?.canCancel) activeSongImport.controller.abort()
  closeSongRecorder()
  $('importSheet').classList.add('hidden')
  importOpener?.focus()
  importOpener = null
}

function recordingLevel(level, seconds) {
  $('impRecordLevel').value = level
  $('impRecordTime').textContent = recordingTime(seconds)
}

function renderSongRecorder(state, message = '') {
  const start = $('impRecordStart')
  start.classList.toggle('is-recording', state === 'recording')
  start.setAttribute('aria-label', state === 'recording' ? tr('Stop recording') : tr('Start recording'))
  start.disabled = state === 'starting' || state === 'finishing'
  start.hidden = state === 'review'
  $('impRecordStop').hidden = state !== 'recording'
  $('impRecordUse').hidden = state !== 'review'
  $('impRecordCancel').textContent = state === 'review' ? tr('Discard') : tr('Cancel')
  $('impRecordCancel').disabled = state === 'finishing'
  $('impRecordSettings').hidden = !IS_IOS || state !== 'denied'
  $('impRecordStatus').textContent = message || recordingMessages[state] || ''
}

function openSongRecorder(recovered, message = tr('Recording stopped. You can use what you recorded.')) {
  if (songRecording || pendingRecording?.saving) return
  const pending = pendingRecording
  if (pending) {
    pendingRecording = null
    recovered = pending.result
    message = pending.message || message
  }
  let close
  const closed = new Promise((resolve) => { close = resolve })
  songRecording = { close, closed, capturing: false, result: recovered, cover: pending?.cover, message }
  $('importTitle').textContent = tr('Record')
  $('impSources').hidden = true
  $('impRecorder').hidden = false
  recordingLevel(0, 0)
  renderSongRecorder(recovered ? 'review' : 'ready', recovered ? message : '')
  if (recovered) $('impRecordUse').focus()
  else $('impRecordStart').focus()
}

// A closed sheet must release queued shares, but a completed take still
// belongs to the player. Keep only the File (or native token) and choices
// until a confirmed library save or an explicit Discard.
let pendingRecording = null

function discardNativeRecording(info) {
  if (IS_IOS && info?.token) void androidRequest('incomingDone', { token: info.token }).catch(() => {})
}

function closeSongRecorder({ discard = false } = {}) {
  const session = songRecording
  if (!session) return
  if (session.capturing && !discard && (session.started || session.finishing)) {
    // Hide is also used for Escape, a swipe and pagehide. Finish the last
    // audio chunk and let the existing Stop request release the microphone.
    session.closeAfterStop = true
    if (!session.finishing) void stopSongRecording()
    return
  }
  songRecording = null
  if (session.capturing) {
    if (IS_IOS) {
      void androidRequest('recordCancel').catch(() => {}).finally(() => {
        if (!songRecording?.capturing) muteForMicrophone(false)
      })
    } else {
      void session.browser?.finish(true)
      muteForMicrophone(false)
    }
  }
  if (discard) discardNativeRecording(session.result?.file)
  else if (session.result?.file) {
    pendingRecording = { result: session.result, cover: session.cover, message: session.message }
  }
  $('impRecorder').hidden = true
  $('impRecordingKind').hidden = true
  session.close()
}

async function startSongRecording() {
  const session = songRecording
  if (!session || session.capturing || session.result) return
  if (tvLink.isConnected()) { renderSongRecorder('tv'); return }
  if (player?.active || player?.armed || jamUi?.state().playing) { renderSongRecorder('playing'); return }
  session.capturing = true
  stopAll()
  muteForMicrophone(true)
  recordingLevel(0, 0)
  renderSongRecorder('starting', tr('Waiting for the microphone'))
  $('impRecordCancel').focus()
  const result = IS_IOS
    ? await androidRequest('recordStart', {}, 0).catch((error) => ({ status: 'failed', reason: 'bridge ' + (error?.name || 'error') }))
    : await startBrowserRecording({
      isCurrent: () => songRecording === session,
      onLevel: (level, seconds) => { if (songRecording === session) recordingLevel(level, seconds) },
      onEnded: (result, reason) => { if (songRecording === session) void finishSongRecording(result, reason) }
    })
  if (songRecording !== session || session.finishing) return
  if (result.status !== 'recording') console.log('RECORD start ' + result.status + (result.reason ? ' reason=' + result.reason : ''))
  if (result.status !== 'recording') {
    session.capturing = false
    muteForMicrophone(false)
    renderSongRecorder(result.status)
    if (result.status === 'denied' && IS_IOS) $('impRecordSettings').focus()
    else $('impRecordStart').focus()
    return
  }
  if (!IS_IOS) session.browser = result
  session.started = true
  renderSongRecorder('recording', tr('Recording'))
  $('impRecordStop').focus()
}

function stopSongRecording() {
  const session = songRecording
  if (!session?.capturing || session.finishing) return
  return finishSongRecording(IS_IOS ? androidRequest('recordStop') : session.browser?.finish())
}

async function finishSongRecording(result, reason) {
  const session = songRecording
  if (!session || session.finishing || !result) return
  session.finishing = true
  renderSongRecorder('finishing', tr('Finishing recording'))
  const stopped = await Promise.resolve(result).catch(() => ({ status: 'failed' }))
  // An interruption can stage the file immediately before a tap on Stop reaches the host.
  const outcome = session.interruption?.result ?? stopped
  reason = session.interruption?.reason ?? reason
  session.interruption = null
  if (songRecording !== session) { discardNativeRecording(outcome.file); return }
  session.finishing = false
  session.capturing = false
  session.browser = null
  muteForMicrophone(false)
  $('impRecordLevel').value = 0
  if (session.closeAfterStop) {
    if (outcome.status === 'saved') session.result = outcome
    closeSongRecorder()
    status(session.result ? tr('Recording kept. Open Add a song to use it before leaving Keylight.')
      : recordingMessages[outcome.status] || recordingMessages.failed)
    return
  }
  if (outcome.status !== 'saved') {
    renderSongRecorder(outcome.status)
    $('impRecordStart').focus()
    return
  }
  session.result = outcome
  if (reason) {
    renderSongRecorder('review', reason === 'limit'
      ? tr('Recording reached 10 minutes.')
      : tr('Recording stopped. You can use what you recorded.'))
    $('impRecordUse').focus()
  } else await useSongRecording()
}

async function useSongRecording(cover) {
  const session = songRecording
  const info = session?.result?.file
  if (!info || session.finishing) return
  if (canMakeCovers() && cover === undefined && session.cover === undefined) {
    $('impRecorder').hidden = true
    $('impRecordingKind').hidden = false
    $('impRecordingKindHeading').focus()
    return
  }
  session.cover = cover ?? session.cover
  $('impRecordingKind').hidden = true
  $('impRecorder').hidden = false
  session.finishing = true
  renderSongRecorder('finishing', tr('Opening recording'))
  const incoming = globalThis.keylightIncomingFile
  let file
  try { file = IS_IOS ? await incoming.readRecording(info) : info }
  catch {
    if (songRecording === session) {
      session.finishing = false
      renderSongRecorder('review', tr('Could not open the recording. Try again.'))
      $('impRecordUse').focus()
    }
    return
  }
  if (songRecording !== session) return
  // Queue the recording before letting any incoming shares resume.
  const importId = IS_IOS ? incoming.importId(file) : undefined
  const job = handleImportFile(file, { importId, microphone: true, coverRecording: session.cover })
  closeSongRecorder()
  const pending = pendingRecording
  pending.saving = true
  let outcome
  try { outcome = await job } catch (_e) {}
  if (outcome === 'saved') {
    pendingRecording = null
    if (IS_IOS) await incoming.acknowledge(file).catch(() => {})
  } else {
    // Cancel stops processing. Even a failed or unconfirmed cover attempt
    // is retryable without recording again or releasing a staged native file.
    pending.saving = false
    pending.message = tr('Could not save the recording. Try again.')
    if (!$('importSheet').classList.contains('hidden')) openSongRecorder()
    else status(tr('Recording not saved. Open Add a song to try again before leaving Keylight.'))
  }
}

function wireSongRecorder() {
  $('impRecord').onclick = () => openSongRecorder()
  $('impRecordStart').onclick = () => songRecording?.capturing ? stopSongRecording() : startSongRecording()
  $('impRecordStop').onclick = stopSongRecording
  $('impRecordUse').onclick = () => void useSongRecording()
  $('impFullRecording').onclick = () => useSongRecording(true)
  $('impSoloRecording').onclick = () => useSongRecording(false)
  $('impRecordingKindBack').onclick = () => {
    $('impRecordingKind').hidden = true
    $('impRecorder').hidden = false
    renderSongRecorder('review')
    $('impRecordUse').focus()
  }
  $('impRecordSettings').onclick = () => void androidRequest('recordOpenSettings').catch(() => {})
  $('impRecordCancel').onclick = () => {
    if (songRecording?.finishing) return
    const recovery = IS_IOS && globalThis.keylightIncomingFile?.isPendingTake?.(songRecording?.result?.file)
    closeSongRecorder({ discard: true })
    if (recovery && !premium()) { closeImportSheet(); return }
    showImportSheet()
    $('impRecord').focus()
  }
  $('impShare').onclick = () => {
    $('impSources').hidden = true
    $('impShareHelp').hidden = false
    $('impShareHeading').focus()
  }
  $('impShareBack').onclick = () => { showImportSheet(); $('impShare').focus() }
  window.addEventListener('keydown', (event) => {
    const sheet = $('importSheet')
    if (sheet.classList.contains('hidden')) return
    if (document.querySelector('dialog[open]')) return   // a dialog above the sheet owns Escape and Tab
    event.stopPropagation()
    if (event.key === 'Escape') { event.preventDefault(); closeImportSheet() }
    if (event.key !== 'Tab') return
    const controls = [...sheet.querySelectorAll('button, input, select')].filter((el) => !el.disabled && el.getClientRects().length)
    const index = controls.indexOf(document.activeElement)
    if (!controls.length || (index >= 0 && (event.shiftKey ? index > 0 : index < controls.length - 1))) return
    event.preventDefault()
    controls[event.shiftKey ? controls.length - 1 : 0].focus()
  }, true)
  if (IS_IOS) {
    window.addEventListener('pagehide', closeImportSheet)
    androidEvents((event) => {
      if (event.kind === 'recordLevel' && songRecording?.capturing) recordingLevel(event.level, event.seconds)
      if (event.kind === 'recordInterrupted' || event.kind === 'recordAutoStopped') {
        const reason = event.kind === 'recordAutoStopped' ? 'limit' : 'interrupted'
        if (pendingRecording && pendingRecording.result.file.token === event.result?.file?.token) return
        if (!songRecording) discardNativeRecording(event.result?.file)
        else if (songRecording.capturing && songRecording.finishing) songRecording.interruption = { result: event.result, reason }
        else if (songRecording.capturing) void finishSongRecording(event.result, reason)
        // A recording nobody is waiting for would keep the host "busy" until the app restarts.
        else if (event.result?.file?.token !== songRecording.result?.file?.token) discardNativeRecording(event.result?.file)
      }
    })
    // Let the host return any unfinished take before offering a new one.
    const recovery = globalThis.keylightIncomingFile?.recoverRecording
    if (recovery) $('impRecord').disabled = true
    void recovery?.then((file) => {
      if (!file) return
      if (pendingRecording || songRecording?.result?.file?.token === file.token) return
      // The host can only record one take. If another take was already
      // started, unblock it. A concurrent file import can keep the retry.
      if (songRecording) { discardNativeRecording(file); return }
      if (activeSongImport) {
        pendingRecording = { result: { status: 'saved', file } }
        return
      }
      showImportSheet()
      openSongRecorder({ status: 'saved', file })
    }).finally(() => { $('impRecord').disabled = false })
  } else {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && songRecording?.capturing && !songRecording.finishing && songRecording.browser) {
        void finishSongRecording(songRecording.browser.finish(), 'interrupted')
      }
    })
    window.addEventListener('pagehide', closeSongRecorder)
  }
}

const handleImportFile = (file, options) => enqueueImport(file, file && isLyricsFile(file)
  ? { ...options, lyricTarget: lyricAttachment() } : options)
const enqueueImport = serializeSongImports(importSongFile, () => status(tr('Wait for the current song to finish importing')))

// A delayed read, share or storage operation must never retarget an LRC to a new song.
function lyricAttachment() {
  const sheet = !$('importSheet').classList.contains('hidden')
  const result = sheet && !$('impResult').classList.contains('hidden')
  const record = result ? importedRecord : screen === 'play' ? song : null
  if (!record) return null
  return { sheet, result, record, id: result ? record.id : record.importedId, fingerprint: lyricsFingerprint(record) }
}

async function importSongFile(file, { importId, microphone = false, coverRecording = false, lyricTarget } = {}) {
  const target = isLyricsFile(file) && (lyricTarget === undefined ? lyricAttachment() : lyricTarget)
  // Returning "discarded" lets the incoming-file bridge acknowledge a dismissed shared file.
  const recovered = microphone && IS_IOS && globalThis.keylightIncomingFile?.isRecoveredTake?.(file)
  if (!recovered && !premium() && (!await openPaywall() || !premium())) return 'discarded'
  if (isLyricsFile(file)) {
    const refuse = (message) => { status(message); return 'discarded' }
    if (!target) return refuse(tr('Open a song first, then add its .lrc lyrics'))
    if (importId && !target.id) return refuse(tr('Open a song you added before adding shared lyrics'))
    const original = () => {
      const now = lyricAttachment()
      return now && now.sheet === target.sheet && now.result === target.result &&
        (target.result ? now.id === target.id : now.record === target.record) && now.fingerprint === target.fingerprint
    }
    const changed = tr('The song or lyrics changed. Open the song and add the file again.')
    const editing = tr('Finish editing the lyrics before adding another file.')
    if (lyricsEditor.hasUnsavedChanges) return refuse(editing)
    let lines
    try {
      checkImportSize(file)
      lines = parseLrc(await file.text())
    } catch { return refuse(tr('Could not read these lyrics. Check the file size, timestamps and line lengths.')) }
    if (!lines.some(line => line.text)) return refuse(tr('That file has no timed lyric lines ([mm:ss] stamps), so nothing was changed'))
    if (!original()) return refuse(changed)
    if (lyricsEditor.hasUnsavedChanges) return refuse(editing)
    const fields = { lyricWords: null, lyrics: { synced: lines }, lyricsFromFile: true }
    let saved
    if (target.id) {
      let conflict = false
      try {
        saved = await updateStoredSong(target.id, (rec) => {
          if (!original() || lyricsEditor.hasUnsavedChanges || lyricsFingerprint(rec) !== target.fingerprint) {
            conflict = true
            return null
          }
          return { ...rec, ...fields, edited: Date.now() }
        })
      } catch (error) {
        if (error.message === LIBRARY_READ_ERROR || error.message === LIBRARY_WRITE_ERROR) return
        return refuse(tr('Could not find the saved song for these lyrics'))
      }
      if (conflict) return refuse(lyricsEditor.hasUnsavedChanges ? editing : changed)
    }
    try {
      if (original() && !lyricsEditor.hasUnsavedChanges) {
        if (target.result) {
          importedRecord = saved
          updateImportResultMeta(saved)  // leave a title or artist being typed alone
        } else {
          lyricsEditor.close()
          Object.assign(target.record, fields)
          applySongMedia({ ...target.record, audio: null })
          syncLyricEditorButton()
        }
      }
      status(lines.length === 1 ? tr('One line of lyrics added') : tr('{0} lines of lyrics added', lines.length))
    } catch (error) {
      status(tr('Could not display the lyrics: {0}', error.message))
    }
    return 'saved'
  }
  const controller = new AbortController()
  const { signal } = controller
  const job = activeSongImport = { controller, canCancel: false }
  const cancelButton = $('impCancel')
  let saved, token = null, keepStaged = false
  try {
    // A failed read protects the library from all writes. Recheck it before
    // reprocessing a take that only exists in this session.
    if (microphone && libraryReadFailed) {
      await loadImportedLibrary()
      if (libraryReadFailed) throw new Error(LIBRARY_READ_ERROR)
    }
    if (importId && await getImported(importId)) return 'saved'
    // A queued share may start immediately after a failed recording save.
    if (!microphone && songRecording?.result) closeSongRecorder()
    showImportSheet()
    importedRecord = null
    const isNotation = /\.(mid|midi|kar|xml|musicxml|mxl)$/i.test(file.name || '')
    await desktopCoverChecked
    const coverWanted = isAudioFile(file) && (!microphone || coverRecording) && (!IS_IOS || globalThis.__keylightCoverModels !== false)
    token = coverWanted ? (IS_IOS ? globalThis.keylightIncomingFile?.token?.(file) : desktopCoverReady ? desktopCover.stage(file) : null) : null
    const makingCover = !!token && coverWanted
    job.canCancel = IS_IOS || !!importId || makingCover
    cancelButton.hidden = !job.canCancel
    $('impSources').hidden = true
    $('impProgress').classList.remove('hidden')
    const difficulty = ['some', 'experienced'].includes(settings.experience) ? 'medium' : 'easy'
    $('impBusyTitle').textContent = isNotation ? tr('Reading your music') : makingCover ? tr('Piano cover') : tr('Turning your song into notes')
    $('impWait').hidden = isNotation
    const setStage = (text, frac) => {
      if (signal.aborted) return
      const label = text + (frac > 0.04 && frac < 1 ? `${dot()}${Math.round(frac * 100)}%` : '')
      if ($('impStage').textContent !== label) $('impStage').textContent = label
      const pct = Math.round(Math.max(0, Math.min(1, frac)) * 100)
      $('impBar').style.width = pct + '%'
      $('impBar').parentElement.setAttribute('aria-valuenow', String(pct))
    }
    const t0 = performance.now()
    const imported = await importFile(file, {
      ctx: makingCover ? null : initAudio(), simplify: $('impSimplify').checked, lookup: !microphone && $('impLookup').checked, onStage: setStage,
      signal, cover: makingCover ? {
        generate: (options) => generatePianoCover(token, { ...options, onTimeout: status, ...(IS_IOS ? {} : { request: desktopCover.request, subscribe: desktopCover.subscribe }) }),
        difficulty, keyRange: coverKeyRange
      } : null
    })
    if (signal.aborted) return 'discarded'
    job.canCancel = false
    if (document.activeElement === cancelButton) $('importClose').focus()
    cancelButton.hidden = true
    saved = await saveImported(importId ? { ...imported, id: importId } : imported)
    importedRecord = saved
    console.log(`IMPORT ${imported.source} notes=${imported.notes.length} tempo=${imported.tempo} pianoCover=${!!imported.coverRaw} artwork=${!!imported.cover} lyrics=${imported.lyrics ? (imported.lyrics.synced ? 'synced' : 'plain') : 'none'} in ${((performance.now() - t0) / 1000).toFixed(1)}s`)
    const refresh = loadImportedLibrary()
    if (importId) void refresh.catch((error) => console.log('IMPORT library refresh failed: ' + error.message))
    else await refresh
    if (!$('importSheet').classList.contains('hidden')) showImportResult(saved, imported.importNotice)
  } catch (e) {
    // The host never confirmed the cancel, so it may still be reading the staged file: neither 'saved' nor 'discarded', which
    // would release it. Keep the staged file for a later retry.
    if (e?.cancelUnconfirmed) {
      keepStaged = true
      console.log('IMPORT cover cancel unconfirmed: keeping the staged file')
      $('impProgress').classList.add('hidden')
      $('impSources').hidden = false
      if (!signal.aborted && e.name !== 'CoverTimeoutError') status(tr('Could not add that song: {0}', e.message))
      return 'unconfirmed'
    }
    if (signal.aborted) return 'discarded'
    console.log('IMPORT failed: ' + e.message)
    $('impProgress').classList.add('hidden')
    $('impSources').hidden = false
    if (saved) return 'saved'
    if (e.message === LIBRARY_READ_ERROR || e.message === LIBRARY_WRITE_ERROR) {
      if (microphone) status(e.message === LIBRARY_READ_ERROR
        ? tr('Could not open your songs. Keep Keylight open and try the recording again.')
        : tr('Recording not saved. Keep Keylight open while you free up space and try again.'))
      return
    }
    if (e.name !== 'CoverTimeoutError') status(e.name === 'CoverBusyError' ? e.message : tr('Could not add that song: {0}', e.message))
    return 'discarded'
  } finally {
    if (token && !IS_IOS && !keepStaged) desktopCover.release(token)
    activeSongImport = null
    cancelButton.hidden = true
  }
  return saved ? 'saved' : undefined
}

function showImportResult(rec, notice) {
  notice = notice || store.get(NOTICE_KEY + rec.file, '')
  $('impNotice').textContent = notice || ''
  $('impNotice').classList.toggle('hidden', !notice)
  $('impProgress').classList.add('hidden')
  $('impSources').hidden = true
  $('impResult').classList.remove('hidden')
  $('impTitle').value = rec.title || ''
  $('impArtist').value = rec.artist || ''
  $('impDifficultyRow').hidden = !HAS_COVERS || !rec.coverRaw
  updateImportResultMeta(rec)
}

function updateImportResultMeta(rec) {
  const parts = rec.coverRaw ? '' : partsSummary(rec)
  $('impPartsRow').hidden = !parts
  $('impPartsNow').textContent = parts
  $('impDifficulty').value = rec.coverArrangement?.difficulty || 'easy'
  $('impCover').innerHTML = itemCover({ ...rec, imported: true, cover: rec.cover }, { photo: true })
  const secs = Math.round(rec.duration || 0), mins = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')
  // A piano cover can succeed with no artwork or online lookup.
  const media = []
  if (rec.coverRaw) media.push(tr('Piano cover'))
  if (rec.cover) media.push('artwork')
  if (rec.lyrics) media.push(rec.lyrics.synced ? tr('synced lyrics') : tr('lyrics (not timed)'))
  const count = rec.notes.length
  const lines = [tr('{0}{1}{2}{3}{4} bpm', countText(count, '{0} note', '{0} notes'), dot(), mins, dot(), Math.round(rec.tempo))]
  if (media.length) lines.push(media.join(dot()))
  if (rec.source === 'audio') lines.push(tr('The recording plays along while you play.'))
  $('impMeta').innerHTML = lines.join('<br>')
}

function renameImported(difficulty) {
  const id = importedRecord?.id
  if (!id) return Promise.resolve(true)
  const title = $('impTitle').value.trim() || importedRecord.title
  const artist = $('impArtist').value.trim()
  importResultSave = holdPage(() => importResultSave.then(async () => {
    const rec = importedRecord
    if (rec?.id !== id) return false
    try {
      const saved = await updateStoredSong(id, (stored) => {
        const next = HAS_COVERS && stored.coverRaw && typeof difficulty === 'string' ? rearrangeCover(stored, difficulty, coverKeyRange()) : stored
        return next === stored && title === stored.title && artist === stored.artist ? null : { ...next, title, artist }
      })
      if (importedRecord?.id === id) {
        importedRecord = saved
        updateImportResultMeta(saved)
      }
      await loadImportedLibrary()
      return true
    } catch (error) {
      if (importedRecord?.id === id) $('impDifficulty').value = importedRecord.coverArrangement?.difficulty || 'easy'
      status(error.message)
      return false
    }
  }))
  return importResultSave
}

/* ============================== free play ============================== */
// The keyboard firmware's own 19 scales, in its order (12-bit masks: bit n =
// n semitones above the root), as documented by the GRAB project from ROLI
// Dashboard's Scale.littlefoot.
const SCALES = [
  [tr('Major scale'), 0xab5], [tr('Minor scale'), 0x5ad], [tr('Harmonic minor'), 0x9ad], [tr('Pentatonic neutral'), 0x4a5],
  [tr('Major pentatonic'), 0x295], [tr('Minor pentatonic'), 0x4a9], [tr('Blues'), 0x4e9], [tr('Dorian'), 0x6ad],
  [tr('Phrygian'), 0x5ab], [tr('Lydian'), 0xad5], [tr('Mixolydian'), 0x6b5], [tr('Locrian'), 0x56b],
  [tr('Whole tone'), 0x555], [tr('Arabic A'), 0xb6d], [tr('Arabic B'), 0x575], [tr('Japanese'), 0x8d1],
  [tr('Ryukyu'), 0x8b1], [tr('8-tone Spanish'), 0x57b], [tr('Chromatic'), 0xfff]
]
const NOTE_PCS = EXERCISE_ROOTS
let freeRoot = 0, freeScaleIdx = 0
let held = new Set()
const freeScalePcs = () => Array.from({ length: 12 }, (_, i) => i).filter((st) => (SCALES[freeScaleIdx][1] >> st) & 1).map((st) => (st + freeRoot) % 12)
function freeScaleLabel() {
  const tonic = noteNames.symbol(NOTE_PCS[freeRoot])
  const [name, pattern] = SCALES[freeScaleIdx]
  if (pattern === 0xab5) return tr('{0} major', tonic)
  if (pattern === 0x5ad) return tr('{0} minor', tonic)
  if (pattern === 0x9ad) return tr('{0} harmonic minor', tonic)
  // Keep the scale selector’s own spelling, including Arabic A and Arabic B.
  return tonic + dot() + name
}

// Chord names. A template is a chord's notes above its root (a 12-bit mask), listed common
// to rare, so a set that reads two ways with neither root in the bass takes the commoner
// name (E G A C is Am7/E, not C6/E).
const CHORD_TEMPLATES = [
  ['', 0, 4, 7], ['m', 0, 3, 7], ['7', 0, 4, 7, 10], ['m7', 0, 3, 7, 10], ['maj7', 0, 4, 7, 11],
  ['dim', 0, 3, 6], ['aug', 0, 4, 8], ['sus4', 0, 5, 7], ['sus2', 0, 2, 7], ['6', 0, 4, 7, 9],
  ['m6', 0, 3, 7, 9], ['m7♭5', 0, 3, 6, 10], ['dim7', 0, 3, 6, 9], ['9', 0, 2, 4, 7, 10],
  ['add9', 0, 2, 4, 7], ['m(maj7)', 0, 3, 7, 11], ['5', 0, 7]
].map(([suffix, ...steps]) => ({ suffix, mask: steps.reduce((m, st) => m | (1 << st), 0) }))
const INTERVAL_NAMES = [tr('octave'), tr('minor second'), tr('major second'), tr('minor third'), tr('major third'), tr('perfect fourth'),
  tr('tritone'), tr('perfect fifth'), tr('minor sixth'), tr('major sixth'), tr('minor seventh'), tr('major seventh')]

// Name what is held: one note by its name, two by their interval (C and the C above are an
// octave), more as a chord with the lowest note as its root when that reads as a chord, else
// as a slash chord over the bass (E G C is C/E). spell(pc) names a pitch class.
function chordName(pitches, spell = (pc) => NOTE_PCS[pc]) {
  const notes = [...new Set(pitches)].sort((a, b) => a - b)
  if (!notes.length) return ''
  if (notes.length === 2) return INTERVAL_NAMES[(notes[1] - notes[0]) % 12]
  const pcs = [...new Set(notes.map((p) => ((p % 12) + 12) % 12))]
  const bass = pcs[0]
  if (pcs.length === 1) return spell(bass)
  const maskFrom = (root, set) => set.reduce((m, pc) => m | (1 << ((pc - root + 12) % 12)), 0)
  const match = (set) => {
    let best = null
    for (const root of set) {
      const t = CHORD_TEMPLATES.findIndex((c) => c.mask === maskFrom(root, set))
      if (t < 0) continue
      if (root === bass) return { root, t }
      if (!best || t < best.t) best = { root, t }
    }
    return best
  }
  // a chord in full; then the notes above the bass as a chord of their own over it (Em7/C)
  const m = match(pcs) || (pcs.length > 3 && !notes.slice(1).some((p) => (((p % 12) + 12) % 12) === bass) ? match(pcs.slice(1)) : null)
  if (m) return spell(m.root) + CHORD_TEMPLATES[m.t].suffix + (m.root === bass ? '' : '/' + spell(bass))
  // two notes doubled (C E C): their interval; anything else has no name
  return pcs.length === 2 ? INTERVAL_NAMES[(pcs[1] - bass + 12) % 12] : ''
}

// Note names in the Playground's key: its key signature (B♭ in F, F♯ in G), a letter of
// its own for a scale note outside that (G♯ in A harmonic minor), and the usual names
// (C♯ E♭ F♯ A♭ B♭) for anything else.
const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
function chordSpeller(root, mask) {
  const pcsOf = (r, m) => { const s = new Set(); for (let st = 0; st < 12; st++) if ((m >> st) & 1) s.add((st + r) % 12); return s }
  const scale = pcsOf(root, mask)
  // the major key that holds the scale: its own tonic, its relative major, then any; a scale
  // no major key holds (blues, whole tone, …) goes by its third
  const fits = (t) => [...scale].every((pc) => pcsOf(t, 0xab5).has(pc))
  const minorish = scale.has((root + 3) % 12) && !scale.has((root + 4) % 12)
  let tonic = [root, (root + 3) % 12, ...Array.from({ length: 12 }, (_, t) => t)].find(fits)
  if (tonic == null) tonic = minorish ? (root + 3) % 12 : root
  const label = NOTE_PCS[root]      // the key picker's name for the root always wins
  const names = label.includes('♭') ? FLAT_NAMES : label.includes('♯') ? SHARP_NAMES
    : tonic === 0 ? NOTE_PCS : [5, 10, 3, 8, 1].includes(tonic) ? FLAT_NAMES : SHARP_NAMES
  const inKey = pcsOf(tonic, 0xab5)
  const letters = new Set([...scale].filter((pc) => inKey.has(pc)).map((pc) => names[pc][0]))
  return (pc) => {
    if (inKey.has(pc)) return names[pc]
    if (scale.has(pc)) {
      const free = [SHARP_NAMES[pc], FLAT_NAMES[pc]].filter((n) => !letters.has(n[0]))
      if (free.length === 1) return free[0]
    }
    return NOTE_PCS[pc]
  }
}

// The Playground's chord: the keys you hold, the ones the pedal keeps ringing, and (for
// screenshots) chord=60,64,67 from the query. A new set of notes is named once it has
// settled, so a chord pressed or let go a key at a time never flashes the names of the
// notes in between; the name stays a second after you let go, fading out.
import { sustainDown as pedalHeld } from './audio.js'   // hoisted like the imports at the top
let fpChord = { name: '', at: 0 }        // the name shown; at: when its keys were let go (0 while held)
let fpNotes = { key: '', since: 0 }      // the notes sounding now, and since when
let fpRinging = new Set()
let fpPrevHeld = new Set()
let fpDemo = null
const noteVel = new Map()   // pitch -> last strike velocity, for the Playground's bloom
let fpSpell = (pc) => NOTE_PCS[pc]
const CHORD_SETTLE_MS = 60
const CHORD_FADE_MS = 1000
// Called every Playground frame; returns the label's opacity (1 while held, then down to 0).
function updateFreeplayChord(now) {
  if (pedalHeld()) { for (const p of fpPrevHeld) if (!held.has(p)) fpRinging.add(p) } else fpRinging.clear()
  fpPrevHeld = new Set(held)
  const pitches = [...held, ...fpRinging, ...(fpDemo || [])]
  const key = [...new Set(pitches)].sort((a, b) => a - b).join(',')
  if (key !== fpNotes.key) fpNotes = { key, since: now }
  if (!pitches.length || now - fpNotes.since >= CHORD_SETTLE_MS) {
    // A named interval has no spelled pitches. The first letter of a
    // translated word cannot tell us whether this is a chord symbol.
    let symbol = false
    const name = chordName(pitches, pc => {
      symbol = true
      return noteNames.symbol(fpSpell(pc))
    })
    if (name) fpChord = { name, symbol, at: 0 }
    else if (fpChord.name && !fpChord.at) fpChord.at = now
  }
  if (fpChord.at && now - fpChord.at >= CHORD_FADE_MS) fpChord = { name: '', at: 0 }
  const alpha = fpChord.at ? Math.max(0, 1 - (now - fpChord.at) / CHORD_FADE_MS) : 1
  syncFreeplaySubtitle(alpha)
  return alpha
}
// "C major · Am7" under the title: the chord name in white, fading with the one on the stage
function syncFreeplaySubtitle(alpha = 1) {
  const el = $('subtitle')
  const label = freeScaleLabel()
  if (el.textContent !== label + (fpChord.name ? ' · ' + fpChord.name : '')) {
    el.textContent = label
    if (fpChord.name) {
      const c = document.createElement('span')
      const b = document.createElement('b')
      c.className = 'fp-chord'
      b.textContent = fpChord.name
      c.append(' · ', b)
      el.append(c)
    }
  }
  const c = el.querySelector('.fp-chord')
  if (c) c.style.opacity = alpha < 1 ? alpha.toFixed(2) : ''
}

function startFreeplay(root) {
  initAudio()
  resetSession()
  freeplay = true
  song = null
  player = null
  const saved = settings.freeScale || {}
  freeRoot = ((Number(root != null ? root : saved.root) || 0) % 12 + 12) % 12
  freeScaleIdx = Number.isInteger(saved.idx) && SCALES[saved.idx] ? saved.idx : 0
  const demo = new URLSearchParams(location.search).get('chord')
  fpDemo = demo ? demo.split(',').map(Number).filter((p) => Number.isInteger(p) && p >= 0 && p < 128) : null
  fpChord = { name: '', at: 0 }
  fpNotes = { key: '', since: 0 }
  fpRinging.clear()
  showScreen('play')
  tvSyncLayout()
  $('title').textContent = tr('Playground')
  syncFreeplayBar()
  syncHudButtons()
  status(tr('The lit keys are in the scale. Play anything.'))
  resize()
  maybeStartTake()
}
function syncFreeplayBar() {
  fpSpell = chordSpeller(freeRoot, SCALES[freeScaleIdx][1])
  syncFreeplaySubtitle()
  $('fpRoot').value = String(freeRoot)
  $('fpScale').value = String(freeScaleIdx)
  settings.freeScale = { root: freeRoot, idx: freeScaleIdx }
  saveSettings()
}

/* ============================== device mode ============================== */
// Expression on the keyboard itself: MIDI_USE_MPE=2, KEY_PITCH_BEND_AMOUNT=41,
// PITCH_BEND_RANGE=3, and per firmware mode N (base 100 + 7*N) pitchEnable base+2
// and pressureEnable base+3 (roli_BlockConfigId.h).
// The light style is drawn by the app (blocksd's program owns the LEDs), so the
// device config only carries expression. All four firmware modes get the same
// setting, so it holds whichever mode the keyboard is in, and nothing depends on
// the daemon knowing the active mode (it often doesn't: it only knows items it
// has been asked about).
const MODE_BASE = (modeIndex) => 100 + 7 * modeIndex
// Pressure (settings.expression) and pitch bend from rocking a key (settings.glide) are separate; MPE if either is on
const exprStateText = () => !settings.expression && !settings.glide ? tr('off')
  : settings.glide && settings.expression ? tr('waiting for bend/pressure…')
    : settings.glide ? tr('waiting for bend…') : tr('waiting for pressure…')
function desiredDeviceConfig() {
  const pressure = settings.expression ? 1 : 0, glide = settings.glide ? 1 : 0
  const bend = Math.max(1, Math.min(12, settings.bendRange || 12))
  const want = { 2: pressure || glide ? 1 : 0, 41: bend, 3: bend }
  for (let m = 0; m < 4; m++) { want[MODE_BASE(m) + 2] = glide; want[MODE_BASE(m) + 3] = pressure }
  return want
}

// The device drops bursty config writes, so they are staggered, then read back.
let configAttempts = 0
let configTimers = []
function writeDeviceConfig(items) {
  for (const t of configTimers) clearTimeout(t)
  const entries = Object.entries(items)
  configTimers = entries.map(([item, value], i) =>
    setTimeout(() => { if (daemonFrames()) daemon.setConfig(Number(item), value) }, 120 * i))
  configTimers.push(setTimeout(() => { if (daemonFrames()) daemon.configGet() }, 900 + 120 * entries.length))
}
function applyDeviceMode() {
  guardApiMode()
  if (!daemonFrames()) return
  configAttempts = 0
  writeDeviceConfig(desiredDeviceConfig())
}

// Called with the daemon's copy of the device config: check the writes landed,
// and write again what didn't (a few times).
function onDeviceConfig(values) {
  if (!daemonFrames()) return
  const want = desiredDeviceConfig()
  const missing = Object.entries(want).filter(([k, v]) => values[k] !== v)
  if (!missing.length) {
    console.log('DEVICE config CONFIRMED expression=' + (settings.expression ? 'on' : 'off') + ' bend=' + want[41] +
      (values[20] != null ? ' activeMode=' + values[20] : ''))
    configAttempts = 0
  } else if (configAttempts < 3) {
    configAttempts++
    console.log('DEVICE config retry ' + configAttempts + ' items=' + missing.map(([k]) => k).join(','))
    writeDeviceConfig(Object.fromEntries(missing))
  } else {
    console.log('DEVICE config MISMATCH after retries want=' + JSON.stringify(want) + ' got=' + JSON.stringify(values))
    configAttempts = 0
  }
}

/* ============================== generated band ============================== */
function computeBand(song) {
  if (!song || !song.notes || !song.notes.length) return []
  const beat = 60 / (song.tempo || 120)
  const events = []
  const total = Math.ceil(song.duration / beat)
  for (let b = 0; b < total; b++) {
    const t0 = b * beat, t1 = t0 + beat
    const inBeat = song.notes.filter((n) => n.start < t1 && n.start + n.dur > t0)
    let pitch = null
    if (inBeat.length) {
      const low = inBeat.reduce((m, n) => (n.pitch < m.pitch ? n : m))
      pitch = 36 + (((low.pitch % 12) + 12) % 12)
    }
    events.push({ time: t0, pitch, accent: b % 4 === 0 })
  }
  return events
}
function resetBand(pos) {
  bandPos = Math.max(0, pos)
  for (const ev of bandEvents) if (ev.time >= bandPos - 0.02 && ev.pitch && ev.time < bandPos + 0.02) { bandPos = ev.time; break }
}
// <midi-lights>
// Generic MIDI key lights (renderer/midi-lights.js) for lighted keyboards and LED strips that the ROLI and key-light paths do not
// cover. It reads the same sources as the key-light keyboard (partyTargetBase) but sends plain MIDI, and it never shares a port with
// another light path: a port that full colour frames, a key-light keyboard or the note lights above already drive stays theirs,
// unless the person chose a different output for these lights.
const midiLights = createMidiLights()
let midiLightBusy = false            // a Test lights run or a wizard probe is using the output: the live lights wait
let midiLightWake = null
function midiLightOutputs() { return midi ? [...midi.outputs.values()].filter((p) => p && p.state !== 'disconnected' && !airwavePort(p)) : [] }
// "Same as keyboard": the keyboard's light output, or else the output that has the keyboard's own name
function midiLightKeyboardOutput() {
  if (midiOutput) return midiOutput
  if (!midiInput || midiOpening) return null          // ports are being rebound: nothing is known to be free yet
  // a ROLI or key-light keyboard keeps its own light paths, also while one of them has let go of the port for a moment
  return midiLightOutputs().find((p) => p.name === midiInput.name && !isPartyOut(p) && !KB_PORT.test(portLabel(p)) && !KB_MAKER.test(portLabel(p))) || null
}
// Every output another light path drives or is about to drive: the bound ones (and both ports of a joined row), the ones being
// bound right now, every key-light keyboard, and every port with a BLOCKS link
function ownedMidiLightPorts() {
  const list = [midiOutput, midiOutput2, ...portsBehind(midiOutput), ...portsBehind(midiOutput2), ...blockLinks.keys()]
  for (const p of [midiOpening, midiOpenFailure, midiOutputFailure]) {
    if (p) list.push(p.output, p.output2, ...portsBehind(p.output), ...portsBehind(p.output2))
  }
  for (const p of midiLightOutputs()) if (isPartyOut(p)) list.push(p)
  // the light service holds a ROLI board: no other sender may share its port, chosen by hand or probed
  if (daemonOwnsKeyboard() || daemon?.ready) for (const p of midiLightOutputs()) if (KB_PORT.test(portLabel(p)) || KB_MAKER.test(portLabel(p))) list.push(p)
  return list.filter(Boolean)
}
// The Diagnostics line for how the keys are lit; generic MIDI key lights are named too when they drive an output of their own
function diagTransport() {
  const main = pageDrives() ? tr('Full colour (in app)') : daemonFrames() ? tr('Full colour frames') : partyBound() ? partyDetailText() : midiOutput || midiOutput2 ? tr('MIDI notes') : ''
  const generic = midiLightPortNow ? tr('MIDI key lights ({0}) on {1}', settings.midiLightMode, midiLightPortNow.name || tr('an output')) : ''
  return [main, generic].filter(Boolean).join(' + ') || tr('No active transport')
}
// A ROLI board (or its light service) is connected: it owns the colour-light settings
function isRoliConnected() {
  return !!daemon?.ready || hasNoteLightPort() ||
    [midiInput, midiInput2, midiOutput, midiOutput2].some((p) => p && !isPartyOut(p) && (KB_PORT.test(portLabel(p)) || KB_MAKER.test(portLabel(p))))
}
// The generic MIDI key lights are the only light path that is on: they alone explain the Key lights line and which rows apply
function genericLightsOnly() { return !framesDrive() && !partyBound() && !isRoliConnected() }
function genericLightsOwnState() {
  if (settings.midiLightMode === 'off' || framesDrive() || partyBound()) return false
  return genericLightsOnly() || (!!midiLightPortNow && !midiOutput)
}
// The chosen output exists but another light path drives it
function midiLightPortRefused() {
  const id = settings.midiLightPort
  if (midiLightPortNow) return false
  const port = id ? midiLightOutputs().find((p) => p.id === id) : midiLightKeyboardOutput()     // '' is the keyboard's own output
  return !!port && ownedMidiLightPorts().includes(port)
}
// What the Key lights line says while the generic lights are the path: on, or exactly why not
function genericLightsStatus() {
  if (!genericLightsOwnState()) return ''
  if (midiLightPortNow) return tr('On: {0}', (MIDI_LIGHT_MODES.find((m) => m.id === settings.midiLightMode) || {}).label || tr('MIDI key lights'))
  if (midiLightPortRefused()) return tr('Off: this output is already lit by Keylight')
  if (settings.midiLightPort) return tr('Off: saved output not connected')
  return tr('Off: choose a light output above')
}
function resolveMidiLightPort() {
  return resolveLightPort({
    mode: settings.midiLightMode, portId: settings.midiLightPort, outputs: midiLightOutputs(), keyboardOutput: midiLightKeyboardOutput(),
    owned: ownedMidiLightPorts()
  })
}
// Called when the setting, the ports or the keyboard change: lights go out on the old port before the new one is used
function syncMidiLights() {
  settings.midiLightMode = normalizeMidiLightMode(settings.midiLightMode)
  const port = resolveMidiLightPort()
  // the generic Test lights is running on a port that is no longer the lights' output (or the lights went off): end it
  if (genericTestOn && (settings.midiLightMode === 'off' || port !== midiLightPortNow)) cancelLightTest()
  midiLights.setMode(settings.midiLightMode)
  if (port !== midiLightPortNow) {
    midiLights.setPort(port)
    midiLightPortNow = port
    if (port && port.open && port.connection !== 'open') { try { Promise.resolve(port.open()).catch(() => {}) } catch (_e) {} }
  }
  syncMidiLightUi()
  showDaemonState()      // the "Key lights" line in Settings says On: MIDI key lights, or goes back to what it said
}
// What the generic lights show: the keys to play now, as { pitch, hand, finger }. The hint, hand guide and Jam sources match
// partyTargetBase; the keys coming up next are not lit (a lighted keyboard shows one set of keys at a time).
function midiLightNotes(snap) {
  const out = []
  const put = (pitch, hand, finger) => out.push({ pitch, hand: hand === 'left' || hand === 'right' ? hand : null, finger })
  if (handGuideRun) {
    const map = handGuideOverlay(0.5)
    if (map) for (const [pitch, e] of map) if (e.kind !== 'placed' && e.on) put(pitch, e.hand, e.finger)
    return out
  }
  if (snap && screen === 'play' && player && song && !freeplay) {
    if (!player.active && !player.armed) return out            // paused: dark
    if (player.armed) { for (const n of player.firstWaitNotes()) put(n.pitch, n.hand, n.finger); return out }
    if (settings.midiLightMode === 'finger-channels' && player.mode === 'PRACTISE' && player.advancement !== 'continuous') {
      // The strip holds pressed guides until every note in the chord is released
      // together. A sustained bass note from an earlier group must not join it.
      if (snap.waiting) for (const n of snap.waitNotes) put(n.pitch, n.hand, n.finger)
      return out
    }
    for (const n of snap.activeNotes) {
      if (snap.waiting && snap.waitNotes?.includes(n) && !snap.needPitches.has(n.pitch)) continue
      put(n.pitch, n.hand, n.finger)
    }
    if (snap.waiting) for (const n of snap.waitNotes || []) if (snap.needPitches.has(n.pitch)) put(n.pitch, n.hand, n.finger)
    return out
  }
  for (const pitch of quizHintPitches()) put(pitch, null)
  for (const pitch of jamLitPitches()) put(pitch, null)
  return out
}
// Every frame (a song) and every idle frame (anywhere else): leaving the player, a quiz or Jam sends an empty list, so keys go dark.
function updateMidiLights(snap) {
  if (midiLightBusy) return
  if (settings.midiLightMode === 'off' || !midiLightPortNow) { midiLights.clear(); return }
  if (midiLightPortNow.state === 'disconnected') { syncMidiLights(); return }
  midiLights.update(document.hidden ? [] : midiLightNotes(snap))
}
function clearMidiLights() { midiLights.clear() }
// Test lights and the wizard's probe: one fixed chord on a port, then every key let go. Ends at once on cancel.
let midiProbeClear = null            // lets every key of the running probe go, at once
async function runMidiProbe(port, probeId, holdMs = 1200) {
  if (midiLightBusy) return { ok: false, busy: true, probeId, sent: 0 }
  if (!port || (port.state === 'disconnected')) return { ok: false, probeId, sent: 0 }
  midiLightBusy = true
  midiLights.clear()
  try {
    return await runLightProbeStep(port, probeId, { holdMs, onStart: (clear) => { midiProbeClear = clear }, sleep: (ms) => new Promise((resolve) => { const t = setTimeout(resolve, ms); midiLightWake = () => { clearTimeout(t); resolve() } }) })
  } finally {
    midiLightWake = null
    midiProbeClear = null
    midiLightBusy = false
  }
}
// The keys go off in this call (a hiding page runs no more timers), and the waiting probe ends
function cancelMidiProbe() { if (midiProbeClear) midiProbeClear(); if (midiLightWake) midiLightWake() }
// The page is hiding or closing: a Test lights run and a wizard probe end now, with every key let go
function stopMidiLightTests() {
  deviceSupport?.cancelProbe()
  cancelMidiProbe()
  if (genericTestOn) cancelLightTest()
}
// Settings > Test lights when only the generic lights can run it (no full colour, key-light or ROLI note lights on this test)
let genericTestOn = false, genericTestGen = 0
async function runGenericLightTest() {
  const port = midiLightPortNow
  const probe = LIGHT_PROBES.find((p) => p.mode === settings.midiLightMode)
  if (!port || !probe || midiLightBusy) return false
  const btn = $('testLights')
  const gen = ++genericTestGen
  lightTestActive = true
  genericTestOn = true
  btn.disabled = true
  btn.textContent = tr('Testing…')
  status(tr('Testing the lights: a chord lights for a moment'))
  let res = null
  try {
    if (port.open && port.connection !== 'open') await port.open()      // a closed port would drop the chord, as in the wizard's probe
    if (gen !== genericTestGen) return true                              // cancelled while the port opened: no chord, the button is already back
    res = await runMidiProbe(port, probe.id)
  } catch (_e) { res = null }
  if (gen !== genericTestGen) return true              // cancelled, or another test took over: it owns the button now
  genericTestOn = false
  if (!lightTestActive) { deviceSupport?.paintLights?.(); return true }       // cancelLightTest already put everything back
  lightTestActive = false
  btn.disabled = false
  btn.textContent = tr('Test lights')
  deviceSupport?.paintLights?.()                       // the wizard's Lights check button comes back too
  status(res && res.ok ? tr('Sent three notes and their releases. Did the keys light up and turn off?') : tr('Could not send to that output. Is it switched on and free?'))
  return true
}
// "Use this for my key lights" in the wizard: the same two settings the rows in Settings change
function applyMidiLights(mode, portId) {
  settings.midiLightMode = normalizeMidiLightMode(mode)
  settings.midiLightPort = settings.midiLightMode === 'off' ? '' : String(portId || '')
  saveSettings()
  syncMidiLights()
  return { ok: true, active: !!midiLightPortNow, refused: midiLightPortRefused() }
}
function fillMidiLightPorts() {
  const sel = $('midiLightPort')
  if (!sel) return
  const outs = midiLightOutputs()
  const options = [['', tr('Same as keyboard')], ...outs.map((p) => [p.id, p.name || tr('Unnamed output')])]
  if (settings.midiLightPort && !outs.some((p) => p.id === settings.midiLightPort)) options.push([settings.midiLightPort, tr('Saved output (not connected)')])
  const sig = JSON.stringify(options)
  if (sel.dataset.sig !== sig) {
    sel.dataset.sig = sig
    sel.replaceChildren(...options.map(([value, text]) => { const o = document.createElement('option'); o.value = value; o.textContent = text; return o }))
  }
  sel.value = settings.midiLightPort || ''
}
function syncMidiLightUi() {
  const mode = $('midiLightMode')
  if (!mode) return
  if (!mode.options.length) mode.replaceChildren(...MIDI_LIGHT_MODES.map((m) => { const o = document.createElement('option'); o.value = m.id; o.textContent = m.label; o.title = m.desc; return o }))
  mode.value = normalizeMidiLightMode(settings.midiLightMode)
  fillMidiLightPorts()
  $('midiLightPortRow').classList.toggle('hidden', settings.midiLightMode === 'off')
  syncKeyboardChoice()
}
// The Keyboard lights card shows whenever there is an output to light, or the lights are already on (also for keyboards Keylight does not light itself)
function genericLightsVisible() { return settings.midiLightMode !== 'off' || midiLightOutputs().length > 0 }
// </midi-lights>
/* ============================== Tier-B light fallback ============================== */
// If the blocksd daemon is absent the stock Littlefoot program still lights keys
// from plain MIDI note-ons (velocity indexes a fixed colour table). midiOutput is
// only ever the keyboard itself (pickPorts): on any other output these notes would
// play a synth or a DAW.
// With two keyboards on two cables, a pitch on the screen is a key on one of them, reached on that
// one's port at the note it plays there. Where it was lit is kept, so a light that comes off
// after the keys have moved still goes to the right place.
const litRoutes = new Map()    // pitch -> [port, note]
// Note Ons are for ROLI and LUMI outputs only: a PartyKeys-family port echoes a Note On back as a key press, which
// would be scored, so it is lit by SysEx through partyLights (below) and never appears here.
const hasNoteLightPort = () => !!((midiOutput && !isPartyOut(midiOutput)) || (midiOutput2 && !isPartyOut(midiOutput2)))
function noteRoute(pitch) {
  if (!midiInput2) return midiOutput && !isPartyOut(midiOutput) ? [midiOutput, pitch] : null
  const i = pitch - kbBase(), side = Math.floor(i / 24)
  if (side !== 0 && side !== 1) return null
  const played = pair.side.indexOf(side)
  const out = settings.kbLightsSwap ? 1 - played : played    // the two ports' outputs can come the other way round
  const port = out ? midiOutput2 : midiOutput
  return port && !isPartyOut(port) ? [port, pair.low[played] + i - 24 * side] : null
}
const NOTE_DIM = 128            // in updateNoteLights' map: this key is the dim kind (poly aftertouch sets its level)
const NOTE_DIM_LEVEL = 30
// Puts a port (every joined block on it) into exact-colour API mode, once; returns the block indices.
function prepareApi(port) {
  const devs = blockIndices(port)
  if (!apiModePorts.has(port) || !apiDevs.has(port)) { apiModePorts.add(port); apiDevs.set(port, new Set()) }
  const links = linksFor(port), link = links[0] || null, ready = apiDevs.get(port)
  for (const l of links) l.setApi(true, 'lights')    // begins API mode on each block, and pings or it ends after 5 s
  for (const dev of devs) {
    if (ready.has(dev)) continue                    // a block snapped on later gets set up too
    if (!link) beginApiMode(port, dev)
    setLightingMode(port, LIGHTING_MODE.playingSong, 1, dev)
    ready.add(dev)
  }
  return devs
}
function updateNoteLights(desired) {
  guardApiMode()
  if (!hasNoteLightPort()) return
  for (const [pitch, vel] of desired) {
    const prev = litNotes.get(pitch)
    if (prev === vel) continue
    const was = litRoutes.get(pitch), route = was || noteRoute(pitch)
    if (!route) continue
    if (identifyTimers.has(route[0])) continue      // that keyboard is flashing "which one is this?": leave it alone until it ends
    try {
      if (vel & EXACT_FLAG) {                       // true per-key colour: the keyboard's API lighting mode
        const port = route[0], devs = prepareApi(port)    // every joined block gets its copy
        for (const dev of devs) setKeyOn(port, route[1], 0xff000000 | (vel & 0xffffff), dev)
      } else {
        if (prev & EXACT_FLAG) for (const dev of blockIndices(route[0])) setKeyOff(route[0], route[1], dev)
        if (vel >= NOTE_DIM || prev >= NOTE_DIM) route[0].send([0xa0, route[1], vel >= NOTE_DIM ? NOTE_DIM_LEVEL : 127])
        route[0].send([0x90, route[1], vel & 0x7f])
      }
    } catch (_e) {}
    litNotes.set(pitch, vel)
    litRoutes.set(pitch, route)
  }
  for (const pitch of [...litNotes.keys()]) {
    if (desired.has(pitch)) continue
    const route = litRoutes.get(pitch), note = litNotes.get(pitch)
    if (route && identifyTimers.has(route[0])) continue     // its lights are cleared when the flash ends
    if (route) {
      try {
        if (note & EXACT_FLAG) for (const dev of blockIndices(route[0])) setKeyOff(route[0], route[1], dev)
        else {
          route[0].send([0x80, route[1], 0])
          if (note >= NOTE_DIM) route[0].send([0xa0, route[1], 127])
        }
      } catch (_e) {}
    }
    litNotes.delete(pitch)
    litRoutes.delete(pitch)
  }
}
/* ============================== Key lights on a PartyKeys-family keyboard ============================== */
// <party-lights>
// PartyKeys, PartyStudio / SAM5704 and PopuPiano light their keys by SysEx, never by Note On: the firmware echoes a Note On back as a key
// press, which would be scored. renderer/party-lights.js is the controller; this block decides when one exists (syncPartyLights) and what it
// is told (partyTarget). Every ROLI path (Note On lights, sweeps, BLOCKS SysEx, identify, exact colours) asks isPartyOut(port) first.
const isPartyPort = (port) => !!port && partyProfileFor(port) !== null
const isPartyOut = isPartyPort
const partyKeysFromName = (label) => { const kind = partyProfileFor({ name: String(label || '') }); return kind === 'popu' ? 29 : kind ? 36 : 0 }
const partyBound = () => isPartyOut(midiOutput)
let partyLights = null          // the live controller; null when there is none (partyPlanNow says why)
let partyPlanNow = null         // planParty() for the current output
let partyStatus = { state: 'none', detail: '' }   // the controller's last status: starting, ready, sent, error
let partyRange = null           // { low, high, units, octave } the controller found by asking the keyboard
let partySig = ''               // the last target handed to the controller ('\0': send the current one again)
let partyTestTimers = []
let partyTestOn = false
let partyTestDisabled = false   // Test lights is greyed out by us (not by a running test)
const partyUsable = () => !!partyLights && (partyStatus.state === 'ready' || partyStatus.state === 'sent')   // not while starting: open() can take seconds
const partyKeysLive = () => (partyBound() && partyLights && partyRange && partyRange.units > 0 && partyPlanNow?.profile !== 'popu' ? 36 * partyRange.units : 0)
const partyColorMode = () => (['one', 'hands', 'rgb'].includes(settings.partyColor) ? settings.partyColor : 'rgb')

function partyProblemText() {
  if (!partyBound()) return ''
  if (partyStatus.state === 'error') return tr('Key lights stopped: {0}. Try reconnecting the keyboard.', partyStatus.detail || tr('a send failed'))
  if (partyPlanNow && !partyPlanNow.available) return partyPlanNow.message
  return ''
}
const partyStateText = () => (!partyBound() ? '' : partyProblemText() || (!partyLights ? tr('Key lights unavailable') : partyUsable() ? tr('On: keys to play (beta)') : tr('Starting key lights…')))

// What the report and the Settings line say: what was detected and why the lights are or aren't on.
function partyDiagnostics() {
  const st = partyLights ? partyLights.status() : null
  const plan = partyPlanNow
  return {
    profile: st?.profile || plan?.profile || 'none', mode: st?.mode || plan?.mode || 'one', state: partyStatus.state, detail: partyStatus.detail,
    sysex: !!plan?.sysex, paired: !!plan?.inputIds?.length, reason: plan?.reason || '',
    low: st?.range.low ?? null, high: st?.range.high ?? null, units: st?.range.units ?? 0, frames: st?.frames ?? 0
  }
}
function partyDetailText() {
  const d = partyDiagnostics()
  const keys = d.low == null ? '' : tr('keys {0} to {1}{2}', noteName(d.low), noteName(d.high), d.units > 1 ? tr(' ({0} units)', d.units) : '')
  return [tr('Detected: {0}', midiOutput?.name || 'keyboard'), tr('lights {0}{1}', d.profile, d.mode !== 'one' && d.profile !== 'none' ? ' / ' + d.mode : ''), keys,
    'SysEx ' + (d.sysex ? tr('on') : tr('off')), tr('input {0}', d.paired ? tr('paired') : d.profile === 'popu' ? tr('not needed') : tr('not paired')), tr('status {0}', d.state)].filter(Boolean).join(' · ')
}

function disposeParty() {
  partyLast = new Map()
  partyUsedAt = -Infinity
  if (partyTestOn) {      // dispose sends the final clear itself: no second one from the test
    cancelPartyTest(false)
    lightTestActive = false
    const btn = $('testLights')
    if (btn) { btn.disabled = false; btn.textContent = tr('Test lights') }
  }
  cancelPartyTest()
  if (partyLights) { try { partyLights.dispose() } catch (_e) { /* a dying port */ } }
  partyLights = null
  partyStatus = { state: 'none', detail: '' }
  partyRange = null
  partySig = ''
}

// Builds, keeps or drops the controller. Idempotent: the signature is {output, paired inputs, profile, mode, SysEx, colours}, so the
// port opening and its first send (both fire onstatechange) never restart a 120 ms init. Called on every port or membership change
// (input or output), when Lights colour changes, and by Retry.
function syncPartyLights(force = false) {
  if (!midi || !isPartyOut(midiOutput)) { disposeParty(); partyPlanNow = null; syncPartySettings(); return }
  const inputs = [midiInput, midiInput2, midiRowInput].filter(Boolean)    // only a bound input counts as the keyboard's own
  const options = {
    output: midiOutput, inputs, outputs: midi.outputs, sysexGranted: midiSysexGranted, access: midi,
    mode: partyColorMode(),   // planParty decides: the speaker relay falls back to one colour, a direct PartyKeys and a PopuPiano keep it
    colors: { right: hexToRgb(COLORS.hand.right), left: hexToRgb(COLORS.hand.left) }
  }
  const plan = planParty(options)
  const current = partyLights ? partyLights.signature : partyPlanNow?.signature
  if (!force && current === plan.signature && (partyLights || !plan.available)) { partyPlanNow = plan; syncPartySettings(); return }
  disposeParty()
  partyPlanNow = plan
  partyStatus = { state: plan.available ? 'starting' : 'unavailable', detail: plan.available ? '' : plan.message }
  console.log('PARTY lights ' + (plan.available ? plan.profile + ' mode=' + plan.mode : 'unavailable (' + plan.reason + ')') + ' on ' + (midiOutput.name || 'output'))
  if (plan.available) {
    partyLights = createPartyLights({ ...options, onDemand: true, onStatus: partyStatusChanged, onRange: partyRangeChanged })
    partySig = '\0'
  }
  syncPartySettings()
}

function refreshPartyUi() {
  syncPartySettings()
  updateKbChip()
  renderSetup()
  emitKeyboard()
}
function partyStatusChanged(state, detail) {
  const next = { state, detail: detail || '' }
  if (partyStatus.state === next.state && partyStatus.detail === next.detail) return
  partyStatus = next
  if (state === 'error') { console.log('PARTY lights error: ' + next.detail); recordDiagnosticFailure('MIDI', 'Key lights', new Error(next.detail || tr('send failed')), true); if (partyTestOn) cancelLightTest() }   // a failed test must not report "done"
  refreshPartyUi()
}
// The keyboard said where its keys are (units spliced together, octave button): the screen follows, like a ROLI keyboard's octave does.
function partyRangeChanged(range) {
  partyRange = range
  partyLast = new Map()       // the keys mean other notes now
  if (range.units > 0 && !midiInput2) {
    const zero = kbWindowZero()
    if ((range.low - zero) % 12 === 0) {
      const oct = (range.low - zero) / 12
      if (oct !== kbOctave) {
        kbOctave = oct
        kbSetAt = performance.now()
        rememberKeysAt()
        if (player) player.setWindowStart(kbBase())
        recheckHands()
        syncOctaveUI()
        hintSongOffKeys()
        console.log('PARTY keyboard octave base=' + kbBase())
      }
    }
  }
  applyKeyCount()
  refreshPartyUi()
}
// The keyboard's own reports (route, octave): from the paired input only, and never scored.
function partyTap(data, portId) {
  if (partyLights && portId != null) partyLights.receive(Array.from(data), portId)
}

// What should be lit, as note -> { hand, dim, rgb, brightness }: the same sources the ROLI lights read, without LUMI velocities. A held key that
// is not a target is left to the keyboard's own press light. Paused or idle is dark. A target with nothing in it is dark too.
let partyLast = new Map()   // the previous target: pitch -> what its light was last told
function partyTarget(snap) {
  const direct = partyLights?.status().profile === 'rgb15'
  const out = partyTargetBase(snap, direct)
  // Firmware overlays its own press colour. Redraw the target on both key-down and key-up at the same brightness.
  if (direct) for (const pitch of held) {
    const e = out.get(pitch)
    if (e) e.held = true
  }
  // A light never steps down under a finger: the keyboard draws its own light while a key is down, and may put the old colour back when
  // it comes up, so the off (or the fainter level) has to be the last thing it hears. Whatever happens to the song meanwhile (played,
  // paused, finished, another loop or section), the key keeps its light until the release, and the next frame sends the right one.
  // The hand guide is the exception: there a resting finger is meant to dim its key.
  if (!handGuideRun) for (const pitch of held) {
    const last = partyLast.get(pitch)
    if (last && partyLevel(last) > partyLevel(out.get(pitch))) out.set(pitch, last)
  }
  partyLast = new Map(out)
  return out
}
const partyLevel = (e) => !e ? 0 : e.dim ? e.brightness ?? 0.22 : 1
// Three stable preview levels in real seconds. A frozen song cannot predict when the next beat will arrive.
function partyPreviewBrightness(n, snap, countIn) {
  if (snap.waiting) return 0.04
  if (!Number.isFinite(n.start) || !Number.isFinite(snap.position) || !Number.isFinite(snap.rate) || snap.rate <= 0) return undefined
  const seconds = countIn + timeUntil(n, snap) / snap.rate
  return seconds <= 0.5 ? 0.22 : seconds <= 1.2 ? 0.09 : 0.04
}
// The same key twice in a row must blink, or two notes look like one long one: just before the second is due the key drops to its
// preview level. Real seconds, at most a third of the note; a gap too short to survive Bluetooth is not worth the flicker.
const PARTY_RESTRIKE = 0.12, PARTY_RESTRIKE_MIN = 0.05
function partyRestrikes(n, snap) {
  if (snap.waiting || !(snap.rate > 0) || snap.countInUntil > snap.now) return false
  const again = player.nextStrike(n.pitch, snap.position, PARTY_RESTRIKE * snap.rate)
  if (again == null) return false
  const gap = Math.min(PARTY_RESTRIKE, 0.35 * (again - n.start) / snap.rate)
  return gap >= PARTY_RESTRIKE_MIN && (again - snap.position) / snap.rate <= gap
}
function partyTargetBase(snap, direct) {
  const out = new Map()
  const put = (pitch, hand, dim, rgb, brightness) => {
    const prev = out.get(pitch)
    if (!prev || (prev.dim && (!dim || brightness > prev.brightness))) {
      out.set(pitch, { hand: hand === 'left' || hand === 'right' ? hand : null, dim, rgb, brightness })
    }
  }
  if (handGuideRun) {
    const map = handGuideOverlay(0.5)
    if (map) for (const [pitch, e] of map) put(pitch, e.hand, e.kind === 'placed' || !e.on, guideRgb(e))
    return out
  }
  if (snap && screen === 'play' && player && song && !freeplay) {
    if (!player.active && !player.armed) return out        // paused: dark, and Resume lights the current notes again
    const rgb = partyColorMode() === 'rgb' ? (n) => hexToRgb(noteColor(n, settings.view)) : noteRgb
    if (player.armed) {                                    // Wait mode waiting for the first key (also after leading silence)
      for (const n of player.firstWaitNotes()) put(n.pitch, n.hand, false, rgb(n))
      return out
    }
    const countIn = direct && Number.isFinite(snap.countInUntil) && Number.isFinite(snap.now) ? Math.max(0, snap.countInUntil - snap.now) : 0
    // Both Wait styles show the current chord, either active or just ahead. Only missing keys should stay lit.
    const waiting = direct && snap.waiting ? new Set(snap.waitNotes) : null
    // Bright: press now. Faint: coming up. Dark: done. A note already played goes dark, even while it still sounds, so a key never
    // asks twice. summary is null in Watch: nothing is played there.
    const done = (n) => !!snap.summary && isHit(snap.summary, n)
    for (const n of snap.activeNotes) {
      if (waiting?.has(n) || done(n)) continue
      if (partyRestrikes(n, snap)) { put(n.pitch, n.hand, true, rgb(n), direct ? 0.22 : undefined); continue }
      put(n.pitch, n.hand, countIn > 0, rgb(n), countIn > 0 ? partyPreviewBrightness(n, snap, countIn) : undefined)
    }
    for (const n of snap.upcomingNotes) {
      if (waiting?.has(n) || (!(n.start <= snap.position) && done(n))) continue   // behind the playhead: the loop's next round, where it is asked for again
      put(n.pitch, n.hand, true, rgb(n), direct ? partyPreviewBrightness(n, snap, countIn) : undefined)
    }
    if (snap.waiting) for (const n of snap.waitNotes || []) if (snap.needPitches.has(n.pitch)) put(n.pitch, n.hand, false, rgb(n))
    return out
  }
  for (const pitch of quizHintPitches()) put(pitch, null, false, quizHintRgb())      // a hint is a key to press: always lit
  for (const pitch of jamLitPitches()) put(pitch, null, false, userRgb())
  return out
}
function partySignature(target) {
  return [...target].sort((a, b) => a[0] - b[0]).map(([pitch, s]) => pitch + ':' + (s.hand || '') + (s.dim ? 'd' + (s.brightness ?? '') : '') + (s.held ? 'h' : '') + ':' + (s.rgb ? s.rgb.join('.') : '')).join(',')
}
// Keylight has the keys only while it has a use for them: a song (paused too, that is dark), a note game, the hand guide, Jam's scale. After
// that the keyboard shows its own colours again. The short wait keeps a quick change of screen from flashing them.
const PARTY_GIVE_BACK_MS = 1200
let partyUsedAt = -Infinity
function partyInUse(target) {
  if (document.hidden) return false
  if (handGuideRun) return true
  if (screen === 'play' && !freeplay) return !!player && !!song && $('results').classList.contains('hidden')
  return target.size > 0 || (screen === 'quiz' && !!quiz && !quiz.over)
}
// Called every frame. Only a changed target reaches the controller, so an empty target never repeats its clear frame. A key that was lit
// gets its light once more when the finger leaves it, whatever happened while it was down.
let partyLetGo = new Map()  // the releases (letGoAt) the last frame has dealt with
function updatePartyLights(snap) {
  if (!partyLights || partyTestOn || partyStatus.state === 'error') return     // a running Test lights keeps the keys
  const target = document.hidden ? new Map() : partyTarget(snap)
  if (partyInUse(target)) {
    partyUsedAt = performance.now()
    if (partyLights.hold(true)) partySig = '\0'
  } else if (performance.now() - partyUsedAt >= PARTY_GIVE_BACK_MS) partyLights.hold(false)
  const sig = partySignature(target)
  const lifted = partyLights.released([...letGoAt].filter(([p, at]) => partyLetGo.get(p) !== at).map(([p]) => p), held)
  partyLetGo = new Map(letGoAt)
  if (sig === partySig && !lifted) return
  partySig = sig
  partyLights.set(target)
}
// Everything off now (page hidden, ports changing): the next target is sent again, whatever it is.
function partyClear() {
  partyLast = new Map()
  if (!partyLights) return
  if (partyTestOn) cancelLightTest()      // hidden or rebinding mid-test: its timers must not light keys later
  if (!partyLights.hold(false)) partyLights.off()     // giving the keys back starts with every key dark
  partySig = '\0'
}

// Test lights and "Show the lights again": C, E, G, C one key at a time through the controller, then off and the song's lights come back.
const PARTY_TEST_STEP_MS = 450
function runPartyLightTest() {
  if (!partyUsable()) { status(lightFallbackMessage() || partyStateText() || tr('Key lights are unavailable')); return }
  cancelPartyTest()
  const { low, high } = partyLights.status().range
  const demo = [60, 64, 67, 72]
  const notes = demo.every((n) => n >= low && n <= high) ? demo : [0, 4, 7, 12].map((o) => low + o)
  partyTestOn = true
  partyLast = new Map()
  partyLights.hold(true)
  partyUsedAt = performance.now() + 150 + notes.length * PARTY_TEST_STEP_MS
  lightTestActive = true
  const btn = $('testLights')
  if (btn) { btn.disabled = true; btn.textContent = tr('Testing…') }
  // Full colour: red, green, blue, white, so a person can tell at a glance whether the keyboard shows the colours it is sent
  const probe = partyLights.status().profile === 'rgb15' ? [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255]] : null
  notes.forEach((pitch, i) => {
    const rgb = probe ? probe[i] : noteRgb({ pitch, hand: 'right' })
    partyTestTimers.push(setTimeout(() => partyLights?.set(new Map([[pitch, { hand: 'right', dim: false, rgb }]])), 150 + i * PARTY_TEST_STEP_MS))
  })
  partyTestTimers.push(setTimeout(() => {
    partyTestOn = false
    lightTestActive = false
    partyTestTimers = []
    partyLights?.off()
    partySig = '\0'
    if (btn) { btn.disabled = false; btn.textContent = tr('Test lights') }
    syncPartySettings()
    status(tr('Light test done: every key should have lit up, one after the other'))
  }, 150 + notes.length * PARTY_TEST_STEP_MS + 150))
  status(probe ? tr('Full colour test: you should see red, green, blue, then white') : tr('Testing the lights: four keys light one after the other'))
}
function cancelPartyTest(sendOff = true) {
  for (const t of partyTestTimers) clearTimeout(t)
  partyTestTimers = []
  if (!partyTestOn) return
  partyTestOn = false
  if (!sendOff) return
  partyLights?.off()
  partySig = '\0'
}

// Settings > Lights: the colour option (only on a key-light keyboard), the detected line, and Test lights greyed out while there are no lights.
// a PartyKeys showing the screen's colours ignores the ROLI light style, so the control is not offered
function syncLightStyleRow() {
  const partyScreenColours = partyBound() && partyColorMode() === 'rgb'
  // the card is up only for MIDI key lights (no ROLI, no key-light keyboard, no full colour): brightness, the light style and the Wait
  // and Next styles belong to the ROLI colour lights and do not apply, whatever keyboard was chosen in setup
  const midiLightsOnly = typeof genericLightsOnly === 'function' && genericLightsOnly()     // (typeof: test slices of this file omit the midi-lights block)
  if ($('brightnessRow')) $('brightnessRow').classList.toggle('hidden', midiLightsOnly)
  if ($('kbdModeRow')) $('kbdModeRow').classList.toggle('hidden', partyScreenColours || midiLightsOnly)
  if ($('userColorRow')) $('userColorRow').classList.toggle('hidden', partyScreenColours || midiLightsOnly || settings.keyboardMode !== 'User')
  for (const id of ['waitStyleRow', 'nextStyleRow', 'lightStyleHint']) if ($(id)) $(id).classList.toggle('hidden', !framesDrive() || midiLightsOnly)
}
function syncPartySettings() {
  syncLightStyleRow()
  const bound = partyBound()
  const row = $('partyColorRow'), select = $('partyColor')
  if (row) row.classList.toggle('hidden', !bound)
  if (select) {
    const rgbOk = bound && (partyPlanNow?.family === 'rgb15-capable' || partyPlanNow?.family === 'popu')   // exact colours: a direct PartyKeys or a PopuPiano, never the relay
    const rgb = select.querySelector('option[value="rgb"]')
    if (rgb) { rgb.hidden = !rgbOk; rgb.disabled = !rgbOk }
    select.value = settings.partyColor === 'rgb' && !rgbOk ? 'one' : partyColorMode()
  }
  const detail = $('partyDetail')
  if (detail) { detail.classList.toggle('hidden', !bound); if (bound) setText(detail, partyDetailText()) }
  const test = $('testLights')
  if (test && !lightTestActive) {
    if (bound && !partyUsable()) { test.disabled = true; test.title = tr('The key lights are not ready: see the line above'); partyTestDisabled = true }
    else if (partyTestDisabled) { test.disabled = false; test.title = tr('A light runs across every key and back, then any light left on goes off'); partyTestDisabled = false }
  }
}
// </party-lights>

// With no light service, the keyboard's own colours go out while Keylight runs, so that the only
// keys lit are the ones it asks for, and come back when it stops. blocks.js does it: it reads and
// saves them first (per block serial, in settings.kbOwnColours, so a crash can't lose them), and
// also says how many blocks are joined and where their octave is. One link per keyboard output.
// If the light service owns the keyboard, it has exclusive use of BLOCKS API mode.
const blockLinks = new Map()     // physical output port -> { link, slot, port }; slot 2: the joined row's second port
const ownColourStore = {
  get: (serial) => (settings.kbOwnColours || {})[serial] || null,
  set: (serial, entry) => {
    const all = { ...(settings.kbOwnColours || {}) }
    if (entry) all[serial] = entry
    else delete all[serial]
    settings.kbOwnColours = all
    saveSettings()
  }
}
function blocksLinkFor(slot) {
  for (const v of blockLinks.values()) if (v.slot === slot) return v.link
  return null
}
// The links behind an output (both of the row's for rowOutput)
const linksFor = (port) => portsBehind(port).map((p) => blockLinks.get(p)?.link).filter(Boolean)
const blockIndices = (port) => { const ls = linksFor(port); return ls.length ? [...new Set(ls.flatMap((l) => l.indices()))] : [0] }
const apiPortOf = (port) => [...apiModePorts].find((p) => portsBehind(p).includes(port)) || null
const daemonSettling = (now) => !(IS_WIN || IS_NATIVE_HOST) && !blockLinks.size &&
  ((EXPECT_DAEMON && svcState !== 'failed' && (now < 4000 || (daemonState === 'checking' && now < 15000))) || daemon?.discovering)
function syncBlockLinks(now) {
  // one link per physical port: the row's first port behind rowOutput, a second keyboard's, the row's second port
  const row = rowPorts.get(midiOutput)
  const want = daemonOwnsKeyboard() || daemonSettling(now) || midi?.sysexEnabled === false ? []
    : [[row ? row.a : midiOutput, 0], [midiOutput2, 1], [row?.b, 2]].filter(([p]) => p && !isPartyOut(p))   // BLOCKS SysEx never goes to a key-light keyboard
  const stays = (p) => p.state !== 'disconnected' && want.some(([w]) => w === p)
  // another link that stays reaches every block this one does (joined blocks on two links): it keeps them dark
  const covered = (v) => !!v.link.info && [...blockLinks].some(([p, o]) => o !== v && stays(p) && o.link.info &&
    v.link.info.blocks.every((b) => o.link.info.blocks.some((x) => x.serial && x.serial === b.serial)))
  let changed = false
  // links that go first, then the ones that only change slot (the other keyboard left, or it joined the row)
  for (const [port, v] of [...blockLinks]) {
    if (want.some(([p]) => p === port)) continue
    changed = true
    // out of exact-colour API mode first, on every block of this port
    const apiPort = apiPortOf(port)
    // a light service that just took the keyboard owns API mode now: no teardown packets onto its port
    const handedOver = daemonOwnsKeyboard()
    if (apiPort && port.state !== 'disconnected' && !handedOver) {
      for (const dev of v.link.indices()) { try { turnOffAllKeys(port, dev); setLightingMode(port, LIGHTING_MODE.default, 1, dev) } catch (_e) {} }
      v.link.setApi(false, 'lights')
    }
    if (apiPort && portsBehind(apiPort).length === 1) { apiModePorts.delete(apiPort); apiDevs.delete(apiPort) }
    try { if (port.state !== 'disconnected' && !handedOver) { v.link.stopLights(); if (!covered(v)) v.link.release(true) } } catch (_e) {}
    blockLinks.delete(port)
    v.link.stop()
    onBlocksChange(v.slot, null, 'gone')
  }
  // the input whose SysEx reaches a link (as blocksFeed routes it)
  const feedOf = (slot) => (slot === 2 ? midiRowInput : [midiInput, midiInput2][midiInput2 && settings.kbLightsSwap ? 1 - slot : slot]) || null
  for (const [port, v] of blockLinks) {
    const slot = want.find(([p]) => p === port)[1]
    // fed by another input now (the row folded, the swap changed): the blocks that answered it before aren't this port's
    const feed = feedOf(slot)
    if (feed !== v.feed) { v.feed = feed; v.link.resetOwnership() }
    if (slot === v.slot) continue
    v.slot = slot
    changed = true
    onBlocksChange(slot, v.link.info, 'promoted')
  }
  for (const [port, slot] of want) {
    if (blockLinks.has(port)) continue
    changed = true
    const entry = { link: null, slot, port, feed: feedOf(slot) }
    entry.link = new BlocksLink({
      send: (bytes) => port.send(bytes),
      store: ownColourStore,
      log: (m) => console.log(m + ' (' + port.name + ')'),
      onChange: (info, why) => onBlocksChange(entry.slot, info, why),
      onButton: (button, serial) => {
        // In the in-app lights' API mode the firmware reports the octave buttons instead of moving
        // the octave (measured on a LUMI, firmware 1.3.4): Keylight moves it, and the screen follows.
        if (button.id === 1 || button.id === 2) {
          if (button.action !== 'press') return
          const delta = button.id === 2 ? 1 : -1
          if (midiInput2) { shiftOctave(delta); return }      // two keyboards on two cables: the row moves in the app
          // a joined row: both links can report the same press, and the master's link moves the row
          const now = performance.now()
          if (now - lastOctaveButtonAt < 150) return
          lastOctaveButtonAt = now
          const link = blocksLinkFor(0) || blocksLinkFor(2) || entry.link
          if (!link.info?.models.length || !link.info.models.every((m) => m === 'keys24')) return
          stepBlocksOctave(link, delta)
          return
        }
        if (IS_NATIVE_HOST || !pageDrives() || ![0, 3, 4].includes(button.id)) return
        if (pageLights.blocks.some((b) => b.serial === serial && b.link === entry.link)) handleKeyButton(button.id, button.action)
      },
      onLightsState: (state, blocks) => {
        if (state === 'failed') console.log('LIGHTS in-app failed on ' + port.name + ': ' + blocks.filter((b) => b.state === 'failed').map((b) => b.serial.slice(-4) + ' ' + (b.reason || '?')).join(', '))
        queuePageLights()
      }
    })
    blockLinks.set(port, entry)
    entry.link.start()
    if (apiPortOf(port)) entry.link.setApi(true, 'lights')    // lit before the link existed: keep it alive
  }
  if (changed) queuePageLights()
}
// SysEx from a keyboard: the topology, config and ping replies go to its link (the link of the
// output that belongs to that input: two keyboards' outputs can come the other way round). Slot 2:
// the joined row's second input, which only its own port's link hears.
function blocksFeed(data, slot) {
  const link = blocksLinkFor(slot === 2 ? 2 : midiInput2 && settings.kbLightsSwap ? 1 - slot : slot)
  return !!link && link.feed(data)
}

/* ----- the page's own key lights (blocks-leds.js), when there is no light service ----- */
// Each LUMI block (firmware 1.3+) runs a small program the page uploads through that block's own link; the
// app's frame (left to right across the row) goes 24 keys per block, in the row's order. If any block can't
// take it, the whole keyboard goes back to its dark mode and note lights until the app is hidden and shown again.
const pageLights = { ready: false, probing: false, pending: false, mixed: false, gaveUp: false, why: '', blocks: [], sig: '', waiting: [], gaveUpRow: '' }
// a block no link gets ready (two joined blocks, only one's Bluetooth port connected) would keep the row waiting for good
const rowWait = new RowLightsWait({ onExpire: () => syncPageLights() })
const LUMI_SERIAL = /^LKB/i
const lumiRow = (info) => !!info && info.blocks.length > 0 && info.blocks.every((b) => LUMI_SERIAL.test(b.serial || ''))
// The row's blocks, left to right, in frame order (two keyboards on two cables: by their sides)
function pageLightBlocks() {
  if (!midiInput2) return (blocksLinkFor(0)?.info || blocksLinkFor(2)?.info)?.blocks || null
  const order = []
  for (const side of [0, 1]) {
    const played = pair.side.indexOf(side)
    if (played < 0) return null
    const info = blocksLinkFor(settings.kbLightsSwap ? 1 - played : played)?.info
    if (!info) return null
    order.push(...info.blocks)
  }
  return order
}
let pageSyncQueued = false
function queuePageLights() {
  if (pageSyncQueued) return
  pageSyncQueued = true
  queueMicrotask(() => { if (!pageSyncQueued) return; pageSyncQueued = false; syncPageLights() })
}
// What the row is made of: the links (by slot), the blocks each one reaches, the frame order and the swap.
// Another row (a link that came late, a block snapped on or off, a swap) gets its own try; the same row doesn't.
function pageRowSig() {
  const links = [...blockLinks.values()].map((v) => v.slot + ':' + (v.link.info ? v.link.info.blocks.map((b) => b.serial).join('+') : '-')).sort()
  return [links.join(' '), (pageLightBlocks() || []).map((b) => b.serial).join(','), settings.kbLightsSwap ? 1 : 0].join('|')
}
function resetPageLightsTry() { pageLights.gaveUp = false; pageLights.why = ''; pageLights.gaveUpRow = ''; rowWait.reset() }
function syncPageLights() {
  const links = [...blockLinks.values()].map((v) => v.link)
  const service = daemonOwnsKeyboard()
  const rowSig = pageRowSig()
  if (!links.length) resetPageLightsTry()     // the keyboard went: the next one gets its own try
  else if (pageLights.gaveUp && rowSig !== pageLights.gaveUpRow) {
    console.log('LIGHTS the row changed: trying in-app lights again')
    resetPageLightsTry()
  }
  // a block that can't run the program, or one no link got ready in time: back to notes for the whole keyboard (each link lets go: its block's own lights return)
  if (!pageLights.gaveUp && (links.some((l) => l.lightsState() === 'failed') || rowWait.expired)) {
    pageLights.gaveUp = true
    pageLights.gaveUpRow = rowSig
    pageLights.why = links.flatMap((l) => l.lightsDetails()).filter((b) => b.state === 'failed').map((b) => b.serial.slice(-4) + ': ' + (b.reason || '?')).join(', ') ||
      (rowWait.expired && pageLights.mixed ? 'the ports disagree on the row' : rowWait.expired && pageLights.waiting.length ? 'no link for ' + pageLights.waiting.map((s) => s.slice(-4)).join(', ') : 'no reply')
    console.log('LIGHTS in-app lights unavailable (' + pageLights.why + '): the keys light from MIDI notes')
    for (const l of links) l.stopLights()
  }
  // where it can run: LUMI blocks that make up the whole frame (24 or 48 keys), no light service, shown on screen
  const blocks = pageLightBlocks()
  const frameable = !service && !pageLights.gaveUp && !document.hidden && !!blocks && blocks.length > 0 &&
    blocks.length * 24 === lightKeys() && lumiRow({ blocks })
  for (const l of links) {
    if (frameable && lumiRow(l.info)) { if (l.lightsState() === 'idle') l.startLights() } else l.stopLights()
  }
  const row = frameable ? routeRowLights(blocks, links) : null
  const routed = row?.routed || null
  const ready = !!row?.ready
  pageLights.waiting = row ? row.waiting : []
  // right after a split or a snap-on one link can still hold the old row for a few seconds: not known yet (the
  // row's wait bounds it), so no dark-mode writes in between
  pageLights.mixed = !service && !pageLights.gaveUp && !document.hidden && rowsDisagree(links.map((l) => l.info).filter(lumiRow))
  rowWait.wait(frameable && !ready ? blocks.map((b) => b.serial).join(',') : pageLights.mixed ? 'mixed' : '')
  pageLights.probing = links.some((l) => l.lightsState() === 'probing')
  // still finding out (no topology yet, or the LUMI row not ready yet): don't darken the keyboard's flash in the meantime
  pageLights.pending = !ready && !service && !pageLights.gaveUp && !document.hidden &&
    (links.some((l) => !l.info && !l.noReply) || pageLights.mixed || (frameable && links.some((l) => lumiRow(l.info))))
  const route = ready ? routed.map((b) => b.serial).join(',') : ''
  if (route !== pageLights.blocks.map((b) => b.serial).join(',')) pageLights.sig = ''     // another split: send the picture again
  pageLights.blocks = ready ? routed : []
  if (ready === pageLights.ready) { updateKbChip(); renderSetup(); return }
  pageLights.ready = ready
  pageLights.sig = ''
  console.log('LIGHTS ' + (ready ? 'full colour in app on ' + routed.map((b) => b.serial.slice(-4)).join(' + ') : 'in-app frames off'))
  if (ready) clearNoteLights()       // no stale note lights under the frames
  else if (modeHold) { clearTimeout(modeHold.timer); modeHold = null }
  if (typeof applyKeyCount === 'function') applyKeyCount()    // the lights rows in Settings
}
// The program forces the keyboard's own brightness to full: Settings' brightness (30..255) scales the colours instead
const pageBrightness = () => Math.max(0, Math.min(1, (Number(settings.brightness) || 255) / 255))
function pageSend(frame) {
  const b = pageBrightness()
  pageLights.blocks.forEach(({ serial, link }, k) => {
    const part = frame.slice(k * 24, k * 24 + 24)
    while (part.length < 24) part.push([0, 0, 0])
    link.setKeyFrame(serial, part, b)
  })
  pageLights.sig = frame.join('|')
}
// Where full-colour frames go: the light service when it runs, else the page's own program
const lightSink = {
  canSend: () => framesDrive(),
  send(frame) {
    if (daemonFrames()) daemon.send(frame)
    else if (pageDrives()) pageSend(frame)
  },
  lastSig: () => (daemonFrames() ? daemon.lastSig : pageLights.sig),
  resend() { if (daemon) daemon.lastSig = ''; pageLights.sig = '' }
}
function syncOwnColours(now = performance.now()) {
  syncBlockLinks(now)
  // a link that just came (or went) decides pending now, not in the microtask after the dark-mode write
  if (pageSyncQueued) { pageSyncQueued = false; syncPageLights() }
  // not while the page's program may take the keys (it needs no flash writes): only once it can't
  const dark = !framesDrive() && !pageLights.pending && !pageLights.probing && !document.hidden
  for (const { link } of blockLinks.values()) link.setDark(dark)
}
// Leaving or going to the background (iOS may stop the page soon after): the keyboard's own
// settings and lights go back now, not on the next tick.
function releaseOwnColours() {
  for (const { link } of blockLinks.values()) { try { link.stopLights(); link.setDark(false); link.flush() } catch (_e) {} }
}
window.addEventListener('pagehide', () => {
  stopMidiLightTests()
  lyricsEditor.pause()
  disposeParty()      // the page may be gone: dispose clears the key-light keyboard once, and pageshow builds it again
  clearNoteLights()
  leaveApiMode()
  releaseOwnColours()
})
window.addEventListener('pageshow', (e) => { if (e.persisted) syncPartyLights() })
// clearNoteLights also leaves API mode, and forgets what was lit, so coming back relights it.
// Back on screen: the page's program goes up again (hiding ended it) and gets the current picture.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopMidiLightTests(); lyricsEditor.pause(); clearNoteLights(); releaseOwnColours(); syncPageLights(); return }
  resetPageLightsTry()
  lightSink.resend()
  syncPageLights()
})

// Blocks snapped on or off, an octave button, a keyboard that answered or didn't.
let blocksKeysSeen = null      // the row's key count last time, to say when it changes
let twiceRow = null            // a second port that only repeats the first one's row (joined blocks, both on Bluetooth)
const snapMessage = (from, to, n) => (to > from
  ? (n === 2 ? tr('Second keyboard attached: ') : tr('Another keyboard attached: ')) + to + tr(' keys')
  : (n === 1 ? tr('Second keyboard removed: ') : tr('A keyboard was removed: ')) + to + tr(' keys'))
// Joined blocks pulled apart while both stay on (each has its own Bluetooth link): two keyboards side by side, until one
// is switched off (then the one left is a single keyboard). Said after the "removed" line the first link's topology gave.
// Said only once the ports have settled (a block switched off drops its Bluetooth link a moment after the row splits)
// and both keyboards are still there.
let pairUnknown = false
function rowSeparated() {
  if (midi) bindMidiPorts()
  setTimeout(() => {
    if (!midiInput2 || twiceRow) return
    status(tr('Keyboards separated: still playing on both. Switch one off to play on just one.{0}', pairUnknown ? tr(' Tell Keylight which one is on the left in Settings > Your keyboard.') : ''))
  }, 3000)
}
function onBlocksChange(slot, info, why) {
  if (why === 'battery') { showKeyboardInfo(); return }
  const link = blocksLinkFor(slot)
  if (why === 'connect' && link) link.repairLeftovers()
  if (slot === 0) {
    if (info && info.keys && why === 'topology' && blocksKeysSeen && blocksKeysSeen !== info.keys) status(snapMessage(blocksKeysSeen, info.keys, info.blocks.length))
    if (info && info.keys) blocksKeysSeen = info.keys
    else if (why === 'gone') blocksKeysSeen = null
    // the row came apart: the second port is its own keyboard again
    if (twiceRow && info && !info.joined) { twiceRow = null; rowSeparated() }
  }
  const shared = (p, q) => p.blocks.some((x) => q.blocks.some((y) => y.serial && y.serial === x.serial))
  // the row's second link (slot 2) can be the first to hear that the blocks came apart: it then reaches no block
  // the first link does, and the two ports are two keyboards again
  const first = blocksLinkFor(0)?.info, row = blocksLinkFor(2)?.info
  if (twiceRow && (why === 'topology' || why === 'connect') && first && row && (!row.joined || !shared(first, row))) { twiceRow = null; rowSeparated() }
  // both links have to report the joined row: right after a split one of them can still hold the old topology
  const a = blocksLinkFor(0)?.info, b = blocksLinkFor(1)?.info
  if (a && b && midiInput2 && a.joined && b.joined && shared(a, b)) {
    console.log('BLOCKS both ports reach the same keyboards: listening to one')
    twiceRow = midiInput2.id
    if (midi) bindMidiPorts()
  }
  // a joined block came or went: the API set-up of the ones that left is forgotten (exact colours)
  if (link && info && why === 'topology') for (const [port, devs] of apiDevs) if (linksFor(port).includes(link)) for (const dev of [...devs]) if (!info.indices.includes(dev)) devs.delete(dev)
  if ((slot === 0 || (slot === 2 && !blocksLinkFor(0))) &&
      (why === 'octave' || why === 'topology' || why === 'promoted' || ((why === 'connect' || why === 'config') && !player))) followBlocksOctave()
  applyKeyCount()
  if (why === 'connect' || why === 'topology' || why === 'gone' || why === 'promoted') showKeyboardInfo()
  queuePageLights()     // a topology, firmware or reply that decides the page's own lights
}
// The keyboard says where its octave is: the screen follows (the buttons are yours, Keylight
// doesn't fight them). LUMI Keys / Piano M only: the ROLI Piano's octave isn't charted.
function followBlocksOctave() {
  const link = blocksLinkFor(0) || blocksLinkFor(2), low = link?.lowestNote()
  if (low == null || midiInput2 || canMoveOctave() || !link.info.models.length || !link.info.models.every((m) => m === 'keys24')) return
  const zero = kbWindowZero()
  if ((low - zero) % 12) return
  const oct = (low - zero) / 12
  if (oct === kbOctave) return
  kbOctave = oct
  kbSetAt = performance.now()
  rememberKeysAt()
  if (player) player.setWindowStart(kbBase())
  recheckHands()
  syncOctaveUI()
  hintSongOffKeys()
  console.log('KEYBOARD following the keyboard\'s octave base=' + kbBase())
}
const blocksKeys = () => blocksLinkFor(0)?.info?.keys || blocksLinkFor(2)?.info?.keys || 0
// What is connected, for the setup and Settings (CONTRACT: keyboardInfo / 'keylight:keyboard').
function keyboardInfo() {
  const link = blocksLinkFor(0) || blocksLinkFor(2), info = link?.info || null, info2 = blocksLinkFor(1)?.info || null
  const label = midiInput ? portLabel(midiInput) : ''
  const two = !!midiInput2, service = !!(daemon && daemon.ready)
  const party = !!midiInput && !info && isPartyPort(midiInput)
  const roli = !!midiInput && !party && (!!info || KB_PORT.test(label) || KB_MAKER.test(label) || service)
  const guess = (n) => Array.from({ length: n }, () => (!two && keysFromName(label) === 49 ? 'piano49' : 'keys24'))
  // two cables: each keyboard counts, with or without its own topology yet
  const blocks = !midiInput ? 0 : two ? (info?.blocks.length || 1) + (info2?.blocks.length || 1) : info ? info.blocks.length : service ? Math.max(1, daemon.count) : 1
  const models = !roli ? [] : two ? [...(info ? info.models : guess(1)), ...(info2 ? info2.models : guess(1))] : info ? [...info.models] : guess(blocks)
  return {
    connected: !!midiInput,
    family: midiInput ? (roli ? 'roli' : party ? 'partykeys' : 'midi') : null,
    name: midiInput ? (midiInput.name || tr('Keyboard')) + (two ? ' + ' + (midiInput2.name || tr('Keyboard')) : '') : '',
    keys: midiInput ? kbKeys() : 0,
    blocks,
    joined: !two && blocks >= 2,
    lights: partyBound() ? partyUsable() : !!(midiOutput || midiOutput2 || framesDrive()),
    models,
    octave: link && link.octave != null ? link.octave : canMoveOctave() ? kbOctave : null
  }
}
let keyboardSig = ''
function emitKeyboard() {
  const detail = keyboardInfo(), sig = JSON.stringify(detail)
  if (sig === keyboardSig) return
  keyboardSig = sig
  window.dispatchEvent(new CustomEvent('keylight:keyboard', { detail }))
}
// "Which one is this?": that keyboard lights every key for 2 s (each joined block lights the keys
// it has, wherever its octave is), then the song's lights come back. which: 0/1 or a port id.
const identifyTimers = new Map()     // output port -> its turn-off timer (also tells updateNoteLights to keep off that port)
function identifyKeyboard(which = 0) {
  const ids = (p) => (p ? [p.id, p.name] : [])
  // which: an input slot (0/1) or a port id. The two outputs can come the other way round (settings.kbLightsSwap).
  const swapped = (slot) => (midiInput2 && settings.kbLightsSwap ? 1 - slot : slot)
  const slot = which === 0 || which === 1 ? swapped(which)
    : ids(midiOutput).includes(which) ? 0
      : midiOutput2 && ids(midiOutput2).includes(which) ? 1
        : ids(midiInput).includes(which) ? swapped(0)
          : midiInput2 && ids(midiInput2).includes(which) ? swapped(1) : -1
  const port = slot === 1 ? midiOutput2 : slot === 0 ? midiOutput : null
  if (!port || isPartyOut(port)) return false     // a key-light keyboard has no Note On flash
  clearTimeout(identifyTimers.get(port))
  identifyTimers.delete(port)      // otherwise a stale entry keeps updateNoteLights off this port
  const exact = exactWanted()       // exact colours: the keys take light commands, not note velocities
  try {
    if (exact) for (const dev of prepareApi(port)) setAllKeysToColor(port, 0xffffffff, dev)
    else for (const bytes of noteBursts(0x90, 127)) port.send(bytes)     // a few buffers, not 128 sends (iOS queue limit)
  } catch (_e) { return false }
  identifyTimers.set(port, setTimeout(() => {
    identifyTimers.delete(port)
    try {
      if (exact && apiModePorts.has(port)) for (const dev of blockIndices(port)) turnOffAllKeys(port, dev)
      else { for (const bytes of noteBursts(0x80, 0)) port.send(bytes); port.send([0xb0, 123, 0]) }
    } catch (_e) {}
    // the frame loop lights this port's song keys again
    for (const [pitch, route] of [...litRoutes]) if (route[0] === port) { litRoutes.delete(pitch); litNotes.delete(pitch) }
  }, 2000))
  return true
}
// Exact colours: instead of a note velocity (which the keyboard maps to its own palette), the
// value carries the colour itself, top bit 1. Only with plain MIDI notes (no light service).
const EXACT_FLAG = 1 << 24
const noteLightColour = (rgb) => exactWanted()
  ? EXACT_FLAG | (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
  : velocityForColour(rgb)
const asNext = (v) => (v & EXACT_FLAG ? v : v | NOTE_DIM)   // exact next-notes are already coloured
const apiModePorts = new Set()   // ports in API lighting mode (exact colours)
const apiDevs = new Map()        // port -> the block indices set up for it
const exactWanted = () => !!(settings.exactColors && midi?.sysexEnabled !== false && !daemonOwnsKeyboard() && noteLightsOnly() && !daemonSettling(performance.now()) && !isPartyOut(midiOutput) && !isPartyOut(midiOutput2))
function guardApiMode() { if (apiModePorts.size && !exactWanted()) { leaveApiMode(); clearNoteLights() } }
function leaveApiMode() {
  for (const port of apiModePorts) {
    const links = linksFor(port)
    for (const dev of blockIndices(port)) {
      try { turnOffAllKeys(port, dev); setLightingMode(port, LIGHTING_MODE.default, 1, dev); if (!links.length) endApiMode(port, dev) } catch (_e) {}
    }
    for (const l of links) l.setApi(false, 'lights')     // ends API mode on each block unless a read still needs it
  }
  apiModePorts.clear()
  apiDevs.clear()
}
// Blue rather than a dimmer white: Piano's next key has to read as different even on a keyboard
// that doesn't dim single keys.
const nextNoteColour = (n, style) => (style === 'Piano' ? [64, 139, 248] : noteRgb(n, style))
// Keys you are holding, on keys the song isn't lighting: the keyboard's own press light went out
// with its colours.
function addHeldNoteLights(desired) {
  const base = kbBase()
  for (const pitch of held) if (!desired.has(pitch)) desired.set(pitch, noteLightColour(pressRgb(pitch, pitch - base)))
}
function clearNoteLights() {
  if (typeof clearMidiLights === 'function') clearMidiLights()     // generic MIDI key lights: every key off (hidden page, port change)
  partyClear()     // a key-light keyboard: its own clear frame, and the next target is sent again
  // an Identify flash cut short: its own turn-off never runs, so plain note-lit keys are switched off here (API ports go dark below)
  for (const [port, t] of identifyTimers) {
    clearTimeout(t)
    if (!apiModePorts.has(port)) { try { for (const b of noteBursts(0x80, 0)) port.send(b); port.send([0xb0, 123, 0]) } catch (_e) {} }
  }
  identifyTimers.clear()
  leaveApiMode()
  for (const route of litRoutes.values()) { try { route[0].send([0x80, route[1], 0]) } catch (_e) {} }
  litNotes.clear()
  litRoutes.clear()
}
// Without blocksd the setup's light check and Test lights run a light along the keys with
// note-ons (each key stays lit for three steps), in under the setup's 1.6 s between
// sweeps. The notes bypass litNotes, so the frame loop's updateNoteLights leaves them
// alone; a sweep that starts over first lets go of the keys the last one still holds.
// Returns how long the sweep takes (ms). port: the keyboard's output (the self-test's stand-in).
const MIDI_SWEEP_MS = 1485
let midiSweepTimers = []
const midiSweepLit = new Map()   // pitch -> [port, note] it was lit on
function midiLightSweep(port = hasNoteLightPort() ? midiOutput || midiOutput2 : null) {
  if (isPartyOut(port)) port = null     // never a Note On sweep on a key-light keyboard
  for (const t of midiSweepTimers) clearTimeout(t)
  midiSweepTimers = []
  const send = (to, msg) => { try { to.send(msg) } catch (_e) {} }
  for (const [to, note] of midiSweepLit.values()) send(to, [0x80, note, 0])
  midiSweepLit.clear()
  if (!port) return 0
  const base = kbBase(), keys = kbKeys(), step = MIDI_SWEEP_MS / (keys + 3)
  for (let i = 0; i < keys; i++) {
    const pitch = base + i
    if (pitch < 0 || pitch > 127) continue
    const route = port === midiOutput || port === midiOutput2 ? noteRoute(pitch) : [port, pitch]
    if (!route) continue
    midiSweepTimers.push(setTimeout(() => { send(route[0], [0x90, route[1], 127]); midiSweepLit.set(pitch, route) }, i * step))
    midiSweepTimers.push(setTimeout(() => { send(route[0], [0x80, route[1], 0]); midiSweepLit.delete(pitch) }, (i + 3) * step))
  }
  return MIDI_SWEEP_MS
}
// A light test in progress (Settings, or the device wizard's lights check) stops at once when the
// wizard closes or music starts: its timers, the sweep and any key it left lit.
let lightTestActive = false, lightTestTimers = []
function cancelLightTest() {
  // the generic Test lights ends with its chord let go; a wizard probe is not this test's to end
  if (typeof genericTestOn !== 'undefined' && genericTestOn) { genericTestOn = false; genericTestGen++; if (typeof cancelMidiProbe === 'function') cancelMidiProbe() }
  if (!lightTestActive) return false
  lightTestActive = false
  for (const t of lightTestTimers) clearTimeout(t)
  lightTestTimers = []
  cancelCeremony()
  midiLightSweep(null)
  for (const out of [midiOutput, midiOutput2]) if (out && !isPartyOut(out)) clearLights(out)
  cancelPartyTest()
  litNotes.clear(); litRoutes.clear()
  lightSink.resend()
  const btn = $('testLights')
  if (btn) { btn.disabled = false; btn.textContent = tr('Test lights') }
  syncPartySettings()      // a key-light keyboard whose lights are off keeps Test lights greyed out
  return true
}
function runMidiLightTest() {
  if (partyBound()) { runPartyLightTest(); return }
  if (!hasNoteLightPort()) { if (!midiInput) { status(tr('No keyboard found: {0} and switch it on. {1}', IS_IOS ? tr('connect it with a USB adapter or over Bluetooth') : tr('plug it in over USB'), noKeyboardNextStep()), keyboardSettingsAction()); return }
    status(lightFallbackMessage() || (canChooseLights() ? tr('Choose your keyboard by name in Settings to light its keys') : tr('Keylight doesn’t recognise this keyboard, so its keys stay unlit')), canChooseLights() ? undefined : supportDeviceAction()); return }
  if (midiOutput && !isPartyOut(midiOutput)) clearLights(midiOutput)
  if (midiOutput2 && !isPartyOut(midiOutput2)) clearLights(midiOutput2)
  litNotes.clear()
  litRoutes.clear()
  const ms = midiLightSweep()
  const btn = $('testLights')
  btn.disabled = true
  btn.textContent = tr('Testing…')
  lightTestActive = true
  lightTestTimers.push(setTimeout(() => {
    lightTestActive = false
    if (midiOutput && !isPartyOut(midiOutput)) { clearLights(midiOutput); litNotes.clear(); litRoutes.clear() }
    if (midiOutput2 && !isPartyOut(midiOutput2)) clearLights(midiOutput2)
    btn.disabled = false
    btn.textContent = tr('Test lights')
    status(tr('Light test done: every key should have lit up, and stuck lights are cleared'))
  }, ms + 150))
  status(tr('Testing the lights: a light runs across every key'))
}

/* ============================== backing track sync ============================== */
function syncBacking() {
  backingEpoch = -1
  recordingEpoch = -1
  syncRecording()
}

/* ============================== transport ============================== */
function togglePlay() {
  if (!player) { if (song) return startSong(); return }
  initAudio()
  // Play during "Place your hands" skips it and plays; a fresh start may show it first (then plays)
  if (!player.active && handGuideRun && handGuideRun.kind === 'song') endHandGuide('skip', false)
  else if (!player.active && maybeGuideHands(() => togglePlay())) { syncHudButtons(); return }
  if (player.active) { player.pause(); clearMidiLights(); stopBacking() }      // the generic MIDI key lights go dark now, not on the next frame
  else { cancelLightTest(); cancelCeremony(); player.play(); syncBacking() }
  pumpAudio()
  syncHudButtons()
}

// After a restart: Wait mode stays armed (the first key starts it), every other mode counts in and plays.
function playFresh({ guide = true } = {}) {
  if (!player) return
  if (guide && settings.experience === 'new' && maybeGuideHands(player.armed ? null : () => playFresh({ guide: false }))) return
  if (!player.active && !player.armed) { initAudio(); cancelLightTest(); player.play(); syncBacking(); pumpAudio() }
  syncHudButtons()
}
function restartSong(autoPlay = false) {
  if (!player) return
  cancelSongGuide()
  cancelCeremony()
  handGuideStartPlayer = null
  if (autoPlay) {
    player.restart(false)
    playFresh()
    if (settings.experience !== 'new' && player.armed) maybeGuideHands()
  } else if (settings.experience === 'new') {
    player.restart(false)
    if (player.armed) maybeGuideHands()
    else if (player.countIn > 0) playFresh()
  } else player.restart()
}
// Wait mode is stopped at the start and a key press may start it: only on the player itself, with nothing on top of it.
// where the canvas may draw at its top: below the player's top bar, which floats over the notes when no sheet sits between
// (iPhone on its side, iPad with notation off). In canvas pixels; 0 when the bar is not there.
// The bar's content bottom (without its 22 px fade padding), so a wrapped second row (TV remote) is cleared too. Measured at
// most every 250 ms while waiting or playing freely. A new Playground notice
// immediately reserves its own space as well as the current scale selectors.
const pillTop = { at: -1e9, v: 0, notice: null }
function waitPillTop(notice = null) {
  const t = performance.now()
  if (pillTop.notice === notice && t - pillTop.at < 250) return pillTop.v
  pillTop.at = t
  pillTop.notice = notice
  const bar = $('topbar')
  if (!bar || bar.offsetParent === null || getComputedStyle(bar).display === 'none') return (pillTop.v = 0)
  const pad = parseFloat(getComputedStyle(bar).paddingBottom) || 0
  const bottom = Math.max(bar.getBoundingClientRect().bottom - pad, notice?.getBoundingClientRect().bottom || 0)
  return (pillTop.v = Math.max(0, bottom - canvas.getBoundingClientRect().top + 8))
}
function waitArmed() {
  return !!(player && song && !freeplay && screen === 'play' && player.armed && $('results').classList.contains('hidden') &&
    !$('app').inert && !tourIsOpen() && !setup.open && !handGuideRun && !document.querySelector('dialog[open]') &&
    !loopPanel?.modal() && !playerHud?.menuOpen() && !viewMenuOpen() && $('importSheet').classList.contains('hidden'))
}

function setMode(mode, { guide = true } = {}) {
  if (!player) return
  player.setMode(mode)
  stopBacking()
  if (mode === 'PRACTISE') player.setAdvancement(settings.waitMode || 'pauseAndSnap')
  if (mode === 'PRACTISE') status(tr('Wait mode. The song waits for you on every note.'), null, 'wait')
  else status(mode === 'WATCH' ? tr('Watch. Listen and follow the keys.') : tr('Play. Keep up with the song. Every note is scored.'))
  if (mode === 'WATCH' && handGuideRun && handGuideRun.kind === 'song') endHandGuide('cancel')
  else if (mode === 'PRACTISE' && handGuideRun && handGuideRun.kind === 'song') handGuideRun.then = null   // Wait stays armed after it
  else if (guide && mode === 'PRACTISE' && player.armed) maybeGuideHands()   // armed Wait mode: the first key would start it
  syncHudButtons()
}
// Speed track: Wait for me (practise) · 50% · 75% · 100%.
function setSpeed(value) {
  if (!player) return
  if (value === 'wait') {
    setMode('PRACTISE')
  } else {
    settings.rate = Number(value); saveSettings()
    if (player.mode === 'PRACTISE') setMode('PLAY')
    player.setRate(settings.rate)
    syncBacking()
    status(settings.rate === 1 ? tr('Full speed') : tr('{0} speed', rateText(settings.rate)), null, 'speed')
  }
  syncHudButtons()
}
// The Loop & speed panel's 5% steps: the mode stays (Wait mode keeps waiting, only the music between the waits changes speed).
function setFineSpeed(rate) {
  if (!player) return
  settings.rate = rate; saveSettings()
  player.setRate(rate)
  syncBacking()
  syncHudButtons()
}
function toggleWatch() {
  if (!player) return
  setMode(player.mode === 'WATCH' ? 'PLAY' : 'WATCH')
}

function toggleSetting(name) {
  settings[name] = !settings[name]; saveSettings()
  if (player) player.setMetronome(settings.metronome)
  syncHudButtons()
}
function cycleLabels() {
  const i = NOTE_LABELS.indexOf(settings.labels)
  settings.labels = NOTE_LABELS[(i + 1) % NOTE_LABELS.length]; saveSettings()
  if (player) player.setNoteLabels(settings.labels)
  syncHudButtons()
}
// A hand with no notes on the 24 keys would leave you nothing to play, so Hands
// skips it and says why.
// On a long keyboard the part may be there, just off the keys where they are now
const noHandPart = (hand) => (song && keysStayAt() != null && song.notes.some((n) => n.hand === hand)
  ? tr('The {0}-hand part is off your keys: use the octave buttons on your keyboard', handSide(hand)) : tr('This song has no {0}-hand part', handSide(hand)))
function cycleHands() {
  reguideAfterChange()
  const order = ['both', 'left', 'right']
  const counts = player && player.song ? player.handCounts() : null
  let hand = player ? player.handFilter : settings.hands
  let skipped = null
  for (let i = 0; i < 2; i++) {
    hand = order[(order.indexOf(hand) + 1) % 3]
    if (hand === 'both' || !counts || counts[hand]) break
    skipped = skipped || hand
  }
  if (hand !== 'both' && counts && !counts[hand]) hand = 'both'
  settings.hands = hand; saveSettings()
  if (player) player.setHandFilter(hand)
  syncHudButtons()
  if (skipped) status(noHandPart(skipped))
}
// Note view picker: a popover under the View button
// with each view, a glyph and a line describing it.
const VIEW_INFO = {
  CASCADE: { name: tr('Cascade'), desc: tr('3D perspective'), glyph: '<path d="M3.5 20.5 9 3.5M20.5 20.5 15 3.5M12 3.5v17" opacity=".5"/><rect x="9.3" y="7" width="2" height="5" rx="1" fill="currentColor" stroke="none"/><rect x="12.9" y="11.5" width="2.6" height="6.5" rx="1.3" fill="currentColor" stroke="none"/>' },
  RAINBOW: { name: tr('Rainbow'), desc: tr('A colour per note'), glyph: '<rect x="3.5" y="9" width="3.2" height="10" rx="1.6" fill="#ff6b6b" stroke="none"/><rect x="8" y="4.5" width="3.2" height="9" rx="1.6" fill="#ffce48" stroke="none"/><rect x="12.6" y="11" width="3.2" height="8.5" rx="1.6" fill="#3dbe74" stroke="none"/><rect x="17.2" y="5.5" width="3.2" height="8" rx="1.6" fill="#3d8bff" stroke="none"/>' },
  COLORNOTE: { name: tr('Colornote'), desc: tr('Colours and note names'), glyph: '<rect x="6.5" y="3" width="11" height="18" rx="5.5" fill="#f47676" stroke="none"/><text x="12" y="15.4" text-anchor="middle" font-size="9" font-weight="700" fill="' + (STUDIO && !IS_IOS ? '#0a0b0f' : '#151245') + '" stroke="none" font-family="' + (STUDIO ? 'Segoe UI Variable Text, Segoe UI, system-ui, sans-serif' : 'Outfit, sans-serif') + '"' + (noteNames.scale[0].length > 1 ? ' textLength="10" lengthAdjust="spacingAndGlyphs"' : '') + '>' + escapeHtml(noteNames.scale[0]) + '</text>' },
  CLASSIC: { name: tr('Classic'), desc: tr('Flat lanes'), glyph: '<path d="M4.5 3.5v17M9.5 3.5v17M14.5 3.5v17M19.5 3.5v17" opacity=".4"/><rect x="5.6" y="6" width="2.8" height="6.5" rx="1" fill="currentColor" stroke="none"/><rect x="15.6" y="10.5" width="2.8" height="8" rx="1" fill="currentColor" stroke="none"/>' },
  SHEET: { name: tr('Sheet only'), desc: tr('Full sheet music and guiding key lights'), glyph: '<use href="#i-sheet"/>' }
}
const viewMenuOpen = () => !$('viewMenu').classList.contains('hidden')
function buildViewMenu() {
  const menu = $('viewMenu')
  menu.innerHTML = NOTE_VIEWS.map((v) => `<button class="vm-item" role="menuitemradio" aria-checked="false" data-view="${v}">
    <span class="vm-glyph"><svg viewBox="0 0 24 24" aria-hidden="true">${VIEW_INFO[v].glyph}</svg></span>
    <span><span class="vm-name">${escapeHtml(VIEW_INFO[v].name)}</span><span class="vm-desc">${escapeHtml(VIEW_INFO[v].desc)}</span></span>
    <svg class="vm-check" aria-hidden="true"><use href="#i-check"/></svg></button>`).join('')
  for (const b of menu.querySelectorAll('.vm-item')) b.onclick = () => { chooseView(b.dataset.view); closeViewMenu(); $('btnView').focus() }
}
function syncViewMenu() {
  for (const b of $('viewMenu').querySelectorAll('.vm-item')) {
    b.setAttribute('aria-checked', String(b.dataset.view === settings.view))
    const unavailable = b.dataset.view === 'SHEET' && !songHasSheet()
    b.setAttribute('aria-disabled', String(unavailable))
    b.querySelector('.vm-desc').textContent = unavailable ? tr('Open a song with sheet music') : VIEW_INFO[b.dataset.view].desc
  }
}
// below the button, centred on it but kept inside the window; the nub points at the button
function placeViewMenu() {
  const menu = $('viewMenu')
  const r = $('btnView').getBoundingClientRect()
  if (!r.width && !r.height) { closeViewMenu(); return }   // the button left a narrow bar for More (player-hud.js fitBar)
  const w = menu.offsetWidth || 300
  const left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2))
  menu.style.left = `clamp(calc(12px + var(--sal, 0px)), ${left}px, calc(100% - ${w + 12}px - var(--sar, 0px)))`
  // under the button; above it when that would leave the screen (the button is in the More sheet at the bottom)
  const h = menu.offsetHeight || 290
  const above = r.bottom + 10 + h > window.innerHeight - 12 && r.top - 10 - h >= 12
  menu.classList.toggle('above', above)
  const top = Math.round(above ? r.top - 10 - h : r.bottom + 10)
  menu.style.top = `clamp(calc(12px + var(--sat, 0px)), ${top}px, calc(100% - ${h + 12}px - var(--sab, 0px)))`
  menu.style.setProperty('--nub', Math.round(r.left + r.width / 2 - menu.offsetLeft) + 'px')
}
function openViewMenu() {
  const menu = $('viewMenu')
  syncViewMenu()
  menu.classList.remove('hidden')
  $('btnView').setAttribute('aria-expanded', 'true')
  placeViewMenu()
  const current = menu.querySelector('[aria-checked="true"]') || menu.querySelector('.vm-item')
  if (current) {
    current.focus({ preventScroll: true })
    current.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}
function closeViewMenu() {
  if (!viewMenuOpen()) return
  $('viewMenu').classList.add('hidden')
  $('btnView').setAttribute('aria-expanded', 'false')
}
function toggleViewMenu() { if (viewMenuOpen()) closeViewMenu(); else openViewMenu() }
// Escape closes, the arrow keys move between views, Enter / Space choose the focused one
// (true: the key belongs to the menu, so the player's own shortcuts leave it alone)
function handleViewMenuKey(e) {
  const items = [...$('viewMenu').querySelectorAll('.vm-item')]
  const i = items.indexOf(document.activeElement)
  if (e.key === 'Escape') { e.preventDefault(); closeViewMenu(); $('btnView').focus(); return true }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const step = e.key === 'ArrowDown' ? 1 : -1
    items[i < 0 ? 0 : (i + step + items.length) % items.length].focus()
    return true
  }
  return i >= 0 && (e.key === 'Enter' || e.code === 'Space')
}
$('sheetMissingBack').onclick = () => chooseView('CASCADE')
function chooseView(view) {
  if (!NOTE_VIEWS.includes(view)) return
  if (view === 'SHEET' && !songHasSheet()) { status(tr('Sheet only is available for songs with sheet music')); return }
  settings.view = view; saveSettings()
  if (player) player.setView(settings.view)
  if (view === 'SHEET' && player.clockRunning && sheet.score !== song.score) togglePlay()
  applySheet()
  syncHudButtons()
}
function toggleLoop() {
  if (!player || !song) return
  if (player.loop.on) { player.setLoop(null, null, false) }
  else {
    // inside a lesson's part of the song (setSection) the loop stays in that part; with no section this is 0..duration as before
    const from = player.sectionStart || 0, end = player.end
    let a = Math.max(from, player.currentPosition() - 0.5)
    let b = Math.min(end, a + 8)
    if (!(b > a)) { a = from; b = Math.min(end, from + 8) }
    if (!(b > a)) return
    player.setLoop(a, b, true)
  }
  syncHudButtons()
}

// "Retry 8s" (More sheet, key L): a normal Loop over the phrase just played, up to 8 song seconds ending a hair after the
// playhead, so the note just played (or the one the song waits for) is in it. It is an ordinary loop: Loop turns it off.
const RETRY_SPAN = 8       // song seconds
const RETRY_MIN_SPAN = 4   // near the start the loop reaches forward instead, so it is never a sliver
function recentLoopSpan(pos, from, end) {
  const stop = Math.min(end, pos + 0.5)
  let a = Math.max(from, stop - RETRY_SPAN), b = stop
  if (b - a < RETRY_MIN_SPAN) { a = from; b = Math.min(end, from + RETRY_SPAN) }
  return b > a ? { a, b } : null
}
// why Retry 8s is not offered right now ('' = it is): only a song being played freely, with nothing else on top of it
function retryRecentBlock() {
  if (!player || !song) return tr('No song is playing')
  if (screen !== 'play' || freeplay) return tr('Not available here')
  if (gameMeta || exerciseMeta || courseExerciseRun || practiceRun || courseExamRun()) return tr('Not available in games, exams and exercises')
  if (guided.running()) return tr('Not available during guided practice')
  if (handGuideRun || tourIsOpen() || setup.open || $('app').inert || viewMenuOpen() || document.querySelector('dialog[open], #tvCalib:not(.hidden), #speedTrack.open, #loopPanel.is-sheet:not([hidden]), #importSheet:not(.hidden)')) return tr('Close what is open first')
  if (!$('results').classList.contains('hidden')) return tr('Close the results first')
  if (rollEditor.isOpen() || lyricsEditor.isOpen()) return tr('Not available while editing')
  if (player.finished) return tr('The song has finished. Press Restart')
  return player.end > (player.sectionStart || 0) ? '' : tr('Not enough song to loop')
}
// The Loop & speed panel is there whenever a song is played freely, also while a menu lies over it (unlike Retry, it stays open)
function loopPanelBlock() {
  if (!player || !song || screen !== 'play' || freeplay) return tr('No song is playing')
  if (gameMeta || exerciseMeta || courseExerciseRun || practiceRun || courseExamRun()) return tr('Not available in games, exams and exercises')
  if (guided.running()) return tr('Not available during guided practice')
  if (document.body.classList.contains('tv-on')) return tr('The TV remote has its own Loop and speed')
  return rollEditor.isOpen() || lyricsEditor.isOpen() ? tr('Not available while editing') : ''
}
// A loop set by hand (null: none). A song playing past the new end goes back to the loop's start by itself (player.tick).
function commitLoop(loop) {
  if (!player || !song) return
  player.setLoop(loop ? loop.a : null, loop ? loop.b : null, !!loop)
  syncBacking()
  syncHudButtons()
}
// "Loop bars 7 to 8 at 80%" in the sheet: from the loop's start, in the mode that is on, and playing.
function playLoop(loop) {
  if (!player || !song) return
  cancelSongGuide()
  player.seek(loop.a)
  syncBacking()
  if (!player.active) togglePlay(); else syncHudButtons()
}
// The notes missed in each bar, for the dots in the sheet: this run once it says something, else the last finished run of this song.
function missedBars(spans) {
  if (!player?.score || !song) return null
  const now = resultBars(player.score, song, { from: player.sectionStart || 0, end: player.end }, player.mode === 'PRACTISE')
  const r = now.judged >= ENOUGH || lastBars?.key !== runKey() ? now : lastBars.r
  return r.judged ? missedIn(spans, r.cells) : null
}
const runKey = () => JSON.stringify([song.importedId || song.file || song.title, song.partRoles,
  song.coverArrangement, player.handFilter, player.mode, player.sectionStart, player.end, player.windowKeys, player.windowAt(0)])
function syncRetryButton() {
  const retry = $('btnRetryRecent')
  const why = retryRecentBlock()
  retry.disabled = !!why
  retry.classList.toggle('hidden', freeplay)
  retry.title = why || tr('Repeat up to 8 seconds around this note (L). To stop, choose Loop off in Loop and speed.')
}
function retryRecent() {
  if (retryRecentBlock()) return false
  const span = recentLoopSpan(player.currentPosition(), player.sectionStart || 0, player.end)
  if (!span) return false
  player.setLoop(span.a, span.b, true)
  player.loopIteration++       // count the retry before seek emits its snapshot, as on a loop wrap
  player.seek(span.a)          // a paused song stays paused, an active song plays from the loop start
  syncBacking()
  if (playerHud) playerHud.closeMore()
  syncHudButtons()
  status(tr('Looping {0} to {1}. Loop off is in Loop and speed.', clock(span.a), clock(span.b)))
  return true
}
// the L key, in the player only: not while typing, held down, or with a modifier (true: it was Retry's key and was used)
function onRetryKey(e) {
  if (e.code !== 'KeyL' || e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return false
  const t = e.target
  if (t && (['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName) || t.isContentEditable)) return false
  if (!retryRecent()) return false
  e.preventDefault()
  return true
}

// A chip in the player when a remembered setting hides part of the song: one hand only, or Sheet only (no keys). One tap puts it back.
// ---- hand legend + "play the lit key" pill ----
// The legend names the hand colours (small, in the top bar; big and centred at the start of a song, fading after
// ~4 s of playing). The pill shows while Wait mode is armed.
const HAND_INTRO_MS = 4000
let handCue = { player: null, ms: 0, last: 0, key: '', armText: '' }
const handsOf = (sg) => {
  if (!sg) return { left: false, right: false }
  if (!sg._handsUsed) sg._handsUsed = { left: sg.notes.some((n) => n.hand === 'left'), right: sg.notes.some((n) => n.hand !== 'left') }
  return sg._handsUsed
}
function syncStartCues() {
  const legend = $('handLegend'), intro = $('handIntro'), pill = $('armPill')
  if (!legend || !intro || !pill) return
  const t = performance.now()
  const dt = Math.min(100, t - handCue.last); handCue.last = t
  const real = !!(player && song && !freeplay && screen === 'play')
  // ---- legend
  const used = real ? handsOf(player.song) : { left: false, right: false }
  const show = real && (used.left || used.right)
  const filter = real ? player.handFilter : 'both'
  const key = [show, used.left, used.right, filter].join()
  if (key !== handCue.key) {
    handCue.key = key
    legend.classList.toggle('is-off', !show)
    for (const [side, el] of [['left', 'hlLeft'], ['right', 'hlRight']]) {
      const e1 = $(el), e2 = $(side === 'left' ? 'hiLeft' : 'hiRight')
      for (const e of [e1, e2]) {
        e.style.setProperty('--hand-c', COLORS.hand[side])
        e.classList.toggle('is-gone', !used[side])
        e.classList.toggle('is-dim', filter !== 'both' && filter !== side)
      }
    }
  }
  // ---- big intro: counts only while playing; a stopped song at its start shows it again
  if (handCue.player !== player) { handCue.player = player; handCue.ms = 0 }
  if (real && player.active) handCue.ms += dt
  else if (real && !player.finished && player.position <= (player.sectionStart || 0) + 1e-3) handCue.ms = 0
  // not behind the "Place your hands" card: it would show through as a faint outline above it
  const introOn = show && !player.waiting && handCue.ms < HAND_INTRO_MS && !(handGuideRun && handGuideRun.kind === 'song')
  intro.classList.toggle('show', introOn)
  legend.classList.toggle('is-quiet', introOn)   // upright phone: the small one waits for the big one to fade
  // ---- armed Wait mode
  const armed = waitArmed()
  pill.classList.toggle('hidden', !armed)
  if (armed) {
    const notes = player.firstWaitNotes()
    const chord = new Set(notes.map((n) => n.pitch)).size > 1
    // keys light up two seconds ahead: only then is "the lit key" true
    const lit = notes.length && notes[0].start - player.position <= 2
    const text = player.finished || !notes.length ? tr('Play a key to start again') : lit ? (chord ? tr('Play the lit keys to start') : tr('Play the lit key to start')) : (chord ? tr('Play the first notes to start') : tr('Play the first note to start'))
    if (text !== handCue.armText) { handCue.armText = text; $('armPillText').textContent = text }
    const r = canvas.getBoundingClientRect()
    const kbH = keyboardGeometry && keyboardGeometry.kbH ? keyboardGeometry.kbH : 110
    const scale = r.height && canvas.height ? r.height / (canvas.height / stageDpr) : 1
    pill.style.bottom = Math.round(kbH * scale + 14) + 'px'
  }
}
function syncPlayHint() {
  const el = $('playHint')
  if (!el) return
  const real = !!(song && player && screen === 'play' && !freeplay && !lessonMeta && !gameMeta && !exerciseMeta && !courseRun)
  const hands = player ? player.handFilter : settings.hands
  const sheetOnly = real && settings.view === 'SHEET' && $('screen-play').classList.contains('sheet-only')
  const parts = []
  if (real && hands !== 'both') parts.push(hands === 'left' ? tr('Left hand only') : tr('Right hand only'))
  if (sheetOnly) parts.push(tr('Sheet only, no keys'))
  const key = parts.join(' + ')
  const show = !!key && key !== playHintDismissed && !(player && player.active)
  el.classList.toggle('hidden', !show)
  if (show) $('playHintText').textContent = key
}
function resetPlayHint() {
  if (player && player.handFilter !== 'both') { settings.hands = 'both'; player.setHandFilter('both'); saveSettings() }
  if (settings.view === 'SHEET') chooseView('CASCADE')
  playHintDismissed = ''
  syncHudButtons()
}
function syncHudButtons() {
  const setLbl = (id, v) => { const el = $(id); if (el) el.textContent = v }
  // toggle buttons carry their on/off state to assistive tech as aria-pressed
  const setToggle = (id, on) => { const el = $(id); if (!el) return; el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(!!on)) }
  if (instrumentControls) instrumentControls.sync()
  if ($('voiceCount')) $('voiceCount').textContent = String(activeVoiceCount())
  syncLyricEditorButton()
  setToggle('btnMetro', settings.metronome)
  setLbl('lblMetro', settings.metronome ? tr('On') : tr('Off'))
  $('btnMetro').setAttribute('aria-label', settings.metronome ? tr('Metronome on') : tr('Metronome off'))
  setToggle('btnSheet', settings.sheet || settings.view === 'SHEET')
  const labelMode = settings.labels === 'names' ? tr('Names') : settings.labels === 'fingers' ? tr('Fingers') : tr('Off')
  setLbl('lblLabels', labelMode)
  $('btnLabels').setAttribute('aria-label', tr('Note labels {0}', language === 'en' ? labelMode.toLowerCase() : labelMode))
  setToggle('btnLabels', settings.labels !== 'off')
  // the hand actually in use: a lesson, a game or a song without that part plays both
  const hands = player ? player.handFilter : settings.hands
  setLbl('lblHands', hands === 'both' ? tr('Both') : hands === 'left' ? tr('Left') : tr('Right'))
  setLbl('lblHandsWord', hands === 'both' ? tr('Both hands') : hands === 'left' ? tr('Left hand') : tr('Right hand'))
  setToggle('btnHands', hands !== 'both')
  $('btnHands').dataset.hand = hands
  $('btnHands').setAttribute('aria-label', hands === 'both' ? tr('Both hands') : hands === 'left' ? tr('Left hand only') : tr('Right hand only'))
  syncPlayHint()
  const viewLabel = (VIEW_INFO[settings.view] || VIEW_INFO.CASCADE).name
  setLbl('lblView', viewLabel)
  $('btnView').setAttribute('aria-label', tr('Note view {0}', viewLabel))
  syncViewMenu()
  setToggle('btnLoop', !!(player && player.loop.on))
  loopPanel?.sync()
  if (document.body.classList.contains('hud-more')) syncRetryButton()
  setToggle('btnWatch', !!(player && player.mode === 'WATCH'))
  setPlayIcon(!!(player && player.active))
  // the speeds
  const sel = player && player.mode === 'PRACTISE' ? 'wait' : String(player ? player.rate : settings.rate)
  let onBtn = null
  for (const b of document.querySelectorAll('#speedTrack button')) {
    const on = b.dataset.speed === sel
    b.classList.toggle('on', on)
    if (on) onBtn = b
  }
  $('speedTrack').dataset.rate = speedChipLabel(sel === 'wait' ? 1 : (player ? player.rate : settings.rate))   // the compact chip shows this when no button is selected (a custom rate)
  $('customSpeed').hidden = !!onBtn
  $('customSpeed').textContent = onBtn ? '' : tr('{0}% speed', Math.round((player ? player.rate : settings.rate) * 100))
  $('selCountIn').value = String(settings.countIn)
  if ($('waitMode')) $('waitMode').value = settings.waitMode || 'pauseAndSnap'
  if ($('backingState') && backingName) $('backingState').textContent = backingName
  if ($('fullState') && fullName) $('fullState').textContent = fullName
  if ($('kbdMode')) $('kbdMode').value = settings.keyboardMode
  if ($('waitStyle')) $('waitStyle').value = settings.waitStyle || 'breathe'
  if ($('nextStyle')) $('nextStyle').value = settings.nextStyle || 'glow'
  for (const id of ['waitStyleRow', 'nextStyleRow', 'lightStyleHint']) if ($(id)) $(id).classList.toggle('hidden', !framesDrive())
  if ($('exprToggle')) $('exprToggle').checked = !!settings.expression
  if ($('glideToggle')) $('glideToggle').checked = !!settings.glide
  if ($('userColorRow')) $('userColorRow').classList.toggle('hidden', settings.keyboardMode !== 'User')
  if ($('exactColors')) $('exactColors').checked = !!settings.exactColors
  if ($('partyColor')) { $('partyColor').value = partyColorMode(); if (partyBound()) syncPartyLights() }   // idempotent: only a changed colour setting rebuilds
  for (const id of ['exactRow', 'exactHint']) if ($(id)) $(id).classList.toggle('hidden', !noteLightsOnly() || daemonOwnsKeyboard() || partyBound())
  // a PartyKeys showing the screen's colours ignores the ROLI light style, so the control is not offered
  syncLightStyleRow()
}
let playIconState = null
function setPlayIcon(playing) {
  if (playIconState === playing) return
  playIconState = playing
  $('btnPlay').innerHTML = `<svg><use href="#${playing ? 'i-pause' : 'i-play'}"/></svg>`
}
function syncKbRange() {
  const el = $('kbRange')
  if (el) el.textContent = noteRange(kbBase(), kbBase() + kbKeys() - 1, ' – ')
}

/* ============================== takes ============================== */
// Settings > Sound > Record my takes: the player records each run as a video with the
// app's own sound (recorder.js; main.js saves it to Movies/Keylight). A take starts
// when a song, lesson, game or exercise starts playing, keeps rolling through pauses
// and restarts, and is saved when the results show, the player is left or another
// song opens. The Playground is recorded from entering it to leaving it. The red REC
// pill over the stage stops a take early; so does the 15-minute limit, and neither run
// is recorded again. With the switch off, beginTake() is never called, so no capture
// stream, recorder or audio tap is ever made.
let takeDeclined = null       // stopped with the REC pill or the time limit: that run (its player) isn't recorded again
let takeRun = null            // the run the last take recorded: its player, or 'playground'
let recPillTimer = 0
let takeSave = true           // the self-test keeps its takes in memory

function takeMeta(trigger) {
  const kind = freeplay ? 'playground' : exerciseMeta ? 'exercise' : lessonMeta ? 'lesson' : gameMeta ? 'game' : 'song'
  const meta = {
    trigger, kind,
    song: freeplay ? { id: 'playground', title: tr('Playground'), artist: '' }
      : song ? { id: song.importedId || song.file || null, title: song.title || '', artist: song.artist || '' } : null,
    mode: freeplay ? 'FREE' : player ? player.mode : null,
    rate: player ? player.rate : 1,
    hands: player ? player.handFilter : 'both',
    view: settings.view,
    instrument: currentInstrument(),   // a demo run can play on another than the setting's
    keyboard: { lowest: player ? player.windowStart : kbBase(), keys: kbKeys() }   // the keys on screen
  }
  if (lessonMeta) meta.lesson = { id: lessonMeta.id, step: lessonMeta.step }
  if (gameMeta) meta.game = { id: gameMeta.id, name: gameMeta.name }
  if (exerciseMeta) meta.exercise = { ...exerciseMeta }
  if (freeplay) meta.scale = freeScaleLabel()
  return meta
}

function beginTake(trigger) {
  if (document.body.classList.contains('stage-follows') && document.body.classList.contains('hud-idle')) {
    document.body.classList.remove('hud-idle')
    resize()
  }
  const onStop = (r) => trackTake(r)   // every end of a take, the time limit and recorder errors too
  const run = freeplay ? 'playground' : player
  const stem = startTake({ canvas, meta: takeMeta(trigger), save: takeSave, onStop })
  if (stem) takeRun = run
  else if (trigger === 'switch') status(tr('This take could not be recorded'))
  return stem
}

// A take that is still being saved holds the next one back: once it is saved, the
// run playing now (a quick Try again, say) is picked up.
function endTake(reason) {
  if (!isRecording()) return
  stopTake(reason).then((r) => {
    trackTake(r)
    if (r && !r.saved && r.blob && r.blob.size) status(tr('Take saved to {0}', TAKES_FOLDER))   // the self-test keeps its takes in memory
    maybeStartTake()
  })
}

// The desktop app says when each file of a take is really on disk (recorder.js whenSaved), so "Take saved"
// is only said when it is true. A take that could not be saved stays in memory (one at most, the newest)
// until it is saved again or thrown away; closing the window asks about it too (keylightSaveTake below).
const takeSaves = new Set()           // promises of takes that are waiting to hear they are saved
const settledTakes = new WeakSet()    // results trackTake has seen
let unsavedTake = null                // { result }: a stopped take with files that are not saved
const discardedTakes = new WeakSet()  // results the player threw away: a save still in flight must not bring them back
let closingWindow = false             // keylightSaveTake is running: main asks about an unsaved take itself

function trackTake(r) {
  if (!r || !r.saved || typeof r.whenSaved !== 'function' || settledTakes.has(r)) return
  settledTakes.add(r)
  if (window.keylightNative && window.keylightNative.takes) status(tr('Saving take...'))
  const limit = !!(r.sidecar && r.sidecar.stopReason === 'time limit')
  watchSave(r.whenSaved(), r, limit)
}

function watchSave(promise, r, limit = false) {
  const settle = (ok) => {
    const next = afterSave(unsavedTake, discardedTakes, r, ok)
    unsavedTake = next.unsaved
    return next
  }
  const tracked = promise.then((res) => {
    if (res && res.ok) {
      settle(true)
      status(limit ? tr('Takes stop after 15 minutes: this one is saved in {0}', TAKES_FOLDER) : tr('Take saved to {0}', TAKES_FOLDER))
      return
    }
    const next = settle(false)
    if (next.ignored) return   // discarded while this try was running: it stays gone
    status(next.replaced ? tr('This take could not be saved. The earlier unsaved take was dropped.') : tr('This take could not be saved'))
    offerUnsavedTake()
  }).catch(() => {
    if (settle(false).ignored) return
    offerUnsavedTake()
  }).finally(() => { takeSaves.delete(tracked); syncUnsavedBar() })
  takeSaves.add(tracked)
  syncUnsavedBar()   // the bar hides while a save is in flight
  return tracked
}

// While a take is unsaved and its dialog is not open, a bar stays on screen with Try again and Discard take (a toast
// would vanish after a few seconds and leave the take in memory with no way to reach it).
function syncUnsavedBar() {
  let bar = document.getElementById('takeUnsavedBar')
  const show = barVisible({ unsaved: unsavedTake, dialogOpen: !!document.getElementById('takeUnsavedDialog')?.open, saving: takeSaves.size })
  if (!show) {
    if (bar && !bar.hidden) {
      // a hidden bar cannot keep focus: it goes to the play button, which is always there (the page itself is the last resort)
      const hadFocus = bar.contains(document.activeElement)
      bar.hidden = true
      if (hadFocus) { const stable = document.getElementById('btnPlay'); (stable && !stable.disabled && stable.offsetParent !== null ? stable : document.body).focus?.() }
    }
    return
  }
  if (!bar) {
    bar = document.createElement('div')
    bar.id = 'takeUnsavedBar'
    bar.className = 'toast has-action show take-unsaved-bar'
    bar.setAttribute('role', 'region')
    bar.setAttribute('aria-label', tr('Unsaved take'))
    const text = document.createElement('span'); text.textContent = tr('This take is not saved yet')
    const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'toast-action'; retry.textContent = tr('Try again')
    retry.onclick = () => { retryUnsavedTake() }
    const drop = document.createElement('button'); drop.type = 'button'; drop.className = 'toast-action'; drop.textContent = tr('Discard take')
    drop.onclick = () => { discardUnsavedTake() }
    bar.append(text, retry, drop)
    document.body.append(bar)
  }
  bar.hidden = false
}

// Save the files that failed again, under the same names. Resolves to how many files were tried.
async function retryUnsavedTake() {
  const u = unsavedTake
  if (!u) return 0
  const tried = u.result.failed ? u.result.failed.length : 0
  status(tr('Saving take...'))
  await watchSave(retrySave(u.result), u.result)
  return tried
}

function discardUnsavedTake() {
  unsavedTake = discard(unsavedTake, discardedTakes)
  syncUnsavedBar()
  status(tr('Take discarded'))
}

// A small dialog (the same look as the confirm dialog) with the two choices. Escape leaves the take in memory
// and offers the retry once more as a button on the message.
function offerUnsavedTake() {
  if (!unsavedTake) return
  if (closingWindow) { syncUnsavedBar(); return }   // main asks Quit or Stay itself; after Stay the bar is still there
  let dlg = document.getElementById('takeUnsavedDialog')
  if (!dlg) {
    dlg = document.createElement('dialog')
    dlg.id = 'takeUnsavedDialog'
    dlg.className = 'support-dialog confirm-dialog'
    dlg.setAttribute('aria-labelledby', 'takeUnsavedTitle')
    dlg.setAttribute('aria-describedby', 'takeUnsavedText')
    const title = document.createElement('h2'); title.id = 'takeUnsavedTitle'; title.tabIndex = -1; title.textContent = tr('Take not saved')
    const text = document.createElement('p'); text.id = 'takeUnsavedText'
    const actions = document.createElement('div'); actions.className = 'support-actions'
    const retry = document.createElement('button'); retry.id = 'takeUnsavedRetry'; retry.type = 'button'; retry.className = 'primary'; retry.textContent = tr('Try again')
    const drop = document.createElement('button'); drop.id = 'takeUnsavedDiscard'; drop.type = 'button'; drop.className = 'ghost'; drop.textContent = tr('Discard take')
    actions.append(retry, drop)
    dlg.append(title, text, actions)
    document.body.append(dlg)
  }
  if (dlg.open) return
  document.getElementById('takeUnsavedText').textContent = tr('The take could not be saved to {0}. Check that the folder is free to write to and the disk has room, then try again.', TAKES_FOLDER)
  const back = document.activeElement
  document.getElementById('takeUnsavedRetry').onclick = () => { dlg.close(); retryUnsavedTake() }
  document.getElementById('takeUnsavedDiscard').onclick = () => { dlg.close(); discardUnsavedTake() }
  // one handler, replaced on every open: a close event still queued from the last close can never use up the next one's
  dlg.onclose = () => {
    if (!dlg.open && back && back.isConnected) back.focus()
    syncUnsavedBar()   // Escape keeps the take: the bar offers Try again and Discard take until one is chosen
  }
  dlg.showModal()
  syncUnsavedBar()
  document.getElementById('takeUnsavedRetry').focus()
}

// main.js asks these when the window is closing. keylightTakeBusy: a take is being recorded, is waiting to hear
// it was saved, or could not be saved. keylightSaveTake: stop a take that is going, wait for the saves under way,
// try the files that failed once more, and resolve to how many files were started now. If the take is still not
// saved after that, main asks whether to quit anyway.
window.keylightTakeBusy = () => takeBusy() || takeSaves.size > 0 || !!unsavedTake
window.keylightSaveTake = async () => {
  let files = 0
  closingWindow = true
  try {
    files = await saveTakesForClose()
  } finally {
    closingWindow = false
  }
  return files
}
async function saveTakesForClose() {
  let files = 0
  if (takeBusy()) {
    const r = await stopTake('app closed')
    trackTake(r)
    if (r && r.saved && r.files) files += r.files.length
  }
  while (takeSaves.size) await Promise.allSettled([...takeSaves])
  if (unsavedTake) files += await retryUnsavedTake()
  while (takeSaves.size) await Promise.allSettled([...takeSaves])
  return files
}

// A take still being saved holds a new one back (endTake starts it once that is done;
// starting it now would only fail, and say so).
function maybeStartTake() {
  if (closingWindow) return   // the window is closing: no new take
  if (!settings.recordTakes || takeBusy() || screen !== 'play' || lyricsEditor.isOpen()) return
  if (!$('results').classList.contains('hidden')) return
  if (freeplay) { if (takeDeclined !== 'playground') beginTake('switch'); return }
  if (player && song && player.active && takeDeclined !== player) beginTake('switch')
}

function syncRecPill() {
  const on = isRecording()
  document.body.classList.toggle('stage-follows', !on && typeof ResizeObserver === 'function')
  $('recPill').classList.toggle('hidden', !on)
  clearInterval(recPillTimer)
  recPillTimer = 0
  if (!on) { if (canvas.classList.contains('take-locked')) resize(); return }
  const tick = () => { const t = Math.floor(takeElapsed()); setText($('recTime'), Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')) }
  tick()
  recPillTimer = setInterval(tick, 1000)
}

/* ============================== TV mode (iPhone and iPad) ==============================
   While an Apple TV shows a second screen through AirPlay, this phone sends the TV page what it needs
   (tv-link.js, tv-calibrate.js) and becomes a remote. Nothing here runs on other platforms: the link is
   enabled only in the iPhone/iPad app, and it stays silent until the native side reports a connected TV. */
function tvSongMeta() {
  if (!song) return null
  return { id: String(song.importedId || song.file || song.title || ''), title: song.title || '', artist: song.artist || '', keyCount: player?.windowKeys ?? kbKeys() }
}
// What the TV shows now: the calibrate screen during a sync, the results after a song, else the player or the idle screen.
function tvScreenInfo() {
  let info = { name: playingSong() ? 'play' : 'idle' }   // the Playground has no song: the TV shows idle
  if ((tvCal && !tvCal.finished) || tvPreviewing) info = { name: 'calibrate' }
  else if (lastSummary && !$('results').classList.contains('hidden')) {
    const s = lastSummary
    info = { name: 'results', results: { stars: s.starRating, accuracy: s.overallAccuracy, longestStreak: s.longestStreak, hits: s.totalNotesHit, misses: s.missed, best: !!s.newBest } }
  }
  if (song) info.song = { title: song.title || '', artist: song.artist || '' }
  return info
}
function tvSendScreen() { if (tvOn()) tvLink.sendScreen() }
function tvPlayerChanged() { if (tvOn()) { tvLink.sendState(); tvSyncLayout() } }
function tvJudged() { if (tvOn()) { tvLink.sendScore(); tvKeys(); tvSyncLive() } }
function tvKeys() { if (tvOn()) tvLink.sendKeys(held, feedback) }
function tvTick() { if (tvOn()) tvLink.tick() }
async function tvNativeLog() {
  const native = await androidRequest('diagnosticsLog', {}, 2000).catch(() => [])
  return [...(Array.isArray(native) ? native : []), ...Object.values(tvDiagnostics)]
}
function tvApplyMute() {
  setOutputMuted(tvOn() && settings.tvSound === 'muted')
}
function tvOnEvent(ev) {
  if (['connected', 'ready', 'notReady', 'disconnected', 'failed', 'songFailed', 'songRecovered', 'accessChanged'].includes(ev.event)) tvPageChanged()
  if (['connected', 'disconnected', 'failed', 'accessChanged'].includes(ev.event)) tvApplyMute()
  if (ev.event === 'scene') tvDiagnostics.scene = {
    message: 'TV scene: ' + ev.role + ', ' + ev.width + '×' + ev.height + ' pt, ' + ev.delegate + (ev.accessory ? ', accessory' : '')
  }
  if (ev.event === 'accessory') tvDiagnostics.accessory = { message: 'TV accessory: ' + (ev.available ? 'display available' : 'no display') }
  if (ev.event === 'sound' && tvOn()) tvDiagnostics.audio = {
    message: 'TV audio: ' + settings.tvSound + ', ' + (ev.portTypes?.join(', ') || 'no output') + ', ' + ev.latencyMs + ' ms'
  }
  if (ev.event === 'failed' || ev.event === 'songFailed') {
    tvDiagnostics.failure = { message: 'TV: ' + (ev.reason || 'song transfer failed'), code: ev.code }
    status(ev.event === 'failed' ? tr('The TV view could not open. You can keep playing on this device.') : tr('The song could not load on the TV. You can keep playing on this device.'))
  }
  if (ev.event === 'ready' && tvLink.isReady() && !settings.tvCalibOffered && tvSetup() === 'airplay') tvOfferCalibration()
  tvRefreshSettings()
}
function tvPageChanged() {
  if (!tvLink.isReady()) {
    tvStopPreview()
    if (tvCal) tvCalClose()
  }
  // The remote layout does not request the player's initial landscape preference (ios-orientation.js).
  const remote = tvLayoutOn()
  if (remote) lyricsEditor.close()
  syncLyricEditorButton()
  if (remote !== document.body.classList.contains('tv-on') && screen === 'play') {
    if (remote) leavePlayer(); else enterPlayer()
  }
  tvSyncLayout()
}
// The remote layout (the player's controls on the phone, the notes on the TV) only while the TV page is ready and a song
// plays on the player screen. The Playground and every other screen keep the phone's own layout.
function tvSyncLayout() {
  const remote = tvLayoutOn()
  if (remote && typeof cancelSongGuide === 'function') cancelSongGuide()   // typeof: scripts/test-tv-contract.js runs this slice on its own
  document.body.classList.toggle('tv-on', remote)
  document.body.classList.toggle('tv-notes', remote && !!settings.tvPhoneNotes)
  $('tvChip').classList.toggle('hidden', !remote)
  $('tvUnlock').classList.toggle('hidden', tvAllowed() || !tvLink.isConnected())
  if (typeof loopPanel !== 'undefined') loopPanel?.sync()
  tvShowStage()
  tvSyncRemote()
}
function tvShowStage() { $('tvStage').classList.toggle('hidden', !(tvLayoutOn() && !settings.tvPhoneNotes)) }
// the phone draws the notes only when its setting asks; with the remote layout the TV shows them
function tvHidesNotes() { return document.body.classList.contains('tv-on') && !settings.tvPhoneNotes }
// The remote's controls: the playing state, hands, wait and loop follow the player's own buttons.
function tvSyncRemote() {
  if (!document.body.classList.contains('tv-on')) return
  const pressed = (el) => (el && el.getAttribute('aria-pressed') === 'true' ? 'true' : 'false')
  const wait = document.querySelector('#speedTrack [data-speed="wait"]')
  $('tvHands').textContent = tr('Hands: {0}', $('lblHands').textContent)
  $('tvHands').setAttribute('aria-pressed', pressed($('btnHands')))
  $('tvLoop').setAttribute('aria-pressed', pressed($('btnLoop')))
  $('tvWait').setAttribute('aria-pressed', wait && wait.classList.contains('on') ? 'true' : 'false')
  $('tvStageSong').textContent = song ? song.title || '' : ''
  tvSyncLive()
}
function tvSyncLive() {
  const el = $('tvStageLive')
  if (!el || !player || !player.score) return
  const s = summarize(player.score, player.mode)
  const judged = s.perfect + s.good + s.early + s.late + s.missed + s.cold + s.hinted
  el.textContent = judged ? tr('Accuracy {0}%, streak {1}', Math.round(s.overallAccuracy * 100), player.score.streak) : tr('Your score starts when you play')
}
function tvDeviceName() {
  const ua = navigator.userAgent
  return (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) ? 'iPad' : 'iPhone'
}
function tvSetup() { return settings.tvSetup === 'cable' ? 'cable' : 'airplay' }
function tvDelay() {
  const setup = tvSetup()
  const airplayDefault = Number.isFinite(settings.tvDelayMs) ? settings.tvDelayMs : DEFAULT_DELAY_MS
  const saved = settings.tvDelayBySetup?.[setup]
  const delay = Number.isFinite(saved) ? saved : setup === 'cable' ? 0 : airplayDefault
  return Math.max(0, Math.min(MAX_DELAY_MS, Math.round(delay)))
}
function tvAudioPortName(port) {
  if (port === 'Speaker' || port === 'Receiver') return tvDeviceName()
  if (/AirPlay|HDMI/i.test(port)) return 'TV'
  if (/Bluetooth/i.test(port)) return tr('Wireless audio')
  if (/Headphones/i.test(port)) return tr('Headphones')
  if (/USB/i.test(port)) return tr('USB audio')
  if (/LineOut/i.test(port)) return tr('Audio output')
  return tr('External audio')
}
// Settings > TV: the delay, the sync button, the sound route and what the TV reports.
function tvRefreshSettings() {
  const allowed = tvAllowed()
  $('tvPremiumNotice').classList.toggle('hidden', allowed)
  $('tvSettingsControls').classList.toggle('hidden', !allowed)
  const ready = tvLink.isReady()
  $('tvSetup').value = tvSetup()
  $('tvDelayValue').textContent = $('tvRemoteDelay').textContent = $('tvSyncPillMs').textContent = tvDelay() + ' ms'
  $('tvSync').disabled = !ready
  $('tvSyncHint').classList.toggle('hidden', ready)
  for (const b of document.querySelectorAll('[data-tv-sound]')) {
    const on = b.dataset.tvSound === settings.tvSound
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', String(on))
  }
  $('tvPhoneNotes').checked = !!settings.tvPhoneNotes
  const snd = tvLink.sound()
  const ports = snd?.portTypes || []
  let text = ''
  if (settings.tvSound === 'muted') text = tr('Use the keyboard’s own sound while a TV is connected.')
  else if (tvOn() && ports.length) {
    text = tr('Playing on: {0}', [...new Set(ports.map(tvAudioPortName))].join(', '))
    if (settings.tvSound === 'phone' && ports.some((type) => /AirPlay|HDMI/i.test(type))) text += tr('. Sound still goes to the TV.')
  }
  $('tvSoundStatus').textContent = text
}
function tvSaveDelay(ms) {
  settings.tvDelayBySetup = { ...settings.tvDelayBySetup, [tvSetup()]: Math.max(0, Math.min(MAX_DELAY_MS, Math.round(ms))) }
  saveSettings()
  tvRefreshSettings()
  tvLink.sendState()
}
function tvSetDelay(ms) {
  tvSaveDelay(ms)
  tvPreview()
}
// Live preview for the -/+ buttons: the TV flashes at a time with no delay compensation, the phone flashes at that
// time plus the delay. When the two flashes land together, the delay is right.
// Cancels a running preview (its phone flash and its end), so nothing fires after a TV has gone or a newer preview began.
function tvStopPreview() {
  for (const t of tvPreviewTimers) clearTimeout(t)
  tvPreviewTimers = []
  tvPreviewing = false
}
function tvPreview() {
  if (!tvLink.isReady() || tvCal) return
  tvStopPreview()
  const token = ++tvPreviewToken
  const startAt = tvNow() + 800
  tvPreviewing = true
  tvLink.sendScreen()
  tvLink.sendCalib({ startAt, periodMs: CALIB.periodMs, count: 1 })
  tvPreviewTimers.push(setTimeout(() => { if (token === tvPreviewToken && tvOn()) tvFlashPhone() }, startAt + tvDelay() - tvNow()))
  tvPreviewTimers.push(setTimeout(() => { if (token === tvPreviewToken) { tvStopPreview(); tvLink.sendScreen() } }, startAt + 1200 - tvNow()))
}
function tvFlashPhone() {
  const el = $('tvPulse')
  el.classList.add('on')
  setTimeout(() => el.classList.remove('on'), 80)
}
// The first time a TV connects, offer the sync once (Later is the cancel button of the confirm dialog).
function tvOfferCalibration() {
  settings.tvCalibOffered = true; saveSettings()
  const cancel = $('confirmCancel'), was = cancel.textContent
  cancel.textContent = tr('Later')
  askConfirm(tr('Sync with your TV?'), tr('Tap the screen each time a dot on the TV reaches a line, so the picture and the sound line up. It takes about 20 seconds.'), tr('Sync with TV'), false)
    .then((yes) => { cancel.textContent = was; if (yes) tvCalStart() })
}
function tvCalStart() {
  if (!tvLink.isReady()) { status(tr('Connect a TV first')); return }
  tvStopPreview()
  const schedule = makeSchedule(tvNow())
  const dots = Array.from({ length: schedule.count }, () => { const d = document.createElement('span'); d.className = 'tv-dot'; return d })
  $('tvCalibDots').replaceChildren(...dots)
  $('tvCalibResult').textContent = ''
  $('tvCalibDone').classList.add('hidden')
  const last = schedule.startAt + (schedule.count - 1) * schedule.periodMs
  tvCal = { schedule, taps: [], finished: false, timer: 0 }
  tvCal.timer = setTimeout(tvCalFinish, last + 1200 - tvNow())
  $('tvCalib').classList.remove('hidden')
  tvLink.sendScreen()
  tvLink.sendCalib(schedule)
  tvRefreshSettings()
}
// A tap counts when it falls in the flashes' window (half a period either side of each end).
function tvCalTap() {
  if (!tvCal || tvCal.finished) return
  const t = tvNow(), s = tvCal.schedule, margin = s.periodMs / 2
  if (t < s.startAt - margin || t > s.startAt + (s.count - 1) * s.periodMs + margin) return
  tvCal.taps.push(t)
  const dot = $('tvCalibDots').children[tvCal.taps.length - 1]
  if (dot) dot.classList.add('on')
}
function tvCalFinish() {
  if (!tvCal || tvCal.finished) return
  tvCal.finished = true
  clearTimeout(tvCal.timer)
  const res = resultFromTaps(tvCal.schedule, tvCal.taps)
  if (res.ok) {
    tvSaveDelay(res.delayMs)
    $('tvCalibResult').textContent = tr('Your TV shows the picture {0} ms late. Saved.', res.delayMs)
  } else {
    const retry = {
      'too-few': tr('Not enough taps. Tap each time the dot reaches the line, then try again.'),
      duplicate: tr('Tap once each time the dot reaches the line, then try again.'),
      'out-of-range': tr('The delay was outside the supported range. Try again or adjust it by hand.'),
      uneven: tr('The taps were uneven. Try again.')
    }
    $('tvCalibResult').textContent = retry[res.reason]
  }
  $('tvCalibDone').classList.remove('hidden')
  tvLink.sendScreen()   // the TV goes back to its previous screen
  tvRefreshSettings()
}
function tvCalClose() {
  if (tvCal && !tvCal.finished) { tvCal.finished = true; clearTimeout(tvCal.timer); tvLink.sendScreen() }
  tvCal = null
  $('tvCalib').classList.add('hidden')
  tvRefreshSettings()
}
// iPhone and iPad only: show the TV group in Settings, listen to the native side and wire the controls.
function tvInitIOS() {
  $('setTV').classList.remove('hidden')
  $('tvUnlock').onclick = $('tvSettingsUnlock').onclick = () => { void openPaywall() }
  onEntitlementChange(() => {
    tvLink.setAllowed(tvAllowed())
    // after every other listener (the Premium card in paywall.js registers later and must update first)
    setTimeout(() => {
      const search = $('settingsSearch')
      if (search.value) search.dispatchEvent(new Event('input'))
    }, 0)
  })
  if (tvDeviceName() === 'iPad') $('tvSoundPhone').textContent = tr('This iPad')
  androidEvents((ev) => tvLink.onNative(ev))
  for (const b of document.querySelectorAll('[data-tv-sound]')) {
    b.onclick = () => {
      settings.tvSound = b.dataset.tvSound
      saveSettings()
      tvApplyMute()
      tvLink.setSoundRoute(settings.tvSound)
      tvRefreshSettings()
    }
  }
  $('tvSetup').onchange = (e) => {
    settings.tvSetup = e.target.value
    saveSettings()
    if (tvPreviewing) { tvStopPreview(); tvSendScreen() }
    tvRefreshSettings()
    tvLink.sendState()
  }
  $('tvDelayDown').onclick = () => tvSetDelay(tvDelay() - 10)
  $('tvDelayUp').onclick = () => tvSetDelay(tvDelay() + 10)
  // the Sync pill on the remote opens its -10 / +10 steps in place, and closes them again
  $('tvSyncPill').onclick = () => { const open = $('tvSyncPanel').hidden; $('tvSyncPanel').hidden = !open; $('tvSyncPill').setAttribute('aria-expanded', String(open)) }
  $('tvRemoteDelayDown').onclick = () => tvSaveDelay(tvDelay() - 10)
  $('tvRemoteDelayUp').onclick = () => tvSaveDelay(tvDelay() + 10)
  $('tvSync').onclick = () => tvCalStart()
  $('tvPhoneNotes').onchange = (e) => {
    settings.tvPhoneNotes = e.target.checked; saveSettings()
    tvSyncLayout()
  }
  $('tvCalibTap').addEventListener('pointerdown', (event) => { if (event.isPrimary && event.button === 0) tvCalTap() })
  $('tvCalibTap').addEventListener('click', (event) => { if (event.detail === 0) tvCalTap() })
  $('tvCalibClose').onclick = () => tvCalClose()
  $('tvCalibDone').onclick = () => tvCalClose()
  // the remote presses the player's own buttons, so their handlers do the work
  $('tvRestart').onclick = () => $('btnRestart').click()
  $('tvBack5').onclick = () => { if (player) player.seek(player.currentPosition() - 5) }
  $('tvHands').onclick = () => $('btnHands').click()
  $('tvWait').onclick = () => setSpeed('wait')   // called directly: a synthetic click would meet the compact speed menu
  $('tvLoop').onclick = () => $('btnLoop').click()
  tvLink.setSoundRoute(settings.tvSound)
  tvRefreshSettings()
}

/* ============================== player callbacks ============================== */
function announcePlayer(message) {
  if (!playerLive) return
  lastPlayerAnnouncement = performance.now()
  playerLive.replaceChildren(document.createTextNode(message))
}

function announceWaitNotes(snap) {
  if (!snap.waiting) { announcedWaitNotes = null; return }
  if (snap.waitNotes === announcedWaitNotes || performance.now() - lastPlayerAnnouncement < PLAYER_ANNOUNCE_MS) return
  const message = formatWaitNotes(snap.waitNotes.filter((note) => snap.needPitches.has(note.pitch)))
  if (!message) return
  announcedWaitNotes = snap.waitNotes
  announcePlayer(message)
}

function onPlayerState(ev) {
  if (!player?.waiting) announcedWaitNotes = null
  if (player && player.active && ceremonyTimers.length) cancelCeremony()
  if (player && player.active) maybeStartTake()
  syncHudButtons()
  tvPlayerChanged()
}

function onJudgement(res) {
  if (!res) return
  // Two groups can share a pitch and the next wait can start before the next
  // animation frame. Release the entire guide chord at the actual boundary.
  if (res.kind === 'resume' && settings.midiLightMode === 'finger-channels' && !midiLightBusy) midiLights.update([])
  if (res.kind === 'missed') {
    feedback.set(res.pitch, { kind: 'missed', until: performance.now() + 420 })
    missedBlink.set(res.pitch, performance.now() + 420)
  } else if (res.kind === 'perfect' || res.kind === 'good' || res.kind === 'early' || res.kind === 'late') {
    feedback.set(0, { kind: res.kind, until: performance.now() + 260 })
  }
  tvJudged()
}

// res=ctx-left | ctx-part | ctx-slow | ctx-keys (add -new for a beaten best): a results screen compared inside its own context, for screenshots
function demoContextBest(name) {
  const m = /^ctx-(left|part|slow|keys)(-new)?$/.exec(String(name))
  if (!m) return {}
  const run = { hand: 'both', sectionStart: 0, endAt: null, duration: 100, loop: {}, skipped: 0, rate: 1, minRate: 1, mode: 'PLAY', keys: 49, outside: false, ...{ left: { hand: 'left' }, part: { endAt: 40 }, slow: { rate: 0.8, minRate: 0.8 }, keys: { outside: true } }[m[1]] }
  const prev = m[2] ? 71 : 82
  return { bestInfo: bestInfo(classifyRun(run), { prev, now: 86, isNew: !!m[2] }), bestBefore: prev, newBest: !!m[2], bestMain: false }
}
function onFinish(summary) {
  handGuideStartPlayer = null
  stopBacking()
  if (lyricsEditor.isOpen()) { lyricsEditor.end(); return }
  if (summary.mode === 'PRACTISE' && player && player.advancement !== 'continuous') {
    const finishedPlayer = player
    const delay = Math.max(0, PLAYER_ANNOUNCE_MS - (performance.now() - lastPlayerAnnouncement))
    setTimeout(() => {
      if (screen === 'play' && player === finishedPlayer && player.finished) {
        const stars = summary.starRating
        announcePlayer(tr('Song finished, {0}', countText(stars, '{0} star', '{0} stars')))
      }
    }, Math.ceil(delay))
  }
  if (guided.onFinish(summary)) { endTake(tr('guided step finished')); syncHudButtons(); return }
  // the mode the run was scored in (a mode change part way through carries the score over)
  const mode = summary.mode || (player ? player.mode : 'PLAY')
  if (mode === 'WATCH') {
    // Watching counts as done for a lesson's Watch step; nothing is scored.
    // only the lesson's own Watch step is marked; watching inside another step isn't a result
    if (lessonMeta && lessonMeta.step === 'WATCH') {
      store.set(watchedKey(lessonMeta.id), true)
      renderLessons()
    }
    summary.watched = true
    showResults(summary)
    renderLibrary(); renderRecent(); updateHome()
    syncHudButtons()
    return
  }
  // None of the song was on a long keyboard's keys: that says nothing about your playing
  if (!summary.totalNotes && keysStayAt() != null) {
    status(tr('None of this song’s notes were in range. Change octave on your keyboard, or use − and + if the on-screen keys don’t match.'))
    syncHudButtons()
    return
  }
  noteHandGuideRun(summary)
  // Wait mode rates notes right first time. Lessons, exercises and games keep stars for timed runs.
  const practise = mode === 'PRACTISE'
  if (exerciseMeta) {
    if (!practise) {
      const key = exerciseKey()
      store.set(key, Math.max(store.get(key, 0), summary.starRating))
      store.set(key + '.bpm', player ? Math.round(player.rate * 100) : 100)
    }
    renderToolbox()
  }
  if (lessonMeta) {
    // kept under the step actually played (syncLessonStep follows a mode change)
    if (practise) store.set(practisedKey(lessonMeta.id), true)
    else {
      const key = lessonStepKey(lessonMeta.id, 'PLAY')
      store.set(key, Math.max(store.get(key, 0), summary.starRating))
    }
    renderLessons()
  }
  if (gameMeta && !practise) {
    // a level is passed at its own speed or faster, and a failed one shows no stars
    const slow = !!player && Math.min(player.rate, player.minRate ?? Infinity) < (gameMeta.rate || 1) - 1e-3
    const passed = !slow && summary.overallAccuracy >= gameMeta.threshold
    if (!passed) summary.starRating = 0
    summary.firstThree = starsShown(summary.starRating) >= 3 && starsShown(gameBest(gameMeta.id)) < 3
    store.set('lumi.game.' + gameMeta.id, Math.max(gameBest(gameMeta.id), summary.starRating))
    summary.game = { ...gameMeta, passed, slow }
    renderGames()
  }
  if (courseRun) {
    // the score only covers the hand being played: a task that needs both hands is not passed with one
    const hand = player ? player.handFilter : 'both'
    if (hand !== 'both' && hand !== requiredHand(courseRun.item)) {
      courseRun.filtered = true; courseRun.passed = false; courseRun.lessonDone = false
      status(tr('Not counted: switch Hands to Both for this task'))
    } else {
      courseRun.filtered = false
      const r = course.record(courseRun.ownerId, courseRun.item, { accuracy: summary.overallAccuracy, stars: practise ? undefined : summary.starRating, seconds: Math.round(song ? song.duration : 0) })
      courseRun.passed = r.passed
      courseRun.lessonDone = r.lessonDone
      markCalm(r.passed)
    }
  }
  const file = song?.file && !player?.arrangementChangedMidRun ? coverScoreFile(song.file, song.coverRaw ? song.coverArrangement : null) + partsSuffix(song.partRoles) : ''
  // The context this run was played in: hand, whole song or a part, your keys, mode and speed. Only a whole-song, both-hands,
  // full-speed run can set the song's main best (library stars, best accuracy); every other run is kept and compared by itself.
  const scored = !!file && !gameMeta && !lessonMeta && !exerciseMeta
  const runCtx = scored ? contextOf(player, song, { ...summary, mode: practise ? 'PRACTISE' : 'PLAY' }) : null
  const best = file ? store.get('lumi.best.' + file, 0) : 0
  const stars = summary.starRating
  if (runCtx?.main && stars > best) {
    summary.firstThree = starsShown(stars) >= 3 && starsShown(best) < 3
    store.set('lumi.best.' + file, stars)
  }
  if (!practise && !gameMeta && !lessonMeta && !exerciseMeta && stars > 0) markCalm(true)
  if (runCtx && summary.totalNotes) {
    const now = Math.round(summary.overallAccuracy * 100)
    // Every run is compared with its own context (hand, part or song, your keys, mode, speed), never with another one: an 88-key run
    // is not told "Your best 95%" because of a 24-key run. A short keyboard still earns the song's main best (stars and
    // lumi.bestacc) below, so it is not shut out of the library stars; that value only stands in for the all-keys best on a song
    // with no context bests yet (legacyFloor).
    const ctxMap = store.get('lumi.bestctx.' + file, {})
    const floor = !practise ? legacyFloor(ctxMap, runCtx, { acc: store.get('lumi.bestacc.' + file, 0), stars: best }) : null
    const kept = recordContext(ctxMap, runCtx, { acc: now, stars, at: Date.now() }, undefined, floor)
    store.set('lumi.bestctx.' + file, kept.map)
    const info = bestInfo(runCtx, { prev: kept.prev, now, isNew: kept.isNew })
    // the song's main best accuracy (timed main runs, also on a short keyboard): the old value stands and only a better run raises it
    if (runCtx.main && !practise) {
      const key = 'lumi.bestacc.' + file
      if (now > store.get(key, 0)) store.set(key, now)
    }
    summary.bestInfo = info
    summary.bestMain = runCtx.main
    summary.bestBefore = info.prev
    summary.newBest = info.isNew
  }
  showResults(summary)
  // results: a tap for finishing (three stars: success, then two light taps; a new best adds a heavy one)
  if (summary.totalNotes && !summary.watched) {
    const taps = [['success', 0]]
    if (stars >= 3) taps.push(['light', 120], ['light', 120])
    if (summary.newBest) taps.push(['heavy', 150])
    if (!IS_IOS) hapticSequence(taps)   // the app has one success tap, when the last earned star lands (results-motion.js)
  }
  // gold stars, or the fail flash; a Practise run without stars gets neither
  if (summary.totalNotes && !(practise && !stars)) celebrate(stars)
  renderLibrary(); renderRecent(); updateHome()
  syncHudButtons()
}

/* ============================== local progress ============================== */
// Days are local calendar days (YYYY-MM-DD), so the streak, "min today" and the week
// bars turn over at your own midnight, not at UTC's.
const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
function todayKey() { return dayKey(new Date()) }
function yesterdayKey() { const d = new Date(); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)) }
function recordPractice(seconds) {
  if (!(seconds > 0)) return
  const days = store.get('lumi.days', {})
  const k = todayKey()
  const before = days[k] || 0
  days[k] = Math.round(before + seconds)
  store.set('lumi.days', days)
  if (crossedGoal(before, days[k], settings.goalMin)) goalReached()
  const last = store.get('lumi.streak.last', null)
  let streak = store.get('lumi.streak.count', 0)
  // keys compare as text; a last day after today (the clock went back) is left alone
  if (!last || last < k) {
    streak = last === yesterdayKey() ? streak + 1 : 1
    store.set('lumi.streak.last', k)
    store.set('lumi.streak.count', streak)
  }
}
// The daily goal ring on Home. Reaching the goal is marked once, gently: a toast now and a soft glow on the ring
// the next time Home shows. Nothing is lost on a day the goal is missed.
let goalFresh = false
function goalReached() {
  goalFresh = true
  haptic('success')
  status(tr('Daily goal reached: {0} minutes today. Nicely done.', settings.goalMin))
}
function updateGoal() {
  const ring = $('goalRing')
  if (!ring) return
  const g = goalProgress(store.get('lumi.days', {})[todayKey()] || 0, settings.goalMin)
  $('goalNow').textContent = g.mins
  $('goalTotal').textContent = g.goal
  $('goalNote').textContent = g.done ? tr('Goal reached') : g.mins ? tr('{0} min to go', g.left) : tr('today’s goal')
  ring.classList.toggle('done', g.done)
  // Keep the entire visible label for voice control, including the streak
  // in Studio and the remaining minutes on the classic Home screen.
  const minutes = tr('{0} of {1} min', g.mins, g.goal)
  let visible = minutes + ' ' + $('goalNote').textContent
  if (STUDIO) {
    const streak = Number($('streakChip').textContent) || 0
    visible = (streak ? tr('{0} in a row', countText(streak, '{0} day', '{0} days')) : tr('Start a streak')) + dot() + minutes
    $('todayLine').textContent = visible
    if (g.done) visible += tr('. Goal reached')
  }
  ring.setAttribute('aria-label', tr('{0}. Change daily goal in Settings.', visible))
  const arc = $('goalArc')
  const target = (g.frac * 100).toFixed(1) + ' 100'
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches
  if (calm) arc.style.strokeDasharray = target
  else { arc.style.strokeDasharray = '0 100'; void arc.getBoundingClientRect(); requestAnimationFrame(() => { arc.style.strokeDasharray = target }) }
  if (goalFresh && g.done) {
    goalFresh = false
    ring.classList.remove('just'); void ring.offsetWidth; ring.classList.add('just')
  }
}
// A streak with a missed day behind it is over: it reads 0 until you play again.
function expireStreak() {
  const last = store.get('lumi.streak.last', null)
  if (last && last < yesterdayKey() && store.get('lumi.streak.count', 0)) store.set('lumi.streak.count', 0)
}

// Practice time, counted a second at a time while you are at it: always while the song
// clock runs (a count-in or a demo too), and while the song waits for you or the
// Playground is open only if a key went down in the last 20 s, so a song left waiting
// over a break doesn't count. An exercise on its screen counts while you keep touching it
// (a key, a tap or a click in the last 20 s), and the metronome counts while it runs.
const IDLE_AFTER_MS = 20000
let lastKeyAt = -Infinity       // performance.now() of the last key you pressed
let lastActAt = -Infinity       // performance.now() of the last key press or tap on the exercise screen
let lastJamTapAt = -Infinity    // performance.now() of the last tap on one of Jam's on-screen keys or pads
let tickDay = null
// The one place that says whether this second counts. The three cases exclude each other (one screen at a time,
// and the metronome stops when its screen is left), so a second is never counted twice.
function practiceCounts() {
  if (screen === 'play') {
    const keys = performance.now() - lastKeyAt < IDLE_AFTER_MS
    return !!(freeplay ? keys : player && song && (player.clockRunning || (player.waiting && keys)))
  }
  if (screen === 'exercise') return !!exercise && performance.now() - lastActAt < IDLE_AFTER_MS
  if (screen === 'jam') return !!jamUi && (jamUi.state().playing || performance.now() - Math.max(lastKeyAt, lastJamTapAt) < IDLE_AFTER_MS)
  return !!practiceUi && practiceUi.metronomeRunning()
}
for (const ev of ['keydown', 'pointerdown']) document.addEventListener(ev, (e) => {
  if (screen === 'exercise') lastActAt = performance.now()
  else if (screen === 'jam' && e.target && e.target.closest && e.target.closest('.jam-key, .jam-pad')) lastJamTapAt = performance.now()
}, true)
function practiceTick() {
  const day = todayKey()
  if (day !== tickDay) { tickDay = day; expireStreak() }    // and again after midnight
  if (practiceCounts()) recordPractice(1)
}
expireStreak()                  // before Home first shows the streak
setInterval(practiceTick, 1000)

function refreshProgressUI() {
  expireStreak()
  const days = store.get('lumi.days', {})
  const secs = days[todayKey()] || 0
  const el = $('playedToday')
  if (el) el.textContent = tr('{0} min{1}streak {2}d', Math.round(secs / 60), dot(), store.get('lumi.streak.count', 0))
}

/* ============================== results ============================== */
// Results are modal. Start at the score if the main action is below the fold.
const resultBody = $('results').querySelector('.results-inner')
const resultActions = resultBody.querySelector('.results-actions')
let resultsPrimary = null
let resultsReturnFocus = null
function openResults(primary) {
  resultsPrimary = primary
  loopPanel?.close(false)      // its dots are of the run before, and a sheet would lie under the results
  for (const b of [$('resAgain'), $('resNext'), $('resPractice'), $('resTimingGo')]) { b.classList.toggle('primary', b === primary); b.classList.toggle('ghost', b !== primary) }
  if ($('results').classList.contains('by-bar')) {
    // Play again and Next song beside each other; Watch and Practice are behind Details (player.css)
    for (const b of [$('resPractice'), $('resWatch'), $('resAgain'), $('resNext')]) b.classList.remove('res-spare')
  } else if (STUDIO) {
    // one ivory primary and at most two quiet buttons in one row beside it: Practice and Watch first, then Play again or Next song.
    // The desktop window has the room for a third, so Play again is never hidden there.
    // In a course item the way back to the lesson or exam (resNext) stays, ahead of Watch.
    let quiet = 0
    const maxQuiet = IS_IOS ? 2 : 3
    const order = courseRun ? [$('resNext'), $('resPractice'), $('resWatch'), $('resAgain')] : [$('resPractice'), $('resWatch'), $('resAgain'), $('resNext')]
    for (const b of order) {
      b.classList.remove('res-spare')
      if (b === primary || b.classList.contains('hidden')) continue
      if (++quiet > maxQuiet) b.classList.add('res-spare')
    }
  }
  if ($('results').classList.contains('hidden')) resultsReturnFocus = document.activeElement
  $('results').classList.remove('hidden')
  // The columns need the actual chart width. Draw before measuring the
  // available space so a delayed first draw cannot push the score offscreen.
  if ($('results').classList.contains('by-bar')) barChart.show(lastBars.r)
  $('status')?.classList.remove('show'); clearTimeout(toastTimer)
  $('app').inert = true
  resultBody.scrollTop = 0
  fitResults()
  resultViewport = resultSize()
  const heading = $('results').classList.contains('by-bar') ? $('rbTitle') : $('resHead')
  const initial = primary.offsetHeight && !resultScrollBy(primary) ? primary : heading
  initial.focus({ preventScroll: true })
}

const lowerFirst = (t) => t.charAt(0).toLowerCase() + t.slice(1)
const speedName = (rate) => (rate >= 0.999 && rate < 1.005 ? tr('full speed') : tr('{0}% speed', Math.round(rate * 100)))
// Where the results lead on: the next step or lesson in a lesson, the next level in a
// game, otherwise the next song in the library. primary: it is the way forward.
function resultsNext(s) {
  if (courseRun) return course.nextAction(courseRun.ownerId, courseRun.item.id, courseRun.passed)
  if (lessonMeta) {
    const i = LESSONS.findIndex((l) => l.id === lessonMeta.id)
    if (i < 0) return null
    if (lastMode !== 'PLAY') {
      const step = LESSON_STEPS[LESSON_STEPS.indexOf(lastMode) + 1]
      return step ? { label: tr('Next step: {0}', stepLabel(step)), go: () => startLessonStep(LESSONS[i], step), primary: true } : null
    }
    const after = LESSONS[i + 1]
    return after && lessonComplete(LESSONS[i]) ? { label: tr('Next lesson'), go: () => startLessonStep(after, nextLessonStep(after)), primary: s.starRating >= 2 } : null
  }
  if (gameMeta) {
    const i = GAMES.findIndex((g) => g.id === gameMeta.id)
    return s.game && s.game.passed && GAMES[i + 1] ? { label: tr('Next level'), go: () => startGame(GAMES[i + 1]), primary: true } : null
  }
  const idx = song && !exerciseMeta ? LIBRARY.findIndex((l) => l.file === song.file) : -1
  return idx >= 0 && idx < LIBRARY.length - 1 ? { label: tr('Next song'), go: () => openLibrary(LIBRARY[idx + 1].file), primary: STUDIO && !s.watched && starsShown(s.starRating) >= 2 } : null
}

// A song's results by bar: which bars need work, a chart of all of them, your timing for each hand, and one button that loops the weak
// ones (result-bars.js, timing-coach.js). Lessons, courses, exercises and games decide themselves what comes next and keep their own
// screen. After a Wait run the notes that needed help count, since there is no timing.
let weakPick = null            // { a, b, rate (null: as it is) } behind the button
let barChart = null
let lastBars = null            // { key, r }: the last finished run of a song in this sitting, for the dots in the loop sheet
function syncResultBars(s) {
  weakPick = null
  const plain = !!s && lastMode !== 'WATCH' && !!player && !!song && !lessonMeta && !courseRun && !loopPanelBlock()
  const wait = lastMode === 'PRACTISE'
  $('results').classList.toggle('by-bar', plain)
  $('results').setAttribute('aria-labelledby', plain ? 'rbTitle' : 'resKicker resHead')
  $('results').setAttribute('aria-describedby', plain ? 'resLead rbHead resTiming' : 'resAcc')
  $('resTimingGo').classList.add('hidden')
  barChart ||= createBarChart($('resBars'), fitResults)
  const drill = document.querySelector('#results .guided-weak')      // guided.js may have put its drill of the weakest bar there
  // here Details opens under its own button; the ring layout keeps the button below what it opens
  if (plain) $('resAcc').before($('resDetails')); else $('resHands').after($('resDetails'))
  if (!plain) { barChart.show(null); return false }
  const r = resultBars(player.score, song, { from: player.sectionStart || 0, end: player.end }, wait)
  lastBars = { key: runKey(), r }
  $('rbTitle').textContent = song.title || tr('Your song')
  const t = wait ? null : timingOf(player.score)
  $('resTiming').textContent = timingText(t)
  $('resTiming').classList.toggle('hidden', !t)
  showHands($('rbScale'), t)
  $('rbTiming').classList.toggle('hidden', !t)
  drill?.classList.add('hidden')                                    // the bars named here are the only ones offered
  if (!r.weak) return false
  const [x, y] = r.weak, rate = wait ? null : coachRate(player.rate, !!song.audio)
  weakPick = { a: r.cells[x].a, b: r.cells[y].b, rate }
  $('resTimingGo').textContent = rate == null ? tr('Loop {0}', spanName(r)) : tr('Loop {0} at {1}', spanName(r), rateText(rate))
  $('resTimingGo').classList.remove('hidden')
  return true
}
// Use layout offsets so the entrance animation does not affect focus. The
// fixed close button has no offset parent. Leave room for a 4px focus ring.
let resultFooterHeight = 0
function resultScrollBy(el) {
  if (!el?.offsetParent || !resultBody.contains(el)) return 0
  let top = -resultBody.scrollTop
  for (let box = el; box && box !== resultBody; box = box.offsetParent) top += box.offsetTop
  const end = resultBody.clientHeight - (resultActions.contains(el) ? 0 : resultFooterHeight)
  if (top < 4) return top - 4
  return Math.max(0, top + el.offsetHeight + 4 - end)
}
function revealResult(el) {
  const by = resultScrollBy(el)
  if (by) resultBody.scrollTop += by
}
resultBody.addEventListener('focusin', e => revealResult(e.target))

// The decorative keys give way to the score on short screens. Account for
// the actual height of the footer, including when its controls wrap.
function fitResults() {
  const host = $('results')
  if (host.classList.contains('hidden')) return
  const rail = parseFloat(getComputedStyle(host).getPropertyValue('--res-rail-h')) || 48
  const full = resultBody.scrollHeight > resultBody.clientHeight + 1 ||
    resultBody.offsetTop + resultBody.offsetHeight > host.clientHeight - rail
  host.classList.toggle('rb-full', full)
  resultFooterHeight = getComputedStyle(resultActions).position === 'sticky' ? resultActions.offsetHeight : 0
  resultBody.style.scrollPaddingBottom = resultFooterHeight ? resultFooterHeight + 'px' : ''
}

// A hidden chart receives no width changes. Also handle rotation, a moving
// safe area and text scaling. Only move focus into view after a real resize,
// never while someone is reading or expanding Details.
let resultsFitFrame = 0
let resultViewport = ''
function resultSize() {
  // Text and safe-area changes can finish reflowing after the viewport event.
  return [innerWidth, innerHeight, resultBody.clientWidth, resultBody.clientHeight, resultBody.scrollHeight].join('/')
}
function queueResultsFit() {
  if ($('results').classList.contains('hidden') || resultsFitFrame) return
  resultsFitFrame = requestAnimationFrame(() => {
    resultsFitFrame = 0
    if ($('results').classList.contains('hidden')) return
    fitResults()
    const size = resultSize()
    if (size !== resultViewport) revealResult(document.activeElement)
    resultViewport = size
  })
}
window.addEventListener('resize', queueResultsFit)
window.visualViewport?.addEventListener('resize', queueResultsFit)
if (typeof ResizeObserver === 'function') {
  const observer = new ResizeObserver(queueResultsFit)
  for (const el of [$('results'), resultBody, $('rbTitle'), $('rbPanels'), $('resHead'), $('resLead')]) observer.observe(el)
}
function practiceWeakSpan() {
  const pick = weakPick
  if (!pick || !player || !song) return
  const mode = lastMode === 'PRACTISE' ? 'PRACTISE' : 'PLAY'
  hideResults()
  if (player.mode !== mode) setMode(mode, { guide: false })
  player.restart(false)
  if (pick.rate != null) player.setRate(pick.rate)    // for this loop: your own speed setting stays, and the next song opens at it
  player.seek(pick.a)          // before the loop is set: a jump past its end would go round first
  commitLoop({ a: pick.a, b: pick.b })
  playFresh()
  status(pick.rate == null
    ? tr('Looping {0} to {1}. Loop off is in Loop and speed.', clock(pick.a), clock(pick.b))
    : tr('Looping {0} to {1} at {2}. Loop off is in Loop and speed.', clock(pick.a), clock(pick.b), rateText(pick.rate)))
}

function showResults(s) {
  closeViewMenu()
  endTake('results')
  takeDeclined = null
  lastSummary = s
  lastMode = s.mode || (player ? player.mode : 'PLAY')
  const practiceBtn = $('resPractice')
  const nextBtn = $('resNext')
  const watchBtn = $('resWatch')
  const next = resultsNext(s)
  nextBtn.classList.toggle('hidden', !next || (!!s.watched && !lessonMeta))
  if (next) { nextBtn.textContent = next.label; nextBtn.onclick = () => { hideResults(); next.go() } }
  const primary = next && next.primary && !nextBtn.classList.contains('hidden') ? nextBtn : $('resAgain')
  // in a lesson, Next step is the step the Practise button would open
  practiceBtn.classList.toggle('hidden', !!lessonMeta && lastMode !== 'PLAY')
  resultsRun?.cancel(); resultsRun = null     // a run still playing is dropped silently: no late haptic, no stale announcement
  $('resLive').textContent = ''
  for (const c of ['playing', 'played', 'skipped', 'tone-warm']) $('results').classList.remove(c)
  $('results').classList.toggle('watched', !!s.watched)
  if (s.watched) {
    $('resKicker').textContent = STUDIO ? tr('Watched') : tr('WATCHED')
    $('resHead').textContent = tr('Now try it yourself')
    practiceBtn.textContent = courseRun?.item.params.watchFirst ? tr('Play it in Wait mode') : tr('Practice it')
    $('resAgain').textContent = tr('Watch again')
    watchBtn.classList.add('hidden')
    $('resAcc').textContent = tr('Wait mode waits for you on every note. The other speeds keep time and score you.')
    $('resLead').textContent = ''
    syncResultBars(null)
    $('celebrate').replaceChildren()
    openResults(courseRun?.item.params.watchFirst ? practiceBtn : primary)
    return
  }
  $('resAgain').textContent = STUDIO ? tr('Play again') : tr('Try again')
  const practise = lastMode === 'PRACTISE'
  const acc = Math.round(s.overallAccuracy * 100)
  const game = s.game
  const kick = (t) => (STUDIO && language === 'en' ? t[0] + t.slice(1).toLowerCase() : t)
  $('resKicker').textContent = kick(game ? (game.passed ? tr('LEVEL COMPLETE') : tr('GAME OVER')) : lastMode === 'WATCH' ? tr('WATCH COMPLETE') : practise ? tr('PRACTICE COMPLETE') : tr('SONG COMPLETE'))
  $('resHead').textContent = game
    ? (game.passed ? tr('Level passed!') : game.slow ? tr('Pass it at {0}', speedName(game.rate || 1)) : STUDIO ? tr('So close, try again') : tr('So close. Try again.'))
    : s.starRating >= 4 ? tr('Beautiful!') : s.starRating >= 2 ? tr('Nicely done') : tr('Keep going')
  const earnedStars = starsShown(s.starRating)
  $('resStars').setAttribute('role', 'img'); $('resStars').setAttribute('aria-label', starsOffer(s.starRating))
  $('resStars').innerHTML = Array.from({ length: STAR_SLOTS }, (_, i) => STUDIO
    ? `<span class="rstar ${i < earnedStars ? 'on' : ''}" style="--d:${i * 120}ms"><svg><use href="#i-star"/></svg></span>`
    : `<span class="rstar ${i < earnedStars ? 'on' : ''}" style="animation-delay:${(0.25 + i * 0.14).toFixed(2)}s"><svg><use href="#i-star"/></svg></span>`).join('')
  // accuracy ring fills and the number counts up (the Studio look: results-motion.js runs both, once the screen is open)
  const ring = $('resRing')
  ring.style.transition = 'none'; ring.style.strokeDashoffset = '326.7'
  void ring.getBoundingClientRect()
  ring.style.transition = ''
  if (STUDIO) $('resBig').textContent = '0%'
  else {
    requestAnimationFrame(() => { ring.style.strokeDashoffset = String(326.7 * (1 - s.overallAccuracy)) })
    const t0 = performance.now()
    const still = prefersReducedMotion()
    const countUp = (t) => {
      const k = still ? 1 : Math.min(1, (t - t0 - 150) / 600)
      $('resBig').textContent = Math.round(acc * (k <= 0 ? 0 : 1 - Math.pow(1 - k, 3))) + '%'
      if (k < 1) requestAnimationFrame(countUp)
    }
    requestAnimationFrame(countUp)
  }
  // Practise is rated by the share right first time: in time, or found with no wrong
  // key and no long wait
  const firstTime = s.firstTimeHits ?? s.totalNotesHit
  $('resSub').textContent = practise ? (STUDIO ? tr('{0} of {1} notes', firstTime, s.totalNotes) : tr('right first time')) : tr('{0} of {1} notes', s.totalNotesHit, s.totalNotes)
  $('resAcc').textContent = game
    ? game.slow
      ? tr('pass mark {0}% at {1}{2}your accuracy {3}%', Math.round(game.threshold * 100), speedName(game.rate || 1), dot(), acc)
      : tr('pass mark {0}%{1}your accuracy {2}%', Math.round(game.threshold * 100), dot(), acc)
    : practise
      ? tr('{0} of {1} notes right first time', firstTime, s.totalNotes) + (lessonMeta || exerciseMeta || game || courseRun ? tr('{0}the Challenge keeps your stars', dot()) : '')
      : tr('note accuracy {0}%{1}rhythm accuracy {2}%', Math.round(s.noteAccuracy * 100), dot(), Math.round(s.rhythmAccuracy * 100))
  if (courseRun && courseRun.filtered) $('resAcc').textContent += tr('{0}not counted for the course: switch Hands to Both for this task', dot())
  else if (courseRun) $('resAcc').textContent += `${dot()}${courseRun.passed ? tr('course item passed') : tr('aim for {0} to pass it', passText(courseRun.item))}${courseRun.lessonDone ? tr('{0}lesson complete', dot()) : ''}`
  // Practise has no timing to judge: its cards count notes right first time, notes
  // found after a hint and wrong keys instead of the five timings
  const cards = practise
    ? { 'k-perfect': [tr('First time'), firstTime], 'k-good': [tr('With a hint'), s.hinted], 'k-missed': [tr('Wrong keys'), s.wrong], 'k-streak': [tr('Best streak'), s.longestStreak] }
    : { 'k-perfect': [tr('Perfect'), s.perfect], 'k-good': [tr('Good'), s.good], 'k-early': [tr('Early'), s.early], 'k-late': [tr('Late'), s.late], 'k-missed': [tr('Missed'), s.missed], 'k-streak': [tr('Best streak'), s.longestStreak] }
  let shown = 0
  for (const card of document.querySelectorAll('#results .rcard')) {
    const v = cards[[...card.classList].find((c) => c.startsWith('k-'))]
    card.classList.toggle('hidden', !v)
    if (!v) continue
    shown++
    card.querySelector('span').textContent = v[0]
    card.querySelector('b').textContent = v[1] || 0
    card.classList.toggle('is-zero', !v[1])
  }
  const grid = document.querySelector('#results .results-cards')
  if (grid) grid.style.gridTemplateColumns = practise ? `repeat(${shown}, 1fr)` : ''
  const hands = resultHands(player?.score, lastMode)
  const hAcc = (h) => { const n = h.hit + h.miss; return n ? Math.round((100 * h.hit) / n) : 0 }
  $('resHands').innerHTML = `<span class="lh">${trHtml('Left hand')}</span> ${hands.left.hit + hands.left.miss ? hAcc(hands.left) + '%' : 'N/A'}${dot().trim() === ',' ? ', ' : ' &nbsp;·&nbsp; '}<span class="rh">${trHtml('Right hand')}</span> ${hands.right.hit + hands.right.miss ? hAcc(hands.right) + '%' : 'N/A'}`
  const loopWeak = syncResultBars(s), byBar = $('results').classList.contains('by-bar')
  if (byBar && lastMode !== 'WATCH') $('resAgain').textContent = tr('Play again')
  // mode-specific next steps
  watchBtn.classList.toggle('hidden', lastMode === 'WATCH')
  watchBtn.textContent = STUDIO ? tr('Watch') : tr('Watch again')
  watchBtn.onclick = () => { hideResults(); setMode('WATCH'); if (player) { player.restart(false); playFresh() } }
  practiceBtn.textContent = lastMode === 'WATCH' ? tr('Try yourself') : practise ? tr('Challenge') : tr('Practice')
  const best = $('resBest')
  best.classList.toggle('hidden', !(s.newBest || s.bestBefore))
  best.classList.toggle('is-new', !!s.newBest)
  $('results').classList.toggle('is-best', !!s.newBest)
  // a best is only compared with runs played the same way (practice-bests.js): "Left hand best 82%", "Section best 75%", "Best at slower speed"
  const bi = s.bestInfo || (s.bestBefore ? bestInfo(null, { prev: s.bestBefore, now: acc, isNew: !!s.newBest }) : null)
  best.textContent = bi ? bestChip(bi, dot()) : ''
  // the one serif line under the ring in the Studio look: "86% accurate, up from 71%", or the first-time line
  const lead = game ? tr('{0}% accurate, pass mark {1}%', acc, Math.round(game.threshold * 100))
    : practise ? tr('{0} of {1} right first time', firstTime, s.totalNotes)
    : bestLead(bi, acc, s.bestMain !== false)
  // the Studio look: the ring carries the score, so the serif line under it is the caption only ("Up from 71%"); the live region keeps the full line
  const caption = game ? tr('Pass mark {0}%', Math.round(game.threshold * 100))
    : practise ? tr('Right first time')
    : bestCaption(bi, s.bestMain !== false)
  // by bar there is no ring to hold the count, so the line carries it: "55 of 64 notes, up from 71%"
  $('resLead').textContent = byBar ? (practise ? tr('{0} of {1} notes right first time', firstTime, s.totalNotes) : tr('{0} of {1} notes, {2}', s.totalNotesHit, s.totalNotes, lowerFirst(caption))) : STUDIO ? caption : lead
  // the stats shown by default are Perfect, Missed and Best streak; the rest sits behind Details. N/A hands are left out.
  if (STUDIO) {
    const hs = [[tr('Left hand'), hands.left], [tr('Right hand'), hands.right]].filter(([, h]) => h.hit + h.miss)
    $('resHands').innerHTML = hs.map(([n, h]) => `<span class="${n[0] === 'L' ? 'lh' : 'rh'}">${n}</span> ${hAcc(h)}%`).join(', ')
    $('resHands').classList.toggle('hidden', !hs.length)
  } else $('resHands').classList.remove('hidden')
  $('results').classList.remove('show-details'); $('resDetails').setAttribute('aria-expanded', 'false')
  burstStars(s)
  openResults(loopWeak ? $('resTimingGo') : primary)
  if (STUDIO) {
    // one choreography, 1.0s at most: stars, ring, count-up and (on a new best or the first three stars) a keyboard sweep, run together
    $('results').classList.toggle('tone-warm', earnedStars >= 2)   // the field warms to amber (600ms) once the stars land
    mountResultsRail($('results'))
    const lastNote = song && Array.isArray(song.notes) ? song.notes.reduce((a, n) => (!a || n.start + n.dur >= a.start + a.dur ? n : a), null) : null
    resultsRun = playResults({
      host: $('results'), earned: earnedStars, celebrate: !!s.newBest || !!s.firstThree, target: acc, bigEl: $('resBig'),
      lastPc: lastNote && Number.isFinite(lastNote.pitch) ? ((lastNote.pitch % 12) + 12) % 12 : null,
      setBig: (t) => { $('resBig').textContent = t }, ring, offset: 326.7 * (1 - s.overallAccuracy),
      // one announcement, once the numbers have landed: the lead line and the stars (never the count-up)
      announce: () => { $('resLive').textContent = lead + (earnedStars ? ', ' + starsOffer(s.starRating) : '') }
    })
  }
  tvSendScreen()
}
let resultsRun = null
// a tap anywhere that is not a button skips the choreography to its end
$('results').addEventListener('pointerdown', (e) => { if (resultsRun && !(e.target.closest && e.target.closest('button, a'))) resultsRun.skip() })
// Space or Enter while the choreography plays skips it instead of pressing the focused button; the "Skip animation" button is the VoiceOver way
let resultsKeySkipped = false
$('results').addEventListener('keydown', (e) => {
  if (e.key === ' ' && e.shiftKey) return
  if ((e.key !== ' ' && e.key !== 'Enter') || !resultsRun || resultsRun.finished) return
  e.preventDefault(); e.stopPropagation(); resultsKeySkipped = true
  resultsRun.skip()
}, true)
$('results').addEventListener('keyup', (e) => { if (resultsKeySkipped && (e.key === ' ' || e.key === 'Enter')) { resultsKeySkipped = false; e.preventDefault(); e.stopPropagation() } }, true)
$('resSkipBtn').onclick = () => resultsRun?.skip()
$('resDetails').onclick = () => {
  const open = $('results').classList.toggle('show-details')
  $('resDetails').setAttribute('aria-expanded', String(open))
  fitResults()
  resultViewport = resultSize()
  if (open && $('results').classList.contains('by-bar')) {
    // Reveal the whole breakdown if it fits. When the rows stack, keep the
    // disclosure and the first figures in view instead of skipping to the end.
    const last = $('resHands').offsetHeight ? $('resHands') : resultBody.querySelector('.results-cards')
    last.scrollIntoView({ block: 'nearest' })
  }
  revealResult($('resDetails'))
}
function burstStars({ starRating, newBest }) {
  const wrap = $('celebrate')
  if (!wrap) return
  wrap.replaceChildren()
  if (STUDIO || !newBest || starRating < 4 || prefersReducedMotion()) return   // the Studio look celebrates with the keyboard sweep, not confetti
  const colours = ['#f5be27', '#3d8bff', '#a3ffeb', '#00a482', '#ff5c8a', '#ffffff']
  for (let i = 0; i < 70; i++) {
    const c = document.createElement('i')
    const ang = Math.random() * Math.PI * 2
    const dist = 180 + Math.random() * 320
    c.style.left = '50%'; c.style.top = '34%'
    c.style.background = colours[i % colours.length]
    c.style.setProperty('--dx', Math.cos(ang) * dist + 'px')
    c.style.setProperty('--dy', Math.sin(ang) * dist + 120 + 'px')
    c.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg')
    c.style.animationDelay = (0.35 + Math.random() * 0.25).toFixed(2) + 's'
    wrap.appendChild(c)
  }
}

function hideResults() {
  const el = $('results')
  if (el.classList.contains('hidden')) return
  resultsRun?.cancel(); resultsRun = null
  $('resLive').textContent = ''
  el.classList.add('hidden')
  tvSendScreen()
  $('app').inert = false
  // focus goes back where it was (the Play button, say), if that is still on screen
  const back = resultsReturnFocus
  resultsReturnFocus = null
  if (back && back !== document.body && back.isConnected && back.getClientRects().length) back.focus({ preventScroll: true })
}

// Keyboard light ceremony: star groups then a streak flash.
function celebrate(stars) {
  console.log('CEREMONY stars=' + stars + ' daemon=' + (daemonFrames() ? 'frames' : 'no frames') + (pageDrives() ? ' lights=in-app' : ''))
  if (!framesDrive()) return
  const n = lightKeys()
  const off = () => Array.from({ length: n }, () => [0, 0, 0])
  const seq = []
  if (stars === 0) {
    // fail: red flash, three times
    for (let i = 0; i < 3; i++) {
      seq.push(() => lightSink.send(Array.from({ length: n }, () => [225, 110, 115])))
      seq.push(() => lightSink.send(off()))
    }
  } else {
    // star rating: gold groups fill in, one per star (~3 s)
    const groups = 5
    const keysPerGroup = Math.floor(n / groups)
    for (let g = 0; g < groups; g++) {
      seq.push(() => {
        const frame = off()
        if (g < stars) for (let k = 0; k < keysPerGroup; k++) frame[g * keysPerGroup + k] = [245, 190, 39]
        lightSink.send(frame)
      })
    }
    // streak complete: teal sweep (2.25 s)
    for (let i = 0; i < 4; i++) {
      seq.push(() => {
        const frame = off()
        for (let k = 0; k < n; k++) if ((k + i) % 4 === 0) frame[k] = [0, 165, 130]
        lightSink.send(frame)
      })
    }
  }
  seq.push(() => lightSink.send(off()))
  cancelCeremony()
  ledOverrideUntil = performance.now() + seq.length * 380 + 100
  ceremonyTimers = seq.map((fn, i) => setTimeout(fn, i * 380))
}

/* ============================== input ============================== */
const exprLog = { bend: 0, pressure: 0, slide: 0, poly: 0 }
function logExpr(kind, detail) {
  const el = $('mpeState')
  if (el) el.textContent = kind + ' · ' + detail.replace('ch=', 'ch ')
  if (exprLog[kind] > 4) return
  exprLog[kind]++
  console.log('EXPR ' + kind + ' ' + detail + (exprLog[kind] === 5 ? ' (further messages quiet)' : ''))
}
let rawLogged = 0
function logRaw(data) {
  if (rawLogged > 12) return
  rawLogged++
  console.log('MIDI raw ' + [...data].map((b) => b.toString(16).padStart(2, '0')).join(' '))
}

// channelBase: the second keyboard's channels sit above the first's, since both use the same ones
// What each keyboard announces about expressive zones and bend range (Control Change messages). One state per
// keyboard: the second keyboard of a joined pair reads on channels from 16 up. Reset when the keyboard changes.
const mpeStates = [createMpeState(), createMpeState()]
const mpeFor = (channelBase) => mpeStates[channelBase >= 16 ? 1 : 0]

// Diagnostics: a live view of what the keyboard sends, whatever the expression setting. Values are kept on every message;
// the rows are drawn at most once a frame and only while Settings shows with the fold open (pressure streams are fast).
const diagIn = { count: 0, note: '', ctl: '', expr: '', raf: 0 }
const NOTE_NAMES = noteNames.names
function diagFeed(status, d1, d2, channelBase) {
  diagIn.count++
  const type = status & 0xf0
  const ch = tr('channel {0}{1}', (status & 0x0f) + 1, channelBase >= 16 ? tr(' (keyboard 2)') : '')
  if (type === 0x90 && d2 > 0) diagIn.note = tr('{0}{1} (note {2}) · velocity {3} · {4}', NOTE_NAMES[d1 % 12], Math.floor(d1 / 12) - 1, d1, d2, ch)
  else if (type === 0xB0) diagIn.ctl = tr('Control {0} = {1} · {2}', d1, d2, ch)
  else if (type === 0xE0 || type === 0xD0 || type === 0xA0) {
    const what = type === 0xE0 ? tr('Pitch bend') : tr('Pressure')
    diagIn.ctl = `${what} · ${ch}`
    const on = type === 0xE0 ? settings.glide : settings.expression
    diagIn.expr = on ? '' : tr('{0} received, but {1} is off in Settings', what, what)
  }
  if (!diagIn.raf && screen === 'settings' && $('setDiagnostics')?.open) diagIn.raf = requestAnimationFrame(diagDraw)
}
function diagDraw() {
  diagIn.raf = 0
  $('diagCount').textContent = String(diagIn.count)
  if (diagIn.note) $('diagNote').textContent = diagIn.note
  if (diagIn.ctl) $('diagCtl').textContent = diagIn.ctl
  if (diagIn.expr) $('mpeState').textContent = diagIn.expr
}
document.getElementById('setDiagnostics')?.addEventListener('toggle', (e) => { if (e.target.open) diagDraw() })   // opening shows what came in meanwhile
function diagPortText() {
  const el = $('diagPort'); if (!el) return
  const names = [midiInput, midiInput2].filter(Boolean).map((p) => p.name || tr('Keyboard'))
  el.textContent = names.length ? names.join(' + ') : tr('Nothing connected')
}

function handleMidiMessage(data, channelBase = 0, fed = false, portId = null) {
  if (!acceptMidi(data)) return
  const status = data[0]
  // Keylight's own BLOCKS replies (topology, config, acks) are not the keyboard's traffic: not for the device report, not logged
  if (status === 0xf0 && typeof blocksFeed === 'function' && blocksFeed(data, channelBase >= 16 ? 1 : 0)) return   // typeof: tests run this function on its own
  if (!fed && typeof deviceSupport !== 'undefined' && deviceSupport) deviceSupport.feed(data, portId)   // fed: pairMessage already did   // statistics for the device report, only while it is capturing
  if (status == null || status < 0x80) return
  if (!fed && status < 0xf0 && typeof diagFeed === 'function') diagFeed(status, data[1] || 0, data[2] || 0, channelBase)   // fed: pairMessage already counted it; typeof: tests run this function on its own
  if (status === 0xf0) {   // skip logs for device SysEx (config replies etc.)
    if (typeof partyTap === 'function') partyTap(data, portId)   // a key-light keyboard's reports (routes, octave): never scored
    if (rawLogged < 2) logRaw(data)
    return
  }
  if (status < 0xf0) performanceControls?.send(data)
  const type = status & 0xf0
  const ch = (status & 0x0f) + channelBase
  const d1 = data[1] || 0, d2 = data[2] || 0
  const mpe = mpeFor(channelBase)
  if (type === 0xB0) mpe.feed(status, d1, d2)
  if (type === 0x90 && d2 > 0) { handleNoteOn(d1, d2, ch); return }
  if (type === 0x80 || (type === 0x90 && d2 === 0)) { handleNoteOff(d1, ch, type === 0x80 ? d2 : 0); return }
  if (type === 0xB0 && d1 === 64) { logMidi('cc', 64, d2, ch); setSustain(d2 >= 64); return }          // sustain pedal
  if (type === 0xB0 && (d1 === 120 || d1 === 123)) {
    for (const pitch of heldChannels.get(ch) || []) handleNoteOff(pitch, ch)
    // All Notes Off respects the pedal. All Sound Off cuts pedals on this channel too.
    if (d1 === 120) stopAll(ch)
    return
  }
  // keys play like a piano unless asked: rocking a key bends only with Pitch bend on, pressing in only with Pressure on
  if (type === 0xE0 ? !settings.glide : !settings.expression) return
  const jam = routeToJam() ? jamUi : null   // while Jam shows, its tracks take the gestures instead of the synth
  if (type === 0xE0) {
    const raw = (d2 << 7) | d1
    const norm = (raw - 8192) / 8192
    const range = mpe.bendRangeFor(status & 0x0f) ?? settings.bendRange   // what the keyboard announced, else the setting
    if (jam) jam.bend(ch, norm * range); else setBend(ch, norm * range)
    logExpr('bend', 'ch=' + ch + ' semis=' + (norm * range).toFixed(2))
  } else if (type === 0xD0) {
    if (jam) jam.press(ch, d1 / 127); else setPressure(ch, d1 / 127)
    logExpr('pressure', 'ch=' + ch + ' value=' + d1)
  } else if (type === 0xB0 && d1 === 74) {
    if (jam) jam.slide(ch, d2 / 127); else setSlide(ch, d2 / 127)
    logExpr('slide', 'ch=' + ch + ' value=' + d2)
  } else if (type === 0xA0) {
    if (jam) jam.press(ch, d2 / 127); else setPolyPressure(d1, ch, d2 / 127)
    logExpr('poly', 'ch=' + ch + ' note=' + d1 + ' value=' + d2)
  } else {
    logRaw(data)
  }
}

function acceptMidi(data) {
  const status = data?.[0]
  if (!Number.isInteger(status) || status < 0x80 || status > 0xff) return false
  if (status >= 0xf0) return true
  const type = status & 0xf0
  const count = type === 0xc0 || type === 0xd0 ? 2 : 3
  for (let i = 1; i < count; i++) if (!Number.isInteger(data[i]) || data[i] < 0 || data[i] > 127) return false
  if (!IS_NATIVE_HOST || !document.hidden) return true
  return type === 0x80 || (type === 0x90 && data[2] === 0) ||
    (type === 0xb0 && (data[1] === 120 || data[1] === 123 || (data[1] === 64 && data[2] < 64)))
}

const heldChannels = new Map()
function handleNoteOn(pitch, vel, channel = 0) {
  if (songRecording?.capturing || (IS_NATIVE_HOST && document.hidden)) return
  const dialogOpen = !!document.querySelector('dialog[open]')
  if (!dialogOpen && screen === 'exercise') lastActAt = performance.now()
  initAudio()
  lastKeyAt = performance.now()
  if (!heldChannels.has(channel)) heldChannels.set(channel, new Set())
  heldChannels.get(channel).add(pitch)
  homeLight?.noteOn(pitch)     // the Home rail lights the same key (only while Home is on screen)
  if (!dialogOpen && routeToJam()) { held.add(pitch); jamUi.noteOn(pitch, vel, channel); return }   // Jam plays it on the selected track: no second sound
  noteOn(pitch, vel, channel)
  logMidi('on', pitch, vel, channel === SCREEN_CHANNEL ? 0 : channel)
  held.add(pitch)
  noteVel.set(pitch, vel)
  tvKeys()
  if (dialogOpen) return
  learnLengthFromNotes(pitch)
  calibrateFromNote(pitch)
  // under the tour's coach marks or the setup screen a key only sounds and lights: it never plays, scores or starts the song
  if (tourIsOpen() || setup.open) return
  // a hand placement guide takes every key: it never starts or scores a song
  if (handGuideRun) { handGuidePress(pitch); return }
  if (airSource?.onNoteOn(pitch)) return   // calibration and key checks never start or score a song
  quizPress(pitch)
  if (exercise && screen === 'exercise') exercise.input(pitch, performance.now())
  if (screen !== 'play' || !player || player.mode === 'WATCH' || (player.armed && !waitArmed())) return
  // Armed Wait mode: the first key starts it, with no count-in. A right key counts as played; a wrong one only sounds.
  if (waitArmed()) {
    if (settings.experience === 'new' && maybeGuideHands()) return
    cancelLightTest(); cancelCeremony()
    if (player.startArmed()) { syncBacking(); pumpAudio(); syncHudButtons() }
    if (!player.needPitches.has(pitch)) { tvKeys(); return }
  }
  const need = player.waiting ? new Set(player.needPitches) : null
  const pendingForPitch = settings.fingerCoaching && !IS_NATIVE_HOST ? player.score.expected.filter((entry) => entry.pitch === pitch && entry.state === 'pending') : []
  const res = player.noteOn(pitch)
  const matched = pendingForPitch.find((entry) => entry.state === 'hit')
  if (matched) cameraCoach.notePlayed(pitch, matched.note)
  if (need) checkOctaveMismatch(pitch, need)
  // A long keyboard that can't be moved from here seldom plays a note off the screen, so this
  // is how its octave buttons get noticed outside Wait too.
  else if (kbKeys() > 24 && !canMoveOctave() && player.clockRunning) {
    checkOctaveMismatch(pitch, res && res.kind !== 'free' ? new Set([pitch])
      : new Set([...player.activeNotes(), ...player.upcomingNotes()].map((n) => n.pitch).filter((p) => player.keyIndexFor(p) >= 0)))
  }
  if (res && res.kind && ['perfect', 'good', 'early', 'late'].includes(res.kind)) feedback.set(pitch, { kind: res.kind, until: performance.now() + 220 })
  tvKeys()
}
// release: the key's release velocity (0..127) when the keyboard sent one, 0 when it did not
function handleNoteOff(pitch, channel = 0, release = 0) {
  const pitches = heldChannels.get(channel)
  if (!pitches?.delete(pitch)) return
  if (!pitches.size) heldChannels.delete(channel)
  noteOff(pitch, channel)
  if (routeToJam()) jamUi.noteOff(pitch, release > 0 ? release : 64, channel)
  else logMidi('off', pitch, 0, channel === SCREEN_CHANNEL ? 0 : channel)
  for (const other of heldChannels.values()) if (other.has(pitch)) return
  homeLight?.noteOff(pitch)
  held.delete(pitch); letGoAt.set(pitch, performance.now())
  tvKeys()
}

function releaseInputs() {
  performanceControls?.panic()
  stageReleaseAll()
  quiz?.releasePad?.()
  jamUi?.releaseNotes()
  for (const [ch, pitches] of heldChannels) for (const pitch of pitches) handleNoteOff(pitch, ch)
  pair.down.forEach(keys => keys.clear())
  pair.pedal.fill(false)
  stopAll(); setSustain(false)
  held.clear(); letGoAt.clear(); homeLight?.releaseAll(); tvKeys()
}

// Two keyboards on two cables play as one row of 48 keys. Each sends notes wherever its own octave
// is, and both may send the same notes on the same channels, so a press is turned into its place in
// the row: side (0 left, 1 right) and low (the note its far-left key sends) say where each one is.
const pair = { side: [0, 1], low: [48, 48], down: [new Map(), new Map()], pedal: [false, false] }
const portKey = (p) => p.id || p.name
function loadPair() {
  const a = settings.kbPair[portKey(midiInput)], b = settings.kbPair[portKey(midiInput2)]
  const known = !!(a && b && a.side !== b.side)
  pair.side = known ? [a.side, b.side] : [0, 1]
  pair.low = known ? [a.low, b.low] : [settings.kbZero, settings.kbZero]
  pair.down = [new Map(), new Map()]
  pair.pedal = [false, false]
  queuePageLights()
  console.log('PAIR two keyboards on ' + midiInput.name + ' and ' + midiInput2.name + (known ? ' as set up: sides ' + pair.side + ' from ' + pair.low : ', not set up yet') +
    ' outputs=' + (midiOutput ? 'yes' : 'no') + ',' + (midiOutput2 ? 'yes' : 'no'))
  return known
}
function savePair() {
  settings.kbPair = {
    [portKey(midiInput)]: { side: pair.side[0], low: pair.low[0] },
    [portKey(midiInput2)]: { side: pair.side[1], low: pair.low[1] }
  }
  saveSettings()
}
// Which note a key on this keyboard is in the row. A note outside the 24 this keyboard was playing
// means its own octave buttons moved it.
function pairPitch(slot, raw) {
  let low = pair.low[slot]
  if (raw < low || raw >= low + 24) {
    while (raw < low) low -= 12
    while (raw >= low + 24) low += 12
    console.log('PAIR port ' + (slot + 1) + ' moved its octave: from ' + pair.low[slot] + ' to ' + low)
    pair.low[slot] = low
    savePair()
  }
  const pitch = kbBase() + 24 * pair.side[slot] + raw - low
  return pitch >= 0 && pitch <= 127 ? pitch : null
}
function pairMessage(slot, data) {
  if (!acceptMidi(data)) return
  const status = data[0]
  if (status === 0xf0 && typeof blocksFeed === 'function' && blocksFeed(data, slot)) return   // Keylight's own reply: not the keyboard's traffic
  if (typeof deviceSupport !== 'undefined' && deviceSupport) deviceSupport.feed(data, (slot ? midiInput2 : midiInput)?.id)   // the device report sees every paired message once
  if (status == null || status < 0x80) return
  if (status < 0xf0 && typeof diagFeed === 'function') diagFeed(status, data[1] || 0, data[2] || 0, 16 * slot)
  const type = status & 0xf0, d1 = data[1] || 0, d2 = data[2] || 0
  const ch = (status & 0x0f) + 16 * slot
  const key = (status & 0x0f) * 128 + d1
  if (type === 0x90 && d2 > 0 && status < 0xf0) {
    const pitch = pairPitch(slot, d1)
    if (pitch == null) return
    pair.down[slot].set(key, pitch)
    if (setup.open) setup.pressOf.set(pitch, { slot, raw: d1 })
    performanceControls?.send([status, pitch, d2])
    handleNoteOn(pitch, d2, ch)
  } else if (type === 0x80 || type === 0x90) {
    // the note it was pressed as, even if the keys have moved since
    const pitch = pair.down[slot].get(key)
    if (pitch == null) return
    pair.down[slot].delete(key)
    performanceControls?.send([status, pitch, d2])
    handleNoteOff(pitch, ch, type === 0x80 ? d2 : 0)
  } else if (type === 0xB0 && d1 === 64) {
    // either pedal holds the sound: one keyboard letting go doesn't lift the other's
    const wasDown = pair.pedal[0] || pair.pedal[1]
    pair.pedal[slot] = d2 >= 64
    const down = pair.pedal[0] || pair.pedal[1]
    // Internal sustain is global; mirror transitions on every external voice channel.
    if (down !== wasDown) for (let channel = 0; channel < 16; channel++) performanceControls?.send([0xB0 | channel, 64, down ? 127 : 0])
    logMidi('cc', 64, d2, ch)
    setSustain(down)
  } else if (type === 0xB0 && (d1 === 120 || d1 === 123)) {
    // A channel-wide external CC would also silence the other keyboard on that channel.
    for (const [heldKey, pitch] of pair.down[slot]) {
      if (heldKey >> 7 !== (status & 0x0f)) continue
      pair.down[slot].delete(heldKey)
      performanceControls?.send([0x80 | (status & 0x0f), pitch, 0])
      handleNoteOff(pitch, ch)
    }
    if (d1 === 120) stopAll(ch)
  } else if (type === 0xA0) {
    const pitch = pair.down[slot].get(key)
    if (pitch != null) {
      performanceControls?.send([status, pitch, d2])
      if (settings.expression) { if (routeToJam()) jamUi.press(ch, d2 / 127); else setPolyPressure(pitch, ch, d2 / 127) }
    }
  } else handleMidiMessage(data, 16 * slot, true, (slot ? midiInput2 : midiInput)?.id)
}
// With a light service, each keyboard is held at octave 0 and the row moves in the app, so the two
// can't drift apart when an octave button is pressed.
function holdPairOctave() {
  if (!midiInput2 || !daemonFrames()) return
  daemon.setConfig(5, 0)
  daemon.setConfig(4, 0)
}
// Lights land by which keyboard is which, and neither the light service nor the ports say so.
const canSwapLights = () => (daemonFrames() ? daemon.count >= 2 : !!(midiInput2 && midiOutput && midiOutput2))
function swapLights() {
  if (daemonFrames() && daemon.count >= 2) {
    settings.kbLightsLeft = daemon.boards[1].serial
    daemon.setLeft(settings.kbLightsLeft)
  } else {
    clearNoteLights()
    settings.kbLightsSwap = !settings.kbLightsSwap
    resetPageLightsTry()    // another pairing: its own try (the links' inputs change with it, syncBlockLinks re-finds their blocks)
    // now, as a frame would: the links re-find their blocks for the new inputs (resetOwnership) before the
    // in-app frames split by the same pairing, so no renderer starts on stale owners
    queuePageLights()
    syncOwnColours()
  }
  saveSettings()
  console.log('PAIR lights swapped')
}

// The keyboard's ports: one named for it first (LUMI, then any other ROLI name, as a
// Piano M may show up), else an input that looks like a keyboard: a hardware port,
// never a software bus (IAC, a network session, a DAW's virtual port), which would
// feed the app another program's notes. Lights only go to an output named for the
// keyboard, since any other output would play the light notes as music. A Piano M may
// name its ports "LUMI Keys BLOCK", "ROLI Piano M" or just "Piano M". The 49-key ROLI Piano
// is "ROLI Piano", or just "USBMidi2-ACX" on Windows' USB MIDI 2.0 driver, which names every
// port that way: only someone choosing that port says it is the keyboard.
const KB_PORT = /lumi|\bpiano m\b/i, KB_MAKER = /roli/i, KB_UNNAMED = /usbmidi2/i
const TWO_KEYBOARDS = '__two__'     // settings.kbPort: the two likeliest inputs, as one keyboard
const SOFT_PORT = /\biac\b|\bbus\b|network|session|virtual|\bloop|yoke|through|\bthru\b|rtp|\bsim\b/i
// prefer: the keyboard card picked in the setup or Settings ('partykeys', 'roli', ...). With a PartyKeys picked, a connected PartyKeys
// outranks a LUMI that is also switched on (Bluetooth reconnects known keyboards by itself), so the keyboard you chose gets the lights.
function pickPorts(ins, outs, choice = '', prefer = '') {
  const label = (p) => (p.name || '') + ' ' + (p.manufacturer || '')
  ins = [...ins]; outs = [...outs]   // the callers pass one-shot iterators (midi.outputs.values()): read them once, here
  const preferParty = prefer === 'partykeys' && ins.some((p) => p && p.state !== 'disconnected' && isPartyPort(p))
  // a key-light keyboard ranks 2: named for the keyboard (never a software bus), but below the 24-key ROLI/LUMI rank 3 that pairs two
  // keyboards, so a second PartyKeys or a PartyKeys beside a LUMI can never become a 24 + 24 row
  const rank = (p) => (isPartyPort(p) ? (preferParty ? 4 : 2) : KB_PORT.test(label(p)) ? 3 : KB_MAKER.test(label(p)) ? 2 : SOFT_PORT.test(label(p)) ? 0 : 1)
  const best = (list, min) => {
    let pick = null
    for (const p of list) if (p && p.state !== 'disconnected' && rank(p) >= min && (!pick || rank(p) > rank(pick))) pick = p
    return pick
  }
  const named = (list, name) => list.find((p) => p && p.name === name && p.state !== 'disconnected') || null
  // The input you chose stays chosen: unplugged, it waits instead of another port taking over.
  // Two keyboards: Automatic takes two inputs named for the 24-key keyboards. Identical keyboards
  // have identical names, so a port's place among its namesakes pairs its input with its output.
  const live = ins.filter((p) => p && p.state !== 'disconnected')
  // Never a software port, and not when the light service counts just one keyboard (the same one
  // can show up twice, over USB and Bluetooth). Chosen by hand: anything that could be one of them.
  const named24 = (p) => rank(p) === 3 && !SOFT_PORT.test(label(p))
  const serviceSaysOne = !!(daemon && daemon.ready && daemon.count < 2)
  const likely = choice === TWO_KEYBOARDS ? live.filter((p) => !SOFT_PORT.test(label(p)) && !isPartyPort(p) && (rank(p) >= 2 || KB_UNNAMED.test(label(p)))).sort((a, b) => rank(b) - rank(a))
    : !choice && !serviceSaysOne && !preferParty ? live.filter(named24) : []
  // Windows can give the two directions different MIDI endpoint names. Keep any
  // endpoint number so two keyboards can still be paired with their own outputs.
  const endpointName = (p) => (p.name || '').trim().toLowerCase()
    .replace(/^midi(?:in|out)(\d+)(?=\s|$)/, 'midi$1')
    .replace(/\s*\(?\bmidi\s+(?:in(?:put)?|out(?:put)?)\)?$/, '').trim()
  const namesakes = (list, p) => list.filter((q) => q && q.state !== 'disconnected' && endpointName(q) === endpointName(p))
  const ownOf = (p) => namesakes(outs, p)[namesakes(ins, p).indexOf(p)] || null
  const canLight = (p) => p && (rank(p) >= 2 || (KB_UNNAMED.test(label(p)) && !!choice))
  if (likely.length >= 2) {
    const a = ownOf(likely[0]), b = ownOf(likely[1])
    return { input: likely[0], output: canLight(a) ? a : null, input2: likely[1], output2: canLight(b) && b !== a ? b : null }
  }
  // Automatic won't guess between inputs that don't say what they are: the wrong one is silent.
  if (!choice && !best(ins, 2) && new Set(live.filter((p) => rank(p) === 1).map((p) => p.name)).size > 1) return { input: null, output: null, ask: true }
  const input = choice === TWO_KEYBOARDS ? likely[0] || null : choice ? named(ins, choice) : best(ins, 1)
  if (choice && !input) return { input: null, output: null }
  const own = input && ownOf(input)
  if (canLight(own)) return { input, output: own }
  // Windows can name the two directions differently ("LUMI Keys BLOCK" in, "MIDIOUT2 (LUMI Keys
  // BLOCK)" out): a lightable output no other input owns takes the lights, never another keyboard's.
  // A light keyboard's own output must be the same device: same name inside any MIDIOUT wrapper and
  // the same Windows instance ("2- LUMI Keys BLOCK" is the second keyboard, never the first one's).
  // A controller without lights can still be accompanied by a separate light keyboard.
  // the "N- " instance prefix can sit outside or inside the MIDIOUTn (...) wrapper: "MIDIOUT2 (2- LUMI Keys BLOCK)"
  const unwrap = (p) => endpointName(p).replace(/^\d+-\s+/, '').replace(/^midi(?:in|out)?\d*\s*\((.*)\)$/, '$1').trim()
  const instance = (p) => (/^\s*(\d+)-\s+/.exec(p.name || '') || /^(\d+)-\s+/.exec(unwrap(p)) || [, '1'])[1]
  const core = (p) => unwrap(p).replace(/^\d+-\s+/, '').trim()
  // A lone PartyKeys-family keyboard names its two directions differently ("PartyKeys In", "SAM5704" / "SAM5704 APP"): one input and one output of
  // the same kind are one device, as upstream pairs them
  const kindOf = (p) => partyProfileFor(p)
  const aloneOfKind = (list, kind) => list.filter((p) => p && p.state !== 'disconnected' && kindOf(p) === kind).length === 1
  const partyLone = (q) => !!input && isPartyPort(input) && isPartyPort(q) && kindOf(q) === kindOf(input) && aloneOfKind(ins, kindOf(input)) && aloneOfKind(outs, kindOf(input))
  const sameDevice = (q) => !input || !canLight(input) || partyLone(q) || (instance(q) === instance(input) && core(q) === core(input))
  const unclaimed = !own && outs.find((q) => q && q.state !== 'disconnected' && canLight(q) && sameDevice(q) &&
    !ins.some((p) => p !== input && ownOf(p) === q))
  if (unclaimed) return { input, output: unclaimed }
  // If the selected ROLI output is busy or missing, never redirect its lights to another board.
  return { input, output: input && canLight(input) ? null : best(outs, 2) }
}

// A keyboard that plays but gets no light notes: choosing it by name helps only on that nameless port.
const canChooseLights = () => !!midiInput && KB_UNNAMED.test(midiInput.name || '') && !settings.kbPort

const keyboardPorts = () => midi ? [...midi.inputs.values()].filter((p) => p && p.state !== 'disconnected' &&
  !airwavePort(p) && (!p.id || p.id !== performanceControls?.gestureInputId())) : []
const keyboardChoice = () => airwavePort({ name: settings.kbPort }) ? '' : settings.kbPort
// Settings and the setup's list: Automatic, keyboard inputs by name, and your choice marked
// while it's unplugged.
function fillKbPorts() {
  const ports = keyboardPorts()
  const names = [...new Set(ports.map((p) => p.name))]
  const pick = keyboardChoice()
  const inputs = ports.length
  const options = [['', !pick && midiInput2 ? tr('Automatic (two keyboards)') : !pick && midiInput ? tr('Automatic ({0})', midiInput.name) : tr('Automatic')], ...names.map((n) => [n, n])]
  if (inputs >= 2 || pick === TWO_KEYBOARDS) options.push([TWO_KEYBOARDS, tr('Two keyboards as one')])
  if (pick && pick !== TWO_KEYBOARDS && !names.includes(pick)) options.push([pick, tr('{0} (not connected)', pick)])
  const sig = JSON.stringify(options)
  for (const id of ['kbPort', 'obKbPort']) {
    const sel = $(id)
    if (sel.dataset.sig !== sig) {
      sel.dataset.sig = sig
      sel.replaceChildren(...options.map(([value, text]) => { const o = document.createElement('option'); o.value = value; o.textContent = text; return o }))
    }
    sel.value = pick
  }
  renderSetup()
}

let midiSysexGranted = false     // the { sysex: true } request succeeded (always on the native hosts)
let midiState = null    // what the last 'keylight:midi' event said
let kbAsk = false       // Automatic found several inputs and needs you to choose one
let midiOpening = null
let midiOpenFailure = null
let midiOutputFailure = null
let midiAccessFailed = false

function midiConnectionStatus() {
  if (midiOpening) return tr('Connecting...')
  if (midiOpenFailure) return tr('Could not connect to {0}. {1}', midiOpenFailure.port.name || tr('your keyboard'), IS_WIN ? tr('Close other apps using the keyboard, then retry.') : tr('Try again.'))
  if (midiAccessFailed) return tr('MIDI is unavailable. Reconnect your keyboard and try again.')
  if (midiInput2) return tr('Two keyboards connected')
  if (midiInput) return tr('Keyboard connected')
  if (kbAsk) return tr('Several MIDI inputs found. Choose your keyboard.')
  return IS_IOS ? tr('No keyboard found. Connect your keyboard.') : tr('No keyboard found. Plug in your keyboard.')
}

function retryMidiOpen() {
  if (midiOpening) return
  midiOpenFailure = null
  midiOutputFailure = null
  if (midi) bindMidiPorts()
  else initMidi()
  if (partyBound() && !midiOpening && partyStatus.state === 'error') { syncPartyLights(true); refreshPartyUi() }     // a failed key-light controller starts again, after the ports are bound
}

async function openMidiPort(port) {
  if (IS_NATIVE_HOST) return port.open()   // the native bridge already times out
  let timeout
  try {
    await Promise.race([
      port.open(),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error(tr('MIDI port did not open in time'))), 2500) })
    ])
    if (port.state === 'disconnected' || port.connection === 'pending') throw new Error(tr('MIDI port is unavailable'))
  } finally {
    clearTimeout(timeout)
  }
}

// Called at boot and whenever a port comes or goes (opening one counts too), so a
// keyboard switched on or woken from sleep after launch plays, waits and lights like
// one found at boot. The onboarding listens for 'keylight:midi'.
function bindMidiPorts() {
  if (!midi) return
  const ports = pickPorts(keyboardPorts(), midiLightOutputs(), keyboardChoice(), normalizeChoice(settings.kbChoice))
  // joined blocks reached over two links: one keyboard, read from both inputs, lit through both outputs (see midiRowInput)
  ports.rowInput = null
  if (ports.input2 && twiceRow && ports.input2.id === twiceRow) {
    const { input2, output2 } = ports
    Object.assign(ports, { input2: null, output2: null, rowInput: input2 })
    if (output2 && output2 !== ports.output) ports.output = rowOutput(ports.output, output2)
  }
  const { input, input2 = null, ask = false } = ports
  if (ask && !kbAsk) status(tr('Several MIDI inputs found: choose your keyboard in Settings'))
  kbAsk = ask
  const inputs = [input, input2, ports.rowInput]
  const outputs = [...portsBehind(ports.output), ports.output2].filter(Boolean)
  const sameSelection = (attempt) => attempt && attempt.input === input && attempt.input2 === input2 &&
    attempt.rowInput === ports.rowInput && attempt.output === ports.output && attempt.output2 === ports.output2
  if (sameSelection(midiOpening)) return
  midiOpening = null
  // A desktop port can open after its timeout. Recover each link on its
  // own, without repeatedly opening the ones that still need Retry.
  const stillFailed = attempt => {
    if (!sameSelection(attempt)) return null
    const failed = attempt.failed.filter(p => p.connection !== 'open' || p.state === 'disconnected')
    if (failed.length === attempt.failed.length) return attempt
    return failed.length ? { ...attempt, failed, port: failed[0] } : null
  }
  const previousInput = midiOpenFailure, previousOutput = midiOutputFailure
  midiOpenFailure = stillFailed(previousInput)
  midiOutputFailure = stillFailed(previousOutput)
  const usablePorts = () => {
    const failed = midiOutputFailure?.failed || []
    const row = rowPorts.get(ports.output)
    const first = row ? row.a : ports.output
    const a = failed.includes(first) ? null : first
    const b = failed.includes(row?.b) ? null : row?.b
    return { ...ports, output: b ? rowOutput(a, b) : a,
      output2: failed.includes(ports.output2) ? null : ports.output2 }
  }
  const bindRemaining = () => {
    const { failed } = midiOpenFailure
    const usable = usablePorts()
    if (failed.includes(input)) {
      const other = input2 || ports.rowInput
      const otherOutput = input2 ? usable.output2 : rowPorts.get(usable.output)?.b
      applyMidiPorts({ input: failed.includes(other) ? null : other, output: otherOutput || null })
    } else {
      // Keep the primary keyboard playable if its partner's input is busy.
      applyMidiPorts({ input, output: usable.output })
    }
  }
  if (midiOpenFailure) {
    if (midiOpenFailure !== previousInput || midiOutputFailure !== previousOutput) bindRemaining()
    else {
      // An unrelated device can arrive or leave while the keyboard is busy.
      syncMidiChoices()
      fillKbPorts()
    }
    return
  }
  const toOpen = [...inputs, ...(!IS_NATIVE_HOST ? outputs : [])].filter((port) =>
    port?.open && port.connection !== 'open' && !midiOutputFailure?.failed.includes(port))
  if (!toOpen.length) {
    applyMidiPorts(usablePorts())
    return
  }
  const attempt = midiOpening = { input, input2, rowInput: ports.rowInput, output: ports.output, output2: ports.output2 }
  applyMidiPorts({ input: null, output: null })
  Promise.allSettled(toOpen.map(openMidiPort)).then((results) => {
    if (midiOpening !== attempt) return
    midiOpening = null
    const failed = toOpen.filter((port, i) => {
      if (results[i].status !== 'rejected') return false
      recordDiagnosticFailure('MIDI', 'Open ' + (port.name || 'keyboard'), results[i].reason, true)
      return true
    })
    const failedOutputs = [...(midiOutputFailure?.failed || []), ...failed.filter((p) => outputs.includes(p))]
    if (failedOutputs.length) midiOutputFailure = { ...attempt, failed: failedOutputs }
    const failedInputs = failed.filter((p) => inputs.includes(p))
    if (failedInputs.length) {
      midiOpenFailure = { ...attempt, port: failedInputs[0], failed: failedInputs }
      bindRemaining()
      status(midiConnectionStatus(), { label: tr('Retry'), run: retryMidiOpen })
    } else {
      applyMidiPorts(usablePorts())
    }
  })
}

function syncMidiChoices() {
  syncMidiLights()
  syncKeyboardChoice()
  if (performanceControls) {
    // Keep every selected physical port out of the other pickers while a
    // keyboard opens or waits for Retry, including either half of a row.
    const reserved = [midiOpening, midiOpenFailure, midiOutputFailure].filter(Boolean)
    const lightPorts = [midiOutput, midiOutput2, ...reserved.flatMap(p => [p.output, p.output2])]
    performanceControls.updateMidi(midi, [midiInput, midiInput2, midiRowInput], lightPorts.flatMap(portsBehind),
      reserved.flatMap(p => [p.input, p.input2, p.rowInput]))
  }
}

function applyMidiPorts({ input, output, input2 = null, output2 = null, rowInput = null }) {
  const wasTwo = !!midiInput2
  if (input !== midiInput || input2 !== midiInput2 || rowInput !== midiRowInput) releaseInputs()
  if (input !== midiInput || input2 !== midiInput2) {
    for (const m of mpeStates) m.reset()
    if (midiInput) midiInput.onmidimessage = null
    if (midiInput2) midiInput2.onmidimessage = null
    midiInput = input
    midiInput2 = input2
    diagPortText()
    lastFarAt = -Infinity
    if (midiInput2) {
      midiInput2.onmidimessage = (ev) => pairMessage(1, ev.data)   // the port is read from midiInput/midiInput2 for the device report
      pairUnknown = !loadPair()
      if (pairUnknown) status(tr('Two keyboards found. Tell Keylight which one is on the left in Settings > Your keyboard.'))
      holdPairOctave()
    }
    if (midiInput) {
      midiInput.onmidimessage = (ev) => (midiInput2 ? pairMessage(0, ev.data) : handleMidiMessage(ev.data, 0, false, input.id))
      settings.kbLast = portLabel(midiInput)
      settings.kbMidiSeen = true   // hides the "Need a keyboard?" row in the setup picker for good
      // a count chosen with no keyboard plugged in was meant for this one
      if (settings.kbKeysFor[''] && !settings.kbKeysFor[kbLabel()]) settings.kbKeysFor[kbLabel()] = settings.kbKeysFor['']
      delete settings.kbKeysFor['']
      saveSettings()
      if (!player) restoreKeysAt()
    }
  }
  // after the ports above: the row's port may be the one just let go as the second keyboard (its handler was cleared there)
  if (rowInput !== midiRowInput || (rowInput && !rowInput.onmidimessage)) {
    // not if it is now a keyboard of its own (the row came apart, or the first port went): it just got its handler above
    if (midiRowInput && midiRowInput !== rowInput && midiRowInput !== midiInput && midiRowInput !== midiInput2) midiRowInput.onmidimessage = null
    midiRowInput = rowInput
    // the other block's keys: the same handling as the first link's (slot 0). Its BLOCKS replies go to its own port's link (slot 2) only.
    if (midiRowInput) midiRowInput.onmidimessage = (ev) => {
      rowSeen++
      const data = ev.data
      if (data[0] === 0xf0 && (blocksFeed(data, 2) || isBlocksPacket(data) || parseIdentity(data))) return
      if (midiInput) handleMidiMessage(data, 0, false, midiInput.id)
    }
  }
  if (output !== midiOutput || output2 !== midiOutput2) { leaveApiMode(); clearNoteLights(); midiOutput = output; midiOutput2 = output2; syncOwnColours(performance.now()) }
  syncPartyLights()      // after the ports above; idempotent, so an open or a first send (both fire onstatechange) rebuilds nothing
  syncMidiChoices()
  applyKeyCount()
  airSource?.keyboardChanged()
  // back to one keyboard: its octave goes back to meaning what the screen says
  if (wasTwo && !midiInput2) setKeyboardWindow(kbBase())
  fillKbPorts()
  updateKbChip()
  const detail = { connected: !!midiInput, name: midiInput ? midiInput.name + (midiInput2 ? ' + ' + midiInput2.name : '') : null, ask: kbAsk, status: midiConnectionStatus() }
  if (midiState && midiState.status === detail.status && midiState.name === detail.name) return
  midiState = detail
  const obd = $('obDevice')
  if (obd) obd.textContent = detail.status
  console.log('MIDI keyboard ' + (midiInput ? 'in=' + midiInput.name + ' out=' + (midiOutput ? midiOutput.name : 'none') + (midiInput2 ? ' in2=' + midiInput2.name + ' out2=' + (midiOutput2 ? midiOutput2.name : 'none') : '') : 'none') +
    ' (inputs=' + [...midi.inputs.values()].map((p) => p.name + (p.state === 'disconnected' ? ' (gone)' : '')).join('|') + ')')
  window.dispatchEvent(new CustomEvent('keylight:midi', { detail }))
}

async function initMidi() {
  try {
    midiSysexGranted = false
    if (IS_NATIVE_HOST) { midi = await requestAndroidMIDIAccess({ sysex: true }); midiSysexGranted = true }
    else {
      try {
        midi = await navigator.requestMIDIAccess({ sysex: true })
        midiSysexGranted = true
      } catch (error) {
        recordDiagnosticFailure('MIDI', 'Enable SysEx', error, true)
        midi = await navigator.requestMIDIAccess()
      }
    }
    midiAccessFailed = false
    console.log('MIDI ready: inputs=' + [...midi.inputs.values()].map((p) => p.name).join('|') + ' outputs=' + [...midi.outputs.values()].map((p) => p.name).join('|'))
    midi.onstatechange = () => bindMidiPorts()
    // A key-light controller hears its own failed sends directly (party-lights.js, which also reports them to the diagnostics); a native error that is
    // anyone else's (the support wizard's identity request, another port, an input) never fails it
    if (IS_NATIVE_HOST) midi.onerror = (error) => recordDiagnosticFailure('MIDI', 'Native MIDI', error, true)
    bindMidiPorts()
  } catch (e) {
    midiAccessFailed = true
    recordDiagnosticFailure('MIDI', 'List MIDI ports', e, true)
    console.log('MIDI failed: ' + e.message)
    updateKbChip()
    renderSetup()
  }
}

function updateKbChip() {
  const chip = $('kbStatus')
  if (!chip) return
  const connected = !!midiInput
  if (STUDIO && connected && !kbWasOn) homeLight?.sweep()
  kbWasOn = connected
  chip.classList.toggle('on', connected)
  const help = $('kbHelp')
  if (help) {
    const none = !connected && !kbAsk && !midiOpening && !midiOpenFailure && !!midi
    help.classList.toggle('hidden', !none)
    help.textContent = none ? (IS_IOS ? tr('No keyboard found. Connect one with a USB adapter or over Bluetooth, and switch it on. ') : tr('No keyboard found. Check it is plugged in over USB and switched on. ')) + noKeyboardNextStep() : ''
  }
  const helpSupport = $('kbHelpSupportRow')
  if (helpSupport) helpSupport.classList.toggle('hidden', connected || kbAsk || !!midiOpening || !!midiOpenFailure || !midi)
  // "Connection failed" is only for a keyboard or light service you set up: with none configured, a MIDI access error is just "No keyboard" (P10)
  const configured = !!(settings.kbPort || settings.kbLast || midiOpenFailure || midiInput || midiOutput || midiInput2 || midiOutput2)
  const failed = (midiOpenFailure || midiAccessFailed) && configured
  chip.dataset.state = failed ? 'failed' : ''
  const partyFailed = partyBound() && partyStatus.state === 'error'
  $('kbRetryRow').classList.toggle('hidden', !(failed || (midiOutputFailure && !framesDrive()) || partyFailed))
  $('kbRetryMessage').textContent = failed ? midiConnectionStatus() : midiOutputFailure || partyFailed ? lightFallbackMessage() : ''
  $('kbStatusText').textContent = failed ? tr('Connection failed') : midiOpening || connected ? midiConnectionStatus() : kbAsk ? tr('Choose a keyboard') : tr('No keyboard')
  chip.setAttribute('aria-label', failed ? midiConnectionStatus() : $('kbStatusText').textContent)
  if (!(IS_WIN || IS_NATIVE_HOST)) showDaemonState()
  else showLightState()
}

function lightFallbackMessage() {
  if (framesDrive()) return ''
  const partyProblem = partyProblemText()
  if (partyProblem) return partyProblem
  if (midiOutputFailure) return (midiOutput || midiOutput2 ? tr('Some key lights are unavailable.') : tr('Key lights are unavailable.')) +
    (IS_WIN ? tr(' Close other apps using the keyboard, then retry.') : tr(' Try reconnecting the keyboard.'))
  const missing = [[midiInput, midiOutput], [midiInput2, midiOutput2]].some(([input, output]) =>
    input && !output && (KB_PORT.test(portLabel(input)) || KB_MAKER.test(portLabel(input)) || isPartyPort(input) ||
      (settings.kbPort && KB_UNNAMED.test(portLabel(input)))))
  if (missing) {
    return (midiOutput || midiOutput2 ? tr('Some key lights are unavailable.') : tr('The keyboard plays, but its light port is unavailable.')) +
      (IS_WIN ? tr(' Close other apps using the keyboard, then reconnect it.') : '')
  }
  if (!hasNoteLightPort()) return ''
  if (midi?.sysexEnabled === false) return tr('Full-colour lights need MIDI SysEx access. Using MIDI note lights.')
  const noReply = [...blockLinks.values()].some(({ link, port }) => link.noReply && KB_PORT.test(portLabel(port)))
  return pageLights.gaveUp || noReply ? tr('Full-colour lights did not start. Using MIDI note lights.') : ''
}

// Settings light status for in-app frames and MIDI-note fallback.
function showLightState() {
  const ready = framesDrive()
  const el = $('daemonState')
  if (el) el.textContent = daemonIssue() || (typeof genericLightsStatus === 'function' ? genericLightsStatus() : '') || lightFallbackMessage() || (partyBound() ? partyStateText() : '') || (ready ? (pageDrives() ? tr('Full colour (in app)') : tr('Full colour (blocksd)')) : midiOutput ? tr('On: only the keys to play') : midiInput ? (canChooseLights() ? tr('Off: choose your keyboard below') : tr('Off for this keyboard')) : midi ? (kbAsk ? tr('Choose your keyboard below') : tr('No keyboard found')) : tr('checking…'))
  const b = $('brightness')
  if (b) {
    b.disabled = !ready
    b.title = ready ? '' : tr('The keyboard sets its own brightness')
  }
  // these two styles only exist on full-colour frames, so they are hidden without them (syncLightStyleRow also hides them for generic lights)
  for (const id of ['waitStyleRow', 'nextStyleRow', 'lightStyleHint']) if ($(id)) $(id).classList.toggle('hidden', !ready)
  syncPartySettings()
}

// The iPhone/iPad app is a paid App Store app with no camera, no light service and no desktop tools: take those parts out of the page,
// and say what is left in words that fit a touch screen (a keyboard comes over USB with an adapter, or Bluetooth).
// Called once from boot(), before wireUI(): code that wires an element removed here must cope with its absence.
function applyIOSPage() {
  const byId = (id) => document.getElementById(id)
  const say = (id, text) => { const el = byId(id); if (el) el.textContent = text }
  const hide = (el) => { if (el) { el.classList.add('hidden'); el.setAttribute('aria-hidden', 'true') } }
  // hidden, not removed: the recording code still looks these up (and is never started on iOS). The camera, Airwave and gesture parts
  // go in applyMobileExclusions, which Android shares.
  // "Support my device" stays: it works without USB here (renderer/device-support.js, the ios option)
  applyMobileExclusions()
  for (const el of document.querySelectorAll('#obInstall, #recordTakesRow, #backingRow, #fullMixRow')) hide(el)
  // gone for good: app.js toggles some of these; the install steps name Homebrew and Terminal; the desktop-only dialog is not used here
  for (const el of document.querySelectorAll('#obInstall, #supportDialog, #obSupportHint')) el.remove()
  settings.recordTakes = false   // recording a take saves a video and a file per run: not offered here
  const mission = document.querySelector('.about-mission')
  if (mission) mission.textContent = mission.textContent.replace(/^Free, open-source piano/, 'Piano')
  say('aboutLine', tr('Piano lessons with falling notes, sheet music and glowing keys.'))
  for (const id of ['replayTour', 'openHelpPage']) byId(id)?.classList.remove('hidden')
  // Keyboard shortcuts are for a hardware keyboard: no row for them on a touch device
  for (const el of document.querySelectorAll('#openShortcuts, #aboutShortcuts')) hide(el)
  // The picker: "Choose File" only. Photo and video types make iOS offer Photo Library and Take Video (the camera, which this app does not use);
  // extensions only, and no audio/* (WebKit treats audio/* like a camera type too; tested in the simulator: extension-only lists open the Files picker directly).
  // A video reaches the app through the share sheet.
  const importFile = byId('importFile')
  if (importFile) importFile.setAttribute('accept', '.mp3,.m4a,.aac,.wav,.flac,.ogg,.aif,.aiff,.caf,.mid,.midi,.kar,.xml,.musicxml,.mxl')
  say('importPrivacy', tr('Keylight works out the notes on this device. Keylight does not upload the file. MIDI and MusicXML play note for note.'))
  // Add a song rows (Illuminated Studio copy)
  for (const [sel, text] of [['#impRecord .imp-source-detail', tr('Record a song or a tune')], ['#impShare .imp-source-detail', tr('Send audio or video from Voice Memos or Files')]]) {
    const el = document.querySelector(sel)
    if (el) el.textContent = text
  }
  say('impShareText', tr('Open a recording in Voice Memos or Files, tap Share, then choose Keylight. For a video in Photos, choose Save to Files first, then share it from Files.'))
  say('impWait', tr('Keep Keylight open while this finishes.'))
  say('advancedSummary', tr('Pitch bend and MIDI output'))
  if (IS_IOS_BETA) say('betaReportHint', tr('Send it to support@keylightpiano.app, or attach it to your beta feedback in TestFlight.'))
  byId('betaReportHint')?.classList.remove('hidden')
  const hapticsRow = byId('hapticsRow')
  if (hapticsRow) hapticsRow.classList.remove('hidden')    // vibration feedback is an iPhone/iPad setting
  say('kbAutoHint', tr('Automatic reads the size from the keyboard you connect.'))
  say('fxHint', tr('Lite keeps the colours and drops the background blur, soft shadows and slow drift, so older iPhones and iPads stay smooth.'))
  // No keyboard? The setup's connect step has the Bluetooth list, a new scan and the on-screen keys; the "No keyboard" chip opens it
  const chip = byId('kbStatus')
  if (chip) {
    chip.setAttribute('role', 'button')
    chip.setAttribute('tabindex', '0')
    chip.setAttribute('aria-label', tr('Keyboard connection'))
    chip.style.cursor = 'pointer'
    const open = () => {
      if (midiOpenFailure || midiAccessFailed) retryMidiOpen()
      else if (!midiOpening) {
        if (midiInput || kbAsk) jumpSettings('setKeyboard', true)
        else openConnect()
      }
    }
    chip.onclick = open
    chip.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } }
  }
}

// The compact player picker has about one word of space at large text sizes.
// Keep the full descriptions in Settings and the same IDs in both lists.
function applyMobileInstrumentNames() {
  const names = new Map(instrumentList().map(i => [i.id, i.short]))
  for (const option of $('btnInst').options) option.textContent = names.get(option.value) || option.textContent
  const sampled = $('instrument').querySelector('option[value="sampled-piano"]')
  if (sampled) sampled.textContent = tr('Sampled piano')
}

// The iPhone, iPad and Android apps have no camera, hand tracking, Airwave sensor or gesture input (the MediaPipe runtime and its model are
// left out of both bundles), so those parts leave the page, and About lists only what ships. Hidden, not removed: the camera and Airwave
// code still looks these elements up and is never started here. Called from boot() on every native host, and again by applyIOSPage.
function applyMobileExclusions() {
  const hide = (el) => { if (el) { el.classList.add('hidden'); el.setAttribute('aria-hidden', 'true') } }
  const say = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text }
  for (const el of document.querySelectorAll('#btnCamera, #setCamera, #airCard, #setExperimental, #settingsJump [data-jump="setCamera"], #settingsJump [data-jump="setExperimental"], #airwaveNote, #gestureRow, #gestureStatus')) hide(el)
  const fingerSource = document.getElementById('fingerSource')
  if (fingerSource) hide(fingerSource.closest('label'))
  say('aboutAck', tr('Thanks to the open-source music community, whose tools, research and recordings made this app possible.'))
  say('aboutNotices', tr('Keylight includes open-source software and recordings: Basic Pitch and TensorFlow.js (Apache 2.0), music-metadata (MIT), OpenSheetMusicDisplay (BSD 3-Clause), the Outfit font (SIL OFL 1.1) and the Salamander Grand Piano recordings (CC BY 3.0). Their full licence texts are under Licences and acknowledgements, below.'))
}

// Windows wording on the page (index.html is written for the Mac)
function applyWindowsPage() {
  document.documentElement.classList.add('win')
  const set = (id, text) => { const el = $(id); if (el) el.textContent = text }
  set('lightsLabel', tr('Key lights'))
  set('recordTakesNote', tr('Saves each run in the player as a video with Keylight’s sound to {0}, for making videos.', TAKES_FOLDER))
  set('camHelp', tr('Point a camera down at the keyboard. Keylight then shows which finger is over which key, before you press it.'))
  showLightState()
}

/* ============================== keyboard octave ============================== */
// The keys play the notes kbBase()..kbBase()+kbKeys()-1. The device octave
// (config OCTAVE = 4, range -4..5) moves that range. settings.kbZero is the note
// the leftmost key plays at octave 0; it is learned from what the keys send, so
// the lit key and the note the key plays can't drift apart.
let kbOctave = 0
let kbSetAt = 0
let octaveMiss = { offset: 0, pitches: [] }
const kbBase = () => kbWindowZero() + 12 * kbOctave

// How many keys: 24 (Piano M, LUMI Keys), 49 (ROLI Piano) or 48 (two 24-key keyboards). Two on two
// cables are always 48; two joined together share one port, and the light service counts them.
// Each keyboard keeps its own:
// what the setup measured, Settings says or its notes showed (settings.kbKeysFor), else its
// port's name: "ROLI Piano" without the M. Web MIDI gives nothing else to go on. With nothing
// plugged in the last keyboard's count holds, so unplugging doesn't redraw a song.
const KB_SIZES = [24, 49]
const KB_JOINED_SIZES = [24, 48]     // a port named for the 24-key keyboards can only be one or two of them
const portLabel = (p) => ((p.manufacturer || '') + ' ' + (p.name || '')).trim()
const kbLabel = () => (midiInput ? portLabel(midiInput) : settings.kbLast)
const keysFromName = (label) => (/\broli piano\b(?!\s*m\b)/i.test(label) ? 49 : partyKeysFromName(label) || 24)
let serviceCountsTwo = false     // kept while the light service restarts, so the screen doesn't jump
const keysAuto = () => (!settings.kbPort && serviceCountsTwo ? 48 : keysFromName(kbLabel()))
// A ROLI keyboard that answers says it itself (blocks.js topology: 24 per LUMI Keys / Piano M block,
// 49 for the ROLI Piano), live as blocks are snapped on and off; the name is the fallback.
const kbKeys = () => (midiInput2 ? 48 : blocksKeys() || settings.kbKeysFor[kbLabel()] || partyKeysLive() || keysAuto())
const usesScreenKeys = () => !midiInput && (settings.kbChoice === 'screen' || TOUCH)
function playerRange() {
  const keys = kbKeys()
  const wide = usesScreenKeys() && courseRun?.screenWindow
  if (wide && wide.keys > keys) return wide
  return { keys, start: wide ? null : keysStayAt() }
}
const lightKeys = () => (kbKeys() === 48 ? 48 : 24)     // how many keys a frame for the light service has
const noteLightsOnly = () => !framesDrive()
const daemonOwnsKeyboard = () => !!daemon?.ready
const daemonIssue = () => daemonOwnsKeyboard() && !daemon.frameCapable
  ? (daemon.unsupportedFrames || daemon.device?.keyCount == null ? OLD_DAEMON_MESSAGE : tr('The light service holds this keyboard. Quit it to use in-app lights.'))
  : ''
// The service sends 24-key frames and needs to reach both keyboards on a 48-key row.
function daemonFrames() {
  if (!daemon?.frameCapable) return false
  const keys = kbKeys()
  return keys === 24 || (keys === 48 && daemon.count >= 2)
}
const pageDrives = () => pageLights.ready && !daemonOwnsKeyboard()
// Whether full-colour frames light the keys (sendKeys), from the light service or the page. Called many times a frame: cached state only.
const framesDrive = () => daemonFrames() || pageDrives()
// Whether the app can move the keys' octave itself, through the light service. Not on two
// keyboards: on two cables the row moves in the app, and nobody knows what two joined ones do.
const canMoveOctave = () => daemonFrames() && settings.kbChoice !== 'midi' && !midiInput2 && kbKeys() === 24

// A long keyboard, which the app can't move or ask: the screen always shows where its keys are,
// as last seen for that keyboard. (24 keys off the light service fit each song instead: a note
// off so few keys soon shows where they really are.)
const keysAt = () => settings.kbBaseFor[kbLabel()] ?? settings.kbZero
const genericRange = () => settings.kbChoice === 'midi' && !midiInput2 && !!settings.kbKeysFor[kbLabel()]
// Use the measured pitch class with the existing octave controls.
const kbWindowZero = () => genericRange() ? settings.kbZero + ((keysAt() - settings.kbZero) % 12 + 12) % 12 : settings.kbZero
const keysStayAt = () => ((kbKeys() > 24 || genericRange()) && !midiInput2 && !canMoveOctave() ? keysAt() : null)
function rememberKeysAt() {
  if (keysStayAt() == null) return
  settings.kbBaseFor[kbLabel()] = kbBase()
  saveSettings()
  refreshFits()
}
function restoreKeysAt() {
  if (keysStayAt() != null) kbOctave = Math.round((keysAt() - kbWindowZero()) / 12)
}
// The notes a long keyboard can't reach from where it is, said once the song's own message
// has had its moment.
function hintOffKeys(s, stay) {
  const keys = kbKeys()
  const low = s.notes.filter((n) => n.pitch < stay).length, high = s.notes.filter((n) => n.pitch >= stay + keys).length
  const n = low + high
  if (!n) return
  setTimeout(() => {
    if (song === s) status((n === s.notes.length ? tr('This whole song sits ') : n === 1 ? tr('1 note sits ') : tr('{0} notes sit ', n)) + (high > low ? tr('above') : tr('below')) + tr(' your keys. Use the octave buttons on your keyboard to reach ') + (n === 1 ? tr('it') : tr('them')))
  }, 1600)
}
// The window moved on a long keyboard: a hand left with nothing on the keys falls back to both.
function recheckHands() {
  if (!player || !song || keysStayAt() == null) return
  song.handCounts = player.handCounts()
  const hand = player.handFilter
  if (hand === 'both' || song.handCounts[hand]) return
  player.setHandFilter('both')
  syncHudButtons()
  status(noHandPart(hand))
}

// The setup measured the keyboard. A count that a telling port name already gives isn't stored,
// so that name keeps deciding; on a nameless port the measurement is all there is.
function learnKeyCount(keys) {
  const label = kbLabel()
  if (keys === keysAuto() && (keys > 24 || KB_PORT.test(label))) delete settings.kbKeysFor[label]
  else settings.kbKeysFor[label] = keys
  if (!player) rememberKeysAt()     // going long: the keys are where the app last followed them
  saveSettings()
  applyKeyCount()
}

// A keyboard whose name doesn't say how long it is shows it by playing: notes more than 24 keys
// apart, pressed together, can't come from 24 keys. Twice within a few seconds, so that a quick
// press of an octave button between notes doesn't decide it. One named for the 24-key keyboards
// never gets here.
const NOTES_TOGETHER_MS = 700, FAR_AGAIN_MS = 15000
const pressedAt = new Map()     // pitch -> when it was last pressed
let lastFarAt = -Infinity
function learnLengthFromNotes(pitch) {
  const now = performance.now()
  const far = [...pressedAt].filter(([p, at]) => now - at < NOTES_TOGETHER_MS && Math.abs(p - pitch) > 24).map(([p]) => p)
  pressedAt.set(pitch, now)
  if (!far.length || !midiInput || midiInput2 || (daemon && daemon.ready) || settings.kbKeysFor[kbLabel()] || kbKeys() > 24 || KB_PORT.test(kbLabel()) || isPartyPort(midiInput)) return
  const gap = now - lastFarAt
  if (gap < NOTES_TOGETHER_MS) return     // still the same moment
  lastFarAt = now
  if (gap > FAR_AGAIN_MS) return          // the first time, or long ago
  learnKeyCount(49)
  // both notes belong on the screen
  const lo = Math.min(pitch, ...far), hi = Math.max(pitch, ...far)
  if (lo < kbBase() || hi >= kbBase() + 49) recalibrate(Math.floor(lo / 12) * 12 - kbBase(), 'notes ' + lo + ' and ' + hi + ' together')
  rememberKeysAt()
  status(tr('Your keyboard has more than 24 keys, so the screen now shows 49. Settings can change this'))
}

// Everything that follows the number of keys: the keyboard on screen and in the setup, the
// song's window and the wording.
function applyKeyCount() {
  const keys = kbKeys()
  refreshFits()
  const range = playerRange()
  setKeyCount(player && !freeplay ? range.keys : keys)
  // A playing cover is re-arranged for the new keys first: the window and the hands then change once, against the new notes.
  refreshPlayingCover()
  if (player && player.windowKeys !== range.keys) {
    player.setWindowKeys(range.keys, range.start)
    if (song) {
      song.fitStart = player.windowStart
      setKeyboardWindow(song.fitStart)
      song.handCounts = player.handCounts()
      if (keysStayAt() != null) hintOffKeys(song, player.windowStart)
      recheckHands()
    }
  }
  const box = $('obKeys')
  const whites = countWhiteKeys(kbBase(), keys)
  if (box.children.length !== whites || !box.style.length) {
    box.replaceChildren(...Array.from({ length: whites }, (_, i) => { const k = document.createElement('i'); k.style.setProperty('--i', i); return k }))
    box.style.setProperty('--white-keys', whites)
    box.classList.toggle('long', keys > 24)
    setup.glow = new Array(whites).fill(0)
    if (box.dataset.mark) markSetupKeys()
  }
  const keySelect = $('kbKeys')
  const keyValue = String(midiInput2 ? 48 : settings.kbKeysFor[kbLabel()] || 0)
  const measured = keySelect.querySelector('option[data-measured]')
  if (measured && measured.value !== keyValue) measured.remove()
  if (![...keySelect.options].some((option) => option.value === keyValue)) {
    const option = document.createElement('option')
    option.dataset.measured = ''
    option.value = keyValue
    option.textContent = tr('{0} keys', keyValue)
    keySelect.append(option)
  }
  keySelect.value = keyValue
  keySelect.disabled = !!midiInput2
  keySelect.options[0].textContent = tr('Automatic ({0} keys)', keysAuto())
  $('swapRow').classList.toggle('hidden', !canSwapLights())
  for (const id of ['exactRow', 'exactHint']) if ($(id)) $(id).classList.toggle('hidden', !noteLightsOnly() || daemonOwnsKeyboard() || partyBound())
  syncOctaveUI()
  updateKbChip()      // also the lights row, while it follows the keyboard
  renderSetup()
  emitKeyboard()
}

function setKeyboardWindow(start) {
  const zero = kbWindowZero()
  const min = genericRange() ? Math.ceil(-zero / 12) : -4
  const max = genericRange() ? Math.floor((128 - kbKeys() - zero) / 12) : 5
  kbOctave = Math.max(min, Math.min(max, Math.round((start - zero) / 12)))
  kbSetAt = performance.now()
  if (canMoveOctave()) {
    daemon.setConfig(5, 0)          // transpose off: keys play plain octaves
    daemon.setConfig(4, kbOctave)
  }
  if (player) {
    player.setWindowStart(playerWindowStart({
      keys: kbKeys(), calibrated: settings.kbBaseFor[kbLabel()] != null, start, base: kbBase(),
      wide: usesScreenKeys() && courseRun?.screenWindow?.keys > kbKeys()
    }))
  }
  console.log('KEYBOARD octave=' + kbOctave + ' base=' + kbBase())
  syncOctaveUI()
}

// The octave − / + (HUD, Settings, Z / X and the keyboard's own buttons). The keys get a
// sweep that travels the way they moved.
function shiftOctave(delta) {
  reguideAfterChange()
  if (screen === 'play' && player && player.windowKeys > kbKeys() && usesScreenKeys()) {
    status(tr('The on-screen keys already cover this piece'))
    return
  }
  // two keyboards on two cables: the row moves here, and an octave button that also moved a
  // keyboard is put back
  if (midiInput2) {
    const to = kbBase() + 12 * delta
    if (to < 0 || to + kbKeys() - 1 > 127) { status(tr('The keys are already at their {0} octave', delta < 0 ? tr('lowest') : tr('highest'))); return }
    holdPairOctave()
    setKeyboardWindow(to)
    if (song) song.fitStart = kbBase()
    octaveSweepAt = performance.now()
    octaveSweepDir = Math.sign(delta)
    status(tr('Keys now play {0}', keysRange()))
    return
  }
  // without the light service the app can't move the keyboard's octave, only follow it
  if (!canMoveOctave()) {
    // a long keyboard seldom plays a note off the screen, so this is how to line the screen up with it
    if (kbKeys() > 24 || genericRange()) {
      const to = kbBase() + 12 * delta
      if (to < 0 || to + kbKeys() - 1 > 127) { status(tr('The screen is already at its {0} octave', delta < 0 ? tr('lowest') : tr('highest'))); return }
      const hand = player && player.handFilter
      recalibrate(12 * delta, tr('octave {0} on the screen', delta < 0 ? tr('down') : tr('up')))
      if (song) song.fitStart = kbBase()
      // (if your hand just went off the keys, recheckHands has said so)
      if (!player || player.handFilter === hand) status(tr('The screen now shows {0}. To move the keys themselves, use the octave buttons on your keyboard', keysRange()))
      return
    }
    // one LUMI Keys / Piano M that answers: its octave is a setting Keylight can write
    const link = blocksLinkFor(0) || blocksLinkFor(2)
    if (link?.octave != null && link.info?.models.length && link.info.models.every((m) => m === 'keys24')) { stepBlocksOctave(link, delta); return }
    status(tr('Use the octave buttons on your keyboard to move the keys: Keylight follows them'))
    return
  }
  const from = kbBase()
  setKeyboardWindow(from + 12 * delta)
  if (kbBase() === from) { status(tr('The keys are already at their {0} octave', delta < 0 ? tr('lowest') : tr('highest'))); return }
  if (song) song.fitStart = kbBase()
  octaveSweepAt = performance.now()
  octaveSweepDir = Math.sign(delta)
  status(tr('Keys now play {0}', keysRange()))
}

// Move a ROLI keyboard's octave through its link (its own buttons in API mode, or − and + here):
// the link reports it and the screen follows (followBlocksOctave, which also says when the song
// is off the keys now).
let lastOctaveButtonAt = -Infinity
function stepBlocksOctave(link, delta) {
  if (link.octave == null || !link.info) { status(tr('Keylight is still reading your keyboard: try again in a moment')); return }
  const hand = player?.handFilter
  if (!link.stepOctave(delta)) { status(tr('The keys are already at their {0} octave', delta < 0 ? tr('lowest') : tr('highest'))); return }
  octaveSweepAt = performance.now()
  octaveSweepDir = Math.sign(delta)
  // recheckHands may have changed the hand and said why, or the song may now be off the keys
  if ((player?.handFilter ?? hand) === hand && !songOffKeys()) status(tr('Keys now play {0}', keysRange()))
}

// The keys followed to where they really are and none of the song is left on them: the screen
// would only show the song playing by itself, so say which way the octave buttons go. (A long
// keyboard has hintOffKeys.)
function songOffKeys() {
  if (!player || !song || freeplay || screen !== 'play' || keysStayAt() != null) return null
  const hand = player.handFilter
  const counts = player.handCounts()
  if (hand === 'both' ? counts.left + counts.right : counts[hand]) return null
  // the hands as handCounts counts them: anything not marked left is the right hand
  const notes = song.notes.filter((n) => hand === 'both' || (hand === 'left' ? n.hand === 'left' : n.hand !== 'left'))
  if (!notes.length) return null
  const above = notes.filter((n) => n.pitch >= player.windowStart + player.windowKeys).length * 2 >= notes.length
  const part = hand === 'both' ? tr('This song') : tr('The {0}-hand part', handSide(hand))
  return tr('{0} sits {1} your keys: press octave {2}', part, above ? tr('above') : tr('below'), above ? tr('up') : tr('down'))
}
function hintSongOffKeys() {
  const text = songOffKeys()
  if (text) status(text)
}

// The range the keys play, wherever it shows: the HUD's Octave control and Settings
function syncOctaveUI() {
  setText($('lblOctave'), keysRange())
  syncKbRange()
  // the device octave runs from -4 to 5 (setKeyboardWindow)
  const upOutOfRange = kbBase() + 12 + kbKeys() > 128
  const downAtLimit = genericRange() ? kbBase() < 12 : kbOctave <= -4
  const upAtLimit = genericRange() ? upOutOfRange : kbOctave >= 5 || (!!midiInput2 && upOutOfRange)
  for (const id of ['btnOctDown', 'setOctDown']) if ($(id)) $(id).disabled = downAtLimit
  for (const id of ['btnOctUp', 'setOctUp']) if ($(id)) $(id).disabled = upAtLimit
}

// Our idea of the keys' range was off by `shift` semitones: fix the calibration
// and put the keyboard back on the window the song wants.
function recalibrate(shift, reason) {
  if (!canMoveOctave()) {
    // We can't move the keyboard's octave right now, so we don't know it either:
    // follow the keys without saving a calibration.
    if (kbBase() + shift < 0 || (genericRange() && kbBase() + shift + kbKeys() > 128)) return
    kbOctave += shift / 12
    rememberKeysAt()
    if (player) player.setWindowStart(kbBase())
    recheckHands()
    syncOctaveUI()
    hintSongOffKeys()
    console.log('KEYBOARD following keys base=' + kbBase() + ' (' + reason + ', light service offline)')
    return
  }
  settings.kbZero += shift
  saveSettings()
  console.log('KEYBOARD calibrated zero=' + settings.kbZero + ' (' + reason + ')')
  setKeyboardWindow(player && song ? (song.fitStart ?? player.windowStart) : kbBase())
}

// A note outside the window can only mean the range is wrong.
function calibrateFromNote(pitch) {
  const base = kbBase()
  const keys = kbKeys()
  if (pitch >= base && pitch < base + keys) return
  if (performance.now() - kbSetAt < 700) return     // octave change still landing
  let nb = base
  while (pitch < nb) nb -= 12
  while (pitch >= nb + keys) nb += 12
  recalibrate(nb - base, 'note ' + pitch + ' outside ' + base + '-' + (base + keys - 1))
}

// Inside the window but exactly an octave away from what practice waits for, on
// two different notes in a row (or the only wanted note, three times running):
// the keys are shifted by an octave. One repeated slip doesn't count.
function checkOctaveMismatch(pitch, need) {
  if (midiInput2) return    // every press is placed exactly: an octave off is just the wrong key
  if (need.has(pitch)) { octaveMiss = { offset: 0, pitches: [] }; return }
  const offset = need.has(pitch - 12) ? 12 : need.has(pitch + 12) ? -12 : 0
  if (!offset) { octaveMiss = { offset: 0, pitches: [] }; return }
  if (octaveMiss.offset !== offset) octaveMiss = { offset, pitches: [], presses: 0 }
  if (!octaveMiss.pitches.includes(pitch)) octaveMiss.pitches.push(pitch)
  octaveMiss.presses = (octaveMiss.presses || 0) + 1
  // two different notes, or (when only one note is wanted) the same one three times. A long
  // keyboard has an octave-off key within easy reach of a plain slip, so it takes one press more.
  const more = kbKeys() > 24 ? 1 : 0
  if ((octaveMiss.pitches.length >= 2 && octaveMiss.presses >= 2 + more) || (need.size === 1 && octaveMiss.presses >= 3 + more)) {
    status(canMoveOctave() ? tr('Your keys seemed an octave off, so I moved them') : tr('Your keys seemed an octave off, so I moved the screen to match'))
    octaveMiss = { offset: 0, pitches: [] }
    recalibrate(offset, tr('two different notes played an octave {0} the target', offset > 0 ? tr('above') : tr('below')))
  }
}

/* ============================== LED daemon ============================== */
function showDaemonState() {
  showLightState()
  const retry = $('daemonRetry')
  if (!EXPECT_DAEMON || daemonOwnsKeyboard() || pageDrives() || lightFallbackMessage() || partyBound() || (typeof genericLightsOwnState === 'function' && genericLightsOwnState()) ||
      (typeof genericLightsOnly === 'function' && genericLightsOnly() && !!(midiInput || ['screen', 'midi', 'other'].includes(settings.kbChoice)))) {   // a plain MIDI keyboard has no light service to wait for
    retry?.classList.add('hidden')
    return
  }
  const el = $('daemonState'), state = daemonState
  // a refused frame still means the service is there
  if (el) el.textContent = state === 'connected' || state === 'rejected' ? tr('Connected') : state === 'no-device' ? tr('Running, no keyboard found')
    : state === 'unavailable' || state === 'disconnected' ? tr('Not running: the light service did not answer') : state === 'checking' ? tr('checking…') : state
  if (retry) retry.classList.toggle('hidden', IS_WIN || IS_NATIVE_HOST || !['unavailable', 'disconnected', 'no-device'].includes(state))
}
function retryDaemon() {
  if (!daemon) return
  daemonState = 'checking'
  showDaemonState()
  const api = window.keylightNative && window.keylightNative.daemon
  if (api && EXPECT_DAEMON) api.retry().then((st) => { if (st && st.port) daemon.setPort(st.port) }).catch(() => {})
  daemon.retry()
}
// The light service sees a different number of keyboards. Its order changes with replugging, so
// the first order seen is kept as left and right until someone swaps them.
function serviceBoardsChanged() {
  guardApiMode()
  const two = daemon.count >= 2
  if (two && !settings.kbLightsLeft && daemon.boards[0].serial) {
    settings.kbLightsLeft = daemon.boards[0].serial
    saveSettings()
    daemon.setLeft(settings.kbLightsLeft)
  }
  serviceCountsTwo = two
  if (midi) bindMidiPorts()      // two inputs may now be, or stop being, two keyboards
  holdPairOctave()
}
function initDaemon() {
  if (IS_NATIVE_HOST) return
  daemon = new LedDaemon((state) => {
    if (state === 'info') { showKeyboardInfo(); return }
    const was = daemonState
    daemonState = state === 'boards' ? 'connected' : state
    if (state === 'connected' || state === 'boards') {
      serviceBoardsChanged()
      if (daemonFrames()) {
        clearNoteLights()
        daemon.brightness(settings.brightness)
        applyDeviceMode()
        if (state === 'connected' && canMoveOctave()) setKeyboardWindow(player && song ? (song.fitStart ?? player.windowStart) : kbBase())
      }
    } else if (!daemonOwnsKeyboard() && serviceCountsTwo) {
      serviceCountsTwo = false
      if (midi) bindMidiPorts()
    } else if (state === was) return
    syncMidiLights()      // the light service now owns, or lets go of, a ROLI output the generic lights must not share
    syncOwnColours()
    syncKeyboardChoice()
    applyKeyCount()
    showDaemonState()
    showKeyboardInfo()
    if (state !== was) console.log('LED daemon: ' + (daemonIssue() || state))
  }, (id, action) => {
    if ((id === 1 || id === 2) && !daemonFrames()) return
    handleKeyButton(id, action)
  }, onDeviceConfig)
  daemon.setLeft(settings.kbLightsLeft)
  daemon.connect()
  watchDaemonService()
}

// The packaged app tells the page how its light service is doing (starting, ready, failed, or an
// external blocksd in use) and on which port. A failed service shows the manual route in the
// setup and Settings; a new port reconnects there; Try again also asks the app to look again.
function watchDaemonService() {
  const api = window.keylightNative && window.keylightNative.daemon
  if (!api || !EXPECT_DAEMON) return
  const apply = (st) => {
    if (!st || st.state === 'none') return
    svcState = st.state; svcReason = st.reason || ''
    if (st.port && daemon) daemon.setPort(st.port)
    showDaemonState()
    if (setup.open) renderSetup()
  }
  api.onStatus(apply)
  api.status().then(apply).catch(() => {})
}

// Battery in Settings and the keyboard chip, from the daemon or from BLOCKS topology.
let lowBatteryWarned = false
function showKeyboardInfo() {
  let all = daemon?.devices || []
  if (!all.length) {
    const blocks = new Map((pageLightBlocks() || []).map((b) => [b.serial, b]))
    for (const { link: { info } } of blockLinks.values()) {
      for (const b of info?.blocks || []) {
        if (!blocks.has(b.serial) || b.index === info.master) blocks.set(b.serial, b)
      }
    }
    all = [...blocks.values()].filter((b) => b.model).map((b) => ({
      battery: b.battery == null ? null : Math.round(b.battery / 31 * 100),
      charging: b.charging
    }))
  }
  const text = all
    .map((d, i) => d && d.battery != null ? (all.length > 1 ? tr('Keyboard {0}: ', i + 1) : '') + d.battery + '%' + (d.charging ? tr('{0}charging', dot()) : '') : '')
    .filter(Boolean)
    .join(STUDIO ? '; ' : '  ·  ')
  const row = $('batteryRow')
  if (row) { row.classList.toggle('hidden', !text); $('kbBattery').textContent = text }
  const chip = $('kbStatus')
  if (chip) chip.title = text ? tr('Battery {0}', text) : ''
  if (!lowBatteryWarned) {
    const at = all.findIndex((d) => d && d.battery != null && d.battery <= 15 && !d.charging)
    if (at < 0) return
    lowBatteryWarned = true
    const level = all[at].battery
    status(all.length > 1
      ? tr('Keyboard {0} battery is low ({1}%): plug it in to keep playing', at + 1, level)
      : tr('Your keyboard battery is low ({0}%): plug it in to keep playing', level))
  }
}

// The keyboard's buttons, numbered like its Littlefoot handleButtonDown: 0 mode, 1 minus,
// 2 plus, 3 left arrow, 4 right arrow. In-app lights follow the keyboard's own octave.
// The arrows and mode button do what fits where you are.
const MODE_HOLD_MS = 600
let modeHold = null             // the mode button while it is down in the player
let buttonIdWarned = false
// at: where you are, from keyButtonContext()
function keyButtonAction(id, at) {
  if (id === 1) return 'octave-down'
  if (id === 2) return 'octave-up'
  if (at.overlay) return null
  if (id === 0) return at.player ? 'mode-hold' : 'light-style'
  if (id !== 3 && id !== 4) return null
  const right = id === 4
  if (at.results) return right ? 'results-next' : 'results-close'
  if (at.freeplay) return right ? 'scale-next' : 'scale-prev'
  if (at.player) return at.loopSections ? (right ? 'loop-later' : 'loop-earlier') : (right ? 'restart' : 'play-pause')
  if (at.screen === 'home') return right ? 'continue' : null
  return null
}
function keyButtonContext() {
  const shown = (id) => { const el = $(id); return !!el && !el.classList.contains('hidden') }
  const results = shown('results')
  const play = screen === 'play' && !results
  return {
    screen, results, overlay: !!handGuideRun || shown('onboarding') || shown('importSheet') || !!document.querySelector('dialog[open]'),
    freeplay: play && freeplay, player: play && !freeplay && !!player && !!song, loopSections: play && !freeplay && !!loopSections()
  }
}
// at: the context, for the self-test (blocksd's events use where you are now)
function handleKeyButton(id, action, at = null) {
  if (id == null) {
    // upstream blocksd leaves button_id out of its button events, so no button can be told apart
    if (!buttonIdWarned) {
      buttonIdWarned = true
      console.log('BUTTON event without button_id: the light service needs the button patch')
      status(tr('Keyboard buttons need the updated light service (see Hardware buttons on github.com/scizerss/keylight-piano)'))
    }
    return
  }
  if (action === 'release') {
    // the mode button let go before the hold time: a short press
    if (id === 0 && modeHold) { clearTimeout(modeHold.timer); if (!modeHold.long) cycleLightStyle(); modeHold = null }
    return
  }
  if (action !== 'press') return
  const what = keyButtonAction(id, at || keyButtonContext())
  if (what === 'octave-down') shiftOctave(-1)
  else if (what === 'octave-up') shiftOctave(1)
  else if (what === 'light-style') cycleLightStyle()
  else if (what === 'mode-hold') {
    // held for MODE_HOLD_MS: Wait ⇄ Play; let go sooner: the next light style
    if (modeHold) clearTimeout(modeHold.timer)
    const hold = { long: false, timer: 0 }
    hold.timer = setTimeout(() => { hold.long = true; if (player) setMode(player.mode === 'PRACTISE' ? 'PLAY' : 'PRACTISE') }, MODE_HOLD_MS)
    modeHold = hold
  } else if (what === 'results-next') {
    // whichever next step the results lead with (the filled button)
    const next = document.querySelector('#results .results-actions .primary:not(.hidden)') || $('resAgain')
    next.click()
  } else if (what === 'results-close') $('resClose').click()
  else if (what === 'scale-next' || what === 'scale-prev') {
    freeScaleIdx = (freeScaleIdx + (what === 'scale-next' ? 1 : SCALES.length - 1)) % SCALES.length
    syncFreeplayBar()
    status(tr('Scale: {0}', freeScaleLabel()))
  } else if (what === 'loop-later' || what === 'loop-earlier') walkLoop(what === 'loop-later' ? 1 : -1)
  else if (what === 'play-pause') togglePlay()
  else if (what === 'restart') restartSong()
  else if (what === 'continue') $('continuePlay').click()
}

// Bar starts in seconds, when the song carries them (song.bars): with the loop on, the
// arrows then walk it a section at a time; without them they stay play/pause and restart.
const loopSections = () => (player && player.loop.on && player.loop.a != null && player.loop.b != null &&
  song && Array.isArray(song.bars) && song.bars.length > 1 ? song.bars : null)
// The loop one section earlier (dir -1) or later (+1), keeping its length in whole bars and
// within from..end (a lesson's part of the song); null when it is already at that end.
function loopWalkRange(a, b, bars, dir, from, end) {
  const edges = [from, ...bars.filter((t) => t > from + 1e-3 && t < end - 1e-3), end]
  const near = (t) => edges.reduce((best, x, i) => (Math.abs(x - t) < Math.abs(edges[best] - t) ? i : best), 0)
  const i0 = near(a)
  const len = Math.min(edges.length - 1, Math.max(1, near(b) - i0))
  const j0 = Math.max(0, Math.min(edges.length - 1 - len, i0 + dir * len))
  return j0 === i0 ? null : { a: edges[j0], b: edges[j0 + len] }
}
function walkLoop(dir) {
  const r = loopWalkRange(player.loop.a, player.loop.b, loopSections(), dir, player.sectionStart || 0, player.end)
  if (!r) { status(dir > 0 ? tr('The loop is already at the end') : tr('The loop is already at the start')); return }
  player.setLoop(r.a, r.b, true)
  player.seek(r.a)
  syncBacking()
  syncHudButtons()
  status(dir > 0 ? tr('Loop moved one section later') : tr('Loop moved one section earlier'))
}

/* ============================== light styles ============================== */
// The keyboard's lights are drawn by the app on every screen, in one of four styles:
//   Piano  white light under your fingers; song notes in white
//   Pro    hand colours: song notes blue (left) / orange (right); keys you press
//          light in the colour of the hand that side of the keyboard belongs to
//   Stage  a colour per note: the whole keyboard glows faintly in a rainbow
//   User   your own colour for everything
// Pro and User mark every C faintly (in its hand's colour / yours) so you can find your place.
const LIGHT_STYLES = ['Piano', 'Pro', 'Stage', 'User']
const STYLE_LABELS = { Piano: tr('Piano: white'), Pro: tr('Pro: hand colours'), Stage: tr('Stage: a colour per note'), User: tr('User: your own colour') }
const lightStyle = () => (LIGHT_STYLES.includes(settings.keyboardMode) ? settings.keyboardMode : 'Pro')
let stylePreviewAt = 0          // a new style sweeps across the keys once
const letGoAt = new Map()       // pitch -> when the key came up (its light fades out)

function setLightStyle(style, announce = true) {
  if (!LIGHT_STYLES.includes(style)) return
  settings.keyboardMode = style
  saveSettings()
  stylePreviewAt = performance.now()
  syncHudButtons()
  if (announce) status(tr('Light style: {0}', STYLE_LABELS[style]))
}
function cycleLightStyle() {
  setLightStyle(LIGHT_STYLES[(LIGHT_STYLES.indexOf(lightStyle()) + 1) % LIGHT_STYLES.length])
}

// LED level for the next note group. LEDs are linear while eyes are not, so
// "dim" has to be far below half to read as clearly dimmer than "now".
const NEXT_LEVEL = 0.30
const REST_LEVEL = 0.22
let nextPreviewAt = 0     // when a light setting last changed: restFrame() shows both styles for 2.5 s
// Scale a colour down without losing its hue: RGB565 drops anything under 8,
// so non-zero channels keep at least one step.
function dimRgb(c, k) { return c.map((v) => (v === 0 ? 0 : Math.max(8, Math.round(v * k)))) }
// How bright the keys waiting for you breathe: ~1 Hz between 0.3 and 1, or steady.
function waitLevelAt(now) {
  if (settings.waitStyle === 'steady' || prefersReducedMotion()) return 1
  return 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(now / 160))
}
// progress rises from 0 to 1 as the next note gets closer. null keeps the glow steady.
function nextBrightness(now, progress) {
  const style = settings.nextStyle || 'glow'
  if (style === 'off') return 0
  if (prefersReducedMotion()) return NEXT_LEVEL
  if (style === 'pulse') return NEXT_LEVEL + 0.15 * Math.sin((now / 1000) * 2 * Math.PI * 0.55)
  if (style === 'buildup' && progress != null) return 0.08 + 0.52 * progress ** 2
  return NEXT_LEVEL
}
function nextLevelAt(n, snap, now) {
  let progress = null
  if (!snap.waiting && snap.position != null && snap.tempo > 0 && n && n.start != null) {
    const span = 1.5 * 60 / snap.tempo
    progress = 1 - Math.min(1, timeUntil(n, snap) / span)
  }
  return nextBrightness(now, progress)
}
function stageRgb(pitch) {
  const h = (((pitch % 12) + 12) % 12) / 12
  const k = (n) => (n + h * 12) % 12
  const f = (n) => 0.5 - 0.5 * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}
const userRgb = () => hexToRgb(/^#[0-9a-f]{6}$/i.test(settings.userColor || '') ? settings.userColor : DEFAULTS.userColor)
// Colour of a song note on the keys.
function noteRgb(n, style = lightStyle()) {
  if (style === 'Piano') return [255, 255, 255]
  if (style === 'Stage') return stageRgb(n.pitch)
  if (style === 'User') return userRgb()
  return hexToRgb(n.hand === 'left' ? COLORS.hand.left : COLORS.hand.right)
}
// Colour of a key you press (key index i on the 24-key row).
function pressRgb(pitch, i, style = lightStyle()) {
  if (style === 'Pro') return hexToRgb(i < lightKeys() / 2 ? COLORS.hand.left : COLORS.hand.right)
  return noteRgb({ pitch }, style)
}
// What a key shows when nothing is happening on it (key index i on the row).
function restRgb(pitch, i, style = lightStyle()) {
  const pc = ((pitch % 12) + 12) % 12
  if (style === 'Stage') return dimRgb(stageRgb(pitch), REST_LEVEL)
  if (pc !== 0 || style === 'Piano') return [0, 0, 0]
  return dimRgb(pressRgb(pitch, i, style), REST_LEVEL)
}
const quizHintRgb = () => quiz?.course ? dimRgb(userRgb(), REST_LEVEL) : userRgb()
const brighter = (a, b) => a.map((v, c) => Math.max(v, b[c]))
// Keys you are playing, on top of `frame`: full light while held, fading out over
// a quarter second after you let go.
function drawPlayedKeys(frame, base, level = 1) {
  const now = performance.now()
  for (let i = 0; i < frame.length; i++) {
    const pitch = base + i
    if (held.has(pitch)) { frame[i] = dimRgb(pressRgb(pitch, i), level); continue }
    const t = letGoAt.get(pitch)
    if (t == null) continue
    const k = 1 - (now - t) / 250
    if (k <= 0) { letGoAt.delete(pitch); continue }
    frame[i] = brighter(frame[i], dimRgb(pressRgb(pitch, i), level * k))
  }
}
// A new style sweeps across the keys once (about half a second).
function drawStylePreview(frame, base) {
  const t = (performance.now() - stylePreviewAt) / 520
  if (t < 0 || t > 1) return
  for (let i = 0; i < frame.length; i++) {
    const k = Math.max(0, 1 - Math.abs(t * (frame.length + 6) - 3 - i) / 3)
    if (k > 0) frame[i] = brighter(frame[i], dimRgb(pressRgb(base + i, i), k))
  }
}
// Moving the keys an octave (shiftOctave) sends a light along them the same way: a
// bright head with a five-key tail, about half a second end to end.
let octaveSweepAt = 0
let octaveSweepDir = 0
function drawOctaveSweep(frame, base) {
  const t = (performance.now() - octaveSweepAt) / 480
  if (!octaveSweepDir || t < 0 || t > 1) return
  const head = t * (frame.length + 7) - 3
  for (let i = 0; i < frame.length; i++) {
    const d = head - (octaveSweepDir > 0 ? i : frame.length - 1 - i)     // how far behind the head this key is
    const k = d < 0 ? Math.max(0, 1 + d) : Math.max(0, 1 - d / 5)
    if (k > 0) frame[i] = brighter(frame[i], dimRgb(pressRgb(base + i, i), k))
  }
}
// The setup's "Set key range" pulses the end key to press next (key 0, then key 23)
function drawSetupGuide(frame, base) {
  if (!setup.open || !setup.ranging || setup.rangeDone || !midiInput) return
  const i = setup.lowKey == null ? 0 : frame.length - 1
  const k = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(performance.now() / 160))
  frame[i] = brighter(frame[i], dimRgb(pressRgb(base + i, i), k))
}
// Keys away from a song (home, library, settings): the style's resting look plus
// whatever you play.
function restFrame() {
  const base = kbBase()
  if (handGuideRun) {   // hand placement: only the guide's keys and the ones you play
    const dark = Array.from({ length: lightKeys() }, () => [0, 0, 0])
    drawPlayedKeys(dark, base, 0.4)
    drawHandGuide(dark, base)
    return dark
  }
  if (screen === 'quiz') {
    const frame = Array.from({ length: lightKeys() }, () => [0, 0, 0])
    for (const pitch of quizHintPitches()) if (pitch >= base && pitch < base + frame.length) frame[pitch - base] = quizHintRgb()
    drawPlayedKeys(frame, base)
    return frame
  }
  const frame = Array.from({ length: lightKeys() }, (_, i) => restRgb(base + i, i))
  // the frame holds lightKeys() keys, fewer than a PartyKeys 36 or a 49 has: a hole past its end would break drawPlayedKeys
  for (const pitch of jamLitPitches()) if (pitch < base + frame.length) frame[pitch - base] = userRgb()
  drawPlayedKeys(frame, base)
  drawStylePreview(frame, base)
  drawOctaveSweep(frame, base)
  drawSetupGuide(frame, base)
  drawNextPreview(frame)
  return frame
}

// Settings preview: for 2.5 s after either light setting changes, two keys near the middle of
// the visible row show it: a "now" key in the wait style and a "next" key (two semitones up) in the next style.
function drawNextPreview(frame) {
  const now = performance.now(), age = now - nextPreviewAt
  if (!nextPreviewAt || age < 0 || age > 2500) return
  const i = Math.floor(frame.length / 2)
  const rgb = hexToRgb(COLORS.hand.right)
  frame[i] = dimRgb(rgb, waitLevelAt(now))
  if (i + 2 >= frame.length) return
  const k = nextBrightness(now, (age % 1500) / 1500)
  if (k > 0) frame[i + 2] = dimRgb(rgb, k)
}

function buildKeyFrame(s) {
  const frame = Array.from({ length: lightKeys() }, () => [0, 0, 0])
  const now = performance.now()
  if (freeplay) {
    // Playground: the scale's keys glow faintly in the style's colour, the root brighter
    const scale = freeScalePcs()
    const base = kbBase()
    for (let i = 0; i < frame.length; i++) {
      const pitch = base + i
      const pc = ((pitch % 12) + 12) % 12
      if (pc === freeRoot) frame[i] = dimRgb(pressRgb(pitch, i), 0.45)
      else if (scale.includes(pc)) frame[i] = dimRgb(pressRgb(pitch, i), REST_LEVEL)
    }
    drawPlayedKeys(frame, base)
    drawStylePreview(frame, base)
    drawOctaveSweep(frame, base)
    return frame
  }
  if (!s || !s.song) return frame
  if (handGuideRun) { drawPlayedKeys(frame, s.windowStart, 0.3); drawHandGuide(frame, s.windowStart); return frame }   // "Place your hands"
  const snap = s.snapshot
  const mode = lightStyle()
  const ws = s.windowStart
  const put = (pitch, rgb) => { const i = pitch - ws; if (i >= 0 && i < frame.length) frame[i] = rgb }

  // count-in: show where the first notes are and pulse them on every beat
  const ac = audioContext()
  const ctxNow = ac ? ac.currentTime : 0
  if (s.countInUntil && s.countInUntil > ctxNow) {
    // on the beat of the running count-in, which follows the speed (tempo x rate)
    const beats = Math.max(1, player ? (player._countInRunBeats || player.countIn) : 4)
    const beat = (s.countInStart > 0 ? s.countInUntil - s.countInStart : s.countInSeconds) / beats
    const phase = beat > 0 ? (((ctxNow - s.countInStart) / beat) % 1 + 1) % 1 : 0
    const k = 0.2 + 0.8 * Math.pow(1 - phase, 3)
    for (const n of [...snap.activeNotes, ...snap.upcomingNotes]) put(n.pitch, dimRgb(noteRgb(n, mode), k))
    return frame
  }

  // keys you are playing that the song isn't asking for: a softer version of your light
  drawPlayedKeys(frame, ws, 0.3)
  drawOctaveSweep(frame, ws)
  // next group: dim in its hand colour (glow, slow pulse, build-up or off: see nextLevelAt)
  for (const n of snap.upcomingNotes) { const k = nextLevelAt(n, snap, now); if (k > 0) put(n.pitch, dimRgb(noteRgb(n, mode), k)) }
  // sounding now: full colour
  for (const n of snap.activeNotes) put(n.pitch, noteRgb(n, mode))
  // waiting for you: the keys to press breathe in their hand colour
  if (snap.waiting) {
    const pulse = waitLevelAt(now)
    for (const n of snap.waitNotes || []) if (snap.needPitches.has(n.pitch)) put(n.pitch, dimRgb(noteRgb(n, mode), pulse))
  }
  // judgement flashes win over everything
  for (const [pitch, fb] of feedback) {
    if (!pitch || fb.until <= now || !fb.kind || !COLORS.scoring[fb.kind]) continue
    if (fb.kind === 'missed') {
      const on = Math.floor(now / 120) % 2 === 0
      put(pitch, on ? hexToRgb(COLORS.scoring.missed) : [0, 0, 0])
    } else put(pitch, hexToRgb(COLORS.scoring[fb.kind]))
  }
  return frame
}

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

/* ============================== render loop ============================== */
// ---------- the light stage ----------
// An iPad 5 (A9, two cores, iOS 16) crackled inside songs only (TestFlight, December 2026): drawing the full-screen
// stage at 2x every frame left the audio too little of the processor. So on a phone or tablet the song stage watches
// itself: when 60 frames of a running or waiting song average more than 8 ms of drawing, or come more than 26 ms
// apart (a 90 Hz screen held to 60 frames a second gives one every 22 ms), it draws at 1x (a quarter of the pixels) with Lite effects and unblurred key shadows; still that slow at 1x,
// it draws 30 frames a second (the song clock, its audio, scoring and the lights still run every frame).
// Slow drawing is remembered on this device; slow frames alone are not, and in Low Power Mode (30 fps for every app) they never count.
// Settings › Visual effects: Lite gives the light stage too, and Full turns the watch off.
function stageLite() { return STAGE_WATCHED && settings.fx !== 'full' && (stageLevel > 0 || settings.fx === 'lite') }
function stageThirty() { return stageLite() && stageLevel >= 2 && !isRecording() }
function resetStageWatch(warm = 0) {
  Object.assign(stageWatch, { warm, frames: 0, draw: 0, gap: 0, gaps: 0 })
  if (!warm) stageWatch.lastTs = 0
}
function setStageLevel(level, remember) {
  stageLevel = level
  if (remember) { try { if (level) localStorage.setItem(STAGE_LITE_KEY, String(level)); else localStorage.removeItem(STAGE_LITE_KEY) } catch (_e) {} }
  stageResizePending = true
  if (stageLite()) document.documentElement.classList.add('fx-lite')
  const pick = $('fxMode')
  if (pick && !settings.fx) pick.value = stageLite() || IS_ANDROID ? 'lite' : 'full'   // so picking Full fires and turns it off
}
// ts: this frame's time; drawMs: the stage's drawing time, null when it was not drawn; running: the song plays or waits
function noteStageFrame(ts, drawMs, running) {
  const w = stageWatch
  // a take keeps the stage's size, so its frames say nothing about the stage it would get
  if (!STAGE_WATCHED || settings.fx === 'full' || stageLevel >= 2 || document.hidden || !running || drawMs == null || isRecording()) { resetStageWatch(); return }
  const gap = w.lastTs ? ts - w.lastTs : 0
  w.lastTs = ts
  if (w.warm < STAGE_WARMUP) { w.warm++; return }
  if (gap > 0 && gap < 100 && !globalThis.__keylightLowPower) { w.gap += gap; w.gaps++ }   // Low Power Mode's 30 fps frames are not counted      // a longer gap is a pause or a system stall, not the stage
  w.draw += drawMs
  if (++w.frames < STAGE_FRAMES) return
  const draw = w.draw / w.frames, every = w.gaps ? w.gap / w.gaps : 0
  resetStageWatch(STAGE_WARMUP)
  const slowDraw = draw > STAGE_SLOW_DRAW_MS
  if (!slowDraw && every <= STAGE_SLOW_GAP_MS) return
  if (!slowDraw && globalThis.__keylightLowPower) return     // Low Power Mode holds every app to 30 fps: frames far apart say nothing (WebViewController.pushLowPower)
  if (!slowDraw && (stageLevel >= 1 || settings.fx === 'lite')) return     // frames far apart with quick drawing (a busy device): 1x is enough, 30 fps would change nothing
  const next = Math.max(stageLevel, settings.fx === 'lite' ? 1 : 0) + 1
  console.log('STAGE slow: ' + draw.toFixed(1) + 'ms drawing, a frame every ' + every.toFixed(1) + 'ms at ' + stageDpr + 'x: ' +
    (next >= 2 ? 'now 30 frames a second' : 'now drawn at 1x with Lite effects') + (slowDraw ? ' (remembered)' : ' (this session)'))
  setStageLevel(Math.min(2, next), slowDraw)
  resetStageWatch()
}

function resize() {
  const wrap = canvas.parentElement
  const dpr = stageLite() ? Math.min(1, window.devicePixelRatio || 1) : window.devicePixelRatio || 1
  const w = Math.max(1, Math.trunc(wrap.clientWidth * dpr)), h = Math.max(1, Math.trunc(wrap.clientHeight * dpr))
  // a take's picture can't change size part way (the file would break): while one
  // records, the stage keeps its size and is shown scaled to fit; it fills the window
  // again when the take ends (syncRecPill)
  const locked = isRecording() && (w !== canvas.width || h !== canvas.height)
  canvas.classList.toggle('take-locked', locked)
  if (!$('sheetStrip').classList.contains('hidden')) sheet.place()
  if (locked || (w === canvas.width && h === canvas.height && dpr === stageDpr)) return
  canvas.width = w
  canvas.height = h
  stageDpr = dpr
  pillTop.at = -1e9    // rotation can move the scale selectors onto a second row
  lastStageDraw = 0     // the resize cleared the canvas: the light stage's 30 fps draws this frame
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0)
}

// Send a key frame only when it changed (the daemon is ACK-gated anyway).
function sendKeys(frame) {
  if (!framesDrive() || frame.join('|') === lightSink.lastSig()) return
  lightSink.send(frame)
}

// Away from a song the only keys lit by note are the ones you hold and a note game's hint.
function idleNoteLights() {
  updatePartyLights(null)     // a key-light keyboard: quiz hints, jam and the hand guide only (never held keys)
  if (framesDrive()) return
  const desired = new Map()
  if (hasNoteLightPort() && handGuideRun) { addHandGuideNoteLights(desired); addHeldNoteLights(desired) }
  else if (hasNoteLightPort()) {
    for (const pitch of quizHintPitches()) {
      const colour = noteLightColour(quizHintRgb())
      desired.set(pitch, quiz.course ? asNext(colour) : colour)
    }
    for (const pitch of jamLitPitches()) desired.set(pitch, noteLightColour(userRgb()))
    addHeldNoteLights(desired)
  }
  updateNoteLights(desired)
}

function freeplayScene(chordAlpha) {
  const notice = $('status')
  const visible = notice?.classList.contains('show')
  return {
    position: 0, notes: [], activeNotes: [], upcomingNotes: [],
    view: settings.view, noteLabels: 'off', windowStart: kbBase(),
    waiting: false, needPitches: new Set(), playing: false,
    countInUntil: 0, countInSeconds: 0, tempo: 120, now: performance.now() / 1000,
    handFilter: 'both', loop: {}, held: fpDemo ? new Set([...held, ...fpDemo]) : held, feedback,
    scale: freeScalePcs(), scaleRoot: freeRoot, chordName: fpChord.name, chordSymbol: fpChord.symbol, chordAlpha,
    noticeVisible: visible, hudTop: waitPillTop(visible ? notice : null),
    sustain: sustainDown(), heldVel: noteVel
  }
}

// A window nobody can see (minimized, or hidden by the system) with nothing running draws 4
// frames a second instead of 60 or more. backgroundThrottling is off (main.js) so a song keeps
// time behind other windows, which also left an idle hidden window redrawing at full rate for
// hours (a Windows tester saw gigabytes of I/O between Keylight's processes).
const IDLE_HIDDEN_FRAME_MS = 250
function framesNeeded() {
  if (!document.hidden || tvOn() || isRecording() || !!songRecording || !!handGuideRun) return true
  if (held.size || performance.now() - lastKeyAt < 2000) return true   // keys being played, and their lights fading
  if (screen === 'play') return freeplay || !!player?.active || !!player?.armed
  if (screen === 'quiz') return !!quiz && !quiz.over
  return screen === 'jam' || screen === 'exercise' || (!!practiceUi && practiceUi.metronomeRunning())
}
let idleFrameTimer = null
function frame(ts) {
  if (framesNeeded()) requestAnimationFrame(frame)
  else idleFrameTimer = setTimeout(() => { idleFrameTimer = null; requestAnimationFrame(frame) }, IDLE_HIDDEN_FRAME_MS)
  if (tracker) tracker.active = screen === 'settings' || screen === 'play'
  syncOwnColours()
  if (screen === 'settings') drawCamera($('camSetupCanvas'))
  if (screen === 'quiz') updateQuiz()
  if (screen !== 'play' || freeplay) { idleNoteLights(); updateMidiLights(null); tvTick() }   // generic MIDI key lights: quiz hints and Jam only, dark everywhere else
  if (screen !== 'play') {
    if (performance.now() > ledOverrideUntil) sendKeys(restFrame())
    return
  }
  // at most 60 frames a second (a 120 Hz screen draws every other frame). The 3 ms of
  // slack keeps every frame of a 60 Hz display, whose frames come 14.6-18.7 ms apart: the
  // plain test skipped about a third of them, so the notes juddered at ~38 fps. The key
  // lights cannot be flooded by this: daemon.js sends only the newest frame, once blocksd
  // has taken the last one.
  if (ts - lastFrame < 1000 / 60 - 3) return
  lastFrame = ts
  if (stageResizePending) { stageResizePending = false; resize() }

  // the ratio the stage was sized for, not the window's: they differ while a take keeps
  // the stage's size after the window's ratio changed (a zoom, another screen)
  const W = canvas.width / stageDpr, H = canvas.height / stageDpr

  if (freeplay) {
    const chordAlpha = updateFreeplayChord(performance.now())
    let fpGeo = null
    try { fpGeo = drawScene(ctx2d, W, H, freeplayScene(chordAlpha)) } catch (e) { if (!drawErrorLogged) { drawErrorLogged = true; console.log('RENDER ERROR (freeplay) ' + (e && e.message)) } }
    keyboardGeometry = fpGeo
    if ((airSource?.selected() || cameraOn()) && fpGeo) {
      drawFingerBadges(ctx2d, fpGeo, fingerHover(fpGeo))
      if (cameraOn() && !airSource?.selected() && !$('camPip').classList.contains('hidden')) drawCamera($('camPipCanvas'))
    }
    takeFrameDrawn()
    if (performance.now() > ledOverrideUntil) sendKeys(buildKeyFrame(null))
    return
  }
  if (!player || !song) return

  const snap = player.tick()
  announceWaitNotes(snap)
  tvTick()
  player.snapshot.activeNotes = snap.activeNotes
  player.snapshot.upcomingNotes = snap.upcomingNotes

  const guideScene = songGuideScene()   // "Place your hands": the drawn keys show the same cues as the lit ones
  // the light stage's 30 frames a second, by the clock (a screen already held to 30 by Low Power Mode keeps all of
  // them): a frame in between skips the drawing and the progress bar below
  const drawNow = !stageThirty() || ts - lastStageDraw >= 1000 / 30 - 3
  if (drawNow) lastStageDraw = ts
  let drawMs = null
  if (drawNow && !$('screen-play').classList.contains('sheet-only') && !tvHidesNotes()) try {   // a TV shows the notes; the phone shows only the remote
  const drawStart = performance.now()
  const geo = drawScene(ctx2d, W, H, {
    position: snap.position,
    notes: player.speedNotes,
    activeNotes: guideScene ? [] : snap.activeNotes,
    upcomingNotes: guideScene ? guideScene.placed : snap.upcomingNotes,
    view: settings.view,
    noteLabels: settings.labels,
    windowStart: snap.windowStart,
    waiting: guideScene ? true : snap.waiting,
    needPitches: guideScene ? guideScene.need : snap.needPitches,
    playing: snap.playing,
    countInStart: snap.countInStart,
    countInUntil: snap.countInUntil,
    countInSeconds: snap.countInSeconds,
    countIn: player._countInRunBeats || player.countIn,   // the running count-in's own length (a bar when the meter is known)
    tempo: snap.tempo,
    now: snap.now,
    handFilter: snap.handFilter,
    loop: snap.loop,
    held,
    waitNotes: guideScene ? guideScene.waitNotes : snap.waitNotes,
    // the drawn "Your turn" pill: not over the hand guide card or beside the armed-start pill, and below the floating top bar
    waitPill: !guideScene && !waitArmed(),
    hudTop: snap.waiting && !guideScene ? waitPillTop() : 0,
    feedback,
    backdrop: backdropImg,
    lite: stageLite()
  })
  drawMs = performance.now() - drawStart
  keyboardGeometry = geo
  if (airSource?.selected() || cameraOn()) {
    drawFingerBadges(ctx2d, geo, fingerHover(geo))
    if (cameraOn() && !airSource?.selected() && !$('camPip').classList.contains('hidden')) drawCamera($('camPipCanvas'))
  }
  } catch (e) {
    if (!drawErrorLogged) { drawErrorLogged = true; console.log('RENDER ERROR ' + (e && e.message)) }
  }
  if (drawNow) takeFrameDrawn()   // the first frame of a take: recorder.js lines its sound up with it
  noteStageFrame(ts, drawMs, snap.playing || snap.waiting)

  pumpAudio()
  syncRecording()
  updateLyrics(snap.position)
  updateSheet(snap)

  // lights
  updatePartyLights(snap)     // a key-light keyboard: paused is dark, playing lights the notes to play
  updateMidiLights(snap)      // generic MIDI key lights on their own output
  if (!framesDrive()) {
    const desired = new Map()
    if (hasNoteLightPort() && handGuideRun) { addHandGuideNoteLights(desired); addHeldNoteLights(desired) }
    else if (hasNoteLightPort()) {
      const style = lightStyle()
      for (const n of snap.activeNotes) desired.set(n.pitch, noteLightColour(noteRgb(n, style)))
      for (const n of snap.upcomingNotes) if (!desired.has(n.pitch)) desired.set(n.pitch, asNext(noteLightColour(nextNoteColour(n, style))))
      if (snap.waiting) for (const n of snap.waitNotes || []) if (snap.needPitches.has(n.pitch)) desired.set(n.pitch, noteLightColour(noteRgb(n, style)))
      addHeldNoteLights(desired)
    }
    updateNoteLights(desired)
  }
  if (performance.now() > ledOverrideUntil) {
    sendKeys(buildKeyFrame({
      snapshot: snap,
      windowStart: snap.windowStart,
      countInStart: snap.countInStart,
      countInUntil: snap.countInUntil,
      countInSeconds: snap.countInSeconds,
      song
    }))
  }

  // HUD
  if (!drawNow) return
  const secFrom = player.sectionStart || 0
  const secLen = Math.max(0.001, player.end - secFrom)
  const pct = Math.max(0, Math.min(1, (snap.position - secFrom) / secLen))
  $('progressFill').style.width = (pct * 100).toFixed(2) + '%'
  const progress = $('progress'), percent = String(Math.round(pct * 100))
  if (progress.getAttribute('aria-valuenow') !== percent) progress.setAttribute('aria-valuenow', percent)
  const loop = (loopPanel && snap.loop?.on && loopPanel.loop() ? { ...loopPanel.loop(), on: true } : snap.loop) || {}   // while an end is dragged, where it is now
  const region = $('loopRegion'), mA = $('loopMarkerA'), mB = $('loopMarkerB')
  const at = (t) => Math.max(0, Math.min(100, ((t - secFrom) / secLen) * 100))
  if (loop.on && loop.a != null && loop.b != null && song.duration) {
    region.style.display = 'block'
    region.style.left = at(loop.a) + '%'
    region.style.width = (at(loop.b) - at(loop.a)) + '%'
    mA.style.display = mB.style.display = 'block'
    for (const [m, t] of [[mA, loop.a], [mB, loop.b]]) { m.style.left = at(t) + '%'; m.style.setProperty('--at', at(t).toFixed(2)) }
  } else { region.style.display = mA.style.display = mB.style.display = 'none' }
  if (playerHud && (hudBars.song !== song || hudBars.from !== secFrom || hudBars.end !== player.end)) {
    hudBars = { song, from: secFrom, end: player.end, spans: barSpans(beatGrid(song), { from: secFrom, end: player.end }), at: -2 }
    playerHud.setBars(hudBars.spans)
  }
  const barNow = spanAt(hudBars.spans, snap.position)
  if (barNow !== hudBars.at) {
    hudBars.at = barNow
    playerHud?.setBar(barNow)
    setText($('barLabel'), whereText(hudBars.spans, barNow))
  }
  const fmt = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
  const clockNow = fmt(Math.max(0, snap.position - secFrom))
  setText($('timeLabel'), clockNow + ' / ' + fmt(secLen))
  if (progress.dataset.at !== percent + barNow) {      // spoken when the slider moves a step, not every frame
    progress.dataset.at = percent + barNow
    progress.setAttribute('aria-valuetext', (barNow >= 0 ? whereText(hudBars.spans, barNow) + ', ' : '') + tr('{0} of {1}', clockNow, fmt(secLen)))
  }
  setPlayIcon(snap.playing || snap.waiting)
  syncStartCues()
  $('playhead').style.left = (pct * 100).toFixed(2) + '%'
  if (player.mode === 'WATCH') setText($('scoreHud'), tr('Watching'))
  else if (player.score) {
    const s = summarize(player.score, player.mode)
    const total = player.score.total, all = player.song.notes.length
    // The title counts both hands. The score covers only this section, the
    // selected hand and notes inside the player's keyboard range.
    const count = total < all ? tr('{0} of {1} to play', total, all) : countText(total, '{0} note', '{0} notes')
    setText($('scoreHud'), player.score.hits + s.missed + s.skipped ? tr('{0}%{1}{2} hit', Math.round(s.overallAccuracy * 100), dot(), s.totalNotesHit) : count)
  }
}

// Queue upcoming song audio on the audio clock. Called from the render loop and
// from a timer, so playback keeps going even when frames are slow.
function pumpAudio() {
  if (freeplay || !player || !song) return
  const ac = audioContext()
  if (!ac) return
  const recording = hasRecording()
  scheduler.pump(player, { ctx: ac, accompany: settings.accompany !== false && !recording, watchSynth: !recording, band: settings.band && !recording ? bandEvents : null })
}

/* ============================== misc UI ============================== */
let toastTimer = null
function status(msg, action, cue) {
  const el = $('status')
  if (!el || !msg) return
  // the Results sheet is modal: the player's "Ready..." cue would sit on top of its stars; other notices still show
  const ready = cue === 'ready'
  if ((ready || cue === 'audio-ready') && !$('results')?.classList.contains('hidden')) return
  if ((ready || cue === 'speed' || cue === 'wait') && el.classList.contains('show') && el.classList.contains('has-action')) return
  el.classList.toggle('ready-cue', ready)
  el.classList.toggle('speed-cue', cue === 'speed')
  el.classList.toggle('wait-cue', cue === 'wait')
  el.textContent = msg
  el.classList.toggle('has-action', !!action)
  if (action) {
    const b = document.createElement('button')
    b.className = 'toast-action'
    b.textContent = action.label
    b.onclick = () => { el.classList.remove('show'); action.run() }
    el.append(b)
  }
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 7000 : 2600)
}

// Cancel is the default for confirmations. A failed read can be retried
// with Return, and navigation cancels that prompt along with its request.
function askConfirm(title, text, ok = tr('OK'), danger = true, retrySignal) {
  const dlg = $('confirmDialog')
  if (!retrySignal) songRequests.cancel()
  if (retrySignal?.aborted) return Promise.resolve(false)
  if (dlg.open) {
    if (retrySignal) status(text)
    return Promise.resolve(false)
  }
  const back = document.activeElement
  $('confirmTitle').textContent = title
  $('confirmText').textContent = text
  if (danger) haptic('warning')
  const okBtn = $('confirmOk')
  const cancel = $('confirmCancel')
  cancel.className = danger ? 'primary' : 'ghost'
  okBtn.textContent = ok
  okBtn.className = danger ? 'ghost danger' : 'primary'
  return new Promise((resolve) => {
    // close() queues a later event. Settle this request synchronously so a
    // replacement prompt cannot consume that event and lose its OK action.
    const finish = (yes) => {
      dlg.removeEventListener('close', closed)
      retrySignal?.removeEventListener('abort', abort)
      okBtn.onclick = cancel.onclick = null
      if (dlg.open) dlg.close()
      if (!retrySignal?.aborted && !document.querySelector('dialog[open]')) {
        if (back?.isConnected && back.getClientRects().length) back.focus({ preventScroll: true })
        else restoreScreenFocus({ screen }, false, true)
      }
      resolve(yes && !retrySignal?.aborted)
    }
    const abort = () => finish(false)
    const closed = () => { if (!dlg.open) finish(false) }
    okBtn.onclick = () => finish(true)
    cancel.onclick = abort
    retrySignal?.addEventListener('abort', abort, { once: true })
    dlg.addEventListener('close', closed)
    dlg.showModal()
    ;(retrySignal ? okBtn : cancel).focus()
  })
}

// What to try when no keyboard shows up
function noKeyboardNextStep() {
  return IS_WIN ? tr('Close other apps that use the keyboard, then unplug it and plug it back in.')
    : IS_IOS ? tr('You can also tap the keys on the screen to play.')
    : tr('Try another cable or USB port, then replug it.')
}
function supportDeviceAction() { return deviceSupport ? { label: tr('Support my device'), run: () => deviceSupport.open(0) } : undefined }   // every platform: on iPhone/iPad it emails or shares the report
function keyboardSettingsAction() { return { label: tr('Keyboard settings'), run: () => jumpSettings('setKeyboard', true) } }
let paintJump = null, jumpLock = '', jumpLockTill = 0   // the chip you clicked stays lit until you scroll yourself
function jumpSettings(id, open) {
  if (open && screen !== 'settings') showScreen('settings')
  const card = $(id)
  if (!card) return
  const fold = card.closest('details')   // a section inside a collapsed group (Advanced) opens first
  if (fold && !fold.open) fold.open = true
  jumpLock = id; jumpLockTill = performance.now() + 1200   // the smooth scroll's own events don't count
  if (paintJump) paintJump()
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches
  card.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
  const h = card.querySelector('h3')
  if (h) h.focus({ preventScroll: true })
}

// Range sliders show a mint fill up to their value (the --pct custom property feeds glass.css)
function paintRange(r) {
  const mn = +r.min || 0, mx = +r.max || 100
  r.style.setProperty('--pct', ((r.value - mn) / ((mx - mn) || 1) * 100) + '%')
  // the value shown next to the slider, and read out by screen readers
  const out = r.parentElement && r.parentElement.querySelector('output[data-unit]')
  if (out) {
    const text = out.dataset.unit === 'pct255' ? Math.round(r.value / 255 * 100) + '%' : r.value + '%'
    if (out.textContent !== text) out.textContent = text
    r.setAttribute('aria-valuetext', text)
  }
}
document.addEventListener('input', (e) => { if (e.target && e.target.type === 'range') paintRange(e.target) }, true)
new MutationObserver(() => { for (const r of document.querySelectorAll('input[type="range"]')) paintRange(r) })
  .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['value', 'min', 'max'] })
const paintRanges = () => { for (const r of document.querySelectorAll('input[type="range"]')) paintRange(r) }
if (document.readyState === 'complete') paintRanges()
else window.addEventListener('load', paintRanges)
setInterval(() => { if (screen === 'settings') for (const r of document.querySelectorAll('#screen-settings input[type="range"]')) paintRange(r) }, 700)

// The jump chip for the card being read lights up as Settings scrolls
if ($('screen-settings') && $('settingsJump')) {
  const order = ['setLanguage', 'setKeyboard', 'setSound', 'setLights', 'setPlaying', 'setPractice', 'setDisplay', 'setCamera', 'setProgress', 'setAdvanced', 'setExperimental', 'airCard']
  const chipFor = id => id === 'airCard' ? 'setExperimental' : id
  let queued = false, jumpRestOff = null
  const paint = () => {
    queued = false
    const sc = $('screen-settings')
    if (screen !== 'settings') return
    // desktop: the chips' fade layer shows only while they are stuck over scrolled content (studio.css); at rest they sit on the page
    // pinned = it has moved down through the content since the top of the page (its sticky offset depends on the width and on the
    // scroller's padding, so the place it rests at scrollTop 0 is measured rather than assumed)
    if (!IS_IOS) {
      const jump = $('settingsJump'), scTop = sc.getBoundingClientRect().top, off = jump.getBoundingClientRect().top - scTop + sc.scrollTop
      if (sc.scrollTop === 0) jumpRestOff = off
      else if (jumpRestOff == null) {   // opened already scrolled: measure where it sits unpinned, once
        const pos = jump.style.position
        jump.style.position = 'static'
        jumpRestOff = jump.getBoundingClientRect().top - scTop + sc.scrollTop
        jump.style.position = pos
      }
      jump.classList.toggle('stuck', sc.scrollTop > 0 && off > jumpRestOff + 1)
    }
    // the card read last: the one lowest above the line (cards side by side tie, the first in order wins)
    let active = order[0], best = -Infinity
    for (const id of order) { const el = $(id); if (!el?.getClientRects().length) continue; const top = el.getBoundingClientRect().top; if (top <= 190 && top > best) { best = top; active = id } }
    if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) active = order.filter((id) => $(id) && $(id).getClientRects().length).pop()
    if (jumpLock && performance.now() < jumpLockTill) active = jumpLock
    else jumpLock = ''
    for (const b of document.querySelectorAll('#settingsJump [data-jump]')) {
      const on = b.dataset.jump === chipFor(active)
      b.classList.toggle('on', on)
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current')
    }
  }
  paintJump = paint
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#nav, #openSettings')) setTimeout(paint, 60) })   // Lights is lit when Settings opens
  for (const ev of ['wheel', 'touchmove', 'keydown']) $('screen-settings').addEventListener(ev, () => { jumpLock = '' }, { passive: true })   // scrolling yourself ends the click's hold
  $('screen-settings').addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint) } }, { passive: true })
  window.addEventListener('resize', () => { jumpRestOff = null; if (!queued) { queued = true; requestAnimationFrame(paint) } })   // a new width moves the chips' resting place: measure again now
}

// A short synthetic recording (one sine note per half second) as a WAV File.
async function synthTestRecording(name, tune) {
  const sr = 44100, dur = Math.max(2, tune.length * 0.5 + 0.5)
  const off = new OfflineAudioContext(1, Math.round(sr * dur), sr)
  tune.forEach((p, i) => {
    const o = off.createOscillator(); const g = off.createGain()
    o.frequency.value = 440 * Math.pow(2, (p - 69) / 12)
    const t = i * 0.5
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.01, t + 0.45)
    o.connect(g).connect(off.destination); o.start(t); o.stop(t + 0.48)
  })
  const buf = await off.startRendering()
  const pcm = buf.getChannelData(0)
  const wav = new DataView(new ArrayBuffer(44 + pcm.length * 2))
  const w = (o, str) => { for (let i = 0; i < str.length; i++) wav.setUint8(o + i, str.charCodeAt(i)) }
  w(0, 'RIFF'); wav.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true)
  wav.setUint32(24, sr, true); wav.setUint32(28, sr * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); w(36, 'data'); wav.setUint32(40, pcm.length * 2, true)
  for (let i = 0; i < pcm.length; i++) wav.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true)
  return new File([wav.buffer], name, { type: 'audio/wav' })
}

/* ============================== self test ============================== */
async function runSelfTest() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  // which page this is (scripts/selftest.js checks it against the system it runs on, so CI
  // shows the Windows page really ran on Windows) and whether Web MIDI with sysex opens.
  // The MIDI check runs with nokb too: it only lists the ports, never listens or sends,
  // and closes them again (a CI runner has none, so it expects 0 and 0 there).
  console.log(`SELFTEST platform isWin=${IS_WIN} reported=${(navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || 'unknown'} viewport=${innerWidth}x${innerHeight}`)
  try {
    const m = await Promise.race([navigator.requestMIDIAccess({ sysex: true }),
      new Promise((_r, reject) => setTimeout(() => reject(new Error('no answer in 10 s')), 10000))])
    const ports = [...m.inputs.values(), ...m.outputs.values()]
    if (!m.sysexEnabled) throw new Error('SysEx was not enabled')
    console.log(`SELFTEST midi access ok sysex=${m.sysexEnabled} inputs=${m.inputs.size} outputs=${m.outputs.size}`)
    for (const port of ports) port.close().catch(() => {})
  } catch (e) {
    const platform = navigator.userAgentData?.platform || navigator.platform
    const unavailable = /Linux/i.test(platform) && e?.name === 'InvalidStateError' && e.message === 'Platform dependent initialization failed.'
    console.log(`SELFTEST midi access ${unavailable ? 'SKIP Linux MIDI backend unavailable:' : 'FAIL'} ${e}`)
  }
  try {
    const res = await fetch('songs/twinkle.xml')
    song = await loadSongFile({ name: 'twinkle.xml', text: () => res.text() })
    song.title = 'Twinkle Twinkle Little Star'
    showScreen('play')
    console.log(`SELFTEST song notes=${song.notes.length} dur=${song.duration.toFixed(2)}`)

    // A) wait mode: engage, resume, advance to the next group
    const p1 = new Player({ getCtx: audioContext })
    p1.load(song); p1.setCountIn(0); p1.setMode('PRACTISE'); p1.play()
    await sleep(90)
    let s1 = p1.tick()
    console.log(`SELFTEST wait engaged=${s1.waiting} need=[${[...s1.needPitches]}]`)
    for (const n of (p1._groups[0] ? p1._groups[0].notes : [])) p1.noteOn(n.pitch)
    await sleep(80)
    let s2 = p1.tick()
    console.log(`SELFTEST wait resumed=${!s2.waiting && s2.playing} pos=${s2.position.toFixed(2)}`)
    await sleep(750)
    let s3 = p1.tick()
    console.log(`SELFTEST next wait=${s3.waiting} need=[${[...s3.needPitches]}] pos=${s3.position.toFixed(2)}`)
    p1.pause()

    // B) scoring: exact-time hits
    const p2 = new Player({ getCtx: audioContext })
    p2.load(song); p2.setMode('PLAY')
    p2.setCountIn(0); if (!p2.active) p2.play()
    for (const n of song.notes.slice(0, 6)) { p2.seek(n.start); p2.noteOn(n.pitch) }
    p2.pause()
    const sum = summarize(p2.score)
    console.log(`SELFTEST score hits=${sum.totalNotesHit} perfect=${sum.perfect} good=${sum.good} missed=${sum.missed} stars=${sum.starRating}`)

    // C) loop: jump back at the end marker
    const p3 = new Player({ getCtx: audioContext })
    p3.load(song); p3.setMode('PLAY'); p3.setRate(1)
    p3.setLoop(0.5, 1.5, true); p3.seek(1.4); p3.play()
    await sleep(320)
    const s4 = p3.tick()
    console.log(`SELFTEST loop pos=${s4.position.toFixed(2)} (expect <=1.5)`)

    // D) count-in
    const p4 = new Player({ getCtx: audioContext })
    p4.load(song); p4.setCountIn(4); p4.play()
    const s5 = p4.tick()
    console.log(`SELFTEST countIn seconds=${s5.countInSeconds.toFixed(2)} pos=${s5.position.toFixed(2)}`)
    p4.pause()

    // E) results overlay
    showResults(sum)
    console.log('SELFTEST results visible=' + !$('results').classList.contains('hidden') + ' stars=' + sum.starRating)
    hideResults()

    // F) watch mode has no scoring
    const p5 = new Player({ getCtx: audioContext })
    p5.load(song); p5.setMode('WATCH'); p5.play()
    await sleep(60); const s6 = p5.tick()
    console.log(`SELFTEST watch mode=${s6.mode} score=${s6.summary === null ? 'none' : 'present'} pos=${s6.position.toFixed(2)}`)
    p5.pause()

    // G) ceremony + practice time recording
    celebrate(sum?.starRating || 4)
    recordPractice(90)
    refreshProgressUI()
    console.log('SELFTEST streak=' + store.get('lumi.streak.count', 0) + ' playedToday=' + ($('playedToday') ? $('playedToday').textContent : 'n/a'))

    // H) toolbox exercise + rating persistence
    tb.type = 'scale'; tb.tonic = 0; tb.hand = 'both'
    exerciseMeta = { type: tb.type, tonic: tb.tonic, hand: tb.hand }
    const exSong = makeExerciseSong()
    const p6 = new Player({ getCtx: audioContext })
    p6.load(exSong); p6.setMode('PLAY')
    p6.setCountIn(0); if (!p6.active) p6.play()
    for (const n of exSong.notes.slice(0, 4)) { p6.seek(n.start); p6.noteOn(n.pitch) }
    p6.pause()
    onFinish(summarize(p6.score))
    console.log('SELFTEST exercise notes=' + exSong.notes.length + ' stars stored=' + store.get(exerciseKey(), 0) + ' key=' + exerciseKey())
    exerciseMeta = null
    hideResults()

    // I) lessons: run a challenge step, store stars, unlock next lesson
    const lockedBefore = lessonUnlocked(1)
    await startLessonStep(LESSONS[0], 'PLAY')
    if (player) {
      player.setCountIn(0); if (!player.active) player.play()
    for (const n of song.notes.slice(0, 5)) { player.seek(n.start); player.noteOn(n.pitch) }
    player.pause()
      console.log('SELFTEST lesson debug hits=' + player.score.hits + ' mode=' + player.mode + ' meta=' + JSON.stringify(lessonMeta))
      onFinish(summarize(player.score))
      console.log('SELFTEST lesson stored=' + JSON.stringify(store.get(lessonStepKey(lessonMeta ? lessonMeta.id : 'x', lessonMeta ? lessonMeta.step : 'x'), -1)))
      hideResults()
    }
    console.log(`SELFTEST lesson step stars=${lessonStepStars(LESSONS[0].id, 'PLAY')} nextLockedBefore=${lockedBefore} nextUnlocked=${lessonUnlocked(1)}`)
    lessonMeta = null

    // J) generated band + Tier-B fallback
    bandEvents = computeBand(song)
    console.log('SELFTEST band events=' + bandEvents.length + ' firstPitch=' + (bandEvents[0] ? bandEvents[0].pitch : 'none'))
    // K) audio scheduler: exact note times, repeated pitches re-struck, waits respected
    {
      initAudio()
      const ac = audioContext()
      if (ac.state === 'suspended') await ac.resume()
      console.log('SELFTEST audio state=' + ac.state + ' outputLatency=' + ((ac.outputLatency || ac.baseLatency || 0) * 1000).toFixed(1) + 'ms')
      const tw = await loadSongFile({ name: 'twinkle.xml', text: () => fetch('songs/twinkle.xml').then((r) => r.text()) })
      const rec = []
      const sink = { note: (pitch, vel, when, dur) => rec.push({ pitch, when, dur }), cancel: () => {}, click: () => {}, bass: () => {}, hat: () => {} }
      const sch = new SongScheduler(sink)
      const pw = new Player({ getCtx: audioContext })
      pw.load(tw); pw.setCountIn(0); pw.setMode('WATCH'); pw.play()
      for (let i = 0; i < 40; i++) { sch.pump(pw, { ctx: ac, accompany: true, band: null }); await sleep(25) }
      pw.pause()
      const expect = tw.notes.filter((n) => n.start < 0.9)
      let worst = 0
      for (const n of expect) {
        const hit = rec.find((r) => r.pitch === n.pitch && Math.abs((r.when - pw.timeAt(0)) - n.start) < 0.005)
        worst = Math.max(worst, hit ? Math.abs((hit.when - pw.timeAt(0)) - n.start) : 1)
      }
      const firstPitch = tw.notes[0].pitch
      const repeats = rec.filter((r) => r.pitch === firstPitch).length
      console.log(`SELFTEST scheduler notes=${rec.length} expected>=${expect.length} worstError=${(worst * 1000).toFixed(2)}ms repeatsOfFirstPitch=${repeats} (expect >=2)`)

      const rec2 = []
      const sch2 = new SongScheduler({ ...sink, note: (pitch, vel, when) => rec2.push({ pitch, when }) })
      const pp = new Player({ getCtx: audioContext })
      pp.load(tw); pp.setCountIn(0); pp.setMode('PRACTISE'); pp.setHandFilter('left'); pp.play()
      for (let i = 0; i < 20; i++) { pp.tick(); sch2.pump(pp, { ctx: ac, accompany: true, band: null }); await sleep(25) }
      console.log(`SELFTEST accompaniment (practise left hand, right hand auto) scheduled=${rec2.length} waiting=${pp.waiting}`)
      pp.pause()
    }
    // K2) a lesson section ends with a result instead of looping forever
    {
      const tw = await loadSongFile({ name: 'twinkle.xml', text: () => fetch('songs/twinkle.xml').then((r) => r.text()) })
      let finished = false
      const ps = new Player({ getCtx: audioContext, onFinish: () => { finished = true } })
      ps.load(tw); ps.setCountIn(0); ps.setMode('PLAY'); ps.setSection(0, 4)
      ps.seek(3.85); ps.play()
      for (let i = 0; i < 12 && !finished; i++) { await sleep(40); ps.tick() }
      console.log(`SELFTEST section finished=${finished} end=${ps.end} pos=${ps.position.toFixed(2)}`)
      // switching to Wait mid-song waits at the playhead, not back at 0:00
      const pw2 = new Player({ getCtx: audioContext })
      pw2.load(tw); pw2.setCountIn(0); pw2.setMode('PLAY'); pw2.seek(5); pw2.setMode('PRACTISE'); pw2.play()
      await sleep(60)
      const sw = pw2.tick()
      console.log(`SELFTEST practise-from-middle waiting=${sw.waiting} pos=${sw.position.toFixed(2)} (expect ~5, not 0)`)
      pw2.pause()
    }
    // N) importing a recording: synthesise one, transcribe it, save, reopen, delete
    {
      const ac = initAudio()
      const file = await synthTestRecording('Test Artist - Test Tune.wav', [60, 60, 67, 67, 69, 69, 67])
      const t0 = performance.now()
      const imp = await importFile(file, { ctx: ac, simplify: false, lookup: false })
      console.log(`SELFTEST import notes=${imp.notes.length} pitches=${imp.notes.slice(0, 7).map((n) => n.pitch).join(',')} (expect 60,60,67,67,69,69,67) title="${imp.title}" artist="${imp.artist}" tempo=${imp.tempo} in ${((performance.now() - t0) / 1000).toFixed(1)}s`)
      const rec = await saveImported(imp)
      const back = await getImported(rec.id)
      console.log(`SELFTEST import saved id=${rec.id} reopened notes=${back.notes.length} audio=${back.audio ? back.audio.size : 0}B`)
      await deleteImported(rec.id)
      console.log(`SELFTEST import deleted=${!(await getImported(rec.id))}`)
      const { fetchLyrics, fetchCover } = await import('./importer.js')
      const [ly, cv] = await Promise.all([fetchLyrics('Amazing Grace', '', null), fetchCover('Ode to Joy', 'Beethoven')])
      console.log(`SELFTEST lookup lyrics=${ly ? (ly.synced ? 'synced ' + ly.synced.length : 'plain') : 'none'} cover=${cv ? Math.round(cv.length / 1024) + 'KB' : 'none'}`)
    }
    // O) hand tracking model loads and runs (no camera needed)
    try {
      const probe = document.createElement('canvas')
      const gl = probe.getContext('webgl2')
      // only a Linux test box may lack WebGL 2; anywhere else that is a failure
      const linux = /Linux/i.test(navigator.userAgentData?.platform || navigator.platform || '')
      if (!gl) console.log(linux ? 'SELFTEST hands model SKIP WebGL 2 context unavailable' : 'SELFTEST hands FAIL WebGL 2 context unavailable')
      else {
        gl.getExtension('WEBGL_lose_context')?.loseContext()
        const { selfTestLandmarker } = await import('./handtrack.js')
        const t0 = performance.now()
        const n = await selfTestLandmarker()
        console.log(`SELFTEST hands model ok, hands on a blank picture=${n} in ${((performance.now() - t0) / 1000).toFixed(1)}s`)
      }
      const ht = new HandTracker()
      ht.calib = { a: { x: 0.1, y: 0.5 }, b: { x: 0.9, y: 0.5 } }
      const q = ht.project({ x: 0.5, y: 0.52 })
      console.log(`SELFTEST hands projection t=${q.t.toFixed(2)} off=${q.off.toFixed(3)} (expect 0.50, about -0.014 with 16:9 scaling)`)
    } catch (e) { console.log('SELFTEST hands FAIL ' + e.message) }
    // L) MusicXML: chords start together, ties merge, staff picks the hand
    {
      const xml = `<score-partwise><part id="P1"><measure><attributes><divisions>1</divisions></attributes>
        <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><tie type="start"/><staff>1</staff></note>
        <note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><staff>1</staff></note>
        <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><tie type="stop"/><staff>1</staff></note>
        <backup><duration>2</duration></backup>
        <note><pitch><step>C</step><octave>3</octave></pitch><duration>2</duration><staff>2</staff></note>
      </measure></part></score-partwise>`
      const parsed = parseMusicXml(xml)
      const d = parsed.notes.map((n) => `${n.pitch}@${n.start.toFixed(2)}/${n.dur.toFixed(2)}/${n.hand}`).join(' ')
      console.log('SELFTEST musicxml ' + d + ' (expect 48@0/1.00/left 60@0/1.00/right 64@0/0.50/right)')
    }
    // L2) fingering, MusicXML title / metre / metronome / voltas / cue + grace, and an .mxl import
    try {
      const scale = await loadSongFile({ name: 'c-major-scale.xml', text: () => fetch('songs/c-major-scale.xml').then((r) => r.text()) })
      console.log('SELFTEST fingering c-major-scale=' + scale.notes.map((n) => n.finger).join('') + ' (expect 1231234554321321)')
      const p = parseMusicXml(`<score-partwise><work><work-title>Lightly Row</work-title></work><identification><creator type="composer">Traditional</creator></identification>
        <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">
        <measure number="1"><barline location="left"><repeat direction="forward"/></barline><attributes><divisions>1</divisions><time><beats>3</beats><beat-type>4</beat-type></time></attributes>
          <direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>90</per-minute></metronome></direction-type></direction>
          <note><grace/><pitch><step>B</step><octave>3</octave></pitch></note>
          <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><notations><technical><fingering>2</fingering></technical></notations></note>
          <note><cue/><pitch><step>A</step><octave>5</octave></pitch><duration>1</duration></note></measure>
        <measure number="2"><barline location="left"><ending number="1" type="start"/></barline><note><pitch><step>D</step><octave>4</octave></pitch><duration>3</duration></note>
          <barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline></measure>
        <measure number="3"><barline location="left"><ending number="2" type="start"/></barline><note><pitch><step>E</step><octave>4</octave></pitch><duration>3</duration></note>
          <barline location="right"><ending number="2" type="discontinue"/></barline></measure></part></score-partwise>`)
      const ts = p.timeSignature ? p.timeSignature.beats + '/' + p.timeSignature.beatType : 'none'
      console.log(`SELFTEST musicxml depth title="${p.title}" artist="${p.artist}" time=${ts} tempo=${p.tempo} play=${p.notes.map((n) => n.pitch + '@' + n.start.toFixed(1)).join(',')} fingers=${p.notes.map((n) => n.finger || '-').join('')} (expect "Lightly Row" "Traditional" 3/4 90 60@0.0,62@2.0,60@4.0,64@6.0 2-2-)`)
      // an .mxl made with the zip tool: container.xml + deflated score.xml
      const mxl = Uint8Array.from(atob('UEsDBBQAAAAIAKurXV1WmLb/YgAAAIQAAAAWAAAATUVUQS1JTkYvY29udGFpbmVyLnhtbE3NMQ6AIAyF4d1TEFajXAC9SwM1NimUQDV6e3HS7Q3fy++DZAXKWFdfRXQjxvZNsx3MUwHdF9uCVJyvxNYkjAST3gUXC6UwBVCS7M4c54rdReg0HY1C9+P7cat3v4D7usMDUEsDBBQAAAAIAKqrXV35qzlQkQEAAN0EAAAJAAAAc2NvcmUueG1stVSxctswDN37FTrtOsZNRphL2mbN0KkbRcExLhKpglB8+fuQJn1UbGdIc10kAHx4eAAFQbCesZsNy4ECajh4fs7PTkhG1H9obn5jEFCrYHY00IBOaEfWCHmnwTIa8dzI64zb1vpp9gG51YmguS8uqAKLNOcESUg3UhANVVlDw7Z93LTl2JkJ9SMZ50HVAKiaoMtBJnpPMaEJC2PjlqlH3rYp1hseyWEz+qxj2464k3jAOEelzUCMNh/sPB8MD62KNUqaBiPC1C+CQcNALxQiNOgNqOqAUBLZR7qg72Lu0Tj6XZrWKZYdUBmu3jMXFSuzwCcU9s6fKnSLI9F/l9h4GncNwYzcTeQiod7c3MQxVR/UikWdV1Cr6s4n+Exi9/GaBGd9H6ef3uCtmJdjM8WKJTJuWDjfcRrLyU5URysNCO3exQ9h1LAj94QcHwlcnTiVilGrVJUVXer68a+6PmT8+b86vf1ap7++2OnlCjA97a/vQG/s8+USqLJZlyv2vb2m+OETiu+uKK71VNn5s3/ZtzdQSwECHgMUAAAACACrq11dVpi2/2IAAACEAAAAFgAAAAAAAAABAAAApIEAAAAATUVUQS1JTkYvY29udGFpbmVyLnhtbFBLAQIeAxQAAAAIAKqrXV35qzlQkQEAAN0EAAAJAAAAAAAAAAEAAACkgZYAAABzY29yZS54bWxQSwUGAAAAAAIAAgB7AAAATgIAAAAA'), (c) => c.charCodeAt(0))
      const imp = await importFile(new File([mxl], 'Someone - Other Name.mxl'), { lookup: false })
      console.log(`SELFTEST mxl import title="${imp.title}" artist="${imp.artist}" notes=${imp.notes.map((n) => n.pitch).join(',')} fingers=${imp.notes.map((n) => n.finger).join('')} tempo=${imp.tempo} (expect "Zip Test" "Test Composer" 60,62,64,65,60,62,64,65,67 123412345 100)`)
    } catch (e) { console.log('SELFTEST learn FAIL ' + e.message) }
    // M) octave calibration from what the keys send
    {
      const savedZero = settings.kbZero, savedOct = kbOctave
      kbSetAt = 0
      const before = kbBase()
      const played = before + 30
      calibrateFromNote(played)
      const nb = settings.kbZero + 12 * savedOct
      console.log(`SELFTEST calibrate played=${played} oldBase=${before} newBaseAtSameOctave=${nb} contains=${played >= nb && played < nb + 24}`)
      settings.kbZero = savedZero; settings.kbBaseFor = {}; saveSettings()
      setKeyboardWindow(savedZero + 12 * savedOct)
    }
    const before = litNotes.size
    updateNoteLights(new Map([[60, 127], [64, 20]]))
    console.log('SELFTEST noteLight fallback lit=' + litNotes.size + ' (was ' + before + ')')
    clearNoteLights()
    console.log('SELFTEST noteLight cleared=' + litNotes.size)
    // the Windows light sweep on a stand-in port: every key on, then off, and a sweep that
    // starts over lets go of the keys the first one still held
    {
      const sent = []
      const port = { send: (m) => sent.push(m) }
      midiLightSweep(port)
      await new Promise((r) => setTimeout(r, 200))
      const ms = midiLightSweep(port)
      await new Promise((r) => setTimeout(r, ms + 100))
      const count = new Map()
      for (const [st, p] of sent) count.set(p, (count.get(p) || 0) + (st === 0x90 ? 1 : -1))
      const ons = sent.filter((m) => m[0] === 0x90)
      console.log(`SELFTEST windows light sweep keys=${new Set(ons.map((m) => m[1])).size} ons=${ons.length} stuck=${[...count.values()].filter((c) => c !== 0).length} ms=${ms} (expect 24, over 24, 0, under 1600)`)
    }

    // K) game: passing run stores stars
    const g = GAMES[0]
    await startGame(g)
    if (player) {
      player.setCountIn(0); if (!player.active) player.play()
    for (const n of song.notes.slice(0, 8)) { player.seek(n.start); player.noteOn(n.pitch) }
    player.pause()
      const gsum = summarize(player.score)
      onFinish(gsum)
      console.log(`SELFTEST game=${g.id} accuracy=${(gsum.overallAccuracy * 100).toFixed(0)}% pass=${gsum.game ? gsum.game.passed : '?'} bestStars=${gameBest(g.id)}`)
      hideResults()
    }
    gameMeta = null

    // L) stems + wait-mode advancement
    console.log('SELFTEST stem pick (no audio)=' + pickStem(false) + '/' + pickStem(true))
    const p7 = new Player({ getCtx: audioContext })
    p7.load(song); p7.setMode('PRACTISE'); p7.setAdvancement('pauseAndPlay')
    console.log('SELFTEST advancement=' + p7.advancement)
    p7.setAdvancement('pauseAndSnap')
    console.log('SELFTEST advancement2=' + p7.advancement)

    // M) MPE expression, sustain pedal, light styles
    initAudio()
    setBendRange(12); setInstrument('flute')
    noteOn(60, 100, 1)
    setPressure(1, 0.9); setSlide(1, 0.6); setBend(1, 4)   // 4 of 12 semitones
    console.log('SELFTEST mpe voice=' + JSON.stringify(voiceState(1, 60)) + ' active=' + activeVoiceCount())
    noteOff(60, 1)
    setInstrument('grand')
    noteOn(62, 100, 0); setSustain(true); noteOff(62, 0)
    const underPedal = activeVoiceCount()
    setSustain(false)
    console.log('SELFTEST pedal ringing=' + underPedal + ' afterPedalUp=' + activeVoiceCount() + ' (expect 1 then 0)')
    // a held piano note keeps sounding; held instruments start at once; pressure never ducks
    const env = []
    for (const [id, p0] of [['grand', false], ['cello', false], ['cello', true], ['flute', false]]) env.push(await envelopeReport(id, p0))
    console.log('SELFTEST envelope ' + env.join(' | '))
    const savedStyle = settings.keyboardMode
    const styleFrames = {}
    held.clear()
    for (const m of LIGHT_STYLES) {
      settings.keyboardMode = m
      stylePreviewAt = 0
      const f = buildKeyFrame({ snapshot: { activeNotes: [{ pitch: 60, hand: 'right' }], upcomingNotes: [{ pitch: 64, hand: 'left' }], waiting: false, needPitches: new Set() }, windowStart: 60, song })
      const r = restFrame()
      held.add(kbBase() + 2)
      const pressed = restFrame()[2]
      held.clear()
      styleFrames[m] = 'now ' + f[0].join(',') + ' next ' + f[4].join(',') + ' rest lit=' + r.filter((c) => c.some((v) => v > 0)).length + ' press ' + pressed.join(',')
    }
    console.log('SELFTEST styles ' + JSON.stringify(styleFrames))
    settings.keyboardMode = 'Piano'; cycleLightStyle()
    console.log('SELFTEST mode button Piano->' + settings.keyboardMode + ' (expect Pro)')
    settings.keyboardMode = savedStyle
    const savedExpr = settings.expression, savedGlide = settings.glide
    settings.expression = false; settings.glide = false
    const off = desiredDeviceConfig()
    settings.expression = true; settings.glide = true
    const on = desiredDeviceConfig()
    settings.expression = savedExpr; settings.glide = savedGlide
    console.log('SELFTEST device config off=' + [2, 102, 103, 109, 110, 116, 117, 123, 124].map((k) => off[k]).join('') +
      ' on=' + [2, 102, 103, 109, 110, 116, 117, 123, 124].map((k) => on[k]).join('') + ' (expect 000000000 / 111111111)')

    // N) render smoke test (count-in HUD used to crash with s.now number)
    try {
      const scene = {
        position: 0.5, notes: song.notes, activeNotes: [], upcomingNotes: [],
        view: 'CASCADE', noteLabels: 'names', windowStart: player ? player.windowStart : 60,
        waiting: true, needPitches: new Set([60]), playing: true,
        countInStart: 9.5, countInUntil: 12, countInSeconds: 2.5,
        tempo: 120, now: 10, handFilter: 'both', loop: {}
      }
      const probe = document.createElement('canvas').getContext('2d')
      drawScene(probe, 320, 150, scene)
      drawScene(probe, 16, 1, scene)  // a collapsed stage must still have finite projection coordinates
      console.log('SELFTEST render ok')
    } catch (e) { console.log('SELFTEST render FAIL ' + e.message) }

    // O) lights frame + daemon
    const frame = buildKeyFrame({ snapshot: { activeNotes: [], upcomingNotes: [], waiting: false, needPitches: new Set() }, windowStart: 60, song })
    console.log('SELFTEST led frame keys=' + frame.length + ' daemon=' + (daemon && daemon.ready ? 'ready' : 'absent'))

    // P) first-run setup: the two end keys pin the range; the setup opens and closes cleanly
    {
      const e = [readEndKeys(null, 48, 48), readEndKeys(48, 71, 48), readEndKeys(60, 83, 48), readEndKeys(null, 50, 48)]
      console.log(`SELFTEST setup end keys low=${e[0].low} done=${e[1].done} shift=${e[1].shift} octaveOff=${e[2].shift} wrong=${e[3].wrong} (expect 48 true 0 12 50)`)
      const onboarded = store.get('lumi.onboarded', false)
      openSetup('connect')
      const shown = !$('onboarding').classList.contains('hidden') && $('onboarding').dataset.step
      closeSetup()
      console.log(`SELFTEST setup opened=${shown} closed=${$('onboarding').classList.contains('hidden')} appInert=${$('app').inert} onboardedKept=${store.get('lumi.onboarded', false) === onboarded} (expect connect true false true)`)
    }
    // Q) octave − / +: the range moves 12 and back, and the sweep travels the way it moved
    {
      const lead = () => {
        const f = Array.from({ length: 24 }, () => [0, 0, 0])
        drawOctaveSweep(f, kbBase())
        let best = -1, top = 0
        f.forEach((c, i) => { if (c[0] + c[1] + c[2] > top) { top = c[0] + c[1] + c[2]; best = i } })
        return best
      }
      const from = kbBase()
      shiftOctave(1)
      const up = kbBase() - from
      if (up) {
        await sleep(120); const a = lead(); await sleep(180); const b = lead()
        shiftOctave(-1)
        await sleep(120); const c = lead(); await sleep(180); const d = lead()
        console.log(`SELFTEST octave up=${up} sweep ${a}->${b}, down back=${kbBase() === from} sweep ${c}->${d} label=${$('lblOctave').textContent} (expect 12, rising, true, falling)`)
      } else console.log(`SELFTEST octave buttons need the light service: moved=${up} daemon=${daemon && daemon.ready ? 'ready' : 'absent'}`)
    }
    // keys) Playground chord names, the keyboard's buttons by context, the light test; a block
    // of its own, so its names cannot clash with the other checks here
    {
      const chordCases = [[[60, 64, 67], 'C'], [[57, 60, 64], 'Am'], [[60, 64, 67, 70], 'C7'], [[64, 67, 72], 'C/E'],
        [[55, 59, 62, 66], 'Gmaj7'], [[60, 63, 66, 69], 'Cdim7'], [[62, 66, 69, 72], 'D7'], [[52, 55, 57, 60], 'Am7/E'],
        [[60, 67], 'perfect fifth'], [[61], 'C♯'], [[60, 61, 62], ''], [[], '']]
      const chordBad = chordCases.filter(([ps, want]) => chordName(ps) !== want).map(([ps, want]) => ps.join(',') + '=' + chordName(ps) + '(want ' + want + ')')
      const inF = chordSpeller(5, SCALES[0][1]), inG = chordSpeller(7, SCALES[0][1])
      console.log('SELFTEST chordName cases=' + chordCases.length + ' bad=' + (chordBad.join(' ') || 'none') +
        ' F:' + chordName([58, 62, 65], inF) + ' G:' + chordName([54, 57, 60, 64], inG) + ' (expect B♭ / F♯m7♭5)')
      const at = (o) => Object.assign({ screen: 'play', results: false, overlay: false, freeplay: false, player: false, loopSections: false }, o)
      const buttonCases = [
        [4, at({ results: true }), 'results-next'], [3, at({ results: true }), 'results-close'],
        [4, at({ freeplay: true }), 'scale-next'], [3, at({ freeplay: true }), 'scale-prev'],
        [3, at({ player: true }), 'play-pause'], [4, at({ player: true }), 'restart'],
        [3, at({ player: true, loopSections: true }), 'loop-earlier'], [4, at({ player: true, loopSections: true }), 'loop-later'],
        [4, at({ screen: 'home' }), 'continue'], [3, at({ screen: 'home' }), null], [4, at({ screen: 'home', overlay: true }), null],
        [4, at({ screen: 'settings' }), null], [0, at({ player: true }), 'mode-hold'], [0, at({ screen: 'home' }), 'light-style'],
        [1, at({ freeplay: true }), 'octave-down'], [2, at({ results: true }), 'octave-up']
      ]
      const buttonBad = buttonCases.filter(([id, c, want]) => keyButtonAction(id, c) !== want).map(([id, c, want]) => id + JSON.stringify(c) + '=' + keyButtonAction(id, c) + '(want ' + want + ')')
      console.log('SELFTEST keyButtons cases=' + buttonCases.length + ' bad=' + (buttonBad.join(' ') || 'none'))
      const walk = (a, b, dir) => JSON.stringify(loopWalkRange(a, b, [0, 2, 4, 6, 8, 10], dir, 0, 12))
      console.log('SELFTEST loop walk ' + walk(0, 4, 1) + ' ' + walk(4.3, 7.9, -1) + ' ' + walk(8, 12, 1) + ' (expect {"a":4,"b":8} {"a":0,"b":4} null)')
      buttonIdWarned = false
      handleKeyButton(undefined, 'press')
      const noIdToast = $('status').textContent
      $('status').textContent = ''
      handleKeyButton(undefined, 'release')
      console.log('SELFTEST keyButtons no button_id toast="' + noIdToast + '" again=' + ($('status').textContent ? 'yes' : 'no (expect no)'))
      if (player) {
        // the mode button: held past MODE_HOLD_MS flips Wait/Play and keeps the style; a tap moves the style on
        const mode0 = player.mode, style0 = lightStyle(), inPlayer = at({ player: true })
        handleKeyButton(0, 'press', inPlayer); await sleep(MODE_HOLD_MS + 80); handleKeyButton(0, 'release', inPlayer)
        const modeHeld = player.mode, styleHeld = lightStyle()
        handleKeyButton(0, 'press', inPlayer); await sleep(120); handleKeyButton(0, 'release', inPlayer)
        console.log('SELFTEST keyButtons mode hold ' + mode0 + '->' + modeHeld + ' style kept=' + (styleHeld === style0) + ' tap ' + style0 + '->' + lightStyle())
        setLightStyle(style0, false); setMode(mode0)
      }
      const idx0 = freeScaleIdx, sub0 = $('subtitle').textContent
      handleKeyButton(4, 'press', at({ freeplay: true })); const scaleUp = freeScaleIdx
      handleKeyButton(3, 'press', at({ freeplay: true })); handleKeyButton(3, 'press', at({ freeplay: true }))
      console.log('SELFTEST keyButtons scales ' + idx0 + '->' + scaleUp + '->' + freeScaleIdx + ' of ' + SCALES.length)
      freeScaleIdx = idx0; syncFreeplayBar(); $('subtitle').textContent = sub0
      const lt = lightTestFrames(48)
      const everyKey = Array.from({ length: 24 }, (_, i) => lt.some((f) => f[i].some((v) => v > 0))).every(Boolean)
      const endsOff = lt.slice(-2).every((f) => f.every((c) => c.every((v) => v === 0)))
      console.log('SELFTEST light test frames=' + lt.length + ' (' + (lt.length - 2) * LIGHT_TEST_STEP_MS + ' ms sweep) everyKeyLit=' + everyKey + ' endsAllOff=' + endsOff)
      console.log('SELFTEST keyboard info ' + JSON.stringify(daemon ? daemon.device : null))
    }
    // engine: count-in at half speed, local days, hands, wait-mode hints, ports, the
    // practice ticker, results keys, lesson and game results. A fake audio clock
    // (clk.currentTime) steps time without waiting for it.
    {
      const tw = await loadSongFile({ name: 'twinkle.xml', text: () => fetch('songs/twinkle.xml').then((r) => r.text()) })
      const clk = { currentTime: 100 }
      const clicks = []
      const sch = new SongScheduler({ note: () => {}, cancel: () => {}, click: (accent, at) => clicks.push(at), bass: () => {}, hat: () => {} })
      const pc = new Player({ getCtx: () => clk })
      pc.load(tw); pc.setRate(0.5); pc.setCountIn(4); pc.play()
      const running = pc.snapshot().countInSeconds
      for (let i = 0; i < 100 && clicks.length < 4; i++) { sch.pump(pc, { ctx: clk, accompany: false, band: null }); clk.currentTime += 0.1 }
      const beat = 60 / (tw.tempo * 0.5)
      console.log(`SELFTEST engine countIn rate=0.5 seconds=${pc.countInSeconds.toFixed(3)} running=${running.toFixed(3)} clicks=${clicks.length} gaps=${clicks.slice(1).map((t, i) => (t - clicks[i]).toFixed(3)).join(',')} (expect ${(4 * beat).toFixed(3)}, 4 clicks ${beat.toFixed(3)} apart)`)

      console.log(`SELFTEST engine dayKey=${dayKey(new Date(2026, 0, 5, 23, 30))} today=${todayKey()} local=${todayKey() === new Date().toLocaleDateString('sv-SE')} yesterday=${yesterdayKey()} (expect 2026-01-05, local=true)`)

      // Left on a song with no left-hand part opens with both hands, and Hands skips Left
      const savedHands = settings.hands
      settings.hands = 'left'
      song = { title: 'Right hand only', artist: 'Test', file: 'selftest-right.xml', tempo: 120, duration: 2.2, notes: [60, 62, 64, 65].map((pitch, i) => ({ pitch, start: i * 0.5, dur: 0.4, vel: 100, hand: 'right' })) }
      startSong()
      const opened = player.handFilter, label = $('lblHands').textContent, toast = $('status').textContent
      cycleHands()
      console.log(`SELFTEST engine hands counts=${JSON.stringify(song.handCounts)} saved=left opened=${opened} label=${label} toast="${toast}" cycle->${player.handFilter} (expect both, Both, no left-hand part, right)`)
      settings.hands = savedHands; saveSettings(); player.setHandFilter(savedHands)

      // wait mode: found at once = cold; after a wrong key or a wait over 1.5 s = hinted
      const ph = new Player({ getCtx: () => clk })
      ph.load(song); ph.setCountIn(0); ph.setMode('PRACTISE'); ph.play()
      const at = (dt) => { clk.currentTime += dt; return ph.tick() }
      const waits = [at(0.01).waiting]
      ph.noteOn(60)
      waits.push(at(0.5).waiting); ph.noteOn(61); ph.noteOn(62)
      waits.push(at(0.5).waiting); clk.currentTime += 2; ph.noteOn(64)
      waits.push(at(0.5).waiting); ph.noteOn(65)
      const hs = summarize(ph.score, 'PRACTISE')
      console.log(`SELFTEST engine hints waits=${waits.join(',')} kinds=${ph.score.expected.map((e) => e.kind).join(',')} wrong=${hs.wrong} firstTime=${Math.round(hs.overallAccuracy * 100)}% stars=${hs.starRating} (expect all true, cold,hinted,hinted,cold, 1, 50%, 1)`)

      const port = (name, more = {}) => ({ name, manufacturer: '', state: 'connected', ...more })
      const pa = pickPorts([port('IAC Driver Bus 1', { manufacturer: 'Apple Inc.' }), port('LUMI Keys BLOCK', { manufacturer: 'ROLI Ltd.' })], [port('IAC Driver Bus 1'), port('LUMI Keys BLOCK')])
      const pb = pickPorts([port('IAC Driver Bus 1'), port('Network Session 1')], [port('IAC Driver Bus 1'), port('Network Session 1')])
      const pd = pickPorts([port('LUMI Keys BLOCK', { state: 'disconnected' }), port('Digital Piano')], [port('LUMI Keys BLOCK', { state: 'disconnected' }), port('Digital Piano')])
      const nm = (p) => (p ? p.name : 'none')
      console.log(`SELFTEST engine ports lumi=${nm(pa.input)}/${nm(pa.output)} busOnly=${nm(pb.input)}/${nm(pb.output)} lumiGone=${nm(pd.input)}/${nm(pd.output)} live=${midiInput ? midiInput.name : 'none'} (expect LUMI Keys BLOCK/LUMI Keys BLOCK, none/none, Digital Piano/none)`)
      const pm = pickPorts([port('Piano M')], [port('Piano M')])
      const pr = pickPorts([port('ROLI Piano M')], [port('ROLI Piano M')])
      console.log(`SELFTEST engine ports pianoM=${nm(pm.input)}/${nm(pm.output)} roliPianoM=${nm(pr.input)}/${nm(pr.output)} (expect Piano M/Piano M, ROLI Piano M/ROLI Piano M)`)

      // the practice ticker, on the right-hand-only song: waiting counts only with a key
      // in the last 20 s; a running clock always counts
      player.setCountIn(0); player.setMode('PRACTISE'); player.play()
      await sleep(80); player.tick()
      const today = () => store.get('lumi.days', {})[todayKey()] || 0
      const s0 = today(), waiting = player.waiting
      lastKeyAt = -Infinity; practiceTick(); const idle = today() - s0
      lastKeyAt = performance.now(); practiceTick(); const keyed = today() - s0
      lastKeyAt = performance.now() - 30000; practiceTick(); const stale = today() - s0
      player.pause(); player.setMode('PLAY'); player.play(); practiceTick(); const clock = today() - s0
      player.pause()
      console.log(`SELFTEST engine ticker waiting=${waiting} idle=+${idle} key=+${keyed} after20s=+${stale} clock=+${clock} (expect true, +0 +1 +1 +2)`)

      // results: a dialog with the way on focused; Escape closes it and nothing restarts
      showResults(summarize(player.score, 'PLAY'))
      const focused = document.activeElement && document.activeElement.id, inert = $('app').inert
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
      console.log(`SELFTEST engine results focus=${focused} inert=${inert} escape closed=${$('results').classList.contains('hidden')} inertAfter=${$('app').inert} playing=${player.active} (expect resAgain true true false false)`)

      // a finished lesson Practise step is done (no stars) and leads to the Challenge;
      // a Practise step switched to full speed counts as the Challenge
      await startLessonStep(LESSONS[0], 'PRACTISE')
      onFinish({ ...summarize(player.score, 'PRACTISE'), mode: 'PRACTISE' })
      console.log(`SELFTEST engine lesson practise done=${lessonStepDone(LESSONS[0].id, 'PRACTISE')} stars=${lessonStepStars(LESSONS[0].id, 'PRACTISE')} next="${$('resNext').classList.contains('hidden') ? '' : $('resNext').textContent}" primary=${resultsPrimary && resultsPrimary.id} practiseBtn=${!$('resPractice').classList.contains('hidden')} (expect true 0, Next step: Challenge, resNext, false)`)
      hideResults()
      const before = lessonMeta && lessonMeta.step
      setSpeed('1')
      console.log(`SELFTEST engine lesson retarget ${before}->${lessonMeta && lessonMeta.step} subtitle=${$('subtitle').textContent} hands=${player.handFilter} (expect PRACTISE->PLAY Challenge both)`)
      cancelCeremony(); lessonMeta = null

      // a failed level shows no stars and gets the fail flash; a passed one offers the next level
      await startGame(GAMES[3])
      const gs = { ...summarize(player.score, 'PLAY'), overallAccuracy: 0.78, starRating: 2, totalNotes: 20, mode: 'PLAY' }
      onFinish(gs)
      console.log(`SELFTEST engine game fail stars=${gs.starRating} lit=${$('resStars').querySelectorAll('.on').length} head="${$('resHead').textContent}" next=${!$('resNext').classList.contains('hidden')} (expect 0 0 So close, false)`)
      hideResults(); cancelCeremony()
      await startGame(GAMES[0])
      onFinish({ ...summarize(player.score, 'PLAY'), overallAccuracy: 0.9, starRating: 3, totalNotes: 20, mode: 'PLAY' })
      console.log(`SELFTEST engine game pass next="${$('resNext').textContent}" primary=${resultsPrimary && resultsPrimary.id} (expect Next level, resNext)`)
      hideResults(); cancelCeremony(); gameMeta = null
    }

    // take recorder (recorder.js): a short take of a small canvas with the app's sound,
    // keys through the keyboard's own path, the mp4's tracks lined up; then the switch
    // in the player: on, a run is recorded through a pause until the results; off, nothing
    {
      console.log('SELFTEST take formats ' + MIME_TYPES.map((t) => (MediaRecorder.isTypeSupported(t) ? '+' : '-') + t).join(' ') + ' picked=' + pickMimeType())
      // an odd size on purpose: H.264 drops the odd row and column, the sidecar says so
      const c = document.createElement('canvas')
      c.width = 321; c.height = 181
      const g = c.getContext('2d')
      let n = 0, drawing = true
      const draw = () => { if (!drawing) return; g.fillStyle = `hsl(${(n++ * 9) % 360} 70% 50%)`; g.fillRect(0, 0, 321, 181); takeFrameDrawn(); requestAnimationFrame(draw) }
      const savedPlayer = player
      player = null                      // the keys below only sound, they don't play the song
      const stem = startTake({ canvas: c, meta: { kind: 'selftest', song: { id: 'selftest', title: 'Self-test', artist: '' } }, save: false })
      requestAnimationFrame(draw)
      await sleep(200)
      handleMidiMessage([0x90, 60, 100]); await sleep(120)
      handleMidiMessage([0xB0, 64, 127]); await sleep(60)
      handleMidiMessage([0x80, 60, 0]); await sleep(60)
      handleMidiMessage([0xB0, 64, 0]); await sleep(1800)   // a few fragments (a second each)
      const r = await stopTake('selftest')
      drawing = false
      player = savedPlayer
      const sc = r.sidecar, midi = sc.midi
      const inc = midi.every((e, i) => i === 0 || e.t > midi[i - 1].t)
      console.log(`SELFTEST take file ${r.video} named=${TAKE_NAME.test(r.video) && TAKE_NAME.test(r.json) && r.video.startsWith(stem)} blob=${r.blob.size}B type=${r.blob.type} picked=${sc.mimeType} ${sc.width}x${sc.height} canvas=${sc.canvasWidth}x${sc.canvasHeight} rate=${sc.audioSampleRate} (expect named=true, a non-empty video/mp4, 320x180 from the 321x181 canvas)`)
      console.log(`SELFTEST take midi ${midi.map((e) => e.type + (e.type === 'cc' ? e.cc + '=' + e.value : e.pitch)).join(',')} t=${midi.map((e) => e.t.toFixed(3)).join(',')} increasing=${inc} (expect on60,cc64=127,off60,cc64=0 increasing=true)`)
      // the file: the picture starts at 0 with no edit; the sound's edit list skips the
      // encoder's priming and the lateness (and starts it later when that is not enough);
      // every fragment's durations add up to where the next one starts (Chrome's don't),
      // and the moov's media durations are 0 (Chrome writes the first fragment's ms there)
      const tl = await mp4Timeline(r.blob).catch((e) => ({ error: e.message }))
      const tv = tl.video || {}, ta = tl.audio || {}, sy = sc.sync
      const agrees = ta.delayMs === sy.audioDelayMs && ta.skip === sy.audioSkipSamples && ta.skip >= AAC_PRIMING
      console.log(`SELFTEST take sync applied=${sy.applied} method=${sy.method} late=${sy.lateMs}ms fragments=${tl.fragments}; ` +
        `video start=${tv.startMs}ms delay=${tv.delayMs}ms skip=${tv.skip} off=${tv.driftMs}ms mdhd=${tv.mdhd}; ` +
        `audio start=${ta.startMs}ms delay=${ta.delayMs}ms skip=${ta.skip} off=${ta.driftMs}ms mdhd=${ta.mdhd}; sidecar agrees=${agrees}; ` +
        `size=${tl.size && tl.size.width + 'x' + tl.size.height}; Chrome's durations were off by video=${sy.durationsOffMs && sy.durationsOffMs.video}ms audio=${sy.durationsOffMs && sy.durationsOffMs.audio}ms${tl.error ? ' error=' + tl.error : ''} ` +
        `(expect edit list, >=2 fragments, video start/delay/skip/off/mdhd 0/0/0/0/0, audio 0/the sidecar's delay/>=${AAC_PRIMING}/0/0, agrees=true, size=320x180)`)
      // the edit's maths: lateness 38.6 ms (MacBook speakers), 60 ms (a late first frame), -150 ms (Bluetooth)
      const ed = [38.6, 60, -150].map((ms) => { const e = audioEdit(ms, 48000); return e.delayMs + '/' + e.skip + '/' + Math.round((e.skip / 48 - e.delayMs) * 10) / 10 })
      console.log(`SELFTEST take edit list maths delay/skip/moved ${ed.join(' ')} (expect 6/2141/38.6 0/2880/60 194/2112/-150)`)
      // the sound in the take, although this page is muted: decode it offline (no output opened)
      let peak = -Infinity
      try {
        const ab = await new OfflineAudioContext(2, 128, 48000).decodeAudioData(await r.blob.arrayBuffer())
        for (let ch = 0; ch < ab.numberOfChannels; ch++) for (const v of ab.getChannelData(ch)) peak = Math.max(peak, Math.abs(v))
      } catch (e) { console.log('SELFTEST take decode failed: ' + e.message) }
      console.log(`SELFTEST take sound peak=${(20 * Math.log10(Math.max(1e-9, peak))).toFixed(1)}dBFS (expect well above -60: the key's note is in the take)`)
      // a take stops by itself at its time limit (15 minutes for real ones)
      let limited = null
      drawing = true
      requestAnimationFrame(draw)
      startTake({ canvas: c, save: false, maxMs: 500, onStop: (res) => { limited = res } })
      await sleep(1200)
      drawing = false
      console.log(`SELFTEST take time limit stopped=${!!limited && !takeBusy()} reason=${limited && limited.sidecar.stopReason} duration=${limited && limited.sidecar.durationSec}s (expect true, time limit, about 0.5)`)

      // the switch: a run is a take from play, through a pause, to the results; leaving stops one too
      const savedSwitch = settings.recordTakes
      settings.recordTakes = true
      takeSave = false
      startSong()
      player.setCountIn(0)
      togglePlay()
      const onPlay = isRecording(), pill = !$('recPill').classList.contains('hidden')
      // the window changes size: the take's picture keeps its size until the take ends
      const w0 = canvas.width, wrap = canvas.parentElement
      wrap.style.width = '600px'; resize()
      const kept = canvas.width === w0 && canvas.classList.contains('take-locked')
      await sleep(300)
      togglePlay()
      const onPause = isRecording()
      togglePlay()
      await sleep(300)
      showResults(summarize(player.score, 'PLAY'))
      const onResults = isRecording()
      await sleep(400)
      const refit = canvas.width === Math.trunc(600 * (window.devicePixelRatio || 1)) && !canvas.classList.contains('take-locked')
      wrap.style.width = ''; resize()
      hideResults()
      player.restart(false); togglePlay()
      await sleep(50)
      const again = isRecording()
      await sleep(300)
      showScreen('home')
      const onLeave = isRecording()
      await sleep(400)

      // the time limit (the recorder's own timer calls stopTake('time limit')): the run is
      // not recorded again at its next event (a loop going round, a pause)
      startSong()
      player.setCountIn(0)
      togglePlay()
      const limitOn = isRecording()
      await sleep(300)
      await stopTake('time limit')
      player.setLoop(0, 2.5, true)
      togglePlay(); togglePlay()
      await sleep(300)
      const limitAfter = isRecording(), limitDeclined = takeDeclined === player
      player.setLoop(0, 0, false)
      console.log(`SELFTEST take time limit in the player: recording=${limitOn} then after the limit, a loop and a pause: recording=${limitAfter} declined=${limitDeclined} (expect true false true)`)

      // a take still saving holds the next one back, without saying it could not record
      startSong()
      player.setCountIn(0)
      togglePlay()
      await sleep(300)
      const songBefore = song
      showScreen('home'); startFreeplay()
      const savingMsg = $('status').textContent, saving = takeBusy() && !isRecording()
      await sleep(800)
      const fpAfter = isRecording()
      showScreen('home')
      await sleep(400)
      song = songBefore                  // the Playground let go of it
      console.log(`SELFTEST take while the last one saves: saving=${saving} status="${savingMsg}" then the Playground take=${fpAfter} (expect true, not "This take could not be recorded", true)`)

      // the window's pixel ratio changes while a take records (a zoom, another screen): the
      // stage keeps its size and is drawn with the ratio it was sized for; it refits after
      startSong()
      player.setCountIn(0)
      togglePlay()
      await sleep(100)
      const dpr0 = stageDpr, cw0 = canvas.width, dprDesc = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')
      let dprKept = false, dprRefit = false
      try {
        Object.defineProperty(window, 'devicePixelRatio', { value: dpr0 * 2, configurable: true, writable: true })
        resize()
        await sleep(100)
        dprKept = isRecording() && canvas.width === cw0 && canvas.classList.contains('take-locked') && stageDpr === dpr0 && ctx2d.getTransform().a === dpr0
        $('recPill').click()
        await sleep(400)
        dprRefit = !isRecording() && stageDpr === dpr0 * 2 && ctx2d.getTransform().a === dpr0 * 2 &&
          canvas.width === Math.max(1, Math.trunc(canvas.parentElement.clientWidth * dpr0 * 2)) && !canvas.classList.contains('take-locked')
      } finally {
        if (dprDesc) Object.defineProperty(window, 'devicePixelRatio', dprDesc)
        else delete window.devicePixelRatio
        resize()
      }
      player.pause()
      console.log(`SELFTEST take pixel ratio ${dpr0}->${dpr0 * 2} while recording: kept and drawn at ${dpr0}=${dprKept}, refit at ${dpr0 * 2} after=${dprRefit}, back to ${stageDpr} (expect true true ${dpr0})`)

      settings.recordTakes = false
      startSong()
      player.setCountIn(0)
      togglePlay()
      await sleep(100)
      const off = isRecording()
      player.pause()
      settings.recordTakes = savedSwitch
      takeSave = true
      console.log(`SELFTEST take switch on: play=${onPlay} pill=${pill} pause=${onPause} results=${onResults} again=${again} leave=${onLeave}; off: play=${off} (expect true true true false true false; false)`)
      console.log(`SELFTEST take window resized while recording: size kept=${kept} refit after=${refit} (expect true true)`)
    }

    // the scheduler queues a note on a pump's boundary once: a horizon a float hair past
    // a note (here 2.5 s: 102.4 + 0.2 - 100.1 = 2.500000000000014) used to queue it twice,
    // which made that chord 6 dB too loud in about one take in six
    {
      const clk = { currentTime: 100.1 }
      const notesAt = [], clicksAt = []
      const sch = new SongScheduler({ note: (p, v, at) => notesAt.push(at), cancel: () => {}, click: (accent, at) => clicksAt.push(at), bass: () => {}, hat: () => {} })
      const pb = new Player({ getCtx: () => clk })
      pb.load({ title: 'boundary', tempo: 96, duration: 6, notes: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((t) => ({ pitch: 60, start: t, dur: 0.4, vel: 90, hand: 'right' })) })
      pb.setMode('WATCH'); pb.setCountIn(0); pb.setMetronome(true); pb.play()
      for (const t of [100.1, 101.0, 102.0, 102.4, 102.41, 102.6, 103.0, 103.5]) { clk.currentTime = t; sch.pump(pb, { ctx: clk, accompany: true, watchSynth: true, band: null }) }
      const count = (list, t) => list.filter((x) => Math.abs(x - (100.1 + t)) < 1e-6).length
      console.log(`SELFTEST engine scheduler boundary note2.5=x${count(notesAt, 2.5)} click2.5=x${count(clicksAt, 2.5)} notes=${notesAt.length} clicks=${clicksAt.length} (expect x1 x1 8 6)`)
    }

    // Wait mode starts on the first key (the right one counts, no count-in); timed play always
    // counts in, also on a resume from the middle (one bar of the song's meter, from the bar start)
    {
      const clk = { currentTime: 50 }
      const sg = (extra = {}) => ({ title: 'start', tempo: 120, duration: 12, ...extra, notes: [4, 5, 6, 7].map((t, i) => ({ pitch: 60 + i, start: t, dur: 0.4, vel: 90, hand: 'right' })) })
      const pa = new Player({ getCtx: () => clk })
      pa.load(sg()); pa.setCountIn(4); pa.setMode('PRACTISE')
      const armedBefore = pa.armed
      pa.startArmed()
      const waitingOn = pa.waiting && pa.needPitches.has(60) && pa._countInUntil === 0
      pa.noteOn(60)
      const counted = pa.score.expected[0].state === 'hit' && pa.playing && !pa.waiting
      const armedAfter = pa.armed
      console.log(`SELFTEST engine armed wait armed=${armedBefore} waitingOnFirst=${waitingOn} firstCounted=${counted} armedWhileRunning=${armedAfter} (expect true true true false)`)
      const pr = new Player({ getCtx: () => clk })
      pr.load(sg({ timeSignature: { beats: 3, beatType: 4 } })); pr.setCountIn(4); pr.setMode('PLAY')
      pr.seek(4.0); pr.play()
      const secs = pr._countInUntil - pr._countInStart
      console.log(`SELFTEST engine resume countIn pos=${pr.position.toFixed(2)} beats=${pr._countInRunBeats} secs=${secs.toFixed(2)} (expect 3.00 3 1.50: one 3/4 bar, from the bar start)`)
      pr.pause(); pr.setCountIn(0); pr.play()
      console.log(`SELFTEST engine resume countIn off=${pr._countInUntil === 0 && pr.playing} (expect true: 0 stays off)`)
    }

    // Other keyboards: choosing the port, the 49-key ROLI Piano, a MIDI file. Songs opened here
    // would move a real keyboard through blocksd, so this runs only off it (scripts/selftest.js).
    if (daemon) console.log('SELFTEST keyboards skipped: the light service is in use')
    else {
      const check = (what, ok, got = '') => console.log(`SELFTEST keyboards ${what} ${ok ? 'ok' : 'FAIL'}${got !== '' ? ' got=' + got : ''}`)
      const port = (name, state = 'connected') => ({ name, state, manufacturer: '' })
      const names = (r) => (r.input ? r.input.name : '-') + '/' + (r.output ? r.output.name : '-')
      const pick = (ins, outs, choice) => names(pickPorts(ins.map((n) => port(n)), outs.map((n) => port(n)), choice))
      let got = pick(['Loopback', 'USBMidi2-ACX'], ['Loopback', 'USBMidi2-ACX'])
      check('auto skips a loopback', got === 'USBMidi2-ACX/-', got)
      got = pick(['LoopBe Internal MIDI', 'ROLI Piano'], ['LoopBe Internal MIDI', 'ROLI Piano'])
      check('auto finds the piano', got === 'ROLI Piano/ROLI Piano', got)
      got = pick(['MIDIIN2 (LUMI Keys BLOCK)'], ['LUMI Keys BLOCK', 'MIDIOUT2 (LUMI Keys BLOCK)'])
      check('Windows MIDI directions pair by device name', got === 'MIDIIN2 (LUMI Keys BLOCK)/MIDIOUT2 (LUMI Keys BLOCK)', got)
      got = pick(['2- LUMI Keys BLOCK'], ['LUMI Keys BLOCK'], '2- LUMI Keys BLOCK')
      check('a missing light port does not redirect to another keyboard', got === '2- LUMI Keys BLOCK/-', got)
      got = pick(['LUMI Keys BLOCK'], ['MIDIOUT2 (LUMI Keys BLOCK)'])
      check('Windows: a plain input lights its MIDIOUT-named output', got === 'LUMI Keys BLOCK/MIDIOUT2 (LUMI Keys BLOCK)', got)
      got = pick(['LUMI Keys BLOCK', '2- LUMI Keys BLOCK'], ['LUMI Keys BLOCK', '2- LUMI Keys BLOCK'], '2- LUMI Keys BLOCK')
      check('the second LUMI lights its own output', got === '2- LUMI Keys BLOCK/2- LUMI Keys BLOCK', got)
      got = pick(['LUMI Keys BLOCK'], ['MIDIOUT2 (ROLI Piano)'])
      check('a light keyboard never lights another model', got === 'LUMI Keys BLOCK/-', got)
      got = pick(['2- LUMI Keys BLOCK'], ['MIDIOUT2 (2- LUMI Keys BLOCK)'])
      check('Windows: the second LUMI finds its wrapped output', got === '2- LUMI Keys BLOCK/MIDIOUT2 (2- LUMI Keys BLOCK)', got)
      got = pick(['LUMI Keys BLOCK', '2- LUMI Keys BLOCK'], ['MIDIOUT2 (LUMI Keys BLOCK)', 'MIDIOUT2 (2- LUMI Keys BLOCK)'], '2- LUMI Keys BLOCK')
      check('Windows: two LUMIs never swap wrapped outputs', got === '2- LUMI Keys BLOCK/MIDIOUT2 (2- LUMI Keys BLOCK)', got)
      got = pick(['LUMI Keys BLOCK'], ['LUMI Keys BLOCK Bluetooth'])
      check('a USB LUMI never lights its Bluetooth twin', got === 'LUMI Keys BLOCK/-', got)
      got = pick(['loopMIDI-sim-in', 'USBMidi2-ACX'], ['USBMidi2-ACX'])
      check('auto skips a simulator port', got === 'USBMidi2-ACX/-', got)
      check('auto asks between unnamed inputs', pickPorts([port('Casio'), port('USBMidi2-ACX')], []).ask === true && pick(['Casio', 'USBMidi2-ACX'], []) === '-/-')
      check('auto does not ask for one namesake', !pickPorts([port('Casio'), port('Casio')], []).ask)
      check('auto does not ask with a named keyboard', !pickPorts([port('Casio'), port('ROLI Piano')], []).ask)
      check('a choice is not asked about', pick(['Casio', 'USBMidi2-ACX'], [], 'Casio') === 'Casio/-')
      got = pick(['Loopback', 'USBMidi2-ACX'], ['Loopback', 'USBMidi2-ACX'], 'USBMidi2-ACX')
      check('choice lights its own output', got === 'USBMidi2-ACX/USBMidi2-ACX', got)
      got = pick(['Casio', 'LUMI Keys BLOCK'], ['Casio', 'LUMI Keys BLOCK'], 'Casio')
      check('choice plays no light notes on a synth', got === 'Casio/LUMI Keys BLOCK', got)
      got = pick(['Loopback', 'LUMI Keys BLOCK'], ['LUMI Keys BLOCK'], 'ROLI Piano')
      check('choice unplugged waits', got === '-/-', got)
      got = names(pickPorts([port('ROLI Piano', 'disconnected'), port('Casio')], [], 'ROLI Piano'))
      check('choice disconnected waits', got === '-/-', got)
      {
        // a keyboard's own colours are never written before they are read and saved (blocks.js)
        const sent = [], fake = { name: 'fake', send: (m) => sent.push([...m]) }
        const probe = new BlocksLink({ send: (m) => fake.send(m), store: { get: () => null, set() {} } })
        probe.start(); probe.setDark(true)
        const isSet = (m) => m[0] === 0xf0 && m[4] === 0x77 && m[6] === 0x10 && (m[7] & 0x0f) === 0
        check('own colours stay until they are read', sent.length >= 2 && !sent.some(isSet), sent.length)
        probe.stop()
        check('black on black is an old blank, not a choice', looksBlanked({ 34: 0xff000000 | 0, 35: 0xff000000 | 0 }) && !looksBlanked({ 34: -1, 35: 0xff000000 | 0 }))
        const ki = keyboardInfo()
        check('keyboard info has every field', ['connected', 'family', 'name', 'keys', 'blocks', 'joined', 'lights', 'models', 'octave'].every((f) => f in ki) && Array.isArray(ki.models), JSON.stringify(ki))
        const near = (rgb, lo, hi) => { const v = velocityForColour(rgb); return v >= lo && v <= hi }
        check('colours to velocities', velocityForColour([255, 255, 255]) === 127 && near([255, 0, 0], 1, 12) && near([0, 255, 0], 55, 72) && near([0, 100, 255], 90, 108) && near([120, 60, 240], 110, 126), [velocityForColour([255, 0, 0]), velocityForColour([0, 255, 0]), velocityForColour([0, 100, 255])].join())
        check('styles light in different colours', new Set(['Piano', 'Pro', 'Stage'].map((st) => velocityForColour(noteRgb({ pitch: 62, hand: 'right' }, st)))).size === 3)
        const tb0 = { ...tb }
        let fits = true, counts = []
        for (const type of Object.keys(TB_TYPES)) for (let tonic = 0; tonic < 12; tonic++) {
          Object.assign(tb, { type, tonic, hand: 'both' })
          const ps = makeExerciseSong().notes.map((n) => n.pitch)
          if (type === 'cadence' && (Math.min(...ps) < 48 || Math.max(...ps) > 71)) fits = false
          if (tonic === 0) counts.push(type + '=' + ps.length)
        }
        Object.assign(tb, tb0)
        check('every exercise builds, chords fit 24 keys', fits && counts.length === 7, counts.join(' '))
        const g = NOTE_GAMES[1]
        let q = null, okq = true
        for (let i = 0; i < 200; i++) { const nq = nextQuestion(g, q); if (q && pitchClass(nq.pitch) === pitchClass(q.pitch)) okq = false; if (nq.pitch < 60 || nq.pitch > 81) okq = false; q = nq }
        check('note questions stay in range and change', okq)
        check('any octave is right', isRight({ pitch: 60 }, 84) && !isRight({ pitch: 60 }, 61) && isRight({ pitch: 66 }, 42))
        check('stars', starsFor(0) === 0 && starsFor(10) === 1 && starsFor(42) === 5)
        check('staff draws', staffSvg(60, 'treble').includes('ellipse') && staffSvg(43, 'bass').includes('ellipse'))
        const was = screen
        startQuiz(NOTE_GAMES[0])
        const first = quiz.q, t0 = performance.now()
        const wrong = (first.pitch + 1)
        quizPress(wrong)
        const afterWrong = quiz.score === 0 && quiz.q === first
        quizPress(first.pitch + 12)
        const afterRight = quiz.score === 1 && quiz.q !== first
        const noHint = quizHintPitches(t0 + 1000).length === 0
        quiz.askedAt = t0
        const hints = quizHintPitches(t0 + 6000)
        const hintOk = hints.length > 0 && hints.every((p) => pitchClass(p) === pitchClass(quiz.q.pitch))
        updateQuiz(quiz.until + 1)
        check('a note game round', afterWrong && afterRight && noHint && hintOk && quiz.over && !$('quizAgain').classList.contains('hidden'))
        localStorage.removeItem('lumi.game.' + NOTE_GAMES[0].id)
        showScreen(was)
      }
      {
        // the tester's report: with no light service only the next keys light, and the style shows
        const sent = [], fake = { name: 'LUMI Keys BLOCK', state: 'connected', send: (m) => sent.push([...m]) }
        const out0 = midiOutput, style0 = lightStyle()
        await openLibrary('twinkle.xml')
        cancelSongGuide()
        leaveApiMode()
        midiOutput = fake
        // A hidden paused player schedules a frame after 250 ms, plus the time
        // to paint it. Observe a real frame for every sample instead of racing it.
        const afterLightUpdate = async (changed) => {
          const end = performance.now() + 2500
          while (!changed() && performance.now() < end) await new Promise((r) => setTimeout(r, 20))
          return changed()
        }
        const sampleLights = () => {
          const before = lastFrame
          return afterLightUpdate(() => lastFrame > before)
        }
        check('the light port gets a player frame', await sampleLights())
        // it never answered, so its own colours were left alone
        const blanked = !sent.some((m) => m[0] === 0xf0 && m[4] === 0x77 && m[6] === 0x10 && (m[7] & 0x0f) === 0)
        const next = new Set([...player.activeNotes(), ...player.upcomingNotes()].map((n) => n.pitch))
        const lit = [...litNotes.keys()]
        check('only the next keys are lit', blanked && !framesDrive() && lit.length > 0 && lit.length <= 4 && lit.every((p) => next.has(p)), lit.join())
        const velAt = async (st) => {
          setLightStyle(st, false)
          const updated = await sampleLights()
          check('the next key has a velocity for ' + st, updated && litNotes.has(lit[0]))
          return litNotes.get(lit[0])
        }
        const vels = [await velAt('Piano'), await velAt('Stage'), await velAt('User')]
        check('the light style changes the keys', new Set(vels).size >= 2, vels.join())
        showScreen('home')
        await afterLightUpdate(() => litNotes.size === 0)
        check('nothing lit away from a song', litNotes.size === 0, litNotes.size)
        sent.length = 0
        leaveApiMode()
        midiOutput = out0
        syncOwnColours()
        check('the keyboard\'s link goes with its port', !blockLinks.has(fake))
        setLightStyle(style0, false)
        song = null; player = null
      }
      if (!midiInput2 && !document.hidden) {
        // the page's own key lights on two joined LUMI Keys, each on its own Bluetooth link (two ports): each link
        // lights the block that answers on it, the row's frame split 24 keys per block, left to right
        const keep = [...blockLinks], daemon0 = daemon, got = {}
        const fakeLink = (...owned) => ({
          info: { blocks: [{ serial: 'LKBTESTLEFT', index: 15 }, { serial: 'LKBTESTRIGHT', index: 61 }], keys: 48, models: ['keys24', 'keys24'], indices: [15, 61], master: 15, joined: true, minOffset: 0 },
          noReply: false, on: false, fail: false, fed: 0, wantDark: false, octave: null,
          lightsState() { return !this.on ? 'idle' : this.fail ? 'failed' : 'ready' },
          lightsDetails() { return this.on ? owned.map((serial) => ({ serial, state: this.fail ? 'failed' : 'ready', reason: this.fail ? 'timeout' : null })) : [] },
          startLights() { this.on = true }, stopLights() { this.on = false },
          setKeyFrame(serial, colors) { got[serial] = colors; return true },
          feed() { this.fed++; return true }, indices() { return [] }, setDark() {}, flush() {}, lowestNote() { return null }, setApi() {}
        })
        const left = fakeLink('LKBTESTLEFT'), right = fakeLink('LKBTESTRIGHT')
        daemon = null
        blockLinks.clear()
        blockLinks.set({ name: 'left' }, { link: left, slot: 0, port: { name: 'left' } })
        blockLinks.set({ name: 'right' }, { link: right, slot: 2, port: { name: 'right' } })
        Object.assign(pageLights, { ready: false, gaveUp: false, sig: '' })
        syncPageLights()
        check('in-app lights start on both links and drive the row', left.on && right.on && framesDrive() && !noteLightsOnly() && lightSink.canSend())
        sendKeys(Array.from({ length: 48 }, (_, i) => [i, 0, 0]))
        const l = got.LKBTESTLEFT, r = got.LKBTESTRIGHT
        check('the row\'s frame splits 24 keys per block', l?.length === 24 && r?.length === 24 && l[0][0] === 0 && l[23][0] === 23 && r[0][0] === 24 && r[23][0] === 47)
        delete got.LKBTESTLEFT
        sendKeys(Array.from({ length: 48 }, (_, i) => [i, 0, 0]))
        check('an unchanged frame isn\'t sent again', !got.LKBTESTLEFT)
        blocksFeed([0xf0, 0xf7], 2)
        check('the row\'s second input feeds only its own link', right.fed === 1 && left.fed === 0)
        daemon = { ready: true, frameCapable: false, count: 2 }
        syncPageLights()
        check('an old light service stops in-app renderers on both links', !left.on && !right.on && noteLightsOnly())
        daemon = null
        syncPageLights()
        check('in-app lights return when the light service leaves', left.on && right.on && pageDrives())
        // only the left block's port connected: the right block has no link and the row can't get ready
        blockLinks.delete([...blockLinks.keys()].find((k) => k.name === 'right'))
        right.on = false
        syncPageLights()
        check('a joined block no link reaches keeps the row waiting, on a timer', !framesDrive() && pageLights.pending && rowWait.timer != null && pageLights.waiting.join() === 'LKBTESTRIGHT')
        rowWait.expired = true
        syncPageLights()
        check('the row gives up waiting: note lights and dark mode', !framesDrive() && pageLights.gaveUp && !pageLights.pending && !left.on && rowWait.timer == null, pageLights.why)
        syncPageLights()
        check('the same row doesn\'t try again', pageLights.gaveUp && !left.on)
        // the right block's link connects late: another row, its own try
        blockLinks.set({ name: 'right' }, { link: right, slot: 2, port: { name: 'right' } })
        syncPageLights()
        check('a link that comes late gets the row a new try', !pageLights.gaveUp && left.on && right.on && framesDrive())
        right.fail = true
        syncPageLights()
        check('a block that can\'t run the program puts the keyboard back on note lights', !framesDrive() && pageLights.gaveUp && !left.on && !right.on)
        right.fail = false
        syncPageLights()
        check('a failed row isn\'t tried again while it stays the same', pageLights.gaveUp && !left.on && !right.on)
        const usb = fakeLink('LKBTESTLEFT', 'LKBTESTRIGHT')
        blockLinks.clear()
        blockLinks.set({ name: 'usb' }, { link: usb, slot: 0 })
        resetPageLightsTry()
        syncPageLights()
        sendKeys(Array.from({ length: 48 }, (_, i) => [i, 10, 0]))
        check('one USB link sends both halves of a joined row', pageDrives() &&
          pageLights.blocks.every(({ link }) => link === usb) && got.LKBTESTLEFT?.[0][1] === 10 && got.LKBTESTRIGHT?.[0][0] === 24)
        blockLinks.clear()
        for (const [k, v] of keep) blockLinks.set(k, v)
        daemon = daemon0
        Object.assign(pageLights, { gaveUp: false, why: '' })
        rowWait.reset()
        syncPageLights()
      }
      check('names', [['ROLI Piano', 49], ['ROLI ROLI Piano', 49], ['ROLI Piano M', 24], ['LUMI Keys BLOCK', 24], ['Piano M', 24], ['USBMidi2-ACX', 24]].every(([n, k]) => keysFromName(n) === k))

      const end = (low, p, base) => JSON.stringify(readEndKeys(low, p, base))
      check('end keys 24', end(48, 71, 48) === '{"done":true,"shift":0,"keys":24}', end(48, 71, 48))
      check('end keys 49', end(36, 84, 48) === '{"done":true,"shift":-12,"keys":49}', end(36, 84, 48))
      check('end keys wrong', end(48, 72, 48) === '{"low":72}' && end(null, 50, 48) === '{"low":null,"wrong":50}', end(48, 72, 48))

      const mk = (ps) => ps.map((pitch, i) => ({ pitch, start: i, dur: 0.5, vel: 100, hand: pitch < 60 ? 'left' : 'right' }))
      const span = mk([36, 48, 60, 72, 84])
      check('fit 49 whole span', fitWindow(span, 49) === 36, fitWindow(span, 49))
      check('fit 24 unchanged', fitWindow(mk([60, 62, 64])) === 48 || fitWindow(mk([60, 62, 64])) === 60, fitWindow(mk([60, 62, 64])))
      const parted = { notes: span, duration: 6, windows: [{ at: 0 }, { at: 2 }] }
      const p49 = new Player({ getCtx: audioContext })
      p49.windowKeys = 49
      p49.load(parted)
      const p24 = new Player({ getCtx: audioContext })
      p24.load(parted)
      check('window parts', !p49._parts && !!p24._parts && p49.playableNotes().length === 5)

      const saved = { keysFor: settings.kbKeysFor, baseFor: settings.kbBaseFor, last: settings.kbLast, pick: settings.kbPort, zero: settings.kbZero, oct: kbOctave, set: kbSetAt, input: midiInput, output: midiOutput, midi, player, song, step: setup.step }
      // real MIDI bytes through ports the app binds as it would real ones: nothing here reaches a keyboard
      const fakePort = (name) => ({ name, manufacturer: '', state: 'connected', sent: [], onmidimessage: null, send(m) { this.sent.push(m) } })
      const plug = (...names) => {
        midi = { inputs: new Map(names.map((n) => [n, fakePort(n)])), outputs: new Map(names.map((n) => [n, fakePort(n)])) }
        bindMidiPorts()
        return midi
      }
      const on = (p) => midi.inputs.get(midiInput.name).onmidimessage({ data: new Uint8Array([0x90, p, 100]) })
      const off = (p) => midi.inputs.get(midiInput.name).onmidimessage({ data: new Uint8Array([0x80, p, 0]) })
      const tap = (p) => { on(p); off(p) }
      const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      const fresh = () => {
        Object.assign(settings, { kbKeysFor: {}, kbBaseFor: {}, kbLast: '', kbPort: '', kbZero: 48 })
        leaveApiMode(); kbOctave = 0; kbSetAt = 0; midiInput = null; midiOutput = null; player = null; song = null
        held.clear(); letGoAt.clear(); pressedAt.clear(); lastFarAt = -Infinity; octaveMiss = { offset: 0, pitches: [] }
      }
      const musicNotes = mk([60, 62, 64, 65, 67, 69, 71, 72, 74, 76])
      const open = (notes = musicNotes) => {
        song = { title: 'Test', artist: '', file: 'selftest-keys.xml', tempo: 120, duration: 12, notes: notes.map((n) => ({ ...n })) }
        player = new Player({ getCtx: audioContext })
        loadIntoPlayer(song)
      }
      try {
        if (!IS_NATIVE_HOST) {
          fresh()
          const input = fakePort('LUMI Keys BLOCK'), output = fakePort('LUMI Keys BLOCK')
          const access = { inputs: new Map([[0, input]]), outputs: new Map([[0, output]]) }
          let attempts = 0
          output.open = async () => { attempts++; throw new Error('Port in use') }
          midi = access
          bindMidiPorts()
          await wait(0)
          bindMidiPorts()
          check('busy output leaves the keyboard playable and reports lights unavailable', midiInput === input &&
            !midiOutput && !midiOpening && attempts === 1 && $('daemonState').textContent.includes('lights are unavailable'))
          output.open = async () => { output.connection = 'open' }
          retryMidiOpen()
          await wait(0)
          check('retry restores the light port', midiInput === input && midiOutput === output && !midiOutputFailure)
          access.sysexEnabled = false
          syncOwnColours()
          check('without SysEx the same port can still send note lights', !blockLinks.has(output) &&
            lightFallbackMessage().includes('Using MIDI note lights.') && noteRoute(60)?.[0] === output)
        }
        // The reporter's case: setup long since skipped, the keyboard called "USBMidi2-ACX" next to a loopback
        fresh()
        plug('Loopback', 'USBMidi2-ACX')
        check('skipped setup binds the piano, no lights yet', midiInput.name === 'USBMidi2-ACX' && !midiOutput && kbKeys() === 24 && (!IS_WIN || setupLightsState() === 'no-light-port') && canChooseLights(), setupLightsState())
        check('no "no keyboard found" for a keyboard that plays', !IS_WIN || $('daemonState').textContent === 'Off: choose your keyboard below', $('daemonState').textContent)
        tap(36)
        await wait(NOTES_TOGETHER_MS + 100)
        tap(84)
        await wait(NOTES_TOGETHER_MS + 100)
        tap(36)
        check('notes far apart in time don\'t decide', kbKeys() === 24, kbKeys())
        fresh()
        plug('Loopback', 'USBMidi2-ACX')
        on(36); on(84); off(36); off(84)
        check('one pair doesn\'t decide', kbKeys() === 24, kbKeys())
        await wait(NOTES_TOGETHER_MS + 100)
        on(36); on(84); off(36); off(84)
        got = keysRange()
        check('a second pair teaches 49', kbKeys() === 49 && settings.kbKeysFor['USBMidi2-ACX'] === 49 && got === 'C2–C6', got)
        check('49 keys alone earn no light notes', !midiOutput)
        settings.kbPort = 'USBMidi2-ACX'
        bindMidiPorts()
        check('choosing it by name does', midiOutput && midiOutput.name === 'USBMidi2-ACX' && !canChooseLights())
        kbSetAt = 0
        for (const p of [36, 84, 60, 84, 36, 83]) tap(p)
        check('both ends no longer flip the window', kbBase() === 36, kbBase())

        // What must not teach it: a 25-key C to C; a key held across an octave press; a 24-key name
        fresh()
        plug('MPK mini')
        for (let i = 0; i < 2; i++) { on(48); on(72); off(48); off(72); await wait(NOTES_TOGETHER_MS + 20) }
        check('both ends of 25 keys stay 25-ish', kbKeys() === 24, kbKeys())
        fresh()
        plug('USBMidi2-ACX')
        on(48)
        await wait(NOTES_TOGETHER_MS + 100)
        tap(84)
        await wait(NOTES_TOGETHER_MS + 100)
        tap(84)
        off(48)
        check('a key held across octave presses doesn\'t teach it', kbKeys() === 24, kbKeys())
        fresh()
        plug('USBMidi2-ACX')
        tap(50)
        await wait(500)     // the octave button
        tap(76); tap(79)
        check('one octave press with a chord after it doesn\'t teach it', kbKeys() === 24, kbKeys())
        fresh()
        plug('USBMidi2-ACX')
        lastFarAt = performance.now() - FAR_AGAIN_MS - 1000
        tap(36); tap(84)
        check('a far pair long ago doesn\'t add up', kbKeys() === 24, kbKeys())
        fresh()
        plug('LUMI Keys BLOCK')
        for (let i = 0; i < 3; i++) { on(48); on(84); off(48); off(84); await wait(NOTES_TOGETHER_MS + 20) }
        check('a named 24-key keyboard never grows', kbKeys() === 24 && !settings.kbKeysFor['LUMI Keys BLOCK'], kbKeys())
        fresh()
        plug('USBMidi2-ACX')
        learnKeyCount(24)
        for (let i = 0; i < 2; i++) { on(48); on(84); off(48); off(84); await wait(NOTES_TOGETHER_MS + 20) }
        check('a measured 24 sticks on a nameless port', kbKeys() === 24 && settings.kbKeysFor['USBMidi2-ACX'] === 24, kbKeys())
        fresh()
        plug('LUMI Keys BLOCK')
        learnKeyCount(24)
        check('a telling name stores nothing', !('LUMI Keys BLOCK' in settings.kbKeysFor))

        // 24 keys fit each song as they always did
        fresh()
        plug('LUMI Keys BLOCK')
        check('24 keys never stay put', keysStayAt() === null, keysStayAt())
        open(mk([72, 74, 76, 77, 79]))
        check('24 keys still fit the song', player.windowStart === fitWindow(song.notes) && kbBase() === player.windowStart, player.windowStart)

        // A restart remembers where the keys were and how many, before the keyboard is even on
        fresh()
        plug('USBMidi2-ACX')
        on(36); on(84); off(36); off(84)
        await wait(NOTES_TOGETHER_MS + 100)
        on(36); on(84); off(36); off(84)
        leaveApiMode(); midi = null; midiInput = null; midiOutput = null; kbOctave = 0
        restoreKeysAt()
        check('restart keeps length and position', kbKeys() === 49 && kbBase() === 36, kbKeys() + ' keys at ' + kbBase())
        applyKeyCount()
        check('restart screen has 49', $('obKeys').children.length === 29)
        open()
        check('a song stays on the keys', player.windowKeys === 49 && player.windowStart === 36 && kbBase() === 36, player.windowStart)
        open(mk([60, 72, 84, 85, 90, 96]))
        check('even a song that fits better higher', player.windowStart === 36 && kbBase() === 36 && player.accompanimentNotes().length === 3, player.windowStart)
        const parts = { title: 'Test', artist: '', file: 'selftest-keys.xml', duration: 12, notes: mk([36, 96]), windows: [{ at: 0 }, { at: 1 }] }
        song = parts
        loadIntoPlayer(song)
        check('and a song in parts doesn\'t move it', !player._parts && player.windowAt(5) === 36)

        // What a long keyboard says about notes off its keys, and hands left with nothing to play
        fresh()
        settings.kbKeysFor[''] = 49
        kbOctave = -1
        rememberKeysAt()
        applyKeyCount()
        open(mk([48, 50, 60, 62, 96]))
        await wait(1700)
        got = $('status').textContent
        check('notes off the keys are mentioned', /^1 note sits above your keys/.test(got), got)
        player.setHandFilter('left')
        shiftOctave(1)
        check('a hand still on the keys stays', player.handFilter === 'left' && kbBase() === 48, player.handFilter)
        shiftOctave(1)
        got = $('status').textContent
        check('a hand off the keys falls back to both', player.handFilter === 'both' && got === 'The left-hand part is off your keys: use the octave buttons on your keyboard', got)
        check('a hand the song hasn\'t got is still that', noHandPart('right') !== noHandPart('left') || song.notes.every((n) => n.hand !== 'right'))
        // none of the song on the keys: no verdict on the playing, and a lesson step isn't done
        const before = !$('results').classList.contains('hidden')
        onFinish({ mode: 'PRACTISE', totalNotes: 0, starRating: 0, overallAccuracy: 0 })
        got = $('status').textContent
        check('no notes on the keys gives no results', !before && $('results').classList.contains('hidden') && /^None of this song/.test(got), got)
        // Settings: going long keeps where the keys were last followed
        fresh()
        kbOctave = -1
        $('kbKeys').value = '49'
        $('kbKeys').onchange({ target: $('kbKeys') })
        check('choosing 49 keeps the keys where they are', kbKeys() === 49 && keysAt() === 36 && kbBase() === 36, keysAt())
        check('no brand names in the list', !/roli|lumi|piano m/i.test($('kbKeys').textContent), $('kbKeys').textContent)

        // Unplugged and back: nothing redraws, nothing is lost
        fresh()
        plug('ROLI Piano')
        kbSetAt = 0
        tap(36)
        open()
        const start = player.windowStart
        check('a port named ROLI Piano is 49 and follows', kbKeys() === 49 && start === 36, start)
        midi.inputs.get('ROLI Piano').state = 'disconnected'
        midi.outputs.get('ROLI Piano').state = 'disconnected'
        bindMidiPorts()
        check('unplugged keeps 49', !midiInput && kbKeys() === 49 && player.windowKeys === 49 && player.windowStart === start)
        plug('ROLI Piano')
        check('replugged keeps the window', kbKeys() === 49 && player.windowStart === start && kbBase() === start, player.windowStart)

        // Choosing a port: remembered, waits when unplugged, each keyboard keeps its own count
        fresh()
        settings.kbPort = 'USBMidi2-ACX'
        plug('LUMI Keys BLOCK')
        check('choice unplugged: nobody else takes over', !midiInput && !midiOutput)
        fillKbPorts()
        check('choice unplugged is listed', [...$('kbPort').options].some((o) => o.value === 'USBMidi2-ACX' && /not connected/.test(o.textContent)) && $('kbPort').value === 'USBMidi2-ACX')
        plug('LUMI Keys BLOCK', 'USBMidi2-ACX')
        check('choice replugged binds and lights', midiInput.name === 'USBMidi2-ACX' && midiOutput.name === 'USBMidi2-ACX')
        learnKeyCount(49)
        settings.kbPort = 'LUMI Keys BLOCK'
        bindMidiPorts()
        check('another keyboard goes by its own count', kbKeys() === 24 && settings.kbKeysFor['USBMidi2-ACX'] === 49, kbKeys())
        settings.kbPort = 'USBMidi2-ACX'
        bindMidiPorts()
        check('and back', kbKeys() === 49)
        on(60)
        midi.inputs.get('USBMidi2-ACX').onmidimessage({ data: new Uint8Array([0xb0, 64, 127]) })
        settings.kbPort = 'LUMI Keys BLOCK'
        bindMidiPorts()
        check('switching input lets go of keys and pedal', held.size === 0 && !sustainDown())
        check('settings list counts the keyboard', $('kbKeys').value === '0' && /24/.test($('kbKeys').options[0].textContent), $('kbKeys').value)
        fresh()
        settings.kbKeysFor[''] = 49
        plug('USBMidi2-ACX')
        check('a count chosen before plugging in carries over', kbKeys() === 49 && settings.kbKeysFor['USBMidi2-ACX'] === 49 && !('' in settings.kbKeysFor))
        fresh()
        plug('Casio USB MIDI')
        check('a keyboard that can\'t light says so', !IS_WIN || (!midiOutput && !canChooseLights() && $('daemonState').textContent === 'Off for this keyboard'), $('daemonState').textContent)

        // Setup on a keyboard with no name to go by, with a song already open
        fresh()
        plug('USBMidi2-ACX')
        open()
        Object.assign(setup, { step: SETUP_STEPS.indexOf('connect'), ranging: true, lowKey: null, wrongKey: null, rangeDone: false })
        kbSetAt = 0
        for (const p of [36, 84]) { calibrateFromNote(p); onSetupKey(p) }
        got = keysRange()
        check('setup learns 49', setup.rangeDone && kbKeys() === 49 && settings.kbKeysFor['USBMidi2-ACX'] === 49 && got === 'C2–C6' && settings.kbBaseFor['USBMidi2-ACX'] === 36 && player.windowStart === 36, got)
        check('screen has 49', $('obKeys').children.length === 29 && $('obKeys').classList.contains('long'))
        const base = kbBase()
        kbSetAt = 0      // past the moment an octave change is still landing
        for (const p of [36, 84, 60, 84, 36, 83]) calibrateFromNote(p)
        check('both ends don\'t move the window', kbBase() === base && base === 36, kbBase())
        calibrateFromNote(96)
        check('octave button still followed', kbBase() === 48 && settings.kbBaseFor['USBMidi2-ACX'] === 48, kbBase())
        shiftOctave(-1)
        check('− lines the screen up', kbBase() === 36 && settings.kbBaseFor['USBMidi2-ACX'] === 36 && player.windowStart === 36, kbBase())
        for (let i = 0; i < 8; i++) shiftOctave(-1)
        check('− stops at the lowest note', kbBase() === 0, kbBase())
        for (let i = 0; i < 12; i++) shiftOctave(1)
        check('+ stops at the highest note', kbBase() + 48 <= 127 && kbBase() + 60 > 127, kbBase())
        Object.assign(setup, { lowKey: null, rangeDone: false })

        // Octave-off notes: a plain slip doesn't move a long keyboard's screen, a real shift does
        fresh()
        plug('ROLI Piano')
        kbSetAt = 0
        tap(36)
        open()
        octaveMiss = { offset: 0, pitches: [] }
        const wanted = new Set([72])
        checkOctaveMismatch(60, wanted); checkOctaveMismatch(60, wanted); checkOctaveMismatch(60, wanted)
        check('three slips on one key stay put', kbBase() === 36, kbBase())
        checkOctaveMismatch(60, wanted)
        check('a fourth moves the screen', kbBase() === 24, kbBase())
        // a chord has only two octave-off notes to give
        fresh()
        plug('ROLI Piano')
        kbSetAt = 0
        tap(48)
        const chord = new Set([60, 64])
        checkOctaveMismatch(72, chord); checkOctaveMismatch(76, chord)
        check('two presses of a chord stay put', kbBase() === 48, kbBase())
        checkOctaveMismatch(72, chord)
        check('the third follows the keys', kbBase() === 60, kbBase())
        // and in Play, through the real note path, with the song running on a test clock
        fresh()
        plug('ROLI Piano')
        kbSetAt = 0
        tap(36)
        const clk = { currentTime: 100, state: 'running', baseLatency: 0, outputLatency: 0 }
        song = { title: 'Test', artist: '', file: 'selftest-keys.xml', tempo: 120, duration: 40, notes: [72, 74, 76, 77, 79, 81].map((pitch, i) => ({ pitch, start: i * 2, dur: 1.8, vel: 90, hand: 'right' })) }
        player = new Player({ getCtx: () => clk })
        loadIntoPlayer(song)
        player.setMode('PLAY'); player.setCountIn(0); player.play()
        // The previous light test left the UI on Home. Neither a real note
        // nor a setup check should score against a player behind another screen.
        showScreen('home'); tap(72)
        check('Home cannot score against the player', screen === 'home' && player.score.hits === 0)
        showScreen('play')
        for (let i = 0; i < 3; i++) { clk.currentTime = 100.2 + i * 2; player.tick(); tap(song.notes[i].pitch - 12) }
        check('Play notices the keys moved', kbBase() === 24, kbBase())
        player.pause()
        // notes the keys can't reach don't count: someone playing along an octave down is fine
        fresh()
        plug('ROLI Piano')
        kbSetAt = 0
        tap(36)
        clk.currentTime = 200
        song = { title: 'Test', artist: '', file: 'selftest-keys.xml', tempo: 120, duration: 40, notes: [88, 89, 90, 91, 92, 93].map((pitch, i) => ({ pitch, start: i * 2, dur: 1.8, vel: 90, hand: 'right' })) }
        player = new Player({ getCtx: () => clk })
        loadIntoPlayer(song)
        player.setMode('PLAY'); player.setCountIn(0); player.play()
        for (let i = 0; i < 3; i++) { clk.currentTime = 200.2 + i * 2; player.tick(); tap(song.notes[i].pitch - 12) }
        check('notes off the keys don\'t move the screen', kbBase() === 36, kbBase())
        player.pause()
        showScreen('home')
        // a press that hits its note clears the count
        fresh()
        plug('ROLI Piano')
        kbSetAt = 0
        tap(36)
        checkOctaveMismatch(60, wanted); checkOctaveMismatch(62, new Set([74]))
        checkOctaveMismatch(72, wanted)
        check('a right note clears the count', octaveMiss.pitches.length === 0 && kbBase() === 36)

        fresh()
        settings.kbKeysFor[''] = 49
        applyKeyCount()
        const sent = [], fake = { send: (m) => sent.push(m) }
        const ms = midiLightSweep(fake)
        await new Promise((r) => setTimeout(r, ms + 150))
        const count = new Map()
        for (const [st, p] of sent) count.set(p, (count.get(p) || 0) + (st === 0x90 ? 1 : -1))
        check('light sweep covers 49', count.size === 49 && [...count.values()].every((c) => c === 0) && ms < 1600, count.size + ' keys, ' + ms + ' ms')

        for (const view of ['CASCADE', 'RAINBOW', 'COLORNOTE', 'CLASSIC']) {
          const c = document.createElement('canvas')
          c.width = 1280; c.height = 720
          const notes = mk([36, 37, 60, 83, 84]).map((n) => ({ ...n, start: n.start * 0.2 + 0.2 }))
          const geo = drawScene(c.getContext('2d'), 1280, 720, { view, noteLabels: 'names', windowStart: 36, notes, position: 0, activeNotes: [], upcomingNotes: [], held: new Set([36, 84]), needPitches: new Set() })
          const inOrder = geo.keys.every((k, i) => k.pitch === 36 + i && (i === 0 || k.lx0 > geo.keys[i - 1].lx0))
          const ends = geo.keyAt(geo.keys[0].cx) === 0 && geo.keyAt(geo.keys[48].cx) === 48
          const onCanvas = geo.keys[0].x >= 0 && geo.keys[48].x + geo.keys[48].w <= 1280
          check('view ' + view, geo.keys.length === 49 && geo.keyCount === 49 && inOrder && ends && onCanvas)
        }
      } finally {
        Object.assign(settings, { kbKeysFor: saved.keysFor, kbBaseFor: saved.baseFor, kbLast: saved.last, kbPort: saved.pick, kbZero: saved.zero })
        kbOctave = saved.oct
        kbSetAt = saved.set
        midi = saved.midi
        midiInput = saved.input
        leaveApiMode()
        midiOutput = saved.output
        player = saved.player
        song = saved.song
        held.clear(); letGoAt.clear(); pressedAt.clear(); lastFarAt = -Infinity; setSustain(false)
        octaveMiss = { offset: 0, pitches: [] }
        Object.assign(setup, { step: saved.step, lowKey: null, wrongKey: null, rangeDone: false })
        saveSettings()
        applyKeyCount()
        fillKbPorts()
      }
      check('Settings still reads a real state', IS_WIN || $('daemonState').textContent === 'checking…', $('daemonState').textContent)
      check('back to 24', kbKeys() === 24 && drawScene(document.createElement('canvas').getContext('2d'), 800, 400, { view: 'CASCADE', windowStart: 48, notes: [] }).keys.length === 24)

      // a MIDI file through the same import as the Add a song sheet: two tracks, one per hand
      const vlq0 = [0]
      const track = (notes) => {
        const ev = []
        for (const p of notes) ev.push(...vlq0, 0x90, p, 90, 0x83, 0x60, 0x80, p, 0)
        ev.push(...vlq0, 0xff, 0x2f, 0)
        return [0x4d, 0x54, 0x72, 0x6b, 0, 0, ev.length >> 8, ev.length & 255, ...ev]
      }
      const smf = new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 2, 1, 0xe0, ...track([60, 64, 67, 72]), ...track([36, 43])])
      for (const name of ['Someone - Test Song.mid', 'Someone - Test Song.midi']) {
        const imp = await importFile(new File([smf], name), { lookup: false })
        const song = imp.song || imp
        const ps = song.notes.map((n) => n.pitch + (n.hand === 'left' ? 'L' : 'R')).sort().join(',')
        check('midi file ' + name.split('.').pop(), ps === '36L,43L,60R,64R,67R,72R' && /Test Song/.test(song.title), ps + ' title=' + song.title)
      }
    }

    // ---------- two keyboards ----------
  // Real MIDI bytes through stand-in ports. Skipped with a light service: it could move real keys.
  if (!daemon) {
    const check = (what, ok, got) => console.log('SELFTEST two keyboards ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const keep = { midi, midiInput, midiOutput, midiInput2, midiOutput2, player, song, kbOctave, kbPort: settings.kbPort, kbKeysFor: settings.kbKeysFor, kbBaseFor: settings.kbBaseFor, kbPair: settings.kbPair, kbZero: settings.kbZero, kbLast: settings.kbLast, kbLightsSwap: settings.kbLightsSwap, step: setup.step, open: setup.open }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const port = (id, name = 'LUMI Keys BLOCK') => ({ id, name, manufacturer: 'ROLI', state: 'connected', sent: [], onmidimessage: null, send(m) { this.sent.push([...m]) } })
    let ins, outs
    const plug = (inList, outList) => {
      ins = inList; outs = outList
      midi = { inputs: new Map(ins.map((p) => [p.id, p])), outputs: new Map(outs.map((p) => [p.id, p])) }
      bindMidiPorts()
    }
    const bytes = (i, ...b) => ins[i].onmidimessage({ data: new Uint8Array(b) })
    const twins = () => plug([port('in-a'), port('in-b')], [port('out-a'), port('out-b')])
    try {
      Object.assign(settings, { kbPort: '', kbKeysFor: {}, kbBaseFor: {}, kbPair: {}, kbZero: 48, kbLast: '', kbLightsSwap: false })
      leaveApiMode(); kbOctave = 0; midiInput = null; midiOutput = null; midiInput2 = null; midiOutput2 = null; player = null; song = null
      held.clear(); letGoAt.clear()
      plug([port('in-a')], [port('out-a')])
      check('one keyboard stays one keyboard', !midiInput2 && kbKeys() === 24 && midiInput === ins[0] && midiOutput === outs[0])
      twins()
      check('two named inputs pair up with their own outputs', midiInput === ins[0] && midiInput2 === ins[1] && midiOutput === outs[0] && midiOutput2 === outs[1] && kbKeys() === 48)
      check('both are heard', !!ins[0].onmidimessage && !!ins[1].onmidimessage)
      // both at the same octave, by default: the right one continues the left
      bytes(0, 0x90, 60, 100); bytes(1, 0x90, 60, 100)
      check('same note from each is two keys in the row', held.has(60) && held.has(84), [...held].join(','))
      check('two voices, on separate channels', !!voiceState(0, 60) && !!voiceState(16, 84))
      const glide0 = settings.glide
      settings.glide = true      // bend from rocking a key is off by default
      bytes(0, 0xe0, 0, 127)
      check('one keyboard\'s bend leaves the other alone', voiceState(0, 60).bend !== voiceState(16, 84).bend, voiceState(0, 60).bend + ' vs ' + voiceState(16, 84).bend)
      settings.glide = glide0
      bytes(0, 0x80, 60, 0)
      check('letting go on one keeps the other sounding', !held.has(60) && held.has(84) && !!voiceState(16, 84))
      bytes(1, 0x80, 60, 0)
      check('and then the other', held.size === 0)
      // one pedal let go doesn't lift the other
      bytes(0, 0xb0, 64, 127); bytes(1, 0xb0, 64, 127); bytes(1, 0xb0, 64, 0)
      check('a pedal held on one stays down', sustainDown())
      bytes(0, 0xb0, 64, 0)
      check('and comes up when both have let go', !sustainDown())
      // a note let go after the row moved still ends the note it started
      bytes(1, 0x90, 50, 100)
      const started = [...held][0]
      setKeyboardWindow(kbBase() + 12)
      bytes(1, 0x80, 50, 0)
      check('a key let go after moving ends the right note', !held.has(started) && held.size === 0, started)
      setKeyboardWindow(48)
      // the right-hand keyboard's own octave button: its notes come from elsewhere now
      bytes(1, 0x90, 80, 100); bytes(1, 0x80, 80, 0)
      check('a keyboard that moved itself is followed', pair.low[1] === 60 || pair.low[1] === 72, pair.low[1])
      pair.low = [48, 48]
      // setup: which port pressed what says which is where, here plugged the other way round and an octave apart
      setup.open = true; setup.step = SETUP_STEPS.indexOf('connect')
      Object.assign(setup, { sidesDone: false, ranging: false })
      const press = (i, raw) => { bytes(i, 0x90, raw, 100); const p = [...setup.pressOf.keys()].pop(); onSetupKey([...held].pop()); bytes(i, 0x80, raw, 0); return p }
      pair.low = [60, 48]     // the left-hand port's keys sit an octave higher
      press(1, 50)
      check('setup: one key on the left keyboard says which is which', setup.sidesDone && pair.side[1] === 0 && pair.side[0] === 1 && pair.low[1] === 48 && pair.low[0] === 60, 'sides ' + pair.side + ' from ' + pair.low)
      setup.open = false
      setKeyboardWindow(48)
      bytes(1, 0x90, 48, 100); bytes(0, 0x90, 60, 100)
      check('its far-left key is the row\'s first, the other\'s first is 24 on', held.has(48) && held.has(72), [...held].join(','))
      bytes(1, 0x80, 48, 0); bytes(0, 0x80, 60, 0)
      // lights go to the keyboard that key is on, at the note it plays there
      for (const o of outs) o.sent.length = 0
      updateNoteLights(new Map([[50, 127], [75, 110]]))
      check('light notes go to the right keyboard', JSON.stringify(outs[1].sent) === '[[144,50,127]]' && JSON.stringify(outs[0].sent) === '[[144,63,110]]', JSON.stringify(outs[0].sent) + ' ' + JSON.stringify(outs[1].sent))
      updateNoteLights(new Map())
      check('and come off there', outs[1].sent.at(-1)[0] === 128 && outs[0].sent.at(-1)[0] === 128 && !litNotes.size)
      swapLights()
      for (const o of outs) o.sent.length = 0
      updateNoteLights(new Map([[50, 127]]))
      check('swapping sends them to the other, for the key on the same keyboard', JSON.stringify(outs[0].sent) === '[[144,50,127]]' && !outs[1].sent.length, JSON.stringify(outs[0].sent))
      updateNoteLights(new Map())
      swapLights()
      check('what setup found is kept', settings.kbPair['in-b'] && settings.kbPair['in-b'].side === 0 && settings.kbPair['in-a'].low === 60, JSON.stringify(settings.kbPair))
      // a song fits the 48 keys and the row moves to it
      song = await loadSongFile({ name: 'fur-elise.xml', text: async () => (await fetch('songs/fur-elise.xml')).text() })
      song.file = 'fur-elise.xml'
      startSong()
      check('the screen shows 48 keys', player.windowKeys === 48 && kbKeys() === 48)
      check('and the song is on them', song.notes.every((n) => n.pitch >= kbBase() && n.pitch < kbBase() + 48), keysRange())
      const sendBase = kbBase()
      bytes(1, 0x90, 48, 100)
      check('the far-left key plays where the row starts', held.has(sendBase), sendBase)
      bytes(1, 0x80, 48, 0)
      shiftOctave(1)
      check('− and + move the row', kbBase() === sendBase + 12)
      shiftOctave(-1)
      for (let i = 0; i < 12; i++) shiftOctave(1)
      check('the row stops at the top of MIDI', kbBase() + 47 <= 127 && kbOctave <= 5, kbBase())
      setKeyboardWindow(48)
      player.pause?.()
      showScreen('home')
      player = null; song = null
      // unplugging one leaves the other playing as 24 keys
      plug([ins[0]], [outs[0]])
      check('unplugging one leaves a 24-key keyboard', !midiInput2 && kbKeys() === 24 && midiInput === ins[0] && $('kbKeys').disabled === false)
      bytes(0, 0x90, 60, 100)
      check('which plays its plain notes', held.has(60))
      bytes(0, 0x80, 60, 0)
      // a chosen port means one keyboard, even with two plugged in
      twins()
      settings.kbPort = 'LUMI Keys BLOCK'
      bindMidiPorts()
      check('choosing a port by name means just that one', !midiInput2 && kbKeys() === 24)
      settings.kbPort = TWO_KEYBOARDS
      plug([port('a', 'USBMidi2-ACX'), port('b', 'USBMidi2-ACX')], [port('oa', 'USBMidi2-ACX'), port('ob', 'USBMidi2-ACX')])
      check('Two keyboards as one works on nameless ports too', !!midiInput2 && !!midiOutput2 && kbKeys() === 48)
      settings.kbPort = ''
      plug([port('a', 'USBMidi2-ACX'), port('b', 'USBMidi2-ACX')], [port('oa', 'USBMidi2-ACX'), port('ob', 'USBMidi2-ACX')])
      check('Automatic never pairs nameless ports', !midiInput2 && kbKeys() === 24)
      plug([port('l'), port('iac', 'IAC Driver Bus 1')], [port('ol')])
      check('a software bus is never the second keyboard', !midiInput2)
      plug([port('l'), port('thru', 'LUMI Thru')], [port('ol')])
      check('nor is a software port named for the keyboard', !midiInput2)
      settings.kbPort = TWO_KEYBOARDS
      plug([port('l'), { ...port('other', 'Audio Interface MIDI'), manufacturer: '' }], [port('ol')])
      check('Two keyboards as one won\'t pair with some other device', !midiInput2 && kbKeys() === 24)
      settings.kbPort = ''
      // the second keyboard arriving half way through the setup's keyboard step
      plug([port('in-a')], [port('out-a')])
      setup.open = true; setup.step = SETUP_STEPS.indexOf('connect')
      Object.assign(setup, { sidesDone: false, ranging: false })
      twins()
      bytes(0, 0x90, 60, 100); onSetupKey([...held].pop()); bytes(0, 0x80, 60, 0)
      check('a keyboard arriving during setup doesn\'t break it', setup.sidesDone && pair.side[0] === 0)
      setup.open = false
      setup.sidesDone = false
      // the light service counting one keyboard rules out a pair (the same one over USB and Bluetooth)
      const realDaemon = daemon
      daemon = { ready: true, frameCapable: true, count: 1, boards: [{ serial: 'A' }], setConfig() {}, brightness() {}, setLeft() {}, send() {}, lastSig: '' }
      twins()
      check('the light service counting one means one keyboard', !midiInput2 && kbKeys() === 24)
      plug([port('in-a')], [port('out-a')])
      settings.kbKeysFor[kbLabel()] = 48
      check('48 keys it can\'t fully reach light from notes', !framesDrive() && noteLightsOnly())
      delete settings.kbKeysFor[kbLabel()]
      check('a light service with key frames drives 24 keys', daemonFrames() && !noteLightsOnly())
      daemon.frameCapable = false
      check('an old light service holds the keyboard and falls back to notes',
        !lightSink.canSend() && noteLightsOnly() && !canMoveOctave() && !exactWanted() && daemonIssue() === OLD_DAEMON_MESSAGE)
      daemon = realDaemon
      // joined with the magnetic connector: one port, 48 keys, found by the two end keys
      plug([port('in-a')], [port('out-a')])
      check('joined: 47 apart is two keyboards on a named port', readEndKeys(48, 95, 48, KB_JOINED_SIZES).keys === 48)
      check('a 49-key keyboard is not taken for one', !readEndKeys(36, 83, 36, KB_SIZES).done)
      learnKeyCount(48)
      check('joined: 48 keys, and the screen stays with the keys', kbKeys() === 48 && keysStayAt() != null && !midiInput2, kbKeys())
      check('joined: the drawn keyboard has 28 white keys', $('obKeys').children.length === 28, $('obKeys').children.length)
      learnKeyCount(24)
      check('and a lone keyboard goes back to 24', kbKeys() === 24 && !settings.kbKeysFor[kbLabel()])

      // the light service with two keyboards: a stand-in socket and the real client
      const sentWs = []
      const statuses = []
      const d = new LedDaemon((s) => statuses.push(s))
      d.ws = { readyState: 1, send: (m) => sentWs.push(m) }
      const dev = (serial, keys = 24) => '{"uid":' + (serial === 'A' ? '8084980576615729646' : serial === 'B' ? '8549009777750086853' : '7000000000000000001') + ',"serial":"' + serial + '","block_type":"lumi_keys","key_count":' + keys + ',"battery_level":31}'
      const discover = (...ds) => d.handle('{"type":"discover_response","devices":[' + ds.join(',') + '],"id":"lumi-app"}')
      const ack = (uid) => d.handle('{"type":"key_frame_ack","uid":' + uid + ',"accepted":true}')
      discover(dev('A'))
      check('service: one keyboard is one', d.count === 1 && d.ready && statuses.at(-1) === 'connected')
      d.send(Array.from({ length: 24 }, () => [1, 2, 3]))
      check('service: one frame, for it', sentWs.filter((m) => m.includes('key_frame')).length === 1 && sentWs.at(-1).includes('8084980576615729646'))
      discover(dev('A'), dev('Z', 0), dev('B'))
      check('service: a second keyboard joins, and other blocks don\'t', d.count === 2 && statuses.at(-1) === 'boards', d.count)
      ack('8084980576615729646')
      sentWs.length = 0
      const row = Array.from({ length: 48 }, (_, i) => (i < 24 ? [10, 0, 0] : [0, 20, 0]))
      d.send(row)
      const frames = sentWs.filter((m) => m.includes('key_frame'))
      const px = (m) => atob(JSON.parse(m.replace(/"uid":\d+/, '"uid":0')).pixels).charCodeAt(0)
      check('service: 48 keys become a frame each', frames.length === 2 && frames[0].includes('8084980576615729646') && px(frames[0]) === 10 && frames[1].includes('8549009777750086853') && px(frames[1]) === 0 && atob(JSON.parse(frames[1].replace(/"uid":\d+/, '"uid":0')).pixels).charCodeAt(1) === 20)
      sentWs.length = 0
      d.send(row)
      check('service: each waits for its own answer', !sentWs.length)
      ack('8549009777750086853')
      check('service: an answer lets that one go on', sentWs.length === 1 && sentWs[0].includes('8549009777750086853'), sentWs.length)
      d.setLeft('B')
      check('service: the one named left goes first', d.uidText === '8549009777750086853')
      sentWs.length = 0
      d.setConfig(4, 0)
      check('service: config goes to both', sentWs.length === 2)
      d.handle('{"type":"device_removed","uid":8084980576615729646,"reason":"disconnected"}')
      check('service: one leaving keeps the other', d.count === 1 && d.ready && statuses.at(-1) === 'boards')
      d.handle('{"type":"device_removed","uid":8549009777750086853,"reason":"disconnected"}')
      check('service: both gone', !d.ready && statuses.at(-1) === 'no-device')
      discover(dev('A'), dev('B'))
      ack('8084980576615729646'); ack('8549009777750086853')
      sentWs.length = 0
      d.send(Array.from({ length: 24 }, () => [9, 9, 9]))
      check('service: a 24-key frame leaves the other keyboard dark, not frozen', sentWs.length === 2 && atob(JSON.parse(sentWs[1].replace(/"uid":\d+/, '"uid":0')).pixels).charCodeAt(0) === 0)
      ack('8084980576615729646'); ack('8549009777750086853')
      sentWs.length = 0
      d.send(Array.from({ length: 24 }, () => [8, 8, 8]))
      check('service: and only once', sentWs.length === 1)
      d.close()
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally {
      if (midiInput) midiInput.onmidimessage = null
      if (midiInput2) midiInput2.onmidimessage = null
      stopAll(); setSustain(false); held.clear(); letGoAt.clear(); litNotes.clear(); litRoutes.clear()
      Object.assign(settings, { kbPort: keep.kbPort, kbKeysFor: keep.kbKeysFor, kbBaseFor: keep.kbBaseFor, kbPair: keep.kbPair, kbZero: keep.kbZero, kbLast: keep.kbLast, kbLightsSwap: keep.kbLightsSwap })
      ;({ midi, midiInput, midiOutput, midiInput2, midiOutput2, player, song, kbOctave } = keep)
      setup.step = keep.step; setup.open = keep.open
      applyKeyCount()
      saveSettings()
    }
  } else console.log('SELFTEST two keyboards: skipped, a light service is running')

  // ---------- PartyKeys key lights, through the real port binding (the controller itself: scripts/test-partykeys-lights.js) ----------
  {
    const check = (what, ok, got) => console.log('SELFTEST partykeys ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const keep = { midi, midiInput, midiOutput, midiInput2, midiOutput2, player, song, kbOctave, sysex: midiSysexGranted, kbPort: settings.kbPort, partyColor: settings.partyColor, step: setup.step, open: setup.open }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const pair = (name, id, { withInput = true } = {}) => {
      const sent = []
      const input = withInput ? { id: id + '-in', name, manufacturer: '', state: 'connected', connection: 'open', type: 'input', onmidimessage: null } : null
      const output = { id: id + '-out', name, manufacturer: '', state: 'connected', connection: 'open', type: 'output', send(m) { sent.push([...m]) } }
      return { input, output, sent }
    }
    const plug = (pairs, sysexEnabled = true) => {
      midi = { sysexEnabled, inputs: new Map(pairs.filter((p) => p.input).map((p) => [p.input.id, p.input])), outputs: new Map(pairs.map((p) => [p.output.id, p.output])) }
      bindMidiPorts()
    }
    const channelBytes = (p) => p.sent.filter((f) => f[0] !== 0xf0 || (f[1] === 0 && f[2] === 0x21 && f[3] === 0x10)).length
    try {
      Object.assign(settings, { kbPort: '', partyColor: 'one' })
      leaveApiMode(); midiSysexGranted = true; midiInput = null; midiOutput = null; midiInput2 = null; midiOutput2 = null; player = null; song = null
      held.clear(); letGoAt.clear()
      // hot-plug: the output first, then its input
      const A = pair('PartyKeys', 'pk-a')
      plug([{ input: null, output: A.output }])
      check('output first: it is the light port, lights wait for the input', midiOutput === A.output && !partyLights && lightFallbackMessage() === 'Key lights unavailable: input not paired', lightFallbackMessage())
      plug([A])
      check('then the input: the lights attach', midiInput === A.input && midiOutput === A.output && !!partyLights && !midiInput2 && kbKeys() === 36, String(kbKeys()))
      const made = partyLights
      bindMidiPorts(); bindMidiPorts(); bindMidiPorts()
      await wait(300)
      check('a port-open statechange does not rebuild it', partyLights === made && partyStatus.state === 'ready', partyStatus.state)
      check('Settings and the setup say it is on', showLightState() === undefined && $('daemonState').textContent === 'On: keys to play (beta)' && setupLightsState() === 'party' && !$('partyColorRow').classList.contains('hidden'), $('daemonState').textContent)
      check('Hand colours and Full colour are offered on a direct keyboard', [...$('partyColor').options].map((o) => o.value).join() === 'rgb,one,hands' && !$('partyColor').querySelector('option[value="rgb"]').hidden)
      // every old light path, pointed at it: nothing channel-like, nothing from ROLI
      const before = A.sent.length
      sweepSetupLights()
      identifyKeyboard(0)
      updateNoteLights(new Map([[60, 127], [64, 20]]))
      midiLightSweep()
      runLightTest()
      await wait(400)
      cancelLightTest()
      clearNoteLights()
      swapLights(); swapLights()
      await wait(100)
      check('setup sweep, identify, Test lights, sweep, clear and swap write only SysEx', A.sent.length > before && channelBytes(A) === 0, 'frames=' + A.sent.length + ' channel=' + channelBytes(A))
      check('a Note On never reached the port', !A.sent.some((f) => [0x80, 0x90, 0xa0].includes(f[0] & 0xf0)))
      // the keyboard's own SysEx is not played: a note still is
      const handler = midiInput.onmidimessage
      const heardBefore = [...held].length
      handler({ data: new Uint8Array([240, 5, 48, 32, 0, 2, 0x3f, 2, 1, 247]) })
      handler({ data: new Uint8Array([0xf0, 5, 0x30, 0x7f, 0x7f, 0x20, 0, 0x71, 1, 60, 8, 0xf7]) })
      check('its SysEx is not a key press', [...held].length === heardBefore && partyRange?.units === 1, JSON.stringify(partyRange))
      handler({ data: new Uint8Array([0x90, 60, 100]) })
      check('but a key press is', held.has(60)); handler({ data: new Uint8Array([0x80, 60, 0]) })
      // two PartyKeys, and a PartyKeys beside a LUMI: never a two-keyboard row
      const B = pair('PartyKeys', 'pk-b')
      plug([A, B])
      check('two PartyKeys: one keyboard, no guessed pairing', !midiInput2 && !partyLights, String(!!midiInput2))
      const L = pair('LUMI Keys BLOCK', 'lumi'); L.input.manufacturer = L.output.manufacturer = 'ROLI Ltd.'
      plug([A, L])
      check('a PartyKeys beside a LUMI is not a 24 + 24 row', !midiInput2 && midiInput === L.input, midiInput && midiInput.name)
      // SysEx denied
      plug([A], false)
      check('SysEx denied: plays, no lights, Test lights off', midiInput === A.input && !partyLights && lightFallbackMessage() === 'The keyboard plays, but key lights need MIDI SysEx access.' && $('testLights').disabled, lightFallbackMessage())
      // PopuPiano
      const P = pair('PopuPiano', 'pop', { withInput: false })
      plug([P])
      await wait(120)
      check('PopuPiano: palette first, 29 keys, no input needed', !!partyLights && P.sent[0] && P.sent[0][2] === 0x1e && keysFromName('PopuPiano') === 29 && channelBytes(P) === 0, P.sent[0] && P.sent[0].slice(0, 4).join(','))
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally {
      if (midiInput) midiInput.onmidimessage = null
      held.clear(); letGoAt.clear()
      midi = null; midiInput = null; midiOutput = null; midiInput2 = null; midiOutput2 = null
      syncPartyLights()
      cancelLightTest()
      Object.assign(settings, { kbPort: keep.kbPort, partyColor: keep.partyColor })
      ;({ midi, midiInput, midiOutput, midiInput2, midiOutput2, player, song, kbOctave } = keep)
      midiSysexGranted = keep.sysex
      setup.step = keep.step; setup.open = keep.open
      syncPartyLights()
      applyKeyCount()
      saveSettings()
    }
  }
  // ---------- instrument and Playground view pickers ----------
  {
    const check = (what, ok, got) => console.log('SELFTEST pickers ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const wasInstrument = settings.instrument, wasView = settings.view
    try {
      startFreeplay()
      const picker = $('btnInst'), list = instrumentList()
      check('instrument names in both selectors', picker.tagName === 'SELECT' && ['btnInst', 'instrument'].every((id) => [...$(id).options].every((o, i) => o.value === list[i].id && o.textContent === list[i].name) && $(id).options.length === list.length))
      picker.value = 'cello'; await picker.onchange()
      check('direct selection is stored and shared', currentInstrument() === 'cello' && settings.instrument === 'cello' && $('instrument').value === 'cello' && store.get('lumi.settings', {}).instrument === 'cello')
      picker.click()
      check('opening the selector keeps the sound', currentInstrument() === 'cello')
      $('instrument').value = 'epiano'; await $('instrument').onchange()
      check('Settings updates the toolbar', picker.value === 'epiano' && currentInstrument() === 'epiano')
      const g = document.createElement('canvas').getContext('2d')
      openViewMenu(); $('viewMenu').querySelector('[data-view="CLASSIC"]').click()
      const flat = drawScene(g, 800, 400, freeplayScene(1)).frontY
      check('Playground Classic applies from the menu', settings.view === 'CLASSIC' && freeplayScene(1).view === 'CLASSIC' && flat === 400 && !viewMenuOpen() && takeMeta('test').view === 'CLASSIC')
      openViewMenu(); $('viewMenu').querySelector('[data-view="CASCADE"]').click()
      const perspective = drawScene(g, 800, 400, freeplayScene(1)).frontY
      check('Playground Cascade changes the layout', settings.view === 'CASCADE' && perspective !== flat, flat + ' -> ' + perspective)
    } catch (e) { check('run', false, e && e.message) }
    finally { await instrumentControls.choose(wasInstrument); chooseView(wasView); showScreen('home') }
  }
  // ---------- sheet music ----------
  {
    const check = (what, ok, got) => console.log('SELFTEST sheet ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    // a bar played twice appears twice, and the line doesn't slide across the music at a repeat
    const rows = [{ measure: 0, quarters: 0, x: 10 }, { measure: 0, quarters: 2, x: 20 }, { measure: 1, quarters: 0, x: 30 }, { measure: 2, quarters: 0, x: 40 }]
    const tl = playedTimeline(rows, { order: [0, 1, 0, 1, 2], starts: [0, 4, 8, 12, 16], tempo: [{ beat: 0, bpm: 60 }, { beat: 8, bpm: 120 }] })
    check('played order and tempo', tl.length === 7 && tl[3].t === 8 && tl[3].x === 10 && tl[4].t === 9 && tl[6].t === 12, tl.map((r) => r.t).join(','))
    check('glides between positions', timelineX(tl, 1) === 15, timelineX(tl, 1))
    check('holds before a repeat', timelineX(tl, 7) === 30, timelineX(tl, 7))
    check('before the start and after the end', timelineX(tl, -1) === 10 && timelineX(tl, 99) === 40)
    const volta = playedTimeline([{ measure: 0, quarters: 0, x: 10 }, { measure: 1, quarters: 0, x: 20 }, { measure: 2, quarters: 0, x: 30 }, { measure: 3, quarters: 0, x: 40 }], { order: [0, 1, 0, 3], starts: [0, 4, 8, 12], tempo: [{ beat: 0, bpm: 60 }] })
    check('holds before a jump forward over a volta', timelineX(volta, 10) === 10, timelineX(volta, 10))

    const wasSheet = settings.sheet
    settings.sheet = false
    await openLibrary('twinkle.xml')
    check('the button shows for a score, the strip stays off', !$('btnSheet').classList.contains('hidden') && $('sheetStrip').classList.contains('hidden'))
    const stageBefore = canvas.parentElement.clientHeight
    $('btnSheet').click()
    check('turning it on shows the strip', settings.sheet && !$('sheetStrip').classList.contains('hidden') && $('btnSheet').classList.contains('on'))
    check('the stage makes room, hiding no notes', canvas.parentElement.clientHeight === stageBefore - $('sheetStrip').offsetHeight, canvas.parentElement.clientHeight)
    const toastTop = parseFloat(getComputedStyle($('status')).top)
    const stripBottom = $('sheetStrip').getBoundingClientRect().bottom
    check('the player toast sits below the notation strip', toastTop >= stripBottom, 'gap=' + (toastTop - stripBottom))
    const drawn = async (s) => { for (let i = 0; i < 300 && sheet.score !== s; i++) await new Promise((r) => setTimeout(r, 20)); return sheet.score === s }
    const checkNotationFits = (view) => {
      const music = $('sheetMusic')
      const svg = music.querySelector('svg')?.getBoundingClientRect()
      const stripRect = $('sheetStrip').getBoundingClientRect()
      const clipTop = Math.max(music.getBoundingClientRect().top, stripRect.top)
      const clipBottom = stripRect.bottom - 10
      check('the notation fits inside the strip', !!svg && svg.bottom <= clipBottom && svg.top >= clipTop - 1 && svg.height > 100,
        svg ? view + ', height=' + svg.height + ', top gap=' + (svg.top - clipTop) + ', bottom gap=' + (clipBottom - svg.bottom) : view + ', no SVG')
    }
    check('draws the score', await drawn(song.score) && !!$('sheetMusic').querySelector('svg'))
    checkNotationFits('normal')
    check('at full size, not an icon\'s', $('sheetMusic').querySelector('svg').getBoundingClientRect().width > 500, $('sheetMusic').querySelector('svg').getBoundingClientRect().width)
    const lastX = () => sheet.timeline[sheet.timeline.length - 1].x
    check('every position is on the line, left to right', sheet.timeline.length >= song.notes.length * 0.5 && sheet.timeline.every((r, i, a) => !i || r.x >= a[i - 1].x), sheet.timeline.length)
    // the marker agrees with the notes: each note starts at a position on the line
    const near = (t) => sheet.timeline.some((r) => Math.abs(r.t - t) < 0.002)
    check('every note starts at a marked position', song.notes.every((n) => near(n.start)))
    const moved = (pos) => { sheet.update(pos); return $('sheetMusic').style.transform }
    const atStart = moved(0)
    const later = moved(song.bars[3])
    check('the line slides with the song', atStart !== later && atStart.includes('translate3d'), later)
    check('nothing is touched when nothing moved', moved(song.bars[3]) === later)
    // position alone drives it, so speed, Wait and the loop need nothing of their own; a seek shows it
    player.seek(song.bars[2])
    check('a seek lands on that bar', Math.abs(timelineX(sheet.timeline, player.currentPosition()) - timelineX(sheet.timeline, song.bars[2])) < 60)
    let everySong = 0, bad = []
    for (const l of LIBRARY) {
      if (!/\.xml$/.test(l.file)) { everySong++; continue }   // the MIDI pieces are drawn below, a few of them
      const r = await fetch('songs/' + l.file)
      const s = await loadSongFile({ name: l.file, text: () => r.text() })
      try {
        await sheet.show(s.score)
        const ok = sheet.score === s.score && s.notes.every((n) => sheet.timeline.some((p) => Math.abs(p.t - n.start) < 0.002))
        if (ok) everySong++; else bad.push(l.file)
      } catch (e) { bad.push(l.file + ':' + e.message) }
    }
    check('every built-in song draws and lines up', !bad.length && everySong === LIBRARY.length, everySong + (bad.length ? ' bad=' + bad.join(' ') : ''))
    // the MIDI pieces get a page written from their notes: a plain one, a cadenza bar, empty bars before a key change
    for (const id of ['satie-gymnopedie-1', 'chopin-nocturne-op9-2', 'schubert-impromptu-90-2']) {
      const l = LIBRARY.find((x) => x.id === id)
      try {
        const buf = await (await fetch('songs/' + l.file)).arrayBuffer()
        const s = addMidiScore(await loadSongFile({ name: l.file, arrayBuffer: async () => buf }, { ticks: true }), id)
        await sheet.show(s.score)
        const at = sheet.timeline, off = s.notes.filter((n) => !at.some((p) => Math.abs(p.t - n.start) < 0.06)).length
        const groups = noteGroups(s.notes), dark = groups.filter((g) => { const lit = dueSheetHeads(at, g.time, g.notes); return lit.size < new Set(g.notes.map((n) => n.pitch)).size }).length
        check('every note Wait mode stops for has a head to light: ' + id, !dark, dark + ' of ' + groups.length + ' stops dark')
        check('a MIDI piece draws and lines up: ' + id, sheet.score === s.score && off <= s.notes.length * 0.03 && at.every((r, i) => !i || r.x >= at[i - 1].x), off + ' of ' + s.notes.length + ' off the line')
      } catch (e) { check('a MIDI piece draws and lines up: ' + id, false, e && e.message) }
    }
    // no score, no button: notes nobody wrote down; and the strip goes when the song does
    const midiSong = { title: 'x', notes: [{ pitch: 60, start: 0, dur: 1, vel: 90, hand: 'right' }], duration: 1, tempo: 120 }
    song = midiSong
    startSong()
    check('a song with no score has no sheet music', $('btnSheet').classList.contains('hidden') && $('sheetStrip').classList.contains('hidden'))
    // Sheet only: the view menu offers it, the sheet fills the stage, and a song without a score explains itself
    {
      const wasView = settings.view
      await openLibrary('twinkle.xml')
      openViewMenu()
      const item = $('viewMenu').querySelector('[data-view="SHEET"]')
      check('Sheet only is in the view menu', !!item && item.getAttribute('aria-disabled') === 'false')
      item.click()
      await drawn(song.score)
      for (let i = 0; i < 40 && $('sheetStrip').offsetHeight <= 300; i++) await sleep(50)   // layout can lag the drawing on a slow machine
      check('Sheet only hides the falling notes and fills the stage', settings.view === 'SHEET' && $('screen-play').classList.contains('sheet-only') && !$('sheetStrip').classList.contains('hidden') && $('sheetStrip').offsetHeight > 300 && getComputedStyle(canvas.parentElement).display === 'none', $('sheetStrip').offsetHeight)
      checkNotationFits('Sheet only before seeking')
      sheet.update(player.currentPosition())
      checkNotationFits('Sheet only')
      check('Sheet only keeps the player controls and the Sheet button is locked on', $('btnPlay').offsetParent !== null && $('btnSheet').disabled)
      const row = sheet.timeline.find((r) => r.notes && r.notes.length)
      check('the noteheads are known', !!row)
      if (row) {
        const rn = { pitch: row.notes[0].pitch, hand: 'right', start: row.t }
        sheet.update(rn.start + 0.01, [rn])
        const glow = $('sheetMusic').querySelector('.sheet-due')
        check('the due note glows in the hand colour on the sheet', !!glow && glow.dataset.sheetHand === 'right' && getComputedStyle(glow).filter.includes('drop-shadow'), glow ? glow.dataset.sheetHand : 'none')
        sheet.update(rn.start + 0.01, [])
        check('the glow goes when the note is no longer due', !$('sheetMusic').querySelector('.sheet-due'))
      }
      song = { title: 'x', notes: [{ pitch: 60, start: 0, dur: 1, vel: 90, hand: 'right' }], duration: 1, tempo: 120 }
      startSong()
      check('Sheet only without a score says so and offers a way back', settings.view === 'SHEET' && !$('sheetMissing').classList.contains('hidden') && /no sheet music/.test($('sheetMissing').textContent) && !$('screen-play').classList.contains('sheet-only'))
      $('sheetMissingBack').click()
      check('the way back returns to Cascade', settings.view === 'CASCADE' && $('sheetMissing').classList.contains('hidden'))
      settings.view = wasView; saveSettings()
      if (player) player.setView(settings.view)
    }
    // a score with a repeat through the real parser, and a broken one that must say so
    const xml = (bars) => '<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1">' + bars + '</part></score-partwise>'
    const bar = (n, step, extra = '') => '<measure number="' + n + '">' + (n === 1 ? '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>' : '') + '<note><pitch><step>' + step + '</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note>' + extra + '</measure>'
    const rep = await loadSongFile({ name: 'r.xml', text: async () => xml(bar(1, 'C') + bar(2, 'D', '<barline location="right"><repeat direction="backward"/></barline>') + bar(3, 'E')) })
    await sheet.show(rep.score)
    check('a repeat plays through the score twice', sheet.timeline.length === 5 && sheet.timeline[2].x < sheet.timeline[1].x && rep.notes.every((n, i) => Math.abs(sheet.timeline[i].t - n.start) < 0.002), sheet.timeline.map((r) => Math.round(r.t)).join(','))
    const saved = await saveImported({ ...rep, title: 'selftest sheet', source: 'score' })
    const back = await getImported(saved.id)
    check('an imported score survives saving', !!back.score && back.score.xml === rep.score.xml && back.score.order.length === 5)
    await deleteImported(saved.id)
    settings.sheet = wasSheet
    saveSettings()
    showScreen('home')
    hideSheet()
  }
  // Touch and MIDI can hold the same physical key. Check both the lights' held
  // state and the actual synth, including voices still ringing under sustain.
  {
    const check = (what, ok) => console.log('SELFTEST input ' + what + ': ' + (ok ? 'ok' : 'FAIL'))
    try {
      releaseInputs()
      stagePress(10, 60); stagePress(11, 60)
      handleMidiMessage([0x90, 60, 85]); handleMidiMessage([0x91, 60, 90])
      check('two touches and two channels share a key', activeVoiceCount() === 3 && held.size === 1)
      stageRelease(10); handleMidiMessage([0x80, 60, 0])
      check('only the released channel stops', !voiceState(0, 60) && voiceState(1, 60) && voiceState(SCREEN_CHANNEL, 60) && held.has(60))
      stageRelease(11); stageRelease(11)
      check('touch lets go once while MIDI is still held', activeVoiceCount() === 1 && held.has(60))
      handleMidiMessage([0xb0, 64, 127]); handleMidiMessage([0xb1, 123, 0])
      check('all notes off respects sustain', !held.has(60) && activeVoiceCount() === 1)
      handleMidiMessage([0x90, 62, 92]); handleMidiMessage([0xb1, 120, 0])
      check('all sound off is scoped to one channel', activeVoiceCount() === 1 && voiceState(0, 62) && held.has(62))
      handleMidiMessage([0x90, 62]); handleMidiMessage([0x90, 128, 127])
      check('malformed MIDI cannot start or release a note', activeVoiceCount() === 1 && voiceState(0, 62) && held.size === 1)
      releaseInputs()
      check('disconnect clears voices, pedal and held keys', !activeVoiceCount() && !held.size && !heldChannels.size && !sustainDown())
    } finally { releaseInputs() }
  }
  // expressive keyboards: an announced bend range wins over the setting; a silent keyboard keeps the setting
  {
    const check = (what, ok, got) => console.log('SELFTEST mpe ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const savedExpr = settings.expression, savedGlide = settings.glide, savedRange = settings.bendRange
    try {
      settings.expression = true; settings.glide = true; settings.bendRange = 12
      for (const m of mpeStates) m.reset()
      const cc = (ch, n, v) => handleMidiMessage([0xB0 | ch, n, v])
      const shown = () => $('mpeState').textContent
      handleMidiMessage([0xE1, 127, 127])
      const plain = shown()
      check('with nothing announced a full-up bend is the setting', /semis=12\.00/.test(plain), plain)
      cc(0, 101, 0); cc(0, 100, 6); cc(0, 6, 15)       // lower zone, fifteen member channels
      cc(1, 101, 0); cc(1, 100, 0); cc(1, 6, 24)       // bend range 24 on member channel 2
      handleMidiMessage([0xE1, 127, 127])
      const announced = shown()
      check('an announced range of 24 makes a full-up bend 24 semitones on that channel', /semis=24\.00/.test(announced), announced)
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally { settings.expression = savedExpr; settings.glide = savedGlide; settings.bendRange = savedRange; for (const m of mpeStates) m.reset() }
  }
  // support reminder: a quiet card on Home at a calm moment, never on a fresh profile
  {
    const check = (what, ok, got) => console.log('SELFTEST support ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const savedState = localStorage.getItem('lumi.support')
    const card = $('supportReminder')
    const calm = () => window.dispatchEvent(new Event('keylight:calm-moment'))
    const stored = () => JSON.parse(localStorage.getItem('lumi.support') || '{}')
    const seed = () => localStorage.setItem('lumi.support', JSON.stringify({ firstLaunch: Date.now() - 15 * 86400000, lastShown: 0, snoozeUntil: 0, never: false, launchesSinceShown: 3 }))
    try {
      showScreen('home')
      localStorage.removeItem('lumi.support')
      calm()
      check('not offered on a fresh profile', card.classList.contains('hidden'))
      seed(); calm()
      check('offered at a calm moment after 15 days and 3 launches', !card.classList.contains('hidden') && screen === 'home')
      card.querySelector('[data-reminder="later"]').click()
      let st = stored()
      check('Maybe later hides the card and snoozes', card.classList.contains('hidden') && st.snoozeUntil > Date.now() && st.launchesSinceShown === 0 && st.never === false, JSON.stringify(st))
      seed(); calm(); card.querySelector('[data-reminder="never"]').click()
      st = stored()
      check('Don\'t ask again hides the card and stores it', card.classList.contains('hidden') && st.never === true, JSON.stringify(st))
      calm()
      check('and it stays quiet afterwards', card.classList.contains('hidden'))
      seed(); calm(); card.querySelector('[data-reminder="support"]').click()
      st = stored()
      const dlg = $('supportDialog')
      check('the reminder action opens the dialog, hides the card and records it', dlg.open && card.classList.contains('hidden') && st.launchesSinceShown === 0 && st.lastShown > 0, JSON.stringify(st))
      dlg.close()
      seed(); showScreen('settings'); calm()
      check('never on another screen', card.classList.contains('hidden'))
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally {
      if (savedState == null) localStorage.removeItem('lumi.support'); else localStorage.setItem('lumi.support', savedState)
      card.classList.add('hidden'); $('supportDialog').open && $('supportDialog').close(); showScreen('home')
    }
  }
  // course: the map, a quiz item answered, progress kept and the next lesson opened
  {
    const check = (what, ok, got) => console.log('SELFTEST course ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const saved = localStorage.getItem('lumi.course')
    localStorage.removeItem('lumi.course')
    showScreen('course')
    const rows = (sel) => document.querySelectorAll('#screen-course ' + sel)
    check('course screen lists every level', screen === 'course' && rows('.cr-level').length === COURSE.levels.length && !!document.querySelector('#nav [data-screen="course"].on'), rows('.cr-level').length + ' levels')
    const l1 = COURSE.levels[0].lessons[0], l2 = COURSE.levels[0].lessons[1]
    {
      // the 'This comes after' sheet is an overlay: Android Back closes it first and stays on the Course
      const ahead = document.querySelector(`#screen-course [data-act="lesson"][data-id="${l2.id}"]`)
      if (ahead) ahead.click()
      const opened = !!document.querySelector('.cr-sheet-back')
      const handled = opened && globalThis.__keylightBack()
      check('Back closes the "this comes after" sheet first', opened && handled === true && !document.querySelector('.cr-sheet-back') && screen === 'course', 'opened=' + opened + ' screen=' + screen)
    }
    const lockedBefore = !!document.querySelector(`#screen-course .cr-lrow[data-id="${l2.id}"]`)?.classList.contains('ahead')
    course.openOwner(l1.id)
    const q = l1.items.find((i) => i.type === 'theory')
    course.startItem(l1.id, q.id)
    const wrong = [...rows('.cr-opt')].find((b) => Number(b.dataset.i) !== q.params.answer)
    wrong.click()
    const wrongShown = !!document.querySelector('#screen-course .cr-fb.no') && document.querySelector('#screen-course .cr-fb').textContent.includes(q.params.why)
    document.querySelector('#screen-course [data-act="theory-retry"]').click()
    ;[...rows('.cr-opt')].find((b) => Number(b.dataset.i) === q.params.answer).click()
    const rightShown = !!document.querySelector('#screen-course .cr-fb.ok')
    const stored = JSON.parse(localStorage.getItem('lumi.course') || '{}')
    const rec = stored.lessons && stored.lessons[l1.id] && stored.lessons[l1.id][q.id]
    check('a course quiz answer is scored and kept', wrongShown && rightShown && !!rec && rec.accuracy === 1 && rec.tries === 2, JSON.stringify(rec))
    const game = l1.items.find((i) => i.type === 'notegame')
    course.record(l1.id, l1.items.find((i) => i.type === 'hand-intro'), { accuracy: 1 })   // lesson 1 needs three items done
    const r = course.record(l1.id, game, { accuracy: 0.9 })
    showScreen('home'); course.view.itemId = null; course.view.name = 'map'; showScreen('course')
    const row2 = document.querySelector(`#screen-course .cr-lrow[data-id="${l2.id}"]`)
    check('finishing a lesson opens the next', r.lessonDone && lockedBefore && !!row2 && !row2.classList.contains('ahead') && !!document.querySelector('#courseHome .course-card'), 'lessonDone=' + r.lessonDone + ' lockedBefore=' + lockedBefore)
    let pieces = 0, badPieces = []
    for (const lv of COURSE.levels) for (const items of [...lv.lessons.map((l) => l.items), lv.exam ? lv.exam.items : []]) for (const it of items) {
      if (it.type !== 'piece' || it.params.song) continue
      try { if (buildPieceSong(it.params, it.title).notes.length) pieces++ } catch (e) { badPieces.push(it.id) }
    }
    check('every inline course piece becomes a song', pieces > 0 && !badPieces.length, pieces + (badPieces.length ? ' bad=' + badPieces.join(' ') : ''))
    if (saved == null) localStorage.removeItem('lumi.course'); else localStorage.setItem('lumi.course', saved)
    course.show()
    showScreen('home')
  }
  // hand placement: the course's "Meet your fingers", "Place your hands" before a piece, the setup's level question
  {
    const check = (what, ok, got) => console.log('SELFTEST handguide ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const saved = localStorage.getItem('lumi.course')
    const keep = { experience: settings.experience, handGuide: settings.handGuide, handGuideRuns: settings.handGuideRuns, labels: settings.labels, rate: settings.rate }
    const press = (p) => { handleNoteOn(p, 90, 0); handleNoteOff(p, 0) }
    try {
      localStorage.removeItem('lumi.course'); course.reset()
      const l1 = COURSE.levels[0].lessons[0], intro = l1.items[0]
      course.startItem(l1.id, intro.id)
      check('the intro opens on the finger numbers', handGuideRun?.kind === 'intro' && handGuideRun.step === 'numbers' && !$('handGuide').classList.contains('hidden'))
      handGuideNext()
      const cs = handGuideRun.guide ? handGuideRun.guide.targets.map((t) => t.pitch) : []
      check('find C pulses every C on the keys', handGuideRun.step === 'findC' && cs.length > 0 && cs.every((p) => p % 12 === 0), cs.join(','))
      const base = kbBase()
      const lit = restFrame().map((rgb, i) => (rgb.some((v) => v > 0) ? base + i : null)).filter((p) => p != null)
      check('only the guide keys are lit', lit.every((p) => p % 12 === 0), lit.join(','))
      press(cs[0] + 2)
      check('a wrong key only hints', handGuideRun.step === 'findC' && handGuideRun.tone === 'warn')
      press(cs[0])
      check('any C finds it', handGuideRun.guide.done && handGuideRun.tone === 'ok')
      clearTimeout(handGuideRun.timer); handIntroStep('place')
      const targets = handGuideRun.guide ? handGuideRun.guide.targets : []
      for (const t of targets) press(t.pitch)
      check('right hand C to G, thumb first', targets.map((t) => t.finger).join('') === '12345' && targets[0]?.pitch % 12 === 0 && handGuideRun.guide.done, targets.map((t) => t.pitch).join(','))
      clearTimeout(handGuideRun.timer); handIntroStep('curve'); handGuideNext()
      const rec = JSON.parse(localStorage.getItem('lumi.course') || '{}').lessons?.[l1.id]?.[intro.id]
      check('finishing records the item and closes the card', !handGuideRun && !!rec && rec.accuracy === 1 && $('handGuide').classList.contains('hidden'), JSON.stringify(rec))
      await sleep(120)
      check('the course moves on to Ode to Joy', screen === 'play' && courseRun?.item.id === l1.items[1].id, screen)
      // before a piece: the same start position as the intro needs no second guide; a new one does
      settings.handGuide = 'always'
      setMode('PRACTISE')
      check('no second guide right after the intro', !handGuideRun && waitArmed())
      handGuideShownKey = ''
      setMode('PRACTISE')
      check('a new start position shows "Place your hands"', handGuideRun?.kind === 'song' && !waitArmed())
      const first = handGuideRun?.guide.current()
      if (first) press(first.pitch)
      check('a guide press neither starts nor scores the song', !!player && !player.active && player.score.expected.every((e) => e.state === 'pending'))
      handGuideSkip()
      check('Skip hands the song back, armed', !handGuideRun && waitArmed())
      settings.handGuideRuns = 4
      noteHandGuideRun({ totalNotes: 10, overallAccuracy: 0.9 })
      check('"always" is never turned off by good runs', settings.handGuide === 'always')
      settings.handGuide = 'auto'
      noteHandGuideRun({ totalNotes: 10, overallAccuracy: 0.9 })
      check('"auto" turns off after five good runs', settings.handGuide === 'off' && settings.handGuideRuns === 0)
      showScreen('home')
      // the setup's level question: answers wait for Continue, then set the defaults
      settings.experience = ''
      openSetup('level')
      const beginner = document.querySelector('#obLevel [data-level="new"]')
      beginner.focus()
      beginner.click()
      check('selecting a level keeps keyboard focus', document.activeElement === beginner && beginner.getAttribute('aria-checked') === 'true')
      const chooseWithKey = (key) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      chooseWithKey('ArrowDown')
      check('level arrows move focus and choice together', document.activeElement.dataset.level === 'some' && setup.level === 'some' && beginner.tabIndex === -1)
      chooseWithKey('Home')
      check('one level is in the tab order', document.activeElement === beginner && $('obLevel').querySelectorAll('[tabindex="0"]').length === 1)
      check('the level step shows Continue once answered', !$('obNext').classList.contains('hidden') && settings.experience === '')
      applySetupLevel()
      check('Brand new: finger numbers, 0.75x and hand placement on Auto', settings.experience === 'new' && settings.labels === 'fingers' && settings.rate === 0.75 && settings.handGuide === 'auto')
      closeSetup()
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally {
      if (handGuideRun) endHandGuide('cancel')
      if (setup.open) closeSetup()
      Object.assign(settings, keep); saveSettings(); syncLevelSettings()
      handGuideShownKey = ''
      if (saved == null) localStorage.removeItem('lumi.course'); else localStorage.setItem('lumi.course', saved)
      course.reset(); course.show()
      showScreen('home')
    }
  }
  // course exercises: echo, rhythm, ear and sight run from the lesson page, report through the same
  // result path as every other item, update the checklist, finish the lesson and open the next one
  {
    const check = (what, ok, got) => console.log('SELFTEST course ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const saved = localStorage.getItem('lumi.course')
    try {
      const note = async (p) => { handleMidiMessage([0x90, p, 100]); handleMidiMessage([0x80, p, 0]); await sleep(12) }
      const stored = () => JSON.parse(localStorage.getItem('lumi.course') || '{}')
      const recOf = (owner, item) => stored().lessons?.[owner]?.[item.id]
      const all = []
      for (const L of COURSE.levels) { for (const l of L.lessons) all.push({ owner: l.id, lesson: l, level: L }); if (L.exam) all.push({ owner: L.exam.id, exam: L.exam, level: L }) }
      const seedBefore = (lessonId) => {      // every lesson before it done, every earlier level passed
        let p = emptyProgress()
        outer: for (const L of COURSE.levels) {
          for (const l of L.lessons) { if (l.id === lessonId) break outer; for (const it of l.items) p = recordItemResult(p, l.id, it.id, { accuracy: 1 }) }
          if (L.exam) p = recordExamResult(p, L.id, { percent: 100, passed: true })
        }
        localStorage.setItem('lumi.course', serializeProgress(p)); course.show()
      }
      const findItem = (types, inLesson = true) => { for (const L of COURSE.levels) for (const l of L.lessons) for (const it of l.items) if (types.includes(it.type) && (!inLesson || true)) return { lesson: l, item: it }; return null }
      const pageHas = (sel) => !!document.querySelector('#screen-course ' + sel)
      const backToLesson = async (ownerId, item) => {      // the result card's own button
        const nb = document.querySelector('[data-ex="next"]')
        const label = nb && nb.textContent
        nb.click(); await sleep(60)
        return { label, ok: screen === 'course' || screen === 'exercise' }
      }
      const tapKey = (code) => document.dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true }))

      // ----- echo: a wrong try, a retry, every round; the lesson completes and the next one opens -----
      {
        const lesson = COURSE.levels[0].lessons.find((l) => l.items.some((i) => i.type === 'echo'))
        const item = lesson.items.find((i) => i.type === 'echo')
        const next = COURSE.levels[0].lessons[COURSE.levels[0].lessons.indexOf(lesson) + 1]
        seedBefore(lesson.id)
        const others = lesson.items.filter((i) => i !== item).slice(0, Math.max(0, lesson.pass.minItemsDone - 1))
        for (const o of others) course.record(lesson.id, o, { accuracy: 1 })
        showScreen('course'); course.openOwner(lesson.id)
        const nextLockedBefore = !!document.querySelector(`#screen-course .cr-lrow[data-id="${next.id}"]`)?.classList.contains('ahead') || !pageHas(`.cr-lrow[data-id="${next.id}"]`)
        course.startItem(lesson.id, item.id); await sleep(60)
        const started = screen === 'exercise' && exercise && exercise.type === 'echo' && !!document.querySelector('#screen-exercise .ex-slots')
        let sawRetry = false, guard = 0
        const rounds = [], firstTryWrong = { done: false }
        while (!document.querySelector('#screen-exercise .ex-result') && guard++ < 12) {
          exercise.run.skipListening(); await sleep(20)
          const ph = exercise.run.phrase()
          const wrong = !firstTryWrong.done
          firstTryWrong.done = true
          for (let i = 0; i < ph.length; i++) await note(wrong && i === 0 ? ph[i] + 1 : ph[i])
          await sleep(320)
          const retry = document.querySelector('#screen-exercise [data-ex="retry"]')
          if (wrong) { sawRetry = !!retry && !!document.querySelector('#screen-exercise .ex-slot.bad'); retry && retry.click(); continue }
          const adv = document.querySelector('#screen-exercise [data-ex="advance"]')
          if (adv) adv.click(); rounds.push(1)
        }
        check('echo runs a wrong try, a retry and every round', started && sawRetry && !!document.querySelector('#screen-exercise .ex-result.ok'), `started=${started} retry=${sawRetry} rounds=${rounds.length}`)
        const rec = recOf(lesson.id, item)
        check('echo result is saved with accuracy, stars and tries', !!rec && rec.accuracy > 0.8 && rec.accuracy < 1 && rec.stars >= 3 && rec.tries === 1, JSON.stringify(rec))
        const nextLabel = document.querySelector('#screen-exercise [data-ex="next"]').textContent
        document.querySelector('#screen-exercise [data-ex="back"]').click()
        const b = { label: /^(Next: |Back to)/.test(nextLabel) ? 'Back to lesson' : nextLabel }
        await sleep(80)
        const row = [...document.querySelectorAll('#screen-course .cr-item')].find((r) => r.textContent.includes(item.title))
        check('echo: Back to lesson shows the row done and the lesson complete', screen === 'course' && b.label === 'Back to lesson' && !!row && row.classList.contains('done') && pageHas('.cr-complete'), `label=${b.label} done=${!!row && row.classList.contains('done')}`)
        showScreen('home'); course.view.name = 'map'; showScreen('course')
        const row2 = document.querySelector(`#screen-course .cr-lrow[data-id="${next.id}"]`)
        check('echo: the next lesson unlocked', nextLockedBefore && !!row2 && !row2.classList.contains('ahead'))
      }

      // ----- rhythm: count-in, taps through every input path, timing judged -----
      {
        const { lesson, item } = findItem(['rhythm'])
        seedBefore(lesson.id)
        course.openOwner(lesson.id); course.startItem(lesson.id, item.id); await sleep(60)
        const ready = screen === 'exercise' && exercise.type === 'rhythm' && exercise.run.state().phase === 'ready'
        document.querySelector('#screen-exercise [data-ex="go"]').click(); await sleep(250)
        const counting = exercise.run.state().phase === 'countin'
        tapKey('Space'); await sleep(40); await note(60)
        const routed = exercise.run.state().taps
        const plan = exercise.run.plan()
        const jitter = [12, -18, 25, -10, 8, 15, -5, 10]
        plan.onsets.forEach((o, i) => exercise.run.tapAt(o.ms + jitter[i % jitter.length]))
        exercise.run.judgeNow(); await sleep(60)
        const ok = !!document.querySelector('#screen-exercise .ex-result.ok') && document.querySelectorAll('#screen-exercise .rx-mark').length >= plan.onsets.length
        check('rhythm: count-in, Space and a MIDI note both counted as taps', ready && counting && routed === 2, `ready=${ready} counting=${counting} taps=${routed}`)
        const rec = recOf(lesson.id, item)
        check('rhythm: taps near the beat pass and the result is saved', ok && !!rec && rec.accuracy >= 0.95 && rec.stars >= 4, JSON.stringify(rec))
        const b = await backToLesson(lesson.id, item)
        check('rhythm: the button leads on', b.ok && /Back to|Next/.test(b.label), b.label)
        // mashing one key is not a rhythm
        course.openOwner(lesson.id); course.startItem(lesson.id, item.id); await sleep(40)
        document.querySelector('#screen-exercise [data-ex="go"]').click(); await sleep(150)
        for (let i = 0; i < 10; i++) exercise.run.tapAt(0)
        exercise.run.judgeNow(); await sleep(40)
        const miss = document.querySelector('#screen-exercise .ex-result.miss')
        check('rhythm: tapping everything at once does not pass', !!miss, document.querySelector('#screen-exercise .ex-rscore')?.textContent)
        showScreen('home')
      }

      // ----- ear: every question matches its answer; a wrong answer is explained -----
      {
        const { lesson, item } = findItem(['ear'])
        seedBefore(lesson.id)
        course.openOwner(lesson.id); course.startItem(lesson.id, item.id); await sleep(60)
        const rounds = item.params.rounds || 8
        let n = 0, wrongShown = false, firstWrong = true
        const kinds = new Set()
        for (; n < rounds + 2 && exercise && exercise.type === 'ear' && !document.querySelector('#screen-exercise .ex-result'); n++) {
          const q = exercise.run.question()
          kinds.add(q.kind)
          const other = q.options.find((o) => o.id !== q.answer)
          const button = (id) => [...document.querySelectorAll('#screen-exercise [data-ex="pick"]')].find((b) => b.dataset.id === id)
          if (firstWrong) {
            firstWrong = false
            button(other.id).click(); await sleep(20)
            wrongShown = !!document.querySelector('#screen-exercise .cr-fb.no') && document.querySelector('#screen-exercise .cr-fb').textContent.includes(q.why)
          } else button(q.answer).click()
          await sleep(15)
          document.querySelector('#screen-exercise [data-ex="nxt"]').click(); await sleep(15)
        }
        const rec = recOf(lesson.id, item)
        check('ear: every question answered and the wrong one explained', n === rounds && wrongShown && !!document.querySelector('#screen-exercise .ex-result'), `asked=${n}/${rounds} wrongShown=${wrongShown}`)
        check('ear: accuracy is right answers over questions', !!rec && Math.abs(rec.accuracy - (rounds - 1) / rounds) < 1e-9, JSON.stringify(rec))
        await backToLesson(lesson.id, item)
        showScreen('home')
      }

      // ----- sight: a seeded line, read note by note -----
      {
        const { lesson, item } = findItem(['sight'])
        seedBefore(lesson.id)
        course.openOwner(lesson.id); course.startItem(lesson.id, item.id); await sleep(60)
        const line = exercise.run.line()
        const drawn = document.querySelectorAll('#screen-exercise .sg-n').length
        await note(line.notes[0] + 1)           // a wrong first note, then the right one
        const waiting = exercise.run.state().i === 0 && !!document.querySelector('#screen-exercise .ex-status.no')
        for (const p of line.notes) await note(p)
        await sleep(60)
        const rec = recOf(lesson.id, item)
        const expected = (line.notes.length - 1) / line.notes.length
        check('sight: a wrong key waits, the line is read to the end and graded', drawn === line.notes.length && waiting && !!rec && Math.abs(rec.accuracy - expected) < 1e-9, `drawn=${drawn} waiting=${waiting} rec=${JSON.stringify(rec)}`)
        await backToLesson(lesson.id, item)
        showScreen('home')
      }

      // ----- the other item kinds finish through the results dialog or the quiz card -----
      const finishPlayer = async () => {
        for (let t = 0; t < 400 && $('results').classList.contains('hidden'); t++) {
          if (player) {
            if (!player.active) { player.setCountIn(0); player.setMode('PRACTISE'); player.play() }
            player.tick()
            if (player.waiting) for (const p of [...player.needPitches]) await note(p)
          }
          await sleep(30)
        }
        return !$('results').classList.contains('hidden')
      }
      for (const [label, types] of [['a toolbox exercise', ['five-finger', 'scale', 'arpeggio', 'chord']], ['a piece', ['piece']]]) {
        const found = findItem(types)
        if (!found) { check(label + ' runs through the results dialog', false, 'no such item'); continue }
        const { lesson, item } = found
        seedBefore(lesson.id)
        course.openOwner(lesson.id); course.startItem(lesson.id, item.id); await sleep(500)
        const shown = await finishPlayer()
        const rec = recOf(lesson.id, item)
        const nextLabel = $('resNext').textContent
        check(label + ' reports through the results dialog and is saved', shown && !!rec && rec.accuracy >= 0.8 && !!courseRun && courseRun.passed === true, `shown=${shown} rec=${JSON.stringify(rec)} next=${nextLabel}`)
        resultsPrimary.click(); await sleep(120)
        const left = !$('results').classList.contains('hidden')
        check(label + ': the results button leads on', !left && (screen === 'course' || screen === 'play') , `screen=${screen} next=${nextLabel}`)
        showScreen('home'); hideResults()
      }
      {
        const { lesson, item } = findItem(['notegame'])
        seedBefore(lesson.id)
        course.openOwner(lesson.id); course.startItem(lesson.id, item.id); await sleep(80)
        const rounds = item.params.rounds || 10
        for (let i = 0; i < rounds && quiz && !quiz.over; i++) {
          if (quiz.every) for (const pitch of quiz.targets) quizPress(pitch)
          else quizPress(quiz.q.pitch)
        }
        const rec = recOf(lesson.id, item)
        const back = $('quizBack')
        check('a note game reports and offers the way on', !!rec && rec.accuracy === 1 && !back.classList.contains('hidden'), `${JSON.stringify(rec)} back=${back.textContent}`)
        back.click(); await sleep(80)
        check('a note game: its button returns to the lesson or the next item', screen === 'course' || screen === 'quiz' || screen === 'exercise' || screen === 'play', screen)
        showScreen('home')
      }

      // ----- skip ahead, placement and the exam -----
      {
        localStorage.setItem('lumi.course', serializeProgress(emptyProgress()))
        showScreen('home'); course.view.name = 'map'; course.view.itemId = null; showScreen('course')
        const skip = document.querySelector('#screen-course [data-act="skip"][data-level="3"]')
        skip.click()
        const dialog = $('confirmDialog')
        const asked = dialog.open && $('confirmOk').textContent === 'Skip ahead'
        if (asked) {
          const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }))
          $('confirmOk').click()
          await Promise.race([closed, sleep(2000)])
        }
        const prog = stored()
        check('skip ahead asks, then opens the levels up to it', asked && JSON.stringify(prog.unlocked) === '[2,3]' && !!document.querySelector('#cr-level-3.st-open'), `asked=${asked} unlocked=${JSON.stringify(prog.unlocked)}`)

        localStorage.setItem('lumi.course', serializeProgress(emptyProgress())); course.show()
        const place = document.querySelector('#screen-course [data-act="placement"][data-level="1"]')
        place.click(); await sleep(60)
        const exam = COURSE.levels[0].exam
        const onExam = course.view.name === 'exam' && !!document.querySelector('#screen-course .cr-note')
        const live = exam.items.find((i) => ['rhythm', 'echo', 'ear', 'sight'].includes(i.type)) || exam.items[0]
        for (const it of exam.items) if (it !== live) course.record(exam.id, it, { accuracy: 1 })
        const beforePassed = !!stored().exams?.[COURSE.levels[0].id]?.passed
        if (['rhythm', 'echo', 'ear', 'sight'].includes(live.type)) {
          course.startItem(exam.id, live.id); await sleep(60)
          if (live.type === 'rhythm') { document.querySelector('#screen-exercise [data-ex="go"]').click(); await sleep(150); for (const o of exercise.run.plan().onsets) exercise.run.tapAt(o.ms + 10); exercise.run.judgeNow() }
          else if (live.type === 'ear') { for (let i = 0; i < 20 && !document.querySelector('#screen-exercise .ex-result'); i++) { document.querySelector(`#screen-exercise [data-id="${exercise.run.question().answer}"]`).click(); await sleep(10); document.querySelector('#screen-exercise [data-ex="nxt"]').click(); await sleep(10) } }
          else if (live.type === 'echo') { for (let i = 0; i < 12 && !document.querySelector('#screen-exercise .ex-result'); i++) { exercise.run.skipListening(); for (const p of exercise.run.phrase()) await note(p); await sleep(320); document.querySelector('#screen-exercise [data-ex="advance"]')?.click() } }
          else { for (const p of exercise.run.line().notes) await note(p) }
          await sleep(80)
        } else course.record(exam.id, live, { accuracy: 1 })
        const ex = stored().exams?.[COURSE.levels[0].id]
        check('placement: the exam taken early passes as a placement and opens level 2', onExam && !beforePassed && !!ex && ex.passed === true && ex.placement === true, `onExam=${onExam} exam=${JSON.stringify(ex)}`)
        if (screen === 'exercise') { const nb = document.querySelector('[data-ex="next"]'); nb && nb.click(); await sleep(60) }
        showScreen('home'); course.view.name = 'map'; course.view.itemId = null; showScreen('course')
        check('placement: level 2 is open on the map', !!document.querySelector('#cr-level-2.st-open'), document.querySelector('#cr-level-2')?.className)
        // the exam page: a pass is shown, and a task keeps its best result
        course.openOwner(exam.id)
        check('exam page shows the passed result', pageHas('.cr-complete') && /Exam passed/.test(document.querySelector('#screen-course .cr-complete-t')?.textContent || ''))
      }
    } catch (e) { check('exercise run', false, e && e.message) }
    if (exercise) { exercise.destroy(); exercise = null }
    if (saved == null) localStorage.removeItem('lumi.course'); else localStorage.setItem('lumi.course', saved)
    course.show()
    showScreen('home'); hideResults()
  }
  // course robustness: excess echo input, held keys on exit, Stop in the rhythm demo, trailing rests,
  // a one-hand run of a both-hands task, and a failed progress save
  {
    const check = (what, ok, got) => console.log('SELFTEST course ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const saved = localStorage.getItem('lumi.course')
    const realSet = Storage.prototype.setItem
    try {
      const mk = () => {
        const log = { pressed: new Set(), stops: 0, recs: [], scheduled: 0 }
        const deps = {
          now: () => performance.now(),
          press: (p) => log.pressed.add(p), release: (p) => log.pressed.delete(p),
          schedule() { log.scheduled++ }, click() {}, stopSound: () => { log.stops++ }, latencyMs: () => 0
        }
        const host = { title: 'Test', record: (r) => { log.recs.push(r); return { passed: false } }, next: () => ({ label: 'Next', primary: true, go() {} }), back() {} }
        const root = document.createElement('div')
        document.body.appendChild(root)
        return { log, deps, host, root }
      }
      const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : 'a', bubbles: true, cancelable: true }))
      const echoItem = { id: 'rt-echo', type: 'echo', title: 'Echo', passAt: { accuracy: 0.8 }, params: { tempo: 240, hand: 'right', rounds: 1, notes: [{ p: 60, beats: 1 }, { p: 62, beats: 1 }, { p: 64, beats: 1 }] } }
      // 1. more keys after the phrase is complete: no TypeError, input closed at once
      let m = mk(), ex = mountExercise(m.root, { item: echoItem, deps: m.deps, host: m.host }), threw = null
      ex.run.skipListening()
      try { for (const p of [60, 62, 64, 66, 67]) ex.input(p) } catch (e) { threw = e }
      await sleep(300)
      check('echo ignores keys after the phrase is complete', !threw && ex.run.state().played === 3, threw ? threw.message : 'played=' + ex.run.state().played)
      ex.destroy()
      // 2. leaving with a computer key held lets the note go
      m = mk(); ex = mountExercise(m.root, { item: echoItem, deps: m.deps, host: m.host })
      ex.run.skipListening()
      key('keydown', 'KeyA')
      const heldDown = m.log.pressed.size === 1
      ex.destroy(); key('keyup', 'KeyA')
      check('leaving an exercise with a key held releases its note', heldDown && m.log.pressed.size === 0, 'down=' + heldDown + ' left=' + m.log.pressed.size)
      // a tap on a rhythm followed at once by leaving
      const rItem = { id: 'rt-rhythm', type: 'rhythm', title: 'Rhythm', passAt: { accuracy: 0.8 }, params: { tempo: 240, timeSignature: '4/4', pattern: [1, 1, 1, -1] } }
      m = mk(); ex = mountExercise(m.root, { item: rItem, deps: m.deps, host: m.host })
      m.root.querySelector('[data-ex="go"]').click()
      key('keydown', 'Space')
      const tapDown = m.log.pressed.size === 1
      ex.destroy()
      await sleep(200)
      check('leaving rhythm right after a tap leaves nothing sounding', tapDown && m.log.pressed.size === 0, 'down=' + tapDown + ' left=' + m.log.pressed.size)
      // 3. Stop during the demo silences the scheduled audio
      m = mk(); ex = mountExercise(m.root, { item: rItem, deps: m.deps, host: m.host })
      m.root.querySelector('[data-ex="demo"]').click()
      const before = m.log.stops
      m.root.querySelector('[data-ex="stop"]').click()
      check('Stop in the rhythm demo cancels the scheduled sound', m.log.stops > before && ex.run.state().phase === 'ready', 'stops ' + before + '->' + m.log.stops)
      ex.destroy()
      // 4. a trailing rest is judged: the run lasts the whole pattern, and a tap in it costs
      m = mk(); ex = mountExercise(m.root, { item: rItem, deps: m.deps, host: m.host })
      const plan = ex.run.plan()
      m.root.querySelector('[data-ex="go"]').click()
      const endMs = ex.run.state().endMs
      for (let t = 0; t < 40 && ex.run.state().phase !== 'tap'; t++) await sleep(50)
      const p0 = ex.run.state().p0
      ex.input(72, p0); ex.input(72, p0 + 250); ex.input(72, p0 + 500)
      ex.input(72, p0 + 800)                                  // in the final rest
      ex.run.judgeNow()
      const acc = m.log.recs[0] && m.log.recs[0].accuracy
      check('a tap through a trailing rest lowers the score', endMs >= plan.totalMs && acc !== undefined && acc < 1 && acc > 0.5, 'endMs=' + endMs + ' total=' + plan.totalMs + ' acc=' + acc)
      ex.destroy()
      // 7. finishing an ear run cancels its pending callbacks: nothing sounds after the results appear
      const earItem = { id: 'rt-ear', type: 'ear', title: 'Ear', passAt: { accuracy: 0.8 }, params: { kind: 'higher-lower', rounds: 1 } }
      m = mk(); ex = mountExercise(m.root, { item: earItem, deps: m.deps, host: m.host })
      ex.run.pick(ex.run.question().answer); ex.run.next()
      const shownRes = !!m.root.querySelector('[data-ex="result"]'), schedAt = m.log.scheduled
      await sleep(700)
      check('nothing sounds after an ear exercise shows its results', shownRes && m.log.scheduled === schedAt && m.log.pressed.size === 0, 'scheduled ' + schedAt + '->' + m.log.scheduled)
      ex.destroy()
      // 8. stopSound also silences queued metronome clicks
      initAudio()
      const ctxA = audioContext()
      if (ctxA) { click(true, ctxA.currentTime + 5); const queued = pendingClicks(); cancelClicks(); check('cancelClicks silences queued metronome clicks', queued >= 1 && pendingClicks() === 0, queued + '->' + pendingClicks()) }
      // 5. a one-hand run of a both-hands task is not a course pass
      const both = COURSE.levels.flatMap((L) => [...L.lessons.flatMap((l) => l.items.map((it) => ({ owner: l.id, it }))), ...(L.exam ? L.exam.items.map((it) => ({ owner: L.exam.id, it })) : [])]).find((x) => x.it.type === 'piece' && x.it.params.tracks)
      if (!both) check('a one-hand run of a both-hands task records no pass', false, 'no both-hands piece')
      else {
        localStorage.setItem('lumi.course', serializeProgress(emptyProgress())); course.show()
        showScreen('course'); course.openOwner(both.owner); course.startItem(both.owner, both.it.id); await sleep(500)
        player.setHandFilter('right')
        for (let t = 0; t < 1000 && $('results').classList.contains('hidden'); t++) {
          if (player) {
            if (!player.active) { player.setCountIn(0); player.setMode('PRACTISE'); player.play() }
            player.tick()
            if (player.waiting) for (const p of [...player.needPitches]) { handleMidiMessage([0x90, p, 100]); handleMidiMessage([0x80, p, 0]); await sleep(12) }
          }
          await sleep(30)
        }
        const shown = !$('results').classList.contains('hidden')
        const stored = JSON.parse(localStorage.getItem('lumi.course') || '{}')
        const rec = stored.lessons && stored.lessons[both.owner] && stored.lessons[both.owner][both.it.id]
        check('a one-hand run of a both-hands task records no pass', shown && !rec && !!courseRun && courseRun.filtered === true && courseRun.passed === false, `shown=${shown} rec=${JSON.stringify(rec)} filtered=${courseRun && courseRun.filtered}`)
        hideResults(); showScreen('home')
      }
      // 6. a full storage keeps the earned pass in memory and says so; the next save retries
      localStorage.setItem('lumi.course', serializeProgress(emptyProgress())); course.show()
      const l1 = COURSE.levels[0].lessons[0], game = l1.items.find((i) => i.type === 'notegame')
      Storage.prototype.setItem = function (k, v) { if (k === 'lumi.course') throw new Error('QuotaExceededError'); return realSet.call(this, k, v) }
      course.record(l1.id, game, { accuracy: 1 })
      const toast = $('status').textContent
      const theory = l1.items.find((i) => i.type === 'theory')
      for (const it of l1.items) if (it !== theory) course.record(l1.id, it, { accuracy: 1 })
      showScreen('course'); course.openOwner(l1.id); course.startItem(l1.id, theory.id)
      ;[...document.querySelectorAll('#screen-course .cr-opt')].find((b) => Number(b.dataset.i) === theory.params.answer).click()
      const toast2 = $('status').textContent
      check('a success notice still carries the unsaved warning', /Lesson complete/.test(toast2) && /Progress could not be saved/.test(toast2), 'toast="' + toast2 + '"')
      course.show(); course.refreshHome()
      const kept = !!(course.progress.lessons[l1.id] && course.progress.lessons[l1.id][game.id]) && course.unsaved
      Storage.prototype.setItem = realSet
      course.show()
      const stored2 = JSON.parse(localStorage.getItem('lumi.course') || '{}')
      check('a failed progress save keeps the pass and retries', kept && /Progress could not be saved/.test(toast) && !course.unsaved && !!(stored2.lessons && stored2.lessons[l1.id]), `kept=${kept} toast="${toast}" unsaved=${course.unsaved}`)
    } catch (e) { check('robustness run', false, e && e.message) }
    Storage.prototype.setItem = realSet
    if (exercise) { exercise.destroy(); exercise = null }
    if (saved == null) localStorage.removeItem('lumi.course'); else localStorage.setItem('lumi.course', saved)
    course.show()
    showScreen('home'); hideResults()
  }
  // discovery, daily goal and the info dialogs
  {
    const check = (what, ok, got) => console.log('SELFTEST polish ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const savedDays = localStorage.getItem('lumi.days'), savedFilter = localStorage.getItem(FILTER_KEY)
    const savedGoal = settings.goalMin, savedTerm = searchTerm, savedChip = searchChip
    try {
      showScreen('search'); searchChip = 'songs'; searchTerm = ''; $('search').value = ''
      libFilter = { level: '', composer: '' }; renderLibrary()
      const grid = () => $('libraryGrid').children.length
      const label = () => $('libCount').textContent
      const total = grid()
      check('library count', total === allSongs().length && label() === total + ' songs', label())
      const labels = [...$('levelChips').children].map((b) => b.textContent)
      check('level chips are the real levels', labels[0] === 'All levels' && labels.includes('Virtuoso') && labels.includes('Intermediate') && labels.includes('First steps'), labels.join(','))
      setFilter({ level: 'Virtuoso' })
      const nV = grid()
      check('level filter', nV > 0 && nV < total && nV === allSongs().filter((i) => i.level === 'Virtuoso').length && label() === nV + ' songs', nV + ' of ' + total)
      setFilter({ composer: 'Chopin' })
      const nC = grid()
      check('composer filter', nC > 0 && nC <= nV && $('composerBtn').textContent.includes('Chopin'), nC)
      check('filter is remembered', JSON.stringify(store.get(FILTER_KEY)) === JSON.stringify({ level: 'Virtuoso', composer: 'Chopin' }))
      setFilter({ level: 'Level 1' })
      check('empty state offers Clear filters', grid() === 0 && !$('searchEmpty').classList.contains('hidden') && !$('searchEmptyClear').classList.contains('hidden') && label() === 'No songs', label())
      $('searchEmpty').querySelector('[data-empty="clear"]').click()
      check('clear filters', grid() === total && !libFilter.level && !libFilter.composer && $('clearFilters').classList.contains('hidden'), grid())
      // the catalogue: quick browse, accent-blind multi-word search, era and mood filters, the empty state
      const press = (name) => $('songToggles').querySelector('[data-toggle="' + name + '"]').click()
      const lines = [...$('libraryGrid').querySelectorAll('.lib-level')].map((n) => n.textContent)
      check('every cover says its level, easiest first', [...$('libraryGrid').children].every((t) => t.querySelector('.lib-level')) && (sortMode !== 'level' || lines[0].endsWith('First steps')), lines[0])
      press('originals')
      const own = allSongs().filter((i) => i.artist === ORIGINALS)
      check('one tap: Keylight Originals', grid() === own.length && own.length > 0 && !$('clearFilters').classList.contains('hidden'), grid())
      press('mine')
      check('one tap: they combine', grid() < own.length + 1 && $('libCount').textContent.includes('at your level'), $('libCount').textContent)
      setFilter({ level: 'Virtuoso' })
      check('a level chosen by hand replaces My level', !libFilter.mine && grid() === 0 && $('searchEmptyTitle').textContent === 'No song here matches', $('searchEmptyTitle').textContent)
      clearFilters()
      check('clear filters turns the one-tap ones off too', grid() === total && !$('songToggles').querySelector('.on'), grid())
      $('search').value = 'fur elise'; searchTerm = 'fur elise'; renderLibrary()
      check('search ignores accents', grid() >= 1 && [...$('libraryGrid').querySelectorAll('.tile-name')].some((n) => n.textContent === 'Für Elise'), grid())
      const eliseCount = grid()
      press('originals')
      check('hidden matches explain the active filters', grid() === 0 && $('searchEmptyTitle').textContent.includes('hidden by filters') && $('searchEmptyText').textContent.includes('Originals'))
      $('searchChips').querySelector('[data-chip="lessons"]').click()
      const hiddenSongs = $('searchEmptyClear').querySelector('[data-match="songs"]')
      check('lessons can find songs hidden by filters', !hiddenSongs.hidden && hiddenSongs.textContent.includes(String(eliseCount)))
      hiddenSongs.click()
      check('switching back explains hidden matches', searchChip === 'songs' && $('searchEmptyTitle').textContent.includes('hidden by filters'))
      $('searchEmptyClear').querySelector('[data-empty="clear"]').click()
      check('showing matches preserves search', searchTerm === 'fur elise' && $('search').value === searchTerm && grid() === eliseCount)
      $('search').value = 'Find the Key'; searchTerm = 'find the key'; renderLibrary()
      const gameMatch = $('searchEmptyClear').querySelector('[data-match="games"]')
      check('a game match is offered in Songs', grid() === 0 && gameMatch && !gameMatch.hidden)
      gameMatch?.click()
      check('the game match opens with the query intact', searchChip === 'games' && $('searchGames').childElementCount > 0 && $('search').value === 'Find the Key')
      $('searchChips').querySelector('[data-chip="songs"]').click()
      $('search').value = 'beethoven calm zzz'; searchTerm = 'beethoven calm zzz'; renderLibrary()
      check('every typed word is required', grid() === 0 && !$('searchEmpty').classList.contains('hidden') && !!$('searchEmpty').querySelector('[data-empty="add"]:not([hidden])'), grid())
      $('search').value = ''; searchTerm = ''
      const mood = $('moodChips').firstElementChild && $('moodChips').firstElementChild.dataset.mood
      if (mood) { setFilter({ mood }); check('mood filter', grid() > 0 && grid() <= total && allSongs().filter((i) => (i.moods || []).includes(mood)).length === grid() && $('filterBadge').textContent === '1', mood + ' ' + grid()) }
      setFilter({ level: '', composer: '', era: '', mood: '', length: '' })
      const long = [...allSongs()].filter((i) => i.heavy).length
      check('long piece marker', document.querySelectorAll('#libraryGrid .long-tag').length === long && long > 0, long)
      check('search chips kept', ['songs', 'lessons', 'games'].every((c) => document.querySelector('#searchChips [data-chip="' + c + '"]')) && ['mine', 'fits', 'originals', 'fav', 'imported'].every((c) => document.querySelector('#songToggles [data-toggle="' + c + '"]')))
      // goal ring
      const g = goalProgress(300, 10), g2 = goalProgress(600, 10), g3 = goalProgress(59, 5)
      check('goal ring maths', g.mins === 5 && g.frac === 0.5 && !g.done && g.left === 5 && g2.done && g2.frac === 1 && g3.mins === 0 && cleanGoal(7) === 10 && cleanGoal('20') === 20 && crossedGoal(599, 600, 10) && !crossedGoal(600, 601, 10) && !crossedGoal(0, 599, 10))
      const days = store.get('lumi.days', {}); days[todayKey()] = 300; store.set('lumi.days', days)
      settings.goalMin = 10
      // updateGoal queues the arc after laying it out. A hidden Electron
      // window can take a second to draw its next frame.
      const afterGoalFrame = () => Promise.race([new Promise((resolve) => requestAnimationFrame(resolve)), sleep(2500)])
      updateHome()
      await afterGoalFrame()
      check('goal ring shows 5 of 10', $('goalNow').textContent === '5' && $('goalTotal').textContent === '10' && /^50(\.0)?,? 100$/.test($('goalArc').style.strokeDasharray) && !$('goalRing').classList.contains('done'), $('goalArc').style.strokeDasharray)
      const goalName = () => $('goalRing').getAttribute('aria-label')
      check('goal progress keeps word boundaries for voice control', $('goalRing').querySelector('.gr-text').textContent.trim() === '5 of 10 min 5 min to go')
      check('goal ring voice label follows visible progress', goalName().includes('5 of 10 min') &&
        goalName().startsWith(STUDIO ? $('todayLine').textContent : '5 of 10 min 5 min to go'))
      settings.goalMin = 5; updateGoal(); await afterGoalFrame()
      check('goal reached state', $('goalRing').classList.contains('done') && $('goalNote').textContent === 'Goal reached')
      check('goal ring fills at the target', /^100(\.0)?,? 100$/.test($('goalArc').style.strokeDasharray), $('goalArc').style.strokeDasharray)
      check('changing daily goal updates the visible and spoken target', goalName().includes('5 of 5 min') &&
        goalName().includes('Goal reached') && (!STUDIO || $('todayLine').textContent.endsWith('5 of 5 min')))
      // shortcuts and About
      showScreen('home')
      $('search').dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }))
      const typed = $('shortcutsDialog').open
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', shiftKey: true, bubbles: true, cancelable: true }))
      check('? opens the shortcuts', !typed && $('shortcutsDialog').open && $('shortcutsDialog').textContent.includes('Space') && $('shortcutsDialog').textContent.includes('Replay'), 'typed=' + typed)
      $('shortcutsDialog').close()
      $('openAbout').click()
      check('About shows the version', $('aboutDialog').open && /^(v\d|development)/.test($('aboutVersion').textContent), $('aboutVersion').textContent)
      $('aboutDialog').close()
    } catch (e) { check('run', false, e && e.message) }
    for (const d of document.querySelectorAll('dialog[open]')) d.close()
    if (savedDays == null) localStorage.removeItem('lumi.days'); else localStorage.setItem('lumi.days', savedDays)
    if (savedFilter == null) localStorage.removeItem(FILTER_KEY); else localStorage.setItem(FILTER_KEY, savedFilter)
    libFilter = { level: '', composer: '' }; settings.goalMin = savedGoal; searchTerm = savedTerm; searchChip = savedChip
    showScreen('home')
  }
  // ---------- Support my device ----------
  {
    const check = (what, ok, got) => console.log('SELFTEST device support ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const nap = (ms) => new Promise((r) => setTimeout(r, ms))
    try {
      fakeSupportMidi = fakeMidiAccess()
      $('openDeviceSupport').click()
      for (let i = 0; i < 40 && !(deviceSupport.state().detected && !deviceSupport.state().busy); i++) await nap(100)
      const ds = deviceSupport.state()
      check('wizard opens from Settings', $('deviceDialog').open && !$('dsDetectBtn').disabled && $('dsPorts').children.length === 2, $('dsPorts').children.length)
      check('identity reply read', ds.identity.length === 1 && ds.identity[0].manufacturerId === '00 21 10' && ds.identity[0].version === '2.1.0.3', ds.identity[0] && ds.identity[0].manufacturerId)
      // the USB checklist: every non-hub device offered, the ones sharing a word with a MIDI port ticked, the rest not; the name is prefilled
      {
        const boxes = [...$('dsUsb').querySelectorAll('input[type="checkbox"]')]
        check('usb checklist lists every device', boxes.length === 5 && $('dsUsb').textContent.includes('Tracking Camera') && /Only ticked devices go into the report/.test($('dsUsb').textContent), boxes.length)
        check('usb checklist defaults', boxes.filter((b) => b.checked).length === 2 && boxes[0].checked && boxes[1].checked && !boxes[2].checked, boxes.map((b) => +b.checked).join(''))
        check('device name is prefilled from the first port', $('dsName').value === 'Example Keyboard', $('dsName').value)
        boxes[2].checked = true; boxes[2].onchange()
        let rep = deviceSupport.preview()
        check('ticked devices only in the report', rep.includes('USB devices: 3 of 5 shown') && rep.includes('Tracking Camera') && !rep.includes('USB Drive') && !rep.includes('Mousecorp'), rep.match(/USB devices: [^\n]*/)?.[0])
        boxes[2].checked = false; boxes[2].onchange()
        rep = deviceSupport.preview()
        check('unticking removes it again', rep.includes('USB devices: 2 of 5 shown') && !rep.includes('Tracking Camera'))
        check('usb selection reaches the report input', deviceSupport.usbForReport().shown === 5 && deviceSupport.usbForReport().devices.length === 2)
      }
      deviceSupport.go(1)
      await deviceSupport.startCapture()
      handleMidiMessage([0x90, 48, 70]); handleMidiMessage([0x80, 48, 0]); handleMidiMessage([0x90, 84, 110]); handleMidiMessage([0x80, 84, 0])
      handleMidiMessage([0xb0, 64, 127]); handleMidiMessage([0xb0, 64, 0]); handleMidiMessage([0xd0, 55])
      deviceSupport.stopCapture(true)
      stopAll(); setSustain(false); held.clear(); letGoAt.clear()
      const cap = deviceSupport.state().capture
      // per input port: one input plays a note on each of four channels (one channel per note), another sends pressure and a controller only
      await deviceSupport.startCapture()
      for (let ch = 0; ch < 4; ch++) deviceSupport.feed([0x90 + ch, 60 + ch, 50], 'fake-in-1')
      deviceSupport.feed([0xd0, 30], 'fake-in-2'); deviceSupport.feed([0xd0, 90], 'fake-in-2'); deviceSupport.feed([0xb0, 74, 12], 'fake-in-2')
      deviceSupport.stopCapture(true)
      {
        const cap = deviceSupport.state().capture
        const mine = cap && cap.ports['p:fake-in-1'], other = cap && cap.ports['p:fake-in-2']
        check('per-port statistics', !!mine && !!other && mine.noteOn === 4 && other.noteOn === 0 && other.channelPressure.count === 2 && other.channelPressure.max === 90 && !!other.cc[74], mine && mine.noteOn)
        check('per-port mpeLike flag', mpeLike(mine) === true && mpeLike(other) === false)
        check('per-port block in the Test step', /Example Keyboard/.test($('dsCaptureResult').textContent) && /sounded together on separate channels/.test($('dsCaptureResult').textContent) && /pressure/.test($('dsCaptureResult').textContent), $('dsCaptureResult').textContent.slice(0, 120))
      }
      check('capture keeps statistics only', cap && cap.noteOn === 2 && cap.low === 48 && cap.high === 84 && cap.velocity.min === 70 && cap.velocity.max === 110 && !!cap.cc[64] && cap.channelPressure.count === 1 && !JSON.stringify(cap).includes('"notes"'), cap && cap.noteOn)
      $('dsName').value = 'Example Maker Example Keyboard'
      $('dsNote').value = 'Keys work, lights do not. /Users/someone/Desktop/song.mid'
      deviceSupport.go(3)
      const text = $('dsPreview').textContent
      const json = /```json\n([\s\S]*?)\n```/.exec(text)
      check('preview shows the exact report', text.startsWith('Keylight device report') && text.includes('schema: keylight-device-report/1') && text.includes('Excluded:') && /characters/.test($('dsSize').textContent) && text === deviceSupport.preview(), $('dsSize').textContent)
      check('preview is valid and private', !!json && JSON.parse(json[1]).schema === 'keylight-device-report/1' && !text.includes('/Users/someone') && !/Desktop/.test(text), text.length)
      deviceSupport.go(4)
      await deviceSupport.copyReport()
      check('copy report builds the text', $('dsSendState').textContent.length > 0 && $('dsCopy').textContent === 'Copy report', $('dsSendState').textContent)
      // a close in the middle of opening a port, or a port that refuses, leaves no listener behind
      for (const [label, opts] of [['closed while opening', { openDelay: 60 }], ['port refuses', { openFails: true }]]) {
        fakeSupportMidi = fakeMidiAccess(opts)
        const port = fakeSupportMidi.inputs.get('fake-in-1')
        const started = deviceSupport.startCapture()
        if (opts.openDelay) deviceSupport.stopCapture(false)
        await started
        const cap2 = deviceSupport.state().capturing
        deviceSupport.stopCapture(false)
        const looking = deviceSupport.detect()
        if (opts.openDelay) deviceSupport.cancelDetect()
        await looking
        deviceSupport.cancelDetect()
        await nap(150)
        check('no listener left: capture ' + label, port.listenerCount() === 0 && !deviceSupport.state().capturing, port.listenerCount() + ',' + cap2)
      }
      fakeSupportMidi = null
      // the lights check stops when the wizard closes: no more notes, no key left lit, the button is back
      {
        const sent = []
        const port = { send: (m) => sent.push([...m]), open: async () => port }
        const keepOut = midiOutput
        midiOutput = port
        try {
          runMidiLightTest()
          await nap(250)
          const running = lightTestActive && $('testLights').disabled
          $('deviceDialog').close()
          const after = sent.length
          await nap(800)
          const lateOns = sent.slice(after).filter((m) => (m[0] & 0xf0) === 0x90 && m[2] > 0).length
          const lit = new Map()
          for (const m of sent) { const on = (m[0] & 0xf0) === 0x90 && m[2] > 0; lit.set(m[1], on) }
          check('lights check stops when the wizard closes', running && !lightTestActive && lateOns === 0 && ![...lit.values()].some(Boolean) && !$('testLights').disabled, `running=${running} lateOns=${lateOns} sent=${sent.length}`)
          // and when a song starts playing
          runMidiLightTest()
          await nap(100)
          cancelLightTest()
          const n2 = sent.length
          await nap(400)
          check('lights check stops when playback starts', !lightTestActive && sent.length === n2)
        } finally { midiOutput = keepOut; cancelLightTest() }
      }
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally {
      deviceSupport.stopCapture(false)
      fakeSupportMidi = null
      for (const d of document.querySelectorAll('dialog[open]')) d.close()
    }
  }
  // practice: the tab, the hub, a round that never touches the course, time counting, the metronome
  {
    const check = (what, ok, got) => console.log('SELFTEST practice ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const saved = { course: localStorage.getItem('lumi.course'), practice: localStorage.getItem(STATS_KEY), days: localStorage.getItem('lumi.days'), last: localStorage.getItem('lumi.streak.last'), count: localStorage.getItem('lumi.streak.count') }
    const restore = (k, v) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v) }
    const q = (sel) => document.querySelector(sel)
    const startBtn = (id) => q(`#screen-practice [data-id="${id}"] [data-act="start"]`)
    const stats = () => parseStats(localStorage.getItem(STATS_KEY))
    const playEar = async (right) => {
      for (let n = 0; n < 12 && exercise && exercise.type === 'ear' && !q('#screen-exercise .ex-result'); n++) {
        const qn = exercise.run.question()
        const id = right ? qn.answer : qn.options.find((o) => o.id !== qn.answer).id
        ;[...document.querySelectorAll('#screen-exercise [data-ex="pick"]')].find((b) => b.dataset.id === id).click(); await sleep(10)
        q('#screen-exercise [data-ex="nxt"]').click(); await sleep(10)
      }
    }
    try {
      localStorage.removeItem(STATS_KEY)
      showScreen('home'); hideResults()
      const tabs = [...document.querySelectorAll('#nav button')].map((b) => b.dataset.screen)
      check('the nav bar has Practice and no Achievements', tabs.join() === 'home,course,practice,search,settings', tabs.join())
      // Home: the Practice rail above Songs, defaults first, no Explore section
      const rail = [...document.querySelectorAll('#practiceRailList .pr-chip')].map((b) => b.dataset.id)
      const railEl = $('practiceRail'), songsEl = $('songRail').closest('.rail-section')
      check('Home shows the Practice rail above Songs with the defaults', rail.join() === 'playground,ear,rhythm' && !!(railEl.compareDocumentPosition(songsEl) & Node.DOCUMENT_POSITION_FOLLOWING) && !q('.explore'), rail.join())
      // Achievements: a button on Home, pushed, so Back returns to Home
      q('.home-ach').click()
      const onAch = screen === 'achievements'
      nav.back()
      check('Achievements opened from Home goes back to Home', onAch && screen === 'home', screen)
      // the hub
      q('#practiceRail [data-go="practice"]').click()
      const cards = [...document.querySelectorAll('#screen-practice .pr-item')].map((c) => c.dataset.id)
      check('the hub shows every activity once, in its two lists, and Practice is the current tab', screen === 'practice' && cards.join() === 'ear,echo,rhythm,sight,playground,jam,toolbox,games,metronome' && cards.slice().sort().join() === ACTIVITIES.map((a) => a.id).sort().join() && !!q('#nav [data-screen="practice"].on') && nav.depth() === 1, cards.join())
      const pickers = ACTIVITIES.filter((a) => a.kind === 'exercise').every((a) => !!q(`#screen-practice [data-id="${a.id}"] select`) && q(`#screen-practice [data-id="${a.id}"] select`).options.length === a.levels && q(`#screen-practice [data-id="${a.id}"] .pr-line`).textContent === a.line)
      check('each exercise has a picker with all its levels and a line that says what it is', pickers)
      const manual = q('#screen-practice [data-id="ear"] select')
      manual.value = '2'; manual.dispatchEvent(new Event('change'))
      startBtn('ear').click(); await sleep(40)
      const onTwo = practiceRun?.level === 2
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await sleep(30)
      check('an unfinished round keeps the selected Practice level', onTwo && screen === 'practice' && manual.value === '2')
      manual.value = '1'; manual.dispatchEvent(new Event('change'))
      // ear training: a perfect round, then Harder
      const courseBefore = localStorage.getItem('lumi.course')
      startBtn('ear').click(); await sleep(40)
      check('starting ear training shows the exercise screen', screen === 'exercise' && !!exercise && exercise.type === 'ear' && !!practiceRun && !courseExerciseRun && !!q('#nav [data-screen="practice"].on'), screen)
      await playEar(true)
      const labels = [...document.querySelectorAll('#screen-exercise .ex-acts button')].map((b) => b.textContent)
      check('after a good round the buttons are Again and Harder', !!q('#screen-exercise .ex-result') && labels.join() === 'Harder,Again', labels.join())
      const st1 = stats().items.ear
      check('the round is kept in lumi.practice and leaves lumi.course byte-identical', !!st1 && st1.plays === 1 && st1.best['1'] === 1 && st1.lastLevel === 1 && localStorage.getItem('lumi.course') === courseBefore, JSON.stringify(st1))
      q('#screen-exercise [data-ex="next"]').click(); await sleep(40)
      check('Harder starts the next level', screen === 'exercise' && practiceRun && practiceRun.level === 2 && exercise.item.params.kind === 'step-skip', practiceRun && practiceRun.level)
      // leaving half way writes nothing; Back (header) returns to Practice
      const beforeLeave = localStorage.getItem(STATS_KEY)
      q('#screen-exercise [data-ex="back"]').click(); await sleep(30)
      check('Back from a Practice exercise returns to Practice and writes nothing', screen === 'practice' && localStorage.getItem(STATS_KEY) === beforeLeave && localStorage.getItem('lumi.course') === courseBefore, screen)
      const sel = q('#screen-practice [data-id="ear"] select')
      check('the picker suggests the next level after a 90% round', sel.value === '2' && sel.selectedOptions[0].getAttribute('aria-label').includes('suggested'), sel.value + ' ' + sel.selectedOptions[0].textContent)
      // a poor round: Back to Practice and Again; Escape and the Android back button also return
      sel.value = '1'; sel.dispatchEvent(new Event('change'))
      check('the best result shows for the chosen level', q('#screen-practice [data-id="ear"] .pr-line').textContent.includes('100%'), q('#screen-practice [data-id="ear"] .pr-line').textContent)
      startBtn('ear').click(); await sleep(40)
      await playEar(false)
      const labels2 = [...document.querySelectorAll('#screen-exercise .ex-acts button')].map((b) => b.textContent)
      const st2 = stats().items.ear
      check('a poor round offers Back to Practice and Again and keeps the best', labels2.join() === 'Back to Practice,Again' && st2.plays === 2 && st2.best['1'] === 1 && localStorage.getItem('lumi.course') === courseBefore, labels2.join() + ' ' + JSON.stringify(st2))
      q('#screen-exercise [data-ex="next"]').click(); await sleep(30)
      check('Back to Practice lands on the Practice tab', screen === 'practice' && nav.current().screen === 'practice')
      startBtn('rhythm').click(); await sleep(40)
      const rhythmOn = screen === 'exercise' && exercise.type === 'rhythm'
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      check('Escape from a Practice exercise returns to Practice', rhythmOn && screen === 'practice', screen)
      startBtn('echo').click(); await sleep(40)
      const echoOn = screen === 'exercise' && exercise.type === 'echo'
      const handled = globalThis.__keylightBack()
      check('Android back from a Practice exercise returns to Practice', echoOn && handled === true && screen === 'practice', screen)
      startBtn('sight').click(); await sleep(40)
      check('sight-reading starts from Practice too', screen === 'exercise' && exercise.type === 'sight' && !!q('#screen-exercise .sg-n'))
      nav.back()
      check('a Practice round never changes the course file', localStorage.getItem('lumi.course') === courseBefore)
      // Home rail after use: recent first
      showScreen('home')
      const rail2 = [...document.querySelectorAll('#practiceRailList .pr-chip')].map((b) => b.dataset.id)
      check('the Home rail puts the activity you finished first, then the defaults', rail2.join() === 'ear,playground,rhythm', rail2.join())
      // screens launch through callbacks
      showScreen('practice', { tab: true })
      q('#screen-practice [data-id="games"] [data-act="start"]').click()
      const gamesOn = screen === 'games'
      nav.back()
      q('#screen-practice [data-id="playground"] [data-act="start"]').click()
      check('Games and Playground launch from Practice and Back returns', gamesOn && screen === 'play' && freeplay && stats().items.games.plays === 1, screen)
      nav.back()
      check('Back from the Playground returns to Practice', screen === 'practice', screen)
      // time counts through one function, without double counting
      const today = () => store.get('lumi.days', {})[todayKey()] || 0
      startBtn('ear').click(); await sleep(30)
      lastActAt = performance.now(); const t0 = today(); practiceTick(); const counted = today() - t0
      lastActAt = performance.now() - 30000; practiceTick(); const idle = today() - t0 - counted
      check('time in an exercise counts toward the day, an idle one does not', counted === 1 && idle === 0, `counted=${counted} idle=${idle}`)
      nav.back()
      // the metronome
      const m = () => practiceUi.metronome()
      const setBpm = (v) => { const i = q('#prTempo'); i.value = String(v); i.dispatchEvent(new Event('change')) }
      const metroRow = q('#screen-practice [data-id="metronome"] .pr-go')
      metroRow.click()
      check('the metronome opens under its row', metroRow.getAttribute('aria-expanded') === 'true' && q('.pr-metro').getClientRects().length > 0)
      q('#screen-practice .pr-start').click()
      let pending = 0, lit = false
      for (let i = 0; i < 70; i++) { await sleep(20); pending = Math.max(pending, pendingClicks()); lit = lit || !!q('#screen-practice .pr-dot.now') }
      check('the metronome starts, schedules clicks and moves the beat indicator', practiceUi.metronomeRunning() && pending >= 1 && lit && m().beat >= 0, `pending=${pending} lit=${lit} beat=${m().beat}`)
      const t1 = today(); practiceTick()
      check('metronome time counts toward the daily goal', today() - t1 === 1)
      setBpm(300); const clamped = m().bpm
      setBpm(10); const floor = m().bpm
      setBpm(120)
      q('#screen-practice [data-n="3"]').click(); await sleep(60)
      check('tempo is held to 40-220 and beats per bar can change while running', clamped === 220 && floor === 40 && m().bpm === 120 && m().beatsPerBar === 3 && document.querySelectorAll('#screen-practice .pr-dot').length === 3 && practiceUi.metronomeRunning(), `bpm=${m().bpm} bpb=${m().beatsPerBar}`)
      q('#screen-practice .pr-tap').click(); await sleep(500); q('#screen-practice .pr-tap').click()
      metroRow.click()
      check('closed, it keeps running and its row says so', practiceUi.metronomeRunning() && q('.pr-metro').hidden && q('#screen-practice [data-id="metronome"] .pr-line').textContent === 'Running at ' + m().bpm)
      check('tap tempo sets the tempo', m().bpm >= 100 && m().bpm <= 130, 'bpm=' + m().bpm)
      q('#screen-practice .pr-start').click()
      check('the metronome stops on Stop and its clicks are cancelled', !practiceUi.metronomeRunning() && pendingClicks() === 0 && !q('#screen-practice .pr-dot.now') && q('#screen-practice .pr-start').textContent === 'Start', 'pending=' + pendingClicks())
      q('#screen-practice .pr-start').click(); await sleep(150)
      const was = practiceUi.metronomeRunning()
      showScreen('settings')
      check('the metronome stops when the screen is left', was && !practiceUi.metronomeRunning() && pendingClicks() === 0, `was=${was}`)
      const t2 = today(); practiceTick()
      check('and then counts nothing', today() === t2)
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally {
      practiceUi.stopMetronome()
      restore('lumi.course', saved.course); restore(STATS_KEY, saved.practice); restore('lumi.days', saved.days); restore('lumi.streak.last', saved.last); restore('lumi.streak.count', saved.count)
      showScreen('home'); hideResults()
    }
  }
  // jam: the screen, the input routing, a recorded loop, the layout, leaving and coming back
  {
    const check = (what, ok, got) => console.log('SELFTEST jam ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const q = (sel) => document.querySelector(sel)
    const all = (sel) => [...document.querySelectorAll(sel)]
    const savedJam = localStorage.getItem('lumi.jam')
    const savedDays = localStorage.getItem('lumi.days')
    const savedStats = localStorage.getItem(STATS_KEY)
    const realClick = HTMLAnchorElement.prototype.click, realCreate = URL.createObjectURL
    const waitFor = async (fn, ms = 6000) => { for (let t = 0; t < ms; t += 50) { if (fn()) return true; await sleep(50) } return false }
    const clickLabel = (label) => { const b = q(`#screen-jam [aria-label="${label}"]`); if (b) b.click(); return !!b }
    try {
      localStorage.removeItem('lumi.jam')
      showScreen('home'); hideResults(); showScreen('practice', { tab: true })
      check('Practice shows a Jam card', !!q('#screen-practice [data-id="jam"] [data-act="start"]'))
      q('#screen-practice [data-id="jam"] [data-act="start"]').click(); await sleep(150)
      const ui = jamUi
      check('opening it mounts the screen', screen === 'jam' && !!ui && !!q('#screen-jam .jam') && ui.state().trackCount === 4 && !!q('#screen-jam .jam-key'), `screen=${screen}`)
      check('the starter beat is in place and the transport is stopped', !ui.state().playing && ui.state().session.tracks[0].slots[0].events.length > 8)
      // tempo up so a bar passes quickly
      const bpm = q('#screen-jam input[aria-label="Tempo in beats per minute"]'); bpm.value = '220'; bpm.dispatchEvent(new Event('change')); await sleep(30)
      check('the tempo field sets the tempo', ui.state().session.bpm === 220, 'bpm=' + ui.state().session.bpm)
      clickLabel('Play'); await sleep(900)
      check('Play starts the clock and the starter beat schedules hits', ui.state().playing && ui.state().beat > 0.5 && ui.state().scheduled >= 4 && q('#screen-jam [aria-label="Stop"]'), `beat=${ui.state().beat.toFixed(2)} scheduled=${ui.state().scheduled}`)
      // keyboard input while Jam shows reaches Jam, not the synth
      const before = activeVoiceCount()
      handleNoteOn(60, 90, 0)
      const heldInJam = ui.state().heldNotes, plainVoices = activeVoiceCount()
      handleNoteOff(60, 0, 80)
      handleMidiMessage([0x90, 64, 100]); handleMidiMessage([0xE0, 0, 0x60]); handleMidiMessage([0xD0, 50]); handleMidiMessage([0xB0, 74, 40])
      const heldAfterMsg = ui.state().heldNotes
      handleMidiMessage([0x80, 64, 70])
      check('a key reaches Jam and starts no normal synth voice', before === 0 && heldInJam === 1 && plainVoices === 0 && heldAfterMsg === 1 && ui.state().heldNotes === 0 && activeVoiceCount() === 0, `before=${before} held=${heldInJam} voices=${plainVoices} afterMsg=${heldAfterMsg}`)
      // record a loop on the chords track
      check('the chords track plays the keys', ui.state().session.prefs.track === 2)
      clickLabel('Record Chords loop 1')
      check('arming shows the slot as armed', ui.state().session.rec.phase === 'armed' && /armed/.test(q('#screen-jam [aria-label^="Chords loop 1"]').getAttribute('aria-label')), ui.state().session.rec.phase)
      // the take opens a little ahead of the audio: play once the music has reached its first beat
      const started = await waitFor(() => ui.state().session.rec.phase === 'recording' && ui.state().beat >= ui.state().session.rec.startBeat)
      handleNoteOn(60, 100, 0); await sleep(120); handleNoteOff(60, 0, 64)
      handleNoteOn(64, 100, 0); await sleep(120); handleNoteOff(64, 0, 64)
      clickLabel('Stop recording Chords loop 1')
      const saved = await waitFor(() => !!ui.state().session.tracks[2].slots[0])
      const clip = ui.state().session.tracks[2].slots[0]
      check('arming, playing notes and passing bar lines records a clip', started && saved && clip.events.length === 2 && clip.lengthBeats % 4 === 0, `started=${started} events=${clip && clip.events.length}`)
      check('the take announces itself and the slot plays', /^Loop saved/.test(ui.state().session.announce.text) && ui.state().session.tracks[2].active[0] === 0, ui.state().session.announce.text)
      // practice time counts while the transport runs
      const day = () => store.get('lumi.days', {})[todayKey()] || 0
      const d0 = day(); practiceTick()
      check('Jam counts toward the daily goal while it plays', day() - d0 === 1)
      // a drum step
      const cell = q('#screen-jam [aria-label="Kick, step 2 of 16, off"]'); cell.click()
      check('a drum step toggles on', !!q('#screen-jam [aria-label="Kick, step 2 of 16, on"]') && ui.state().session.tracks[0].slots[0].events.length > 8)
      clickLabel('Stop'); await sleep(60)
      check('Stop silences the tracks', !ui.state().playing && jamVoiceCount() === 0, `jam voices=${jamVoiceCount()}`)
      // scale lock dims keys
      const lockBox = all('#screen-jam .jam-check').find((l) => l.textContent === 'Scale lock').querySelector('input')
      const dimsBefore = all('#screen-jam .jam-key.dim').length
      lockBox.checked = true; lockBox.dispatchEvent(new Event('change')); await sleep(30)
      const dims = all('#screen-jam .jam-key.dim').length
      check('scale lock dims the keys outside the scale', dimsBefore === 0 && dims >= 8 && ui.state().session.prefs.scaleLock, `dim=${dims}`)
      lockBox.checked = false; lockBox.dispatchEvent(new Event('change'))
      // export
      let blob = null
      URL.createObjectURL = (b) => { blob = b; return 'blob:jam-test' }
      HTMLAnchorElement.prototype.click = function () { /* no save dialog in the test */ }
      clickLabel('Export MIDI file for this session'); await sleep(50)
      URL.createObjectURL = realCreate; HTMLAnchorElement.prototype.click = realClick
      const head = blob ? new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 4)) : ''
      check('export produces a MIDI file', head === 'MThd', head)
      // the layout: the window's width, then 360 px wide, then the touch targets and the nav bar
      const el = $('screen-jam')
      const tooSmall = () => all('#screen-jam .jam button, #screen-jam .jam select, #screen-jam .jam input:not([type="radio"]):not([type="checkbox"])')
        .filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 43.5 || (r.width < 43.5 && !b.classList.contains('jam-key'))) })
        .map((b) => (b.getAttribute('aria-label') || b.textContent || b.className).slice(0, 30) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height))
      const wide = el.scrollWidth <= el.clientWidth + 1
      check('no sideways overflow at the window width', wide, `scroll=${el.scrollWidth} client=${el.clientWidth}`)
      check('every control is at least 44 px', tooSmall().length === 0, tooSmall().slice(0, 6).join('; '))
      const kbWide = q('#screen-jam .jam-key.black').getBoundingClientRect().width + 8
      check('a black key has a 44 px touch area', kbWide >= 43.5, 'width+reach=' + Math.round(kbWide))
      el.style.width = '360px'; el.style.maxWidth = '360px'; await sleep(60)
      const narrow = el.scrollWidth <= el.clientWidth + 1
      const wider = all('#screen-jam .jam-card').filter((c) => c.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).length
      check('no sideways overflow at 360 px wide', narrow && wider === 0, `scroll=${el.scrollWidth} client=${el.clientWidth} cardsOver=${wider}`)
      el.style.width = ''; el.style.maxWidth = ''
      el.scrollTop = el.scrollHeight; await sleep(60)
      const cards = all('#screen-jam .jam-card'), navRect = $('nav').getBoundingClientRect(), navTop = navRect.width > navRect.height ? navRect.top : window.innerHeight   // a side column (wide windows) cannot cover the page's end
      const lowest = Math.max(...cards.filter((c) => c.getClientRects().length).map((c) => c.getBoundingClientRect().bottom))   // the Keyboard card is no longer the last one on a phone
      check('nothing sits under the nav bar once scrolled to the end', lowest <= navTop + 1, `bottom=${Math.round(lowest)} nav=${Math.round(navTop)}`)
      el.scrollTop = 0
      await sleep(650)
      const stored = (() => { try { return JSON.parse(localStorage.getItem('lumi.jam')) } catch { return null } })()
      check('the session is saved', !!stored && stored.v === 1 && stored.bpm === 220 && stored.tracks[2].slots[0] && stored.tracks[2].slots[0].events.length === 2)
      // leaving: Back lands on Practice and nothing is left running
      clickLabel('Play'); await sleep(250)
      nav.back(); await sleep(80)
      const gone = ui.state()
      check('Back lands on Practice and the screen is destroyed', screen === 'practice' && jamUi === null && gone.alive === false && gone.trackCount === 0 && !gone.playing && $('screen-jam').children.length === 0, `screen=${screen} alive=${gone.alive} tracks=${gone.trackCount}`)
      check('no Jam voice is left sounding', jamVoiceCount() === 0 && !jamLit.size, 'voices=' + jamVoiceCount())
      const t2 = day(); practiceTick()
      check('and it counts nothing', day() === t2)
      // coming back restores the saved session; Escape and the screen's own Back both leave
      q('#screen-practice [data-id="jam"] [data-act="start"]').click(); await sleep(150)
      const again = jamUi
      check('entering again restores the saved session', !!again && again !== ui && again.state().session.bpm === 220 && again.state().session.tracks[2].slots[0].events.length === 2)
      q('#screen-jam [aria-label="Leave Jam"]').click(); await sleep(60)
      check("the screen's own Back returns to Practice", screen === 'practice' && jamUi === null, screen)
      q('#screen-practice [data-id="jam"] [data-act="start"]').click(); await sleep(100)
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      check('Escape returns to Practice', screen === 'practice' && jamUi === null, screen)
      q('#screen-practice [data-id="jam"] [data-act="start"]').click(); await sleep(100)
      showScreen('settings')
      check('switching tabs destroys it too', screen === 'settings' && jamUi === null && jamVoiceCount() === 0)
      check('Reset progress keeps Jam sessions', !isProgressKey('lumi.jam') && !isProgressKey('lumi.jam.draft'))
      check('Reset progress clears best accuracy', isProgressKey('lumi.bestacc.imported:x') && !isProgressKey('lumi.fav.imported:x'))
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally {
      URL.createObjectURL = realCreate; HTMLAnchorElement.prototype.click = realClick
      if (jamUi) { const j = jamUi; jamUi = null; j.destroy() }
      const restoreItem = (k, v) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v) }
      restoreItem('lumi.jam', savedJam); restoreItem('lumi.days', savedDays); restoreItem(STATS_KEY, savedStats)
      $('screen-jam').style.width = ''; $('screen-jam').style.maxWidth = ''
      showScreen('home'); hideResults()
    }
  }
  // navigation: Back returns to the previous page, not always Home
  {
    const check = (what, ok, got) => console.log('SELFTEST nav ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const savedTerm = searchTerm, savedChip = searchChip
    try {
      showScreen('home'); hideResults()
      showScreen('settings'); nav.back()
      check('Home, Settings, back lands on Home', screen === 'home', screen)
      showScreen('search'); searchChip = 'songs'; $('search').value = 'twin'; searchTerm = 'twin'
      $('screen-search').scrollTop = 40
      showScreen('settings'); nav.back()
      check('Search, Settings, back lands on Search with its text', screen === 'search' && $('search').value === 'twin' && searchTerm === 'twin', screen + ' text=' + $('search').value)
      showScreen('home'); showScreen('course'); showScreen('toolbox'); nav.back()
      check('Course, Scales & chords, back lands on Course', screen === 'course', screen)
      showScreen('home'); showScreen('course'); showScreen('games'); nav.back()
      check('Course, Games, back lands on Course', screen === 'course', screen)
      showScreen('home')
      await openLibrary('twinkle.xml')
      check('Home, song, the song is on screen', screen === 'play' && !!song, screen)
      nav.back()
      check('back from the song lands on Home', screen === 'home', screen)
      const handled = nav.back()
      check('a second back does not re-enter the song', screen === 'home' && handled === false, screen + ' handled=' + handled)
      check('Android back on Home leaves the app', globalThis.__keylightBack() === false && screen === 'home')
      showScreen('search'); showScreen('play', {}); check('the song stays out of the stack', nav.depth() <= 3, 'depth=' + nav.depth())
      showScreen('home')
      check('Home starts a fresh stack', nav.depth() === 1 && nav.current().screen === 'home', 'depth=' + nav.depth())
      showScreen('settings', { tab: true })
      check('a tab starts a fresh stack and back goes Home', nav.depth() === 1 && nav.back() && screen === 'home', screen)
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally { searchTerm = savedTerm; searchChip = savedChip; $('search').value = savedTerm; showScreen('home'); hideResults() }
  }
  // piano-roll note editor: opens on an imported song, an edit through its model is saved by Done, the song
  // reopens with the new note and the grid settings, and the normal player has the edited notes
  {
    const check = (what, ok, got) => console.log('SELFTEST roll ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const openFromButton = async () => {
      $('editSong').click()
      // Imported songs are read asynchronously. Wait for the real button to finish opening the editor.
      for (let i = 0; i < 250 && !rollEditor.isOpen(); i++) await sleep(20)
    }
    let savedId = null
    try {
      const notes = [60, 62, 64, 65, 67].map((pitch, i) => ({ pitch, start: i * 0.6, dur: 0.5, vel: 90, hand: 'right', finger: i + 1 }))
      const rec = await saveImported({ title: 'selftest roll', notes, duration: 3, tempo: 100, source: 'score' })
      savedId = rec.id
      await loadImportedLibrary(); await openImported(rec.id)
      await openFromButton()
      const ui = rollEditor.controller
      check('Edit notes opens the piano roll on the song', rollEditor.isOpen() && !!ui && ui.model.notes.length === 5 && !!document.querySelector('.rl-overlay canvas'), ui && ui.model.notes.length)
      const btn = [...document.querySelectorAll('.rl-overlay button')].filter((b) => b.getClientRects().length)
      check('toolbar buttons are at least 44 points', btn.length > 8 && btn.every((b) => b.getBoundingClientRect().width >= 43.5 && b.getBoundingClientRect().height >= 43.5), btn.filter((b) => b.getBoundingClientRect().height < 43.5).length)
      nav.back(); await sleep(50)
      check('back closes the unchanged editor', !rollEditor.isOpen() && !document.querySelector('.rl-overlay'))
      await openFromButton()
      const edit = rollEditor.controller
      const first = edit.model.notes[0]
      edit.model.select([first.key]); edit.model.moveNotes([first.key], 0, 2)
      edit.model.setDivision(4); edit.model.setGridOffset(0.05)
      await edit.done(); await sleep(250)
      const back = await getImported(rec.id)
      const moved = back.notes.find((n) => n.start === 0)
      check('Done saved the moved note', !!moved && moved.pitch === 62 && back.notes.length === 5, moved && moved.pitch)
      check('the grid settings are saved with the song', !!back.grid && back.grid.division === 4 && Math.abs(back.grid.offset - 0.05) < 1e-6, JSON.stringify(back.grid))
      check('the editor closed and the song reopened with the edit', !rollEditor.isOpen() && screen === 'play' && !!song && !!song.notes.find((n) => n.start === 0 && n.pitch === 62), screen)
      const p = new Player({ getCtx: audioContext }); p.load(song)
      check('the player plays the edited notes', p.song && p.song.notes.some((n) => n.start === 0 && n.pitch === 62), p.song && p.song.notes.length)
      await openFromButton()
      check('reopening restores the grid', rollEditor.isOpen() && rollEditor.controller.model.division === 4 && Math.abs(rollEditor.controller.model.gridOffset - 0.05) < 1e-6)
      rollEditor.close(); await sleep(50)
      check('close removes the editor', !rollEditor.isOpen() && !document.querySelector('.rl-overlay'))
      const opening = rollEditor.open()
      nav.back()
      await opening
      check('Back during a read leaves the player without opening a stale editor', screen !== 'play' && !rollEditor.isOpen() && !document.querySelector('.rl-overlay'), screen)
    } catch (e) { check('ran to the end', false, e && e.message) }
    finally {
      rollEditor.close()
      if (savedId) await deleteImported(savedId)
      await loadImportedLibrary(); showScreen('home'); hideResults()
    }
  }
  // The lyrics editor uses the live clock, saves the imported record, and restores the player on close.
  {
    const check = (what, ok, got) => console.log('SELFTEST lyrics editor ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    let savedId
    try {
      const notes = [0, 1, 2].map((start, i) => ({ pitch: 60 + i, start, dur: 0.4, hand: 'right', vel: 90 }))
      const rec = await saveImported({ title: 'selftest lyrics', notes, duration: 4, tempo: 100, source: 'score' })
      savedId = rec.id
      await openImported(savedId)
      const p = player
      p.setMode('PRACTISE')
      p.setAdvancement('pauseAndPlay')
      p.setRate(0.75)
      p.setCountIn(4)
      p.setSection(0.5, 3.5)
      p.setLoop(1, 2, true)
      const transportSettings = () => JSON.stringify([p.mode, p.advancement, p.rate, p.loop, p.countIn, p.sectionStart, p.endAt, p.position])
      const before = transportSettings()
      $('hudMore').click()
      $('btnEditLyrics').focus()
      $('btnEditLyrics').click()
      for (let i = 0; i < 50 && !lyricsEditor.isOpen(); i++) await sleep(20)
      check('opens from More', lyricsEditor.isOpen() && !document.body.classList.contains('hud-more') && $('btnEditLyrics').ariaLabel === 'Add lyrics')
      const input = $('lyricsText')
      input.value = 'First line\nSecond line\nThird line'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      for (const key of [' ', '1', '2', '3', 'z', 'x']) {
        input.dispatchEvent(new KeyboardEvent('keydown', { key, code: key === ' ' ? 'Space' : undefined, bubbles: true }))
      }
      check('typing leaves the player paused in Watch', p.mode === 'WATCH' && !p.active)
      $('lyricsStart').click()
      check('uses Watch without count-in, loop or section', p.mode === 'WATCH' && p.active && p.countIn === 0 && !p.loop.on && p.sectionStart === 0 && p.endAt == null && p.rate === 0.75)
      check('focuses the tap pad', document.activeElement === $('lyricsTap'))
      const hidden = Object.getOwnPropertyDescriptor(document, 'hidden')
      try {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
      } finally {
        if (hidden) Object.defineProperty(document, 'hidden', hidden)
        else delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
      }
      check('backgrounding pauses timing without closing the editor', lyricsEditor.isOpen() && !p.active && $('lyricsPause').textContent === 'Resume')
      $('lyricsPause').dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }))
      check('mouse resume returns focus to the pad', p.active && document.activeElement === $('lyricsTap'))
      try {
        p.currentPosition = () => 0.15
        $('lyricsTap').dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true, button: 0 }))
        $('lyricsTap').dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }))
        check('pointer activation taps once even with a zero-detail click', lyricsEditor.session.tapper.timedCount === 1)
        const keyTap = (key, repeat = false) => $('lyricsTap').dispatchEvent(new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true }))
        p.currentPosition = () => 1.15
        keyTap(' ', true)
        check('holding Space does not repeat a tap', lyricsEditor.session.tapper.timedCount === 1)
        keyTap(' ')
        p.currentPosition = () => 2.15
        keyTap('Enter')
      } finally { delete p.currentPosition }
      check('last tap pauses in review', lyricsEditor.session.step === 'review' && !p.active)
      const previews = [...$('lyricsReview').querySelectorAll('.le-preview')]
      check('preview names include the visible time and words', previews.length === 3 &&
        previews.every(b => b.ariaLabel.includes(b.querySelector('.le-time').textContent + ' ' + b.querySelector('.le-words').textContent)))
      await lyricsEditor.save()
      const lines = lyricsOfSong(await getImported(savedId))
      check('saves three timed lines', lines.length === 3 && lines.every((line, i) => line.t === i), JSON.stringify(lines))
      check('shows saved lyrics and restores playback settings', !lyricsEditor.isOpen() && !p.active && before === transportSettings() &&
        $('btnEditLyrics').ariaLabel === 'Lyric timing' && $('btnLyrics').ariaPressed === 'true' && !$('lyrics').classList.contains('hidden') &&
        document.activeElement === $('hudMore'))
      await lyricsEditor.open(song)
      check('reopens in review with Save disabled and Back hidden', lyricsEditor.session.step === 'review' &&
        document.activeElement === $('lyricsReviewTitle') && $('lyricsSave').disabled && $('lyricsBack').hidden && getComputedStyle($('lyricsBack')).display === 'none')
      lyricsEditor.session.clear(0)
      $('lyricsEditor').querySelector('[data-step="review"] [data-cancel]').click()
      check('cancel restores playback and discards changes', !lyricsEditor.isOpen() && before === transportSettings() &&
        lyricsOfSong(await getImported(savedId)).length === 3)
      await lyricsEditor.open(song)
      $('lyricsReview').querySelector('button[aria-label="Clear, line 1"]').click()
      $('lyricsBack').click()
      onFinish({ mode: 'WATCH' })
      check('song end returns to review without results', lyricsEditor.session.step === 'review' && $('results').classList.contains('hidden'))
      for (const button of $('lyricsReview').querySelectorAll('button[aria-label^="Clear,"]')) button.click()
      const untimed = $('lyricsReview').querySelector('.le-preview:disabled')
      check('untimed words stay readable', untimed && getComputedStyle(untimed).opacity === '1' && untimed.ariaLabel.includes(untimed.textContent))
      check('offers removal when all times are cleared', $('lyricsSave').textContent === 'Remove lyrics')
      await lyricsEditor.save()
      check('clears saved lyrics', lyricsOfSong(await getImported(savedId)).length === 0 && $('btnLyrics').classList.contains('hidden') &&
        $('lyrics').classList.contains('hidden') && $('btnEditLyrics').ariaLabel === 'Add lyrics' && showLyrics)
      await lyricsEditor.open(song)
      const attached = await importSongFile(new File(['[00:01.00]From the lyrics file'], 'selftest.lrc'))
      check('attaching an LRC closes the editor and applies the file', attached === 'saved' && !lyricsEditor.isOpen() &&
        lyricsOfSong(await getImported(savedId))[0]?.text === 'From the lyrics file')
    } catch (e) { check('ran to the end', false, e.message) }
    finally {
      lyricsEditor.close()
      if (savedId) await deleteImported(savedId)
      await loadImportedLibrary(); showScreen('home'); hideResults()
    }
  }
  // first-lesson tour: stops with a missing target are skipped, Skip sets the flag, and the page is left clean
  {
    const check = (what, ok, got) => console.log('SELFTEST tour ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    try {
      const was = settings.tourDone
      settings.tourDone = false
      const box = { left: 20, top: 20, width: 120, height: 48 }
      const ctl = await startTour({ stops: [
        { target: '#noSuchControl', title: 'Missing', body: 'x' },
        { target: () => null, title: 'Empty', body: 'x' },
        { target: () => box, title: 'Here', body: 'y' },
        { target: () => box, when: () => false, title: 'Vetoed', body: 'z' }
      ] })
      check('skips missing targets', ctl.count === 1 && !!document.querySelector('.tour-card') && document.querySelector('.tour-title').textContent === 'Here', 'count=' + ctl.count)
      check('the flag waits until it is seen', settings.tourDone === false)
      ctl.skip()
      check('skip sets the flag and removes the tour', settings.tourDone === true && !document.querySelector('.tour-root') && ctl.done, 'flag=' + settings.tourDone)
      settings.tourDone = was; saveSettings()
    } catch (e) { check('run', false, e && e.message) }
  }
  // review fixes: the tour and the setup screen hold the page back, identify fits the bridge queue, BLE names match like Swift
  {
    const check = (what, ok, got) => console.log('SELFTEST overlays ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    const keep = { out: midiOutput, in2: midiInput2, exact: settings.exactColors, tour: settings.tourDone }
    try {
      // a tour on screen: keys do not arm or start Wait mode, and opening the setup screen ends the tour
      settings.tourDone = true
      const box = { left: 20, top: 20, width: 120, height: 48 }
      await startTour({ stops: [{ target: () => box, title: 'Here', body: 'y' }] })
      check('tour is open', tourIsOpen())
      check('no armed Wait under the tour', waitArmed() === false)
      openSetup('welcome')
      check('setup closes the tour', !tourIsOpen() && !document.querySelector('.tour-root'))
      check('setup sits over the sheets', parseInt(getComputedStyle($('onboarding')).zIndex, 10) > 80, getComputedStyle($('onboarding')).zIndex)
      check('no armed Wait under the setup', waitArmed() === false)
      const space = new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true })
      document.dispatchEvent(space)
      check('keys are not for the player behind the setup', space.defaultPrevented === false)
      closeSetup()
      // identify: a handful of sends (the iOS bridge queue holds 64), and the frame loop leaves that port alone meanwhile
      settings.exactColors = false
      const sent = []
      const fake = { id: 'identify-fake', name: 'Fake', state: 'connected', send: (d) => sent.push([...d]) }
      midiOutput = fake; midiInput2 = null
      check('identify starts', identifyKeyboard(0) === true)
      const notes = sent.flat().filter((_, i) => i % 3 === 1)
      check('identify batches all 128 notes', sent.length <= 8 && notes.length === 128, 'sends=' + sent.length)
      const before = sent.length
      updateNoteLights(new Map([[60, 127]]))
      check('lights leave the flash alone', sent.length === before)
      clearTimeout(identifyTimers.get(fake)); identifyTimers.delete(fake)
      litNotes.clear(); litRoutes.clear()
    } catch (e) { check('run', false, e && e.message) }
    finally {
      midiOutput = keep.out; midiInput2 = keep.in2; settings.exactColors = keep.exact; settings.tourDone = keep.tour; saveSettings()
      if (setup.open) closeSetup()
      if (tourIsOpen()) closeTour()
    }
  }
  // Illuminated Studio on the desktop: every laid-out element of the nav, the top bar and each screen carries no mint, navy or violet from the older
  // sheets (computed colours, pseudo-elements, gradients, shadows and SVG paint), Play again is never hidden on Results, the Home rail is lit and
  // the Settings chip band is invisible at rest. Skipped on iOS/Android, whose look is checked elsewhere.
  if (STUDIO && !IS_IOS) {
    const check = (what, ok, got) => console.log('SELFTEST studio ' + what + ': ' + (ok ? 'ok' : 'FAIL') + (got !== undefined ? ' (' + got + ')' : ''))
    // the legacy colours, as RGB triples (alpha is ignored: a tint of one counts too)
    const hexTriple = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',')
    const BANNED = new Map()
    for (const [kind, hexes] of [
      ['mint', ['#7cf0c6', '#a2f8dc', '#5fe3b6']],
      ['navy', ['#151245', '#10163b', '#161a2e', '#14193f', '#151a2e', '#1e2440']],
      ['violet', ['#b49bff', '#8f7bff']]
    ]) for (const h of hexes) BANNED.set(hexTriple(h), kind + ' ' + h)
    BANNED.set('8,11,32', 'glass navy rgb(8,11,32)'); BANNED.set('34,42,104', 'navy rgb(34,42,104)')
    const RGB_FN = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/g
    const SRGB_FN = /color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.]+%?))?\s*\)/g
    const OTHER_FN = /\b(?:hsla?|hwb|lab|lch|oklab|oklch|color-mix|light-dark)\(|\bcolor\((?!srgb)/
    const EMPTY = new Set(['', 'none', 'normal', 'auto', 'transparent', 'currentcolor'])
    // 'bad: ...' for a banned colour or one that cannot be read; '' when the value is clean. An alpha of 0 paints nothing, so it is not counted.
    const scan = (value) => {
      if (EMPTY.has(value.trim())) return ''
      if (OTHER_FN.test(value)) return 'unparsed colour ' + value.slice(0, 60)
      let seen = 0
      const hit = (r, g, b, a) => {
        seen++
        if (a !== undefined && parseFloat(a) === 0) return ''
        const kind = BANNED.get(Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b))
        return kind || ''
      }
      for (const m of value.matchAll(RGB_FN)) { const k = hit(+m[1], +m[2], +m[3], m[4]); if (k) return k }
      for (const m of value.matchAll(SRGB_FN)) { const k = hit(+m[1] * 255, +m[2] * 255, +m[3] * 255, m[4]); if (k) return k }
      for (const m of value.matchAll(/(?:#|%23)([0-9a-fA-F]{6})\b/g)) { seen++; const k = BANNED.get(hexTriple('#' + m[1])); if (k) return k }   // a colour inside a url() image
      return seen || /url\(/.test(value) ? '' : 'unparsed colour ' + value.slice(0, 60)
    }
    const visible = (el) => {
      if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true })) return false
      const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0
    }
    const laidOut = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
    const label = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : (el.className && el.className.baseVal ? '.' + el.className.baseVal.trim().split(/\s+/).join('.') : ''))
    const offenders = (root) => {
      const out = []
      const test = (el, tag, props) => {
        for (const [prop, value] of props) {
          const bad = scan(value || '')
          if (bad) out.push(label(el) + tag + ' ' + prop + ' ' + bad)
        }
      }
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (out.length >= 8) break
        const svgPaint = el instanceof SVGElement
        if (svgPaint && el.tagName === 'stop') {      // a gradient stop is never laid out itself: its svg is
          if (el.closest('svg') && visible(el.closest('svg'))) test(el, '', [['stop-color', getComputedStyle(el).stopColor]])
          continue
        }
        if (!visible(el)) continue
        const cs = getComputedStyle(el)
        const props = [['background-color', cs.backgroundColor], ['color', cs.color], ['background-image', cs.backgroundImage], ['box-shadow', cs.boxShadow], ['text-shadow', cs.textShadow]]
        for (const side of ['Top', 'Right', 'Bottom', 'Left']) if (cs['border' + side + 'Style'] !== 'none' && parseFloat(cs['border' + side + 'Width']) > 0) props.push(['border-' + side.toLowerCase() + '-color', cs['border' + side + 'Color']])
        if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) props.push(['outline-color', cs.outlineColor])
        if (svgPaint) props.push(['fill', cs.fill], ['stroke', cs.stroke])
        test(el, '', props)
        if (svgPaint) continue
        for (const pseudo of ['::before', '::after']) {
          const ps = getComputedStyle(el, pseudo)
          if (ps.content === 'none' || ps.content === 'normal' || ps.display === 'none' || ps.opacity === '0' || ps.visibility === 'hidden' || ps.width === '0px' || ps.height === '0px') continue
          const pp = [['background-color', ps.backgroundColor], ['background-image', ps.backgroundImage], ['box-shadow', ps.boxShadow], ['text-shadow', ps.textShadow]]
          if (ps.content !== '""') pp.push(['color', ps.color])
          for (const side of ['Top', 'Right', 'Bottom', 'Left']) if (ps['border' + side + 'Style'] !== 'none' && parseFloat(ps['border' + side + 'Width']) > 0) pp.push(['border-' + side.toLowerCase() + '-color', ps['border' + side + 'Color']])
          if (ps.outlineStyle !== 'none' && parseFloat(ps.outlineWidth) > 0) pp.push(['outline-color', ps.outlineColor])
          test(el, pseudo, pp)
        }
      }
      return out
    }
    // two frames and a beat: the screen entry has run and the layout is settled, as the checks above wait
    const settle = async () => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await sleep(120) }
    const walk = (what, root) => { const bad = offenders(root); check('no legacy colour on ' + what, bad.length === 0, bad.join('; ') || 'ok') }
    try {
      // the nav and the top bar are on screen for all of these, so they are walked once, on Home
      for (const name of ['home', 'search', 'settings', 'practice', 'jam', 'course']) {
        showScreen(name, { tab: true })
        await settle()
        if (screen !== name) { check('screen ' + name + ' opened', false, 'screen ' + screen); continue }
        if (name === 'home') { walk('#nav', $('nav')); walk('#topbar', $('topbar')) }
        walk(name, $('screen-' + name))
      }
      // the Settings chips: their fade layer is invisible at rest, and shows only once they are pinned over scrolled content
      {
        showScreen('settings', { tab: true })
        await settle()
        const sc = $('screen-settings'), jump = $('settingsJump')
        sc.scrollTop = 0
        await settle()
        const rest = getComputedStyle(jump, '::before')
        const restClear = !jump.classList.contains('stuck') && (rest.opacity === '0' || (rest.backgroundImage === 'none' && rest.backgroundColor === 'rgba(0, 0, 0, 0)'))
        check('the Settings chip band is clear at the top', restClear, 'stuck=' + jump.classList.contains('stuck') + ' opacity=' + rest.opacity + ' bg=' + rest.backgroundColor)
        sc.scrollTop = Math.min(400, Math.max(0, sc.scrollHeight - sc.clientHeight))
        let pinned = false
        for (let i = 0; i < 20 && !pinned; i++) { await sleep(60); pinned = jump.classList.contains('stuck') && getComputedStyle(jump, '::before').opacity === '1' }   // the rAF scroll handler sets the class
        check('the Settings chip band shows once the chips are pinned over content', sc.scrollHeight - sc.clientHeight < 20 || pinned, 'scrollTop=' + sc.scrollTop + ' stuck=' + jump.classList.contains('stuck'))
        sc.scrollTop = 0
      }
      // the Home rail: after the launch sweep it rests on a lit chord, coloured (cobalt or amber) where the keys themselves are ivory and the base neutral.
      // Wait for the sweep to end (two samples 120ms apart agree) and read the lit pixels then, so a passing sweep cannot satisfy it.
      showScreen('home', { tab: true })
      let lit = 0, prev = -1, steady = false
      for (let i = 0; i < 40 && !steady; i++) {
        await sleep(120)
        const cv = homeLight && homeLight.canvas
        if (!cv || !cv.width || !cv.height) continue
        const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
        lit = 0
        for (let o = 0; o < px.length; o += 4) if (px[o + 3] > 40 && Math.max(px[o], px[o + 1], px[o + 2]) - Math.min(px[o], px[o + 1], px[o + 2]) > 60) lit++
        steady = lit > 0 && lit === prev
        prev = lit
      }
      check('the Home rail rests on lit keys after its sweep', steady && lit > 0, 'coloured pixels=' + lit + ' steady=' + steady)
      // Welcome (the setup)
      openSetup('welcome')
      await settle()
      walk('the welcome', $('onboarding'))
      closeSetup()
      await settle()
      // the player, with the View menu open, and the Results of a five-star run of a library song that is not the last one: Next song leads
      // and Play again is still visible
      await openLibrary('twinkle.xml')
      await settle()
      if (screen === 'play') {
        walk('the player', $('screen-play'))
        openViewMenu()
        await settle()
        walk('the View menu', $('viewMenu'))
        closeViewMenu()
        const base = lastSummary || summarize(player.score, 'PLAY')
        showResults({ ...base, starRating: 5, watched: false, game: null })
        await settle()
        const again = $('resAgain'), next = $('resNext')
        check('Next song leads on Results and Play again is still visible', next.classList.contains('primary') && !next.classList.contains('hidden') && laidOut(again) && !again.classList.contains('res-spare') && !again.classList.contains('hidden'),
          'next=' + next.className + ' again=' + again.className + ' display=' + getComputedStyle(again).display)
        walk('results', $('results'))
        hideResults()

        // A watched song clears the chart. The next score must draw its
        // columns before the first focus decision, even at the same width.
        showResults({ ...base, watched: true, mode: 'WATCH' })
        check('watched results have a visible way on', $('results').classList.contains('watched') &&
          resultBody.contains(document.activeElement) && !resultScrollBy(document.activeElement))
        hideResults()
        const original = player.score.expected
        const oldHeight = resultBody.style.maxHeight
        try {
          resultBody.style.maxHeight = '152px'
          player.score.expected = original.map(e => ({ ...e, state: 'hit', kind: 'perfect', ms: 0 }))
          showResults({ ...summarize(player.score, 'PRACTISE'), mode: 'PRACTISE' })
          check('first layout includes the bar chart', $('resBars').querySelector('.rb-cols')?.offsetHeight > 0)
          await settle()
          check('a long score opens at the top', resultBody.scrollTop === 0 && document.activeElement === $('rbTitle'))
          hideResults()
          showResults({ ...base, watched: false, mode: 'WATCH' })
          check('a tall ring score starts at the heading', document.activeElement === $('resHead') &&
            $('results').classList.contains('rb-full') && !$('results').querySelector('.results-rail')?.offsetHeight)
        } finally {
          hideResults()
          player.score.expected = original
          resultBody.style.maxHeight = oldHeight
        }
      } else check('the player opened', false, 'screen ' + screen)
    } catch (e) { check('run', false, e && e.message) }
    finally {
      if ($('results') && !$('results').classList.contains('hidden')) hideResults()
      closeViewMenu()
      if (setup.open) closeSetup()
    }
  }
  console.log('SELFTEST done')
  } catch (e) { console.log('SELFTEST FAIL ' + (e && e.message)) }
}
/* ============================== perf probe (?perf=1) ============================== */
// How a held note sounds, per instrument, rendered offline: when it becomes
// audible and how much is left after 1, 3 and 6 seconds. Pressure 0 arrives at
// 0.3 s, like a key that is held without pushing (expressive styles).
async function envelopeReport(id, pressureZero) {
  const sr = 48000, secs = 8
  const oc = new OfflineAudioContext(1, sr * secs, sr)
  const v = new Voice(oc, oc.destination, 60, 90, id, 12)
  if (pressureZero) oc.suspend(0.3).then(() => { v.setPressure(0); oc.resume() })
  oc.suspend(7).then(() => { v.release(); oc.resume() })
  const buf = await oc.startRendering()
  const d = buf.getChannelData(0)
  const win = Math.round(sr * 0.01)
  const rms = []
  for (let i = 0; i + win <= d.length; i += win) {
    let a = 0
    for (let j = i; j < i + win; j++) a += d[j] * d[j]
    rms.push(Math.sqrt(a / win))
  }
  const peak = Math.max(...rms.slice(0, 100)) || 1e-9
  const db = (t) => (20 * Math.log10((rms[Math.round(t * 100)] || 1e-9) / peak)).toFixed(0)
  return id + (pressureZero ? '+p0' : '') + ' onset(-6dB)=' + onsetMs(d, sr).toFixed(1) + 'ms 1s=' + db(1) + 'dB 3s=' + db(3) + 'dB 6s=' + db(6) + 'dB'
}

// Milliseconds until a note reaches half (-6 dB) of its highest RMS in its first
// second. The RMS is over the 7.6 ms before each moment (one period of C3, so layers an
// octave down don't ripple it); a sound starting at full level reads 1.9 ms on that,
// which is taken off.
function onsetMs(d, sr) {
  const w = Math.round(sr / 130.81), end = Math.min(d.length, sr)
  const cum = new Float64Array(end + 1)
  for (let i = 0; i < end; i++) cum[i + 1] = cum[i] + d[i] * d[i]
  let top = 0
  for (let i = w; i <= end; i++) top = Math.max(top, cum[i] - cum[i - w])
  for (let i = 1; i <= end; i++) if (cum[i] - cum[Math.max(0, i - w)] >= top / 4) return Math.max(0, ((i - w / 4) / sr) * 1000)
  return NaN
}

// ITU-R BS.1770 loudness (LUFS) of the loudest 400 ms, for stereo at 48 kHz.
function loudness(chs, sr) {
  const biquad = (x, b, a) => {
    const y = new Float32Array(x.length)
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0
    for (let i = 0; i < x.length; i++) {
      const o = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2
      x2 = x1; x1 = x[i]; y2 = y1; y1 = o; y[i] = o
    }
    return y
  }
  const kw = chs.map((x) => biquad(biquad(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]),
    [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]))
  const w = Math.round(0.4 * sr), hop = Math.round(0.1 * sr)
  let best = 0
  for (let s = 0; s + w <= kw[0].length; s += hop) {
    let z = 0
    for (const c of kw) { let a = 0; for (let i = s; i < s + w; i++) a += c[i] * c[i]; z += a / w }
    best = Math.max(best, z)
  }
  return -0.691 + 10 * Math.log10(best + 1e-12)
}

// Levels at the final output with the volume at 80 %, rendered offline through the
// same output chain as the live sound (buildOutputChain): one mf note (middle C,
// velocity 90) and a loud chord (C E G C, velocity 110). The limiter's input is
// recorded beside its output: over = how long it was above the knee, err = how much
// of the signal it changed (dB relative to the signal).
async function levelReport(id, buildOutputChain) {
  const sr = 48000
  const render = async (pitches, vel) => {
    const oc = new OfflineAudioContext(4, sr * 2, sr)
    const chain = buildOutputChain(oc, 0.8)
    const taps = new ChannelMergerNode(oc, { numberOfInputs: 4 })
    const post = new ChannelSplitterNode(oc, { numberOfOutputs: 2 })
    const pre = new ChannelSplitterNode(oc, { numberOfOutputs: 2 })
    chain.output.connect(post)
    chain.input.connect(pre)
    post.connect(taps, 0, 0); post.connect(taps, 1, 1); pre.connect(taps, 0, 2); pre.connect(taps, 1, 3)
    taps.connect(oc.destination)
    for (const p of pitches) new Voice(oc, chain.input, p, vel, id, 12)
    const b = await oc.startRendering()
    const y = [b.getChannelData(0), b.getChannelData(1)]
    const x = [b.getChannelData(2), b.getChannelData(3)].map((c) => c.map((s) => s * chain.range))
    let peak = 0, inPeak = 0, sq = 0, errSq = 0, refSq = 0, over = 0
    for (let i = 0; i < y[0].length; i++) {
      let above = false
      for (let c = 0; c < 2; c++) {
        const o = y[c][i], s = x[c][i]
        peak = Math.max(peak, Math.abs(o))
        inPeak = Math.max(inPeak, Math.abs(s))
        if (i < sr) sq += o * o
        errSq += (o - s) * (o - s)
        refSq += s * s
        if (Math.abs(s) > chain.knee) above = true
      }
      if (above) over++
    }
    return { peak, inPeak, rms: Math.sqrt(sq / (2 * sr)), loud: loudness(y, sr), over: (over / sr) * 1000, err: 10 * Math.log10(errSq / refSq + 1e-12), onset: onsetMs(y[0], sr) }
  }
  return { note: await render([60], 90), chord: await render([60, 64, 67, 72], 110) }
}

// Audio nodes one key press creates (counts node constructor calls during one voice).
function nodesPerVoice(id) {
  const names = ['OscillatorNode', 'GainNode', 'BiquadFilterNode', 'ChannelMergerNode', 'AudioBufferSourceNode', 'WaveShaperNode', 'StereoPannerNode']
  const real = names.map((n) => window[n])
  let count = 0
  names.forEach((n, i) => { window[n] = class extends real[i] { constructor(...a) { super(...a); count++ } } })
  try {
    const oc = new OfflineAudioContext(2, 128, 48000)
    new Voice(oc, oc.destination, 60, 90, id, 12)
  } finally { names.forEach((n, i) => { window[n] = real[i] }) }
  return count
}

async function runPerfProbe() {
  const out = (m) => console.log('PERF ' + m)
  const fails = []
  const fail = (m) => { fails.push(m); out('FAIL ' + m) }
  const dB = (x) => (20 * Math.log10(Math.max(1e-9, x))).toFixed(1)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  try {
    const audio = await import('./audio.js')
    const { prepareInstrument } = await import('./instruments.js')
    for (const inst of instrumentList()) out(await envelopeReport(inst.id, false))
    for (const id of ['grand', 'cello']) out(await envelopeReport(id, true))

    // levels per instrument, and how alike they are
    const levels = {}
    for (const inst of instrumentList()) {
      const id = inst.id
      const { note: n, chord: c } = (levels[id] = await levelReport(id, audio.buildOutputChain))
      out(`level ${id.padEnd(7)} note  peak=${dB(n.peak)}dBFS rms=${dB(n.rms)}dBFS loud=${n.loud.toFixed(1)}LUFS limiter in=${dB(n.inPeak)} out=${dB(n.peak)}dBFS onset=${n.onset.toFixed(1)}ms nodes=${nodesPerVoice(id)}`)
      out(`level ${id.padEnd(7)} chord peak=${dB(c.peak)}dBFS rms=${dB(c.rms)}dBFS loud=${c.loud.toFixed(1)}LUFS limiter in=${dB(c.inPeak)} out=${dB(c.peak)}dBFS max|s|=${c.peak.toFixed(3)} over-knee=${c.over.toFixed(0)}ms err=${c.err.toFixed(0)}dB`)
      if (c.peak >= 0.99) fail(id + ' chord clips: max|s|=' + c.peak.toFixed(3))
      if (n.onset > 25) fail(id + ' onset ' + n.onset.toFixed(1) + 'ms')
    }
    const g = levels.grand.note
    if (g.peak < 10 ** (-9.5 / 20) || g.peak > 10 ** (-6.5 / 20)) fail('grand mf note peaks at ' + dB(g.peak) + 'dBFS (want about -8)')
    const loud = Object.values(levels).map((l) => l.note.loud)
    out('level spread (note loudness, loudest - quietest)=' + (Math.max(...loud) - Math.min(...loud)).toFixed(1) + 'dB')
    for (const [id, l] of Object.entries(levels)) if (Math.abs(l.note.loud - g.loud) > 3) fail(id + ' is ' + (l.note.loud - g.loud).toFixed(1) + 'dB from the piano')

    // the first note on a fresh context, with and without building the instrument first
    // (offline: opening another live context would disturb the app's own output)
    const firstNote = (prepare) => {
      const c = new OfflineAudioContext(2, 128, 48000)
      if (prepare) prepareInstrument(c, 'grand')
      const t = performance.now()
      new Voice(c, c.destination, 60, 90, 'grand', 12)
      return performance.now() - t
    }
    out('first note on a fresh context: ' + firstNote(false).toFixed(2) + 'ms unprepared, ' + firstNote(true).toFixed(2) + 'ms prepared (initAudio prepares)')

    // the live output, muted (the press timing below would otherwise blare)
    const ac = initAudio()
    await ac.resume()
    audio.setVolume(0)
    await sleep(300)
    const li = audio.latencyInfo()
    out('audio baseLatency=' + (li.base * 1000).toFixed(1) + 'ms outputLatency=' + (li.output * 1000).toFixed(1) + 'ms sampleRate=' + li.sampleRate + ' sink=' + (li.sinkId || 'default') + ' underruns=' + li.underruns)
    const outputs = await audio.listOutputs()
    out('outputs ' + outputs.length + ': ' + outputs.map((o) => o.label).join(' | '))
    // where the next rendered sample will be heard, from the device's own timestamps
    const ahead = []
    for (let i = 0; i < 10; i++) {
      await sleep(30)
      const ts = ac.getOutputTimestamp()
      if (ts.contextTime > 0) ahead.push(ts.performanceTime + (ac.currentTime - ts.contextTime) * 1000 - performance.now())
    }
    ahead.sort((a, b) => a - b)
    if (ahead.length) out('scheduled now -> heard after ' + ahead[ahead.length >> 1].toFixed(1) + 'ms (getOutputTimestamp, median of ' + ahead.length + ')')

    // main-thread delay a key press can meet while a song plays; MIDI messages that
    // arrive meanwhile (play some keys) show the browser's own MIDI -> handler delay
    const midiLags = []
    const onMidi = (e) => midiLags.push(performance.now() - e.timeStamp)
    if (midiInput) midiInput.addEventListener('midimessage', onMidi)
    await openLibrary('twinkle.xml')
    if (player) player.play()
    const lags = []
    const ch = new MessageChannel()
    let sentAt = 0
    ch.port1.onmessage = () => { lags.push(performance.now() - sentAt) }
    const until = performance.now() + 5000
    await new Promise((resolve) => {
      const tick = () => {
        if (performance.now() > until) { resolve(); return }
        sentAt = performance.now(); ch.port2.postMessage(0)
        setTimeout(tick, 7)
      }
      tick()
    })
    if (midiInput) midiInput.removeEventListener('midimessage', onMidi)
    lags.sort((a, b) => a - b)
    const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1)
    out('main-thread wait during play: median=' + pct(lags, 0.5) + 'ms p95=' + pct(lags, 0.95) + 'ms max=' + pct(lags, 1) + 'ms samples=' + lags.length)
    midiLags.sort((a, b) => a - b)
    out(midiLags.length ? 'MIDI message -> handler: median=' + pct(midiLags, 0.5) + 'ms max=' + pct(midiLags, 1) + 'ms messages=' + midiLags.length : 'MIDI message -> handler: no messages arrived (press keys during the probe to measure)')

    // key press cost on the main thread: the app's whole path, and the sound alone
    const perPress = (fn, n) => {
      const t = performance.now()
      for (let i = 0; i < n; i++) fn(60 + (i % 12))
      return (performance.now() - t) / n
    }
    const whole = perPress((p) => { handleNoteOn(p, 100, 0); handleNoteOff(p, 0) }, 100)
    const sound = perPress((p) => { audio.noteOn(p, 100, 0); audio.noteOff(p, 0) }, 100)
    out('key press handling=' + whole.toFixed(3) + 'ms per press (making the sound: ' + sound.toFixed(3) + 'ms)')
    if (player) player.pause()
    await sleep(400)
    audio.setVolume(settings.volume / 100)
    out(fails.length ? fails.length + ' FAIL' : 'all checks passed')
  } catch (e) { out('FAIL ' + (e && e.stack || e)) }
  out('done')
}

// Ask for the current host state only once the TV, audio and keyboard listeners
// are in place. Navigation completion can precede both the locale and BLE imports.
boot()
if (IS_IOS) void wireBle().then(() => {
  if (globalThis.KeylightNative) void androidRequest('pageReady').catch(() => {})
})
