"""Auditions, third round: Scots who are Scots, two very different Londoners, a granny and a gentleman with a cup of tea. Whoever sends a sample on has asked first, blind, where the speaker comes from.

    ... accents.py probe [name ...]     asks for the samples and lets the recogniser write them down
    ... accents.py where [name ...]     asks the listening model where each speaker comes from, one request each, no hint, no name
    ... accents.py build                the six for the ear, in the car on the mild radio
"""
import base64, json, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

import audition, words
from audition import CALLS, G, IN, URGENT, incar, save, tune
from ears import RATE, Ears, bare, cut, plain, tighten
from radio import crappy, loudness
from speak import CACHE, URL, _headers, speak, used

HERE = Path(__file__).resolve().parent; KEYS = [*CALLS, 'remark']
CAR = ('the rally co-driver, strapped into a bucking rally car flat out on a gravel forest stage. The engine is screaming, so every word is SHOUTED at the top of the lungs into the helmet microphone to the driver in the next seat. '
       'Real live in-car recording, not a studio. Huge energy, adrenaline, gulps of breath between the calls, now and then a grin. The melody jumps wildly: every call has a completely different tune. Easy fast calls are thrown out with glee; "tightens" squeezes upwards; '
       '"cut" is barked; caution and hairpins climb in pitch and loudness; distances are rattled off. Never a narrator, never a sat-nav, never a film trailer. ')
FRAIL = ('the rally co-driver, strapped into a bucking rally car flat out on a gravel forest stage. The engine is screaming, so she calls the pace notes into the helmet microphone as loudly as such a tiny old lady can: thin, high, quavering, the voice cracking with excitement, little gasps between the calls. '
         'Every call is quick, clear and in time, with a tune of its own: easy fast ones with a wicked giggle, "cut" like a scolding, caution and hairpins as loud as she can. Real live in-car recording. Never pitiful, never a witch, never a narrator. ')
CALM = ('the rally co-driver in a bucking rally car flat out on a gravel forest stage, and nothing on earth can impress him. He raises his voice just enough to be heard over the engine: dry, firm, crisp, deadpan, early and exactly in time. '
        'He speaks each pace note briskly in one go. Danger makes him a little firmer and drier, never excited; a very fast corner earns the faintest hint of approval. Real live in-car recording. Never a narrator, never slow. ')
REST = ' The accent is the speaker\'s own, thick and natural from the first word to the last, exactly as people talk at home. A full second of silence between two calls, no gap inside a call. The words in square brackets are directions, never spoken.'
ACCENT = {
    'glasgow': 'ACCENT: broad Glaswegian, born and bred in the East End of Glasgow. Every r is tapped or rolled: "rright", "forrty", "hairrpin", "thirrty". Short clipped pure vowels, glottal stops in the middle of words, the punchy Glasgow tune that drops at the end of the line.',
    'aberdeen': 'ACCENT: broad north-east Scots, a farmer\'s son from Aberdeenshire. Hard rolled r in "right", "four", "forty", "hairpin", "thirty". Short tight pure vowels, crisp consonants, an old-fashioned rural Scottish tune.',
    'highland': 'ACCENT: Scottish Highlands, from Inverness. Rolled r in "right", "four", "forty", "hairpin". Clear light l, pure long vowels, soft clean consonants, the lilting Highland tune.',
    'edinburgh': 'ACCENT: Edinburgh Scots, from Leith. Tapped r in "right", "four", "forty", "hairpin". Short pure vowels, quick and sharp, a clear Lowland Scottish tune.',
    'posh': 'ACCENT: old-school upper-class English, received pronunciation, Kensington and a good boarding school. Cut-glass vowels, crisp consonants, no r after vowels, "off" nearly "orf". Clear and fast, never a parody.',
    'grime': 'ACCENT: young Multicultural London English, from Bow in East London. Glottal stops for t, "f" for th so that "thirty" is "firty", clipped even syllables with a bounce, tight short vowels, the tune of a grime MC on the mic.',
    'south': 'ACCENT: an old lady from a village in Sussex, gentle old-fashioned southern English, no r after vowels.',
    'lancashire': 'ACCENT: a sweet old lady from a Lancashire mill town near Bolton: "u" as in "put" for "jump" and "cut", short flat a, soft r, long pure "oh" in "over", a gentle up-and-down tune.',
    'west': 'ACCENT: a sweet old lady from a Somerset village, West Country: warm r after every vowel in "four", "forty", "hairpin", "over", long soft vowels.',
    'dales': 'ACCENT: an elderly man from the Yorkshire Dales, broad but clear Yorkshire: "u" as in "put" for "jump" and "cut", short flat a, long pure "oh" in "over" and "don\'t", no r after vowels, level tune.',
}
FREE = {'posh': 'I say, rather a bump! Onwards!', 'grime': "Pull up, pull up! Big up, we're safe. Reload!", 'south': 'Whoopsie! Hold on to your teeth, dear!', 'lancashire': 'Whoopsie! Hold on to your teeth, love!', 'west': 'Whoopsie! Hold on to your teeth, my dear!', 'dales': "Well. That's me tea gone."}


