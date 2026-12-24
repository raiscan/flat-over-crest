"""Turns a clean voice into a rally intercom: helmet microphone, narrow line, hard levelling, a driven little amplifier, hiss and the click of the switch.

radio() is the polite one of the first round, crappy() the one that was asked for: nobody has ever had a good radio in a rally car."""
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly, lfilter

RATE = 24000
KNEE = 0.14     # below this share of the loudest word the leveller lets go
rng = np.random.default_rng(1995)


def _band(x, lo, hi, order=4): return sosfilt(butter(order, [lo, hi], btype='bandpass', fs=RATE, output='sos'), x)


def _peak(x, hz, q, db):
    a = 10 ** (db / 40); w = 2 * np.pi * hz / RATE; al = np.sin(w) / (2 * q); c = np.cos(w)
    b0, b1, b2, a0, a1, a2 = 1 + al * a, -2 * c, 1 - al * a, 1 + al / a, -2 * c, 1 - al / a
    return lfilter([b0 / a0, b1 / a0, b2 / a0], [1, a1 / a0, a2 / a0], x)


def _follow(x, attack, release):
    """level of the voice, quick to rise and slow to fall, one value a millisecond"""
    n = RATE // 1000; e = np.sqrt(np.add.reduceat(x * x, np.arange(0, len(x), n)) / n + 1e-12); y = np.empty_like(e); up, down = np.exp(-1 / attack), np.exp(-1 / release); v = e[0]
    for i, k in enumerate(e): v = k + (v - k) * (up if k > v else down); y[i] = v
    return np.interp(np.arange(len(x)), np.arange(len(y)) * n + n / 2, y)


def _ahead(e, seconds):
    """the level a little early, so that the gain is down before the sound arrives"""
    n = int(seconds * RATE); return np.maximum(e, np.concatenate([e[n:], np.full(n, e[-1])]))


def trim(x, quiet=0.012, before=0.012, after=0.03):
    level = np.sqrt(np.convolve(x * x, np.ones(240) / 240, mode='same')); on = np.flatnonzero(level > max(0.001, level.max() * quiet))
    return x[max(0, on[0] - int(before * RATE)):on[-1] + int(after * RATE)]


def hiss(seconds=2.0, loud=0.0040):
    """the open line, to be looped under a message: ends as it begins"""
    n, f = int(seconds * RATE), int(0.1 * RATE); x = _band(rng.normal(0, 1, n + f + 800), 500, 3400, 2)[800:]; r = np.sqrt(np.linspace(0, 1, f)); x[:f] = x[:f] * r + x[n:n + f] * r[::-1]
    return x[:n] * loud


def click(up, seconds=0.034, loud=0.032):
    """the press-to-talk switch: a tick and a breath of noise that opens (up) or shuts; kept faint, it comes with every call"""
    n = int(seconds * RATE); t = np.arange(n) / RATE; noise = _band(rng.normal(0, 1, n + 400), 900, 3300, 2)[400:]
    shape = np.exp(-t / 0.0035) + 0.5 * (np.minimum(t / 0.006, 1) if up else 1) * np.exp(-t / (0.016 if up else 0.011))
    return noise * shape * loud


def loudness(x):
    """dB of the spoken parts as the ear weighs them (BS.1770 weighting, pauses left out)"""
    f = np.fft.rfftfreq(n := len(x) + 2048, 1 / RATE); shelf = 10 ** (4.0 / 20 / (1 + (1500 / np.maximum(f, 1)) ** 4)); low = f ** 2 / (f ** 2 + 38 ** 2)
    y = np.fft.irfft(np.fft.rfft(x, n) * shelf * low, n)[:len(x)]; h = RATE // 50; p = np.add.reduceat(y * y, np.arange(0, len(y), h))[:max(1, len(y) // h)] / h
    return 10 * np.log10(p[p > p.max() * 0.06].mean() + 1e-12)


