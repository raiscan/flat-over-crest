"""Makes a co-driver: asks for the takes, listens to them on the radio, picks the best and packs the banks of the game.

    cache/audio/codriver-venv/bin/python art/audio/codriver/make.py rory [--takes 3] [--rounds 3] [--pack]

(the python needs numpy, scipy and soundfile). voices.py says who there is. It asks only for what is not in cache/audio/codriver yet,
so a second run costs nothing. --ask: only record the first takes, listen later. --pack: no asking, only choose and pack again. The voice then lies in cache/audio/codriver/out: check.py, hello.py and place.py come next. README.md tells the rest.
"""
import argparse, json, random, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]; sys.path.insert(0, str(HERE))
import words
from accents import clink
from ears import RATE, Ears, bare, cut, measure, tighten
from frail import onair
from radio import openline, opening, squelch
from speak import CACHE, allowed, left, speak, used
from voices import LOUD, VOICES, Voice, kind

RUDE = re.compile(r'\b(shit\w*|fuck\w*|cunt\w*|\w*cocks?|dick\w*|bitch\w*|wank\w*|perse|paska\w*|vittu\w*)\b', re.I)
RADIO = 'mild'           # the user's choice, 24 December 2026
LEVEL = -16.5            # dB of an easy call; voices.LOUD says what is louder
RANDOM_SECONDS = 260     # how much of the random stages is said in whole notes; more costs memory
BITRATE = '32k'; BANK_RATE = 16000
HANDS = 1                # threads that count
OUT = CACHE / 'out'      # voices are built here; place.py puts a finished one into the game


def limit(key, before):
    """seconds the very first voice took for the same words (its pieces and their joints)"""
    if key in words.LINES: return 2.1 if not key.startswith('welcome') else 3.2
    clips = tuple(key.split('+')); have = frozenset(tuple(k.split('+')) for k in before); total, i = 0.0, 0
    while i < len(clips):
        n = next(n for n in (3, 2, 1) if clips[i:i + n] in have and i + n <= len(clips)); total += before['+'.join(clips[i:i + n])] + 0.04; i += n
    return total - 0.04


def faster(x, by):
    """the same pitch in less time"""
    y = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', f'atempo={by:.4f}', '-f', 'f32le', '-'], input=np.pad(x, (0, RATE // 20)).astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    y = np.frombuffer(y, np.float32).astype(float); return y[:int(len(x) / by)]


class Takes:
    """every take of every phrase: where it lies in which recording"""
    def __init__(self, voice):
        self.voice = voice; self.path = CACHE / f'takes-{voice.name}.json'; self.all = json.loads(self.path.read_text()) if self.path.exists() else {}

    def ask(self, need, turn):
        """need: {key: how many more}. A phrase stands in another company every time: that evens out what the neighbours do"""
        v = self.voice; jobs = v.requests(need, random.Random(turn * 1009 + sum(map(len, self.all.values()))), clear=turn > 100); bad = refused = 0
        def one(job):
            n, (batch, ask) = job
            try: path = speak(v.model, voice=v.voice, take=turn * 1000 + n, **ask)       # a number of its own: two batches may say the same
            except RuntimeError as e:
                if 'SAFETY' in str(e) or 'moderation' in str(e): return batch, None, None
                raise
            x = sf.read(path)[0]; return batch, path, [(0, len(x))] if len(batch) == 1 else cut(x, [v.guess(q) for q in batch])
        try:
            with ThreadPoolExecutor(10) as pool:
                for batch, path, parts in pool.map(one, enumerate(jobs)):
                    if path is None: refused += 1; continue
                    if not parts: bad += 1; continue
                    for q, (a, b) in zip(batch, parts):
                        if q[0] != '~' and not any(t['file'] == path.name and t['a'] == int(a) for t in self.all.get(q, [])): self.all.setdefault(q, []).append({'file': path.name, 'a': int(a), 'b': int(b)})
        finally: self.save()
        print(f'  {len(jobs)} requests, {bad} could not be cut apart, {refused} refused by the service', flush=True)

    def approved(self):
        """remarks that were chosen by ear in the audition stay the very same recordings"""
        if not self.voice.sample or any(t.get('pin') for ts in self.all.values() for t in ts): return
        from round4 import origin
        name, lines = self.voice.sample
        for key, line in lines.items(): file, a, b = origin(name, line); self.all.setdefault(key, []).insert(0, {'file': file, 'a': a, 'b': b, 'pin': True})
        self.save(); print('  from the audition:', ', '.join(map(self.voice.phrase, lines)), flush=True)

    def save(self): self.path.write_text(json.dumps(self.all))

    def clip(self, t, stretch=1.0):
        """the take without its breaths and long pauses, and `stretch` times as fast"""
        x = sf.read(CACHE / t['file'], start=t['a'], stop=t['b'])[0]; x = bare(tighten(x, *((0.3,) if t.get('pin') else self.voice.pauses()))); return x if stretch < 1.005 else faster(x, stretch)

    def measure(self):
        """a take in which nothing sings is none"""
        todo = [(k, t) for k, ts in self.all.items() for t in ts if 'melody' not in t]
        with ThreadPoolExecutor(HANDS) as pool:
            for (_, t), m in zip(todo, pool.map(lambda q: measure(self.clip(q[1])), todo)): t.update(m)
        self.save()


