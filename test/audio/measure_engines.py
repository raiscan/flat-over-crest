"""Compare the browser captures and assemble the four-car demonstration."""
import argparse
from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import welch

from measure import decode, loop_metrics

RATE = 48000
PULL = 4.4
CARS = ("vesper", "tarn", "trophee", "dorata")
STRIDE = 34560   # 1.08 s at the fallback bank's 32 kHz
LEAD = 1536      # 0.048 s at 32 kHz
LOOP = 31104     # 27 MP3 frames at 32 kHz


def read_capture(path, car, bank):
    take = np.fromfile(path / f"engine-{car}-{bank}.f32", np.float32).reshape(-1, 2)
    assert len(take) == round(RATE * PULL * 2)
    assert np.isfinite(take).all() and np.max(np.abs(take)) < 0.98
    return take


def spectrum(take, start, stop):
    samples = take[round(start * RATE):round(stop * RATE)].mean(axis=1)
    hz, p = welch(samples, RATE, nperseg=4096, noverlap=2048)
    return hz, p


def band_rms(hz, p, low, high):
    return np.sqrt(np.sum(p[(hz >= low) & (hz < high)]) * (hz[1] - hz[0]))


def db(rms):
    return 20 * np.log10(max(rms, 1e-10))


def measure(take, start):
    hz, p = spectrum(take, start + 0.43, start + 1.05)
    mask = (hz >= 65) & (hz <= 6500)
    centroid = np.dot(hz[mask], p[mask]) / np.sum(p[mask])
    body = band_rms(hz, p, 65, 260)
    edge = band_rms(hz, p, 1200, 6500)
    hz, p = spectrum(take, start + 2.65, start + 2.93)
    release = band_rms(hz, p, 1200, 6500)
    return f"{centroid:4.0f} Hz, bass {db(body):5.1f}, edge {db(edge):5.1f}, lift edge {db(release):5.1f} dBFS"


def join(paths):
    spacing = np.zeros((round(0.15 * RATE), 2), dtype=np.float32)
    parts = []
    for car in CARS:
        take = read_capture(paths, car, "live")
        for start in (0, round(PULL * RATE)):
            section = take[start:start + round(PULL * RATE)].copy()
            n = round(0.05 * RATE)
            ramp = np.sin(np.linspace(0, np.pi / 2, n, dtype=np.float32)) ** 2
            section[:n] *= ramp[:, None]
            section[-n:] *= ramp[::-1, None]
            if parts:
                parts.append(spacing)
            parts.append(section)
    return np.concatenate(parts)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("work", type=Path)
    args = parser.parse_args()
    for bank in ("live", "sampled"):
        print(bank)
        for car in CARS:
            take = read_capture(args.work, car, bank)
            print(f"  {car:8} exterior {measure(take, 0)}")
            print(f"           cockpit  {measure(take, PULL)}")
    for car in CARS:
        samples = decode("engine-" + car, 32000)
        for i in range(16):
            loop_metrics(f"{car} {i + 1:02}", samples[i * STRIDE + LEAD:i * STRIDE + LEAD + LOOP])
    demo = join(args.work)
    print(f"Demo duration {len(demo) / RATE:.3f} s")
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2",
        "-i", "pipe:0", "-codec:a", "libmp3lame", "-b:a", "160k",
        str(args.work / "demo_engines.mp3"),
    ], input=demo.tobytes(), check=True)


if __name__ == "__main__":
    main()