def radio(x, drive=0.9, dirt=0.3, level=-16.5, cabin=0.02):
    """x: clean mono at 24 kHz -> the same through a rally intercom, `level` dB loud.

    A narrow line, a leveller that sees 6 ms ahead (so no consonant is hit with the gain of the pause before it) and leaves breaths
    below, a brake on the hissing of "six" and "caution" before the amplifier, then the amplifier, driven too far, beside the plain
    signal (dirt: its share). No hiss and no clicks: the game lays those under and around a whole message.
    cabin: how much of the loud car the microphone picks up beside the voice"""
    n0 = len(x); x = _band(np.pad(x / max(1e-9, np.abs(x).max()), (240, 240)), 300, 4300, 3)
    x = _peak(_peak(x, 900, 0.8, -2.0), 2600, 0.8, 5.5); e = _follow(x, 1.5, 55.0); top = np.percentile(e, 92); x /= top; e = np.maximum(_ahead(e / top, 0.006), 1e-4)
    gain = np.where(e > KNEE, e ** -0.82, KNEE ** -0.82 * (e / KNEE) ** 0.5); x = x * gain            # the ends of words come out as loud as the starts, breaths do not
    s = _band(x, 2600, 4300, 2); hot = _ahead(_follow(s, 1.5, 18.0), 0.003) / (_follow(x, 4.0, 40.0) + 1e-9); x = x - s * np.clip(1 - 0.62 / np.maximum(hot, 1e-6), 0, 0.7)
    own = np.random.default_rng(int(np.abs(x).sum() * 1e4))   # the same clip always sounds the same
    rumble = _band(own.normal(0, 1, len(x) + 2400), 310, 900, 2)[2400:]; rumble /= np.sqrt(np.mean(rumble ** 2)); x = x + rumble * cabin
    y = resample_poly(x, 4, 1); y = np.tanh(y * drive * 2.2 + 0.2) - np.tanh(0.2); y = resample_poly(y, 1, 4); y *= np.sqrt(np.mean(x * x) / np.mean(y * y)); x = (1 - dirt) * x + dirt * y
    x = _band(x, 280, 4400, 3)[240:240 + n0]; x *= 10 ** ((level - loudness(x)) / 20)
    top = 0.55; x = np.where(np.abs(x) < top, x, np.sign(x) * (top + 0.12 * np.tanh((np.abs(x) - top) / 0.12)))
    edge = int(0.004 * RATE); x[:edge] *= np.linspace(0, 1, edge); x[-edge:] *= np.linspace(1, 0, edge)
    return x


# ------------------------------------------------------------------------------------------------ the bad one
STRENGTHS = {   # band in Hz, honk: dB of the resonance, drive of the amplifier, its share, sample rate and bits of the line, noise between the words (share of the voice), crackles a second, drop-outs a second, how much the signal comes and goes
    'mild': dict(band=(380, 3100), honk=6, drive=2.4, dirt=0.6, rate=8000, bits=8, noise=0.10, crackle=1.5, drop=0.0, wobble=0.10),
    'clear': dict(band=(340, 3500), honk=4, drive=1.8, dirt=0.35, rate=8000, bits=9, noise=0.06, crackle=1.0, drop=0.0, wobble=0.06),     # like 'mild', for the few calls that get lost there
    'bad': dict(band=(430, 2900), honk=7, drive=3.2, dirt=0.65, rate=6400, bits=6, noise=0.16, crackle=4.0, drop=0.35, wobble=0.18),
    'awful': dict(band=(520, 2450), honk=11, drive=8.0, dirt=0.95, rate=5400, bits=5, noise=0.32, crackle=9.0, drop=0.6, wobble=0.28),
}


def _tanh(x, by, lean=0.25):
    """an amplifier with too little battery; four times the rate inside, so that its dirt is its own and not that of the numbers"""
    y = resample_poly(x, 4, 1); return resample_poly(np.tanh(y * by + lean) - np.tanh(lean), 1, 4)[:len(x)]


def crackle(n, often, own, loud=1.0):
    """bad contact in the plug: short crooked ticks, in little flocks"""
    x = np.zeros(n)
    for _ in range(own.poisson(often * n / RATE)):
        a = int(own.integers(0, max(1, n - 1200)))
        for _ in range(int(own.integers(1, 5))):
            m = int(own.integers(12, 90)); q = own.normal(0, 1, m) * np.exp(-np.arange(m) / (m / 4)); a = min(n - m - 1, a + int(own.integers(40, 700)))
            if a > 0: x[a:a + m] += q * own.uniform(0.3, 1.0) * loud
    return x


