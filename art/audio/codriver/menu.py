"""The words of the menus, for a child who is learning to read: the same person as on the radio, but close by, clear and friendly.

    cache/audio/codriver-venv/bin/python art/audio/codriver/menu.py rory [--takes 2] [--rounds 4] [--check]

Reads menu.json (id -> text), writes voice-words.mp3 beside the banks of the voice in cache/audio/codriver/out, its places into codriver.json, and hears the finished file once more, cut up as the game does it.
What has been said is not asked again: after a change in menu.json only the new texts are.
"""
import argparse, json, random, re, subprocess, unicodedata
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher

import numpy as np
import soundfile as sf

import words
from ears import HOP, RATE, Ears, bare, cut, level, measure, tighten
from make import CACHE, HERE, OUT, RUDE, encode, tick
from radio import loudness
from speak import allowed, left, speak, used
from voices import VOICES, Voice

SCENE = ('{who}, off duty now, kneels beside a six-year-old child who is just learning to read, and reads the words on a game\'s menu aloud with the child. Close by, quiet room, no shouting at all. Warm, friendly, a smile in the voice; '
         'every word clear, whole and unhurried, natural accent, falling at the end. A full second of silence between two lines, nothing added. Never a narrator, never an advertisement.')
LEVEL = -18.0; MANY = {'word': 10, 'lesson': 4, 'name': 5}; MOST = 11_500_000      # bytes for all banks of a voice together
# said as in their own country, and where the recogniser knows the language, listened to in it
ABROAD = {'Järvilinna': 'fi', 'Kultaharju': 'fi', 'Norrfjäll': 'sv', 'Vintermyra': 'sv', 'Col des Aigles': 'fr', "Pas de l'Orage": 'fr', 'Trophée': 'fr', 'Serra do Pó': 'pt', 'Terra Rossa': 'it', 'Dorata': 'it', 'Lama': 'it', 'Dado': 'it', 'Centopiedi': 'it', 'Millepiedi': 'it', 'Sbuffo': 'it', 'Pietrisco': 'it', 'Soprabito': 'it', 'Organetto': 'it', 'Margherita': 'it', 'Givre': 'fr', 'Bousculade': 'fr', 'Bock': 'de',
          'Fubuki': 'ja', 'Oni': 'ja', 'Hanamori': 'ja', 'Kitsune Pass': 'ja', 'Baram': 'ko', 'Eldvik': 'is', 'Svartidal': 'is', 'Tembo Plains': 'sw', 'Kiboko Ford': 'sw'}
SPEAKS = {'fi': 'Finnish', 'sv': 'Swedish', 'fr': 'French', 'pt': 'Portuguese', 'it': 'Italian', 'de': 'German', 'ja': 'Japanese', 'ko': 'Korean', 'is': 'Icelandic', 'sw': 'Swahili'}; LISTENS = ('fi', 'sv', 'fr', 'pt', 'it', 'de')
MADEUP = re.compile('Glen Corrie|Lotta Speed|Sid Ways|Mudwina|Axel Grease|Hans Brake|Gran Torque|Pip$|Tarn$|Carrick|The prize is the|Brushweiler|Crocula|Rallysaurus|Veikko|Dafter|Parp$|Dai$|Ben Slippy')      # nobody knows how to spell them


def written(text):
    """what a recogniser and a menu may spell differently is the same"""
    t = ''.join(c for c in unicodedata.normalize('NFD', text.lower().replace('’', "'").replace("'", '').replace('co-dr', 'codr')) if not unicodedata.combining(c)); t = re.sub(r'[^a-z0-9]+', ' ', t).strip().replace('twenty five', '25').replace('rock it', 'rocket')
    n = {'one': '1', 'two': '2', 'to': '2', 'too': '2', 'three': '3', 'four': '4', 'for': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10', 'first': '1st', 'second': '2nd', 'third': '3rd', 'fourth': '4th', 'forth': '4th', 'fifth': '5th', 'sixth': '6th', 'seventh': '7th', 'eighth': '8th', 'twentyfive': '25',
         'tyre': 'tire', 'tyres': 'tires', 'colour': 'color', 'colours': 'colors', 'centre': 'center', 'grey': 'gray', 'metres': 'meters', 'licence': 'license', 'nought': 'naught', 'ok': 'okay', 'pooh': 'poo', 'dynos': 'dinos', 'whoopie': 'whoopee', 'whoopy': 'whoopee', 'flic': 'flick', 'horne': 'horn', 'won': '1', 'past': 'passed', 'reign': 'rain', 'break': 'brake', 'breaks': 'brakes', 'wetmore': 'wetmoor', 'more': 'moor',
         'kilometres': 'kilometers', 'twostep': '2step', 'leek': 'leak', 'leeks': 'leaks', 'hare': 'hair', 'flatpack': 'flatpak', 'soul': 'sole', 'soultrader': 'soletrader', 'crock': 'croc', 'seti': 'settee', 'dai': 'die', 'hi': 'high', 'see': 'c'}
    return re.sub(r'(.)\1+', r'\1', ''.join(n.get(w, w) for w in t.split()))      # "Goooal!"


