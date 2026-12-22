# Web port: P00 source baseline and verification inventory

Status: **P00 — documentation only**, 19 December 2026. This is a snapshot of
the supplied desktop source and a specification for subsequent patches, not a
working web build. The web port shares the renderer with Electron. Do not change
native/mobile product behaviour or deploy the existing website in P00.

## 1. Identifying the baseline

| Input | Identity |
| --- | --- |
| keylight-piano-main.zip | SHA-256 `f0db712f257a8921fcd07435c00f035b6a678b5621cf124b93c7ee911bb4d9b5` |
| open-realm-main (1).zip (reference only) | SHA-256 `80217f66056eb89fb59bab4dc9e0611ac24c2c760f98f13b7d2a3f60f0e44680` |
| package.json | keylight-piano 1.3.0; SHA-256 `58a6513e8b711ebec7f3e6fc440ff17e947c2ff652a1b9f31c46ce71b5fcd7ae` |
| package-lock.json | SHA-256 `bb8cb1c16531ad6c1a5fdac824fe7d853f72581db690c281f47f09714b46d7cc` |
| Snapshot Git tree, before P00 | `5d91e5426b0d324bfa4d717f264b5af0dcff04f4` (locally generated using git add -f, 681 paths; not an upstream commit) |
| Implementation plan (external to repository) | revision 1.0; SHA-256 `c70e86d681e2df63add99e589b98fea948bb7727cc88e16b9d2c374de21b50eb` |

The input archive contains no Git history, so no upstream commit is asserted.
Fingerprint the ZIP before extraction; a different ZIP can contain an equivalent
tree but must be re-audited if the relevant files change. The native iOS and
Android project source is not in this archive. The public renderer and mobile
bridge JavaScript are present.

Reproduce the baseline in a clean extraction, without a real keyboard attached:

```bash
sha256sum keylight-piano-main.zip
unzip keylight-piano-main.zip -d baseline
cd baseline/keylight-piano-main
sha256sum package.json package-lock.json
node --version
npm --version
npm ci --ignore-scripts   # optional for this snapshot's dependency-free npm test; CI uses this
npm test > ../npm-test.log 2>&1
echo "npm test exit=$?"
# On the supported macOS/Windows CI environment with Electron installed:
# npm ci
# npm run test:audio
# npm run selftest -- --timeout 300
```

Do not overwrite the normal Electron profile. The self-test creates a throwaway
profile and sets LUMI_NO_KEYBOARD. Preserve command logs and exit status;
test scripts themselves must not be changed just to make a baseline pass.

## 2. Observed regression baseline

Executed on a fresh archive extraction, Debian GNU/Linux 13 (trixie), Linux
x86-64, Node v24.24.0, npm 11.21.3. Package requires Node >=22.12 and CI uses
Node 22. Electron 45.1.0 and resedit 3.1.0 are declared dev dependencies;
node_modules was absent and npm test needed no install in this environment.

| Command | Exit | Outcome |
| --- | ---: | --- |
| `npm test` | 0 | All 85 chained commands completed; zero command failures, subject to the internal skips below |
| `npm run test:audio` | 1 | Harness blocked at test-sampler.js: cannot find module electron; test-jam-audio.js not reached |
| `npm run selftest -- --timeout 300` | 2 | Harness blocked: no Electron binary in node_modules |
| `chromium --version` | nonzero | Launcher present, actual /usr/lib/chromium/chromium binary missing; no browser session tested |

The npm test log was 885 lines. Last suite (test-audit-fixes.js) reported
12 tests passed, 0 failed. Other representative results:
song licences: 135 Mutopia files (15 share-alike); cover art: 154 songs,
135 distinct covers; 135 song tempos; all 65 contrast pairs pass.
Use measured inventory rather than the smaller song counts in README.

The Node test-runner summaries reported 16 skipped tests (3 cover core,
1 cover desktop, 1 cover review, 1 Music2MIDI tools, 10 Airwave native);
this is not a whole-suite test count, because most commands are custom
harnesses. Additional explicit skips are:

- blocksd binary not built (scripts/build-blocksd.sh).
- Spike MIDI fixtures not found.
- Native Android Java/host checks: separate Android project.
- iOS bundle copy: private iOS project; iOS fixtures/Swift source unavailable.
- Real ONNX weights and parity fixture unavailable (no model cache).
- Native Airwave helper cases require Apple-silicon macOS.