def crappy(x, strength='bad', level=-16.5, holes=(), seed=None):
    """x: clean mono at 24 kHz -> the same over a properly bad intercom, `level` dB loud.
    holes: [(from, to)] seconds where a drop-out does no harm; one of them may get one. The caller knows where no direction and no number is said"""
    s = STRENGTHS[strength]; own = np.random.default_rng(int(np.abs(x).sum() * 1e4) if seed is None else seed); n0 = len(x); pad = int(0.02 * RATE); lo, hi = s['band']; x = np.pad(x / max(1e-9, np.abs(x).max()), (pad, pad)); n = len(x)
    # an "s" lives above 4000 Hz, where this line hears nothing, and "tightens" would lose its end: what hisses up there is said again, as noise, at the top of the band
    air = _follow(_band(x, 3600, 9500, 4), 1.5, 14.0); air = np.maximum(0, air - 0.06 * _follow(x, 1.5, 14.0)); own_hiss = _band(own.normal(0, 1, n + 2400), max(lo, hi - 1050), hi, 3)[2400:]; own_hiss /= own_hiss.std()
    # the microphone: a band, a honk in the middle
    x = _band(x, lo, hi, 4); x = _peak(_peak(x, 1150, 2.2, s['honk']), 2250, 1.3, 7.0) + own_hiss * air * 2.2
    e = _follow(x, 1.5, 40.0); top = np.percentile(e, 92); x /= top; e = np.maximum(_ahead(e / top, 0.005), 1e-4); knee = 0.09
    x = x * np.where(e > knee, e ** -0.8, knee ** -0.8 * (e / knee) ** 0.6)
    # the amplifier: gritty and flat on top
    y = _tanh(x, s['drive'], 0.3); y *= np.sqrt(np.mean(x * x) / np.mean(y * y)); x = (1 - s['dirt']) * x + s['dirt'] * y
    # the leveller pumps: hiss and the car come up wherever the voice goes down
    loud = _follow(x, 3.0, 110.0); up = np.clip(1.15 - loud / np.percentile(loud, 85), 0.10, 1.0); t = np.arange(n) / RATE
    noise = _band(own.normal(0, 1, n + 2400), 600, hi, 2)[2400:]; noise /= noise.std(); car = _band(np.sign(np.sin(2 * np.pi * 128 * t + 2 * np.sin(2 * np.pi * 3.1 * t))) + own.normal(0, 0.8, n), lo, 1100, 2); car /= car.std()
    x = x + (0.75 * noise + 0.6 * car) * up * s['noise'] * np.sqrt(np.mean(x * x))
    # the line: few numbers a second and few steps for each, not smoothed away: that is the grit
    step = RATE / s['rate']; at = np.floor(np.arange(n) / step) * step; held = np.interp(at, np.arange(n), x); full = np.abs(held).max(); q = 2 ** (s['bits'] - 1); held = np.round(held / full * q) / q * full; x = 0.45 * x + 0.55 * held
    x *= 1 + s['wobble'] * np.interp(t, np.arange(0, t[-1] + 0.2, 0.09), own.uniform(-1, 0.6, len(np.arange(0, t[-1] + 0.2, 0.09))))     # the signal comes and goes
    x += crackle(n, s['crackle'], own, 1.5 * np.sqrt(np.mean(x * x)))
    if holes and own.random() < s['drop'] * n / RATE:
        a, b = holes[int(own.integers(len(holes)))]; m = int(min(b - a, own.uniform(0.035, 0.07)) * RATE); a = pad + int(a * RATE) + int(own.integers(0, max(1, int((b - a) * RATE) - m))); g = np.ones(n); g[a:a + m] = 0.04; g = np.convolve(g, np.ones(48) / 48, 'same'); x *= g
    x = _band(x, lo * 0.9, 3900, 3)[pad:pad + n0]; x *= 10 ** ((level - loudness(x)) / 20)
    top = 0.55; x = np.where(np.abs(x) < top, x, np.sign(x) * (top + 0.12 * np.tanh((np.abs(x) - top) / 0.12))); edge = int(0.004 * RATE); x[:edge] *= np.linspace(0, 1, edge); x[-edge:] *= np.linspace(1, 0, edge)
    return x


def opening(strength='bad', loud=0.17):
    """the line opens: a clack, a chirp that slides up, a breath of noise"""
    s = {'mild': 0.6, 'bad': 1.0, 'awful': 1.35}[strength]; own = np.random.default_rng(11); n = int(0.115 * RATE); t = np.arange(n) / RATE
    clack = own.normal(0, 1, n) * np.exp(-t / 0.0022); chirp = np.sign(np.sin(2 * np.pi * (1050 * t + 5200 * t * t))) * np.exp(-((t - 0.035) / 0.016) ** 2) * 0.55; noise = own.normal(0, 1, n) * np.minimum(t / 0.03, 1) * 0.35
    x = _band(clack * 1.4 + chirp + noise, 480, 2900, 2); f = int(0.02 * RATE); x[-f:] *= np.linspace(1, 0.35, f); x[-40:] *= np.linspace(1, 0, 40); return x / np.abs(x).max() * loud * s


def squelch(strength='bad', loud=0.24):
    """the line shuts: "kssht" - the noise jumps up before the squelch cuts it off, and a clack"""
    s = {'mild': 0.6, 'bad': 1.0, 'awful': 1.35}[strength]; own = np.random.default_rng(12); n = int({'mild': 0.13, 'bad': 0.20, 'awful': 0.27}[strength] * RATE); m = n + int(0.03 * RATE); t = np.arange(m) / RATE; end = n / RATE
    noise = own.normal(0, 1, m) * np.minimum(t / 0.006, 1) * (0.55 + 0.45 * np.exp(-t / 0.05)) * (t < end); x = _band(noise, 700, 3300, 2) + 0.5 * _band(own.normal(0, 1, m) * np.exp(-np.abs(t - end) / 0.002), 500, 2600, 2)
    x = np.tanh(x * 1.6); x[-60:] *= np.linspace(1, 0, 60); return x / np.abs(x).max() * loud * s


def openline(seconds=2.0, strength='bad', loud=0.022):
    """what is heard between two calls while the line stays open: hiss, the car, now and then a crackle. Ends as it begins"""
    s = STRENGTHS[strength]; own = np.random.default_rng(13); n, f = int(seconds * RATE), int(0.1 * RATE); x = _band(own.normal(0, 1, n + f + 800), 600, s['band'][1], 2)[800:]; x /= x.std(); x += crackle(n + f, s['crackle'], own, 5.0)
    x = _band(np.tanh(x * 0.8), 500, 3200, 2); r = np.sqrt(np.linspace(0, 1, f)); x[:f] = x[:f] * r + x[n:n + f] * r[::-1]; return x[:n] / x[:n].std() * loud * {'mild': 0.5, 'bad': 1.0, 'awful': 1.6}[strength]
