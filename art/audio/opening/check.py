"""Check the files the editor will receive, including the decoded game file."""
from pathlib import Path
import sys

import numpy as np
import soundfile as sf

from studio import RATE, db, meter, rms, tone


def read(path):
    info = sf.info(path)
    if path.suffix == '.wav':
        assert info.subtype == 'PCM_24', path
    data, rate = sf.read(path, dtype='float32')
    assert rate == RATE and data.shape == (96*RATE, 2), path
    assert np.isfinite(data).all() and np.max(abs(data)) < 1, path
    return data


def check(out):
    film = read(out/'opening.wav')
    game = read(out/'opening.mp3')
    assert (out/'opening.mp3').stat().st_size <= 1_600_000
    for name, x in [('film', film), ('game', game)]:
        level, tp = meter(x)
        assert abs(level+16) <= .7 and tp < -1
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
    del game, step
    residual = film.astype('float64')
    small = {}
    for part in ('engines', 'tune', 'drums', 'body', 'machinery'):
        x = read(out/(part+'.wav'))
        residual -= x
        if part != 'machinery':
            assert not np.any(x[90*RATE:])
        if part in ('tune', 'engines'):
            band = tone(x.mean(axis=1), [320, 4200], 'band')
            small[part] = [db(rms(band[a*RATE:b*RATE])) for a, b in [(12, 36), (54, 78), (78, 84)]]
    print('mono 320–4200 Hz, tune above engines in village, return, Eldvik (dB)',
          np.round(np.subtract(small['tune'], small['engines']), 1))
    print('stem sum error', round(db(np.max(abs(residual))), 2), 'dBFS peak')
    assert np.max(abs(residual)) <= 4/8388608


if __name__ == '__main__':
    check(Path(sys.argv[1]))