def score(accent):
    s = list(audition.SCORE); s[1] = (s[1][0], 'Right four, LONG, TIGHTENS! Seventy!'); scot = accent not in FREE
    # "dinnae cut" is not understood on the radio ("Denny cut", "Genicot"): a pace note keeps its words
    if accent == 'grime': s = [(d, t) for d, (_, t) in zip(('skippy, on the beat, grinning', 'rides the bar, "tightens" lands hard', 'three punches: each word a snare', 'hyped, up in the air', 'rapid, rising, the crowd is about to go off', 'smooth, laid back, landing the bar'), s)]
    if accent == 'posh': s = [(d, t) for d, (_, t) in zip(('delighted, brisk, as if somebody had brought cake', 'crisp, then "tightens" climbs with a thrill', 'a sharp command', 'forgets himself and yells with joy', 'alarmed but frightfully clear, rising', 'thrilled, breathless, off we go'), s)]
    if accent == 'dales': s = [(d, t.replace('LONG, TIGHTENS', 'long, tightens').replace("DON'T CUT", "DON'T cut")) for d, (_, t) in zip(('dry, brisk, the faintest approval', 'level, "tightens" a shade firmer', 'flat and firm, as to a dog', 'deadpan, as if reading out the weather', 'firm, clear, a shade louder, still not impressed', 'brisk, matter of fact'), s)]
    if accent in ('south', 'lancashire', 'west'): s = [(d, t) for d, (_, t) in zip(('wicked delight, quick', 'wobbling a little on "long", then sharp', 'a scolding grandmother, sharp', 'a gleeful little shriek', 'as loud as she can, voice cracking, rising', 'giggling, out of breath, quick'), s)]
    return [*s, ('dry humour after a bump, kind', 'Aye, dinnae worry! On we go!' if scot else FREE[accent])]


def said(name, k):
    accent = NAMES[name.split('@')[0]][0]; return score(accent)[-1][1] if k == 'remark' else words.phrase(k)


