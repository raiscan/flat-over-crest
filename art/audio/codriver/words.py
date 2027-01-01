"""What the co-driver says: every clip id, whole call and block as a sentence, and which blocks the random stages need."""
import json
from collections import Counter
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
NUMBERS = ('one', 'two', 'three', 'four', 'five', 'six')
DISTANCES = {'30': 'thirty', '40': 'forty', '50': 'fifty', '60': 'sixty', '70': 'seventy', '80': 'eighty', '100': 'one hundred', '120': 'one twenty',
             '150': 'one fifty', '200': 'two hundred', '250': 'two fifty', '300': 'three hundred'}
HEADS = {**{f'{side}{n}': f'{side} {word}' for side in ('left', 'right') for n, word in enumerate(NUMBERS, 1)}, 'hairpinleft': 'hairpin left', 'hairpinright': 'hairpin right',
         'crest': 'crest', 'jump': 'jump', 'bigjump': 'big jump', 'dip': 'dip', 'bridge': 'bridge', 'water': 'water', 'finish': 'finish'}
TAILS = {'long': 'long', 'short': 'short', 'tightens': 'tightens', 'opens': 'opens', 'cut': 'cut', 'overcrest': 'over crest', 'intodip': 'into dip', 'late': 'late',
         'narrows': 'narrows', 'maybe': 'maybe', 'dontcut': "don't cut"}
SINGLES = {**HEADS, **TAILS, 'caution': 'caution', 'into': 'into', 'and': 'and', **DISTANCES}

# everything else he says. A child plays: friendly, dry, never a word of blame, nothing longer than two seconds
LINES = {
    **{w: w.title() + '.' for w in NUMBERS[:5]},
    'go': 'Go, go, go!', 'goodluck': 'Good luck. Enjoy it.',
    'splitup': "We're up at the split.", 'splitdown': 'Bit down at the split. Plenty of road left.',
    'newrecord': 'New stage record! Brilliant!', 'offroad': 'Back to the road, nice and easy.',
    'wrongway': 'Wrong way. Turn round when you can.', 'reset': 'Right, ready to go again.', 'lastcorner': 'Last corner. Bring it home.',
    'welcome_glen': 'Welcome to Glen Corrie. Bit damp. Perfect.', 'welcome_jarvi': 'Welcome to Järvilinna. Plenty of jumps.',
    'welcome_fjell': 'Welcome to Norrfjäll. Wrap up warm.', 'welcome_col': 'Welcome to Col des Aigles. Mind the view.', 'welcome_terra': 'Welcome to Terra Rossa. Dusty one, this.',
    'praise1': 'Nice and tidy.', 'praise2': 'Good line, that.', 'praise3': "That's good. Keep it going.", 'praise4': 'Lovely through there.', 'praise5': 'Good rhythm now.', 'praise6': 'Aye, nicely done.',
    'crash1': "You're all right. Keep going.", 'crash2': 'No harm done. Take your time.', 'crash3': "That's all right. Easy back on.",
    'crash4': 'Steady now. Follow the road.', 'crash5': "We're okay. Car's okay. On we go.", 'crash6': 'Well, that woke me up. On we go.',
    'air1': "We're flying!", 'air2': 'Now that was a jump!',       # while the car is in the air for long, or just after
}

# a welcome to a place that came later lies in the banks of its own stages: nobody else needs it, and the bank that is always there stays as it is
LOCAL = {'welcome_noel': "Welcome to Santa's Wood. Merry Christmas!", 'welcome_savanna': 'Welcome to Tembo Plains. Elephants go first.', 'welcome_coast': 'Welcome to Carrick Head. Mind the sheep.', 'welcome_lava': "Welcome to Eldvik. Don't touch the lava!",
         'welcome_sakura': "Welcome to Hanamori. It's raining blossom!",
         'welcome_outback': 'Welcome to Thirsty Downs. Mind the kangaroos!', 'welcome_island': 'The island lap. Mind the walls!'}
