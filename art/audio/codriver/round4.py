"""Auditions, fourth round: a granny who is really frail, a Welshman, a showman and the most patient man in the world.

    ... round4.py probe gran|dai|fabian|ravi [name ...]     asks for the samples, hears the words on the radio, and asks the listening model who that is and where from
    ... round4.py build [file ...]                          the files for the ear
"""
import json, re, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

import accents, words
from accents import ACCENT, ASK, CAR, G, IN, REST, WHO
from audition import E4, incar, save
from ears import RATE, Ears, bare, cut, measure, tighten
from frail import flutter, frail, size
from radio import crappy
from speak import CACHE, speak, used

HERE = Path(__file__).resolve().parent; E4T = E4 + '-turbo'
SPARROW = ('Ninety-three years old, tiny, light as a sparrow, holding on to her handbag with both hands. Her voice is high, thin and reedy and trembles all the time; there is hardly any breath behind it. She is short of breath, wheezes a little, runs out of air in the middle of a sentence and swallows its end. '
           'Terribly polite, quite unafraid, and secretly having the time of her life')
DAI = ('A huge, barrel-chested, booming Welshman of sixty with the projection of an old stage actor and a whole male-voice choir in his lungs. Every vowel is sung, every r is rolled, belly laughs break through, wild joy in every corner')
FABIAN = ('A flamboyant, gloriously theatrical showman of forty-five, straight out of pantomime and Saturday-night television: gasps, swoops, sparkle, drama over nothing, laid on with a trowel, and yet superb at his job. Lovable, warm and generous, the darling of every child in the theatre')
FENCE = ('A flamboyant, warm, hopelessly gossipy man of forty-five in a sequinned rally jacket, everybody\'s favourite neighbour. He leans over the garden fence with the best news of the week and simply cannot keep it to himself: sing-song, drawn-out vowels that swoop up and slide down, little gasps, a wagging finger, delighted horror, always half a giggle. Lovable, the darling of every child')
VALLEY = ('A huge, deep-voiced, boisterous Welshman of fifty-five with a barrel chest, who was born in a steel town by the sea and has never lived anywhere else. Warm and fiery, like the team talk in a rugby changing room five minutes before the match: fierce love, goosebumps, the voice swells from a growl to a roar and always comes from deep in the chest. Belly laughs, joy')
RAVI = ('The politest and most precise co-driver in the world, a well-spoken, gentle professional of thirty-five with a clear light voice, always right, whose driver simply does not listen. He stays courteous and exact, but his patience cracks a little more with every call: the voice climbs, almost breaks, and is pulled together again with dignity')
SMALL = ('the rally co-driver, belted into a rally car on a gravel forest stage. She cannot shout, she has never shouted in her life: she leans close to the microphone and calls the pace notes in her thin trembling old voice, as well as her little lungs allow, with small gasps for air between the calls. '
         'The calls themselves are quick, whole and clear: the side and the number are never swallowed. What she says in between is slower, wobbly, breathless, with an "ooh" that quivers. A real very old lady, recorded in the car. Never pitiful, never ill, never a witch, never a cartoon, never a younger actress. ')
PATIENT = ('the rally co-driver, strapped into a bucking rally car flat out on a gravel forest stage. The engine is screaming, so he raises his voice into the helmet microphone. He reads every pace note in time, crisp and exact, and every one a little more desperately than the last, because the driver has ignored the one before. '
           'Real live in-car recording. Very funny because he means every word. Never angry, never rude, never an impression, never a narrator. ')
GOSSIP = ('the rally co-driver in a bucking rally car on a gravel forest stage, talking into the helmet microphone to his dearest friend, who is driving. He calls the pace notes in exactly the voice in which he gossips: every corner is a juicy secret he is bursting to tell, close, personal, breathless. The exclamation and the call after it are ONE man in ONE mood; the call is just the next piece of the gossip. '
          'Lively and loud enough for a noisy car, quick, and side and number are always perfectly clear. NEVER an announcer, never a compere, never a herald, never proclaiming, nothing grand, no stage. ')