ROAR, BREATH = 'A roaring, rally-mad man who loves every corner and is about to lose his voice', 'A fierce, breathless young woman, always half a second ahead of the car'
MONTY = 'An old-school gentleman of fifty who treats a flat-out crest like a slightly thrilling garden party, and then forgets himself and yells with joy'
GRAVEL = 'A young grime MC with huge energy and real skill, quick, rhythmic, riding the pace notes like bars at 140 beats a minute, with the breath control for it'
ARTHUR = 'An elderly Yorkshire gentleman in waistcoat and flat cap with a cup of tea on his knee, dry as dust, never impressed, highest praise "not bad, that"'
GRAN = 'A tiny, frail lady of ninety with a thin, quavering, wobbly voice, short of breath, handbag on her lap. She knows every bend by heart, is quick and never wrong, and takes a wicked delight in speed. Warm and funny'
NAMES = {   # name: (accent, model, voice, who)
    'gla-algenib': ('glasgow', G, 'Algenib', ROAR), 'gla-charon': ('glasgow', G, 'Charon', ROAR), 'gla-hamish': ('glasgow', IN, 'Hamish', ROAR), 'gla-callum': ('glasgow', IN, 'Callum', ROAR),
    'abd-orus': ('aberdeen', G, 'Orus', ROAR), 'abd-rasalgethi': ('aberdeen', G, 'Rasalgethi', ROAR), 'hig-iapetus': ('highland', G, 'Iapetus', ROAR), 'hig-duncan': ('highland', IN, 'Duncan', ROAR), 'abd-malcolm': ('aberdeen', IN, 'Malcolm', ROAR),
    'glf-kore': ('glasgow', G, 'Kore', BREATH), 'glf-gacrux': ('glasgow', G, 'Gacrux', BREATH), 'glf-fiona': ('glasgow', IN, 'Fiona', BREATH), 'edi-despina': ('edinburgh', G, 'Despina', BREATH), 'edi-eileen': ('edinburgh', IN, 'Eileen', BREATH), 'hif-vindemiatrix': ('highland', G, 'Vindemiatrix', BREATH),
    'posh-algieba': ('posh', G, 'Algieba', MONTY), 'posh-sadaltager': ('posh', G, 'Sadaltager', MONTY), 'posh-rupert': ('posh', IN, 'Rupert', MONTY), 'posh-winston': ('posh', IN, 'Winston', MONTY),
    'grime-zubenelgenubi': ('grime', G, 'Zubenelgenubi', GRAVEL), 'grime-umbriel': ('grime', G, 'Umbriel', GRAVEL), 'grime-achird': ('grime', G, 'Achird', GRAVEL), 'grime-marcus': ('grime', IN, 'Marcus', GRAVEL), 'grime-jordan': ('grime', IN, 'Jordan', GRAVEL),
    'gran-sulafat': ('south', G, 'Sulafat', GRAN), 'gran-gacrux': ('west', G, 'Gacrux', GRAN), 'gran-vindemiatrix': ('lancashire', G, 'Vindemiatrix', GRAN), 'gran-erinome': ('west', G, 'Erinome', GRAN), 'gran-winifred': ('south', IN, 'Winifred', GRAN),
    'art-schedar': ('dales', G, 'Schedar', ARTHUR), 'art-umbriel': ('dales', G, 'Umbriel', ARTHUR), 'art-harold': ('dales', IN, 'Harold', ARTHUR), 'art-arthur': ('dales', IN, 'Arthur', ARTHUR), 'art-graham': ('dales', IN, 'Graham', ARTHUR),
}
for name, accent, voice, who in [('gla-fenrir', 'glasgow', 'Fenrir', ROAR), ('gla-alnilam', 'glasgow', 'Alnilam', ROAR), ('abd-algenib', 'aberdeen', 'Algenib', ROAR), ('abd-iapetus', 'aberdeen', 'Iapetus', ROAR), ('hig-fenrir', 'highland', 'Fenrir', ROAR), ('hig-orus', 'highland', 'Orus', ROAR),
                                 ('glf-leda', 'glasgow', 'Leda', BREATH), ('glf-aoede', 'glasgow', 'Aoede', BREATH), ('edi-kore', 'edinburgh', 'Kore', BREATH), ('hif-zephyr', 'highland', 'Zephyr', BREATH), ('hif-callirrhoe', 'highland', 'Callirrhoe', BREATH), ('edi-autonoe', 'edinburgh', 'Autonoe', BREATH),
                                 ('grime-puck', 'grime', 'Puck', GRAVEL), ('grime-fenrir', 'grime', 'Fenrir', GRAVEL), ('grime-sadachbia', 'grime', 'Sadachbia', GRAVEL), ('posh-iapetus', 'posh', 'Iapetus', MONTY), ('posh-charon', 'posh', 'Charon', MONTY), ('posh-orus', 'posh', 'Orus', MONTY),
                                 ('lan-sulafat', 'lancashire', 'Sulafat', GRAN), ('lan-gacrux', 'lancashire', 'Gacrux', GRAN), ('lan-erinome', 'lancashire', 'Erinome', GRAN), ('lan-achernar', 'lancashire', 'Achernar', GRAN), ('wes-sulafat', 'west', 'Sulafat', GRAN), ('wes-achernar', 'west', 'Achernar', GRAN), ('sou-achernar', 'south', 'Achernar', GRAN), ('sou-gacrux', 'south', 'Gacrux', GRAN),
                                 ('art-algenib', 'dales', 'Algenib', ARTHUR), ('art-iapetus', 'dales', 'Iapetus', ARTHUR), ('art-sadaltager', 'dales', 'Sadaltager', ARTHUR)]: NAMES[name] = (accent, G, voice, who)