# ------------------------------------------------------------------------------------------------ the choice
class Choice:
    """energy and character first: a tune that moves, a voice that is raised, the same person all the time, in time"""
    def __init__(self, takes, before):
        self.takes, self.voice, self.before = takes, takes.voice, before; spoken = [(k, t) for k, ts in takes.all.items() if kind(k) != 'line' for t in ts if t['pitch'] > 0]; v = self.voice
        self.pitch = float(np.median([t['pitch'] for _, t in spoken])); a = np.array([[1, v.syllables(k), v.phrase(k).count(',')] for k, _ in spoken], float); y = np.array([t['seconds'] for _, t in spoken])
        fit = np.linalg.lstsq(a, y, rcond=None)[0]
        for _ in range(8): r = 1 / np.maximum(0.03, np.abs(y - a @ fit)); fit = np.linalg.lstsq(a * r[:, None] ** 0.5, y * r ** 0.5, rcond=None)[0]   # the middle one, not the mean
        self.pace = fit; c = np.array([t['tone'] for _, t in spoken]); self.tone = np.median(c, 0); self.spread = np.percentile(np.abs(c - self.tone), 68, 0)
        print(f"  pitch {55 * 2 ** (self.pitch / 12):.0f} Hz, melody {np.median([t['melody'] for _, t in spoken]):.1f} semitones; a call takes {fit[0]:.2f} s + {fit[1]:.3f} a syllable + {fit[2]:.3f} a comma", flush=True)

    def most(self, key): return limit(key, self.before) * (self.voice.slack if kind(key) != 'line' else 1.35 if self.voice.finnish else 1.2)

    def stretch(self, key, t): return max(1.0, t['seconds'] / (self.most(key) * 0.98))

    def cost(self, key, t):
        """what is wrong with a take; small is good"""
        if t.get('pin'): return -9.0
        if t['pitch'] <= 0 or t['seconds'] > self.voice.guess(key) * (2.6 if key in words.LINES and key not in words.NUMBERS else 1.7) * max(1.0, self.pace[1] / 0.2) + 0.2: return 99.0      # so long: a direction was read aloud
        if key in self.voice.low: return 4 + 0.3 * (t['pitch'] - self.pitch) - 2 * t['seconds']      # purred: the lowest and longest
        k = kind(key); off = t['pitch'] - self.pitch; far = max(0.0, -off - (5 if k == 'line' else 2.5)) * 1.2 + max(0.0, off - (6 if k in ('caution', 'hairpin', 'jump', 'line') else 4)); fast = self.stretch(key, t)
        flat = max(0.0, (self.voice.tune if k not in ('word', 'line') else 4) - t['melody']); up = max(0.0, min(8, t['rise'] + 0.5)) if abs(t['end']) < 12 else 1.0      # a pitch far from the middle is the measure's mistake, not theirs
        return far ** 1.4 * 0.4 + flat * 0.3 + up * 0.35 + max(0.0, min(8, t['end'] - 2)) * 0.25 + max(0, fast - 1.03) * 9 + max(0, fast - 1.16) * 50 + float(np.mean(np.abs((np.array(t['tone']) - self.tone) / self.spread))) * 0.7

    def ranked(self, key): ts = self.takes.all.get(key, []); return [t for t in ts if t.get('pin')] or sorted((t for t in ts if self.cost(key, t) < 60), key=lambda t: self.cost(key, t))