# where his accent leads others astray: how it has to sound
HINTS = {'rally': '"rally" rhymes with "Sally"', 'bend': '"bend" has the short e of "bed"', 'horn': '"horn" begins with a clearly breathed h', 'lake': '"lake" rhymes with "cake", long and clear', 'race': '"race" rhymes with "face", long and clear', 'brake': '"brake" rhymes with "cake"', 'metal': '"metal" rhymes with "kettle"',
         'lamps': '"lamps" has the open a of "cat"', 'eighth': '"eighth" is a long "ay" and then a clear t and th', 'Oni': '"Oni" is said "OH-nee"', 'won': '"won it" is said "wun it"',
         'medal': '"medal" rhymes with "pedal", with a soft d and never a t', '^hill': '"hill" is short, as in "ill", and not "he will"', 'kettle': '"kettle" has the short e of "bed"', 'mouse': '"mouse" rhymes with "house"', 'room': '"room" has a long oo', '^place': '"place" rhymes with "face"', 'Fabian': '"Fabian" is said "FAY-bee-un"', 'Torque': '"Torque" rhymes with "fork"',
         'Veikko': '"Veikko" is a Finnish name and said "VAY-koh"'}


def alike(heard, text): return SequenceMatcher(None, written(heard), written(text), False).ratio()


def seconds(text): return 0.25 + 0.21 * words.syllables(re.sub(r'\d+', ' twenty five ', text))


