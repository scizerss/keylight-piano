#!/usr/bin/env python3
"""Read-only ROLI/LUMI probe, with an explicitly opt-in temporary RGB test.

Requires the project's pinned python-rtmidi 1.5.8 (native/blocksd/requirements.lock).
Default mode sends only Universal Device Inquiry, API-mode/topology control and
config-read messages. It retries topology discovery and requests factory config
sync from each discovered block, like GRAB's seaprobe.
--rgb-test temporarily enters API mode and uploads Keylight's RGB renderer; it
does not write device configuration or flash storage, and always sends end-API.
"""
from __future__ import annotations

import argparse
import json
import sys
import queue
import secrets
import threading
import time

try:
    import rtmidi
except ImportError:
    print("python-rtmidi 1.5.8 is required; see native/blocksd/requirements.lock", file=sys.stderr)
    raise SystemExit(2)

PREFIX = [0xF0, 0x00, 0x21, 0x10, 0x77]
IDENTITY_REQUEST = [0xF0, 0x7E, 0x7F, 0x06, 0x01, 0xF7]
# ISC key renderer program from renderer/blocks-leds.js (see LICENSES/blocksd-ISC.txt).
KEY_PROGRAM = [
  0x1a,0x07,0x90,0x00,0x03,0x00,0x00,0x00,0x30,0x00,0x64,0x8c,0x16,0x00,0x8d,0x6f,
  0x28,0x00,0x0b,0xea,0x68,0x00,0x0d,0x64,0x0d,0x24,0x07,0xf6,0xf8,0x0b,0x07,0x8e,
  0x7e,0x0b,0x0c,0x07,0xa3,0x81,0x05,0x00,0x0b,0x10,0x0d,0x18,0x24,0x36,0x03,0x65,
  0x00,0x10,0x0d,0x10,0x22,0x0b,0x18,0x02,0x0d,0x05,0x18,0x03,0x0d,0x0b,0x20,0x40,
  0x0d,0x03,0x2d,0x0d,0x06,0x18,0x04,0x0d,0x05,0x20,0x40,0x0d,0x02,0x2d,0x0d,0x05,
  0x18,0x05,0x40,0x0d,0x03,0x2d,0x0e,0xff,0x00,0x07,0x83,0x3f,0x07,0x0b,0xc2,0x08,
  0x0c,0x20,0x01,0x29,0x00,0x08,0x05,0x00,0x18,0x01,0x0f,0x44,0x45,0x4c,0x42,0x24,
  0x02,0x8e,0x00,0x18,0x02,0x0d,0x02,0x24,0x02,0x8e,0x00,0x0d,0x64,0x0d,0x24,0x07,
  0xf6,0xf8,0x18,0x03,0x0d,0x02,0x0f,0x44,0x45,0x4c,0x42,0x07,0xd2,0xce,0x05,0x03,
]
HEAP_SIZE = 7200


