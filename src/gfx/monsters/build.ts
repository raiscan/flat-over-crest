import { type Monster, Kit, scaleForPrize } from './kit.ts';
import { assemble } from './coach.ts';
import { axleZ, prizeDrawing } from './rig.ts';

export const drawTruck = (id: Monster | 'moonster', lod: number) => assemble(id, lod).nodes;

export function proxyTruck(frame: Monster | 'moonster') {
  const prize = frame === 'moonster', id = prize ? 'stilts' : frame;
  const k = new Kit(id, 2, prize ? prizeDrawing : undefined), { radius, track, tyre } = k.spec;
  k.box('trim', [0, k.floor + .12, 0], [1.93, .62, k.tail * 2]);
  k.box('trim', [0, k.floor + .85, k.cab], [1.76, .74, 1.44]);
  // Even a small reflection shows daylight under the ladder frame, and each tyre touching the road.
  k.box('metal_dark', [0, k.floor - .35, 0], [1.13, .45, k.spec.wheelbase + 2 * k.travel.beam + .28]);
  for (let axle = 0; axle < (k.travel.beam ? 3 : 2); axle++) {
    const z = axleZ(id, axle);
    k.tube('metal_dark', [0, radius, z], [0, k.floor - .33, .43 * z], .16, .28, 4);
    k.both(s => {
      const x = s * track / 2;
      k.tube('tyre', [x - tyre, radius, z], [x + tyre, radius, z], radius, radius, 8);
    });
  }
  const nodes = k.finish();
  if (prize) scaleForPrize(nodes);
  return nodes;
}