def prompt(x):
    """a word comes at once: at most a hundredth of a second before its first sound. An h or an f is very soft and belongs to it: "horn" without its h is another word"""
    e = level(x, HOP // 4); on = np.flatnonzero(e > e.max() * 0.012)[0] * (HOP // 4); a = max(0, on - int(0.006 * RATE)); x = x[a:].copy(); n = int(0.004 * RATE); x[:n] *= np.linspace(0, 1, n); return x


def main():
    p = argparse.ArgumentParser(); p.add_argument('voice', choices=VOICES); p.add_argument('--takes', type=int, default=2); p.add_argument('--rounds', type=int, default=4); p.add_argument('--again', default='', help='ids, with commas: these are said anew, and have to be understood twice'); p.add_argument('--check', action='store_true', help='only hear the finished file'); a = p.parse_args(); v = Voice(a.voice); money = used()
    texts = {k: t for k, t in json.loads((HERE / 'menu.json').read_text()).items() if isinstance(t, str)}; name = lambda k: f'{k}|{texts[k]}'; loose = lambda k: texts[k] in ABROAD or MADEUP.search(texts[k]); long = lambda k: len(texts[k].split()) > 4
    file = CACHE / f'menu-{a.voice}.json'; takes = json.loads(file.read_text()) if file.exists() else {}; tongues = {q: Ears(CACHE / f'heard-{a.voice}-menu-{q}.json', q) for q in LISTENS}; ears = Ears(CACHE / f'heard-{a.voice}-menu.json'); to = OUT / a.voice

    def sound(k, t):
        x = sf.read(CACHE / t['file'], start=t['a'], stop=t['b'])[0]; x = prompt(bare(tighten(x, 0.3))); return (x * min(0.89 / np.abs(x).max(), 10 ** ((LEVEL - loudness(x)) / 20))).astype(np.float32)

    again = [k for k in a.again.split(',') if k]; assert all(k in texts for k in again), again

    def ask(turn, need):
        rng = random.Random(turn); jobs = []
        for size, keys in ((MANY['lesson'], [k for k in need if long(k)]), (MANY['word'], [k for k in need if not long(k) and texts[k] not in ABROAD]), (MANY['name'], [k for k in need if texts[k] in ABROAD])):
            rng.shuffle(keys); jobs += [keys[i:i + size] for i in range(0, len(keys), size)]
        def one(job):
            n, batch = job; said = [texts[k] if texts[k][-1] in '.!?' else texts[k].rstrip(' …') + '.' for k in batch]
            try:
                if v.how == 'tags': path = speak(v.model, f'[{v.who}] [warm, friendly, clear] ' + '\n\n[pause]\n\n'.join(said), v.voice, take=7000 + turn * 100 + n)
                else:
                    away = [f'"{texts[k]}" has a name from the {SPEAKS[ABROAD[texts[k]]]} language' for k in batch if texts[k] in ABROAD]; extra = f" Each foreign name is said properly, as people there do: {', '.join(away)}." if away else ''
                    how = [h for w, h in HINTS.items() if any(re.search(w, texts[k], 0 if w == 'Oni' else re.I) for k in batch)] if again or turn > 100 else []; extra += f" A child from any country has to understand it: {'; '.join(how)}." if how else ''
                    path = speak(v.model, '\n\n'.join(said), v.voice, SCENE.format(who=v.who) + extra, take=7000 + turn * 100 + n)
            except RuntimeError as e:
                if 'SAFETY' in str(e) or 'moderation' in str(e): return batch, None, None
                raise
            x = sf.read(path)[0]; return batch, path, cut(x, [seconds(texts[k]) for k in batch]) if len(batch) > 1 else [(0, len(x))]
        bad = 0
        try:
            with ThreadPoolExecutor(8) as pool:
                for batch, path, parts in pool.map(one, enumerate(jobs)):
                    bad += not parts
                    for k, (b, e) in zip(batch, parts or []): takes.setdefault(name(k), []).append({'file': path.name, 'a': int(b), 'b': int(e)})
        finally: file.write_text(json.dumps(takes))
        print(f'  {len(jobs)} requests, {bad} refused or not to be cut apart', flush=True)

    def tokens(text): return [q for w in re.findall(r"[^\W_]+", unicodedata.normalize('NFC', text.lower().replace('’', "'").replace("'", ''))) if (q := written(w))]

    def alone(keys, clips): return [(int(not RUDE.search(h) and (alike(h, texts[k]) > 0.7 if loose(k) else written(h) == written(texts[k]))), h) for k, h in zip(keys, ears.hear([np.pad(x, 4800) for x in clips]))]

    def once(keys, clips, seed):
        """[(1 if understood, what was heard)]. Six to a request with a pause between them, in a company of chance that explains nothing; only who is not clearly understood there is heard alone"""
        if len(keys) > 120: return [q for i in range(0, len(keys), 120) for q in once(keys[i:i + 120], clips[i:i + 120], seed + i)]      # in portions: that is less memory
        rng = random.Random(seed); order = list(range(len(keys))); rng.shuffle(order); own = [i for i in order if ABROAD.get(texts[keys[i]]) in LISTENS]; rest = [i for i in order if i not in set(own)]; groups = [rest[i:i + 6] for i in range(0, len(rest), 6)]; out = {}; pause = np.zeros(int(0.8 * RATE), np.float32)
        for g, h in zip(groups, ears.hear([np.concatenate([q for i in g for q in (clips[i], pause)]) for g in groups])):
            want, whose = [], []
            for i in g: w = tokens(texts[keys[i]]); want += w; whose += [i] * len(w)
            got = tokens(h); clean = dict.fromkeys(g, True)
            for tag, a1, a2, b1, b2 in SequenceMatcher(None, want, got, False).get_opcodes():
                if tag != 'equal':      # and whoever stands beside something that nobody said
                    for i in {whose[q] for q in range(max(0, a1 - (a1 == a2)), min(len(want), a2 + (a1 == a2)))}: clean[i] = False
            for i in g:
                if clean[i] and not RUDE.search(h): out[i] = (1, f'… {texts[keys[i]]} …')
        rest = [i for i in rest if i not in out]; out |= dict(zip(rest, alone([keys[i] for i in rest], [clips[i] for i in rest])))
        for q in LISTENS:
            at = [i for i in own if ABROAD[texts[keys[i]]] == q]
            for i, h in zip(at, tongues[q].hear([np.pad(clips[i], 4800) for i in at])): out[i] = (int(alike(h, texts[keys[i]]) > 0.72), h)
        return [out[i] for i in range(len(keys))]

    if not a.check:
        def cost(k, t): return 0.25 * abs(t['pitch'] - middle) + 3 * abs(np.log(t['seconds'] / seconds(texts[k]) / pace))      # the same person all the time, neither rushed nor dragged
        for k in again:
            for t in takes.get(name(k), []): t.pop('ok', None)
        for turn in range(a.rounds):
            need = {k: 3 if k in again else a.takes - len(takes.get(name(k), [])) for k in texts} if turn == 0 else dict.fromkeys((k for k in texts if not any(t.get('ok') == 1 for t in takes.get(name(k), []))), 2); need = {k: n for k, n in need.items() if n > 0}
            if not need and turn: break
            if need and allowed() < 0.002 * sum(need.values()): print(f'  that is enough money: {len(need)} texts would like to be said (again)'); break      # twice what one costs, for the bill comes late
            for i in range(max(need.values(), default=0)): made = len({t['file'] for ts in takes.values() for t in ts}); ask(1 + made, [k for k, n in need.items() if n > i])      # a number no request had before
            for k in texts:
                for t in takes.get(name(k), []):
                    if 'pitch' not in t: x = sound(k, t); t.update(pitch=measure(x)['pitch'], seconds=len(x) / RATE)
            every = [(k, t) for k in texts for t in takes.get(name(k), [])]; middle = float(np.median([t['pitch'] for _, t in every if t['pitch'] > 0])); pace = float(np.median([t['seconds'] / seconds(texts[k]) for k, t in every]))
            for n in range(max(map(len, takes.values()))):       # the best take first; the next one only where it was not understood
                now = [(k, left_[0]) for k in texts if not any(t.get('ok') == 1 for t in takes.get(name(k), [])) and (left_ := sorted((t for t in takes.get(name(k), []) if 'ok' not in t), key=lambda t: cost(k, t)))]
                if not now: break
                clips = [sound(k, t) for k, t in now]; got = once([k for k, _ in now], clips, n + 10 * turn); two = [i for i, (k, _) in enumerate(now) if k in again]; sure = dict(zip(two, alone([now[i][0] for i in two], [clips[i] for i in two])))
                for i, ((k, t), (ok, h)) in enumerate(zip(now, got)): t.update(ok=(ok + sure[i][0]) / 2, heard=[h, sure[i][1]]) if i in sure else t.update(ok=ok, heard=h)
                file.write_text(json.dumps(takes)); print(f"  round {turn + 1}: {len(now)} heard, {sum(any(t.get('ok') == 1 for t in takes.get(name(k), [])) for k in texts)} of {len(texts)} understood; spent {used() - money:.2f}", flush=True)
        good = {k: min(takes[name(k)], key=lambda t: (-t.get('ok', 0), cost(k, t))) for k in texts if takes.get(name(k))}
        for k, t in good.items():
            if t.get('ok') != 1: print(f"   not understood: {texts[k]} -> {[q.get('heard') for q in takes[name(k)]]}")
        to.mkdir(parents=True, exist_ok=True); x = np.zeros(int(0.35 * RATE)); q = tick(); at = int(0.1 * RATE) - len(q) // 2; x[at:at + len(q)] = q; parts, n, places = [x], len(x), {}
        for k, t in good.items(): y = sound(k, t); places[k] = [round(n / RATE, 4), round(len(y) / RATE, 4)]; gap = np.zeros(int(0.03 * RATE)); parts += [y, gap]; n += len(y) + len(gap)
        parts.append(np.zeros(int(0.15 * RATE))); wav = CACHE / f'words-{a.voice}.wav'; sf.write(wav, np.concatenate(parts).astype(np.float32), RATE, subtype='FLOAT')
        encode(wav, to / 'voice-words.mp3', RATE); wav.unlink()
        (CACHE / f'words-{a.voice}.json').write_text(json.dumps(places)); sheet = json.loads((to / 'codriver.json').read_text()); sheet['voice-words'] = places; (to / 'codriver.json').write_text(json.dumps(sheet, separators=(',', ':'), ensure_ascii=False) + '\n')

    # the finished file, as the game gets it
    places = json.loads((to / 'codriver.json').read_text())['voice-words']; x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', str(to / 'voice-words.mp3'), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
    x = np.roll(x, int(0.1 * RATE) - int(np.abs(x[:RATE // 4]).argmax())); keys = list(places); clips = [x[int(at * RATE):int((at + s) * RATE)] for at, s in places.values()]; got = once(keys, clips, 999); right = [q[0] for q in got]
    late = [int(np.flatnonzero(level(c, HOP // 4) > level(c, HOP // 4).max() * 0.05)[0]) * HOP / 4 / RATE * 1000 for c in clips]; edge = [level(c[-240:])[0] / np.percentile(level(c), 95) for c in clips]; all_ = sum(f.stat().st_size for f in to.glob('voice-*.mp3'))
    print(f"  finished file: {len(keys)} texts, {sum(s for _, s in places.values()):.0f} s, {(to / 'voice-words.mp3').stat().st_size / 1e6:.2f} MB, with the calls {all_ / 1e6:.2f} MB{' TOO MUCH' if all_ > MOST else ''}; missing {[k for k in texts if k not in places]}, no longer wanted {[k for k in places if k not in texts]}")
    print(f'  heard once more: {sum(right)} of {len(keys)} understood; before the first sound {np.median(late):.0f} ms, at most {max(late):.0f} ms ({keys[int(np.argmax(late))]}); loudest end {max(edge):.2f} ({keys[int(np.argmax(edge))]}); highest peak {max(np.abs(c).max() for c in clips):.2f}')
    for k, (ok, h) in zip(keys, got):
        if not ok: print(f'   not understood: {texts.get(k)} -> {h}')
    print(f'  spent {used() - money:.2f}, left {left():.2f}')


if __name__ == '__main__': main()
