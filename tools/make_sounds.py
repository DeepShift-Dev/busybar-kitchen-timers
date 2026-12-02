#!/usr/bin/env python3
"""
Makes Kitchen Timers' sounds: every .snd under src/sounds.

    python3 tools/make_sounds.py

A .snd file is plain sound samples with no header: 16-bit, little-endian, one channel, 44100 a second (what the BUSY
Bar firmware's own converter, scripts/audio.py, writes). The sounds are computed outright, so nothing else is needed.

ring is the alarm: two strikes of a small kitchen bell, played on every beat of the alarm (2.4 s) until Start/Pause.
A bell's ring has partials that are not whole multiples of its note, which is what makes it a bell and not a beep.
start and pause are two short notes, up and down; reset two low knocks, as loud as start and pause, for the end of
a hold that clears a timer. Those three are cues, about -12 dBFS over their loudest 100 ms; the bell,
the alarm, about the same. nope is a soft low note for the wheel at a time's limit, about -21 dBFS: it comes with a
1 px nudge of the digits, so it only needs to be heard close by.
"""

import math
import struct
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "src/sounds"

# A small bell's partials, as multiples of its note, and how loud and how long each rings.
BELL = ((1.0, 1.0, 1.0), (2.76, 0.5, 0.6), (5.4, 0.25, 0.35), (8.9, 0.12, 0.2))


def bell(hz, seconds, volume=0.7):
    """A struck bell: every partial starts at once and dies away at its own speed."""
    count = int(RATE * seconds)
    attack = int(RATE * 0.002)
    total = sum(level for _, level, _ in BELL)
    samples = []
    for i in range(count):
        t = i / RATE
        wave = sum(level * math.exp(-t / (seconds * life / 3)) * math.sin(2 * math.pi * hz * ratio * t) for ratio, level, life in BELL)
        samples.append(volume * min(1.0, i / attack) * wave / total)
    return samples


def tone(hz, seconds, volume=0.5):
    """A short tone with a soft start and end, and a little of its octave so a small speaker carries it."""
    count = int(RATE * seconds)
    fade_in, fade_out = int(RATE * 0.004), int(RATE * 0.03)
    samples = []
    for i in range(count):
        envelope = min(1.0, i / fade_in, (count - i) / fade_out)
        wave = math.sin(2 * math.pi * hz * i / RATE) + 0.25 * math.sin(4 * math.pi * hz * i / RATE)
        samples.append(volume * envelope * wave / 1.25)
    return samples


def knock(hz, seconds, volume=0.5):
    """A short low thud that dies away within its length, with a 5 ms fade at the end so it stops without a click."""
    count = int(RATE * seconds)
    fade_out = int(RATE * 0.005)
    return [volume * min(1.0, (count - i) / fade_out) * math.exp(-3 * i / count) * math.sin(2 * math.pi * hz * i / RATE) for i in range(count)]


def at(parts):
    """Lays sounds on a timeline: parts are (start in seconds, samples)."""
    length = max(int(RATE * start) + len(samples) for start, samples in parts)
    out = [0.0] * length
    for start, samples in parts:
        offset = int(RATE * start)
        for i, value in enumerate(samples):
            out[offset + i] += value
    return out


SOUNDS = {
    "ring": at([(0, bell(1760.0, 0.6)), (0.32, bell(1760.0, 0.98))]),
    "start": at([(0, tone(784.0, 0.08)), (0.09, tone(1046.5, 0.09))]),
    "pause": at([(0, tone(1046.5, 0.08)), (0.09, tone(784.0, 0.09))]),
    "reset": at([(0, knock(330.0, 0.1, 0.75)), (0.11, knock(247.0, 0.11, 0.75))]),
    "nope": tone(196.0, 0.14, 0.15),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, samples in SOUNDS.items():
        data = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, value)) * 32767)) for value in samples)
        (OUT / f"{name}.snd").write_bytes(data)
        print(f"  src/sounds/{name}.snd: {len(samples) / RATE * 1000:.0f} ms, {len(data)} bytes")


if __name__ == "__main__":
    main()