# the circuits and the Dust Run have no bank of their own: these lie in the one for random stages, which those roads open anyway. The name and a few words, for they are in there for everybody
AWAY = {'welcome_soggy': 'Soggy Bottom. Mind the ducks!', 'welcome_moose': 'Moose Loop. Wave to the moose!', 'welcome_croc': "Croc Pit. Don't wake him up!", 'welcome_turnip': "Turnip Market. That's a BIG turnip!",
        'welcome_globe': 'Snow Globe. Round the big tree!', 'welcome_kettle': "The Kettle. Don't fall in the fire!", 'welcome_chateau': 'The Château. Very fancy!', 'welcome_pass': 'The Pass. Up and over!',
        'welcome_ferry': 'The Night Ferry. Lights on!', 'welcome_gorge': 'The Gorge. Look at those rocks!', 'welcome_dunes': 'First Dunes. Sand everywhere!', 'welcome_salt': 'The Big Nothing. Nothing at all!',
        'welcome_storm': 'The Storm. Hold on to your hat!', 'welcome_medina': 'The Mud City. Mind the walls!'}
LINES |= LOCAL | AWAY; COMMON = [k for k in (*SINGLES, *LINES) if k not in LOCAL and k not in AWAY]


def phrase(key):
    """'caution+right2+tightens+dontcut+into+left3+50' -> "Caution, right two tightens, don't cut, into left three, fifty." """
    if key in LINES: return LINES[key]
    out = ''
    for i, c in enumerate(clips := key.split('+')):
        before = clips[i - 1] if i else ''; pause = bool(i) and (before == 'caution' or c in DISTANCES or 'dontcut' in (c, before) or before in DISTANCES or (c in HEADS and before != 'into') or c == 'caution')
        out += (', ' if pause else ' ' if i else '') + SINGLES[c]
    return out[0].upper() + out[1:] + '.'


def syllables(text):
    n = 0
    for w in text.lower().replace("'", '').replace('-', ' ').split():
        v = [ch in 'aeiouy' for ch in w.strip('.,!?')]; k = sum(a and not b for a, b in zip(v, [False] + v[:-1]))
        n += max(1, k - (w.strip('.,!?').endswith('e') and k > 1))
    return n


def guess(key): return 0.18 + 0.185 * syllables(phrase(key))   # seconds, near enough to plan with


def fixed():
    stages = json.loads((HERE / 'calls.json').read_text())['stages']; return {s: [*keys, *(k for k in (f"welcome_{s.split('-')[0]}",) if k in LOCAL)] for s, keys in stages.items()}


def blocks(seconds):
    """the phrases that spare a driver on random stages the most joints, about so many seconds of them.

    Greedy: again and again the phrase that takes away most joints per second of sound, counted over the surveyed calls."""
    heard = Counter({tuple(k.split('+')): n for k, n in json.loads((HERE / 'random.json').read_text())['heard'].items()})
    for k, n in json.loads((HERE / 'random.json').read_text())['any'].items(): heard[tuple(k.split('+'))] += 0.15 * n
    def starts(c, i): return i == 0 or c[i] in HEADS or c[i] in ('into', 'caution') or c[i] in DISTANCES
    def natural(c, a, b): return (a == 0 or c[a] in ('into', 'caution') or (c[a] in HEADS and c[a - 1] not in ('into', 'caution'))) and (b == len(c) or (starts(c, b) and c[b - 1] != 'into'))
    where = {}
    for call in heard:
        for a in range(len(call)):
            for b in range(a + 2, len(call) + 1):
                if natural(call, a, b): where.setdefault(call[a:b], set()).add(call)
    have, cost = set(), {c: joints(c, frozenset()) for c in heard}; chosen, total = [], 0.0
    gain = {p: sum(heard[c] * (len(p) - 1) for c in cs) / guess('+'.join(p)) for p, cs in where.items()}
    while gain and total < seconds:
        p = max(gain, key=gain.get); true = sum(heard[c] * (cost[c] - joints(c, frozenset(have | {p}))) for c in where[p]) / guess('+'.join(p))   # the promise was made before others were chosen: ask again
        if true < gain[p] - 1e-9:
            gain[p] = true
            if true <= 0: del gain[p]
            continue
        have.add(p); del gain[p]; chosen.append('+'.join(p)); total += guess(chosen[-1])
        for c in where[p]: cost[c] = joints(c, frozenset(have))
    return chosen


def split(call, have):
    """fewest pieces, as the game does it (mixer.ts, plan)"""
    best = [(0, ())]
    for b in range(1, len(call) + 1): best.append(min((best[a][0] + 1, best[a][1] + (call[a:b],)) for a in range(b) if b - a == 1 or call[a:b] in have))
    return best[-1][1]


def joints(call, have):
    n, pieces = 0.0, split(call, have); at = 0
    for p in pieces[:-1]: at += len(p); n += 1.0 if call[at] in DISTANCES or call[at] == 'into' else 1.4   # "left four | tightens" sounds worse than "left four | fifty"
    return n
