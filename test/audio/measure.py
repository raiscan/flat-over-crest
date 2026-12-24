"""Silent mix and loop checks for the 48 kHz browser capture."""
from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path("cache/audio")
ASSETS = Path("assets/audio")
RATE = 48000
LOOPS = ("gravel", "mud", "tarmac", "spray", "snow", "grass", "squeal",
         "glen", "jarvi", "fjell", "col", "terra", "crowd", "rain", "menu")
CALLS = ((6.7, 8.4), (10.08, 12.4), (17.2, 19), (19.32, 21.3),
         (25.2, 27.9), (33.68, 36.1), (41.35, 43.4), (51.25, 53.8))


def db(value):
    return 20 * np.log10(max(1e-12, value))


def rms(samples):
    return np.sqrt(np.mean(np.square(samples, dtype=np.float64)))


def decode(name, sample_rate=RATE):
    proc = subprocess.run([
        "ffmpeg", "-v", "error", "-i", str(ASSETS / f"{name}.mp3"), "-ac", "2",
        "-ar", str(sample_rate), "-f", "f32le", "pipe:1",
    ], check=True, capture_output=True)
    return np.frombuffer(proc.stdout, np.float32).reshape(-1, 2)


def loop_metrics(name, signal):
    seam = np.abs(signal[0] - signal[-1]).max()
    ordinary = np.quantile(np.abs(np.diff(signal, axis=0)), 0.99)
    print(f"{name:12} seam {db(seam):6.1f} dBFS / p99 internal {db(ordinary):6.1f} dBFS")
    if seam > max(ordinary * 2, 0.01):
        raise ValueError(f"Loop discontinuity: {name}")


def verify_mix():
    full = np.fromfile(ROOT / "demo.f32", np.float32).reshape(-1, 2)
    bare = np.fromfile(ROOT / "world.f32", np.float32).reshape(-1, 2)
    assert len(full) == len(bare) == 60 * RATE
    assert np.isfinite(full).all()
    peak = np.max(np.abs(full))
    dc = np.mean(full, axis=0)
    print(f"60.000 s, peak {db(peak):.1f} dBFS, RMS {db(rms(full)):.1f} dBFS, DC {dc}")
    assert peak < 0.98 and np.abs(dc).max() < 0.005
    print(f"Demo largest sample step {db(np.abs(np.diff(full, axis=0)).max()):.1f} dBFS")
    band = butter(4, [400, 4400], btype="bandpass", fs=RATE, output="sos")
    full_band = sosfilt(band, full.mean(axis=1))
    bare_band = sosfilt(band, bare.mean(axis=1))
    print("Estimated speech above ducked world in 400–4400 Hz")
    for start, end in CALLS:
        window = slice(round(start * RATE), round(end * RATE))
        mixed = full_band[window]
        world = bare_band[window]
        scale = np.clip(np.dot(mixed, world) / np.dot(world, world), 0.52, 0.97)
        remains = mixed - world * scale
        relative = db(rms(remains) / (rms(world) * scale))
        print(f"  {start:5.2f}–{end:5.2f}: {relative:+.1f} dB")
    print("Decoded loop boundary steps")
    for name in LOOPS:
        loop_metrics(name, decode(name))
    fallback = decode("engine-vesper", 32000)
    for i in range(16):
        loop_metrics(f"engine {i + 1:02}", fallback[i * 34560 + 1536:i * 34560 + 1536 + 31104])


def verify_engine_orders():
    data = np.fromfile(ROOT / "engine-spectrum.f32", np.float32)
    print("Unequal-header crank order and four-cylinder firing order")
    for rpm, segment in zip((1200, 3000, 5000, 7600), data.reshape(-1, RATE)):
        spectrum = np.abs(np.fft.rfft(segment * np.hanning(len(segment))))
        crank = rpm / 60
        firing = rpm / 30
        first = np.max(spectrum[round(crank) - 2:round(crank) + 3])
        second = np.max(spectrum[round(firing) - 2:round(firing) + 3])
        print(f"  {rpm:4} rpm: {crank:5.1f} / {firing:5.1f} Hz; E1 vs E2 {db(first / second):+.1f} dB")
        assert first > 0.02 and second > 0.02


if __name__ == "__main__":
    verify_mix()
    verify_engine_orders()
