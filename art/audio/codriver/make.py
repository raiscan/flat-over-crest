"""Makes the co-driver: asks for the takes, listens to them, picks the best, puts them on the radio and packs the banks of the game.

    cache/audio/codriver-venv/bin/python art/audio/codriver/make.py [--voice orus] [--takes 3] [--pack]

(the python needs numpy, scipy and soundfile). It asks only for what is not in
cache/audio/codriver yet, so a second run costs nothing. --pack: no asking, only choose and pack again.
README.md tells the rest.
"""
import argparse, json, random, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]; sys.path.insert(0, str(HERE))
import words
from ears import RATE, Ears, bare, cut, measure, plain, tighten
from radio import click, hiss, loudness, radio
from speak import CACHE, left, speak

# ------------------------------------------------------------------------------------------------ the voice: only here
VOICES = {
    'orus': dict(model='google/gemini-3.8-flash-tts', voice='Orus', instructions=(
        'A male Scottish rally co-driver, strapped into the seat of a rally car at full speed on a gravel stage, shouting pace notes into the helmet microphone over a screaming engine. '
        'Loud projected voice from the chest, staccato, very fast, jolted by the bumps, a little breathless, completely focused. Words run straight into each other with no pauses inside a call. '
        'Never a narrator, never relaxed, never theatrical.')),
    'liam': dict(model='elevenlabs/eleven-v4', voice='liam', prefix='[strong Scottish accent] [shouting over engine noise] [fast, clipped, breathless] ', between='\n\n[pause]\n\n'),   # it needs to be told
}
VOICE = 'orus'
MANNER = {
    'call': ' Every line is one call: a full second of silence between two lines, none inside a line. Each call ends firm and falling, never like a question.',
    'word': ' Every line is one short word from a call: a full second of silence between two lines. Each is said firm and falling, never like a question.',
    'line': ' These lines are short remarks between the calls: the same loud voice, dry and kind. A full second of silence between two lines, none inside a line.',
}
RANDOM_SECONDS = 260     # how much of the random stages is said in whole notes; more costs memory
BITRATE = '32k'; BANK_RATE = 16000


def kind(key): return 'line' if key in words.LINES else 'word' if key in words.SINGLES else 'call'


def limit(key, before):
    """seconds the voice before this one took for the same words (its pieces and their joints): nobody may be slower"""
    if key in words.LINES: return 2.1 if not key.startswith('welcome') else 3.2
    clips = tuple(key.split('+')); have = frozenset(tuple(k.split('+')) for k in before); total, i = 0.0, 0
    while i < len(clips):
        n = next(n for n in (3, 2, 1) if clips[i:i + n] in have and i + n <= len(clips)); total += before['+'.join(clips[i:i + n])] + 0.04; i += n
    return total - 0.04


class Takes:
    """every take of every phrase: where it lies in which recording"""
    def __init__(self, name):
        self.voice = VOICES[name]; self.path = CACHE / f'takes-{name}.json'; self.all = json.loads(self.path.read_text()) if self.path.exists() else {}; self.sound = {}

    def ask(self, need, turn):
        """need: {key: how many more}. Eight or so lines share a request, in another company every time: that keeps the voice steady and evens out what the neighbours do"""
        rng = random.Random(turn * 1009 + len(self.all)); batches = []
        for k in ('call', 'word', 'line'):
            keys = [q for q in need if kind(q) == k for _ in range(need[q])]; rng.shuffle(keys); size = {'call': 8, 'word': 10, 'line': 7}[k]
            while keys:
                b = []; rest = []
                for q in keys: (b if len(b) < size and q not in b else rest).append(q)
                batches.append((k, b)); keys = rest
        v = self.voice
        def one(job):
            n, (k, batch) = job; text = v.get('prefix', '') + v.get('between', '\n\n').join(words.phrase(q) for q in batch)
            try: path = speak(v['model'], text, v['voice'], v['instructions'] + MANNER[k] if v.get('instructions') else None, take=turn * 1000 + n)   # a number of its own: two batches may say the same
            except RuntimeError as e:
                if 'SAFETY' not in str(e): raise
                print('  refused by the service, left out:', ' / '.join(words.phrase(q) for q in batch), flush=True); return batch, None, None
            x = sf.read(path)[0]; parts = cut(x, [words.guess(q) for q in batch]); return batch, path, parts
        bad = 0
        with ThreadPoolExecutor(10) as pool:
            for batch, path, parts in pool.map(one, enumerate(batches)):
                if not parts: bad += 1; continue
                for q, (a, b) in zip(batch, parts):
                    if not any(t['file'] == path.name and t['a'] == int(a) for t in self.all.get(q, [])): self.all.setdefault(q, []).append({'file': path.name, 'a': int(a), 'b': int(b)})
        print(f'  {len(batches)} requests, {bad} could not be cut apart', flush=True); self.save()

    def save(self): self.path.write_text(json.dumps(self.all))

    def clip(self, t, stretch=1.0):
        """the take without its long pauses, and `stretch` times as fast"""
        key = (t['file'], t['a'], round(stretch, 3))
        if key not in self.sound:
            f = CACHE / t['file']
            if f not in self.sound: self.sound[f] = sf.read(f)[0]
            x = bare(tighten(self.sound[f][t['a']:t['b']]))
            self.sound[key] = x if stretch < 1.005 else faster(x, stretch)
        return self.sound[key]

    def measure(self):
        todo = [t for ts in self.all.values() for t in ts if t.get('measured') != 3]
        with ThreadPoolExecutor(8) as pool: 
            for t, m in zip(todo, pool.map(lambda t: measure(self.clip(t)), todo)): t.update(m, measured=3)
        self.save()


