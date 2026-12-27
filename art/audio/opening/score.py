"""Eleven Winters. One line to a bar. Lengths in quavers, six to a bar."""
import numpy as np
from studio import RATE, clock
from players import brass, hit, ring, strings, trumpet, turbo

THEME = [
    # bass and inner parts     five cylinders     trumpets
    ('D2 F#3 A3 E4',          'D3 D3 E3 B2 D3', 'F#4/2 A4/1 E5/4'),
    ('D2 G3 B3 D4',           'D3 D3 E3 B2 D3', '-/1 D5/2 B4/2 A4/1'),
    ('B1 F#3 A3 D4',          'B2 B2 D3 A2 B2', 'D5/5 E5/1'),
    ('A1 E3 A3 C#4',          'A2 A2 B2 E3 C#3', 'A4/4 -/2'),
    ('F#2 F#3 A3 D4',         'D3 D3 E3 B2 D3', 'F#4/2 A4/1 E5/4'),
    ('C2 G3 C4 E4',           'C3 C3 D3 A2 C3', '-/1 D5/2 B4/2 A4/1'),
    ('B1 G3 B3 D4',           'B2 B2 D3 A2 B2', 'G4/2 B4/1 D5/3'),
    ('A1 E3 A3 C#4',          'A2 A2 B2 E3 A2', 'C#5/5 -/1'),
    ('G1 D3 G3 B3',           'G2 G2 A2 D3 B2', 'B4/2 D5/1 A5/4'),
    ('A1 E3 A3 C#4',          'A2 A2 B2 E3 C#3', '-/1 G5/2 E5/2 D5/1'),
    ('B1 F#3 B3 D4',          'B2 B2 D3 A2 B2', 'F#5/3 D5/2 A4/1'),
    ('F#2 F#3 A3 D4',         'D3 D3 E3 B2 D3', 'E5/4 -/2'),
    ('G1 D3 G3 B3',           'G2 G2 A2 D3 B2', 'D5/2 B4/1 G4/2 A4/1'),
    ('Bb1 F3 Bb3 D4',         'Bb2 Bb2 D3 G2 Bb2', 'D5/4 C5/1 Bb4/1'),
    ('A1 E3 A3 C#4',          'A2 A2 B2 E3 C#3', 'A4/2 E5/1 C#5/3'),
    ('D2 F#3 A3 D4',          'D3 D3 E3 B2 D3', 'D5/5 -/1'),
]


def pitch(text):
    return 12*(1+int(text[-1])) + 'C.D.EF.G.A.B'.index(text[0]) + text.count('#') - text.count('b')


def pitches(line):
    return [pitch(word) for word in line.split()]


def lead(stage, start, line, gain, strength=1, shift=0):
    at = start
    for token in line.split():
        name, duration = token.split('/')
        length = float(duration)*.25
        if name != '-':
            weight = 1 if length >= .7 else .91 if length >= .46 else .79
            brass(stage, at, pitch(name)+shift, length-.055, gain*weight, strength)
        at += length


def relay(s, at, level):
    hit(s, 'relay', at, .118*level, -.29, 1.09)
    hit(s, 'relay', at+.75, .098*level, -.29, .78)


def drive(s, at, line, force, bass=True, four=True):
    # A long and short push on the same note, then the little answering turn.
    low = pitches(line[0])[0]
    if bass:
        s.stroke(at, 'bull', low, 1.54, .061*force, 0, .84, .98)
    for k, (q, length, gain, note) in enumerate(zip((0, 1.5, 2, 3, 5), (1.42, .53, .9, 1.82, .82),
                                                    (1, .65, .8, .98, .69), pitches(line[1]))):
        offset = 0 if k in (0, 3) else s.rng.uniform(-.008, .008)
        s.stroke(at+q*.25+offset, 'bock', note, length*.25, .063*gain*force, -.32, .95*gain, .97 if k == 0 else .99)
        if four and k in (0, 3):
            s.stroke(at+q*.25+.012, 'fubuki', low+12 if low < 33 else low, .56, .032*force, .43, .74, .98)


def chord(s, at, line, gain, length=1.5):
    for note, pan in zip(pitches(line[0])[1:], (.43, -.57, .23)):
        strings(s, at, note, length, gain, pan)


def beat(s, at, k, gain):
    hit(s, 'door', at, .59*gain, -.07, 1 if k % 2 == 0 else 1.13)
    hit(s, 'boot', at+.751, .44*gain, .22)
    hit(s, 'jack', at+.738, .21*gain, -.44)
    hit(s, 'nut', at+.5, .091*gain, .58, .84)
    if k % 2:
        hit(s, 'door', at+1.247, .34*gain, .07, 1.29)
        hit(s, 'nut', at+1.374, .083*gain, .51, 1.17)
    if k % 4 == 3:
        hit(s, 'boot', at+1.02, .29*gain, -.22, 1.24)
        s.stroke(at+1.25, 'bull', 0, .34, .36*gain, .17)


