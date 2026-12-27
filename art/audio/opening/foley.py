"""What the camera hears. Build each sound at the bench before putting it on the map."""
import json

import numpy as np
from scipy import signal
import soundfile as sf

from players import grit, impact, modes, partials
from studio import RATE, ROOT, TAU, clock, edge, hz, tone


def put(x, at, y, gain=1):
    i = round(at*RATE)
    if i < len(x):
        x[i:i+len(y)] += gain * y[:len(x)-i]


def whistle(f):
    return TAU/RATE*np.cumsum(f)


def struck(rng, kind):
    if kind in ('slam', 'door'):
        x = impact(rng, 'door' if kind == 'slam' else 'boot', 1.27)
        put(x, .045, impact(rng, 'jack', 1.32), .29)
        return x
    if kind in ('switch', 'click'):
        t = clock(.23)
        x = modes(t, [(613, .55, .023), (1623, .75, .016), (3120, .88, .007)], rng.uniform(.82, 1.17))
        x += .35*grit(rng, t, [550, 8500], .005)
        put(x, .029 if kind == 'switch' else .011, impact(rng, 'relay', .86), 1.2)
        if kind == 'switch':
            put(x, .006, impact(rng, 'jack', .79), 1.52)
            put(x, .078, impact(rng, 'nut', 1.73), .33)
        return x
    if kind == 'spring':
        t = clock(.72)
        angle = whistle(410 + 380*np.exp(-8*t)*np.cos(TAU*10*t))
        y = np.sin(angle)+.39*np.sin(2.06*angle)+.22*np.cos(3.24*angle)
        return (y+.27*grit(rng, t, [910, 6330], .056))*np.exp(-7.5*t)
    if kind == 'bell':
        t = clock(2.1)
        return modes(t, [(1, 1, .47), (2.009, .74, .43), (2.438, .62, .31),
                         (3.004, .56, .19), (4.13, .44, .12), (5.35, .39, .07)], hz(74))
    t = clock(.52)
    y = modes(t, [(96, .84, .089), (185, 1.2, .043), (503, .81, .027), (971, .57, .016),
                  (1960, .33, .038), (3121, .27, .018)], rng.uniform(.82, 1.24))
    y += .73*grit(rng, t, [151, 3250], .021)
    put(y, .021, impact(rng, 'jack', .7), .57)
    return y


def wheel(rng, kind, length):
    """One contact per tooth, slowing down as the catch goes home."""
    speed = dict(clock=8, ratchet=17, gear=28, chain=12, roll=23, wind=19, lift=15, tape=37)[kind]
    teeth = max(2, round(speed*length))
    t = clock(length+.11)
    p = np.minimum(1, t/length)
    # Inverse of 1.5p - .5p². Speed halves over the travel.
    y = np.zeros(len(t))
    for i in range(teeth):
        at = length*(1.5-np.sqrt(2.25-2*i/teeth))
        material = 'nut' if kind == 'chain' else 'jack' if kind in ('roll', 'lift') else 'relay'
        size = (.59 if i % 2 else .94) if kind == 'clock' else rng.uniform(.68, .89)
        touch = impact(rng, material, size)
        put(y, at, touch, (.92 if i % 4 == 0 else .58) * rng.uniform(.78, 1.16))
    angle = whistle(speed*(1.5-p))
    mesh = np.sin(angle*12)+.44*np.sin(angle*24) + .19*np.sin(angle*36)
    if kind == 'lift':
        mesh += 1.73*np.sin(angle*40)
    rush = tone(rng.standard_normal(len(t)), [420, 5900], 'band')
    y += (.13*rush + (.02 if kind in ('clock', 'tape') else .096)*mesh)*edge(t, .05, .13)
    if kind == 'tape':
        y += .55*rush*edge(t, .09, .12)
        y += .18*np.sin(whistle(1290+1150*p**2))*edge(t, .14, .19)
    return y


