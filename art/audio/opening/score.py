"""Eleven Winters. One line to a bar. Lengths in quavers, six to a bar."""
from players import brass, hit, strings

THEME = [
    # bass and inner parts     five cylinders     trumpets
    ('D2 F#3 A3 E4',          'D3 D3 E3 B2 D3', 'F#4/2 A4/1 E5/4'),
    ('D2 G3 B3 D4',           'D3 D3 E3 B2 D3', '-/1 D5/2 B4/2 A4/1'),
    ('B1 F#3 A3 D4',          'B2 B2 D3 A2 B2', 'D5/5 E5/1'),
    ('A1 E3 A3 C#4',          'A2 A2 B2 E3 C#3','A4/4 -/2'),
    ('F#2 F#3 A3 D4',         'D3 D3 E3 B2 D3', 'F#4/2 A4/1 E5/4'),
    ('C2 G3 C4 E4',           'C3 C3 D3 A2 C3', '-/1 D5/2 B4/2 A4/1'),
    ('B1 G3 B3 D4',           'B2 B2 D3 A2 B2', 'G4/2 B4/1 D5/3'),
    ('A1 E3 A3 C#4',           'A2 A2 B2 E3 A2', 'C#5/5 -/1'),
    ('G1 D3 G3 B3',           'G2 G2 A2 D3 B2', 'B4/2 D5/1 A5/4'),
    ('A1 E3 A3 C#4',          'A2 A2 B2 E3 C#3','-/1 G5/2 E5/2 D5/1'),
    ('B1 F#3 B3 D4',          'B2 B2 D3 A2 B2', 'F#5/3 D5/2 A4/1'),
    ('F#2 F#3 A3 D4',         'D3 D3 E3 B2 D3', 'E5/4 -/2'),
    ('G1 D3 G3 B3',           'G2 G2 A2 D3 B2', 'D5/2 B4/1 G4/2 A4/1'),
    ('Bb1 F3 Bb3 D4',         'Bb2 Bb2 D3 G2 Bb2', 'D5/4 C5/1 Bb4/1'),
    ('A1 E3 A3 C#4',          'A2 A2 B2 E3 C#3','A4/2 E5/1 C#5/3'),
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
