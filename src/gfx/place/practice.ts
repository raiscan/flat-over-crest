import { CANNON } from '../../shared/privateer/track.ts';
import type { OwnAir } from '../fx/index.ts';
import { ground } from '../roads.ts';
import { moose } from './moose.ts';

/** The same program and eight layers as the circuit. The last hard surface here is packed snow. */
const base = moose.ground;
export const PRACTICE = ground(base.back, base.open, base.layers.map((l, i) => i === 6 ? { name: 'noel_fresh', size: 2.5, bump: 1, road: true, tint: [.57, .675, .80] } : i === 4 || i === 5 ? { name: 'snow_fresh', size: 2.2, bump: 1 } : l), base.head, base.defines);

const white: [number, number, number] = [.86, .94, 1];
export function cannon(floor: number): OwnAir {
  const { x, z } = CANNON;
  return { update(o, scene, dt, now) {
    const a = scene.camera.pos;
    if ((a[0] - x) ** 2 + (a[2] - z) ** 2 > 340 * 340) return;
    for (let i = o.due(0, 40, dt, 5); i > 0; i--) {
      const spread = o.rnd() - .5;
      o.puff(now - dt * o.rnd(), x - 1.25, floor + 3 + .86 * spread, z + o.rnd() - .5, -13 - 6 * o.rnd(), 5 + spread * 5, 4 * (o.rnd() - .5),
        floor, white, .68, 3.2 + 2 * o.rnd(), 2.45 + o.rnd(), 3.1, 0, .48, -6);
    }
  } };
}
