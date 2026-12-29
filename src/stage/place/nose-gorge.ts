/** The wet side of the mountain. Mark every height from the road, even where a footing is thirty metres below it. */
import { Hit } from '../../contracts.ts';
import type { Kit } from '../props.ts';
import type { Mason, Piece } from './masonry.ts';

const stone = (up: number, tone = .32, solid = false): Piece => ({ stuff: 'shale', tone, up, solid, level: true });
function gallery(k: Kit, m: Mason, start: number, count: number, tunnel: boolean) {
  for (let i = 0; i < count; i++) {
    const s = start + 4 * i, p = k.at(s, 0), { y, psi } = p;
    const pier = !i || i === count - 1 || (tunnel ? i % 4 !== 1 : i % 2 === 0);
    // An arch through rock. Open the outer side of the gallery to light and air.
    if (tunnel && pier) m.put(p.x, -p.z, psi, 14.4, 11.8, 4.92, { ...stone(y - 3, .25, true), shape: 'arch' });
    const a = k.at(s, -6.18), b = k.at(s, 5.89);
    m.put(a.x, -a.z, psi, 1.56, 11, 4.92, stone(y - 1.5, .28, true));
    m.put(b.x, -b.z, psi, 1.23, 10, 5.03, stone(y - 9.14, .43, true));
    if (pier) m.put(b.x, -b.z, psi, 1.1, 8.2, 1.2, stone(y - .25, .53, true));
    m.put(p.x, -p.z, psi, 13.56, 1.47, 5.53, stone(y + 7.31, .37));
    if (!pier) {
      const beam = k.at(s, 5.89);
      m.put(beam.x, -beam.z, psi, 1.12, .38, 5.04, stone(y + 6.41, .69));
    }
    if (tunnel && !(i % 4)) { // the pendant is fixed to a beam, four metres up in the arch
      m.put(a.x, -a.z, psi, 3.07, .33, .46, { ...stone(y + 4.25), stuff: 'lamp', tone: .45 });
      k.add('glow', s, -4.76, psi, { y: y + 4.21, floor: y + 4.21, n: 6 }, 0);
    }
  }
}
export function gorge(k: Kit, m: Mason) {
  for (const side of [-1, 1]) k.take(1890, 2516, side);
  gallery(k, m, 1976, 19, false);
  gallery(k, m, 2246, 37, true);
  // The water falls from the lip into a drain under the road, then away into the valley.
  for (const [s, span, width, high] of [[1942, 8, 3.1, 18], [2146, 5.5, 1.7, 11], [2428, 11.2, 4.5, 23]] as const) {
    const { y, psi } = k.at(s, 0), lip = k.at(s, -5.52 - span / 2), drain = k.at(s, -5.51);
    m.put(lip.x, -lip.z, psi, span + .82, 1.48, width + 1.6, stone(y + high - 1.48, .23));
    m.put(drain.x, -drain.z, psi, 1.6, 2.8, width + 2.9, stone(y - 2.12, .54, true));
    for (let i = 0; i < 5; i++) {
      const stream = k.at(s + (.5 - .25 * i) * width, -4.98 + .12 * i);
      m.put(stream.x, -stream.z, psi, .16 + k.rng.next() * .27, high, width * .29, { ...stone(y + .06), stuff: 'water' });
    }
    k.add('cascade', s, -4.66, psi, { n: width, floor: y + .68 }, 0);
  }
  for (const [from, to] of [[1896, 1973], [2052, 2092], [2140, 2199], [2224, 2244], [2393, 2417], [2442, 2518]] as const) {
    for (let s: number = from; s < to; s += 3.4) {
      const p = k.at(s, 4.9), y = k.at(s, 0).y;
      m.put(p.x, -p.z, p.psi, .64, 3.6, 3.99, stone(y - 2.88, .51, true));
      m.put(p.x, -p.z, p.psi, .73, .17, 4.03, stone(y + .72, .81));
    }
  }
  for (const s of [2100, 2112, 2124, 2206, 2218, 2423, 2435]) {
    const p = k.at(s, 4.88), y = k.at(s, 0).y;
    m.put(p.x, -p.z, p.psi, .35, 2.58, .35, stone(y - 1.5, .86));
    m.put(p.x, -p.z, p.psi, .37, .2, .37, { ...stone(y + .86), stuff: 'paint', tone: .07 });
    k.out.circle(p.x, p.z, .19, y + 1.08, Hit.Post);
  }
}

export function wall(k: Kit, m: Mason, y: number) {
  for (const side of [-1, 1]) k.take(2610, 3040, side);
  const concrete: Piece = { ...stone(60), stuff: 'concrete', tone: .58 };
  m.put(84, 1793, 0, 444, y - 60.2, 25, concrete);
  for (let x = -101; x <= 277; x += 42) m.put(x, 1779, 0, 9, 197, 27, { ...concrete, shape: 'wedge' });
  for (const side of [-1, 1]) {
    const n = 1800 + side * 5.34;
    m.put(84, n, 0, 400, 1.06, .56, { ...concrete, up: y - .35, solid: true, unseen: true });
    m.put(84, n, 0, 400, .68, .56, { ...concrete, up: y - .35 });
    m.put(84, n, 0, 400, .065, .094, { ...concrete, up: y + .72, stuff: 'steel' });
    m.put(84, n, 0, 400, .075, .094, { ...concrete, up: y + 1.13, stuff: 'steel' });
    for (let x = -114; x <= 284; x += 5) m.put(x, n, 0, .092, .93, .092, { ...concrete, up: y + .28, stuff: 'steel' });
  }
  // Spillway, gatehouses and the catwalk above the water.
  for (const x of [-78, -45, 142, 209]) {
    m.put(x, 1814, 0, 8.4, 42, 12, { ...concrete, up: y - 36 });
    m.put(x, 1813, 0, 9, 4.1, 13, { ...stone(y + 6, .73), stuff: 'plaster', windows: 'tall' });
    m.put(x, 1813, 0, 10, 2.1, 14, { ...stone(y + 10.1), stuff: 'slate', shape: 'hip' });
    m.put(x, 1807, 0, 4, 1.2, 6, { ...concrete, up: y - 1.37 });
    m.put(x, 1806.96, 0, 2.18, 3.47, .16, { ...stone(y - .25), stuff: 'crate', tone: .12 });
  }
  m.put(-61.5, 1813, 0, 36, .85, 2.8, { ...stone(y + 4.06), stuff: 'steel' });
  for (let x = -74; x < -49; x += 3.9) m.put(x, 1813, 0, 3.72, 7, 1.6, { ...stone(y - 4.85), stuff: 'crate', tone: .26 });
  // Count the stripes before the right turn.
  for (let x = -100; x < 290; x += 28) {
    m.put(x, 1805.36, 0, .18, 7.43, .18, { ...stone(y + .25), stuff: 'steel' });
    m.put(x, 1804.68, 0, .34, .24, 1.97, { ...stone(y + 7.63), stuff: 'steel' });
    m.put(x, 1803.98, 0, .44, .22, .84, { ...stone(y + 7.44), stuff: 'lamp', tone: .8 });
  }
  for (const side of [-1, 1]) for (let mark = 1; mark <= 3; mark++) {
    const x = 298 - 50 * mark, n = 1800 + side * 5.44;
    m.put(x, n, 0, .13, 2.52, .72, { ...stone(y + .7), stuff: 'paint', tone: .96 });
    for (let i = 0; i < mark; i++) m.put(x - .085, n, 0, .09, .32, .72, { ...stone(y + 2.71 - i * .6), stuff: 'paint', tone: .06 });
  }
}
