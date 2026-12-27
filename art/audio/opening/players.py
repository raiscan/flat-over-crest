"""The motor club band. Each player takes their own breath."""
import numpy as np
from studio import RATE, TAU, clock, edge, hz, peak, place, rms, tone


def partials(t, phase, weights):
    # A single turn of the pipe, then read it at the speed of the player.
    size = 4096
    h = np.arange(len(weights))
    wave = np.fft.irfft(weights*np.exp(-1j*np.pi*h*(h-1)/len(h)), n=size)
    wave /= rms(wave)
    return np.interp((phase % 1)*size, np.arange(size+1), np.r_[wave, wave[0]])


def trumpet(stage, name, at, note, length, gain, pan, cents=0, part='tune', bite=1):
    """The game's horn, one trumpet uncoupled and cut to the required length."""
    rng = stage.rng
    spec = stage.horns[name]
    f, attack = hz(note), spec['attack']
    t = clock(length+.09)
    phase = rng.uniform(0, 1)
    pressure = (1-spec['scoop'])*np.exp(-t/(.012+attack))
    shake = np.sin(TAU*(t*rng.uniform(4.5, 5.4) + phase)) * np.minimum(1, t*2)
    drift = cents + rng.uniform(-2, 2) + 6*shake + 2.5*np.sin(11*t)
    cycles = np.cumsum(f * (1-pressure) * 2**(drift/1200)) / RATE
    y = partials(t, cycles+phase, np.asarray(spec['waves'][note]))
    # The lip of the trumpet speaks late, then dies away before the air stops.
    dull = tone(y, min(2600, 2.2*f))
    arc = .72 + .22*np.sin(np.pi*t/t[-1]) + .32*np.exp(-10*t)
    lip = np.minimum(1, t/(attack+.037)) * bite * (.65 + .23*np.cos(t*6)) * arc
    y = (.88-lip*.6)*dull + lip*y
    air = tone(rng.standard_normal(len(t)), [850, 4200], 'band')
    y += air*(.17*np.exp(-25*t)+.036)
    env = edge(t, attack*1.7, .112) * arc * (1 + shake*.026)
    stage.add(part, at, y*env, gain, pan)


def brass(stage, at, note, length, gain, strength=1):
    # A solid centre and two more cars on either side. The lower octave sits further away.
    size = min(1, strength)
    trumpet(stage, 'trophee', at-.016, note, length, gain*.66, -.045, 0, bite=.91)
    trumpet(stage, 'tarn', at+.008, note, length*.99, gain*.49*size, .38, -7, bite=.83)
    trumpet(stage, 'fubuki', at-.002, note, length*.98, gain*.41*size, -.41, 6, bite=.78)
    trumpet(stage, 'trophee', at+.017, note-12, length*.97, gain*.53*strength, -.17, 4)
    if strength > 1:
        trumpet(stage, 'vesper', at+.024, note, length*.95, gain*(strength-1), .64, 10)


def strings(stage, at, note, length, gain, pan):
    """A few bows behind the engines. A bridge resonance and a different finger on each string."""
    rng, f = stage.rng, hz(note)
    t = clock(length+.16)
    n = np.arange(1+int(9600/f))
    bridge = .4 + 1.4*np.exp(-((n*f-560)/320)**2) + .85*np.exp(-((n*f-2570)/880)**2)
    for i in (-1, 0, 1):
        cents = i*7 + rng.uniform(-3, 3)
        sway = np.sin(TAU*(rng.uniform(4.6, 5.8)*t+rng.random()))
        cents += 12*sway*np.minimum(1, t*2) + 4*np.sin(12*t) - 25*np.exp(-t*21)
        cycles = np.cumsum(f * 2**(cents/1200)) / RATE
        weights = bridge*rng.uniform(.6, 1.2, len(n))*np.sin(n*rng.uniform(.31, .55))/np.maximum(1, n)**1.12
        y = partials(t, cycles+rng.random(), weights)
        rasp = tone(rng.standard_normal(len(t)), [1200, 5400], 'band')
        y += rasp*(.13+.28*np.exp(-t*17))
        bow = edge(t, min(length*.27, rng.uniform(.092, .16)), .20)
        bow *= (.72 + .28*np.sin(np.pi*t/t[-1]))*(1+.04*sway)
        stage.add('body', at+rng.uniform(-.041, .015), y*bow, gain*.57, pan+.14*i)