def fold(rng, kind, length):
    t = clock(length)
    smooth = tone(rng.standard_normal(len(t)), [470, 4900], 'band')
    sharp = tone(rng.standard_normal(len(t)), [3100, 11700], 'band')
    if kind == 'paper':
        creases = np.interp(t/length, np.linspace(0, 1, 39), rng.random(39)**3)
        x = .17*smooth + sharp*(.13+creases)
        put(x, length*.86, impact(rng, 'relay', 2.01), .73)
    elif kind == 'lighthouse':
        # The beam meets the lens on the cue. A glint of the glass, then the sweep.
        x = .36*smooth + np.sin(TAU*(t*698-56*t*t/length))
        x *= np.exp(-4*t/length)
        x += modes(t, [(1174, .9, .044), (2371, .55, .031), (3690, .4, .025)])
    else:
        groove = (.63+.36*np.sin(73*t+8*t*t))
        x = groove * (.23*smooth + tone(smooth, 740))
        x += .053*np.sin(whistle(406 + 35*np.sin(49*t)))
    return x * edge(t, .001 if kind == 'lighthouse' else .017, .036)


def splash(rng, length):
    t = clock(length)
    y = .47*grit(rng, t, [190, 3800], length*.19) + .26*grit(rng, t, [3900, 13600], length*.23)
    y += np.sin(TAU*(131*t+5*(1-np.exp(-31*t))))*np.exp(-28*t)
    # A pocket of air rises in pitch as it shrinks.
    for i in range(72):
        a = length * rng.random()**1.7
        f = rng.uniform(370, 2570)
        u = clock(rng.uniform(.021, .097))
        put(y, a, np.sin(TAU*f*(u+4*u*u))*edge(u, .002, u[-1]*.88), .19*(1-a/length))
    return y


def passage(rng, kind, length):
    t = clock(length)
    train = kind == 'train'
    glide = 1-.021*np.tanh(8*(t/length-.55))
    x = np.zeros(len(t))
    for f in ([440, 587.3, 740] if train else [110, 164.8, 220.2]):
        angle = whistle(f * glide * (1-.044*np.exp(-24*t)))
        x += np.sin(angle) + .4*np.sin(2*angle) + .22*np.sin(3*angle) + .16*np.sin(5*angle)
    if train:
        steam = tone(rng.standard_normal(len(t)), [360, 4980], 'band')
        x *= np.interp(t/length, [0, .15, .21, .32, .36, .66, .8, 1], [0, 1, 0, 0, 1, .8, 0, 0])
        x += steam * (.22+1.72*np.maximum(0, np.cos(39*t))**4)
    return x * edge(t, .095, .13)


def animal(rng, kind, length):
    """Reedy lips at the end of a trunk, or a small throat with a very large mouth."""
    t = clock(length)
    u = t/length
    sheep = kind == 'sheep'
    tremor = np.sin(TAU*(t*9.7-.78*t*t))
    if sheep:
        f = np.interp(u, [0, .08, .22, .37, .8, 1], [184, 261, 289, 273, 237, 172])
        f *= 1+.054*tremor + .008*np.sin(170*t)
        bands = [(510, 1.2, 4), (876, 2.1, 5), (1460, 1.25, 6), (2710, .88, 5)]
    else:
        f = np.interp(u, [0, .18, .32, .76, 1], [247, 411, 518, 457, 269])
        f *= 1+.024*tremor
        bands = [(785, 1.35, 3), (1720, 2.6, 4), (2890, 1.12, 3)]
    air = tone(rng.standard_normal(len(t)), 5800)
    angle = whistle(f*(1+.075*air))
    reed = np.tanh(3.4*(np.sin(angle)+.46*np.sin(angle*2+.48)))+.14*air
    y = .34*reed
    for centre, gain, q in bands:
        b, a = signal.iirpeak(centre, q, fs=RATE)
        y += gain*signal.lfilter(b, a, reed)
    y *= (.86+.21*tremor)*edge(t, min(.074, length*.2), length*.26)
    if not sheep:
        y += .7*np.sin(.19*angle)*edge(t, .09, length*.42)
    return y