# 'gla-orus@2' is the third take of 'gla-orus'
# voices that were recorded from people who talk like that: a few words of direction are enough, long ones they read aloud
SHORT = {'glasgow': 'thick Glasgow accent', 'aberdeen': 'broad Aberdeenshire Scottish accent', 'highland': 'Scottish Highland accent', 'edinburgh': 'Edinburgh Scottish accent', 'posh': 'very posh old-school Kensington accent', 'grime': 'young East London accent, rhythmic like a grime MC',
         'south': 'frail very old lady, thin quavering voice', 'lancashire': 'frail very old Lancashire lady, thin quavering voice', 'west': 'frail very old Somerset lady, thin quavering voice', 'dales': 'broad Yorkshire accent, dry old man'}
PUSH = {'dales': 'calling over a loud engine, unimpressed', 'south': 'calling out as loud as she can, gleeful', 'lancashire': 'calling out as loud as she can, gleeful', 'west': 'calling out as loud as she can, gleeful'}
for name, accent, voice in [('gla2-hamish', 'glasgow', 'Hamish'), ('gla2-callum', 'glasgow', 'Callum'), ('hig2-duncan', 'highland', 'Duncan'), ('abd2-malcolm', 'aberdeen', 'Malcolm'), ('gla2-craig', 'glasgow', 'Craig'), ('hig2-douglas', 'highland', 'Douglas'), ('gla2-gavin', 'glasgow', 'Gavin'),
                            ('gla2-fiona', 'glasgow', 'Fiona'), ('edi2-eileen', 'edinburgh', 'Eileen'), ('hig2-heather', 'highland', 'Heather'), ('gla2-maisie', 'glasgow', 'Maisie'),
                            ('posh2-rupert', 'posh', 'Rupert'), ('posh2-winston', 'posh', 'Winston'), ('posh2-alistair', 'posh', 'Alistair'), ('posh2-cedric', 'posh', 'Cedric'), ('posh2-nigel', 'posh', 'Nigel'), ('posh2-clive', 'posh', 'Clive'),
                            ('grime2-marcus', 'grime', 'Marcus'), ('grime2-jordan', 'grime', 'Jordan'), ('grime2-tunde', 'grime', 'Tunde'), ('grime2-curtis', 'grime', 'Curtis'), ('grime2-freddie', 'grime', 'Freddie'), ('grime2-archie', 'grime', 'Archie'),
                            ('gran2-winifred', 'south', 'Winifred'), ('gran2-hazel', 'west', 'Hazel'), ('gran2-maggie', 'lancashire', 'Maggie'), ('gran2-beatrice', 'south', 'Beatrice'), ('gran2-rosalind', 'south', 'Rosalind'), ('gran2-judith', 'lancashire', 'Judith'),
                            ('art2-harold', 'dales', 'Harold'), ('art2-arthur', 'dales', 'Arthur'), ('art2-graham', 'dales', 'Graham'), ('art2-trevor', 'dales', 'Trevor'), ('art2-ronald', 'dales', 'Ronald'), ('art2-amos', 'dales', 'Amos')]: NAMES[name] = (accent, IN, voice, 'each')
FEW = ['fast, grinning', 'pressing harder and higher', 'barked', 'whooping', 'alarmed, rising', 'relieved, quick', 'kind, amused']


def record(name):
    name, _, take = name.partition('@'); take = int(take or 0); accent, model, voice, who = NAMES[name]; s = score(accent)
    how, scene = {'dales': ('calling over the engine noise, dry, deadpan, brisk, unimpressed', CALM)}.get(accent, ('calling as loudly as a frail old lady can over the engine noise, high thin quavering voice, gleeful', FRAIL) if who == GRAN else ('shouting at the top of the lungs in a loud rally car, excited, breathless', CAR))
    if model == IN: return speak(IN, f'[{how}. {who}. {ACCENT[accent][8:]}] ' + ' <break time="1s" /> '.join(t for _, t in s), voice, take=take)
    return speak(model, '\n\n'.join(f'[{d}] {t}' for d, t in s), voice, f'{ACCENT[accent]} {who}. This is {scene}{REST}', take=take)