ACCENT |= {
    'fence': 'ACCENT: light, quick, natural London, camp and sing-song, vowels stretched and swooping; nothing grand, nothing theatrical.',
    'clean': 'ACCENT: light, quick, natural London, camp and sing-song, vowels stretched and swooping; nothing grand, nothing theatrical. Every s is clean and crisp, no lisp at all.',
    'wales': 'ACCENT: broad South Wales Valleys, born and bred in a mining village above Merthyr Tydfil. The sing-song Valleys tune that swoops up and tumbles down over every phrase; rolled or tapped r; long pure vowels, sung out ("ohver", "fohr"); consonants in the middle of a word held long ("sevven-ty", "tight-tens"). Unmistakably Welsh.',
    'valleys': 'ACCENT: very strong present-day South Wales, Port Talbot, thick and unpolished, exactly as people talk there in the street; nothing of a stage voice, nothing of received pronunciation. The melody SINGS: big rises and falls inside every single phrase, up on the stressed word and tumbling down after it. Tapped r. Long open vowels: "caaareful", "ohver", "fohr". Consonants in the middle of a word are doubled and held: "hea-vvy", "sevv-enty", "thir-tty", "tight-ttens".',
    'stage': 'ACCENT: a grand London theatre voice with sparkle, southern English, vowels stretched and swooping, every consonant relished.',
    'india': 'ACCENT: mild, natural, educated Indian English, a professional from Bengaluru: even rhythm, light t and d a little further back, clear full vowels, v and w close together. Natural and gentle, as he talks at home; never an impression.',
}
GRANNY = [('hello', 'hardly any breath, trembling, polite, stops for air in the middle', "Oh dear… hello, dear. It's… only Gran."), ('left4+tightens', 'a small gasp, then thin, shaky, quick and clear', 'Left four, TIGHTENS!'), ('right6+overcrest+30', 'quivering with delight, quick and clear', 'Right six, over CREST! Thirty!'),
        ('caution+hairpinleft', 'as loud as she can, which is not loud; the voice cracks; clear', 'CAUTION! Hairpin LEFT!'), ('teeth', 'a tiny quivering "ooh", out of breath, a wheezy little giggle, the end nearly swallowed', 'Ooh… whoopsie. Hold on to your teeth, dear.')]
DRIVE = ['right6+overcrest+30', 'right4+long+tightens+70', 'left2+dontcut+40', 'caution+hairpinright+into+left1+tightens']
def calls(*how): return [(k, h, t) for k, h, t in zip(DRIVE, how, ('Right SIX, over CREST! Thirty!', 'Right four, LONG, TIGHTENS! Seventy!', "Left two! DON'T CUT! Forty!", 'CAUTION! Hairpin RIGHT! Into left ONE, TIGHTENS!'))]
PEOPLE = {   # who, scene, what he says: (call or free line, direction, how it is written), the question for the judge
    'gran': (SPARROW, SMALL, GRANNY),
    'dai': (DAI, CAR, [*calls('sung out like a tenor who has just seen the sea, rolling, glorious', 'relishing every vowel, then "tightens" swells like a choir', 'thundered, short, a hammer', 'a great booming alarm, rising and rising'), ('crash', 'a belly laugh, delighted by the disaster', "Well, there's lovely! We've parked in a tree!"), ('finish', 'triumphant, to the back row of the theatre, huge', "MAGNIFICENT! Fetch me a dragon, I'll ride it home!")]),
    'valley': (VALLEY, CAR, [*calls('deep, singing it, big rise and fall', 'swelling from the chest, "tightens" climbs', 'thundered, short', 'fiery, rising and rising'), ('crash', 'a deep belly laugh, warm', "Well, there's lovely! We've parked in a tree!"), ('carried', 'the team talk before the match, swelling to a roar', "Come on, mun! This is OUR road! COME ON, boyo!"), ('finish', 'triumphant, enormous', "MAGNIFICENT! Fetch me a dragon, I'll ride it home!")]),
    'fabian': (FABIAN, CAR, [*calls('a delighted swoop, ta-da', 'savouring it, then "tightens" soars up in thrilled horror', 'a scandalised gasp, then clipped, finger wagging', 'high drama, hand on the heart, rising to the balcony; every word clear'), ('crash', 'a tragic gasp, the end of the world', 'Ooh! My HAIR!'), ('air1', 'low, slow, drawn out, utterly delighted, a purr and not a shout, after a very big jump', 'Ohhh, my!'), ('finish', 'radiant, showbiz, curtain call', 'Fabulous, darling! Jazz hands, everybody!')]),
    'fence': (FENCE, GOSSIP, [('lead-1', 'a tragic gasp, wildly camp', 'Ooh! My HAIR!'), calls('just as camp, vowels drawn out, swooping up and sliding down, a giggle in it', '', '', '')[0], ('lead-2', 'low, purring, slow', 'Ohhh, my!'), calls('', 'the same purr, slow and relishing, then a shocked squeal', '', '')[1],
                              ('lead-3', 'scandalised, sing-song', 'Ooh, you naughty thing!'), calls('', '', 'scandalised, sing-song, tut-tut', '')[2], ('lead-4', 'a huge gasp, delighted horror', "Ooh! I can't look!"), calls('', '', '', 'delighted horror, squealing, every word clear')[3]]),
    'news': (FENCE, GOSSIP, [('lead-1', 'bursting with it', "Ooh, you'll never guess!"), *calls('juicy news, sing-song, swooping', 'slow and relishing, sliding down, then a shocked squeal', 'scandalised, sing-song', 'a gasp, delighted horror, squealing, every word clear'), ('lead-2', 'giggling', 'Ooh, I did tell you!')]),
    'ravi': (RAVI, PATIENT, [*calls('polite, hopeful', 'precise, concerned', 'courteous, strained', 'voice climbing, nearly breaking'), ('crash', 'pleading, dignified', 'Please! PLEASE listen to my calls!'), ('finish', 'relieved, then doubtful', 'We are alive! The car is… mostly alive.')]),
}
PLAIN = {'hello': "Oh dear, hello, dear. It's only Gran.", 'teeth': 'Ooh, whoopsie. Hold on to your teeth, dear.', 'crash': '', 'finish': '', 'air1': '', 'carried': '', **{f'lead-{i}': '' for i in range(1, 5)}}
NAMES = {f'{a[:3]}-{v.lower()}': ('gran', a, G, v) for a, v in [('south', 'Achernar'), ('lancashire', 'Achernar'), ('south', 'Vindemiatrix'), ('lancashire', 'Vindemiatrix'), ('south', 'Leda'), ('lancashire', 'Leda'), ('south', 'Callirrhoe'), ('lancashire', 'Laomedeia'), ('south', 'Laomedeia'), ('south', 'Despina'), ('lancashire', 'Pulcherrima'), ('lancashire', 'Autonoe'), ('south', 'Zephyr'), ('lancashire', 'Aoede')]}
NAMES |= {f'in-{v.lower()}': ('gran', 'south', IN, v) for v in ('Winifred', 'Beatrice', 'Judith', 'Cordelia')}
for person, accent, voices in (('dai', 'wales', ('Alnilam', 'Rasalgethi', 'Schedar', 'Sadaltager', 'Algieba', 'Enceladus')), ('fabian', 'stage', ('Achird', 'Zubenelgenubi', 'Algieba', 'Enceladus', 'Rasalgethi', 'Sadaltager')), ('ravi', 'india', ('Achird', 'Schedar', 'Rasalgethi', 'Alnilam', 'Zubenelgenubi', 'Sadaltager'))):
    NAMES |= {f'{person}-{v.lower()}': (person, accent, G, v) for v in voices}