def turbo(stage, at, note, length, gain, pan=.12):
    # Two notes of the compressor wheel, bent into one another by the air.
    t, f = clock(length+.13), hz(note)
    wobble = np.sin(TAU*(5.42*t+.23*np.sin(t*3)))
    cycles = np.cumsum(f * (1-.089*np.exp(-t*27)+.009*wobble)) * TAU/RATE
    jet = tone(stage.rng.standard_normal(len(t)), [f*.84, f*1.23], 'band')
    y = np.sin(cycles) + .27*np.sin(2*cycles) + .47*jet
    stage.add('tune', at, y*edge(t, .09, .17), gain, pan)


def modes(t, series, ratio=1):
    """Free vibration after a blow. Frequencies, strengths and decay times."""
    y = np.zeros(len(t))
    for f, a, tau in series:
        y += a*np.cos(TAU*f*ratio*t) * np.exp(-t/tau)
    return y


def grit(rng, t, band, decay):
    x = tone(rng.standard_normal(len(t)), band, 'band')
    return x / rms(x) * np.exp(-t/decay)


def impact(rng, name, size=1):
    """The relay has a return spring, the boot a thin skin. The heavy door seals twice."""
    t = clock(dict(relay=.086, nut=.31, door=.76, boot=.5, jack=.28)[name])
    ratio = size * rng.uniform(.979, 1.021)
    if name == 'relay':
        x = modes(t, [(1320, 1, .004), (2340, .73, .0027), (4530, .37, .007)], ratio)
        y = x + .36*np.roll(x, int(.008*RATE)) + .44*grit(rng, t, [2500, 8100], .0019)
    elif name == 'nut':
        x = modes(t, [(1260, .85, .022), (2172, .47, .067), (3780, .4, .042), (5952, .35, .033)], ratio)
        y = x + .55*grit(rng, t, [1800, 10500], .009)
    elif name == 'jack':
        x = modes(t, [(330, 1, .019), (731, .71, .027), (1222, .53, .016), (3455, .49, .011)], ratio)
        y = x + .58*np.roll(x, int(.025*RATE)) + .77*grit(rng, t, [380, 6300], .019)
    else:
        boot = name == 'boot'
        base = 96 if boot else 54
        air = np.sin(TAU*ratio*(base*t + 2.15*(1-np.exp(-42*t)))) * np.exp(-t/(.085 if boot else .154))
        skin = modes(t, [(111, .9, .087), (164, .7, .051), (312, .4, .042), (728, .18, .036)], ratio*(1.52 if boot else 1))
        catch = grit(rng, t, [750, 5240], .011) + .5*grit(rng, t, [3100, 9200], .023)
        y = 2*air + skin + .68*grit(rng, t, [76, 430], .068)
        y += (.69 if boot else .33)*(catch + np.roll(catch, int(.019*RATE))*.57)
        y += np.roll(air, int(.032*RATE))*.49
    return peak(y*edge(t, .00028, .014))


def hit(stage, name, at, gain, pan=0, size=1):
    stage.add('drums', at, impact(stage.rng, name, size), gain, pan)


def ring(stage, at, note, gain, pan, part='body'):
    t, f = clock(2.8), hz(note)
    x = modes(t, [(1, 1, .62), (2.006, .53, .46), (2.73, .36, .19), (4.115, .31, .25), (6.34, .19, .09)], f)
    stage.add(part, at, x*edge(t, .002, .22), gain, pan)