def faster(x, by):
    """the same pitch in less time"""
    y = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', f'atempo={by:.4f}', '-f', 'f32le', '-'], input=np.pad(x, (0, RATE // 20)).astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    y = np.frombuffer(y, np.float32).astype(float); return y[:int(len(x) / by)]


# ------------------------------------------------------------------------------------------------ the choice
class Choice:
    def __init__(self, takes, before):
        self.takes, self.before = takes, before; spoken = [(k, t) for k, ts in takes.all.items() if kind(k) != 'line' for t in ts]
        self.pitch = float(np.median([t['pitch'] for _, t in spoken])); a = np.array([[1, words.syllables(words.phrase(k)), words.phrase(k).count(',')] for k, _ in spoken], float); y = np.array([t['seconds'] for _, t in spoken])
        fit = np.linalg.lstsq(a, y, rcond=None)[0]
        for _ in range(8): r = 1 / np.maximum(0.03, np.abs(y - a @ fit)); fit = np.linalg.lstsq(a * r[:, None] ** 0.5, y * r ** 0.5, rcond=None)[0]   # the middle one, not the mean
        self.pace = fit; c = np.array([t['tone'] for _, t in spoken]); self.tone = np.median(c, 0); self.spread = np.percentile(np.abs(c - self.tone), 68, 0)
        print(f'  pitch {55 * 2 ** (self.pitch / 12):.0f} Hz; a call takes {fit[0]:.2f} s + {fit[1]:.3f} a syllable + {fit[2]:.3f} a comma', flush=True)

    def stretch(self, key, t):
        """how much faster the take has to be to keep the pace of the others, and to be done sooner than the old voice was"""
        usual = float(self.pace @ [1, words.syllables(words.phrase(key)), words.phrase(key).count(',')]); most = limit(key, self.before)
        if kind(key) == 'line': return max(1.0, t['seconds'] / (most * 0.97))
        return max(1.0, min(1.12, t['seconds'] / (usual * 1.04)), t['seconds'] / (most * 0.95))

    def cost(self, key, t):
        """what is wrong with a take; small is good"""
        free = 3.0 if kind(key) == 'line' else 0.0; far = max(0.0, abs(t['pitch'] - self.pitch) - free); fast = self.stretch(key, t); usual = float(self.pace @ [1, words.syllables(words.phrase(key)), words.phrase(key).count(',')])
        hurry = max(0.0, usual / t['seconds'] - 1.18) if kind(key) != 'line' else 0
        up = max(0.0, min(8, t['rise'] + 0.5)) if abs(t['end']) < 9 else 1.0   # a pitch far from the middle is the measure's mistake, not his
        return far ** 1.5 * 0.45 + up * 0.6 + max(0.0, min(8, t['end'] + 2)) * 0.4 + max(0.0, min(6, t['last'] + 0.5)) * 0.6 + max(0, fast - 1.02) * 14 + max(0, fast - 1.16) * 60 + hurry * 8 + float(np.mean(np.abs((np.array(t['tone']) - self.tone) / self.spread))) * 0.8

    def ranked(self, key): return sorted(self.takes.all.get(key, []), key=lambda t: self.cost(key, t))

    def clean(self, key, t): return self.takes.clip(t, self.stretch(key, t))


