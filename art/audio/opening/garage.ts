/** An offline session with the cars. One line of trumpet spectra, then one float track per stroke. */
import { engineVoices, makeModel } from '../../../src/audio/engine-model';
import { HORNS, overtones } from '../../../src/audio/horn';

const rate = 48000;
const horns = ['trophee', 'tarn', 'fubuki', 'vesper', 'teatime'] as const;
const trumpets = Object.fromEntries(horns.map(id => {
  const spec = HORNS[id];
  return [id, {
    attack: spec.attack, scoop: spec.scoop,
    waves: Array.from({ length: 97 }, (_, i) => [...overtones(spec, 440 * 2 ** ((i - 69) / 12))]),
  }];
}));

type Stroke = { car: 'bock' | 'fubuki' | 'bull'; hz: number; samples: number; load: number; from: number; run?: [number, number, number][] };
const notes: Stroke[] = await Bun.stdin.json();
const output = Bun.stdout.writer();
output.write(JSON.stringify(trumpets) + '\n');
for (const { car, hz, samples, load, from, run } of notes) {
  // Balance the flywheel for the low notes. Keep the pipes, the uneven pressure and the air from the game.
  const voice = engineVoices[car], model = makeModel(rate, { ...voice, jitter: voice.jitter * 0.14 }, !hz);
  const rpm = (hz || 256) * 120 / voice.cylinders;
  const warm = Math.round(rate * 0.18);
  const outside = new Float32Array(warm + samples), inside = new Float32Array(outside.length);
  model.render(outside.subarray(0, warm), inside.subarray(0, warm), rpm * from, hz ? 0.34 : 1, hz ? 0.22 : 1, 0, false, 1);
  // Short pull at the head of the stroke. A zero frequency asks for the exhaust bang alone.
  for (let n = warm; n < outside.length; n += 256) {
    const t = (n - warm) / rate;
    let pull = load * (0.8 + 0.2 * Math.exp(-t * 12));
    let speed = rpm * (1 + (from - 1) * Math.exp(-t * 36));
    if (run) {
      const i = run.findIndex(([s]) => s > t);
      const [start, first, foot] = run[i - 1], [end, last, down] = run[i];
      const u = (t - start) / (end - start);
      speed = (first + (last - first) * u) * 120 / voice.cylinders;
      pull = foot + (down - foot) * u;
    }
    model.render(outside.subarray(n, n + 256), inside.subarray(n, n + 256), speed, pull, pull * (run ? 0.86 : 0.48), 0, false, 1, hz ? 0 : 1);
  }
  for (let i = warm; i < outside.length; i++) outside[i] += 0.13 * inside[i];
  output.write(new Uint8Array(outside.buffer, warm * 4));
}
await output.end();
