# Web port: compatibility and acceptance matrix (P00)

19 December 2026. No browser build or device has been tested in P00. These
are target profiles and expected API limitations from the implementation
review, not a compatibility certification. Recheck browser version/API
availability at each test run; prefer capability detection over UA checks.

## 1. Capability matrix

All supported browsers must run the screen-key application independently of
hardware access. USB/system MIDI and direct BLE are different transports.
Web MIDI requires a secure context and user permission (including SysEx
when needed). A connected Bluetooth device visible as an OS MIDI port may
work without the browser Web Bluetooth API. A PWA grants no new privileges.

| Client | Core learning/audio | Web MIDI | Direct BLE | Initial testing priority |
| --- | --- | --- | --- | --- |
| Chrome/Edge Windows x86/ARM64 | target | target | test availability | primary |
| Chrome/Edge macOS Apple Silicon | target | target | test availability | primary |
| Chromium Linux x86/ARM64 | target | target, OS backend required | test availability | primary |
| ChromeOS | target | target | test availability | primary |
| Chrome Android | target | device/USB host dependent | test availability | secondary |
| Firefox desktop | target | test OS and permissions | unavailable in conventional Firefox | secondary |
| Safari macOS | target | unavailable in stock Safari at planning review | unavailable | screen-only target |
| Safari iPhone/iPad | target | unavailable in stock Safari at planning review | unavailable | screen-only target |
| Firefox Android | target | not supported at planning review | unavailable | screen-only target |

Current compatibility must be reverified before release; browser-engine
automation is not proof of actual Safari/iOS/device access.
Reference docs: https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API ;
https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API ;
https://web-platform-dx.github.io/web-features-explorer/features/web-midi/ .

| Feature | Required fallback if unavailable |
| --- | --- |
| AudioContext blocked/suspended | explicit Enable sound action; usable controls before grant |
| MIDI unavailable/denied | screen/PC keys, clear device message, no repeated prompt |
| SysEx denied | ordinary MIDI if available; disable SysEx lights/identity |
| No output or busy MIDI port | input-only, explicit port retry; no unrelated port writes |
| Unknown ROLI firmware/no ACK | ordinary note lighting if safe, otherwise off; learning continues |
| BLE unsupported | OS pairing instructions or USB; no fake Bluetooth scan |
| MediaRecorder codec unsupported | alternate supported MIME or MIDI export |
| Camera or mic denied/revoked | no camera/mic capture, independent learning/import |
| AI model missing/incompatible | Basic Pitch if supported; MIDI/XML still available |
| No cross-origin isolation | single-thread inference fallback if supported |
| Storage persistence refused/quota | clear warning, backup/export, no silent data deletion |
| SW unavailable | online app, no false offline ready |
| Native Airwave finger tracking | no native service activation; optional camera/gesture MIDI |
| Native USB descriptors | MIDI port name/permission only; no invented descriptors |
| Native AirPlay/TV | optional same-origin second window; no universal casting promise |

## 2. Reference devices

These are proposed test profiles, not devices connected to this executor.

| Profile | Priority | Required manual checks |
| --- | --- | --- |
| MacBook M1, Chrome/Edge | P0 | USB LUMI, sample sound, Wait, full RGB restore, permissions, offline; compare native Electron |
| Lenovo Duet MT8183, 4 GB, Arch ARM64 | P0 | Chromium availability, screen & USB MIDI, Lite rendering, memory, offline, Basic Pitch |
| Surface Pro X SQ1, Windows ARM64 and/or Linux ARM64 | P0 | verify actual browser build, USB driver exposure, MIDI, low-power/visibility, optional models |
| Windows x86-64 | P0 | wired MIDI, busy ports, reconnect, save/reload, native CI comparison |
| Android tablet/phone, Chrome | P1 | USB OTG adapter/power, touch, direct or OS BLE, capture/visibility/permission |
| Safari macOS/iPad/iPhone | P1 | no-MIDI UX, touch, audio unlock, file picker, progress/backup, PWA behaviour |
| ChromeOS ARM/x86 | P1 | USB/system MIDI, offline install, low-memory tests |
| Firefox desktop | P1 | Web MIDI/SysEx prompt and no-BLE fallback, core lessons |

P0/P1 here denote profile priorities, not certification. Record actual
browser/OS version, architecture, keyboard model/firmware, cable/transport,
test result, reproduction steps and date. Do not include serial numbers or
personal file paths in shared reports.

### Hardware-specific gates

| Keyboard/configuration | Required results | P00 status |
| --- | --- | --- |
| Generic USB MIDI controller | note-on/off, velocity, sustain, disconnect/reattach | Not tested |
| Single ROLI LUMI / Piano M 24 keys | USB input, SysEx permissions, full RGB, buttons, brightness, battery, restored original colours | Not tested |
| Two 24-key units chained, one cable | topology and left/right routing, attach/detach, no duplicate notes, LED recovery | Not tested |
| Two 24-key units, two cables | port ownership and independent halves, recovery on one unplug | Not tested |
| ROLI Piano 49 | correct key count/topology, only actually verified lighting/features advertised | Not tested |
| BLE LUMI | timestamp/wrap/SysEx fragmentation, loss and reconnect, original config recovery | Not tested |
| PartyKeys and generic LED protocol | opt-in routing and correct notes/colour behaviour; never unsolicited output | Not tested |
| Airwave | MIDI gestures independently; camera alternative; native tracker not assumed | Not tested |