class Studio:
    def __init__(self, name):
        self.name, self.pairs = name, {}; self.before = json.loads((HERE / 'before.json').read_text()); self.takes = Takes(name); self.ears = Ears(CACHE / 'heard.json'); self.sent = {}; self.takes.measure()
        stage = [k for ks in words.fixed().values() for k in ks]; self.random = [k for k in words.blocks(RANDOM_SECONDS)]
        self.keys = list(dict.fromkeys([*stage, *self.random, *words.SINGLES, *words.LINES]))

    def sound(self, key, t):
        """the take as the game gets it"""
        k = (key, t['file'], t['a'])
        if k not in self.sent: self.sent[k] = radio(self.choice.clean(key, t))
        return self.sent[k]

    def plainly(self, key, t):
        """the take without the radio, as loud as the others"""
        x = self.choice.clean(key, t); return x * 10 ** ((-20 - loudness(x)) / 20)

    def company(self, number=1):
        """two calls that are played to the recogniser before every clip: alone it takes "right six" for "rate six", as nobody would who hears calls all day.
        The first pair it always understands is kept, so that nothing has to be heard again when better takes come in. Pair 1 is for choosing; check.py listens with pair 2"""
        if number in self.pairs: return self.pairs[number]
        file = CACHE / f'company-{self.name}{"" if number == 1 else f"-{number}"}.json'; c = self.choice; sounds = {'clean': self.plainly, 'radio': self.sound}; gap = np.zeros(int(0.55 * RATE))
        def lead(pair, how): return np.concatenate([q for k, t in pair for q in (sounds[how](k, t), gap)])
        if file.exists(): pair = json.loads(file.read_text())
        else:
            long = [k for k in self.keys if kind(k) == 'call' and k.count('+') >= 3 and c.ranked(k)]; random.Random(6 + number).shuffle(long); probe = ['right6', '40', 'into+left3', 'dip', 'right4', 'caution']
            for k, l in zip(long[::2], long[1::2]):
                pair = [(k, c.ranked(k)[0]), (l, c.ranked(l)[0])]; want = plain(words.phrase(k) + ' ' + words.phrase(l))
                if all(plain(h).startswith(want) for how in sounds for h in self.ears.hear([np.concatenate([lead(pair, how), sounds[how](q, c.ranked(q)[0])]) for q in probe])): break
            else: raise SystemExit('the recogniser understands no pair of calls of this voice')
            file.write_text(json.dumps(pair))
        self.pairs[number] = {how: lead(pair, how) for how in sounds} | {'said': plain(' '.join(words.phrase(k) for k, _ in pair))}; print('  heard after:', ' '.join(words.phrase(k) for k, _ in pair), flush=True); return self.pairs[number]

    def right(self, clips, keys, how, number=1, later=0.0):
        """what the recogniser hears after the two calls it knows, and whether that is, word for word, the right thing. later: seconds more of silence in between; enough to make it a new hearing"""
        pair = self.company(number); heard = self.ears.hear([np.concatenate([pair[how], np.zeros(int(later * RATE)), x]) for x in clips]); return heard, [plain(h) == pair['said'] + plain(words.phrase(k)) for h, k in zip(heard, keys)]

    HEARINGS = [(how, later) for later in (0.0, 0.005, 0.011, 0.023) for how in ('clean', 'radio')]

    def best(self, tries=8, worst=99.0):
        """for every phrase its best take, and the phrases that have no good one. One hearing says little: the recogniser is right about a middling take four times out of five, and whoever picks
        by one hearing picks the lucky ones. So every take is heard eight times, and the first that is right each time wins; where there is none, the one that is right most often"""
        self.choice = c = Choice(self.takes, self.before); ranked = {k: [t for t in c.ranked(k) if c.cost(k, t) < (worst if kind(k) != 'line' else worst + 2)] for k in self.keys}; got, self.votes, self.first = {}, dict.fromkeys(self.keys, 0), {}; all_ = len(self.HEARINGS)
        for n in range(tries):
            now = [(k, ranked[k][n]) for k in self.keys if self.votes[k] < all_ and n < len(ranked[k])]
            if not now: break
            sums = np.zeros(len(now), int); wrong = {}
            for a in range(0, all_, 2):   # one clean, one on the radio; who fails twice early is not heard further
                on = [i for i in range(len(now)) if a - sums[i] < 2]; keys = [now[i][0] for i in on]
                for how, later in self.HEARINGS[a:a + 2]:
                    for i, h, ok in zip(on, *self.right([(self.plainly if how == 'clean' else self.sound)(*now[i]) for i in on], keys, how, later=later)): sums[i] += ok; ok or wrong.setdefault(now[i][0], []).append(h[-34:])
            for i, (k, t) in enumerate(now):
                if sums[i] > self.votes[k]: got[k], self.votes[k] = t, int(sums[i])
            for k, h in wrong.items(): self.first.setdefault(k, []).append(h)
            print(f'  {len(now)} takes listened to: {sum(sums == all_)} right all {all_} times, {sum(sums == all_ - 1)} all but once', flush=True)
        return got, [k for k in self.keys if self.votes[k] < all_]


