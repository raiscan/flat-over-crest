/** The ring goes round once per 84 arches. The sun reaches the steps between the pillars. */
import type { Vec3 } from '../../contracts.ts';
import { BANK, EAST, FIRST, LOW, RAMPS, RISE, ROWS, SOUTH, TREAD } from '../../shared/bullring.ts';
import { Clay } from '../loosemesh.ts';

const brick = [170, 48, 35], lime = [248, 235, 206], ash = [190, 166, 128], stone = [221, 202, 169], tile = [182, 80, 44], gold = [255, 183, 16];
const bays = 84, step = Math.PI * 2 / bays;
const ring = (i: number, r: number, y: number): Vec3 => [(EAST + r) * Math.cos(i * step), y, (SOUTH + r) * Math.sin(i * step)];

export function masonry() {
  const m = new Clay(), end = FIRST + ROWS * TREAD, high = LOW + (ROWS - 1) * RISE, top = high + 4.45;
  for (let i = 0; i < bays; i++) {
    const at = (u: number, y: number, r = end) => ring(i + u, r, y);
    const panel = (r: number, y: number, d: number, h: number, c: number[], material = 0) => {
      for (let j = 0; j < 2; j++) m.face([at(j / 2, y, r), at((j + 1) / 2, y, r), at((j + 1) / 2, h, d), at(j / 2, h, d)], material, c);
    };
    panel(BANK, 1.9, BANK, 3.25, brick, 2); panel(BANK, 3.25, BANK, 3.45, lime, 2); panel(BANK, 3.45, BANK, 3.95, brick, 2);
    panel(BANK, 3.95, BANK + .32, 3.95, brick, 2); panel(BANK + .32, 3.95, BANK + .32, 3.24, brick);
    panel(BANK + .32, 3.24, FIRST, LOW - RISE, stone);
    for (let j = 0; j < ROWS; j++) {
      const r = FIRST + j * TREAD, y = LOW + j * RISE;
      panel(r, y - RISE, r, y, ash); panel(r, y, r + TREAD, y, stone);
    }
    panel(end, high, end + 3.3, high, stone); panel(end + 3.3, high, end + 3.3, high + 5.3, ash);
    panel(end - .63, top, end + 3.6, high + 5.5, tile); panel(end + 3.6, high + 5.5, end - .63, top, ash);
    panel(end - .63, top - .18, end - .63, top, tile);
    const arch = (a: number, y: number, b: number, h: number) => {
      m.face([at(a, y), at(b, h), at(b, top), at(a, top)], 0, lime);
      m.face([at(a, y, end + .65), at(b, h, end + .65), at(b, h), at(a, y)], 0, stone);
    };
    arch(0, high, .13, high); arch(.87, high, 1, high);
    arch(.13, high, .13, high + 2.2); arch(.87, high + 2.2, .87, high);
    const f = (j: number) => .5 - .37 * Math.cos(j * Math.PI / 10), y = (j: number) => high + 2.2 + 1.55 * Math.sin(j * Math.PI / 10);
    for (let k = 0; k < 10; k++) arch(f(k), y(k), f(k + 1), y(k + 1));
    if (i % 3) continue;
    const [x, base, z] = at(0, top + .84, end + 2.55);
    const edge = (k: number, lift: number): Vec3 => [x + k * .51, base + 1.88 + lift + .1 * Math.sin(k + i), z + Math.sin(k * 1.3 + i) * .22];
    for (let side = 0; side < 4; side++) {
      const pole = (u: number, v: number): Vec3 => [x + Math.cos(u * Math.PI / 2) * .092, base + v, z + Math.sin(u * Math.PI / 2) * .092];
      m.face([pole(side, -.28), pole(side, 3.4), pole(side + 1, 3.4), pole(side + 1, -.28)], 1, lime);
    }
    for (let k = 0; k < 5; k++) {
      const q = [edge(k, 0), edge(k + 1, 0), edge(k + 1, 1.38), edge(k, 1.38)], c = i % 2 ? gold : brick;
      m.face(q, 0, c); m.face(q.reverse(), 0, c);
    }
  }
  for (const r of RAMPS) {
    const p = (s: number, d: number, y: number): Vec3 => [r.x + r.fx * (s + r.length) - r.fz * d * r.width / 2, r.height + y, r.z + r.fz * (s + r.length) + r.fx * d * r.width / 2];
    m.face([p(-.38, -1, -.076), p(-.38, 1, -.076), p(.04, 1, .07), p(.04, -1, .07)], 14, gold);
    m.face([p(.04, -1, .07), p(.04, 1, .07), p(.04, 1, -.3), p(.04, -1, -.3)], 14, gold);
  }
  return m.part();
}