class Studio:
    # (which known call is played before, seconds more of silence after it): each is a new hearing, another call before it even more so. Three clean ones are enough.
    # 0: none at all. OpenRouter cuts a recording at the pause and forgets the call before it now and then; our own listener never does and so is kinder: it hears every other time without help, and then both let the same through
    HEARINGS = ((1, 0.0), (0, 0.0), (3, 0.0), (0, 0.011)) if Ears.HERE else ((1, 0.0), (3, 0.0), (1, 0.011), (3, 0.011))

    def __init__(self, name):
        self.voice = Voice(name); self.name = name; self.leads = {}; self.sent = {}; self.before = json.loads((HERE / 'before.json').read_text()); self.takes = Takes(self.voice); self.ears = Ears(CACHE / f'heard-{name}.json', 'fi' if self.voice.finnish else 'en')
        self.stages = words.fixed(); self.random = [*words.blocks(RANDOM_SECONDS), *words.AWAY]; self.keys = list(dict.fromkeys([*(k for ks in self.stages.values() for k in ks), *self.random, *words.SINGLES, *words.LINES]))

    def sound(self, key, t, radio=None):
        """the take as the game gets it"""
        radio = radio or t.get('radio', RADIO); k = (t['file'], t['a'], radio)
        if k not in self.sent:
            x = self.takes.clip(t, self.choice.stretch(key, t))
            if key in self.voice.cup: x = np.concatenate([x, clink() * np.abs(x).max() * 0.35])      # a sip, and the cup finds its saucer
            self.sent[k] = self.over(x, radio, LEVEL + LOUD.get(kind(key), 0.0), kind(key) == 'line')
        return self.sent[k]

    def over(self, x, radio, level, line=False):
        """on the radio, with the age and the size of the voice"""
        return onair(x, self.voice, radio, level, line)

    def lead(self, number=1):
        """a call that is played to the recogniser before every clip: alone it takes "right six" for "rate six", as nobody would who hears calls all day. The first one it always understands is kept.
        Number 1 is for choosing; check.py listens after number 2"""
        if number in self.leads: return self.leads[number]
        file = CACHE / f'lead-{self.name}-{number}.json'; c = self.choice; gap = np.zeros(int(0.5 * RATE)); say = self.voice.phrase
        def sound(q): return np.concatenate([self.sound(*q), gap])
        if file.exists(): q = json.loads(file.read_text())
        else:
            # not one that ends in a number: "fifty. Five." would be heard as 55
            long = [k for k in self.keys if 3 <= k.count('+') <= 5 and k.split('+')[-1] not in words.DISTANCES and c.ranked(k)]; random.Random(6 + number).shuffle(long); probe = ['right6', '40', 'into+left3', 'dip', 'right4', 'caution']
            for k in long:
                q = (k, c.ranked(k)[0]); want = self.voice.plain(say(k))
                if all(self.voice.plain(h).startswith(want) for h in self.ears.hear([np.concatenate([sound(q), self.sound(p, c.ranked(p)[0])]) for p in probe if c.ranked(p)])): break
            else: raise SystemExit('the recogniser understands no call of this voice')
            file.write_text(json.dumps(q))
        self.leads[number] = (sound(q), say(q[0])); print('  heard after:', say(q[0]), flush=True); return self.leads[number]

    def right(self, clips, keys, number=1, later=0.0):
        """[(heard, word for word, in its meaning)]"""
        v = self.voice; leads = [self.lead(2 if k in words.NUMBERS else number or 1) if number or kind(k) == 'word' or k in words.NUMBERS else (np.zeros(0), '') for k in keys]; heard = []; later += 0.007 * (not number)
        for i in range(0, len(keys), 120): heard += self.ears.hear([np.concatenate([before, np.zeros(int(later * RATE)), x]).astype(np.float32) for (before, _), x in zip(leads[i:i + 120], clips[i:i + 120])])      # in portions: all at once is half a gigabyte
        def same(h, want, k):       # a remark may lose a letter; a call may not
            return h == want or k in words.LINES and k not in words.NUMBERS and SequenceMatcher(None, *(re.sub(r'(.)\1+', r'\1', q) for q in (h, want)), False).ratio() > 0.93
        return [(h, v.plain(h) == v.plain(said) + v.plain(v.phrase(k)), same(v.meaning(h), v.meaning(said) + v.meaning(v.phrase(k)), k)) for h, k, (_, said) in zip(heard, keys, leads)]

    def best(self, tries=6, worst=99.0):
        """for every phrase its best take. One hearing says little: the recogniser is right about a middling take four times out of five, and whoever picks by one hearing picks the lucky ones.
        So the first take wins that is right every time. Where there is none, the best three get a gentler radio; and then the one that is right most often. Returns {key: take} and what has no good one"""
        self.choice = c = Choice(self.takes, self.before); ranked = {k: [t for t in c.ranked(k) if c.cost(k, t) < worst + (2 if kind(k) == 'line' else 0)] for k in self.keys}; got, self.votes, self.exact, self.wrong = {}, dict.fromkeys(self.keys, 0.0), {}, {}
        for radio, n in [(RADIO, n) for n in range(tries)] + [('clear', n) for n in range(3)]:
            now = [(k, dict(ranked[k][n], radio=radio)) for k in self.keys if self.votes[k] < 1 and n < len(ranked[k])]
            if not now: continue
            heard, same, exact = (np.zeros(len(now), int) for _ in range(3))
            for number, later in self.HEARINGS:       # who fails twice is not heard further, who is right three times neither
                on = [i for i in range(len(now)) if heard[i] - same[i] < 2 and exact[i] < 3]
                for i, (h, e, m) in zip(on, self.right([self.sound(*now[i]) for i in on], [now[i][0] for i in on], number, later)):
                    heard[i] += 1; same[i] += m; exact[i] += e; m or self.wrong.setdefault(now[i][0], []).append(h[-34:])
                    if RUDE.search(h): heard[i] += 90      # a child is listening: whatever can be taken for a swear word is out
            for i, (k, t) in enumerate(now):
                share = -1 if heard[i] > 89 else same[i] / heard[i] if heard[i] > 2 else same[i] / 4
                if k not in got or share > self.votes[k]: got[k], self.votes[k], self.exact[k] = t, share, exact[i] == heard[i]
                if got.get(k) is not t: self.sent.pop((t['file'], t['a'], radio), None)
            print(f'  {radio} radio: {len(now)} takes listened to, {sum((same == heard) & (heard > 2))} right every time', flush=True)
        return got, [k for k in self.keys if self.votes[k] < 1 and not got.get(k, {}).get('pin')]


