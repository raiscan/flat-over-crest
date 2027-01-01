"""The Finnish co-driver: his words, and the auditions for his voice.

    cache/audio/codriver-venv/bin/python art/audio/codriver/finnish.py probe [name ...]     asks for the voices below and listens to them
    cache/audio/codriver-venv/bin/python art/audio/codriver/finnish.py build                the auditions, in the car and on the radio

Vowel length and double consonants carry the meaning in Finnish: nothing is stretched by spelling here, the pressure lies in loudness and pitch.
"""
import json, re, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

from audition import CALLS, E4, G, IN, incar, save, tune
from ears import RATE, Ears, bare, cut, tighten
from radio import crappy, loudness
from speak import CACHE, speak, used

HERE = Path(__file__).resolve().parent

# ------------------------------------------------------------------------------------------------ the words, short and spoken as notes are read
NUMBERS = ('yks', 'kaks', 'kolme', 'neljä', 'viis', 'kuus')
DISTANCES = {'30': 'kolkyt', '40': 'nelkyt', '50': 'viiskyt', '60': 'kuuskyt', '70': 'seitkyt', '80': 'kasikyt', '100': 'sata', '120': 'sata kakskyt', '150': 'sata viiskyt', '200': 'kaks sataa', '250': 'kaks viiskyt', '300': 'kolme sataa'}
HEADS = {**{f'{side}{n}': f'{word} {number}' for side, word in (('left', 'vasen'), ('right', 'oikee')) for n, number in enumerate(NUMBERS, 1)}, 'hairpinleft': 'vasen neula', 'hairpinright': 'oikee neula',
         'crest': 'nyppy', 'jump': 'hyppy', 'bigjump': 'iso hyppy', 'dip': 'monttu', 'bridge': 'silta', 'water': 'vettä', 'finish': 'maali'}
TAILS = {'long': 'pitkä', 'short': 'lyhyt', 'tightens': 'kiristyy', 'opens': 'aukee', 'cut': 'leikkaa', 'overcrest': 'nypyn yli', 'intodip': 'monttuun', 'late': 'myöhään', 'narrows': 'kapenee', 'maybe': 'ehkä', 'dontcut': 'älä leikkaa'}
SINGLES = {**HEADS, **TAILS, 'caution': 'varo', 'into': 'siitä', 'and': 'ja', **DISTANCES}

