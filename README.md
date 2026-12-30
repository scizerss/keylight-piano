<h1 align="center">Keylight</h1>

<p align="center">Follow the light. A free, open-source piano teacher for light-up keyboards.</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg" alt="Licence: GPL-3.0-or-later"></a>
  <a href="https://github.com/scizerss/keylight-piano/releases/latest"><img src="https://img.shields.io/github/v/release/scizerss/keylight-piano?label=release" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/platforms-Mac%20%7C%20Windows-lightgrey.svg" alt="Platforms: Mac and Windows">
  <a href="https://keylightpiano.app/iphone"><img src="https://img.shields.io/badge/iPhone%20%26%20iPad-Guide-lightgrey.svg" alt="iPhone and iPad guide"></a>
  <a href="https://ko-fi.com/scizers"><img src="https://img.shields.io/badge/Support%20on%20Ko--fi-FF5E5B?logo=ko-fi&logoColor=white" alt="Support on Ko-fi"></a>
</p>

<p align="center">
  <a href="https://github.com/scizerss/keylight-piano/releases/latest">Download</a> ·
  <a href="docs/GUIDE.md">User guide</a> ·
  <a href="docs/REFERENCE.md">Reference</a> ·
  <a href="https://keylightpiano.app">Website</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center">
  <img src="docs/media/wait-mode.gif" width="760" alt="Twinkle Twinkle in Wait mode: the falling notes stop at the keyboard until the right key is played, then the song moves on">
</p>

Keylight shows falling notes over a keyboard that looks like yours, lights the next key on the keyboard itself, and runs lessons, songs, games and a Playground on your own computer with no account.

**Why Keylight exists:** Light-up keyboards like the ROLI LUMI Keys and Piano M often sit unused once owners step away from paid subscriptions or cloud-tethered apps. Keylight is a free, open-source (GPL-3.0), 100% offline alternative that revives ROLI, PartyKeys, and MIDI light-up keyboards (plus DIY Raspberry Pi LED strips) with real key lights, 94 lessons, sheet music, and local audio-to-notes import. Adopted by hundreds of learners from Reddit's piano and MIDI communities (450+ desktop downloads across 10 releases) and featured in PartyKeys' official Developer Community Project Library.

### New in Keylight 1.5 for Mac and Windows

