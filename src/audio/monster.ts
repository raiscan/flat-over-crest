/** One-off whistles, clanks and hoots for the interchangeable bodies. No samples and no clocks. */
import type { Steps } from '../shared/monster-sound.ts';
const tau = 2 * Math.PI;

export function effect(horn: Steps, rate: number) {
  let n = 1;
  for (const [at, length] of horn) n = Math.max(n, Math.ceil((at + length) * rate));
  const out = new Float32Array(n);
  let seed = 2654435761;
  for (const [at, length, from, to, amount, voice] of horn) {
    const start = Math.floor(at * rate), count = Math.floor(length * rate);
    let angle = 0, breath = 0;
    for (let i = 0; i < count; i++) {
      const t = i / count, hz = from + (to - from) * t;
      angle += tau * hz / rate;
      const v = Math.sin(angle), s = Math.sin(2 * angle);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      breath += (noise - breath) * Math.min(.96, 5.7 * hz / rate);
      let value = v, decay = .31;
      switch (voice) {
        case 'horn': value = Math.tanh(1.22 * v + .61 * s + .39 * Math.sin(3.012 * angle) + .31 * Math.sin(5 * angle) + .065 * breath); break;
        case 'whine': value = v * .62 + .28 * Math.sin(3 * angle) + .14 * Math.sin(4 * angle); break;
        case 'noise': value = 2.95 * breath; break;
        case 'clack': value = (.83 * v + .5 * Math.sin(3.45 * angle) + 1.65 * noise) * Math.exp(-t * 7); decay = 0; break;
        case 'ring': value = (.77 * v + .22 * Math.sin(angle * 2.82) + .31 * Math.sin(1.51 * angle)) * Math.exp(-t * 4); decay = 0; break;
        case 'thump': value = (v + 1.8 * breath) * Math.exp(-t * 5); decay = 0; break;
      }
      const env = Math.min(1, i / ((decay ? .012 : .0006) * rate), (1 - t) * 8);
      out[i + start] += amount * env * (1 - decay * t) * value;
    }
  }
  for (let i = 0; i < n; i++) out[i] = .84 * Math.tanh(out[i]);
  return out;
}
const buffers = new WeakMap<Steps, AudioBuffer>();
export function bodyNoise(ctx: BaseAudioContext, sound: Steps) {
  let b = buffers.get(sound);
  if (!b) {
    const samples = effect(sound, 24000);
    b = ctx.createBuffer(1, samples.length, 24000); b.getChannelData(0).set(samples); buffers.set(sound, b);
  }
  return b;
}

/** Keep the loudest 150 ms close to the truck's own trumpets. A quiet squeak stays quiet. */
export function hornGain(samples: Float32Array) {
  const span = Math.min(3600, samples.length); // bodyNoise always makes 24 kHz mono
  let sum = 0, loud = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
    if (i >= span) sum -= samples[i - span] * samples[i - span];
    if (sum > loud) loud = sum;
  }
  return loud > .14 * .14 * span ? .14 * Math.sqrt(span / loud) : 1;
}