def boil(rng, horns, length):
    """Both Teatime whistles reach E6 just before the lid comes off."""
    t = clock(length+.20)
    u = np.minimum(1, t/length)
    y = tone(rng.standard_normal(len(t)), [1600, 7100], 'band') * (.12+.43*u)
    f = hz(88) * np.interp(u, [0, .4, .67, .89, 1], [.33, .52, .77, .95, 1])
    f *= 1+.011*np.sin(TAU*5.6*t)*u-.46*(1-np.exp(-12*np.maximum(0, t-length)))
    for detune in (1, 1.013):
        y += partials(whistle(f*detune)/TAU, np.asarray(horns['teatime']['waves'][88])) * u**1.8
    return y * edge(t, .17, .20)


def china(t, size):
    return modes(t, [(1743, 1, .093), (2410, .86, .068), (2920, .68, .044),
                     (4970, .47, .027)], size) * edge(t, .0005, .023)


def cups(rng, length):
    # Four different cups. In lava.ts a cup meets the tray each time sin(23t)
    # crosses zero. Leave the first few frames to the lid, then hear them land.
    t = clock(length)
    x = .43*grit(rng, t, [130, 1700], .24)
    for i, scale in zip((0, 1, 3, 4), (.83, 1.17, .96, 1.31)):
        cup = china(clock(.45), scale)
        for bounce in range(6):
            at = i*.011 + bounce*np.pi/23
            gain = .32 if not bounce else .68**(bounce-1)
            put(x, at, cup, gain)
            put(x, at+.022, cup, .36*gain)
    return x


def lid(rng):
    t = clock(.74)
    y = modes(t, [(179, 1.25, .137), (452, .8, .143), (856, .61, .091),
                  (1744, .69, .038), (3031, .47, .059)])
    y += 2.1*grit(rng, t, [140, 4400], .059)
    put(y, .038, struck(rng, 'slam'), 3)
    put(y, .215, impact(rng, 'jack', 1.59), 1.44)
    return y


def paddle(rng):
    # Thumb catch at 27.75, staff takes half a turn from 28.03 to 28.50.
    t = clock(.75)
    turn = np.clip((t-.28)/.47, 0, 1)
    speed = np.sin(np.pi*turn)
    x = speed*(.72*tone(rng.standard_normal(len(t)), [330, 4130], 'band')
               + .14*np.sin(whistle(480+550*speed)))
    put(x, 0, struck(rng, 'click'))
    return x


def treadwheel(rng, length):
    # Twenty planks, one iron fixing on every other one. Same rim speed as loch.ts.
    step = TAU*.23/(20*.49)
    x = np.zeros(round(length*RATE))
    t = clock(.21)
    for i, at in enumerate(np.arange(0, length, step)):
        tap = modes(t, [(289, .94, .043), (584, 1, .029), (1290, .41, .015)], rng.uniform(.95, 1.06))
        tap += .31*grit(rng, t, [550, 3900], .016)
        put(x, at, tap*edge(t, .0007, .016), 1 if i%5 == 0 else .66)
        if i%2 == 0:
            put(x, at+.024, impact(rng, 'nut', .62), .36)
    return x


def globe(rng, length):
    # Two shells in brass rims. Beating glass notes as the rims come together.
    t = clock(length+.72)
    y = np.zeros(len(t))
    for onset, f in [(0, hz(83)), (length, hz(88))]:
        u = clock(.94)
        glass = modes(u, [(1, .86, .28), (1.004, .74, .24), (2.64, .55, .093), (4.11, .27, .045)], f)
        put(y, onset, glass*edge(u, .002, .033))
    put(y, 0, wheel(rng, 'roll', length), .63)
    return y


def sail(rng, length):
    t = clock(length)
    air = tone(rng.standard_normal(len(t)), [196, 3130], 'band')
    creak = np.sin(whistle(295-105*t/length+17*np.sin(t*93)))
    x = (air+.21*creak)*edge(t, length*.21, length*.78)
    put(x, 0, impact(rng, 'jack', .7))
    put(x, length*.39, fold(rng, 'paper', length*.58), .52)
    return x


