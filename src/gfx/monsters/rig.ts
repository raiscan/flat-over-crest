import type { Hinge } from './body.ts';
import { springs } from './springs.ts';
import type { CarId } from '../../contracts.ts';
import { MONSTER_SPEC, monster, TRAVEL, type Monster } from '../../shared/monsters.ts';
import type { Act, Place } from '../shed/index.ts';
import type { V } from './kit.ts';

export const corners = ['FL', 'FR', 'RL', 'RR', 'ML', 'MR'];
export function axleZ(id: Monster, index: number) {
  const half = MONSTER_SPEC[id].wheelbase * .5;
  return index === 0 ? -half : half + (index === 1 ? TRAVEL[id].beam : -TRAVEL[id].beam);
}
type Link = { kind: 'shock' | 'bar' | 'shaft'; axle: number; pin: V; foot: V; length: number };

/** Pin fixed to the frame, foot moving with the live axle. The same drawing sets the ends of the bars and moves them. */
export function joints(id: Monster) {
  const { radius: y, eye } = MONSTER_SPEC[id], links: Link[] = [];
  for (let i = 0; i < (TRAVEL[id].beam ? 3 : 2); i++) {
    const z = axleZ(id, i), f = Math.sign(z), a = i === 1 && TRAVEL[id].beam ? z - 1.16 : f * .42;
    const tie = (kind: Link['kind'], pin: V, foot: V) => {
      links.push({ kind, axle: i, pin, foot, length: Math.hypot(pin[0] - foot[0], pin[1] - foot[1], pin[2] - foot[2]) });
    };
    tie('shaft', [0, 1.13, a], [0, y, z - f * .14]);
    for (const s of [-1, 1]) {
      tie('shock', [s * .42, eye[1] - .91, z - f * .11], [s * .57, y + .04, z]);
      tie('bar', [s * .44, 1, a], [s * .53, y - .085, z]);
      if (!TRAVEL[id].beam) tie('bar', [s * .44, 1.41, a], [s * .116, y + .14, z]);
    }
  }
  return links;
}

const place = (): Place => ({ at: [0, 0, 0], q: [0, 0, 0, 1] });
export function act(id: CarId, hinges?: Hinge[]): Act | null {
  if (!monster(id)) return null;
  const { track, radius } = MONSTER_SPEC[id], links = joints(id), beam = TRAVEL[id].beam, axles = beam ? 3 : 2;
  const poses = new Map<string, Place>();
  const move = (name: string) => { const p = place(); poses.set(name, p); return p; };
  const bars = links.map((_, i) => move('link' + i)), wheels = corners.slice(0, 2 * axles).map(c => move('wheel_' + c));
  const axle = Array.from({ length: axles }, (_, i) => move('axle_' + corners[i * 2][0]));
  const lift = new Float32Array(6), tilt = new Float32Array(3);
  const crew = place(), loose = hinges?.length ? springs(hinges, id) : null;
  let parked = false, seat = false;
  return {
    reset() { loose?.reset(); },
    update(m) {
      loose?.update(m);
      parked = m.parked; seat = m.inside;
      const { car } = m;
      for (let i = 0; i < axles; i++) {
        const z = axleZ(id, i), p = axle[i];
        for (let j = 0; j < 2; j++) {
          const k = 2 * i + j, w = car.wheels[Math.min(i, 1) * 2 + j], { at, q } = wheels[k];
          const yaw = w.steer * (i === 2 ? .22 : .5), spin = -.5 * w.spin;
          const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(spin), d = Math.sin(spin);
          q[0] = a * d; q[1] = b * c; q[2] = -b * d; q[3] = a * c;
          lift[k] = w.travel + (i && beam ? (car.shed?.[2 + j] ?? 0) * (i === 2 ? 1 : -1) : 0);
          at[0] = (j - .5) * track; at[1] = radius + lift[k]; at[2] = z;
        }
        const left = lift[i * 2], right = lift[i * 2 + 1];
        const roll = tilt[i] = Math.atan((right - left) / track);
        p.at[1] = radius + .5 * (left + right); p.at[2] = z;
        p.q[2] = Math.sin(roll * .5); p.q[3] = Math.cos(roll * .5);
      }
      for (let j = 0; j < links.length; j++) {
        const { axle: i, pin, foot, length } = links[j], p = bars[j], a = Math.cos(tilt[i]), b = Math.sin(tilt[i]);
        const x = foot[0] * a - (foot[1] - radius) * b - pin[0], y = axle[i].at[1] + foot[0] * b + (foot[1] - radius) * a - pin[1], z = foot[2] - pin[2];
        const l = Math.hypot(x, y, z), norm = Math.hypot(z, -x, l + y);
        p.at = pin; p.stretch = l / length;
        if (norm < .000001) { p.q[0] = 1; p.q[2] = p.q[3] = 0; }
        else { p.q[0] = z / norm; p.q[2] = -x / norm; p.q[3] = (l + y) / norm; }
      }
    },
    pose(name, q, at) {
      if (name.startsWith('crew_')) {
        if (parked || seat && name.endsWith('_head')) return null;
        crew.at = at; crew.q = q; return crew;
      }
      return name.startsWith('spring_') ? loose?.pose(name) : poses.get(name);
    },
  };
}
