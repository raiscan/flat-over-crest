import type { CarId } from '../../src/contracts';
import { engineVoices, makeModel, type EngineId } from '../../src/audio/engine-model';

/** How strong the exhaust is at 0.5, 1, 1.5 ... times the speed of the crank, dB below the strongest. That is what an engine's layout sounds like. */
export function orders(car: EngineId, rpm: number, throttle: number, count = 16): number[] {
  const rate = 24000, warm = rate / 2, turns = Math.floor(rpm / 120), length = Math.round(turns * 120 / rpm * rate);
  const out = new Float32Array(warm + length), inside = new Float32Array(out.length);
  makeModel(rate, engineVoices[car]).render(out, inside, rpm, throttle, throttle * 0.85, 0, false, 1);
  const power = Array.from({ length: count }, (_, i) => {
    const step = 2 * Math.cos(2 * Math.PI * (i + 1) * rpm / 120 / rate);
    let a = 0, b = 0;
    for (let n = warm; n < out.length; n++) { const next = out[n] + step * a - b; b = a; a = next; }
    return Math.max(1e-9, a * a + b * b - step * a * b);
  });
  const top = Math.max(...power);
  return power.map(p => Math.max(-40, 10 * Math.log10(p / top)));
}

const states = [[950, 0], [3000, 1], [3000, 0], [5000, 1], [5000, 0], [6600, 1]] as const;
const known = new Map<CarId, number[][]>();
function heard(car: CarId): number[][] {
  let all = known.get(car);
  if (!all) known.set(car, all = states.map(([rpm, throttle]) => orders(car, rpm, throttle)));
  return all;
}

/** dB between two engines, at the same revs and with the same foot: the average over idle, pull and overrun */
export function apart(one: CarId, two: CarId): number {
  const other = heard(two);
  return heard(one).reduce((sum, a, k) => sum + Math.sqrt(a.reduce((s, x, i) => s + (x - other[k][i]) ** 2, 0) / a.length), 0) / states.length;
}