# ------------------------------------------------------------------------------------------------ the banks
def tick():
    """sits at 0.1 s in every bank, so that the game can see how much silence a decoder left in front"""
    n = int(0.003 * RATE); t = (np.arange(n) - n // 2) / RATE; return 0.8 * np.cos(2 * np.pi * 900 * t) * np.hanning(n)


def encode(wav, mp3, rate=BANK_RATE, bits=BITRATE):
    """LAME begins 576 samples late and its tag says so. Newer builds of ffmpeg write 47 there, for the same sound: then a browser leaves 529 more in front, and tools/recordings.ts does not know the file"""
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '1', '-i', str(wav), '-ar', str(rate), '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', bits, '-compression_level', '0', '-map_metadata', '-1', '-fflags', '+bitexact', str(mp3)], check=True)
    b = bytearray(mp3.read_bytes()); at = b.index(b'Info') + 141; tag = int.from_bytes(b[at:at + 3], 'big'); assert tag >> 12 in (47, 576), tag >> 12; b[at:at + 3] = (576 << 12 | tag & 4095).to_bytes(3, 'big'); mp3.write_bytes(b)


def pack(name, clips, sheet, to):
    """one bank. The file in between lies with the voice: another one may be packing the same stage at this very moment"""
    x = np.zeros(int(0.35 * RATE)); k = tick(); at = int(0.1 * RATE) - len(k) // 2; x[at:at + len(k)] = k; parts, n = [x], len(x); sheet[name] = {}
    for key, y in clips.items():
        sheet[name][key] = [round(n / RATE, 4), round(len(y) / RATE, 4)]; gap = np.zeros(int(0.05 * RATE) + -(n + len(y)) % 24); parts += [y, gap]; n += len(y) + len(gap)
    parts.append(np.zeros(int(0.15 * RATE))); wav = to / f'{name}.part.wav'; sf.write(wav, np.concatenate(parts).astype(np.float32), RATE, subtype='FLOAT')
    encode(wav, to / f'{name}.mp3'); wav.unlink()
    return n / RATE, (to / f'{name}.mp3').stat().st_size


