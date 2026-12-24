"""Auditions for the co-driver, second round: very different ways to get a performance and not a reading.

    cache/audio/codriver-venv/bin/python art/audio/codriver/audition.py probe        asks for every route below and measures it
    cache/audio/codriver-venv/bin/python art/audio/codriver/audition.py build        the six for the ear, in the car and on the bad radio
"""
import base64, hashlib, json, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

import words
from ears import RATE, Ears, bare, cut, level, pitch, plain, runs, tighten
from radio import crappy, loudness, openline, opening, squelch
from speak import CACHE, URL, _headers, left, speak

HERE = Path(__file__).resolve().parent
CALLS = ['right6+overcrest+30', 'right4+long+tightens+70', 'left2+dontcut+40', 'jump+120', 'caution+hairpinright+into+left1+tightens', 'left4+200']   # all six are said on the ten stages
# the melody lies in the spelling, the capitals and the marks; the direction for each kind of call stands before it
SCORE = [
    ('thrown out with glee, grinning, fast', 'Right SIX over CREST! Thirty!'),
    ('the word "long" is stretched and leaned on, then "tightens" squeezes up higher and harder', 'Right four, LOOONG... TIGHTENS! Seventy!'),
    ('barked, sharp, an order', "Left two! DON'T CUT! Forty!"),
    ('a whoop, half laughing, the number rattled off', 'JUMP! One twenty!'),
    ('alarmed, climbing in pitch and loudness all the way, this one really matters', 'CAUTION! Hairpin RIGHT! Into left ONE, TIGHTENS!'),
    ('relieved, quick, breathless, tossed away', 'Left four, two HUNDRED!'),
]
SCENE = ('{who}, a rally co-driver, strapped into a bucking rally car flat out on a gravel forest stage. The engine is screaming, so every word is SHOUTED at the top of the lungs into the helmet microphone, over the noise, '
         'to the driver in the next seat. Real live in-car recording, not a studio. Huge energy, adrenaline, the voice cracks and strains, gulps of breath between the calls, now and then a grin. '
         'The melody jumps wildly: every call has a completely different tune. Easy fast calls are thrown out with glee; "long" is stretched; "tightens" squeezes upwards; "don\'t cut" is barked; caution and hairpins climb in pitch and loudness; distances are rattled off. '
         'Never read, never a narrator, never a sat-nav, never a film trailer.')
G, E4, IN = 'google/gemini-3.8-flash-tts', 'elevenlabs/eleven-v4', 'inworld/inworld-tts-2'


def stretch(model, voice, who, take=0):      # all six in one go: one arc of tension
    return lambda: [(speak(model, '\n\n'.join(f'[{d}] {t}' for d, t in SCORE), voice, SCENE.format(who=who) + ' A full second of silence between two calls, no gap inside a call. The words in square brackets are directions, never spoken.', take=take), CALLS)]


def each(model, voice, who, take=0):         # every kind of call directed by itself
    def go():
        with ThreadPoolExecutor(6) as pool: return list(pool.map(lambda q: (speak(model, q[1][1], voice, SCENE.format(who=who) + f' This one call: {q[1][0]}.', take=take), [q[0]]), zip(CALLS, SCORE)))
    return go


TAGS = ['[shouting] [excited]', '[shouting] [strained]', '[shouting] [angry]', '[laughs] [shouting] [excited]', '[panicked] [shouting]', '[out of breath] [shouting]']
def tagged(voice, accent, take=0, model=E4): return lambda: [(speak(model, '\n\n[pause]\n\n'.join(f'[{accent}] {g} {t}' for g, (_, t) in zip(TAGS, SCORE)), voice, take=take), CALLS)]


def inworld(voice, accent, take=0):
    def go():
        with ThreadPoolExecutor(6) as pool: return list(pool.map(lambda q: (speak(IN, f'[shouting at the top of the lungs in a loud rally car, {accent}, {q[1][0]}] {q[1][1]}', voice, take=take), [q[0]]), zip(CALLS, SCORE)))
    return go


def marks(model, voice=None, take=0):        # plain directions in square brackets
    def go():
        with ThreadPoolExecutor(6) as pool: return list(pool.map(lambda q: (speak(model, f'[shouting over a screaming engine, British rally co-driver, {q[1][0]}] {q[1][1]}', voice, take=take), [q[0]]), zip(CALLS, SCORE)))
    return go


