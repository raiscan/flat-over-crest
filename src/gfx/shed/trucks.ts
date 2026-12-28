/** What the trucks in fancy dress do for the crowd: leeks fly, a cap is tipped, a ripple runs from head to tail, pans clang, irons steam. Everything else on them moves as on any car. */
import { AGAIN, LEEKS, NEXT, SPREAD, UP } from '../../shared/dressed.ts';
import type { GarageBike, ShedCar } from '../../contracts.ts';
import type { Act, Place } from './index.ts';

const { sin, cos, exp, max, PI } = Math, place = (): Place => ({ q: [0, 0, 0, 1], at: [0, 0, 0] });
/** once up and down, softly, while t runs from 0 to 1 */
const hop = (t: number) => t <= 0 || t >= 1 ? 0 : .5 - .5 * cos(2 * PI * t);

export function act(id: ShedCar | GarageBike): Act {
  const out = place(); let t = 0, speed = 0, count = 0;
  /** the same place as drawn, moved, and turned about the axis to the right (x) or along the truck (z) */
  const move = (at: readonly number[], x: number, y: number, z: number, pitch: number, roll: number): Place => {
    out.at[0] = at[0]! + x; out.at[1] = at[1]! + y; out.at[2] = at[2]! + z; const a = sin(.5 * pitch), b = cos(.5 * pitch), c = sin(.5 * roll), d = cos(.5 * roll); out.q[0] = a * d; out.q[1] = -a * c; out.q[2] = b * c; out.q[3] = b * d; return out;
  };
  return {
    update({ car, parked }) { const s = parked ? undefined : car.shed; t = s?.[1] ?? 0; speed = s?.[2] ?? 0; count = s?.[3] ?? 0; },
    pose(name, _turn, at) {
      if (id === 'marketday' && name.startsWith('leek_')) {
        // Out of the crates to either side, over the boards, and down beside the road, which has gone on in the meantime.
        const i = Number(name.slice(5)), own = t - i * SPREAD / LEEKS; if (!t || own <= 0) return null; const s = i & 1 ? 1 : -1, k = ((i * 5 + count * 3) % 7) / 7, up = 3.4 + k, y = up * own - 4.9 * own * own; if (at[1] + y < .05) return null;
        return move(at, s * (2.6 + 1.5 * k) * own, y, speed * .82 * own, (5 + 4 * k) * own, s * (2 - 3 * k) * own);
      }
      if (!t || t >= AGAIN) return undefined;
      if (id === 'greatgrandad' && name === 'wobble_peak') { const a = hop(t / .95); return a ? move(at, 0, .05 * a, 0, .62 * a, 0) : undefined; }
      if (id === 'centopiedi' && name.startsWith('strapped_segment_')) { const a = hop((t - NEXT * Number(name.slice(17))) / UP); return a ? move(at, 0, .13 * a, 0, 0, 0) : undefined; }
      if (id === 'centopiedi' && name.startsWith('wobble_feeler_')) { const a = hop(t / .6); return a ? move(at, 0, 0, 0, -.5 * a, (name.endsWith('L') ? 1 : -1) * .25 * a) : undefined; }
      if (id === 'soupkitchen' && name.startsWith('wobble_')) { const k = name === 'wobble_spoons' ? 2.6 : Number(name.slice(11)), a = exp(-1.5 * t) * max(0, 1 - t / AGAIN); return move(at, 0, 0, 0, .55 * a * sin(9.5 * t + 1.9 * k), .3 * a * sin(11 * t + k)); }
      return undefined;
    },
  };
}
