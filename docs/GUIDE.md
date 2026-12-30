# Keylight user guide

This is the guide for playing Keylight. For the project front page see the [README](../README.md); for install, build, lighting, sound and file details see the [full reference](REFERENCE.md).

Keylight for desktop is free and open source under GPL 3.0 or later. Releases through 1.0.0 were licensed under MIT. The app uses no account, analytics or tracking code. The optional keyboard offer is an affiliate link. Your songs, recordings and progress stay on your device.

## Contents

- [Getting started](#getting-started)
  - [What you need](#what-you-need)
  - [First start](#first-start)
  - [The keyboard](#the-keyboard)
- [Language and notes](#language-and-notes)
- [Playing a song](#playing-a-song)
  - [Find a song](#find-a-song)
  - [Speed and Wait mode](#speed-and-wait-mode)
  - [Hands and labels](#hands-and-labels)
  - [Loop, metronome and count-in](#loop-metronome-and-count-in)
  - [The octave buttons](#the-octave-buttons)
  - [Views](#views)
  - [Guided practice](#guided-practice)
  - [After a song](#after-a-song)
  - [Instruments and expression](#instruments-and-expression)
- [Adding your own songs](#adding-your-own-songs)
  - [Add a file](#add-a-file)
  - [Recordings](#recordings)
  - [MIDI and MusicXML](#midi-and-musicxml)
  - [Covers and lyrics](#covers-and-lyrics)
  - [Correct the notes](#correct-the-notes)
- [Course](#course)
- [Practice tab](#practice-tab)
- [Jam](#jam)
- [Recording your playing](#recording-your-playing)
- [Camera coach (Experimental)](#camera-coach-experimental)
- [Airwave gestures (Experimental)](#airwave-gestures-experimental)
- [Support my device](#support-my-device)
- [Backups](#backups)
- [Troubleshooting](#troubleshooting)
  - [The keys do not light up on a Mac](#the-keys-do-not-light-up-on-a-mac)
  - [The keys do not light up on Windows](#the-keys-do-not-light-up-on-windows)
  - [Keylight does not see the keyboard](#keylight-does-not-see-the-keyboard)
  - [The octave does not match the song](#the-octave-does-not-match-the-song)
  - [Windows will not open the app](#windows-will-not-open-the-app)
  - [Where my progress and the log are](#where-my-progress-and-the-log-are)
  - [The camera does not show my fingers](#the-camera-does-not-show-my-fingers)
  - [Other problems](#other-problems)
- [Supporting the project](#supporting-the-project)

## Getting started

### What you need

| System | Requirements |
|---|---|
| Mac | Apple silicon, macOS 13 or newer |
| Windows | Windows 10 or 11, 64-bit. **Beta** |
| iPhone and iPad | Coming soon |

For desktop downloads, go to the [latest release page](https://github.com/scizerss/keylight-piano/releases/latest) and follow the steps for your system. Windows is in beta and has had limited hardware testing; if something is wrong, open an [issue](https://github.com/scizerss/keylight-piano/issues).

Android development continues separately. There is no public Play Store release yet.

<p align="center">
  <img src="media/screen-home.jpg" width="720" alt="The Home screen with today's goal, the next lesson and the course">
</p>

Home leads with your next lesson (or the last song you played) and one ivory button to start it, a single line for today's streak and goal, then your songs and practice. There is no greeting. The tabs lead to the course, the song library, practice, jam and settings.

Keylight has the same look on the Mac, Windows, iPhone and iPad: ebony and ivory, with the left hand in cobalt and the right hand in amber. If it feels slow on an older computer, open Settings and set Visual effects to Lite; that drops the background blur and soft shadows and keeps the colours.

### First start

On first launch a short setup checks the sound, the keys and the lights.

1. Play the note the app asks for and listen for the sound.
2. Press the far-left key on the keyboard, then the far-right one, so Keylight learns which keys you have.
3. Watch the light check run across the keys.

You can run the whole setup again at any time from **Settings** > **Run setup again**.

> Note: no keyboard yet? You can still look around the app, play with the on-screen keys and read the course.

### The keyboard

Keylight works with the light-up keyboards ROLI made: LUMI Keys and ROLI Piano M, 24 keys, over USB. A 49-key ROLI Piano works (**Beta**), and two 24-key keyboards can be joined as one 48-key row, with two USB cables or snapped together with one cable (**Beta**).

What differs between systems:

- **Mac:** the keys light in full colour, and the keyboard's arrow and mode buttons work.
- **Windows:** the keys light from the notes. Not available on Windows yet: the brightness slider, the light show after a song, find-the-keys, the battery level, and the arrow and mode buttons.
- **Windows:** close ROLI Connect or any music software using the keyboard first.

Keylight is an unofficial community project. It is not affiliated with or endorsed by ROLI.

### DIY piano lights

These steps are for the updated desktop build. **Version 1.3.0 sends regular notes in Finger channels mode.** The updated build sends guide notes at velocity 1. We checked the messages against the [Piano LED Visualizer's Learning router](https://github.com/onlaj/Piano-LED-Visualizer/blob/db014b49d6477bc1904b1ee7d0883367ead865c5/lib/learning_router.py). A physical strip still needs testing.

1. Use a bridge that exposes a MIDI output to your computer. A Wi-Fi strip by itself cannot receive these messages. For the Pi visualizer, follow its [port setup](https://github.com/onlaj/Piano-LED-Visualizer/blob/db014b49d6477bc1904b1ee7d0883367ead865c5/Docs/features.md#learning_with_synthesia) and choose **Learning**.
2. In **Settings > Keyboard lights**, choose **MIDI key lights > Finger channels (LED strips)**. Set **Light output port** to the bridge. Leave your synth and piano sound outputs separate. A regular synth can play even a very quiet guide note.
3. Lower the instrument volume. Press **Test lights** with playback stopped. MIDI pitches 48, 60 and 64 should light briefly and go dark together. Stop if the piano plays those notes. Check the selected port and receiver mode before trying again.
4. In Wait mode, play one note of a chord and pause. The guides should stay on. Finish the chord. All its guides should clear together, even over a held bass. Pause, leave the player and reconnect. Check for lights that stay on.

For builders, the test sends `91 30 01`, `97 3C 01`, `98 40 01` and then `81 30 00`, `87 3C 00`, `88 40 00` in hexadecimal. MIDI channels numbered from 1 use 2 to 6 for left fingers, 7 to 11 for right fingers, 12 and 13 for unknown fingers, and 1 when no hand is known.

If anything differs, include the app version, operating system, bridge and firmware version, connection type, which keys lit and whether any sounded or stayed on. Review **Settings > Support my device** before sharing a report. Leave personal information out of public issues.

## Language and notes

On Mac and Windows, open **Settings → Language and notes**. Choose English, French, German, Arabic, Swedish, Spanish or Brazilian Portuguese. **Automatic** follows your computer's language. Existing users keep English until they make a choice.

Select **A B C** or **Do Re Mi** separately. For example, you can have French lessons with letter names. With fixed Do, C is always Do. Changing note names leaves pitches, songs and progress alone.

Choose **Apply** to reopen Keylight. You may need to reconnect your keyboard.

## Playing a song

### Find a song

1. Open **Search** and pick a song. There are 76 built-in songs: 19 easy arrangements and 57 classical pieces.
2. Press play, or press **Watch** to let the app play it for you first.
3. Follow the falling notes; the keyboard lights the key to play next.

### Speed and Wait mode

The speed track at the top of the player offers **Wait**, **0.5x**, **0.75x** and **Full speed**.

- In **Wait** the song stops until you play the right note. This is the mode to learn a piece in.
- At **0.5x** and **0.75x** the song plays slower, and an imported recording keeps its pitch.

### Hands and labels

- **Hands:** left, right or both. With one hand chosen, the app plays the other one for you.
- **Labels:** off, note names, or finger numbers on each note.

<p align="center">
  <img src="media/finger-numbers.gif" width="720" alt="A piece with a finger number on every falling note">
</p>

### Loop, metronome and count-in

- **Loop** repeats the next section, starting half a second before the playhead. It stays inside the current lesson.
- **Missed a phrase?** Choose **More > Retry 8s** or press **L** to repeat up to eight seconds around the note you just reached. Near the start, the loop includes the opening bars. If you were paused, press Play when ready. Choose **Loop** to stop repeating. A retried run counts as partial practice. Retry is unavailable during guided practice, games, exams and exercises.
- **Speed** works with the keyboard. In a narrow window, focus the speed button and press Space or Enter. Use the up and down arrows to move, Enter to choose or Escape to close the list and stay in the song.
- **Click:** a metronome over the song.
- **Count-in:** clicks before the song starts.

### The octave buttons

Move the keyboard's octave with the **−** and **+** buttons in the player, or with the **Z** and **X** keys. The app sets the keyboard's octave so its 24 keys play exactly the notes the song's window lights.

### Views

There are four note views, plus a sheet view:

- **Cascade**
- **Rainbow**
- **Colornote**
- **Classic**
- **Sheet only:** sheet music fills the stage. It is available for songs that have a score.

You can change the view in the middle of a song.

<p align="center">
  <img src="media/four-views.gif" width="720" alt="Switching between the four note views while a song plays">
</p>

<p align="center">
  <img src="media/sheet-only.gif" width="720" alt="The Sheet only view: notes on a staff scroll past a glowing line while the song waits for each one">
</p>

> Note: sheet music comes from a song's MusicXML. MIDI files and recordings do not show a score.

### Guided practice

Open a song and select **Guided practice**, the button below the keyboard.

1. Choose the hands you want to work on.
2. Start with Wait mode.
3. Play the phrases; when they are ready, the same phrases come back at faster steps.
4. Keylight brings back the bars you got wrong.

### After a song

The result shows your accuracy, timing, up to three stars and your longest streak, with the next step on the button. Your progress is still saved on the older five-star scale, so nothing is lost: a saved 4 or 5 shows as three stars, 2 or 3 as two, and 1 as one.

### Instruments and expression

Pick an instrument from the drop-down in the toolbar: grand piano, a sampled concert grand, electric pianos, organ, harpsichord, marimba, nylon guitar, flute, cello, strings, bass, lead and pads.

Expression lives in **Settings** > **Keyboard lights** > **Pitch bend & pressure**:

- Wiggle a key to bend the pitch.
- Press into a held key to swell sustained sounds.

## Adding your own songs

### Add a file

1. Open **Search** and choose **Add a song**.
2. Or drop a file anywhere on the window.

<p align="center">
  <img src="media/add-a-song.jpg" width="720" alt="The Add a song sheet: drop a song or choose a file, record with the microphone, and the options to simplify to melody and bass and to find cover art and lyrics">
</p>

Your songs appear in the library marked YOURS. Hover a tile to remove one.

> Note: YouTube and Spotify links are not supported. Import a file you have.

### Recordings

MP3, M4A, WAV, FLAC, AAC, OGG and AIFF files, up to 20 minutes, are turned into notes.

- Keylight listens to the recording and writes the notes, on your computer.
- The file is never uploaded.
- It works best with piano or solo recordings.
- **Simplify to melody + bass** keeps the top line and a bass line, for an easier version on 24 keys.
- The original recording plays along in sync, and keeps its pitch at 0.5x and 0.75x.

### MIDI and MusicXML

- MIDI (`.mid`, `.midi`) and MusicXML (`.xml`, `.musicxml`, `.mxl`) files are read as written.
- Sheet music is shown for MusicXML songs only.

### Covers and lyrics

Title, artist and cover come from the file.

- On Mac and Windows, **Find cover art and lyrics online** can look them up. It sends only the title, artist and length.
- Drop a `.lrc` file onto an open song to add lyrics.

> Note: the online lookup is the only part of the desktop app that goes online, and it only happens while you import, only with the option switched on. See [PRIVACY.md](PRIVACY.md).

### Correct the notes

**Correct notes** opens an editor for pitch, time, length, hand, finger and tempo, with Add, Remove and Undo. Editing a built-in song makes your own copy instead of changing the original.

## Course

The course takes you from finding middle C upward.

- 12 levels and 94 short lessons.
- Each level ends with an exam.
- **Guided** order asks before you jump ahead; **Open** order lets you go anywhere. Nothing is locked.
- There is a placement test and a skip level for people who already play.

> Note: a lesson counts as done when its exercises reach their bar. If you are new, lesson 1 of level 1 is the place to start.

## Practice tab

The Practice tab trains the skills a piece needs.

- **Ear training**, **Rhythm**, **Sight-reading** and **Play it back**: five difficulty levels each, and your best result is kept.
- **Scales & chords** in any key.
- **Games** for finding keys and reading notes.
- A **metronome**.
- The **Playground**: free play with any sound, and a scale lit on the keys.

<p align="center">
  <img src="media/screen-practice.jpg" width="720" alt="The Practice tab with exercises as cards">
</p>

Practice counts toward your daily goal and your streak. The daily goal is set in Settings and can be 5 to 30 minutes.

## Jam

Jam is a small loop-based studio inside Keylight.

1. Pick a track: drums, bass, chords or lead. Each has four loop slots.
2. Record a loop; it starts and ends on the bar.
3. Build the session up, layer by layer.

The controls include the drum step grid, tempo, swing, a metronome, delay and reverb, scale lock and snap to scale. When the groove is ready, **export the session as a MIDI file**.

## Recording your playing

**Settings** > **Sound** > **Record my takes** records the falling notes, the keyboard and the app's sound as a video.

- Mac: takes are saved in **Movies** > **Keylight**.
- Windows: takes are saved in **Videos** > **Keylight**.
- A take stops by itself after 15 minutes.

## Camera coach (Experimental)

The camera coach watches your hands over the keys and shows which finger is over which key.

1. Open **Settings** > **Hand tracking** > **Start camera**.
2. Then **Find the keys** on a Mac, or **Click the end keys**.
3. Numbered finger badges appear over the keys: 1 thumb to 5 little finger, blue for the left hand and orange for the right.

Advisory finger coaching compares your fingering with the suggested one. It never changes your score.

> Note: it runs on your computer, and no video leaves it. The camera is only asked for when you press **Start camera**, and you can say no and use everything else.

> Note: it needs the whole keyboard in view. A phone on a stand above the keys works best; a laptop camera works poorly.

Its limits, honestly: it cannot tell hovering from pressing, and accuracy drops at steep angles.

## Airwave gestures (Experimental)

Keylight can use the Airwave's hand-gesture MIDI (raise, tilt, grasp) to shape the sound. Turn it on in **Settings** > **External instruments & gestures**.

On Apple silicon Macs, **Airwave sensor** in Settings uses a bundled helper and
ROLI Airwave Control for experimental fingertip tracking. Follow the
[Airwave test steps](AIRWAVE-TESTER-STEPS.md) to check alignment before using
finger coaching. A stable connection alone cannot confirm correct key positions.

## Support my device

If your keyboard is missing, unlit or only half working, **Settings** > **Support my device** helps get it supported. Five steps: **Detect**, **Test**, **About you**, **Review**, **Send**.

It builds a plain-text report: the MIDI ports, how the keyboard identifies itself, a 10-second key test (statistics only) and an optional lights check.

> Note: nothing is sent automatically. You read the report first, then you copy it, save it, or open a pre-filled GitHub issue.

Never included in the report: serial numbers, file paths, user names, song titles, recordings, progress, or the notes you played.

## Backups

Go to **Settings** > **Data and backup** > **Back up songs and progress**.
Keep the `.keylightbackup` file outside Keylight. Before changing devices or
leaving the beta, check that the backup includes recordings. If the app says
they were left out, save those separately before removing anything.

Automatic backups stay on this device. They omit recordings.

## Troubleshooting

### The keys do not light up on a Mac

Keylight controls the lights directly over MIDI. Close other music software
using the keyboard. If you have an older blocksd service running, quit it.
Reconnect the keyboard and run **Test lights** in Settings. For an experimental
PartyKeys Bluetooth connection, see the [connection guide](https://keylightpiano.app/guide#partykeys-bluetooth).

### The keys do not light up on Windows

1. Close any other app using the keyboard. Windows can limit a MIDI port to one app at a time.
2. Connect the keyboard by USB and switch it on.
3. Choose the correct keyboard in Settings, then run **Test lights**.

Compatible 24-key models support direct colour control. Other supported keyboards
use note messages and may show a smaller set of colours.

### Keylight does not see the keyboard

1. Open **Settings** > **Keyboard**.
2. Choose your keyboard by name. **Automatic** asks you to when it finds several inputs that do not say what they are.
3. If the keyboard is unplugged, Keylight shows it as "(not connected)" rather than switching to another input.

> Note: without ROLI's software, Windows' USB MIDI 2.0 driver calls the keyboard "USBMidi2-ACX". A port with that name only gets the key lights once you choose it by name, because any other device with that name would play them as music.

For a 49-key ROLI Piano, a port named "ROLI Piano" is recognised. Otherwise press the two end keys during the setup (**Settings** > **Run setup again**), or use **Settings** > **Number of keys** to set it yourself.

### The octave does not match the song

The app sets the keyboard's octave so its keys play the notes the song's window lights, and it recalibrates when it hears notes outside the expected range. If the screen and the keys disagree:

- Use the keyboard's own **−** and **+** buttons, or the **Octave −** / **Octave +** buttons at the top right of the player, or the **Z** and **X** keys.
- On the 49-key ROLI Piano, Keylight cannot move the keyboard's octave or ask where it is. The screen shows where the keys last were and tells you when notes sit beyond them; **−** and **+** in the player line the screen up with your keys.

### Windows will not open the app

Keylight is not code-signed, so Windows may say "Windows protected your PC".

1. Click **More info**, then **Run anyway**.
2. If you extracted a ZIP, you can avoid the warning next time: right-click the zip, **Properties**, tick **Unblock**, click **OK**, then extract it.

> Note: Windows 11 with Smart App Control switched on may block unsigned apps like Keylight without offering **Run anyway**.

### Where my progress and the log are

- **Mac:** `~/Library/Application Support/lumi-app/`. Takes are in **Movies** > **Keylight**.
- **Windows:** `%APPDATA%\lumi-app\`. Takes are in **Videos** > **Keylight**.

Progress lives there, so updating the app keeps your stars. If something goes wrong, attach `app.log` from that folder to your report.

### The camera does not show my fingers

The camera permission is only asked when you start hand tracking.

1. Check that the whole keyboard is in view.
2. A phone on a stand above the keys works best; a laptop camera works poorly.
3. On a Mac, press **Find the keys** so Keylight learns where the keys are on the picture.

### Other problems

Choose **Report a bug** in Settings or use the [website form](https://keylightpiano.app/report).
Describe what went wrong and what you expected. You can review the report, copy it
or open a draft in your email app. Send it when ready. For public discussion,
[join the Keylight Discord](https://keylightpiano.app/community).

## Supporting the project

Keylight for desktop is free, and no features are locked. If you like it you can leave a tip at [https://ko-fi.com/scizers](https://ko-fi.com/scizers).

It is an unofficial community project, not affiliated with or endorsed by ROLI.
