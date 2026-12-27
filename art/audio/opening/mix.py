"""Run with --out /path/to/film-audio. The same mix feeds the five stems, film and game."""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
import soundfile as sf

from foley import badge, effect
from score import play
from studio import HERE, RATE, Stage, clock, db, edge, encode, peak, rms, tone, TAU


def cues(path, voice):
    records = json.loads(path.read_text())
    if not isinstance(records, list):
        raise ValueError('Expected an array of sounds from the recorder')
    for item in records:
        at, weight, x, distance = (item[k] for k in ('at', 'weight', 'x', 'distance'))
        length = item.get('long', 0)
        if not (np.isfinite([at, weight, x, distance, length]).all() and 0 <= at < 96
                and 0 <= weight <= 1 and distance >= 0 and 0 <= length <= 96):
            raise ValueError(f'Check cue {item}')
    if voice:
        records.append(dict(at=50.5, kind='voice', weight=1, x=0, distance=0))
    return sorted(records, key=lambda row: row['at'])


def lamp(s, records):
    # Filament and transformer. Leave a clear pause after the sheep.
    switches = [c['at'] for c in records if c['kind'] == 'switch']
    if len(switches) != 2 or switches[0] >= switches[1]:
        raise ValueError('Expected one switch on and one switch off')
    on, off = switches
    t = clock(off-on-2)
    angle = TAU*50*t
    y = .003*np.sin(angle) + .005*np.sin(2*angle) + .0018*np.sin(4*angle) + .0007*np.sin(12*angle)
    y *= 1+.057*np.sin(t*17)+2.8*np.exp(-t*2.4)
    s.add('machinery', on, y*edge(t, .046, 2.1), 1, .04)


def strongest(x):
    # Loudest 40 ms, measured in 10 ms steps. Include the air above a very short click.
    hop = RATE//100
    blocks = np.pad(x, (0, (-len(x)) % hop + 3*hop)).reshape(-1, hop)
    energies = np.mean(blocks**2, axis=1)
    window = np.convolve(energies, [.25]*4, 'valid')
    return int(np.argmax(window))*hop, np.sqrt(np.max(window))


# Featured contacts. Aim this many dB below the band for the strongest 40 ms.
# Other moving parts still follow the camera's distance and the weight of the prop.
FEATURE = {
    ('mug', 'click'): 5,
    ('village', 'lift'): 4, ('village', 'bell'): 6,
    ('mainland', 'click'): 5, ('mainland', 'slam'): 2,
    ('coast', 'ratchet'): 3, ('coast', 'lighthouse'): 5,
    ('glen', 'roll'): 5, ('fjell', 'chain'): 4, ('noel', 'roll'): 3,
    ('jarvi', 'splash'): 4, ('col', 'bell'): 5, ('sakura', 'paper'): 5,
    ('outback', 'wind'): 5, ('terra', 'wind'): 4, ('savanna', 'elephant'): 4,
    ('island', 'tape'): 5, ('lava', 'slam'): 3, ('lava', 'cups'): 4,
}


def machinery(s, records):
    lamp(s, records)
    # The model itself plays the accented blows. Ease the drum section back for each
    # contact, taking the strongest envelope where two sets of gears meet.
    duck = np.ones(len(s.tracks['drums']), 'f')
    for cue in records:
        if cue['kind'] not in ('click', 'clunk', 'slam', 'door', 'lighthouse', 'cups'):
            continue
        i = round(cue['at']*RATE)
        a, b = max(0, i-960), min(len(duck), i+7680)
        dip = np.interp(np.arange(a, b)-i, [-960, 0, 2400, 7680], [0, 1, 1, 0])
        duck[a:b] = np.minimum(duck[a:b], 1-dip*(.22+.38*cue['weight']))
    s.tracks['drums'] *= duck[:, None]
    music = tone(sum(s.tracks[k].mean(axis=1) for k in s.tracks if k != 'machinery'), [210, 7600], 'band')
    report = []
    for cue in records:
        at, kind, weight = cue['at'], cue['kind'], cue['weight']
        i = round(at*RATE)
        pan = float(np.clip(cue['x']*.79, -.88, .88))
        distance = cue['distance']
        rng = np.random.default_rng([i, *kind.encode()])
        x = effect(rng, s.horns, cue)
        if kind == 'clunk' and at == 88.5:
            badge(s, at)
        release = .011
        if kind == 'switch' and at > 90:
            # The cord starts moving at 94.13. Here the mark is the end of the pull.
            i -= round(.37*RATE)
            release = .005
        # Distant gears have less top.
        near = 1/np.sqrt(1+(distance/32)**2)
        x = tone(x, 2800+10700*near)
        t = np.arange(len(x))/RATE
        x = peak(x * edge(t, .00036, min(release, len(t)/RATE*.14)))
        offset, level = strongest(tone(x, [210, 7600], 'band'))
        begin = i+offset
        band = rms(music[begin:begin+RATE//25]) if begin < len(music) else 0
        # Stage directions set the balance. Follow the band only halfway so the wood
        # and metal still have a weight of their own in the quiet passages.
        presence = .011+.046*weight
        if kind in ('elephant', 'train', 'ferry', 'kettle'):
            presence *= 1.45
        if kind == 'sheep':
            presence *= 2.46
        if kind == 'switch' or (kind == 'clunk' and at == 88.5):
            presence *= 1.96
        target = presence*(.42+.58*near)*np.clip((band/.08)**.5, .76, 1.36)
        below = FEATURE.get((cue.get('land'), kind))
        if at == 77.25 and kind == 'click':
            below = 2
        if below is not None:
            if kind == 'splash':
                below += (.72-weight)*12
            target = max(target, band*10**(-below/20))
        if kind == 'voice':
            target = .081  # Keep Arthur at his original level even over the Bock.
        gain = min(target/max(level, 1e-6), .68 if below is not None else .19+.43*weight)
        s.add('machinery', i/RATE, x, gain, pan)
        ratio = round(db(level*gain/band), 1) if band > 1e-6 else 'alone'
        report.append([at, kind, round(pan, 3), round(distance, 2), round(db(level*gain), 1), ratio])
    return report


def render(out, sheet, voice=True):
    records = cues(sheet, voice)
    s = Stage(96)
    play(s)
    report = machinery(s, records)
    s.print_mix(out, 'opening')
    with (out/'levels.csv').open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['second', 'sound', 'pan', 'metres', 'before master dBFS', 'over music dB'])
        writer.writerows(report)
    mp3 = out / 'opening.mp3'
    encode(out/'opening.wav', mp3)
    print(len(records), 'cues,', mp3.stat().st_size, 'bytes')
    if mp3.stat().st_size > 1_600_000 or sf.info(mp3).frames != 96*RATE:
        raise ValueError('Check size and gapless duration of the game mix')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--cues', type=Path, default=HERE/'cues.json')
    parser.add_argument('--no-voice', action='store_true')
    args = parser.parse_args()
    render(args.out, args.cues, not args.no_voice)
