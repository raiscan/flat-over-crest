"""Cut the original Sound takes into loop beds and one-shot MP3 sprites."""
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt
from soundfile import read, write

CACHE = Path("cache/audio")
ASSETS = Path("assets/audio")
BEDS = {
    "road": {
        "gravel": (0.55, 4.8), "mud": (6.16, 10.8), "tarmac": (12.22, 16.8),
        "spray": (18.22, 22.8), "snow": (24.18, 28.8), "grass": (30.14, 33.8),
        "squeal": (35.15, 38.75),
    },
    "places": {
        "glen": (0.42, 6.9), "jarvi": (8.2, 14.8), "fjell": (16.23, 22.8),
        "col": (24.2, 30.9), "terra": (32.2, 38.7), "crowd": (40.18, 46.8),
        "rain": (48.15, 53.9),
    },
}
EVENTS = (
    "stone", "land", "splash", "backfire", "flutter", "shift", "tree",
    "barrier", "rock", "bush", "post", "bale", "scrape", "ratchet", "starter",
)
UI = ("move", "select", "back", "count", "go", "split", "medal", "finish",
      "penalty", "record", "shutter")


def load(name):
    data, rate = read(CACHE / f"{name}.wav", always_2d=True)
    return data, rate


def section(data, rate, start, end):
    return data[round(rate * start):round(rate * end)].copy()


def normalize(data, target, peak=0.88):
    rms = np.sqrt(np.mean(data ** 2))
    return data * min(target / max(rms, 1e-8), peak / max(np.abs(data).max(), 1e-8))


def highpass(data, rate, cutoff):
    return sosfilt(butter(2, cutoff, btype="highpass", fs=rate, output="sos"), data, axis=0)


def make_loop(data, rate, start, end, overlap):
    # Copy the pre-roll into the loop tail so the final sample naturally leads into the head.
    clip = section(data, rate, start, end)
    pre = section(data, rate, start - overlap, start)
    ramp = np.sin(np.linspace(0, np.pi / 2, len(pre)))[:, None] ** 2
    clip[-len(pre):] = clip[-len(pre):] * (1 - ramp) + pre * ramp
    return clip


def encode(name, data, rate, bitrate):
    wav = CACHE / ("pack-" + name + ".wav")
    target = CACHE / ("pack-" + name + ".mp3")
    write(wav, data, rate, subtype="PCM_24")
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-i", str(wav), "-codec:a", "libmp3lame",
        "-b:a", bitrate, str(target),
    ], check=True)
    target.replace(ASSETS / f"{name}.mp3")
    wav.unlink()


def bed_bank():
    for group, beds in BEDS.items():
        data, rate = load(group)
        data = highpass(data, rate, 46 if group == "road" else 75)
        for name, (start, end) in beds.items():
            clip = make_loop(data, rate, start, end, min(0.17, start))
            if group == "road":
                clip = clip.mean(axis=1, keepdims=True)
            encode(name, normalize(clip, 0.16 if group == "road" else 0.12),
                   rate, "64k" if group == "road" else "80k")


def shot_bank(bank, keys, slot, index):
    data, rate = load(bank)
    data = highpass(data.mean(axis=1, keepdims=True), rate, 55)
    gap = np.zeros((round(rate * 0.06), 1))
    parts = [gap]
    position = len(gap)
    for i, key in enumerate(keys):
        # The model sometimes starts the cue just before the requested marker.
        start = max(0, i * slot - 0.11)
        end = min(len(data) / rate, (i + 1) * slot - 0.125)
        clip = section(data, rate, start, end)
        level = np.sqrt(np.convolve(clip[:, 0] ** 2, np.ones(480) / 480, mode="same"))
        active = np.flatnonzero(level > max(0.003, level.max() * 0.055))
        if not active.size:
            raise ValueError(f"Missing {bank}/{key}")
        clip = clip[max(0, active[0] - 180):min(len(clip), active[-1] + 1900)]
        clip = normalize(clip, 0.16 if bank == "events" else 0.12)
        clip[:192] *= np.linspace(0, 1, 192)[:, None]
        clip[-600:] *= np.linspace(1, 0, 600)[:, None]
        index[key] = [bank, round(position / rate, 6), round(len(clip) / rate, 6)]
        parts.extend((clip, gap))
        position += len(clip) + len(gap)
    encode(bank, np.concatenate(parts), rate, "96k")


def main():
    bed_bank()
    sfx = {}
    shot_bank("events", EVENTS, 3, sfx)
    shot_bank("ui", UI, 2, sfx)
    (CACHE / "effects.json").write_text(json.dumps(sfx, separators=(",", ":")) + "\n")
    (CACHE / "effects.json").replace(ASSETS / "effects.json")
    menu, rate = load("menu")
    music = make_loop(menu, rate, 1.4, 63.4, 0.12)
    encode("menu", normalize(music, 0.17), rate, "128k")
    results, rate = load("results")
    cue = section(results, rate, 0, 8.5)
    cue[:240] *= np.linspace(0, 1, 240)[:, None]
    cue[-4800:] *= np.linspace(1, 0, 4800)[:, None]
    encode("results", normalize(cue, 0.17), rate, "112k")


if __name__ == "__main__":
    main()
