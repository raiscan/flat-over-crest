import { Hit } from '../../contracts.ts';
import { STOCK, type Stock } from '../../shared/market.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';
import type { Town } from './earth.ts';

/** A low, rounded seat of packed earth across the ends of the stalls and at the mouths of the alleys.
 * Ease the ends back into the side of the street so the first seat does not become a post itself. */
export function kerbs(k: Kit, t: Town): void {
  for (const [side, from, to, out] of [
    [-1, 179, 226, 4.24], [1, 204, 237, 4.38], [-1, 245, 301, 4.55], [-1, 322, 402, 4.3], [1, 265, 297, 4.26], [1, 316, 404, 4.26],
    [-1, 464, 500, 4.24], [1, 467, 500, 4.28], [1, 620, 670, 5.9], [-1, 865, 960, 4.75], [-1, 1010, 1098, 5.15], [1, 1040, 1110, 4.9],
    [-1, 1157, 1221, 5.22], [1, 1412, 1475, 5.16], [-1, 1948, 2010, 4.7], [1, 1970, 2018, 4.9],
    [-1, 2082, 2157, 5.4], [1, 2195, 2267, 5.32], [1, 2325, 2388, 4.98],
    [1, 2536, 2590, 4.56], [-1, 2550, 2585, 4.48], [-1, 2642, 2698, 5.1],
    [-1, 2742, 2817, 4.98], [1, 2782, 2818, 4.37], [1, 2960, 3024, 7.7], [-1, 3044, 3130, 7.7],
  ] as const) {
    const count = Math.ceil((to - from) / 2.4), at = (i: number) => k.at(from + (to - from) * i / count, side * (out + Math.max(0, 4 - Math.min(i, count - i)) ** 2 * .07));
    for (let i = 0; i < count; i++) {
      const a = at(i), b = at(i + 1), dx = b.x - a.x, dz = b.z - a.z;
      const carpet = from >= 2960 || from < 2390 && dsin(from + side + i * .84) + dsin(i * .28) > .96;
      t.piece(carpet ? 'bench' : 'kerb', (a.x + b.x) / 2, -(a.z + b.z) / 2, (a.y + b.y) / 2, datan2(-dz, dx), { wide: Math.sqrt(dx * dx + dz * dz) / 2.4, long: carpet ? .65 : .73, high: carpet ? 1.1 : 1.16, earth: from >= 2390 && from < 2600 ? 'chalk' : from < 695 ? 'sand' : 'ochre' });
      k.out.segment(a.x, a.z, b.x, b.z, .22, Math.max(a.y, b.y) + .78, Hit.Kerb);
    }
  }
}

/** Signed metres along the road give the side of the street. A family of pots by a door,
 * the cart just unloaded, the rest of the fruit still in boxes. No draw from the town's dice. */
export function wares(k: Kit): void {
  const put = (at: number, what: Stock, size = 1, back = 0) => {
    const s = Math.abs(at), side = Math.sign(at), [span, radius, high] = STOCK[what], half = span * size, r = radius * size;
    const edge = 4.36 + side * .14 * dsin(s / 28) + .08 * dsin(s / 13) + back, d = side * (edge + r), { x, y, z, psi } = k.at(s, d);
    const yaw = psi + side * Math.PI / 2 + (what === 'stall_spice' || what === 'cart' ? 0 : .14 * dsin(s * 3)), dx = half * dcos(yaw), dz = -half * dsin(yaw);
    k.props.push({ type: 'market:' + what, s, d, x, y, z, yaw, n: size });
    k.out.segment(x - dx, z - dz, x + dx, z + dz, r, y + high * size, what === 'cart' || what === 'stall_spice' ? Hit.Post : Hit.Fence);
  };
  const fruit = (s: number) => { put(s, 'baskets', 1.24); put(s + 1.75, 'crate', 1.21, .25); put(s + 2.95, 'crate', .98); };
  const spices = (s: number) => { put(s, 'stall_spice', .96, .24); put(s + 3.7, 'sacks', 1.13); put(s - 3, 'crate', 1.2); };
  const pots = (s: number) => { put(s, 'jar', .72); put(s + 1, 'jar', 1.19, .17); put(s + 2.1, 'jar', .94); put(s + 3, 'jar', .58, .18); };
  const load = (s: number) => { put(s, 'cart', .89, .22); fruit(s + 3.3); };
  const dye = (s: number) => { put(s, 'vat', .74); put(s + 2, 'vat', .63, .32); put(s - 1.5, 'jar', .83); };
  // From the gate to the first cloth roof
  spices(91); fruit(-114); load(-148); spices(165); put(-168, 'sacks', 1.15); fruit(185);
  fruit(-233); load(246); put(-312, 'crate', 1.24); put(-313.2, 'crate'); fruit(416); pots(-451); fruit(429);
  // At the well, and along the wall on the way up
  pots(608); spices(615); pots(-666); load(704); fruit(-739); put(762, 'sacks'); pots(848); load(890); fruit(957); put(993, 'cart', .83); pots(1018); fruit(1146); put(1182, 'cart', .9);
  // Between the feet of the arches
  for (const s of [-1245, 1280, -1326, 1357, 1396]) { put(s, 'crate', 1.1); put(s + 1.2, 'jar', .84); put(s + 2.1, 'jar', .6); }
  // Harvest
  load(-1584); fruit(1625); fruit(-1637); load(1659); fruit(1704); load(-1735); fruit(-1789); fruit(1796);
  load(1846); fruit(-1856); load(-1901); fruit(1920); fruit(-1935); load(2040);
  // The dye yards, drying racks and kilns
  dye(-2072); dye(2105); pots(2114); put(2130, 'skeins', .93); dye(2143); put(2155, 'cart', .86); dye(-2172); put(-2195, 'skeins', .86, .35); dye(-2229); pots(-2250);
  pots(2268); pots(2299); put(2322, 'cart', .76); pots(-2313); pots(-2366); pots(-2372);
  // Flowerpots at either end of the blue lane. No more traders beyond the last alley.
  for (const s of [2387, -2513, 2518, -2589, 2631, 2703, -2734]) { put(s, 'plant', 1.12); put(s + 1, 'plant', .73, .17); }
  fruit(2612); put(2682, 'cart', .78); fruit(2720);
}
