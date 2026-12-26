import { Hit } from '../../contracts.ts';
import { dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';
import { bunting } from './circuit-dress.ts';
import { MOOSE } from './moose.ts';

/** half as long as a barn, and as deep (homes-jarvi.glb) */
const LONG = 4.1, DEEP = 3.1;

/** Moose Loop: the red barn that the longer way goes round, two cabins by the water, a fence, and who is looking over it */
export function dressMoose(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return;
  const { at, half, props, out, zones, rng, ground } = k, { from, to, out: gap, half: lane } = MOOSE.plan.joker;
  const house = (type: 'barn' | 'cabin', x: number, z: number, yaw: number, s: number, d: number) => { const cs = dcos(yaw), sn = dsin(yaw), long = type === 'barn' ? LONG : 3.3, deep = type === 'barn' ? DEEP : 2.3; props.push({ type, x, y: ground.height(x, z), z, yaw, s, d, seed: rng.int(0, 65535) }); out.segment(x - cs * (long - deep), z + sn * (long - deep), x + cs * (long - deep), z - sn * (long - deep), deep, ground.height(x, z) + 5, Hit.Building); zones.push({ x, z, r: long + 2 }); };
  // the barn stands in the middle between the two roads, its long side along them
  const mid = Math.round((from + to) / 2) + 4, d = (half(mid, 1) + gap - lane) / 2, b = at(mid, d); house('barn', b.x, b.z, b.psi + Math.PI / 2, mid, d);
  // a fence outside the first corner, and somebody behind it
  const path = k.run(96, 176, s => half(s, 1) + 9, 3); if (k.free(100, 172, 1)) k.take(100, 172, 1); const m = at(136, half(136, 1) + 9); props.push({ type: 'fence', x: m.x, y: m.y, z: m.z, yaw: m.psi, s: 136, d: 15, path, seed: 7 }); k.clearRun(path, 1); k.solidRun(path, 0.06, 0.8, Hit.Fence);
  const w = at(131, half(131, 1) + 12.5); props.push({ type: 'moose', x: w.x, y: w.y, z: w.z, yaw: w.psi + 0.7, s: 131, d: 21, seed: 11 }); zones.push({ x: w.x, z: w.z, r: 5 });
  for (const [x, z, yaw] of [[34, -14, 0.25], [-34, 14, -0.5]] as const) house('cabin', x, z, yaw, 0, 0);
  bunting(k, -26, 40, -1, 13); bunting(k, 52, 92, 1, 9);
}
