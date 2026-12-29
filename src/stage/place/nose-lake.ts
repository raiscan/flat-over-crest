/** The houses and boats below the dam, then fields and woods. East and north in metres. */
import { Hit } from '../../contracts.ts';
import { dcos, dsin } from '../dmath.ts';
import { sp, type Species } from '../kinds.ts';
import type { Kit } from '../props.ts';
import { ASH, ASH2, ELM } from './island.ts';
import type { Mason, Piece } from './masonry.ts';

const vine = sp('tea', 0, .94, 1.06, 0, .8, 0);
export const orchard = { spruce: [ASH, ASH2, ELM], broad: [ASH2, ASH], pine: [ELM, ASH2], heath: [vine, sp('heather', 1, .8, 1.23, 0, .53, .04)] };

function plant(k: Kit, tree: Species, x: number, n: number, scale: number, yaw: number) {
  const y = k.ground.height(x, -n);
  k.out.add(tree, x, y - .065 * scale, -n, yaw, scale, 0, 0, k.rng.next());
  if (tree.radius) k.out.circle(x, -n, tree.radius * scale, y + 3 * scale, Hit.Tree);
}

const trim = (up: number, stuff: Piece['stuff'], tone = .5, shape?: Piece['shape']): Piece => ({ stuff, shape, level: true, up, tone, solid: false });