Warnings emitted by the successful suite (such as intentional simulated
decode, MIDI-port failures, timeout and permission error paths) are not
failures merely because a test logs an error. npm also warns about the
environment's http-proxy configuration. Preserve the successful exit status
and internal skips in regression comparisons. Full command output was
retained as a separate P00 evidence artefact; base64 module URLs and local
workspace prefixes were removed from that delivery copy for readability.

**Outstanding baseline verifications:** Node 22 CI, actual Electron
self-test/audio, browser launch and real hardware. P00 does not claim any
manual MIDI, camera, microphone, audio latency, Safari or native host
verification. Do not unblock these by fetching unreviewed binaries or models.
Run the existing macOS and Windows jobs before claiming desktop parity.

## 3. Runtime boundaries to preserve

The supplied OpenRealm reference uses port/web/build-engine.py, build.mk,
serve.py and publish-pages.py to build and publish a C/WebAssembly engine.
Keylight does not need that engine or its MPQ/WasmFS/OPFS installer. Borrow
the separate static build, serving, staging, isolation and test conventions.

Keep `renderer/` as the shared source. Electron's `main.js` and native
helpers continue to be built separately. Future P01 output lives at
`dist/web/`; future web-only runtime modules may live at `renderer/web/`.
Do not duplicate the renderer or copy native executables to the website.

### 3.1 Priority boundary and URL audit

Line numbers below are snapshot anchors, not permanent API contracts.

| Boundary | Existing source | Required follow-up |
| --- | --- | --- |
| Host vs OS | renderer/platform.js:4–35; app.js:537–618; fx.js:9–10 | P02: Android/iPhone UA currently selects native branches and Linux is treated as Mac in copy. Detect actual host separately; preserve native test fixtures. |
| Native Electron | main.js:664–743; renderer/preload.cjs | P01/P02: scheme, permission and IPC controls stay native; no browser Electron shim. |
| Mobile bridge | android-midi.js:43–64,172; ios-midi.js; ios-host.js | P02: KeylightNative.postMessage and __keylightNativeReceive; do not run native requests based on query/UA. |
| Native feature consumers | app.js; backup.js; entitlement.js; haptics.js; host-tools.js; ios-ble.js; ios-export.js; ios-motion.js; ios-orientation.js; paywall.js; piano-cover-import.js; reminders.js; support.js; course/course-ui.js | P02/P06: guard native store, pairing, share, orientation, motion, reminders, entitlement and export without removing native paths. |
| Custom origin | app-scheme.cjs; main.js; origin-migration.cjs; maintenance-host.cjs; maintenance.js | P01: localhost/HTTPS instead of keylight://app; do not publish maintenance page/preload, transfer old origin data or expose local filesystem. |
| Cover URL | piano-cover-desktop.js:12; app.js:229–238; piano-cover-worker.js:14–48; app-scheme.cjs | P02/P10: eliminate keylight://app/cover-models in web mode; use scoped asset base and model manifest; keep original Electron route. |
| Incoming native file | ios-host.js:76,126; incoming-file.js | P02/P09: keylight-app://app/incoming and absolute /incoming/token are native routes; web uses file picker/drop; never invent a server route. |
| Relative songs/samples | app.js:3410,3514,4139; sampler.js:7,20 | P01: preserve relative paths, file extensions, case and MIME in root and subpath deployments. |
| Licence paths | info-dialogs.js:43–45 | P01: paths use ../THIRD_PARTY_NOTICES.md and ../LICENSES/; stage notices with explicit portable URL resolution; do not depend on parent of web scope. |
| Local LED service | daemon.js:12–21,76; app.js:608,8912–8954; blocksd-supervisor.cjs | P02: existing boot auto-attempts ws://127.0.0.1:9010 (or query port); disable in normal web mode. Do not publish native daemon supervisor. |
| Native tracking | leap.js:12,80–123; airwave-source.js; airwave-bridge.cjs; native/keylight-leap-helper.c | P02/P11: disable automatic local Leap WebSocket connection (6437) and helper lifecycle in web mode; MIDI gestures/camera independently. |
| Browser permission | app-scheme.cjs ALLOWED_PERMISSIONS; main.js:668–671; app.js:8348–8378 | P04: real user intent; request MIDI/SysEx with denial and no-device fallback. Browser permission is not Electron's preapproved grant. |
| Physical lights | blocks.js; blocks-leds.js; app.js:5994–6130; lights.js; key-light-engine.js; midi-lights.js; party-lights.js; partykeys/ | P05: reuse direct protocol, one device owner, temporary renderer, read-before-write dirty journal and restore/recovery. |
| Audio and clock | audio.js:82,320–380; scheduler.js; player.js; sampler.js; jam/; app.js:597–624 | P03: gesture unlock, pause on hidden, default output fallback; track actual audio timing not animation frames. |
| Browser media | handtrack.js:82; song-recorder.js:25–45; recorder.js:31,78–121 | P09/P11/P12: camera/mic requests only on user action; MIME negotiation, stream cleanup, capability/permission fallback. |
| Storage | importer.js:557–573; app.js store; backup-format.js; backup.js; storage-validation.js; origin-migration.cjs | P06: retain IndexedDB keylight/songs v1 and lumi.* localStorage; backups across origins, quota/private mode, transaction failure. |
| Downloads | recorder.js:561–626; download.js; main.js:489; preload.cjs takes | P12: browser download request is not verified completion; use retry and export rather than desktop folder assumptions. |
| TV | tv.html/tv.js:303; tv-link.js:169; tv-sync.js | P13: existing native message transport not available; optional same-origin display with separate session and no MIDI ownership. |
| Optional metadata | importer.js:169,212,240,248 | P09: iTunes/LRCLIB network lookups opt-in; CORS/no network fallback; no implicit uploads. |
| Outbound user links | host-policy.js, external-links.cjs, host-tools.js, paywall.js, partykeys.js, device-support.js, index.html, songs-mutopia.js, support.js | P02: retain safe allowlist and explicit user navigation, do not confuse credits/source links with auto-fetch. |
| Hosting | site-next/_headers; wrangler.jsonc; .github/workflows/test.yml | P01/P15: current marketing site denies camera/microphone and restricts connect-src; scope new web policies; retain native CI. No deployment in P00. |

