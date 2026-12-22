# LUMI firmware 1.3.2 probe findings

## Hardware observed

- Two LUMI/Piano M 24-key blocks, both reporting firmware `1.3.2`.
- Standalone topology indices were `22` and `38`.
- Joined topology reported link `[22, 7, 38, 0]`.
- Both blocks returned octave `0` and transpose `0` in config reads.

## Tests completed

- Each block passed the standalone RGB renderer handshake and frame ACK test.
- The upper 12-key range on a standalone block lit the test chord.
- With both blocks joined, both accepted the temporary renderer.
- The paired sweep completed with both API sessions active. It sent all 12 chromatic roots as major and minor triads to both blocks; all 24 frame updates per block were acknowledged (48 total).
- The simultaneous paired sweep kept the two keyboards in sync. Running separate sequential block sweeps had caused the first block to return to its normal lighting while the second was tested.
- No configuration writes were sent. The renderer was temporary and the probe ends API mode on exit.

## Reproduce the paired sweep

Install the pinned `python-rtmidi` dependency described in `native/blocksd/requirements.lock`, then list ports and use the matching MIDI input/output indices:

```bash
.venv-probe/bin/python tools/probe_firmware.py --list
.venv-probe/bin/python tools/probe_firmware.py --input 1 --output 1 --timeout 20 --verbose --rgb-pair-sweep --rgb-seconds 0.5
```

The pair sweep is explicitly opt-in and only runs when it sees exactly two linked LUMI blocks, supported firmware on both, and octave/transpose read replies from both. It keeps both API sessions open and sends each chord frame to both blocks before waiting for ACKs. Each chord is shown for 0.5 seconds with the command above.

For read-only topology/config discovery, omit the RGB options. For one standalone LUMI, `--rgb-test` runs the lower-range chord and `--rgb-test --rgb-octave-up` runs the upper-range chord.