function quay(k: Kit, m: Mason) {
  // A flight of steps to three jetties. The little boats still have their awnings up.
  m.put(6.36, 7, 0, 1.8, 4.94, 144, { ...trim(-1, 'stone', .43), solid: true });
  for (let n = -62; n < 81; n += 9) m.put(6.28, n, 0, .38, .58, .38, trim(3.84, 'steel', .32, 'round'));
  for (const n of [7, 41, 66]) {
    for (let i = 0; i < 12; i++) m.put(7.44 + i * .48, n, 0, .49, 4.64 - i * .258, 3, trim(-1, 'stone', .63));
    m.put(22, n, 0, 19, .32, 3.2, trim(.45, 'wood'));
    for (let x = 13; x < 33; x += 3) for (const s of [-1, 1]) m.put(x, n + 1.51 * s, 0, .21, 2.2, .21, trim(-1, 'wood', .31, 'round'));
  }
  for (const [x, n, yaw, tone] of [[19, 13, .18, .12], [31, 32, -.22, .64], [26, 50, -.06, .4], [42, 73, .46, .15], [133, 60, -1.2, .43]] as const) {
    m.put(x, n, yaw, 3.3, 1.32, 8, trim(-.48, 'paint', tone));
    m.put(x, n, yaw, 3.31, .17, 8.16, trim(.8, 'paint', .99));
    m.put(x, n, yaw, 2.55, 1.43, 4, { ...trim(.96, 'wood', .61), windows: 'round' });
    m.put(x, n, yaw, 3.5, .18, 4.7, trim(2.37, 'cloth', tone));
    m.put(x - 2.8 * dsin(yaw), n + 2.8 * dcos(yaw), yaw, .135, 12, .135, trim(.8, 'wood', .26));
    m.put(x - 1.8 * dsin(yaw), n + 1.8 * dcos(yaw), yaw, .12, 8.5, 2, trim(3.2, 'paint', .94, 'wedge'));
  }
  // The market comes up the whole side of the quay and turns the corner into the square.
  const front = (x: number, n: number, yaw: number, w: number, h: number, l: number, tone: number, stall = false) => {
    const y = k.ground.height(x, -n), z = y + h;
    m.house(x, n, yaw, w, h + 4, l, { up: -4, tone, stuff: 'plaster', windows: 'tall' }, { shape: w > 10 ? 'hip' : 'gable', high: .24 * w, stuff: 'tile', tone: 1 - tone });
    const a = .26 * w, c = dcos(yaw), s = dsin(yaw), offset = (u: number, v: number) => [x + c * u - s * v, n + s * u + c * v] as const;
    m.put(...offset(a, -2.4), yaw, .82, 3.9 + .2 * w, .88, trim(z - .6, 'stone', .8));
    if (!stall) return;
    for (const u of [-a, a]) {
      // A shop window in the shade, baskets and boxes on the counter, shutters folded back.
      const v = l * .5, style = u < 0 ? 1 - tone : tone;
      m.put(...offset(u, v + .08), yaw, a * 1.49, 3.82, .18, trim(y - 1.25, 'steel', .03));
      for (const e of [-1, 1]) {
        m.put(...offset(u + .79 * a * e, v + .16), yaw, .21 * a, 3.82, .16, trim(y - 1.25, 'crate', tone));
        m.put(...offset(u + .85 * a * e, v + 2.13), yaw, .063, 3.73, .063, trim(y - 1.15, 'steel', .24));
      }
      m.put(...offset(u, v + .66), yaw, a * 1.57, 2.1, 1.14, trim(y - 1.21, 'wood', .32));
      m.put(...offset(u, v + .85), yaw, a * 1.65, .09, 1.12, trim(y + .89, 'wood', .66));
      for (let j = -2; j <= 2; j++) {
        const x = u + .298 * a * j, hue = (2.12 + style + j * .32) % 1;
        m.put(...offset(x, v + .77), yaw, .28 * a, .21, .77, trim(y + .97, 'wood', .83));
        m.put(...offset(x, v + .77), yaw, .25 * a, .16 + .19 * hue, .69, trim(y + 1.16, 'crate', hue));
      }
      m.put(...offset(u, v + 1.03), yaw, a * 1.88, .11, 2.4, trim(y + 2.6, 'cloth', tone));
      m.put(...offset(u, v + 2.19), yaw, a * 1.88, .42, .08, trim(y + 2.2, 'cloth', tone));
    }
  };
  for (const [n, w, h, colour] of [[9, 9, 8.8, .08], [20, 12, 11, .84], [30, 7.8, 8.6, .36], [39.5, 11, 7, .65], [51, 11, 9.6, .21], [63, 12, 8.1, .78], [77, 15, 11, .35]] as const)
    front(-14, n, -Math.PI / 2, w, h, 12, colour, true);
  for (const [x, h, t] of [[-27, 6.4, .74], [-39, 8.7, .21], [-51, 10.7, .9], [-63, 9.5, .35], [-75, 7.6, .66]] as const) front(x, 88, 0, 11.65, h, 14, t, true);
  for (const [n, h, t] of [[93, 10.3, .29], [106, 11.8, .6], [119, 9.2, .84], [132, 7.8, .15], [158, 6.3, .3], [171, 8.7, .51]] as const)
    front(-104, n, -Math.PI / 2, 12.5, h, 13, t, n < 132);
  for (const [x, n, yaw] of [[-42, 36, .06], [-50, 56, -.19], [-62, 68, .04], [-90, 63, .12], [-75, 43, -.07], [-63, 136, .12], [-66, 158, .22], [-132, 132, .23], [-125, 61, -.22], [-157, 149, -.51], [-168, 114, .19], [-180, 183, .14]] as const)
    front(x, n, yaw, 14, 7 + 3.5 * k.rng.next(), 17, k.rng.next());
  // Church, belfry, gallery of bells and needle. Tall enough to see from the dam.
  m.house(-22, 146, 0, 15, 12, 31, { stuff: 'plaster', tone: .62, windows: 'tall', up: -1 }, { shape: 'gable', high: 6, stuff: 'slate' });
  const x = -32, n = 147;
  m.put(x, n, 0, 9, 20, 9, { ...trim(2, 'stone', .91), windows: 'tall', solid: true });
  for (const y of [21, 27]) m.put(x, n, 0, 10.4, 1, 10.4, trim(y, 'stone', .97));
  for (const a of [-3.6, 3.6]) for (const b of [-3.6, 3.6]) m.put(x + a, n + b, 0, 1.5, 5, 1.5, trim(22, 'stone', .86));
  m.put(x, n, 0, 4.2, 4, 4.2, trim(23, 'steel', .28, 'cone'));
  m.put(x, n, 0, 10.4, 15, 10.4, trim(28, 'slate', .28, 'cone'));
  m.put(x, n, 0, .22, 3.2, .22, trim(42, 'paint', .44));
  m.put(x, n, 0, 2.4, .22, .22, trim(44.1, 'paint', .44));
  // Fountain and pollarded trees at the edge of the cobbles.
  const fx = -46, fn = 114.2;
  m.put(fx, fn, 0, 5.2, 1.3, 5.2, { ...trim(3, 'stone', .88, 'round'), solid: true });
  m.put(fx, fn, 0, 4.53, .06, 4.53, trim(4.3, 'paint', .62, 'round'));
  m.put(fx, fn, 0, .72, 2.1, .72, trim(4.3, 'stone', .96, 'round'));
  m.put(fx, fn, 0, 2.64, .24, 2.64, trim(5.95, 'stone', .96, 'round'));
  for (const [a, b] of [[-21, 115], [-32, 123], [-65, 115], [-77, 114], [-78, 131], [-78, 150], [-78, 174], [-50, 151]] as const) plant(k, ELM, a, b, .75 + k.rng.next() * .29, k.rng.next() * 6.28);
  // A low wall follows the back of the bridge over the mill race.
  const p = k.at(295, 0);
  m.put(p.x, -p.z, p.psi + Math.PI / 2, 28, 11.34, 10.55, trim(-1, 'shale', .59, 'arch'));
  for (const side of [-1, 1]) for (let s = 279; s < 312; s += 1.8) {
    const a = k.at(s, 4.87 * side), y = k.at(s, 0).y;
    m.put(a.x, -a.z, a.psi, .53, 2.62, 1.86, { ...trim(y - 1.82, 'shale', .59), solid: true });
    m.put(a.x, -a.z, a.psi, .64, .18, 1.89, trim(y + .8, 'shale', .93));
  }
}