Known native-only .cjs files (9): `airwave-bridge.cjs`, `app-scheme.cjs`,
`blocksd-supervisor.cjs`, `external-links.cjs`, `maintenance-host.cjs`,
`maintenance-preload.cjs`, `origin-migration.cjs`, `preload.cjs`,
`usb-probe.cjs`. Exclude them from web runtime; also exclude maintenance.html
and maintenance.js. The TV page is optional; ensure only a deliberate display
route reaches it.

### 3.2 Test and demo query parameters

Public URLs are untrusted. Current flags are useful for screenshots and
self-tests but must not trigger device writes, native entitlements, arbitrary
local ports, autoplay, simulated results or storage-changing tests in a
production web build. P02 must define a development-only allowlist/fixture
boundary; do not remove desktop fixtures before adjusting their tests.

- Host/entitlements: platform, shot, appBeta, appPaywall, appVersion, appBuild,
  studio. OS/test overrides are not evidence of a native host.
- Local service: daemonPort, bundledDaemon, daemonStart, daemonExpected,
  nokb. Never allow a web URL to specify local service address/ownership.
- Self-test/debug: selftest (including substring checks), perf, devicefake,
  viewmenu, maintenance task. P01 excludes native maintenance; P02 isolates
  selftest/fake hooks from production. Query flags must not confer authority.
- Demo/setup/playback: demo, quiz, screen, tb, importdemo, freeplay, setup,
  notation, keys, instrument, exprdemo, pos, mode, view, labels, hands, speed,
  res, rec, fpdemo, autoplay, style, chip, quizdemo, tonic, hand, start, lookup,
  sheet, waitdemo, viewcycle, handcycle, chord; TV demo/keys/screen. Review
  side effects and validate any retained user-facing deep links.
- Scan additional dynamic parameter reads and test hooks in P02, including
  global window.keylightMidiState, keylightDeviceSupport, keylightRoll,
  keylightLyricsEditor, keylightTakeBusy, keylightSaveTake. The regex inventory
  below is a review aid, not a complete proof of reachable behaviour.

### 3.3 Reproducible scan

Use ripgrep from repository root, or equivalent grep, excluding vendored and
binary assets. Include comments in the discovery phase, then classify each
match by reachability. Inspect dynamic imports and URL construction manually.