# ------------------------------------------------------------------------------------------------ the banks
def tick():
    """sits at 0.1 s in every bank, so that the game can see how much silence a decoder left in front"""
    n = int(0.003 * RATE); t = (np.arange(n) - n // 2) / RATE; return 0.8 * np.cos(2 * np.pi * 900 * t) * np.hanning(n)


def pack(name, clips, sheet):
    x = np.zeros(int(0.35 * RATE)); k = tick(); at = int(0.1 * RATE) - len(k) // 2; x[at:at + len(k)] = k; parts, n = [x], len(x); sheet[name] = {}
    for key, y in clips.items():
        sheet[name][key] = [round(n / RATE, 4), round(len(y) / RATE, 4)]; gap = np.zeros(int(0.05 * RATE) + -(n + len(y)) % 24); parts += [y, gap]; n += len(y) + len(gap)
    parts.append(np.zeros(int(0.15 * RATE))); wav, out = CACHE / f'{name}.wav', CACHE / f'{name}.mp3'; sf.write(wav, np.concatenate(parts), RATE, subtype='FLOAT')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ar', str(BANK_RATE), '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', BITRATE, '-compression_level', '0', '-map_metadata', '-1', '-fflags', '+bitexact', str(out)], check=True)
    return out, n / RATE


def deliver(studio, got):
    """one bank for every fixed stage, one for random stages, one that is always there"""
    sheet, made = {}, []; s = lambda k: studio.sound(k, got[k])
    common = {k: s(k) for k in [*words.SINGLES, *words.LINES] if k in got}; common |= {'switchon': click(True), 'switchoff': click(False), 'line': hiss()}
    made.append(pack('voice-common', common, sheet))
    for stage, keys in words.fixed().items(): made.append(pack(f'voice-{stage}', {k: s(k) for k in dict.fromkeys(keys) if k in got and k not in common}, sheet))
    made.append(pack('voice-random', {k: s(k) for k in studio.random if k in got and k not in common}, sheet))
    to = ROOT / 'assets/audio'; size = 0
    for out, seconds in made: data = out.read_bytes(); (to / out.name).write_bytes(data); size += len(data); print(f'  {out.name:22} {seconds:6.1f} s {len(data) / 1000:6.0f} kB')
    (to / 'codriver.json').write_text(json.dumps(sheet, separators=(',', ':')) + '\n'); print(f'  together {sum(q for _, q in made):.0f} s, {size / 1e6:.2f} MB')


def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0]); p.add_argument('--voice', default=VOICE, choices=VOICES); p.add_argument('--takes', type=int, default=3); p.add_argument('--rounds', type=int, default=6); p.add_argument('--pack', action='store_true'); p.add_argument('--most', type=float, default=2.0, help='dollars this run may spend')
    a = p.parse_args(); studio = Studio(a.voice); money = left() if not a.pack else 0
    print(f'{len(studio.keys)} phrases, voice {a.voice}' + ('' if a.pack else f', {money:.2f} dollars there'), flush=True); need = {k: a.takes - len(studio.takes.all.get(k, [])) for k in studio.keys}
    for turn in range(a.rounds):
        need = {k: n for k, n in need.items() if n > 0}
        if need and not a.pack:
            if money - left() > a.most: print('  that is enough money'); break
            studio.takes.ask(need, 100 + turn)
        studio.takes.measure(); got, without = studio.best(worst=99 if a.pack or turn == a.rounds - 1 else 4.5 + turn); print(f'  round {turn + 1}: {len(studio.keys) - len(without)} of {len(studio.keys)} are right every time', flush=True)
        if not without or a.pack: break
        need = {k: 3 for k in without}
    for k in without: print(f'  right {studio.votes[k]} times of {len(studio.HEARINGS)}:', k, '|', words.phrase(k), '|', studio.first.get(k, [])[:2])
    whole = {k for ks in words.fixed().values() for k in ks}
    for k in without:   # a whole note for random stages that is seldom understood is worse than its pieces, and the game joins those by itself
        if k in got and studio.votes[k] * 2 < len(studio.HEARINGS) and k not in whole and kind(k) == 'call': del got[k]; print('  left out, the game says it in pieces:', words.phrase(k))
    deliver(studio, got)
    if not a.pack: print(f'  spent {money - left():.2f} dollars')
    return len(without)


if __name__ == '__main__': sys.exit(main())