def clips(name):
    if name.startswith('old-'):       # what people have already judged
        g = audition.clips({'old-rory': 'g-sadachbia-ulster', 'old-3': 'e-fenrir-scot', 'old-4': 'g-zephyr-scot', 'old-6': 'e-puck-irish', 'old-2': 'x-lily-brit'}[name]); return {k: g[k] for k in CALLS}
    accent, model, voice, who = NAMES[name.split('@')[0]]
    if who == 'each': return {k: bare(tighten(sf.read(speak(IN, f"[{PUSH.get(accent, 'shouting at the top of the lungs in a loud rally car')}, {SHORT[accent]}, {f}] {t}", voice, take=int(name.partition('@')[2] or 0)))[0], 0.09)) for k, f, (_, t) in zip(KEYS, FEW, score(accent))}
    x = sf.read(record(name))[0]; parts = cut(x, [words.guess(k) if k != 'remark' else 0.18 + 0.2 * words.syllables(said(name, k)) for k in KEYS])
    if not parts: raise RuntimeError(f'cannot be cut apart ({len(x) / RATE:.1f} s)')
    return {k: bare(tighten(x[a:b], 0.09)) for k, (a, b) in zip(KEYS, parts)}


def probe(names):
    money = used(); ears = Ears(CACHE / 'heard2.json'); fix = lambda t: plain(t.lower().replace('dinnae', "don't").replace('didnae', "don't").replace('dinny', "don't").replace('didn\'t', "don't").replace('titans', 'tightens'))
    def one(n):
        try: return clips(n)
        except Exception as e: return str(e)[:160]
    with ThreadPoolExecutor(8) as pool: found = dict(zip(names, pool.map(one, names)))
    good = [n for n in names if isinstance(found[n], dict)]; flat = [(n, k) for n in good for k in found[n]]; heard = dict(zip(flat, ears.hear([np.pad(crappy(found[n][k], 'mild', -16.5), 4800) for n, k in flat])))
    for n in names:
        if n not in good: print(f'{n:18} FAILED {found[n]}'); continue
        t = tune({k: found[n][k] for k in CALLS}); miss = [heard[n, k] for k in found[n] if fix(heard[n, k]) != fix(said(n, k))]; print(f"{n:18} radio {len(found[n]) - len(miss)}/{len(found[n])} {t['hz']:4.0f} Hz melody {t['inside']:4.1f} {t['seconds']:4.1f} s | " + ' | '.join(miss))
    print(f'spent {used() - money:.3f}')


ASK = ('Listen to this person, who is shouting short phrases. Where does this speaker come from? Name the country, the region and, if you can, the city. Answer in exactly this form, nothing else:\n'
       'ORIGIN: <most likely, as exactly as you can> (<percent sure>)\nSECOND: <next most likely> (<percent>)\nWHY: <the two or three sounds that gave it away>\nGENUINE: <0-10, how much it sounds like someone who really grew up there and not like an actor>\nALIVE: <0-10, how much the person is really shouting with joy and energy>')


JUDGES = {'gemini': '~google/gemini-pro-latest', 'gpt': 'openai/gpt-audio'}


SCOT = ('Listen to this person, who is shouting short phrases. The speaker is from Scotland, from Northern Ireland, from the Republic of Ireland, or an actor who mixes them. Listen closely to the r (tapped or rolled, or the curled Ulster r), to the vowels in "four", "two", "right", "over", "caution", "six", '
        'and to the tune at the end of each phrase (in Belfast it rises, in most of Scotland it falls). Answer in exactly this form, nothing else:\nSCOTLAND: <percent>\nNORTHERN IRELAND: <percent>\nIRELAND: <percent>\nELSEWHERE: <percent>\nWHY: <the two or three sounds that decided it>')


WHO = ('Listen to this person on a car radio. Answer in exactly this form, nothing else:\nAGE: <years, a guess>\nSEX: <man or woman>\nPERSON: <in at most twelve words, who this seems to be>\nVOICE: <in at most twelve words, what is special about the voice>\n'
       'WRONG: <anything that does not belong: a stage direction read aloud, a second voice, a broken word; or "nothing">\nFUN: <0-10, how much a child would enjoy this person as a co-driver>')