```bash
rg -n -g '!vendor/**' -g '!**/vendor/**' -g '*.js' -g '*.mjs' -g '*.cjs' -g '*.html' 'keylight(-app)?://|keylightNative|KeylightNative|__keylightIOS|nativeRequest|IS_NATIVE_HOST|IS_ANDROID|IS_IOS|127\.0\.0\.1|localhost|wss?://' renderer
rg -n -g '!**/vendor/**' -g '*.js' -g '*.mjs' -g '*.cjs' 'fetch\(|new URL\(|URLSearchParams|location\.search|requestMIDIAccess|navigator\.bluetooth|getUserMedia|MediaRecorder|captureStream|setSinkId|indexedDB|localStorage|navigator\.clipboard|new Worker|new WebSocket' renderer
rg -n 'protocol.handle|setPermission|will-download|ipcMain|LUMI_QUERY|loadURL' main.js
```

## 4. Bundled runtime assets and notices

Raw regular files under renderer: **382; 44,968,824 bytes (42.89 MiB)**,
including native/dev files and licence text; NOT the measured web download.
Measurement excludes .git and filesystem block rounding. No compression
or web allowlist has yet been applied.

| Directory / asset | Bytes | Web intent |
| --- | ---: | --- |
| Root renderer files (153) | 2,967,629 | allowlist runtime HTML/JS/CSS; exclude native/maintenance/test artifacts |
| course/ | 435,498 | core |
| fonts/ | 93,129 | core, OFL notices |
| jam/ | 128,460 | core |
| partykeys/ | 18,134 | core protocol |
| practice/ | 44,138 | core |
| songs/ (19 XML, 135 MID) | 2,087,499 | core offline song pack |
| samples/ (16 MP3) | 1,090,407 | core audio pack |
| models/basic-pitch/ | 928,286 | optional offline transcription pack |
| vendor/transcribe.js | 2,310,506 | optional transcription runtime |
| vendor/metadata.js | 218,886 | import/metadata |
| models/hand_landmarker.task | 7,819,105 | optional camera pack |
| vendor/mediapipe/ | 9,927,408 | optional camera runtime |
| vendor/onnxruntime-web/ | 15,266,899 | optional advanced-cover runtime |
| vendor/opensheetmusicdisplay.min.js | 1,420,444 | core notation |
| vendor/opensheetmusicdisplay.LICENSES.txt | 68,889 | notices |
| vendor/LICENSES.txt | 143,507 | notices |

The two vendored WASM binaries are ONNX Runtime's
ort-wasm-simd-threaded.wasm (14,848,852 bytes) and MediaPipe's
vision_wasm_internal.wasm (9,574,032 bytes). P01 must retain appropriate
WASM/MJS/JSON/binary MIME types, directory layout, exact names and notices.
P07 should not precache the complete directory: group optional models, while
core lessons/samples remain complete offline. Measure actual transferred bytes
and memory during P03/P07; do not use raw totals as compressed network sizes.

The Music2MIDI encoder/decoder ONNX weights and manifest are not present.
tools/music2midi/README.md reports about 61 MB for the two models; the
vendored runtime alone is not the weights. No checkpoint download/build in
P00. THIRD_PARTY_NOTICES.md records MIT *code* and an unresolved checkpoint
licence clarification; do not distribute weights unless resolved.

Distribution inventory (as stated by the supplied notices):
- Desktop GPL-3.0-or-later, retain LICENSE, original copyright and notices.
  BRANDING.md requires a separate identity for independently published forks.
- ROLILearn4All/PartykeysProtocol MIT; blocksd ISC and dependencies;
  direct LED renderer adaptation retains blocksd notice.
- Basic Pitch/TensorFlow.js Apache-2.0 (some components MIT),
  model licence in renderer/models/basic-pitch/LICENSE.
- ONNX Runtime Web MIT and ThirdPartyNotices; Music2MIDI code MIT, weights
  unresolved. music-metadata MIT family of dependencies.
- MediaPipe Apache-2.0 and model/vendor notices; check exact model provenance
  in notices before release. OpenSheetMusicDisplay BSD-3-Clause.
- Outfit and Source Serif 4 OFL; ship their OFL text.
- Salamander sampled piano CC BY 3.0; retain Alexander Holm attribution
  and LICENSES/piano-samples*.
- Mutopia per-song Public Domain, CC BY and CC BY-SA; keep typesetter
  attribution and per-song licences (LICENSES/mutopia-songs.md).
- Native Electron, Ultraleap and blocksd packaging are not web deliverables;
  preserve attribution for any shared/adapted code, not the native binaries.
- Do not infer permission to distribute the native proprietary mobile apps.

This is an inventory of repository statements, not legal clearance. P01 must
include the applicable full licence texts; P15 reviews publication obligations.

## 5. Implementation sequence and gates