NORTH = [
    # Snow. Open strings, with the whistle taking the long notes of the tune.
    ('B1 F#3 C#4 D4',  'B2 B2 D3 A2 B2',   'F#5'),
    ('B1 G#3 B3 E4',   'B2 B2 C#3 G#2 B2', 'E5'),
    ('G1 D3 B3 F#4',   'G2 G2 A2 D3 B2',   'D5'),
    ('F#1 C#3 A3 E4',  'F#2 F#2 A2 C#3 A2','C#5'),
    # The branches unfold one above the other.
    ('E2 G3 B3 F#4',   'E3 E3 F#3 B2 E3',  'B4 E5 G5'),
    ('A1 A3 D4 E4',    'A2 A2 B2 E3 A2',   'A4 D5 A5'),
    ('B1 G3 B3 D4',    'B2 B2 D3 G2 B2',   'G4 D5 B5'),
    ('A1 E3 A3 C#4',   'A2 A2 B2 E3 C#3',  'A4 E5 C#6'),
]

ELDVIK = [
    ('Bb1 F3 Bb3 D4',  'Bb2 Bb2 D3 G2 Bb2', 'D5/2 F5/1 C6/3'),
    ('C2 G3 C4 E4',    'C3 C3 D3 A2 C3',    'B5/2 A5/1 G5/3'),
    ('A1 D3 A3 F#4',   'D3 D3 E3 B2 D3',    'F#5/2 A5/1 D6/3'),
    ('A1 E3 G3 C#4',   'A2 A2 B2 E3 C#3',   'C#6/3 A5/2 -/1'),
]


def second(bar):
    return 1.5*(bar-1)


def undercarriage(s):
    for bar in range(3, 57):
        at = second(bar)
        quiet = 25 <= bar < 37
        relay(s, at, .8 if quiet else 1.44)
        if bar < 9:
            drive(s, at, THEME[(0, 0, 1, 0, 8, 7)[bar-3]], .50+.077*(bar-3), bar >= 5, bar >= 6)
            if bar >= 5:
                beat(s, at, bar-5, .51+.12*(bar-5))
        elif bar <= 24:
            i = bar-9
            drive(s, at, THEME[i], .89+.008*i)
            beat(s, at, i, .96 if i != 15 else .54)
        elif bar < 33:
            i = bar-25
            drive(s, at, NORTH[i], .40+.028*i, i >= 4, False)
            if i >= 4:
                hit(s, 'nut', at+.75, .094, .52, 1.26)
                hit(s, 'door', at, .23+.044*(i-4), -.1, .91)
        elif bar >= 37:
            i = bar-37
            drive(s, at, THEME[i] if i < 16 else ELDVIK[i-16], .67+.027*i, i > 0, i > 3)
            if i < 4:
                hit(s, 'door', at, .36+.055*i, .06)
                hit(s, 'nut', at+1.25, .08, .48)
            else:
                beat(s, at, i, .82+.028*(i-4))
            if i >= 8:
                hit(s, 'boot', at+.504, .16+.016*(i-8), -.31, 1.29)
                hit(s, 'jack', at+1, .14+.012*(i-8), .42, .76)
            if i >= 16:
                hit(s, 'door', at+.75, .51, .09, 1.16)
                for k in range(i-14):
                    hit(s, 'nut', at+.125+k*.25, .092+.011*k, .67-.29*k, 1.05+.09*k)

    # At the lamp the five-cylinder is allowed to run on its own. Speed in notes and foot 0..1.
    s.stroke(48, 'bock', 45, 6, .045, -.06, run=[
        (0, 45, .29), (.74, 45, .34), (.92, 50, .68), (1.42, 50, .53), (1.5, 50, .83),
        (1.87, 50, .41), (2, 52, .81), (2.21, 52, .9), (2.28, 47, .12), (2.87, 47, .19),
        (3, 45, .45), (3.65, 45, .38), (4.35, 42, .13), (4.50, 42, .68), (5.27, 54, 1),
        (5.67, 57, .97), (5.78, 50, .10), (6, 50, .24),
    ])
    # One last downbeat, held until the rings meet.
    s.stroke(84, 'bull', 38, 4.42, .078, 0)
    s.stroke(84, 'bock', 50, 4.38, .065, -.33)
    s.stroke(84.02, 'fubuki', 45, 4.34, .037, .46)
    hit(s, 'door', 84, .78, -.06, .92)
    hit(s, 'boot', 84.011, .53, .34, 1.04)
    hit(s, 'nut', 84.018, .19, -.52)
    s.stroke(84, 'bull', 0, .32, .48, .32)