def hook(rng):
    # The tape catches its zero stop. The free end takes a set and rings twice.
    t = clock(.44)
    x = modes(t, [(578, .86, .042), (1841, 1, .082), (2522, .9, .031), (4951, .41, .046)])
    x += .81*grit(rng, t, [470, 9710], .016)
    put(x, .019, impact(rng, 'jack', 2.32), 1.71)
    put(x, .058, impact(rng, 'nut', 1.64), 1.11)
    return x


def badge(s, at):
    # Stops in ms from the start of the roll in works/badge.ts. The S is a beat late.
    rng = np.random.default_rng(885)
    for ms in (12, 43, 75, 107, 151, 173, 217, 248, 278, 316, 353, 383, 412, 439, 1230):
        pan = .58*min(1, ms/240-1)
        snap = impact(rng, 'relay', rng.uniform(.74, 1.32))
        put(snap, .006, impact(rng, 'nut', 1.42), .52)
        snap *= edge(clock(len(snap)/RATE), .0003, .018)
        s.add('machinery', at-.48+ms/1000, snap, .30 if ms > 480 else .16, pan)


def cord(rng):
    # Braid rubbing through the eye from the start of the pull to the latch.
    # The toggle clicks 33 ms before black. Leave 24 ms for the MP3
    # decoder's filter bank before the first frame of black.
    t = clock(.346)
    speed = np.sin(np.pi*t/.346)
    x = .20*tone(rng.standard_normal(len(t)), [1190, 4600], 'band')
    x *= speed*(.5+.42*np.cos(whistle(76*speed)))
    x += .042*speed*np.sin(whistle(428+533*t))
    put(x, .294, impact(rng, 'jack', .87), .52)
    put(x, .337, impact(rng, 'relay', 1.33), 1.21)
    return x


def last_word():
    # The bank already includes the clink of the saucer.
    folder = ROOT / 'assets/audio/voices/arthur'
    at, length = json.loads((folder/'codriver.json').read_text())['voice-common']['praise2']
    with sf.SoundFile(folder/'voice-common.mp3') as bank:
        bank.seek(round(at*bank.samplerate))
        x = bank.read(round(length*bank.samplerate))
        return signal.resample_poly(x, RATE, bank.samplerate)


def effect(rng, horns, cue):
    kind, length, land = cue['kind'], cue.get('long', 0), cue.get('land')
    if kind == 'switch' and cue['at'] > 90:
        return cord(rng)
    if land == 'mug' and kind == 'click':
        x = china(clock(.46), .81)
        put(x, .026, impact(rng, 'nut', .91))
        return x
    if land == 'mainland' and kind == 'click':
        return paddle(rng)
    if land == 'mainland' and kind == 'slam':
        return struck(rng, 'clunk')
    if land == 'glen' and kind == 'roll':
        return treadwheel(rng, length)
    if land == 'noel' and kind == 'roll':
        return globe(rng, length)
    if land == 'terra' and kind == 'wind':
        return sail(rng, length)
    if land == 'island' and kind == 'click' and cue['at'] == 77.25:
        return hook(rng)
    if land == 'lava' and kind == 'slam':
        return lid(rng)
    if kind in ('click', 'clunk', 'door', 'slam', 'switch', 'spring', 'bell'):
        return struck(rng, kind)
    if kind in ('clock', 'ratchet', 'gear', 'chain', 'roll', 'wind', 'lift', 'tape'):
        return wheel(rng, kind, length or .72)
    if kind in ('slide', 'lighthouse', 'paper'):
        return fold(rng, kind, length or .42)
    if kind == 'splash':
        return splash(rng, length or .69)
    if kind in ('train', 'ferry'):
        return passage(rng, kind, length or 1.06)
    if kind in ('sheep', 'elephant'):
        return animal(rng, kind, length or .91)
    if kind == 'kettle':
        return boil(rng, horns, length or 3)
    if kind == 'cups':
        return cups(rng, length or 1.3)
    if kind == 'voice':
        return last_word()
    raise ValueError(f'Unknown sound {kind!r}')