| Patch | Boundary | Evidence to collect |
| --- | --- | --- |
| P01 | static builder, localhost server, portable paths | reproducible manifest, MIME, root/subpath, no native/secret artifacts |
| P02 | host/OS detection and capability UI | native fixtures unchanged; ordinary web UA no native/local requests |
| P03 | screen piano and audio | play Wait lesson, gesture unlock, core views, touch/blur release |
| P04 | MIDI transport/lifecycle/ownership | fake ports, denied SysEx, disconnect/hidden, multi-tab, wired manual |
| P05 | physical key lights | explicit device, read before write, safe temporary program, restore journal |
| P06 | persistence and backup | desktop/web roundtrip, quota, private storage and transaction failure |
| P07 | offline and updates | cache integrity, complete offline lesson, rollback, no user data loss |
| P08 | BLE MIDI | malformed/fragmented packet tests, dedup, real BLE, cleanup |
| P09 | basic transcription | offline model, file bounds, cancel, mic deny, no upload |
| P10 | advanced AI (optional) | missing model, single-thread fallback, golden tests if allowed |
| P11 | camera/gestures | permission, track cleanup, CPU fallback; native tracking excluded |
| P12 | export and video | MIME fallback, truthful downloads, recording sync/cleanup |
| P13 | second display (optional) | stale/session validation and no MIDI ownership |
| P14 | regression/platform audit | existing suite, browser e2e, manual device matrix |
| P15 | static staging/release | authorisation, HTTPS/policies, notices, rollback |

P00 acceptance: reproducible archive fingerprint, access/asset inventory,
explicit test outcomes/skips, compatibility targets and zero runtime
changes. Next is P01. Do not deploy, modify package metadata, install
dependencies in the source tree or switch native entitlement policy during
P00. Future patches make their narrow changes and compare against this baseline.

### P02 implementation notes

- The shared platform module exports the host identity (web, Electron, iOS or
  Android) separately from the reported OS and pointer capabilities. HTTP(S)
  pages are web hosts except the reserved Android app-assets origin with an
  injected mobile bridge. Native custom/file-scheme bootstrap fixtures retain
  their existing screenshot switches; ordinary web query parameters are ignored.
- The static preview marks itself as web before the classic scripts run. It no
  longer modifies the browser's MIDI API. The renderer keeps physical MIDI,
  camera and microphone inactive; Settings explains secure-context, browser API
  and permissions-policy availability without requesting a grant.
- No desktop cover-model availability check, local LED/helper discovery,
  Airwave transport, native purchase flow or USB descriptor probe runs in the
  web renderer. Device and connection reports show browser MIDI status rather
  than inferring a connected physical keyboard.
- The native mobile implementations live in separate repositories. The
  simulated host contracts cover their known bridge and URL shapes; testing the
  actual mobile WebViews remains a release gate.
- P03 adds the browser audio-unlock and screen-input lifecycle. P04 enables
  physical browser MIDI with deliberate user consent; camera, recording and
  optional native-only features are not part of this preview.

### P03 implementation notes

- Web boot leaves the audio context uncreated until interaction. A persistent
  Enable sound action reports the context state and retries activation after
  autoplay rejection/interruption. Existing native initialization is unchanged.
  The saved sample instrument is loaded after unlock; synthesized piano is
  available while the local samples load and remains selected on sample failure.
  A late sample-bank selection preserves already sounding voices.
- Pointer and computer-key ownership is tracked by press identity and pitch:
  chords, duplicate pitches, releases after octave moves, pointer cancel/lost
  capture and screen loss cannot leave the shared player input hanging.
  The existing exercise and Jam pads have cancellation/focus cleanup. Web
  Playground uses its own current keyboard geometry and base.
- Browser visibility loss stops player/backing scheduling, metronome and Jam
  playback, clears pressed keys, and does not start playback again on return.
  Full screen is optional and requests the browser API only from its own button.
- Run `npm run test:web` for simulated input, audio activation, high-DPR
  coordinate and real Player Wait-mode checks. The optional browser smoke test
  uses Playwright plus an installed Chromium, with
  `KEYLIGHT_TEST_CHROMIUM=/path/to/chromium` as an executable override.
  It skips if these are unavailable. Actual browser audio latency, sound output,
  touch input, responsive layout and native WebView behaviour still need
  physical verification before release.

### P04 implementation notes

- Settings > Your keyboard > Connect MIDI (also available in setup) requests
  permission only on a trusted user action. Secure contexts and exclusive
  same-origin Web Locks are required; no lock means screen/PC keys only.
  Try SysEx first and fall back to ordinary MIDI if denied. No SysEx messages
  or physical key-light writes are sent in P04.