NAMES |= {f'valley-{v.lower()}': ('valley', 'valleys', G, v) for v in ('Enceladus', 'Rasalgethi', 'Algieba', 'Alnilam')}
NAMES |= {f'{p}-sadaltager': (p, a, G, 'Sadaltager') for p, a in (('fence', 'clean'), ('news', 'fence'))}      # the calls in the breath of the remarks; the remarks themselves stay those of the first sample
REMARKS = {'fence': 'fabian-sadaltager', 'news': 'fabian-sadaltager'}
SHORT = {'gran': 'ninety-three-year-old frail lady, thin trembling voice, out of breath', 'dai': 'booming, joyful, strong South Wales Valleys accent', 'fabian': 'flamboyant pantomime showman, gasping, swooping', 'ravi': 'polite, exasperated, mild Indian English accent, voice nearly breaking'}
NAMES |= {f'dai-in-{v.lower()}': ('dai', 'wales', IN, v) for v in ('Dewi', 'Gareth')} | {f'ravi-in-{v.lower()}': ('ravi', 'india', IN, v) for v in ('Arjun', 'Kabir', 'Nikhil')} | {f'fabian-in-{v.lower()}': ('fabian', 'stage', IN, v) for v in ('Felix', 'Freddie')}
OLD = ('Listen to this old lady on a car radio. Answer in exactly this form, nothing else:\nAGE: <years, a guess>\nFRAIL: <0-10, how thin, trembling and short of breath the voice is>\nREAL: <0-10, how much this is a real very old person and not an actress or an effect>\nCLEAR: <0-10, how easily a child of six understands the words>\n'
         'WARM: <0-10, how much one likes her>\nWRONG: <anything that does not belong, for example a direction read aloud, a robot sound; or "nothing">')




HOME = ('Listen to this person. Where does this speaker come from? Answer in exactly this form, nothing else:\nORIGIN: <country, region and, if you can, town> (<percent sure>)\nSECOND: <next most likely> (<percent>)\nSTRONG: <0-10, how strong the regional accent is: 0 = polished stage English, 10 = has never left home>\n'
        'MELODY: <0-10, how much the tune rises and falls inside the phrases>\nDEEP: <0-10, how deep and big the voice is>\nFIRE: <0-10, how warm and fiery>\nWHY: <the sounds that gave it away>')