# a child plays: no swearing, never a word of blame
LINES = {
    'one': 'Yksi!', 'two': 'Kaksi!', 'three': 'Kolme!', 'four': 'Neljä!', 'five': 'Viisi!',
    'go': 'Mene, mene, mene!', 'goodluck': 'Onnea matkaan.', 'splitup': 'Väliajassa edellä!', 'splitdown': 'Vähän perässä. Vielä ehtii.', 'newrecord': 'Uusi ennätys! Loistavaa!', 'offroad': 'Takaisin tielle, ihan rauhassa.',
    'wrongway': 'Väärä suunta, käänny ympäri.', 'reset': 'No niin, uusi yritys.', 'lastcorner': 'Viimeinen mutka! Kotiin vaan!',
    'welcome_soggy': 'Mutalammikko. Varo ankkoja!', 'welcome_moose': 'Hirvilenkki. Hirvi katsoo!', 'welcome_croc': 'Krokotiilikuoppa. Se haukottelee!', 'welcome_turnip': 'Naurismarkkinat. Onpa iso nauris!', 'welcome_globe': 'Lumipallo. Ison kuusen ympäri!',
    'welcome_kettle': 'Kattila. Keskellä palaa tuli!', 'welcome_chateau': 'Linna. Hieno talo.', 'welcome_pass': 'Vuorisola. Ylös vaan!', 'welcome_ferry': 'Yölautta. Valot päälle!', 'welcome_gorge': 'Rotko. Punaista kiveä riittää.',
    'welcome_dunes': 'Ensimmäiset dyynit. Hiekkaa riittää.', 'welcome_salt': 'Suuri tyhjyys. Täällä ei ole mitään.', 'welcome_storm': 'Myrsky. Nyt pölisee!', 'welcome_medina': 'Savikaupunki. Kadut on kapeita!',
    'welcome_glen': 'Tervetuloa Glen Corrieen. Märkää on.', 'welcome_jarvi': 'Tervetuloa Järvilinnaan. Täällä hypitään!', 'welcome_fjell': 'Tervetuloa Norrfjälliin. Pipo päähän!', 'welcome_col': 'Tervetuloa vuorille. Hienot maisemat!', 'welcome_noel': 'Tervetuloa Joulupukin metsään. Hyvää joulua!', 'welcome_savanna': 'Tervetuloa savannille. Varo norsuja!', 'welcome_coast': 'Tervetuloa merenrantaan. Varo lampaita!', 'welcome_lava': 'Tervetuloa tulivuorelle. Laava on kuumaa!', 'welcome_outback': 'Tervetuloa Australiaan. Varo kenguruita!', 'welcome_island': 'Saaren ympäri. Varo muureja!', 'welcome_terra': 'Tervetuloa Terra Rossaan. Pölyä riittää.', 'welcome_sakura': 'Tervetuloa Japaniin. Kirsikat kukkii!',
    'praise1': 'Hienosti!', 'praise2': 'Hyvä, hyvä!', 'praise3': 'Noin sitä mennään!', 'praise4': 'Siististi ajettu!', 'praise5': 'Hyvä rytmi!', 'praise6': 'Kaunista!',
    'crash1': 'Voihan nakki!', 'crash2': 'Hups! Ei hätää.', 'crash3': 'Ei se mitään, jatketaan.', 'crash4': 'Rauhassa vaan. Tie jatkuu.', 'crash5': 'Me ollaan kunnossa. Auto on kunnossa. Jatketaan!', 'crash6': 'No nyt heräsin minäkin. Jatketaan!',
    'air1': 'Nyt lentää!', 'air2': 'No niin. Hyvä.',
}


def phrase(key):
    """the commas stand where the English ones do (words.phrase)"""
    out = ''
    for i, c in enumerate(clips := key.split('+')):
        before = clips[i - 1] if i else ''; pause = bool(i) and (before == 'caution' or c in DISTANCES or 'dontcut' in (c, before) or before in DISTANCES or (c in HEADS and before != 'into') or c == 'caution')
        out += (', ' if pause else ' ' if i else '') + SINGLES[c]
    return out[0].upper() + out[1:] + '.'


def syllables(text): return sum(max(1, len(re.findall(r'aa|ee|ii|oo|uu|yy|ää|öö|ai|ei|oi|ui|yi|äi|öi|au|eu|iu|ou|ey|iy|äy|öy|ie|uo|yö|[aeiouyäö]', w))) for w in re.findall(r'[a-zäö]+', text.lower()))


SAME = {'yksi': '1', 'yks': '1', 'kaksi': '2', 'kaks': '2', 'kolme': '3', 'kol': '3', 'neljä': '4', 'nel': '4', 'viisi': '5', 'viis': '5', 'kuusi': '6', 'kuus': '6', 'sata': '100', 'sataa': '00', 'oikea': 'oikee', 'oikeaa': 'oikee', 'aukeaa': 'aukee',
        **{f'{w}{e}': n for n, ws in {'30': ('kol', 'kolme'), '40': ('nel', 'neljä'), '50': ('viis',), '60': ('kuus',), '70': ('seit', 'seis', 'seitsemän'), '80': ('kasi', 'kaheksan', 'kahdeksan'), '20': ('kaks',)}.items() for w in ws for e in ('kyt', 'kymmentä', 'kymppiä')}, 'kahdeksankymmentä': '80', 'kaksikymmentä': '20'}


