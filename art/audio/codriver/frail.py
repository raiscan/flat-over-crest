"""A very old voice: what ninety-three years do to a performance, before it goes over the radio."""
import subprocess

import numpy as np

from ears import RATE
from radio import _band, _follow, crappy


def wander(n, own, slow):
    """a smooth curve between -1 and 1 that never repeats; slow: seconds from one bend to the next"""
    m = int(n / RATE / slow) + 5; return np.interp(np.arange(n) / RATE / slow, np.arange(m) - own.random(), own.uniform(-1, 1, m))


def _tremor(n, much, own):
    """-> (swing between -1 and 1, how deep it is just now): 4.5 to 6.5 a second and never even: it comes, goes and stumbles"""
    beat = np.cumsum(5.5 + 1.0 * wander(n, own, 0.35)) / RATE + own.random(); return beat, np.clip(0.55 + 0.6 * wander(n, own, 0.45), 0.08, 1) * much


def flutter(y, much=1.0, seed=1):
    """the loudness shakes as well. This comes after the radio, whose leveller would iron it out"""
    beat, deep = _tremor(len(y), much, np.random.default_rng(seed)); return y * 10 ** (-(2.0 * deep * (1 + np.sin(2 * np.pi * beat))) / 20)


def size(x, up):
    """a smaller head (up above 1) or a bigger chest (below): the whole voice higher or deeper, in the same time"""
    if abs(up - 1) < 0.001: return x
    y = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-f', 'f32le', '-ar', str(int(RATE * up)), '-ac', '1', '-i', '-', '-af', f'aresample={RATE},atempo={1 / up:.4f}', '-f', 'f32le', '-'], input=np.pad(x, (0, RATE // 20)).astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    y = np.frombuffer(y, np.float32).astype(float); return np.pad(y, (0, max(0, len(x) - len(y))))[:len(x)]


def frail(x, much=1.0, breath=1.0, up=1.05, seed=None):
    """thin, high, shaking, short of breath"""
    own = np.random.default_rng(int(np.abs(x).sum() * 1e4) if seed is None else seed)
    x = size(x, up); n = len(x); t = np.arange(n); beat, deep = _tremor(n, much, own)
    bend = np.cumsum((2 ** (1.3 * deep * np.sin(2 * np.pi * beat) / 12) - 1) + (2 ** (0.25 * much * wander(n, own, 0.11) / 12) - 1)); x = np.interp(t + bend - np.linspace(0, bend[-1], n), t, x)
    x = x - 0.75 * _band(x, 60, 260, 2); e = _follow(x, 6.0, 60.0); air = _band(own.normal(0, 1, n + 2400), 1300, 5200, 2)[2400:]; air /= air.std()
    return x + air * e * 0.10 * breath * (1 + 0.6 * wander(n, own, 0.2))


def onair(x, voice, radio, level, line=False):
    """a voice of voices.py on the radio: bigger or smaller if it has a `size`; an `aged` one trembles before and after the radio, in a call only a quarter as much, or the words are lost"""
    x = size(x, voice.size)
    if not voice.aged: return crappy(x, radio, level).astype(np.float32)
    much, breath, up = voice.aged; seed = len(x); much *= 1.0 if line else 0.25; return flutter(crappy(frail(x, much, breath * (1.0 if line else 0.35), up, seed), radio, level), much, seed).astype(np.float32)