def said(name, k): return PLAIN.get(k) or next(t for q, _, t in PEOPLE[NAMES[name.split('@')[0]][0]][2] if q == k) if k in PLAIN else words.phrase(k)


def cuts(name):
    """-> (the recording, {line: (from, to)})"""
    name, _, take = name.partition('@'); person, accent, model, voice = NAMES[name]; who, scene, says = PEOPLE[person]
    file = speak(model, '\n\n'.join(f'[{d}] {t}' for _, d, t in says), voice, f'{ACCENT[accent]} {who}. This is {scene}{REST}', take=int(take or 0)); x = sf.read(file)[0]; parts = cut(x, [(0.5 if person == 'gran' else 0.3) + 0.24 * words.syllables(said(name, k)) if k in PLAIN else 1.15 * words.guess(k) for k, _, _ in says])
    if not parts: raise RuntimeError(f'cannot be cut apart ({len(x) / RATE:.1f} s)')
    return file, {k: ab for (k, _, _), ab in zip(says, parts) if k[:5] != 'lead-'}


def clips(name):
    base, _, take = name.partition('@'); person, _, model, voice = NAMES[base]
    if model == IN: return {k: bare(tighten(sf.read(speak(IN, f'[{SHORT[person]}] {t}', voice, take=int(take or 0)))[0], 0.3 if k in PLAIN else 0.1)) for k, _, t in PEOPLE[person][2]}
    file, parts = cuts(name); x = sf.read(file)[0]; return {k: bare(tighten(x[a:b], 0.3 if k in PLAIN else 0.09)) for k, (a, b) in parts.items()}


def origin(name, line):
    """(file, from, to) of the recording of a line that pick() took for the sample"""
    x = pick(name, lambda g: g)[0][line]
    for t in range(5):
        try: y = clips(q := f'{name}@{t}' if t else name)[line]
        except RuntimeError: continue
        if len(x) == len(y) and np.array_equal(x, y): file, parts = cuts(q); return file.name, *map(int, parts[line])
    raise SystemExit(f'{name}: nobody knows where {line} comes from')


def aged(got, much, breath, up):
    """the long wobbly bits belong in what she says in between; the calls get a quarter of it: more takes the words away"""
    return {k: frail(x, much * (1.0 if k in PLAIN else 0.25), breath * (1.0 if k in PLAIN else 0.35), up, seed=93 + i) for i, (k, x) in enumerate(got.items())}


def same(heard, want): one = lambda t: re.sub(r'\bmun\b', 'man', accents.plain(t).replace('titans', 'tighten').replace('tightens', 'tighten')); return one(heard) == one(want)      # "mun" is how he says man


def pick(name, done, takes=5):
    """for every line the first of five takes that is understood on the radio, as the choice for the game would do it; done: what happens to a take before"""
    ears = Ears(CACHE / 'heard2.json'); out, left, low = {}, None, []; name, _, first = name.partition('@'); first = int(first or 0)
    for t in [first, *(t for t in range(takes) if t != first)]:
        try: got = clips(f'{name}@{t}' if t else name)
        except RuntimeError: continue
        got = done(got); left = left or list(got); new = [k for k in got if k in left]
        heard = ears.hear([np.pad(crappy(got[k], 'mild', -16.5), (n, 4800)) for k in new for n in (4800, 7200)])
        for i, k in enumerate(new):
            out.setdefault(k, got[k])
            if all(same(h, said(name, k)) for h in heard[2 * i:2 * i + 2]): out[k] = got[k]; left.remove(k)
        low += [got['air1']] if 'air1' in got else []
        if not left and not low: break
    if low: out['air1'] = min(low, key=lambda x: measure(x)['pitch'] - 6 * len(x) / RATE); left = [k for k in left if k != 'air1']      # "Ohhh, my!": the lowest and longest is the joke
    return {k: out[k] for k in got}, left


