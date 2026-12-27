"""Check the files the editor will receive, including the decoded game file."""
import csv
from pathlib import Path
import sys

import numpy as np
import soundfile as sf

from score import THEME, pitch
from studio import RATE, db, hz, meter, rms, tone


def read(path):
    info = sf.info(path)
    if path.suffix == '.wav':
        assert info.subtype == 'PCM_24', path
    data, rate = sf.read(path, dtype='float32')
    assert rate == RATE and data.shape == (96*RATE, 2), path
    assert np.isfinite(data).all() and np.max(abs(data)) < 1, path
    return data


def bass(x):
    # The Bull holds each bass note through a bar. Measure four consecutive
    # overtones above 300 Hz, against equal-width bands 13 Hz either side.
    contrast = []
    for i, (chord, _, _) in enumerate(THEME):
        start = round((12.2+i*1.5)*RATE)
        f = hz(pitch(chord.split()[0]))
        spec = np.abs(np.fft.rfft(x[start:start+RATE]*np.hanning(RATE)))
        notes = f*(np.ceil(310/f)+np.arange(4))
        bins = np.rint(notes).astype(int)[:, None] + np.arange(-2, 3)
        # Compare partials individually. A single loud neighbour (the E5 horn
        # beside the seventh harmonic of F#2) can swamp a sum across all four.
        centre = np.sum(spec[bins]**2, axis=1)
        sides = .5*np.sum(spec[bins-13]**2 + spec[bins+13]**2, axis=1)
        margin = db(np.sqrt(centre/np.maximum(sides, 1e-18)))
        assert np.count_nonzero(margin > 0) >= 2, (i+9, margin)
        contrast.append(np.median(margin))
    return np.round(np.percentile(contrast, [0, 50]), 1)


def speaker(x, part, low):
    band = tone(x.mean(axis=1), [low, 4200 if low == 300 else 7800], 'band', order=8)
    if part in ('game', 'engines'):
        print(low, 'Hz', part, 'bass overtones over adjacent bands, min/median dB', bass(band))
    if part == 'drums':
        # Compare the first 80 ms of each beat with the two intervening quavers.
        bars = np.r_[band[12*RATE:36*RATE], band[60*RATE:84*RATE]]
        hits = bars.reshape(-1, 6, RATE//4)[:, :, :round(.08*RATE)]
        pulse = [round(float(db(rms(hits[:, j])/rms(hits[:, j+1:j+3]))), 1) for j in (0, 3)]
        print(low, 'Hz', 'first and second beat over intervening quavers, dB', pulse)
        assert min(pulse) > 0
    sections = [(12, 36), (54, 78), (78, 84), (50.5, 51.05), (51.05, 51.75)]
    return np.array([db(rms(band[round(a*RATE):round(b*RATE)])) for a, b in sections])


def check(out):
    film = read(out/'opening.wav')
    game = read(out/'opening.mp3')
    assert (out/'opening.mp3').stat().st_size <= 1_600_000
    with (out/'levels.csv').open(newline='') as f:
        voice = any(row['sound'] == 'voice' for row in csv.DictReader(f))
    for name, x in [('film', film), ('game', game)]:
        level, tp = meter(x)
        assert abs(level+16) <= .7 and tp <= -1.5
        assert not np.any(x[:RATE]) and not np.any(x[round(94.5*RATE):]), name
        print(name, level, 'LUFS', tp, 'dBTP, mono change', round(db(rms(x.mean(axis=1))/rms(x)), 2), 'dB')
        # Flag isolated spikes. A real click of the latch has energy on either side.
        step = np.diff(x, axis=0)
        i, side = np.unravel_index(abs(step).argmax(), step.shape)
        jumps = np.nonzero(np.max(abs(step), axis=1) > .15)[0]
        isolated = [j for j in jumps if rms(step[max(0, j-48):j]) < .005 and rms(step[j+1:j+49]) < .005]
        print('largest sample step', round(float(abs(step[i, side])), 3), 'at', round(i/RATE, 5), 's')
        assert not isolated, isolated
    # A new encoder may pad the MP3. Compare the first and last twelve seconds against the WAV.
    for section in (slice(0, 12*RATE), slice(-12*RATE, None)):
        a = film[section].mean(axis=1)
        b = game[section].mean(axis=1)
        matches = [np.dot(a[8:-8], b[8+d:len(b)-8+d]) for d in range(-8, 9)]
        assert np.argmax(matches) == 8 and matches[8] > .95*np.linalg.norm(a)*np.linalg.norm(b)
    small = {low: {'game': speaker(game, 'game', low)} for low in (300, 150)}
    del game, x, step
    residual = film.astype('float64')
    for part in ('engines', 'tune', 'drums', 'body', 'machinery'):
        x = read(out/(part+'.wav'))
        residual -= x
        if part != 'machinery':
            assert not np.any(x[88*RATE:])
        if part != 'body':
            for low, parts in small.items():
                parts[part] = speaker(x, part, low)
    for low, parts in small.items():
        for other in ('engines', 'machinery'):
            lead = parts['tune'][:3] - parts[other][:3]
            print(low, 'Hz mono, tune above', other, 'in village, return, Eldvik (dB)', lead.round(1))
            assert min(lead) > 0
        if voice:
            # No other mechanism moves here. Only the car and lamp remain.
            gap = parts['machinery'][3:] - parts['engines'][3:]
            print(low, 'Hz mono, Arthur and cup above Bock (dB)', gap.round(1))
            assert gap[0] > 10
    print('stem sum error', round(db(np.max(abs(residual))), 2), 'dBFS peak')
    assert np.max(abs(residual)) <= 4/8388608


if __name__ == '__main__':
    check(Path(sys.argv[1]))