- A sole eligible keyboard is selected on the initial grant; multiple ports
  require selection. Selecting an external instrument output is separate and
  opt-in; recognized ROLI/PartyKeys/Airwave ports are reserved. Port IDs live
  only within the current permission session. Drivers may expose more than
  one port; select the correct instrument explicitly. All input channels
  (including MPE) are enabled by default, or select a single channel.
- Visibility loss, pagehide and detected sleep gaps end MIDI ownership, release
  input/notes/sustain, cancel queued output messages, and send panic on used
  channels where the selected output is still reachable. No automatic rebind
  on return, and no replay of pending sends. Web Locks only synchronize tabs
  of the same origin, not other applications or websites. Hardware that loses
  power or is unplugged cannot receive panic.
- Browser support reports expose port metadata, not raw USB or active probes.
  P05 owns all hardware light protocol support. The normal native MIDI path
  remains in place.
- Automated MIDI tests exercise trusted intent, ordinary/SysEx fallback,
  unsupported and denied permissions, independent output, lock contention,
  hotplug, ID churn, channel filtering, malformed messages, panic and late
  async responses. The real USB/LUMI/generic controller, browser permission
  dialogs and sleep/visibility timing remain manual acceptance gates.

### P05 implementation notes — experimental hardware lights

- In Settings > Your keyboard, connect MIDI, select a hardware light protocol
  and a dedicated output, then explicitly Enable lights. Test lights runs a
  short chord; the RGB brightness slider scales the temporary frame. The
  instrument MIDI output and light output are exclusive leases, even while
  either port is opening, and selecting a different input tears down lights.
  No hardware lights start automatically on Connect MIDI or after reconnect.
- The ROLI path accepts only an unambiguous matched LUMI/Piano M input/output
  pair and SysEx permission. A Universal Device Inquiry reply is checked when
  present, but is not required because tested 1.3.2 keyboards did not return
  one. Activation instead requires a complete supported
  topology, firmware 1.3.2/1.3.4/1.3.5 and octave/transpose read replies from every
  block. It uses the existing temporary LittleFoot renderer and heap ACK
  budget, not the daemon. One 24-key block or two joined 24-key blocks on
  **one** MIDI link may be attempted; two separate cables and RP4/49-key
  lights are not enabled. Notes still work when lighting is refused.
- The browser link is temporary-only: persistent config writes, dark-mode
  setup, octave/transpose writes, journal edits and automatic config recovery
  are prohibited. A dirty imported journal prevents activation; recover the
  original settings with the native app before retrying. Unknown firmware,
  wrong identity, checksum failures/no verified response, incomplete topology,
  lost ACK, send failure or topology change leave lights disabled. A topology
  change stops timers and pings without writing stale indices. Browser close
  may not run cleanup; the firmware keepalive timeout is the fallback, not a
  guarantee of immediate restoration. If lights remain active, disconnect
  and power-cycle the keyboard; if settings were previously changed by a
  native application, use its recovery path. No firmware flashing.
- Generic lighting uses the existing note/aftertouch protocol mapper; choose
  a **dedicated** LED/light port, not a synth or an input-echo loop. This
  cannot prove downstream MIDI wiring or prevent a connected synth sounding.
  Recognized ROLI and PartyKeys/PartyStudio/PopuPiano outputs are excluded
  from generic mode. The PartyKeys mode-switch/colour restoration path has
  not been verified as temporary and is intentionally not enabled on web.
- Screen lessons, physical playing and other native controls remain available
  when lighting fails. Hardware octave button emulation, battery display,
  physical find-the-keys and native finish-animation feature parity are not
  part of the experimental web lighting path. No raw serials enter browser
  lighting status text; local native recovery IDs remain unchanged.
- Manual release gate: test a 24-key USB LUMI/Piano M on a supported firmware,
  verify actual key alignment (including nonzero octave/transpose), brightness,
  note hints, wait/pause/quiz, loss of visibility, unplug/reconnect and rapid
  repeated enable/disable. Compare saved device config before and after,
  including the mode, colours, brightness, octave and transpose. Repeat
  with two joined 24-key blocks on one cable. Verify a 49-key device never
  enters the temporary renderer. Test generic note and aftertouch strips
  without echo; verify a second browser tab cannot take the port. Power-cycle
  and test a browser process kill; ensure the device times out without
  persistent changes. Do not advertise physical support until these pass.