def append(name, clips, sheet, to):
    """a few more at the end of a bank that stays as it is, frame for frame: every frame is 36 ms and 144 bytes, after 200 bytes of tags. Who was appended before goes, so this can be done again"""
    file = to / f'{name}.mp3'; old = file.read_bytes(); gap, frame, size, tags = 0.1, 0.036, 144, 200; there = sheet[name]
    if (again := [there.pop(k)[0] for k in clips if k in there]): first = round((min(again) - gap) / frame); assert all(at < first * frame for at, _ in there.values()), 'not at the end'; old = old[:tags + first * size]
    parts, places, n = [np.zeros(int(gap * RATE))], {}, int(gap * RATE)
    for k, y in clips.items(): places[k] = (n / RATE, len(y) / RATE); rest = np.zeros(int(0.05 * RATE) + -(n + len(y)) % 24); parts += [y, rest]; n += len(y) + len(rest)
    wav = to / f'{name}.part.wav'; more = to / f'{name}.part.mp3'; sf.write(wav, np.concatenate([*parts, np.zeros(int(0.15 * RATE))]).astype(np.float32), RATE, subtype='FLOAT')
    encode(wav, more); new = more.read_bytes(); wav.unlink(); more.unlink()
    assert old[33:37] == new[33:37] == b'Info' and (len(old) - tags) % size == (len(new) - tags) % size == 0; start = (len(old) - tags) // size * frame
    out = bytearray(old + new[tags:]); out[41:45] = ((len(out) - tags) // size).to_bytes(4, 'big'); out[45:49] = (len(out) - 20).to_bytes(4, 'big'); out[174:177] = new[174:177]      # how many frames, how many bytes, the delay and the silence after the last one
    file.write_bytes(out); there.update({k: [round(start + at, 4), round(s, 4)] for k, (at, s) in places.items()}); return n / RATE, len(out)


def sounds(studio, got):
    """what the game gets for every phrase. A call that is seldom understood is put together from pieces that are"""
    good = {k: studio.sound(k, t) for k, t in got.items()}; sure = {tuple(k.split('+')) for k in got if studio.votes[k] >= 0.75 and k not in words.LINES}; built = []
    for k in studio.keys:
        if kind(k) in ('word', 'line') or k in got and studio.votes[k] >= 0.5: continue
        pieces = words.split(tuple(k.split('+')), frozenset(sure - {tuple(k.split('+'))}))
        if all('+'.join(p) in good for p in pieces) and len(pieces) > 1: good[k] = np.concatenate([q for i, p in enumerate(pieces) for q in (np.zeros(int((0.03 if p[0].isdigit() else 0.012) * RATE)) if i else np.zeros(0), good['+'.join(p)])]); built.append(studio.voice.phrase(k))
    if built: print('  built from pieces:', ' / '.join(built))
    return good


def deliver(studio, got):
    """one bank for every fixed stage, one for random stages, one that is always there"""
    good = sounds(studio, got)
    to = OUT / studio.name; to.mkdir(parents=True, exist_ok=True); sheet, made = {}, []; common = {k: good[k] for k in words.COMMON if k in good}
    common |= {'switchon': opening(RADIO), 'switchoff': squelch(RADIO), 'line': openline(2.0, RADIO) * 0.5}; made.append(pack('voice-common', common, sheet, to))
    for stage, keys in studio.stages.items(): made.append(pack(f'voice-{stage}', {k: good[k] for k in dict.fromkeys(keys) if k in good and k not in common}, sheet, to))
    made.append(pack('voice-random', {k: good[k] for k in studio.random if k in good and k not in common}, sheet, to))
    if (q := CACHE / f'words-{studio.name}.json').exists(): sheet['voice-words'] = json.loads(q.read_text())       # menu.py made them
    (to / 'codriver.json').write_text(json.dumps(sheet, separators=(',', ':'), ensure_ascii=False) + '\n'); print(f'  packed: {sum(s for s, _ in made):.0f} s, {sum(b for _, b in made) / 1e6:.2f} MB, longest bank {max(s for s, _ in made):.0f} s; missing: {[k for k in studio.keys if k not in good]}')


def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0]); p.add_argument('voice', choices=VOICES); p.add_argument('--takes', type=int, default=3); p.add_argument('--rounds', type=int, default=3); p.add_argument('--pack', action='store_true'); p.add_argument('--ask', action='store_true', help='only record the first takes: that is waiting, not work'); p.add_argument('--most', type=float, default=99.0, help='no further round once so many dollars are spent (by everything that runs meanwhile, too)')
    a = p.parse_args(); studio = Studio(a.voice); money = used(); n = len(studio.keys); a.takes = min(a.takes, studio.voice.takes)
    studio.takes.approved(); print(f'{a.voice}: {n} phrases, {allowed():.2f} dollars allowed', flush=True); need = {k: a.takes - len(studio.takes.all.get(k, [])) for k in studio.keys}
    for turn in range(a.rounds):
        need = {k: q for k, q in need.items() if q > 0}
        if need and not a.pack:
            if used() - money > a.most or allowed() < 0.5: print('  that is enough money'); break
            studio.takes.ask(need, 100 + turn)
        if a.ask: print(f'  recorded; spent {used() - money:.2f}'); return 0
        studio.takes.measure(); last = a.pack or turn == a.rounds - 1; got, without = studio.best(worst=99 if last else 4.5 + turn)
        print(f'  round {turn + 1}: {n - len(without)} of {n} are right every time ({sum(bool(studio.exact.get(k)) and studio.votes[k] == 1 for k in studio.keys)} word for word, {sum(t['radio'] != RADIO for t in got.values())} on the gentler radio); spent {used() - money:.2f}', flush=True)
        if not without or last: break
        need = {k: 3 for k in without}
    for k in without: print(f'  right {studio.votes[k]:.0%}:', studio.voice.phrase(k), '|', studio.wrong.get(k, [])[:3])
    deliver(studio, got); print(f'  spent {used() - money:.2f}, left {left():.2f} dollars'); return 0


if __name__ == '__main__': sys.exit(main())