def loosely(t):
    """the same, but forgiving what Finns do themselves: "vasen neljä" runs into "vase neljä", and before an n "oikee" is taken for "oikein". The hard t at the end of "kolkyt" makes the recogniser write 32 or 33:
    every distance in the game is a round number, so nobody can take it for another one"""
    for word, way in (('nypyn', 'nypy+n'), ('neula', 'neul+aa?'), ('hyppy', 'hyppy?[yöist]?'), ('silta', 'sii?lt[aä]'), ('aukee', 'auke')): t = re.sub(rf'\b{way}\b', word, t.lower())      # long or short, no other word is near
    t = re.sub(r'n ypy+n\b', ' nypyn', t.lower()).replace('oikein', 'oikee').replace('oikeen', 'oikee').replace('sota', 'sata').replace('sattakaks', 'sata kaks').replace('kaksosataa', 'kaks sataa').replace('kaksisataa', 'kaks sataa')
    for ten, way in (('kolkyt', r'k[ou]o?l+[iu]?k[iye]\w*'), ('nelkyt', r'nelk[iy]\w*'), ('viiskyt', r'vii?sk[iy]\w*'), ('kuuskyt', r'kuusk[iy]\w*'), ('seitkyt', r'sei[ts]?k+[uiy]\w*'), ('kasikyt', r'kasik[iy]\w*')): t = re.sub(r'\b' + way, ten, t)
    t = plain(re.sub(r'\b(oike)(viis|kuus)', r'oikee \2', re.sub(r'\bvas[ei]e?n?(?=[a-zäö]{4})(?!\w*leikk)', 'vasen ', t))); return re.sub(r'(?<=\D)([3-8])[1-9]$', r'\g<1>0', re.sub(r'(?<=\d)([3-8])[1-9]$', r'\g<1>0', re.sub(r'vase(?=\d)', 'vasen', t)))


def plain(text):
    """what was heard or written -> one string: figures for numbers, the written form and the spoken one alike"""
    t = ' '.join(SAME.get(w, w) for w in re.findall(r'[a-zäöå]+|\d+', re.sub(r'\bsata(?=(kaks|viis)i?k)', 'sata ', text.lower()))); t = re.sub(r'\b100 (\d\d)\b', r'1\1', t); t = re.sub(r'\b([23]) 00\b', r'\g<1>00', t); return t.replace(' ', '')


# ------------------------------------------------------------------------------------------------ the scene
CRASH = 'Voihan nakki!'
SCORE = [
    ('nopea, kuivan tyytyväinen, heitetty', 'Oikee kuus nypyn yli, kolkyt!'),
    ('painokas, ja sitten "kiristyy" ylempää ja kovempaa', 'Oikee neljä pitkä KIRISTYY, seitkyt!'),
    ('haukahdus, käsky', 'Vasen kaks, ÄLÄ LEIKKAA, nelkyt!'),
    ('innostunut huudahdus, luku nopeasti', 'HYPPY! Sata kakskyt!'),
    ('hätä äänessä, kova ja lyhyt, nousee koko ajan, nyt on tosi kyseessä', 'VARO! Oikee NEULA, siitä vasen yks KIRISTYY!'),
    ('helpottunut, hengästynyt, nopea', 'Vasen neljä, kaks sataa!'),
    ('auto on juuri kolhaissut kantoon: kuiva huumori, melkein naurua', 'Voihan nakki!'),
]
SCENE = ('{who}, suomalainen rallin kartanlukija, istuu vöissä ralliautossa, joka kulkee täyttä vauhtia metsäisellä sorapätkällä. Moottori kirkuu, joten jokainen sana HUUDETAAN keuhkojen pohjasta kypärämikrofoniin kuljettajalle melun yli. '
         'Aito tallenne autosta, ei studiosta. Kuiva, nopea, äärimmäisen keskittynyt; mitä vaarallisempi paikka, sitä kovempi ja lyhyempi huuto. Auto pomppii, henki salpautuu nuottien välissä. Jokaisella nuotilla on aivan oma sävelensä. '
         'Puhuu suomea äidinkielenään: paino aina ensimmäisellä tavulla, pitkät vokaalit ja kaksoiskonsonantit selvästi pitkiä, y, ä ja ö puhtaita, ei mitään vierasta korostusta. Ei koskaan lukija, ei navigaattori, ei elokuvatraileri. ')