Do not send SysEx to an unknown device automatically. Before persistent
configuration changes verify the selected port and identity, read original
settings and persist dirty recovery journal. Failed/absent journal => no
persistent writes. On close/hide/disconnect restore where feasible; abrupt
process death cannot be guaranteed, so next-connect recovery is essential.
The in-device temporary renderer and its timeout are preferable. A failed
recovery, stuck notes, or wrong-device writes blocks hardware release.

## 3. Regression and browser testing environment

Use Node 22 CI as upstream, retain macOS/Windows native test, audio test and
packaging gates; record the unchanged P00 skips in WEB-IMPLEMENTATION.md.
For browser automation use a pinned Playwright (or equivalent) dev-only
dependency with separate clean browser contexts on a loopback secure origin.
No real hardware in CI: inject synthetic MIDI ports, permission decisions
and media fixtures before script load in tests only. Ensure the production
build cannot enable test fakes or test-only query flows. Chromium/Firefox/
WebKit engine runs are useful, but WebKit automation is not real Safari/iOS.

Actual P00 environment: Debian 13 x86-64, Node 24.24.0; unit chain passed,
Electron dependency absent, Chromium launcher binary absent. No browser E2E
was attempted against an available working browser and no native-device
tests were run. Provision a functioning browser runner in P14 (ideally
bring a Chromium smoke into P01/P03), and arrange real target hardware for
P04/P05/P08. Never install keyboard drivers or grant real device permission
on a user's machine for baseline tests without authorisation.

## 4. Repeatable acceptance cases

| ID | Case | Expected outcome |
| --- | --- | --- |
| WEB-01 | clean HTTPS/localhost, root and /play/ | loads; no broken asset paths/native calls or default localhost daemon connections |
| WEB-02 | play first screen note after gesture; muted/suspended | context activates, note audible, no false sound status |
| WEB-03 | complete Wait and continuous lesson, restart | scores, settings and progress persist |
| WEB-04 | all note views, sheet music, Jam, keyboard/touch nav | functional, no crashes/clipping; reduced-motion supported |
| WEB-05 | MIDI unavailable/deny; SysEx denied; input-only/port busy | independent fallback and explicit retry |
| WEB-06 | hotplug, stale promises, two tabs, sleep/visibility loss | no stuck notes/lighting, exclusive ownership or disabled device output |
| WEB-07 | wrong identity, missing ACK, full journal storage, forced process close then reconnect | no unrelated writes, recover original configuration or safe no-light state |
| WEB-08 | import MIDI/XML, edit, export, restart, restore desktop backup | same data semantics and preview/cancel; no half-saved records |
| WEB-09 | quota/blocked IDB, corrupt backup, unavailable persistence | actionable error, old user data intact |
| WEB-10 | cache core pack, offline reload, update interrupted | lessons/samples work offline, prior good release retained |
| WEB-11 | BLE timestamps/fragmentation, disconnect mid-frame, duplicate OS/direct ports | bounded parser, no replay/duplicate notes |
| WEB-12 | Basic Pitch import, long/invalid input, cancel, mic denial | offline processing, clear fallback, no file uploads |
| WEB-13 | advanced model missing/hash mismatch/no isolation | clear unavailable or verified single-thread path; other imports work |
| WEB-14 | camera permission/GPU failure, hide/cancel | optional fallback; all tracks released |
| WEB-15 | recording MIME downgrade/download blocked | valid alternative, no false completion, retry or MIDI export |
| WEB-16 | same-origin display (optional), stale messages/pop-up blocked | player remains usable, no duplicate MIDI/audio ownership |
| WEB-17 | clean network audit and test URL in release | no unsolicited external/loopback requests; no fixture side effects |
| WEB-18 | original native suite and packaging | no new regression relative to baseline; missing native results remain unverified |

Report status as PASS, FAIL, BLOCKED or NOT TESTED per case and distinguish
mock checks from physical tests. A pass requires actual observed result;
do not use this planning matrix as a certification.

## 5. Initial performance and reliability budgets

Measured in later patches, not claims of existing performance:

- 60 fps visual target on M1-class reference device, Lite visual target 30
  fps on 4 GB ARM; 10-minute sessions, record p95 frame time and audio glitches.
- Wired MIDI end-to-end p95 latency target <=30 ms on reference desktop under
  normal load; measure with physical loopback where feasible. Record BLE
  and USB separately; browsers, OS audio buffers and BLE vary. Do not fake
  timestamps to meet target.
- Thirty connect/disconnect cycles per certified configuration; no sustained
  notes or unrecovered keyboard configuration. Record original settings and
  compare after normal close, hide and crash→reconnect.
- Core load target <=5 MiB compressed before representative first lesson,
  subject to measured assets; raw renderer is 44,968,824 bytes. Measure
  compressed transfer, first meaningful interaction, optional pack sizes,
  peak memory and inference timings separately.
- Model/recording/persistence errors must not cause lost song/progress
  records. Exercise quota and low-memory limits on 4 GB ARM and mobile.
- Any wrong-device writes, persistent keyboard damage/config loss, privacy
  violation, data loss or stuck-note defect blocks release. Broken core
  function on a supported target also blocks release. Document optional
  capability limitations explicitly.