def where(names, car=False, judge='gemini', ask=ASK, calls=False):
    money = used()
    def one(n):
        g = clips(n); g = {k: q for k, q in g.items() if not calls or k != 'remark'}; x = np.concatenate([np.concatenate([crappy(q, 'mild', -18) if car else q * 10 ** ((-20 - loudness(q)) / 20), np.zeros(int(.35 * RATE))]) for q in g.values()])
        mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '64k', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
        body = {'model': JUDGES[judge], **({'modalities': ['text']} if judge == 'gpt' else {'reasoning': {'effort': 'low'}}), 'messages': [{'role': 'user', 'content': [{'type': 'text', 'text': ask}, {'type': 'input_audio', 'input_audio': {'data': base64.b64encode(mp3).decode(), 'format': 'mp3'}}]}], 'max_tokens': 2500}
        try: return json.load(urllib.request.urlopen(urllib.request.Request(URL + '/chat/completions', data=json.dumps(body).encode(), headers=_headers()), timeout=120))['choices'][0]['message']['content'].strip().replace('\n', ' | ')
        except Exception as e: return f'no answer: {str(e)[:120]}'
    with ThreadPoolExecutor(8) as pool:
        for n, a in zip(names, pool.map(one, names)): print(f'{n:18} {a}', flush=True)
    print(f'spent {used() - money:.3f}')


# ------------------------------------------------------------------------------------------------ for the ear
FILES = {       # name of the file: whose sample
    '3a-roaring-scotsman': 'abd-rasalgethi', '3b-roaring-scotsman': 'hig-orus@1', '4a-breathless-scotswoman': 'glf-leda', '4b-breathless-scotswoman': 'edi-kore@2',
    '7a-posh-londoner': 'posh-charon', '7b-posh-londoner': 'posh2-winston', '8a-grime-mc': 'grime-umbriel@1', '8b-grime-mc': 'grime-zubenelgenubi@1',
    '9a-frail-granny': 'gran-sulafat@1', '9b-frail-granny': 'lan-gacrux@1', '10a-yorkshire-gentleman': 'art2-graham', '10b-yorkshire-gentleman': 'art-iapetus@2',
}
def clink(seconds=0.5):
    """a small sip, and the cup finds its saucer"""
    own = np.random.default_rng(8); n = int(0.24 * RATE); t = np.linspace(0, 1, n); sip = np.convolve(own.normal(0, 1, n), np.ones(5) / 5, 'same') * np.sin(np.pi * t) ** 2 * (0.55 + 0.45 * np.sin(2 * np.pi * 27 * t * t)) * 0.25; out = [np.zeros(int(0.05 * RATE)), sip, np.zeros(int(0.10 * RATE))]
    for loud, long in ((0.5, 0.11), (0.28, 0.2)): m = int(long * RATE); u = np.arange(m) / RATE; out.append(loud * sum(a * np.sin(2 * np.pi * f * u) * np.exp(-u / d) for f, a, d in ((1730, 0.5, 0.05), (2410, 1.0, 0.06), (2930, 0.7, 0.04))) * np.minimum(1, u / 0.0006))
    return np.concatenate(out)


def performance(name, before):
    """the calls of a sample, no longer than the game has time for"""
    from make import faster, limit
    got = clips(name); slack = 1.25 if NAMES[name.split('@')[0]][0] in ('south', 'lancashire', 'west') else 1.15; out = {}
    for k, x in got.items():
        by = min(1.18, len(x) / RATE / (limit(k, before) * slack)) if k != 'remark' else 1.0; out[k] = faster(x, by) if by > 1.01 else x
    if NAMES[name.split('@')[0]][0] == 'dales': x = out['remark']; c = clink(); out['remark'] = np.concatenate([x, c * np.abs(x).max() * 0.35])
    return out


def build(files):
    from incar import bed
    from make import limit
    road = bed(34); before = json.loads((HERE / 'before.json').read_text()); to = HERE / 'auditions/round3'
    for file in files or FILES:
        g = performance(FILES[file], before); share = np.mean([len(g[k]) / RATE / limit(k, before) for k in CALLS]); y = incar(g, 'mild', road, [*URGENT, 0.0], 0.42); print(f'{file:26} {FILES[file]:16} {len(y) / RATE:4.1f} s, calls {share:.2f} x the first voice, {save(y, to / (file + ".mp3"))} LUFS', flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'build': build(sys.argv[2:])
    if sys.argv[1] == 'probe': probe(sys.argv[2:] or list(NAMES))
    if sys.argv[1] == 'where': where([a for a in sys.argv[2:] if a[:2] != '--'], '--radio' in sys.argv, 'gpt' if '--gpt' in sys.argv else 'gemini', SCOT if '--scot' in sys.argv else WHO if '--who' in sys.argv else ASK, '--calls' in sys.argv)      # --calls: without the remark, whose words alone give the country away
