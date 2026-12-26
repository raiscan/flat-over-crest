import { Hit } from '../../contracts.ts';
import { dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';
import { bunting, fence } from './circuit-dress.ts';
import { CROC } from './croc.ts';

/** Croc Pit: planks over the water, those who live in it, kangaroos behind a fence, the roadhouse and a windmill in the middle */
export function dressCroc(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return;
  const { props, out, zones, rng, ground, at, half } = k, { pond } = CROC.plan, lane = k.carver.plan.branches.find(b => b.to !== undefined)!, side = lane.side;
  const put = (type: string, x: number, z: number, yaw: number, y = ground.height(x, z), s = 0, d = 0) => { const p = { type, x, y, z, yaw, s, d, seed: rng.int(0, 65535) }; props.push(p); return p; };
  const deck = lane.y[pond!.at]!, water = k.carver.plan.pools[0]!, by = (q: number, d: number): [number, number] => [lane.x[q]! + dcos(lane.psi[q]!) * d, lane.z[q]! - dsin(lane.psi[q]!) * d];
  for (let q = pond!.at - pond!.long; q <= pond!.at + pond!.long; q += 2) put('planks', lane.x[q]!, lane.z[q]!, lane.psi[q]!, deck + 0.03);
  // on the bank and in the water, never nearer to the planks than a few metres
  for (const [q, d, turn] of [[-9, 9.5, 1.2], [1, 12, 1.9], [8, 10.5, 1.4], [15, 9, 1.75], [-3, 18.5, 1.5], [5, -8.4, -1.4]] as const) { const [x, z] = by(pond!.at + q, side * d), y = k.carver.toPool(x, z) < 0.4 ? water.y - 0.36 : ground.height(x, z); put('beast:croc', x, z, lane.psi[pond!.at + q]! + side * turn, y, lane.s + pond!.at + q, side * (21 + d)); zones.push({ x, z, r: 3 }); }
  // kangaroos look over a fence outside the first corner
  fence(k, 84, 156, side < 0 ? -1 : 1, 9);
  for (const [s, d, type] of [[108, 13, 'kangaroo'], [114, 15.5, 'roo_mum'], [122, 24, 'kangaroo'], [128, 30, 'roo_mum'], [118, 31, 'kangaroo'], [136, 27, 'kangaroo'], [143, 14, 'roo_mum']] as const) { const p = at(s, side * (half(s, side) + d)); put(type, p.x, p.z, p.psi - side * 0.9 * (s % 2 ? 1 : 2), p.y, s, side * (half(s, side) + d)); zones.push({ x: p.x, z: p.z, r: 2 }); }
  // the only house for a very long way, in the middle of the pit
  const [x, z, yaw] = [66, 22, Math.PI], cs = dcos(yaw), sn = dsin(yaw), y = ground.height(x, z); put('roadhouse', x, z, yaw, y + 0.1); out.segment(x - cs * 3.2, z + sn * 3.2, x + cs * 3.2, z - sn * 3.2, 3.6, y + 4.2, Hit.Building); zones.push({ x, z, r: 11 });
  for (const [type, px, pz, r] of [['bowser', 63, 31, 0.35], ['bowser', 69, 31, 0.35], ['tank', 78, 18, 2], ['windmill', 88, 8, 1.1], ['windmill', -86, -56, 1.1]] as const) { const p = put(type, px, pz, type === 'windmill' ? 1 : yaw); out.circle(px, pz, r, p.y + 3, r > 1 ? Hit.Building : Hit.Post); zones.push({ x: px, z: pz, r: r + 2 }); }
  for (const [type, s, way] of [['sign_croc', CROC.plan.joker.from - 40, side], ['sign_roo', 74, side], ['sign_nothing', 560, 1]] as const) k.add(type, s, way * (half(s, way) + 2.4), at(s, 0).psi + Math.PI, {}, 1.4);
  bunting(k, -26, 27, 1, 13); bunting(k, 40, 80, 1, 9);
}