def probe(names, much=0.0):
    money = used(); ears = Ears(CACHE / 'heard2.json')
    def one(n):
        try: return clips(n)
        except Exception as e: return str(e)[:160]
    with ThreadPoolExecutor(6) as pool: found = dict(zip(names, pool.map(one, names)))
    good = [n for n in names if isinstance(found[n], dict)]
    if much: found |= {n: aged(found[n], much, 1.0, 1.04) for n in good}
    flat = [(n, k) for n in good for k in found[n]]; heard = dict(zip(flat, ears.hear([np.pad(crappy(found[n][k], 'mild', -16.5), 4800) for n, k in flat])))
    for n in names:
        if n not in good: print(f'{n:22} FAILED {found[n]}'); continue
        g = found[n]; t = accents.tune(g); print(f"{n:22} calls {sum(same(heard[n, k], said(n, k)) for k in g if k not in PLAIN)}/{sum(k not in PLAIN for k in g)}  {t['hz']:4.0f} Hz  {' '.join(f'{len(x) / RATE:.1f}' for x in g.values())} s | " + ' | '.join(heard[n, k] for k in g if not same(heard[n, k], said(n, k))), flush=True)
    accents.clips = lambda n: found[n]; person = NAMES[names[0].split('@')[0]][0]; accents.where(good, True, ask=OLD if person == 'gran' else WHO)
    if person in ('dai', 'ravi'): accents.where(good, ask=ASK, calls=True)
    print(f'spent {used() - money:.3f}')


FILES = {       # name of the file: (whose sample, how much tremor, how much breath, how much higher)
    'gran-1-gasping': ('sou-callirrhoe', 1.2, 1.3, 1.0), 'gran-2-polite': ('sou-achernar', 0.9, 0.7, 1.03), 'gran-3-trembling': ('sou-zephyr', 2.0, 0.8, 1.03), 'gran-4-lancashire': ('lan-vindemiatrix', 1.5, 1.0, 1.03),
    'dai-3-steelworks': ('valley-enceladus@1', 0, 0, 0.95), 'dai-4-anthem': ('valley-rasalgethi', 0, 0, 0.94), 'dai-5-touchline': ('valley-alnilam', 0, 0, 0.95),
    'fabian-3-gossip': ('fence-sadaltager', 0, 0, 1), 'fabian-4-news': ('news-sadaltager', 0, 0, 1),
    'dai-1-opera': ('dai-alnilam', 0, 0, 1), 'dai-2-chapel': ('dai-enceladus', 0, 0, 1), 'fabian-1-curtain-call': ('fabian-sadaltager', 0, 0, 1), 'fabian-2-glitter': ('fabian-enceladus', 0, 0, 1), 'ravi-1-professional': ('ravi-schedar', 0, 0, 1), 'ravi-2-pleading': ('ravi-zubenelgenubi', 0, 0, 1),
}


def build(files):
    from incar import bed
    from make import faster, limit
    kept = CACHE / 'road.npy'; road = np.load(kept).astype(float) if kept.exists() else bed(24); f = RATE // 2; fade = np.sqrt(np.linspace(0, 1, f)); road = np.concatenate([road[:-f], road[-f:] * fade[::-1] + road[:f] * fade, road[f:8 * RATE]]); before = json.loads((HERE / 'before.json').read_text()); to = HERE / 'auditions/round4'
    for file in files or FILES:
        name, much, breath, up = FILES[file]; old = NAMES[name.split('@')[0]][0] == 'gran'; got = {}; chosen, lost = pick(name, (lambda g: aged(g, much, breath, up)) if old else (lambda g: {k: size(x, up) for k, x in g.items()}))
        if file[:6] == 'fabian' and NAMES[name][0] in REMARKS: more, _ = pick(REMARKS[NAMES[name][0]], lambda g: g); chosen |= {k: x for k, x in more.items() if k in PLAIN}
        for k, x in chosen.items(): by = min(1.2, len(x) / RATE / (limit(k, before) * (1.16 if NAMES[name.split('@')[0]][0] == 'gran' else 1.15))) if k not in PLAIN else 1.0; got[k] = faster(x, by) if by > 1.01 else x
        late = [len(x) / RATE - limit(k, before) for k, x in got.items() if k not in PLAIN]; y = incar(got, 'mild', road, [0.0, 1.0, 0.0, 2.0, 0.0] if old else [0.0, 1.0, 1.0, 2.0, 0.0, 0.0, 0.0, 0.0], 0.22, (lambda k, v: flutter(v, much * (1.0 if k in PLAIN else 0.3), len(v))) if old else (lambda k, v: v)); print(f'{file:26} {name:18} {len(y) / RATE:4.1f} s, calls {np.mean(late):+.2f} s against the first voice, {save(y, to / (file + ".mp3"))} LUFS; not sure: {[said(name, k) for k in lost]}', flush=True)


if __name__ == '__main__':
    args = [a for a in sys.argv[2:] if a[:2] != '--']
    if sys.argv[1] == 'build': build(args)
    if sys.argv[1] == 'probe': probe(args if args[0] not in PEOPLE else [n for n, q in NAMES.items() if q[0] == args[0]], 1.0 if '--aged' in sys.argv else 0.0)
