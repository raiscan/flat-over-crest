# the auditions as they would sound in the car: radio voice over the game's own engine bank and gravel loop
import sys, subprocess, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np; from radio import radio, RATE
A = HERE + '/../../../assets/audio/'
def load(f, rate=RATE): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def calls(x, gap=0.2):
    n = RATE // 100; e = np.sqrt(np.add.reduceat(x * x, np.arange(0, len(x), n)) / n); on = e > e.max() * 0.03; out = []; a = None; quiet = 0
    for i, k in enumerate(on):
        if k: a = i if a is None else a; quiet = 0; last = i
        elif a is not None:
            quiet += 1
            if quiet * 0.01 > gap: out.append((a * n, (last + 1) * n)); a = None
    if a is not None: out.append((a * n, len(x)))
    return out
def bed(seconds):
    bank, limit = load(A + 'engine-vesper.mp3'), 7300; rpms = [920, 1510, 2250, 3080, limit * .53, limit * .69, limit * .85, limit * 1.035]; n = int(seconds * RATE); t = np.arange(n) / RATE
    rpm = np.empty(n); r, g = 3300.0, 0
    for i in range(0, n, 240):
        r += [2500, 1500, 950, 700][g] * 0.01; rpm[i:i + 240] = r
        if r > 6700: r *= 0.71; g = (g + 1) % 4
        if g == 3 and r > 6200: r, g = 3400.0, 0
    out = np.zeros(n)
    for s, base in enumerate(rpms):
        near = np.interp(rpm, [rpms[max(0, s - 1)] if s else 0, base, rpms[min(7, s + 1)] if s < 7 else 9e3], [0 if s else 1, 1, 0 if s < 7 else 1]); a = int(((8 + s) * 1.08 + 0.048) * RATE); loop = bank[a:a + int(0.972 * RATE)]
        ph = np.cumsum(rpm / base) % (len(loop) - 1); out += np.sqrt(near) * np.interp(ph, np.arange(len(loop)), loop)
    gravel = np.resize(load(A + 'gravel.mp3'), n); norm = lambda x: x / np.sqrt(np.mean(x * x)); return norm(out) * 0.05 + norm(gravel) * 0.028
if __name__ == '__main__':
    os.makedirs('radio', exist_ok=True)
    for name in sys.argv[1:]:
        x = load(f'b/{name}.wav'); parts = calls(x); y = np.zeros(len(x) + RATE * 2); duck = np.ones(len(y)); at = int(0.5 * RATE)
        for a, b in parts:
            v = radio(x[a:b]); y[at:at + len(v)] += v; duck[max(0, at - 400):at + len(v)] = 0.63; at += len(v) + int(0.33 * RATE)
        n = min(len(y), at + int(0.6 * RATE)); k = np.ones(900) / 900; mix = y[:n] + bed(n / RATE) * np.convolve(duck[:n], k, mode='same'); mix = np.clip(mix, -0.95, 0.95)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '44100', '-b:a', '128k', f'radio/{name}.mp3'], input=mix.astype(np.float32).tobytes(), check=True); print(name, len(parts), 'calls', round(n / RATE, 1), 's')
