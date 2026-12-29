import { type Monster, Kit } from './kit.ts';
import { assemble } from './coach.ts';

export const drawTruck = (id: Monster, lod: number) => assemble(id, lod).nodes;

export function proxyTruck(id: Monster) {
  const k = new Kit(id, 2), { radius, track, tyre } = k.spec;
  k.box('trim', [0, k.floor + .12, 0], [1.93, .62, k.tail * 2]);
  k.box('trim', [0, k.floor + .85, k.cab], [1.76, .74, 1.44]);
  k.both(s => k.both(end => k.box('trim', [s * track * .5, radius, end * k.spec.wheelbase * .5], [tyre * 2, radius * 1.8, radius * 1.8])));
  return k.finish();
}