### P06 — Browser persistence and backup

- The browser keeps the desktop-compatible `lumi.*` localStorage keys and
  IndexedDB `keylight` / `songs` version 1. Data belongs to the exact origin
  (scheme, host and port), not to a particular path: changing the preview port
  or deployment hostname does not migrate data. Use the version-1
  `.keylightbackup` file to migrate in either direction.
- The app acquires a separate, document-lifetime Web Lock before reading or
  writing its settings or song database. A second tab, browser without Web
  Locks, or failed initial storage probe runs an isolated temporary library
  and memory settings (a snapshot of accessible settings only if the writer
  acquired the lock but storage failed). No automatic promotion or writing
  those temporary changes over the persistent tab; export a backup first.
  The writer keeps ownership while hidden; a tab must close/reload to transfer
  ownership. Other origins, native apps, other websites and arbitrary older
  versions of this app are not coordinated by the lock.
- Settings > Data and backup displays storage estimate and persistence status.
  The Request persistent storage button calls the browser only from trusted
  interaction. Permission denial, absent APIs, quota errors, blocked opens
  and database version changes are not reported as successful saves.
  Closing a tab loses its temporary session; restore is disabled in temporary
  mode (restore requires a reload to apply settings). Temporary song memory
  is limited to 128 MiB / 1000 songs; temporary settings to 5 MiB of text
  code units. A settings/progress-only export remains available even when the song database cannot be read; it explicitly excludes songs and recordings. Browser persistence does not protect against clearing site
  data, uninstalling or machine failure.
- Song writes settle on IndexedDB transaction completion, not request
  success. A failed song batch aborts atomically. Backup replace/keep both/
  cancel, preservation of recordings and the native file format stay intact.
  The browser rechecks conflict snapshots after preview, stops application
  writes during restore, and rolls settings back when the song batch fails.
  localStorage and IndexedDB cannot share a transaction: process death
  during a cross-store restore can still leave a partial restore. Keep the
  original backup, and reapply it after recovery or export the current data
  first if keeping both.
- Browser notation import validates strict MIDI track/length/data limits
  (16 MiB notation files, at most 100k notes and 1m MIDI events), strips
  normal MusicXML DTD declarations and rejects internal entities and active
  XML content before parsing/rendering. Imported records are checked against
  the existing backup schema, and restore checks nested JSON, prototype
  keys, version, recording boundaries, XML and manifest size (64 MiB web). Strict MXL validates archive boundaries, decompressed length and CRC.
  Recordings remain Blob/File slices; no base64 duplication. The browser
  backup writer enforces the same manifest cap and identifies skipped
  invalid records. Existing native format version is unchanged.
- Manual acceptance remains: close/reopen actual Chromium and Safari, verify
  saved progress and song edits, duplicate tabs and private browsing,
  browser quota and persistence-denial dialogs, cross-origin migration and
  desktop/web backup round trip with actual recordings. Power-loss during
  restore is not a fully atomic cross-store operation.

### P07 — Installable preview and offline content

- Build with `npm run web:build` and serve at a stable origin using
  `npm run web:serve`. For a local subpath check, use
  `npm run web:serve -- --base /play/`. The relative manifest and worker
  registration also support a static HTTPS deployment under that path.
  The install manifest uses the distinct **Piano Practice Preview** name
  and original piano-key icons for the preview. See `BRANDING.md` before
  publishing a build.
- Open **Settings → Offline use**. The first online visit prepares the core
  app, course, bundled songs and samples, fonts and licence notices.
  After the initial download, reopen the page so its worker controls it.
  The app displays **Ready offline** once the core cache is complete and
  the current page is controlled. Use **Install app** when the browser
  offers an installation prompt, or the browser's own installation menu
  where available. The app can also run as a regular offline tab.
- Optional packs show their size before download and show progress and
  cancellation during download. Basic Pitch and MediaPipe include their
  supplied models and dependencies. Music2MIDI contains the ONNX runtime
  and notices. The Music2MIDI weights are absent from the supplied source.
  P09–P11 enable the associated browser features. Packs are verified
  against the current build's size and SHA-256 inventory before becoming
  available offline. Identical packs carry over to a newer core release.
  Changed packs require a verified new download. You can remove old copies
  independently to recover space.