Play through the lessons in English, French, German, Arabic, Swedish, Spanish or Brazilian Portuguese. In **Settings → Language and notes**, choose **A B C** or **Do Re Mi** in any language. [How to switch](docs/GUIDE.md#language-and-notes)

The piano roll also handles slow imports better. If you back out while a song is loading, the editor stays closed.

For experimental keyboard support, see the [PartyKeys](https://keylightpiano.app/guide#partykeys-bluetooth) and [Airwave](https://keylightpiano.app/guide#airwave) guides. You can [join Discord](https://keylightpiano.app/community) or [report a bug privately](https://keylightpiano.app/report).

## Download

| Platform | File | Notes |
|---|---|---|
| Mac | [Disk image (.dmg)](https://github.com/scizerss/keylight-piano/releases/latest) | Apple silicon, macOS 13 or newer. Open the image and drag Keylight to Applications. Signed and notarized. |
| Windows | [Installer (.exe) or portable ZIP](https://github.com/scizerss/keylight-piano/releases/latest) | Windows 10 or 11, 64-bit. **Unsigned beta.** Setup installs for your account. Windows may show a security warning. Compare the download with SHA256SUMS.txt on the release page before opening it. |
| iPhone and iPad | [Switching from TestFlight](https://keylightpiano.app/iphone#moving-from-testflight) | Back up before switching. The App Store version has optional paid Premium features. |

[Download Keylight for Mac or Windows](https://keylightpiano.app/#download). Both desktop versions are free. [Donations](https://ko-fi.com/scizers) are optional.

Windows is in beta and has had limited hardware testing. Please include your Windows version and keyboard model if you [report a problem](https://keylightpiano.app/report).

The Android app is in development. There is no public Play Store release yet.

## What it does

### Follow the light

Notes fall toward a keyboard that looks like yours, and the keyboard's own keys light the note to play next. In Wait mode the song stops until you play the right note, so you can learn a piece at your own pace. On a Mac the keys light in full colour and the keyboard's arrow and mode buttons work. The first start runs a short setup that checks the sound, the keys and the lights, and you can run it again from Settings.

<p align="center">
  <img src="docs/media/screen-home.jpg" width="760" alt="The Home screen: the next lesson with one button to start it, a lit keyboard, practice and songs">
</p>

### Add any song, even an MP3

Drop a recording on the window, or use **Add a song** in Songs: MP3, M4A, WAV, FLAC, AAC, OGG or AIFF, up to 20 minutes. Keylight listens to the recording and writes the notes, on your computer, and the file is never uploaded. The original recording plays along in sync and keeps its pitch at 0.5x and 0.75x. MIDI and MusicXML files are read as written, and title, artist and cover come from the file.

<p align="center">
  <img src="docs/media/add-a-song.jpg" width="760" alt="The Add a song sheet: drop a song or choose a file, record with the microphone, and the options to simplify to melody and bass and to find cover art and lyrics">
</p>

### Four views and a sheet-only view

Pick the view that reads best for you, in the middle of a song too: Cascade, Rainbow, Colornote and Classic. **Sheet only** gives the stage to the score for songs that have one, with the line showing where you are and your keys still lighting the way.

<table>
  <tr>
    <td width="400"><img src="docs/media/four-views.gif" width="400" alt="Switching between the four note views while a song plays"></td>
    <td width="400"><img src="docs/media/sheet-only.gif" width="400" alt="The Sheet only view: notes on a staff scroll past a glowing line while the song waits for each one"></td>
  </tr>
</table>

### One hand at a time

Choose left, right or both hands; the app plays the hand you are not practising. Labels can be off, note names or finger numbers. Guided practice goes further: the song is split into phrases, hands separately first, Wait mode first and then faster steps, and it brings back the bars you got wrong.

<p align="center">
  <img src="docs/media/finger-numbers.gif" width="760" alt="A piece with a finger number on every falling note">
</p>

### Course, Practice and Jam

The course has 12 levels and 94 short lessons, from finding middle C, and each level ends with an exam; you can follow it in order or open anything you like, because nothing is locked. The Practice tab holds ear training, rhythm, sight-reading and Play it back with five difficulty levels each, plus scales and chords, games, a metronome and the Playground. Jam gives you four tracks with four loop slots each, and you can export the session as a MIDI file.

<table>
  <tr>
    <td width="270"><img src="docs/media/screen-course.jpg" width="270" alt="The course screen, a map of levels and lessons"></td>
    <td width="270"><img src="docs/media/screen-practice.jpg" width="270" alt="The Practice tab with exercises as cards"></td>
    <td width="270"><img src="docs/media/screen-jam.jpg" width="270" alt="The Jam screen with tracks and loop slots"></td>
  </tr>
</table>

### Two keyboards as one **Beta**

Two 24-key keyboards can be joined as one 48-key row, with two USB cables or snapped together with one cable. On compatible models, Keylight can send different colours to the two keyboards directly over MIDI.

<p align="center">
  <img src="docs/media/two-keyboards.jpg" width="760" alt="The player with a four-octave keyboard made of two joined keyboards">
</p>

## Experimental

- **Camera coach (experimental)** shows numbered finger badges over the keys and compares your fingering with the suggested one. It cannot tell hovering from pressing, and accuracy drops at steep angles.
- **Airwave tracking** on Apple silicon uses the helper bundled in Keylight. A tester streamed ten fingertips with ROLI Airwave Control. Key alignment is experimental. Use [the calibration guide](docs/AIRWAVE-TESTER-STEPS.md) to compare the two ends, add a middle key and try a measured walk across the keyboard. Gesture MIDI also works independently of fingertip tracking.
- **49-key ROLI Piano (beta)** shows all 49 keys. Check the Cs across the whole instrument before using finger coaching.
- **PartyKeys on Mac (experimental)** can use Keylight Link when macOS has no MIDI connection. Select PartyKeys, click **Connect over Bluetooth**, allow access and play a note. USB remains available. The keyboard may still show white while a key is held.
- **Two keyboards as one (beta)** plays two keyboards as one row of 48 keys. A community tester confirmed the magnetically chained arrangement; the two-cable arrangement still needs hardware reports.

## Works with

- **Keyboards:** LUMI Keys and ROLI Piano M over USB (24 keys). A 49-key ROLI Piano works (**beta**). Two 24-key keyboards can be joined as one 48-key row (**beta**).
- **Any MIDI keyboard:** other USB MIDI keyboards, a PartyKeys among them, play along with the falling notes on screen. No keyboard at all? Play on the on-screen keys.
- **MIDI key lights (experimental, new in 1.2.1):** for other light-up keyboards and DIY LED strips (such as Casio LK / Yamaha EZ / The ONE / Piano-LED-Visualizer / SynthesiaKontrol), pick a protocol in **Settings › Keyboard lights › MIDI key lights** (plus an optional **Light output port**), or run **Probe key lights** inside **Settings › Support my device** to test all five protocols safely and share a device report. These protocols are built from documented MIDI specs and community reports and are looking for hardware testers.
- **Mac:** the keys light in full colour and the keyboard's arrow and mode buttons work. macOS 13 or newer on Apple silicon.
- **Windows (beta):** compatible 24-key models can use direct MIDI colours. Close other music software using the keyboard before connecting it. If colours are unavailable, Keylight can fall back to note messages.

Keylight is an unofficial community project. It is not affiliated with or endorsed by ROLI.

## Privacy

- No account, analytics or tracking code. The optional keyboard offer is a disclosed affiliate link. The developer can earn a commission.
- Songs, recordings, progress and settings stay on your device. Nothing is uploaded, and the app has no server of its own.
- One optional feature on the desktop app goes online: with "Find cover art and lyrics online" switched on, a song's title, artist and length are sent to Apple's iTunes Search service for cover art and to LRCLIB for lyrics, only while you import.

The full text is in [docs/PRIVACY.md](docs/PRIVACY.md).

## Documentation

| Document | What it covers |
|---|---|
| [docs/GUIDE.md](docs/GUIDE.md) | The user guide: setup, songs, course, practice, jam and troubleshooting |
| [docs/REFERENCE.md](docs/REFERENCE.md) | The full reference: install, build, lighting, sound, files and the 49-key keyboard |
| [docs/COURSE.md](docs/COURSE.md) | Course design, the lesson data model and the content licence rules |
| [docs/DEVICE-SUPPORT.md](docs/DEVICE-SUPPORT.md) | Adding support for a keyboard that does not work yet |
| [docs/PRIVACY.md](docs/PRIVACY.md) | The privacy policy |
| [docs/RELEASING.md](docs/RELEASING.md) | The release checklist |

## Contributing

- Use **Settings > Help > Report a bug** for a private email draft. You decide what to send. On the [website](https://keylightpiano.app/report) you can also copy or save your report.
- [Discord](https://keylightpiano.app/community) is for public discussion. Use the [GitHub issue forms](https://github.com/scizerss/keylight-piano/issues/new/choose) for public requests. Please keep private files and personal details out of both.
- Pull requests are welcome. Small ones are easiest to review.
- Read [CONTRIBUTING.md](CONTRIBUTING.md) before you start.
- Good first changes: fix a typo in the guide, add a song arrangement under the licence rules in [docs/COURSE.md](docs/COURSE.md), or test on a device and report what happens.
- Before a pull request, run `npm test` and `npm run selftest`; the self-test should end with `SELFTEST done`.

## Build from source

Needs git and Node.js 22.12 or newer.

On an Apple silicon Mac:

```bash
git clone https://github.com/scizerss/keylight-piano.git keylight
cd keylight
npm ci
env -u ELECTRON_RUN_AS_NODE npm start    # run from source
npm test                                 # unit tests (watchdog, takes, Windows build)
```

`env -u ELECTRON_RUN_AS_NODE` is needed when launching from another Electron app, otherwise Electron runs as plain Node.

On Windows, in PowerShell or Command Prompt:

```bash
git clone https://github.com/scizerss/keylight-piano.git keylight
cd keylight
npm ci
npm start                                # run from source
npm test
```

Building the installers, the test flags and the demo-video scripts are in [docs/REFERENCE.md](docs/REFERENCE.md#build-from-source).

## Support the project

Keylight for Mac and Windows is free and stays free: nothing is locked, and there is no account or subscription. It is made by one person in spare time. Tips pay for the tools used to build and test each release and for keyboards to add support for. The mobile apps are separate paid apps. If Keylight has earned a place on your desk, you can [leave a tip on Ko-fi](https://ko-fi.com/scizers).

## Thanks and credits

- [GRAB](https://www.demix.me/GRAB/) ([source](https://github.com/demixme/GRAB)) by Sam Hocking and the GRAB contributors, whose published research on the Airwave sensor and the wider device protocols helped.
- The Salamander Grand Piano recordings by Alexander Holm, licensed under Creative Commons Attribution 3.0 Unported (CC BY 3.0).
- The 57 advanced pieces are MIDI files from the [Mutopia Project](https://www.mutopiaproject.org), whose volunteers typeset them.
- [ROLILearn4All](https://github.com/ClockworkPirate/ROLILearn4All) (MIT), which the SysEx config-packet encoder in `renderer/lights.js` is adapted from.

Everything bundled keeps its own licence; the full list is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Licence

The desktop app is free and open source under [GPL 3.0 or later](LICENSE). Releases up to and including 1.0.0 remain under the MIT License. The iPhone, iPad and Android apps are separately licensed and proprietary. The name Keylight and its icon are not part of the licence: forks should use their own name, see [BRANDING.md](BRANDING.md). Bundled third-party code, models, fonts and samples keep their own licences: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

The CC BY-SA Mutopia songs are distributed as separate data files under their own licences. Please keep their credit and licence if you copy or adapt them. See [LICENSES/mutopia-songs.md](LICENSES/mutopia-songs.md).