RULE = 'Kahden nuotin välissä täysi sekunti hiljaisuutta, nuotin sisällä ei taukoa. Hakasuluissa olevat sanat ovat ohjeita, niitä ei koskaan lausuta.'
LOUDER = ' ÄÄNI ON KOKO AJAN TÄYTTÄ HUUTOA, niin kovaa kuin keuhkoista lähtee, ääni melkein särkyy. Ei koskaan puhetta, ei hetkeksikään rauhallinen.'
ENGLISHMAN = 'An Englishman who speaks no Finnish at all reads these Finnish rally notes from a sheet, loudly, with a heavy English accent and English stress. A full second of silence between two lines. The words in square brackets are directions, never spoken.'


def stretch(voice, who, take=0, scene=None): return lambda: speak(G, '\n\n'.join(f'[{d}] {t}' for d, t in SCORE), voice, scene or SCENE.format(who=who) + RULE, take=take)
def louder(voice, who, take=0): return lambda: speak(G, '\n\n'.join(f'[HUUTAA TÄYSILLÄ, {d}] {t.replace(".", "!")}' for d, t in SCORE), voice, SCENE.format(who=who) + LOUDER + ' ' + RULE, take=take)
def native(voice, take=0, **more): return lambda: speak(IN, '[huutaa täysillä ralliauton melun yli, nopea, kuiva, kireä, hengästynyt] ' + ' <break time="1s" /> '.join(t for _, t in SCORE), voice, take=take, **more)


VOICES = {
    'g-algenib': stretch('Algenib', 'Viisikymppinen, karheaääninen, kuiva mies'), 'g-iapetus': stretch('Iapetus', 'Nelikymppinen, matalaääninen, rauhallisen kova mies'), 'g-fenrir': stretch('Fenrir', 'Kolmikymppinen, kiivas ja terävä mies'),
    'g-sadachbia': stretch('Sadachbia', 'Kolmikymppinen, vilkas ja kovaääninen mies'), 'g-alnilam': stretch('Alnilam', 'Nelikymppinen, jämäkkä mies'), 'g-kore': stretch('Kore', 'Kolmikymppinen, napakka ja kovaääninen nainen'),
    'g-zephyr': stretch('Zephyr', 'Nuori, terävä ja peloton nainen'), 'g-autonoe': stretch('Autonoe', 'Nelikymppinen, jämäkkä nainen'),
    'i-antti': native('Antti'), 'i-joonas': native('Joonas'), 'i-mikko': native('Mikko'), 'i-aino': native('Aino'), 'i-kaisa': native('Kaisa'), 'i-satu': native('Satu'),
    'l-alnilam': louder('Alnilam', 'Nelikymppinen, jämäkkä mies'), 'l-algenib': louder('Algenib', 'Viisikymppinen, karheaääninen, kuiva mies'), 'l-sadachbia': louder('Sadachbia', 'Kolmikymppinen, vilkas ja kovaääninen mies'), 'l-autonoe': louder('Autonoe', 'Nelikymppinen, jämäkkä nainen'),
    **{f'l-algenib-{t}': louder('Algenib', 'Viisikymppinen, karheaääninen, kuiva mies', t) for t in (1, 2, 3)}, **{f'g-autonoe-{t}': stretch('Autonoe', 'Nelikymppinen, jämäkkä nainen', t) for t in (1, 2, 3)},
    'i-mikko-1': native('Mikko', 1), 'i-mikko-fast': native('Mikko', speed=1.15), 'i-mikko-fast-1': native('Mikko', 1, speed=1.15), 'g-alnilam-1': stretch('Alnilam', 'Nelikymppinen, jämäkkä mies', 1),
    'control': stretch('Puck', '', scene=ENGLISHMAN),      # must be found out by whoever judges
}
KEYS = [*CALLS, 'crash']
def said(k): return CRASH if k == 'crash' else phrase(k)