- The worker uses a cache namespace per scope. Only known, same-origin GET
  requests are eligible. Imported files, settings and backups stay in the
  existing user-data stores or downloads. Optional assets fetched during
  normal online use do not become persistent offline packs. A failed,
  cancelled or quota-limited pack download can be retried. **Repair offline
  files** attempts to fetch missing core entries for the same release.
- The worker keeps serving the active release while its successor verifies
  all core assets. It does not force a reload or take over open tabs. When
  the settings notice appears, close all tabs and installed-app windows in
  that scope, then reopen. The new worker activates and cleans old core
  caches. For a hosted rollback, redeploy the full verified previous
  artifact so the browser can install it through the same lifecycle.
- Browser storage remains subject to eviction and private-mode limits.
  Live acceptance covers installing in a supported browser, a fresh
  offline restart, audio and lessons, local import and backup, and an
  update while another tab is in a lesson. Run the optional Chromium
  integration test when Playwright and a browser executable are available.

### P08 — Bluetooth MIDI

- In **Settings → Your keyboard**, first pair the keyboard as a MIDI
  device through the operating system and choose **Connect MIDI**.
  The browser's Web MIDI input list is used for these OS-paired keyboards.
  If direct Bluetooth is available, **Pair Bluetooth MIDI** opens the
  browser chooser with a filter for the standard BLE MIDI service.
  Direct pairing requires a secure context, Web Bluetooth, permission
  for this origin and Web Locks. It is an experimental option.
- Only one MIDI transport can be active per tab, and direct Bluetooth and
  Web MIDI use the same exclusive same-origin lock. Switch transports by
  disconnecting first. Web MIDI and Web Bluetooth do not supply a common
  physical device identifier. Exclusive selection prevents two copies of
  a keyboard's events from entering the app. A chooser can open before
  the lock settles because it requires the click's activation. The app
  opens GATT only after acquiring the lock.
- Direct input uses standard GATT notifications, with packet framing,
  timestamp rollover, running status, realtime events and bounded SysEx
  reassembly. The existing app input filter handles channel notes, pedal
  and expression. Events are dispatched on arrival, with no additional
  Bluetooth jitter buffer. Malformed packets close the direct input so
  missed note releases cannot leave it stuck.
- Input is enabled first. To send channel MIDI back to the paired device,
  enable **Allow MIDI sent back to this device**, then select that device
  under **Instrument output**. The checkbox resets on every connection.
  Writes use the characteristic's advertised write mode, are serialized,
  and have a bounded schedule and queue. Write-without-response completion
  reflects browser acceptance and does not confirm delivery by the
  instrument. Hardware lighting and vendor SysEx are unavailable on the
  direct route. Codec support for SysEx fragmentation is tested separately.
- Disconnection and page suspension release the app's notes and clear
  pending writes. On voluntary close the app attempts pedal release and
  all-notes-off for channels it has used. Loss of the physical link can
  prevent delivery of that cleanup to the instrument. Reconnect is
  explicit, uses an in-memory grant, and retries once after a transient
  network error. It never resumes prior output or sends queued old notes.
- The transport and lifecycle were exercised with simulated GATT devices.
  Physical ROLI and PartyKeys firmware and real browser/OS behaviour
  remain to be tested, including timing and external-device note cleanup.
  BLE packet rules follow the [MIDI Association BLE-MIDI specification](https://midi.org/midi-over-bluetooth-low-energy-ble-midi).
  Browser chooser and permission behaviour are documented by
  [Web Bluetooth](https://webbluetoothcg.github.io/web-bluetooth/).

### Run the web preview with Docker

From the repository root:

```sh
docker compose up --build
```

Open http://localhost:8080/. Stop with Ctrl+C or run
`docker compose down` from a separate terminal. To change the published
port, run `KEYLIGHT_PORT=8081 docker compose up --build` and use
http://localhost:8081/. Browser storage is specific to the hostname and port.

With Docker alone:

```sh
docker build -t keylight-web .
docker run --rm -p 127.0.0.1:8080:8080 keylight-web
```

To serve at `/play/`, add `--host 0.0.0.0 --base /play/` after the image
name and open http://localhost:8080/play/. Arguments after the image name
replace its default arguments, so retain the container-side host flag.

The image runs the existing static preview server as a non-root user.
It serves the manifest-verified bundle with the existing browser security
headers. The build uses the supplied renderer assets and needs no npm
dependency installation. Browser storage and MIDI devices are managed by
the browser. The server requires no persistent volume or device passthrough.
Compose publishes to host loopback. For access from another machine, use an
HTTPS reverse proxy so secure-context browser features remain available.