/** Planted in rows and trained up wires. Terrace edges are on the same centres as the steps in the hillside. */
export function gardens(k: Kit, m: Mason) {
  for (const side of [-1, 1]) k.take(-3, 333, side);
  quay(k, m);
  k.take(1178, 1220, -1); // the steep bank at the far end of the orchard
  for (const [from, to, sign, count] of [[450, 570, -1, 7], [472, 544, 1, 4], [622, 683, -1, 11], [723, 795, -1, 6], [852, 961, -1, 12], [982, 1080, -1, 9], [1095, 1134, 1, 5]] as const) {
    k.take(from, to, sign);
    const mid = (from + to) / 2;
    for (let j = 0; j < count; j++) {
      const d = (8.9 + j * 3.3) * sign, step = 1.82 / (1 + d * k.track.road.k[k.ix(mid)]!), edge = j % 3 === 0;
      for (let i = 0; i * step < to - from - j * .9; i++) {
        const s = from + i * step + j * .5, p = k.at(s, d), yaw = p.psi + Math.PI / 2;
        if (k.clearOf(p.x, p.z) < 3 || p.y < 16) continue;
        const tilt = (k.at(s + .5 * step, d).y - k.at(s - .5 * step, d).y) / 1.82;
        k.out.add(vine, p.x, p.y - .025, p.z, yaw, .96 + k.rng.next() * .09, dsin(yaw) * tilt, dcos(yaw) * tilt, k.rng.next());
        if (!(i % 4)) m.put(p.x, -p.z, p.psi, .088, 1.53, .088, { stuff: 'wood', up: -.33, tone: .29, solid: false });
        if (edge) {
          const a = k.at(s, d - sign * 1.52);
          if (k.clearOf(a.x, a.z) > 2) m.put(a.x, -a.z, a.psi, .62, 2.54, 2.23, { stuff: 'shale', tone: .52 + .11 * k.rng.next(), up: -1.76, solid: j === 0 });
        }
      }
    }
  }
  // Pear orchards, the press house and a row of tall poplars in the last field.
  for (const [from, to, sign] of [[810, 930, 1], [990, 1056, 1], [1070, 1142, -1], [1196, 1252, 1]] as const) {
    k.take(from, to, sign);
    for (let s = from; s <= to; s += 7.4) for (let d = 10; d < 45; d += 8.2) {
      const p = k.at(s, d * sign);
      if (k.clearOf(p.x, p.z) > 5.15) plant(k, ELM, p.x, -p.z, .66 + k.rng.next() * .16, k.rng.next() * 6.28);
    }
  }
  for (const [s, d, w] of [[442, -14, 7], [707, -18, 14], [1152, -15, 10], [1223, -23, 14]] as const) {
    const p = k.at(s, d);
    m.house(p.x, -p.z, p.psi, w, 10, w * 1.3, { stuff: 'stone', tone: .67, up: -5, windows: 'doors' }, { shape: 'gable', high: 4, stuff: 'tile' });
    for (let i = 0; i < 5; i++) {
      const a = k.at(s + i * 4 + w, d);
      if (k.clearOf(a.x, a.z) > 5) plant(k, ASH2, a.x, -a.z, .96, k.rng.next() * 6.28);
    }
  }
  for (const [from, to, side] of [[1281, 1430, 1], [1310, 1545, -1], [1470, 1580, 1], [1600, 1710, -1], [1630, 1854, 1], [1790, 1880, -1]] as const)
    for (let s = from; s < to; s += k.rng.range(6, 10)) {
      const p = k.at(s, k.rng.range(7.8, 11.5) * side);
      plant(k, k.rng.chance(.54) ? ASH : ASH2, p.x, -p.z, k.rng.range(.91, 1.09), k.rng.next() * 6.28);
    }
  for (const s of [1448, 1461, 1474, 1598]) {
    const p = k.add('timber', s, 8.5, k.at(s, 0).psi, { n: 7 }, 5);
    k.out.circle(p.x, p.z, 1.23, p.y + 2, Hit.Tree);
  }
  const hut = k.at(1563, -14);
  m.house(hut.x, -hut.z, hut.psi, 7.5, 6.3, 10, { stuff: 'wood', tone: .31, up: -2.6, windows: 'doors' }, { shape: 'gable', high: 3.3, stuff: 'slate' });
}