def actor(model, voice, who, take=0):
    """a chat model that speaks: it is told to act the scene, in one go"""
    def go():
        ask = {'model': model, 'modalities': ['text', 'audio'], 'audio': {'voice': voice, 'format': 'pcm16'}, 'stream': True, 'messages': [
            {'role': 'system', 'content': 'You are a voice actor in a recording booth. Perform exactly the script you are given, in character, with full physical effort. Never add, change or comment on a word.'},
            {'role': 'user', 'content': SCENE.format(who=who) + '\n\nPerform these six calls in one take, a second of silence between them. The parts in brackets are directions, do not speak them.\n\n' + '\n\n'.join(f'({d}) {t}' for d, t in SCORE)}]}
        out = CACHE / (hashlib.sha256(json.dumps([ask, take], sort_keys=True).encode()).hexdigest()[:20] + '.wav')
        if not out.exists():
            pcm = b''
            with urllib.request.urlopen(urllib.request.Request(URL + '/chat/completions', data=json.dumps(ask).encode(), headers=_headers(), method='POST'), timeout=180) as r:
                for line in r:
                    if line.startswith(b'data: {'):
                        for c in json.loads(line[6:]).get('choices', []): pcm += base64.b64decode(((c.get('delta') or {}).get('audio') or {}).get('data') or '')
            if not pcm: raise RuntimeError('no sound came back')
            sf.write(out, np.frombuffer(pcm[:len(pcm) // 2 * 2], np.int16) / 32768, RATE)
        return [(out, CALLS)]
    return go


ROUTES = {
    'g-fenrir-scot': stretch(G, 'Fenrir', 'A wiry excitable Scotsman of thirty'), 'g-puck-irish': stretch(G, 'Puck', 'A cheeky young Irishman'), 'g-zephyr-scot': stretch(G, 'Zephyr', 'A fierce young Scottish woman'),
    'g-sadachbia-ulster': stretch(G, 'Sadachbia', 'A lively man from Northern Ireland'), 'g-laomedeia-irish': stretch(G, 'Laomedeia', 'A quick, bright Irish woman'), 'g-algenib-scot': stretch(G, 'Algenib', 'A gruff old Scotsman with a rasp'),
    'e-fenrir-scot': each(G, 'Fenrir', 'A wiry excitable Scotsman of thirty'), 'e-puck-irish': each(G, 'Puck', 'A cheeky young Irishman'), 'e-leda-welsh': each(G, 'Leda', 'A young Welsh woman with a big voice'),
    'x-callum-scot': tagged('callum', 'strong Scottish accent'), 'x-lily-brit': tagged('lily', 'British accent'), 'x-charlie-irish': tagged('charlie', 'strong Irish accent'),
    'i-hamish': inworld('Hamish', 'Scottish accent'), 'i-aoife': inworld('Aoife', 'Irish accent'), 'i-niamh': inworld('Niamh', 'Irish accent'), 'i-callum': inworld('Callum', 'Scottish accent'), 'i-alistair': inworld('Alistair', 'British accent'),
    'a-fable': actor('openai/gpt-audio', 'fable', 'A wiry excitable Englishman'), 'a-ballad-mini': actor('openai/gpt-audio-mini', 'ballad', 'A wiry excitable Scotsman'), 'a-ash-mini': actor('openai/gpt-audio-mini', 'ash', 'A roaring Irishman'),
    'f-drama': marks('fish-audio/drama-3'), 'f-s2': marks('fish-audio/s2-pro'),
    'v-oliver-excited': lambda: [(speak('mistralai/voxtral-mini-tts-3-1', t, 'gb_oliver_excited'), [k]) for k, (_, t) in zip(CALLS, SCORE)],
}


def clips(name):
    """{call: clip without breath and long pauses}"""
    out = {}
    for path, keys in ROUTES[name]():
        x = sf.read(path)[0]; x = x if x.ndim == 1 else x.mean(1); parts = cut(x, [words.guess(k) for k in keys]) if len(keys) > 1 else [(0, len(x))]
        if not parts: raise RuntimeError(f'cannot be cut apart ({len(x) / RATE:.1f} s)')
        for k, (a, b) in zip(keys, parts): out[k] = bare(tighten(x[a:b], 0.11))
    return out


def tune(got):
    """how much the melody moves: inside a call and from call to call (semitones), and how loudness differs"""
    p = {k: pitch(x) for k, x in got.items()}; p = {k: q[~np.isnan(q)] for k, q in p.items()}; mid = [np.median(q) for q in p.values() if len(q)]
    return {'hz': 55 * 2 ** (np.median(mid) / 12), 'inside': float(np.mean([np.subtract(*np.percentile(q, [92, 8])) for q in p.values() if len(q) > 5])), 'between': float(np.std(mid)), 'seconds': sum(len(x) for x in got.values()) / RATE}


def probe(names):
    money = left(); ears = Ears(CACHE / 'heard2.json'); done = {}
    def one(n):
        try: return clips(n)
        except Exception as e: return str(e)[:220]
    with ThreadPoolExecutor(12) as pool: found = dict(zip(names, pool.map(one, names)))
    good = {n: g for n, g in found.items() if isinstance(g, dict)}; flat = [(n, k, x) for n, g in good.items() for k, x in g.items()]
    heard = ears.hear([np.pad(x * 10 ** ((-20 - loudness(x)) / 20), 4800) for _, _, x in flat]); said = {(n, k): h for (n, k, _), h in zip(flat, heard)}
    for n in names:
        if n not in good: print(f'{n:20} FAILED {found[n]}'); continue
        t = tune(good[n]); right = sum(plain(said[n, k]) == plain(words.phrase(k)) for k in good[n]); print(f"{n:20} right {right}/6  {t['hz']:4.0f} Hz  melody inside {t['inside']:4.1f}  between {t['between']:3.1f}  {t['seconds']:4.1f} s | " + ' | '.join(said[n, k] for k in good[n]))
    print(f'spent {money - left():.3f}')


# ------------------------------------------------------------------------------------------------ for the ear
URGENT = [0.0, 1.0, 1.0, 0.5, 2.0, 0.0]      # dB: what matters is louder
JOY, FEAR = 'a whoop of joy, no laughing, the number rattled off', SCORE[4][0]
def again(voice, who, call, how, take=1): i = CALLS.index(call); return lambda: speak(G, SCORE[i][1], voice, SCENE.format(who=who) + f' This one call: {how}.', take=take)
SIX = {      # name by what one hears: (route, {call: a better take of it})
    '1-shouting-ulsterman': ('g-sadachbia-ulster', {}),
    '2-fiery-englishwoman': ('x-lily-brit', {}),
    '3-roaring-scotsman': ('e-fenrir-scot', {'jump+120': again('Fenrir', 'A wiry excitable Scotsman of thirty', 'jump+120', JOY, 2)}),
    '4-breathless-scotswoman': ('g-zephyr-scot', {}),
    '5-bellowing-englishman': ('x-callum-scot', {'jump+120': lambda: speak(E4, '[strong Scottish accent] [shouting] [excited] JUMP! One twenty!', 'callum', take=1)}),
    '6-cheeky-irishman': ('e-puck-irish', {CALLS[4]: again('Puck', 'A cheeky young Irishman', CALLS[4], FEAR + '. The first word is "caution", clearly')}),
}


def performance(name):
    """the six calls, at most 15 % faster than they were said where the game has no more time"""
    from make import faster, limit
    before = json.loads((HERE / 'before.json').read_text()); route, better = SIX[name]; got = clips(route) | {k: bare(tighten(sf.read(f())[0])) for k, f in better.items()}; out = {}
    for k in CALLS: x = tighten(got[k]); by = min(1.15, len(x) / RATE / limit(k, before)); out[k] = faster(x, by) if by > 1.01 else x
    return out


def holes(x):
    """where a drop-out takes no word away: the gaps between two words"""
    e = level(x); return [(a / 100, b / 100) for a, b, v in runs(e > np.percentile(e, 95) * 0.12) if not v and a > 4 and b < len(e) - 4 and b - a >= 4]


def incar(calls, strength, bed, urgent=URGENT, gap=0.62, after=lambda k, v: v):
    """one message for every call, each with the line opening and shutting, over engine and gravel"""
    a, z, line = opening(strength), squelch(strength), openline(2.0, strength); n = int(sum(len(x) for x in calls.values()) + len(calls) * (len(a) + len(z)) + RATE * (0.7 + (len(calls) - 1) * gap + 0.7)); y, duck = np.zeros(n), np.ones(n); at = int(0.7 * RATE)
    for i, (k, x) in enumerate(calls.items()):
        v = after(k, crappy(x, strength, -16.5 + urgent[i], holes(x))); start = at
        for q, over in ((a, 0.012), (v, 0.004), (z, 0)): y[at:at + len(q)] += q; at += len(q) - int(over * RATE)
        m = at - start; y[start:at] += np.resize(line, m) * 0.5; duck[max(0, start - 600):at - len(z) // 2] = 0.63; at += int(gap * RATE)
    return y + bed[:n] * np.convolve(duck, np.ones(1200) / 1200, 'same')


def lufs(file): return float(subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(file), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr.rsplit('I:', 1)[1].split()[0])


def save(y, out, want=-16.0):
    """every file equally loud"""
    out.parent.mkdir(parents=True, exist_ok=True); wav = out.with_suffix('.wav'); gain = 1.0
    for _ in range(3):
        z = y * gain; z = np.where(np.abs(z) < 0.7, z, np.sign(z) * (0.7 + 0.18 * np.tanh((np.abs(z) - 0.7) / 0.18))); sf.write(wav, z, RATE); got = lufs(wav); gain *= 10 ** ((want - got) / 20)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ar', '44100', '-map_metadata', '-1', '-b:a', '128k', str(out)], check=True); wav.unlink(); return round(lufs(out), 1)


def build(best):
    from incar import bed
    road = bed(26); to = HERE / 'auditions/round2'
    for name in SIX: y = incar(performance(name), 'bad', road); print(f'{name:28} {len(y) / RATE:4.1f} s {save(y, to / (name + ".mp3"))} LUFS', flush=True)
    calls = performance(best)
    for file, strength in (('radio-a-mild', 'mild'), ('radio-c-awful', 'awful')): print(f'{file:28} {save(incar(calls, strength, road), to / (file + ".mp3"))} LUFS')


if __name__ == '__main__':
    if sys.argv[1] == 'build': build(sys.argv[2] if len(sys.argv) > 2 else '1-shouting-ulsterman')
    if sys.argv[1] == 'probe': probe(sys.argv[2:] or list(ROUTES))