def rle_packet(index, counter, target, expected):
    """Encode one acknowledged heap diff packet, matching blocks-leds.js."""
    regions = []
    at = 0
    while at < len(target):
        skip = target[at] == expected[at]
        end = at + 1
        while end < len(target) and (target[end] == expected[end]) == skip:
            end += 1
        regions.append([skip, at, end - at])
        at = end
    for i in range(len(regions) - 1, 1, -1):
        left, middle, right = regions[i-2:i+1]
        if not left[0] and middle[0] and not right[0] and left[2]+middle[2]+right[2] < 32:
            left[2] += middle[2] + right[2]
            del regions[i-1:i+1]
    if regions and regions[-1][0]:
        regions.pop()
    fields = [(2,7),(counter,16)]
    room = (200-8)*7 - 7 - 16 - 3
    last, result, changed, complete = None, expected.copy(), False, True
    for skip, start, count in regions:
        if skip:
            while count:
                n = min(count,255)
                cost = 11 if n > 15 else 7
                if cost > room:
                    complete = False
                    break
                fields.extend([(3,3),(n,8)] if n > 15 else [(2,3),(n,4)])
                room -= cost
                start += n; count -= n
            if count:
                break
            continue
        end, pos = start + count, start
        while pos < end:
            value = target[pos]
            run = 1
            while pos + run < end and target[pos+run] == value:
                run += 1
            if run >= 3 or end-pos <= 3:
                if run > 15 and room >= 19:
                    n = min(run,255); fields.extend([(7,3),(n,8),(value,8)]); room -= 19
                elif value == last and room >= 7:
                    n = min(run,15); fields.extend([(6,3),(n,4)]); room -= 7
                elif room >= 15:
                    n = min(run,15); fields.extend([(5,3),(n,4),(value,8)]); room -= 15
                else:
                    break
            else:
                seq = pos + 1
                while seq < end:
                    if seq+2 < end and target[seq] == target[seq+1] == target[seq+2]:
                        break
                    seq += 1
                n = min(seq-pos, max(0,(room-3)//9))
                if not n:
                    break
                fields.append((4,3))
                for j in range(n): fields.extend([(target[pos+j],8),(int(j+1<n),1)])
                room -= 3+n*9
            last = target[pos+n-1]
            for j in range(pos,pos+n):
                changed |= expected[j] != target[j]
                result[j] = target[j]
            pos += n
        if pos < end:
            complete = False
            break
    if not changed:
        return None
    fields.append((int(complete),3))
    return frame(index, pack(fields)), result, complete


def rgb_test(midi_out, index, incoming, seconds=2.0, octave_up=False,
             renderer_only=False, chord_sweep=False, keep_api=False):
    """Upload the temporary test renderer, display RGB, then leave API mode."""
    send = midi_out.send_message
    deadline = time.monotonic() + 8.0
    send(device_request(0, index))
    try:
        # API entry must ACK before heap writes; timeout always falls through cleanup.
        first_ack = None
        while time.monotonic() < deadline and first_ack is None:
            kind, value, _index = incoming.get(timeout=max(0.01, min(0.2, deadline-time.monotonic())))
            if kind == 'ack': first_ack = value
        if first_ack is None:
            return {"rendererReady": False, "reason": "no API-mode acknowledgement"}

        target = bytearray(HEAP_SIZE)
        target[:len(KEY_PROGRAM)] = bytes(KEY_PROGRAM)
        confirmed = None
        pending = []
        counter = (first_ack + 1) & 0x3ff
        challenge = [0x424c4544, 2, secrets.randbelow(0x7ffffffe)+1]
        last_query = 0.0
        ready = False
        deadline = time.monotonic() + 6.0
        next_tick = 0.0
        while time.monotonic() < deadline and not ready:
            now = time.monotonic()
            while True:
                try: kind, value, _index = incoming.get_nowait()
                except queue.Empty: break
                if kind == 'ack':
                    matched = next((j for j,p in enumerate(pending) if p[0] == value), None)
                    if matched is not None:
                        confirmed = pending[matched][1]
                        del pending[:matched+1]
                elif kind == 'event' and value == challenge and last_query:
                    ready = True
            if now >= next_tick:
                next_tick = now + 0.033
                expected = pending[-1][1] if pending else (bytearray((b ^ 0xff) for b in target) if confirmed is None else confirmed)
                if pending and now-pending[0][2] >= 0.25:
                    p = pending[0]; send(p[3]); p[2] = now
                elif not pending:
                    encoded = rle_packet(index, counter, target, expected)
                    if encoded:
                        packet, result, _complete = encoded
                        pending.append([counter,result,now,packet]); counter=(counter+1)&0x3ff; send(packet)
                    elif confirmed is not None and target == confirmed:
                        if now-last_query >= 0.25:
                            send(frame(index, pack([(3,7),(challenge[0],32),(challenge[1],32),(challenge[2],32)])))
                            last_query = now
                # Poll keepalive while the temporary session owns the block.
                if int(now*2) != int((now-0.033)*2): send(device_request(3,index))
            time.sleep(0.002)
        if not ready:
            return {"rendererReady": False, "reason": "program upload or renderer handshake timed out"}

        if renderer_only:
            result = {"rendererReady": True, "rgbFrameAcked": None,
                      "displaySeconds": 0, "range": "renderer uploaded; no colored frame sent"}
            if keep_api:
                result["_session"] = {"index": index, "target": target,
                                      "confirmed": confirmed, "counter": counter}
            return result

        if chord_sweep:
            chord_specs = [(root, quality) for root in range(12) for quality in ("major", "minor")]
        else:
            base = 12 if octave_up else 0
            chord_specs = [(base, "major")]

        chord_count = 0
        for root, quality in chord_specs:
            # Three colored chord tones; roots C through B fit in each 24-key block.
            third = 4 if quality == "major" else 3
            pixels = bytearray(48)
            for key, color in ((root,(255,40,20)), (root+third,(20,255,40)), (root+7,(30,80,255))):
                red,green,blue = color
                rgb565 = (red >> 3) | ((green >> 2) << 5) | ((blue >> 3) << 11)
                pixels[2*key:2*key+2] = rgb565.to_bytes(2,'little')
            target[len(KEY_PROGRAM):len(KEY_PROGRAM)+48] = pixels
            deadline = time.monotonic() + 6.0
            while time.monotonic() < deadline and (pending or confirmed is None or target != confirmed):
                now = time.monotonic()
                try:
                    while True:
                        kind,value,_index=incoming.get_nowait()
                        if kind=='ack':
                            matched=next((j for j,p in enumerate(pending) if p[0]==value),None)
                            if matched is not None:
                                confirmed=pending[matched][1]; del pending[:matched+1]
                except queue.Empty: pass
                if pending and now-pending[0][2] >= 0.25:
                    pending[0][2] = now
                    send(pending[0][3])
                elif not pending:
                    expected=confirmed if confirmed is not None else bytearray(len(target))
                    encoded=rle_packet(index,counter,target,expected)
                    if encoded:
                        packet,result,_=encoded; pending.append([counter,result,now,packet]);counter=(counter+1)&0x3ff;send(packet)
                time.sleep(0.01)
            if pending or target != confirmed:
                return {"rendererReady": True, "rgbFrameAcked": False,
                        "chordsAcked": chord_count, "failedChord": {"root": root, "quality": quality}}
            chord_count += 1
            until = time.monotonic() + seconds
            while time.monotonic() < until:
                send(device_request(3,index))
                time.sleep(min(0.4,max(0,until-time.monotonic())))
        return {"rendererReady": True, "rgbFrameAcked": True,
                "displaySeconds": seconds, "colors": "red, green, blue chord",
                "range": ("12 chromatic roots, major and minor triads" if chord_sweep else
                          "upper 12 keys (one octave above baseline)" if octave_up else "lower 12 keys"),
                "chordsAcked": chord_count}
    finally:
        if not keep_api:
            send(device_request(2, index))


def pair_chord_sweep(midi_out, incoming, sessions, seconds):
    """Send each chord frame to both already active blocks before waiting for ACKs."""
    chord_count = 0
    colors = ((255,40,20), (20,255,40), (30,80,255))
    for root in range(12):
        for quality, third in (("major", 4), ("minor", 3)):
            pixels = bytearray(48)
            for key, color in ((root, colors[0]), (root+third, colors[1]), (root+7, colors[2])):
                red,green,blue = color
                rgb565 = (red >> 3) | ((green >> 2) << 5) | ((blue >> 3) << 11)
                pixels[2*key:2*key+2] = rgb565.to_bytes(2, "little")

            pending = {}
            for session in sessions:
                session["target"][len(KEY_PROGRAM):len(KEY_PROGRAM)+48] = pixels
                encoded = rle_packet(session["index"], session["counter"],
                                     session["target"], session["confirmed"])
                if encoded is None:
                    continue
                packet, result, _complete = encoded
                counter = session["counter"]
                session["counter"] = (counter + 1) & 0x3ff
                pending[session["index"]] = [counter, result, packet, time.monotonic()]
                midi_out.send_message(packet)

            deadline = time.monotonic() + 6.0
            while pending and time.monotonic() < deadline:
                try:
                    kind, value, index = incoming.get(timeout=0.03)
                except queue.Empty:
                    kind = None
                if kind == "ack" and index in pending and pending[index][0] == value:
                    session = next(s for s in sessions if s["index"] == index)
                    session["confirmed"] = pending.pop(index)[1]
                now = time.monotonic()
                for index, item in list(pending.items()):
                    if now - item[3] >= 0.25:
                        midi_out.send_message(item[2])
                        item[3] = now
            if pending:
                return {"rgbFrameAcked": False, "chordsAcked": chord_count,
                        "failedChord": {"root": root, "quality": quality},
                        "unacknowledgedBlocks": sorted(pending)}
            chord_count += 1
            until = time.monotonic() + seconds
            while time.monotonic() < until:
                for session in sessions:
                    midi_out.send_message(device_request(3, session["index"]))
                time.sleep(min(0.25, max(0, until - time.monotonic())))
    return {"rgbFrameAcked": True, "chordsAcked": chord_count,
            "range": "12 chromatic roots, major and minor triads, sent to both blocks"}


def pack(fields):
    bits = count = 0
    for value, width in fields:
        bits |= (value & ((1 << width) - 1)) << count
        count += width
    out = []
    while count > 0:
        out.append(bits & 0x7F)
        bits >>= 7
        count -= 7
    return out


def frame(index, body):
    check = len(body) & 0xFF
    for byte in body:
        check = (check * 3 + byte) & 0xFF
    return PREFIX + [index & 0x3F] + body + [check & 0x7F, 0xF7]


def device_request(command, index=0):
    return frame(index, pack([(1, 7), (command, 9)]))


def config_request(index, items=(4, 5)):
    fields = []
    for item in items:
        fields += [(0x10, 7), (1, 4), (0, 32), (item, 8)]
    return frame(index, pack(fields))


def factory_config_sync(index):
    # MessageFromHost::configMessage + ConfigCommands::requestFactorySync.
    return frame(index, pack([(0x10, 7), (2, 4)]))


class Bits:
    def __init__(self, data):
        self.data = data
        self.pos = 0

    def read(self, width):
        value = 0
        for bit in range(width):
            at = self.pos + bit
            if at // 7 < len(self.data) and (self.data[at // 7] >> (at % 7)) & 1:
                value |= 1 << bit
        self.pos += width
        return value


def parse_identity(data):
    if len(data) < 15 or data[0] != 0xF0 or data[1] != 0x7E or data[3:5] != [0x06, 0x02]:
        return None
    return {
        "roli": data[5:8] == [0x00, 0x21, 0x10],
        "family": data[8] | data[9] << 7,
        "model": data[10] | data[11] << 7,
        "firmware": ".".join(str(v) for v in data[12:15]),
    }


def parse_blocks(data):
    if len(data) < 8 or data[:5] != PREFIX or data[-1] != 0xF7:
        return None
    raw = data[5]
    body = data[6:-2]
    check = len(body) & 0xFF
    for byte in body:
        check = (check * 3 + byte) & 0xFF
    if not raw & 0x40 or (check & 0x7F) != data[-2]:
        return {"valid": False}
    r = Bits(body)
    if len(body) * 7 < 32:
        return {"valid": False}
    r.read(32)
    result = {"valid": True, "index": raw & 0x3F, "devices": [], "links": [], "versions": {}, "config": [], "events": []}
    while len(body) * 7 - r.pos >= 7:
        kind = r.read(7)
        if kind == 0:
            break
        if kind == 0x02:
            if len(body)*7-r.pos < 10: break
            result["events"].append(("ack", r.read(10)))
        elif kind == 0x28:
            if len(body)*7-r.pos < 96: break
            result["events"].append(("event", [r.read(32),r.read(32),r.read(32)]))
        elif kind in (1, 4):
            if len(body) * 7 - r.pos < 23:
                break
            r.read(8)
            nd, nl = r.read(7), r.read(8)
            if len(body) * 7 - r.pos < nd * 125 + nl * 24:
                break
            for _ in range(nd):
                serial = ''.join(chr(r.read(7)) for _ in range(16)).strip('\0 ')
                result["devices"].append({"serial": serial, "index": r.read(7)})
                r.read(6)
            for _ in range(nl):
                result["links"].append([r.read(7), r.read(5), r.read(7), r.read(5)])
        elif kind in (6, 7):
            if len(body) * 7 - r.pos < 14:
                break
            index, n = r.read(7), r.read(7)
            if len(body) * 7 - r.pos < n * 7:
                break
            value = ''.join(chr(r.read(7)) for _ in range(n))
            if kind == 6:
                result["versions"][index] = value.rstrip("\0 ")
        elif kind == 0x18:
            if len(body) * 7 - r.pos < 4:
                break
            cmd = r.read(4)
            if cmd in (4, 5):
                if len(body) * 7 - r.pos < 104:
                    break
                item = r.read(8)
                value = r.read(32)
                if value >= 2**31:
                    value -= 2**32
                r.read(64)
                result["config"].append({"index": result["index"], "item": item, "value": value})
            elif cmd == 0:
                if len(body) * 7 - r.pos < 40:
                    break
                item, value = r.read(8), r.read(32)
                if value >= 2**31:
                    value -= 2**32
                result["config"].append({"index": result["index"], "item": item, "value": value})
            elif cmd not in (7, 9):
                break
        else:
            # Unknown ROLI message bodies have no common length; stop safely.
            break
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true", help="list MIDI input and output ports")
    parser.add_argument("--input", type=int, help="selected MIDI input port number")
    parser.add_argument("--output", type=int, help="selected MIDI output port number")
    parser.add_argument("--timeout", type=float, default=8.0, help="probe duration in seconds (default: 8)")
    parser.add_argument("--verbose", action="store_true", help="include block serial identifiers in report")
    parser.add_argument("--rgb-test", action="store_true", help="temporarily upload RGB renderer and show a short chord (not read-only)")
    parser.add_argument("--rgb-pair-test", action="store_true", help="explicitly upload renderer to a verified linked LUMI pair and show the chord on the second linked block")
    parser.add_argument("--rgb-pair-sweep", action="store_true", help="show all 12 chromatic major and minor triads on each block in a verified linked pair")
    parser.add_argument("--rgb-octave-up", action="store_true", help="with --rgb-test, light keys 12, 16 and 19 instead of 0, 4 and 7")
    parser.add_argument("--rgb-seconds", type=float, default=2.0, help="seconds to show RGB test (default: 2)")
    args = parser.parse_args()

    midi_in, midi_out = rtmidi.MidiIn(), rtmidi.MidiOut()
    inputs, outputs = midi_in.get_ports(), midi_out.get_ports()
    if args.list:
        print(json.dumps({"inputs": list(enumerate(inputs)), "outputs": list(enumerate(outputs))}, indent=2))
        return 0
    if args.input is None or args.output is None:
        parser.error("select both --input and --output (use --list first)")
    if not (0 <= args.input < len(inputs)) or not (0 <= args.output < len(outputs)):
        parser.error("port index is out of range; run --list")
    if args.timeout < 1 or args.timeout > 60:
        parser.error("--timeout must be between 1 and 60 seconds")
    if args.rgb_seconds < 0.5 or args.rgb_seconds > 10:
        parser.error("--rgb-seconds must be between 0.5 and 10 seconds")
    if sum((args.rgb_test, args.rgb_pair_test, args.rgb_pair_sweep)) > 1:
        parser.error("choose only one RGB test mode")
    if args.rgb_octave_up and not (args.rgb_test or args.rgb_pair_test):
        parser.error("--rgb-octave-up requires an RGB test")

    got = {"identity": None, "topology": None, "versions": {}, "config": {}}
    incoming = queue.Queue()
    api_started = set()
    requested_factory_sync = set()

    def receive(message, _):
        data = list(message[0])
        identity = parse_identity(data)
        if identity:
            got["identity"] = identity
        packet = parse_blocks(data)
        if packet and packet.get("valid"):
            for event in packet["events"]:
                incoming.put((event[0], event[1], packet["index"]))
            if packet["devices"]:
                got["topology"] = {"devices": packet["devices"], "links": packet["links"]}
                for device in packet["devices"]:
                    index = device["index"]
                    if index not in api_started:
                        midi_out.send_message(device_request(2, index))
                        midi_out.send_message(device_request(0, index))
                        api_started.add(index)
                        time.sleep(0.025)
                    if index not in requested_factory_sync:
                        midi_out.send_message(factory_config_sync(index))
                        requested_factory_sync.add(index)
                        # GRAB requests the full factory config on each block;
                        # retain targeted reads as a fallback for octave/transposition.
                        time.sleep(0.025)
                        midi_out.send_message(config_request(index))
            got["versions"].update(packet["versions"])
            for item in packet["config"]:
                got["config"][(item["index"], item["item"])] = item["value"]

    try:
        midi_in.open_port(args.input)
        midi_out.open_port(args.output)
        # RtMidi filters SysEx by default; without this, no identity or Blocks
        # response reaches the callback even when the device replies correctly.
        midi_in.ignore_types(sysex=False)
        midi_in.set_callback(receive)
        midi_out.send_message(IDENTITY_REQUEST)
        # GRAB requests topology, starts API mode for discovered blocks, then
        # retries topology discovery at the library's one-second cadence.
        midi_out.send_message(device_request(1, 0))
        deadline = time.monotonic() + args.timeout
        next_topology = time.monotonic() + 1.0
        while time.monotonic() < deadline:
            time.sleep(min(0.05, max(0.0, deadline - time.monotonic())))
            if time.monotonic() >= next_topology and got["topology"] is None:
                midi_out.send_message(device_request(1, 0))
                next_topology += 1.0
        rgb_result = None
        devices = (got["topology"] or {}).get("devices", [])
        if args.rgb_pair_test or args.rgb_pair_sweep:
            links = (got["topology"] or {}).get("links", [])
            valid_pair = (len(devices) == 2 and len(links) == 1 and
                          {d["index"] for d in devices} == {links[0][0], links[0][2]} and
                          all(d["serial"].upper().startswith("LKB") for d in devices))
            if not valid_pair:
                print(json.dumps({"rgbPairTest": {"attempted": False,
                    "reason": "requires exactly two linked LUMI/Piano M blocks; no renderer commands sent"},
                    "links": links, "blocks": [{"index": d["index"],
                    "firmware": got["versions"].get(d["index"])} for d in devices]}, indent=2))
                return 1
            if any(got["versions"].get(d["index"]) not in ("1.3.2", "1.3.4", "1.3.5") or
                   (d["index"], 4) not in got["config"] or (d["index"], 5) not in got["config"]
                   for d in devices):
                print(json.dumps({"rgbPairTest": {"attempted": False,
                    "reason": "both blocks need an allowed firmware and octave/transpose read replies; no renderer commands sent"},
                    "blocks": [{"index": d["index"], "firmware": got["versions"].get(d["index"]),
                    "octaveRead": got["config"].get((d["index"], 4)),
                    "transposeRead": got["config"].get((d["index"], 5))} for d in devices]}, indent=2))
                return 1
            first_index, target_index = links[0][0], links[0][2]
            pair_result = {"rendererBlocks": [], "chordBlock": target_index}
            if args.rgb_pair_sweep:
                sessions = []
                for index in (first_index, target_index):
                    while not incoming.empty():
                        try: incoming.get_nowait()
                        except queue.Empty: break
                    result = rgb_test(midi_out, index, incoming, args.rgb_seconds,
                                      renderer_only=True, keep_api=True)
                    session = result.pop("_session", None)
                    pair_result["rendererBlocks"].append({"index": index, **result})
                    if session is None:
                        break
                    sessions.append(session)
                if len(sessions) == 2:
                    sweep = pair_chord_sweep(midi_out, incoming, sessions, args.rgb_seconds)
                    pair_result["sweep"] = sweep
                    for block in pair_result["rendererBlocks"]:
                        block["rgbFrameAcked"] = sweep.get("rgbFrameAcked", False)
                        block["chordsAcked"] = sweep.get("chordsAcked", 0)
                for session in sessions:
                    midi_out.send_message(device_request(2, session["index"]))
            else:
                for position, index in enumerate((first_index, target_index)):
                    while not incoming.empty():
                        try: incoming.get_nowait()
                        except queue.Empty: break
                    result = rgb_test(midi_out, index, incoming, args.rgb_seconds,
                                      octave_up=True, renderer_only=(position == 0))
                    pair_result["rendererBlocks"].append({"index": index, **result})
                    if not result.get("rendererReady") or not result.get("rgbFrameAcked"):
                        break
            rgb_result = pair_result
        elif args.rgb_test:
            if len(devices) != 1 or not devices[0]["serial"].upper().startswith("LKB"):
                print(json.dumps({"rgbTest": {"attempted": False,
                    "reason": "requires exactly one standalone LUMI/Piano M block; no renderer commands sent"},
                    "topologyReceived": got["topology"] is not None,
                    "links": (got["topology"] or {}).get("links", []),
                    "blocks": [{"index": d["index"], "model": "LUMI/Piano M 24-key" if d["serial"].upper().startswith("LKB") else "unknown",
                                "firmware": got["versions"].get(d["index"])} for d in devices]}, indent=2))
                return 1
            index = devices[0]["index"]
            firmware = got["versions"].get(index)
            if firmware not in ("1.3.2", "1.3.4", "1.3.5"):
                print(json.dumps({"rgbTest": {"attempted": False,
                    "reason": f"unverified firmware {firmware!r}; no renderer commands sent"},
                    "blocks": [{"index": index, "firmware": firmware}]}, indent=2))
                return 1
            if (index,4) not in got["config"] or (index,5) not in got["config"]:
                print(json.dumps({"rgbTest": {"attempted": False,
                    "reason": "missing octave/transpose read replies; no renderer commands sent"},
                    "blocks": [{"index": index, "firmware": firmware,
                                "octaveRead": got["config"].get((index,4)),
                                "transposeRead": got["config"].get((index,5))}]}, indent=2))
                return 1
            while not incoming.empty():
                try: incoming.get_nowait()
                except queue.Empty: break
            rgb_result = rgb_test(midi_out,index,incoming,args.rgb_seconds,args.rgb_octave_up)
    finally:
        # Close the temporary API session for the master and any discovered blocks.
        if midi_out.is_port_open():
            for index in api_started:
                try:
                    midi_out.send_message(device_request(2, index))
                except Exception:
                    pass
        midi_in.close_port()
        midi_out.close_port()
        midi_in.delete()
        midi_out.delete()

    devices = (got["topology"] or {}).get("devices", [])
    blocks = []
    for d in devices:
        index = d["index"]
        block = {"index": index, "model": "LUMI/Piano M 24-key" if d["serial"].upper().startswith("LKB") else "unknown",
                 "firmware": got["versions"].get(index), "octaveRead": got["config"].get((index, 4)),
                 "transposeRead": got["config"].get((index, 5))}
        if args.verbose:
            block["serial"] = d["serial"]
        blocks.append(block)
    report = {"identity": got["identity"], "topologyReceived": got["topology"] is not None,
              "links": (got["topology"] or {}).get("links", []), "blocks": blocks,
              "readOnly": not (args.rgb_test or args.rgb_pair_test or args.rgb_pair_sweep), "configurationWritesSent": False,
              "temporaryRendererUploaded": bool(args.rgb_test or args.rgb_pair_test or args.rgb_pair_sweep), "rgbTest": rgb_result}
    print(json.dumps(report, indent=2))
    if args.rgb_test and not (rgb_result and rgb_result.get("rendererReady") and rgb_result.get("rgbFrameAcked")):
        return 1
    if args.rgb_pair_test and not (rgb_result and len(rgb_result.get("rendererBlocks", [])) == 2 and
            all(b.get("rendererReady") for b in rgb_result["rendererBlocks"]) and
            rgb_result["rendererBlocks"][1].get("rgbFrameAcked")):
        return 1
    if args.rgb_pair_sweep and not (rgb_result and len(rgb_result.get("rendererBlocks", [])) == 2 and
            all(b.get("rendererReady") and b.get("rgbFrameAcked") for b in rgb_result["rendererBlocks"])):
        return 1
    return 0 if got["identity"] or devices else 1


if __name__ == "__main__":
    raise SystemExit(main())
