"""Listening by machine: cuts a recording into its calls, measures pitch, tempo and tone, and writes down which words a recogniser hears."""
import base64, hashlib, io, json, os, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

from speak import post

RATE = 24000
HOP = RATE // 100


def level(x, hop=HOP): return np.sqrt(np.add.reduceat(x * x, np.arange(0, len(x), hop)) / hop)


def runs(on):
    """[(from, to, value)] of a list of booleans"""
    edges = np.flatnonzero(np.diff(on.astype(int))) + 1; at = [0, *edges, len(on)]
    return [(a, b, bool(on[a])) for a, b in zip(at[:-1], at[1:])]


def cut(x, lengths):
    """[(from, to)] of the calls in a recording, or None when its pauses do not tell them apart. lengths: how long each call should take, roughly:
    where a call has a pause of its own, the shares of the time say which pauses lie between two calls"""
    e = level(x); on = e > max(0.004, np.percentile(e, 98) * 0.035)
    if not on.any(): return None
    quiet = [(a, b) for a, b, v in runs(on) if not v and a > 0 and b < len(on) and b - a >= 20]; count = len(lengths); start, end = np.flatnonzero(on)[[0, -1]]
    if len(quiet) < count - 1: return None
    scale = (end - start - sum(sorted((b - a for a, b in quiet), reverse=True)[:count - 1])) / sum(lengths); best = {start: (0.0, [])}
    for i, want in enumerate(lengths):
        now = {}
        for a, b in quiet if i + 1 < count else [(end + 1, end + 1)]:
            for s, (cost, chosen) in best.items():
                if s < a:
                    q = cost + 4 * np.log((a - s) / (want * scale)) ** 2 - 0.04 * min(b - a, 100)
                    if b not in now or q < now[b][0]: now[b] = (q, [*chosen, (a, b)])
        best = now
        if not best: return None
    chosen = sorted((b - a, a, b) for a, b in best[end + 1][1][:-1])[::-1]
    if chosen and chosen[-1][0] < 25: return None
    first, last = np.flatnonzero(on)[[0, -1]]; edges = [first, *[k for _, a, b in sorted(chosen, key=lambda q: q[1]) for k in (a, b)], last + 1]; out = []
    for a, b in zip(edges[::2], edges[1::2]):   # generous: soft beginnings and hissing ends lie under the line that found the pauses
        a, b = max(0, a - 9) * HOP, min(len(on), b + 14) * HOP; part = x[a:b]; f = level(part, HOP // 4); live = np.flatnonzero(f > max(0.0012, f.max() * 0.009))
        if len(live) == 0 or b - a < 0.12 * RATE: return None
        out.append((a + max(0, live[0] * HOP // 4 - int(0.008 * RATE)), min(len(x), a + (live[-1] + 1) * HOP // 4 + int(0.014 * RATE))))
    return out


def tighten(x, longest=0.075, over=0.0):
    """pauses inside a call shrink to `longest` seconds; those shorter than `over` stay as they are"""
    hop = HOP // 2; e = level(x, hop); parts, at = [], 0; keep = int(longest * RATE); fade = int(0.006 * RATE); ramp = np.linspace(0, 1, fade)
    for a, b, v in runs(e > e.max() * 0.045):
        a, b = a * hop, min(len(x), b * hop)
        if v or a == 0 or b >= len(x) or b - a <= max(keep + hop * 4, over * RATE): continue
        head = x[at:a + keep // 2 + fade].copy(); tail = b - keep // 2
        head[-fade:] = head[-fade:] * ramp[::-1] + x[tail - fade:tail] * ramp; parts.append(head); at = tail
    return np.concatenate([*parts, x[at:]])


def bare(x):
    """without the breath he takes before a call and lets go after it: the radio would lift both to a burst of noise"""
    e = level(x, HOP // 2); top = np.percentile(e, 95); loud = np.flatnonzero(e > top * 0.13); on = np.flatnonzero(e > top * 0.045); h = HOP // 2
    a = max(0, loud[0] * h - int(0.040 * RATE)); b = min(len(x), max((loud[-1] + 1) * h + int(0.070 * RATE), min((on[-1] + 1) * h, (loud[-1] + 1) * h + int(0.12 * RATE)))); x = x[a:b].copy()
    n, m = int(0.012 * RATE), int(0.016 * RATE); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x


def pitch(x):
    """pitch in semitones over 55 Hz every 10 ms, nan where nothing sings"""
    y = resample_poly(x, 1, 3); rate = RATE // 3; hop, n = rate // 100, int(rate * 0.045); y = np.concatenate([np.zeros(n // 2), y, np.zeros(n)]); out = []; top = np.abs(y).max()
    lo, hi = rate // 480, rate // 75; w = np.hanning(n); norm = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * n)) ** 2)[:hi + 2]
    for a in range(0, len(y) - n, hop):
        f = y[a:a + n]; f = (f - f.mean()) * w
        if np.abs(f).max() < top * 0.06: out.append(np.nan); continue
        c = np.fft.irfft(np.abs(np.fft.rfft(f, 2 * n)) ** 2)[:hi + 2] / norm; c /= c[0] + 1e-12; seg = c[lo:hi]; best = seg.max()
        if best < 0.55: out.append(np.nan); continue
        tops = np.flatnonzero((seg > best * 0.88) & (seg >= c[lo - 1:hi - 1]) & (seg >= c[lo + 1:hi + 1])); k = lo + int(tops[0] if len(tops) else seg.argmax())   # the first strong peak: no octave too low
        out.append(12 * np.log2(rate / k / 55))
    return np.array(out)


_mel = None
def tone(x):
    """what the voice sounds like on average: twelve cepstral numbers without loudness"""
    global _mel
    n = 1024; f = np.lib.stride_tricks.sliding_window_view(np.pad(x, n), n)[::HOP] * np.hanning(n); p = np.abs(np.fft.rfft(f)) ** 2
    if _mel is None:
        hz = np.fft.rfftfreq(n, 1 / RATE); m = lambda h: 2595 * np.log10(1 + h / 700); edges = 700 * (10 ** (np.linspace(m(120), m(8000), 28) / 2595) - 1)
        _mel = np.array([np.clip(np.minimum((hz - a) / (b - a), (c - hz) / (c - b)), 0, None) for a, b, c in zip(edges, edges[1:], edges[2:])])
    p = p[p.sum(1) > p.sum(1).max() * 1e-3]; l = np.log(p @ _mel.T + 1e-9).mean(0); k = np.arange(26)
    return [float(np.sum(l * np.cos(np.pi * q * (k + 0.5) / 26)) / 13) for q in range(1, 13)]


def measure(x):
    p = pitch(x); sung = np.flatnonzero(~np.isnan(p)); mid = float(np.median(p[sung])) if len(sung) else 0.0; end = p[sung[-14:]] if len(sung) else np.zeros(1)
    fit = float(np.polyfit(np.arange(len(end)), end, 1)[0] * 14) if len(end) > 5 else 0.0
    return {'seconds': len(x) / RATE, 'melody': float(np.subtract(*np.percentile(p[sung], [92, 8]))) if len(sung) > 5 else 0.0, 'pitch': mid, 'end': float(np.median(end[-5:])) - mid, 'rise': fit, 'last': float(np.median(p[sung[sung > sung[-1] - 32]])) - mid if len(sung) else 0.0, 'tone': tone(x)}


# ---------------------------------------------------------------------------------------------- the recogniser
WORDS = {   # figures, and words that sound the same
         'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'twenty': '20', 'won': '1', 'to': '2', 'too': '2', 'for': '4', 'thirty': '30', 'forty': '40', 'fourty': '40', 'fifty': '50', 'sixty': '60', 'seventy': '70', 'eighty': '80',
         'hundred': '00', 'write': 'right', 'titans': 'tightens', 'ok': 'okay', 'into': 'in2', 'alright': 'allright', 'rosa': 'rossa'}


NAMES = {   # as the recogniser spells places it has never heard of
    'hanamori': 'h?an+[aeiou]m[aeou]+r+(ie|ey|i|y|e)', 'temboplains': 'temb(o|a|er|ow|u)pl(ai|a|ay)[iy]?ne?s?', 'carrickhead': '[ck]ar+[iy](c|k|ck)head', 'eldvik': '[ae]l+[dt]?[a-z]?[vwf][ie]+(ck|c|k|g)',
    'glencorrie': 'glen ?cor+(y|ey|ie)', 'järvilinna': '[yj][aä]r+v[a-z]{1,3}l+[a-z]{1,2}n+a', 'norrfjäll': 'nor[dthr]*(f?j|fy|f?i|y)[aäe]+l+', 'coldesaigles': '[ck]ol+d[a-z]{0,4}?(eg+|aig+|eag+|ag+)l(er|es|e|a|s)?',
}


def plain(text):
    """words as heard or written -> one string to compare: figures for numbers, no spaces ("one twenty" = "120", "don't cut" = "dontcut")"""
    t = text.lower().replace('’', "'").replace("'", '').replace('-', ' '); t = re.sub(r'\b1:(\d)', r'1\1', t)
    w = [WORDS.get(q, q) for q in re.findall(r'[a-zà-ÿ]+|\d+', t)]; w = ['1' if q == 'a' and w[i + 1:i + 2] == ['00'] else q for i, q in enumerate(w)]
    s = ''.join(w)
    for name, way in NAMES.items(): s = re.sub(way, name, s)
    return s


class Ears:
    """whisper-large-v3, on the graphics card of this computer where EARS says at which address listen.py runs, or else at OpenRouter, for money. Every clip is heard alone, without a hint, and never twice"""
    MODEL = 'openai/whisper-large-v3'; HERE = os.environ.get('EARS')

    def __init__(self, memory, language='en'): self.language = language; self.path = Path(memory); self.known = json.loads(self.path.read_text()) if self.path.exists() else {}

    def _slow(self, x): return resample_poly(np.pad(x, int(0.4 * RATE)), 2, 3)      # it hears at 16 kHz anyway

    def _here(self, clips):
        sound = [(np.clip(self._slow(x), -1, 1) * 32767).round().astype('<i2') for x in clips]; ask = json.dumps({'language': self.language, 'lengths': [len(x) for x in sound]}).encode() + b'\n' + b''.join(x.tobytes() for x in sound)
        with urllib.request.urlopen(urllib.request.Request(self.HERE + '/hear', data=ask, method='POST'), timeout=600) as r: return json.load(r)

    def _ask(self, x):
        file = io.BytesIO(); sf.write(file, self._slow(x), RATE * 2 // 3, format='WAV', subtype='PCM_16')
        return post('/audio/transcriptions', {'model': self.MODEL, 'input_audio': {'data': base64.b64encode(file.getvalue()).decode(), 'format': 'wav'}, 'language': self.language, 'temperature': 0})['text'].strip()

    def hear(self, clips):
        """what is said in each clip"""
        keys = [hashlib.sha1((np.clip(np.asarray(x, float), -1, 1) * 32767).astype(np.int16).tobytes()).hexdigest()[:16] for x in clips]; todo = {k: x for k, x in zip(keys, clips) if k not in self.known}
        def one(k): self.known[k] = self._ask(todo[k])
        try:
            if self.HERE:
                for i in range(0, len(todo), 32): part = list(todo)[i:i + 32]; self.known.update(zip(part, self._here([todo[k] for k in part])))
            else:
                with ThreadPoolExecutor(24) as pool: list(pool.map(one, todo))
        finally:
            if todo: self.path.write_text(json.dumps(self.known, indent=0))   # what is paid for is kept, whatever happens
        return [self.known[k] for k in keys]