def clips(name):
    """{call: clip}. A double consonant is a silence of 0.12 to 0.25 s: shortened like a pause, "leikkaa" becomes "leikaa" and the speaker a foreigner. Only longer ones are pauses"""
    x = sf.read(VOICES[name]())[0]; parts = cut(x, [0.18 + 0.17 * syllables(said(k)) for k in KEYS])
    if not parts: raise RuntimeError(f'cannot be cut apart ({len(x) / RATE:.1f} s)')
    return {k: bare(tighten(x[a:b], 0.13, 0.26)) for k, (a, b) in zip(KEYS, parts)}


URGENT = [0.0, 1.0, 1.0, 0.5, 2.0, 0.0, 0.0]


def probe(names):
    """asks, cuts apart, and lets the recogniser write down each call, dry and on the bad radio"""
    money = used(); ears = Ears(CACHE / 'heard-fi.json', 'fi')
    def one(n):
        try: return clips(n)
        except Exception as e: return str(e)[:200]
    with ThreadPoolExecutor(8) as pool: found = dict(zip(names, pool.map(one, names)))
    good = {n: g for n, g in found.items() if isinstance(g, dict)}; flat = [(n, k, how) for n in good for how in ('dry', 'radio') for k in KEYS]
    def sound(n, k, how): x = good[n][k]; return np.pad(x * 10 ** ((-20 - loudness(x)) / 20) if how == 'dry' else crappy(x, 'bad', -16.5 + URGENT[KEYS.index(k)]), 4800)
    heard = dict(zip(flat, ears.hear([sound(*q) for q in flat])))
    for n in names:
        if n not in good: print(f'{n:14} FAILED {found[n]}'); continue
        t = tune({k: good[n][k] for k in CALLS}); print(f"{n:14} {t['hz']:4.0f} Hz melody inside {t['inside']:4.1f} between {t['between']:3.1f} {t['seconds']:4.1f} s")
        for how in ('dry', 'radio'):
            h = [heard[n, k, how] for k in KEYS]; exact = [plain(q) == plain(said(k)) for q, k in zip(h, KEYS)]; near = [loosely(q) == loosely(said(k)) for q, k in zip(h, KEYS)]
            print(f"   {how:5} exact {sum(exact)}/7, as a Finn hears it {sum(near)}/7 | " + ' | '.join(q for q, o in zip(h, near) if not o))
    print(f'spent {used() - money:.3f}')


THREE = {    # name by what one hears: (route, how much faster, {call: from another take of the same voice})
    '1-raspy-veteran': ('l-algenib', 1.0, {'crash': 'l-algenib-1'}),
    '2-barking-sergeant': ('i-mikko', 1.12, {}),
    '3-sharp-woman': ('g-autonoe', 1.0, {'crash': 'g-autonoe-2'}),
}


def performance(name):
    from make import faster
    route, by, other = THREE[name]; got = clips(route) | {k: clips(r)[k] for k, r in other.items()}; return {k: faster(got[k], by) if by > 1.01 else got[k] for k in KEYS}


def build():
    from incar import bed
    road = bed(26)
    for name in THREE:
        g = performance(name); gap = min(0.47, (20 - 1.4 - 0.33 * len(g) - sum(len(x) for x in g.values()) / RATE) / (len(g) - 1)); y = incar(g, 'mild', road, URGENT, gap); print(f'{name:22} {len(y) / RATE:4.1f} s {save(y, HERE / "auditions/finnish" / (name + ".mp3"))} LUFS', flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'build': build()
    if sys.argv[1] == 'probe': probe(sys.argv[2:] or list(VOICES))