def play(s):
    undercarriage(s)
    s.garage()
    # A breath behind the falling camera.
    for i in range(2):
        chord(s, 9+i*1.5, THEME[8-i], .008+.005*i)
    for i, line in enumerate(THEME):
        at = second(9+i)
        chord(s, at, line, .016+.00024*i)
        lead(s, at, line[2], .090+.001*i, .96+.012*i)
        if i in (3, 7, 11):
            for j, n in enumerate([81, 79] if i == 7 else [76, 78]):
                trumpet(s, 'tarn', at+1+j*.25, n, .18, .043, .56)
        if i >= 8:
            strings(s, at, pitches(line[0])[-1]+12, 1.46, .012, -.13)

    for i, line in enumerate(NORTH):
        at = second(25+i)
        notes = pitches(line[2])
        strings(s, at, pitches(line[0])[-1]+12, 1.51, .017, .53)
        if i < 4:
            turbo(s, at, notes[0], 1.41, .039, -.23)
            ring(s, at+.75, notes[0]-12, .023, .61)
        else:
            chord(s, at, line, .011)
            for j, n in enumerate(notes):
                ring(s, at+[0, .5, .75][j], n, [.046, .038, .052][j], [-.58, .47, -.12][j])
            turbo(s, at+.75, notes[2], .68, .028)

    # A single pair of horns across the lake. New players come in on the other shore.
    descant = ['G5 F#5 E5', 'E5 C#5 A4', 'D5 B4 A4', 'A4 D5 F#5',
               'G5 D5 B4', 'F5 D5 Bb4', 'E5 C#5 A4', 'A4 D5 F#5']
    for i, line in enumerate(THEME):
        at = second(37+i)
        chord(s, at, line, .010+.00086*i)
        lead(s, at, line[2], .076+.0026*i, .35+.063*i)
        if i in (0, 1, 2, 3):
            ring(s, at, pitches(line[0])[-1]+12, .033, .33)
        if 4 <= i <= 7:
            turbo(s, at+.25, pitches(line[0])[-1]+12, 1.12, .028, .23)
        if i >= 8:
            for j, n in enumerate(pitches(descant[i-8])):
                strings(s, at+.5*j, n, .49, .018, -.38)
            trumpet(s, 'trophee', at+.74, pitches(line[0])[1], .61, .041, .53, 4)
    for i, line in enumerate(ELDVIK):
        at = second(53+i)
        chord(s, at, line, .026)
        lead(s, at, line[2], .123, 1.38)
        for j, n in enumerate(pitches(line[0])[1:]):
            trumpet(s, 'tarn', at, n+12, 1.34, .034, .41*(j-1), -5)
        strings(s, at, pitches(line[0])[-1]+12, 1.39, .025, -.52)

    # D with the ninth from the first call still in it.
    for n, pan in zip(pitches('D3 F#3 A3 E4 F#4 A4'), (-.5, .23, .44, -.66, -.22, .57)):
        strings(s, 84, n, 4.20, .024, pan)
    brass(s, 84, pitch('D5'), 4.22, .115, 1.3)
    trumpet(s, 'tarn', 84, 69, 4.12, .054, .46)
    ring(s, 84, 86, .084, -.13)
    # The table fills the frame a semiquaver before the beat. One breath of the
    # closing chord, with the ninth on top, before the horns get the tune at bar 9.
    reveal = 8.125
    chord(s, reveal, THEME[0], .025, .81)
    brass(s, reveal, pitch('E5'), .78, .098, 1.14)
    trumpet(s, 'tarn', reveal, pitch('A4'), .71, .050, .51)
    hit(s, 'door', reveal, .51, .1)
    hit(s, 'nut', reveal+.009, .19, -.44, 1.18)

    # Let the car drop to idle for Arthur and his cup. Keep the gear change.
    solo = np.interp(clock(6), [0, 2.28, 2.48, 3.79, 4.46, 6], [.85, .85, .17, .17, .71, 1])
    s.tracks['engines'][48*RATE:54*RATE] *= solo[:, None]
    s.tracks['drums'][48*RATE:54*RATE] = 0
    # All the players lean into the lid coming off, then let go together.
    burst = np.interp(clock(1.5), [0, .50, .56, .86, 1.5], [1, 1.15, 1.15, 1.09, 1])
    for part in ('tune', 'body', 'drums', 'engines'):
        s.tracks[part][82*RATE:round(83.5*RATE)] *= burst[:, None]
    # The last chord runs out of breath before the first letter hits its stop.
    breath = np.interp(clock(5), [0, .04, 1.5, 3.36, 3.96, 5], [1, .95, .91, .41, 0, 0])
    for part in ('tune', 'body', 'engines'):
        s.tracks[part][84*RATE:89*RATE] *= breath[:, None]
