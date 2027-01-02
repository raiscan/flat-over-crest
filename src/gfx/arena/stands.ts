/** The ring goes round once per 84 arches. The sun reaches the steps between the pillars. */
import type { Vec3 } from '../../contracts.ts';
import { BANK, EAST, FIRST, LOW, RAMPS, RISE, ROWS, SOUTH, TREAD } from '../../shared/bullring.ts';
import { Clay } from '../loosemesh.ts';

const brick = [170, 48, 35], lime = [248, 235, 206], ash = [190, 166, 128], stone = [221, 202, 169], tile = [182, 80, 44], gold = [255, 183, 16];
const bays = 84, step = Math.PI * 2 / bays;
const ring = (i: number, r: number, y: number): Vec3 => [(EAST + r) * Math.cos(i * step), y, (SOUTH + r) * Math.sin(i * step)];

// Repeat the same plaster, cut stone and roof tiles as the towns. Distances are in
// metres along a panel. In particular a single tile mustn't stretch across a bay.
const ZINC = 1, WOOD = 2, STONE = 6, PLASTER = 7, CLOTH = 8, TILE = 17, CONCRETE = 39, DRESSED = 57;
const worn = (c: number[], i: number) => {
  const light = .955 + .055 * Math.sin(8.1 * i + 1.5) + .034 * Math.sin(i * .42);
  return c.map(v => Math.round(Math.min(255, v * light)));
};
const band = (u: number, v: number, width: number, height: number) =>
  [[u, v], [u + width, v], [u + width, v - height], [u, v - height]] as const;

/** The way out of the sheds, in line with the two big jumps. Leave the lower steps empty behind it. */
function gate(m: Clay) {
  const face = -66.83, dark = [35, 29, 33], shade = [74, 52, 38], deep = [19, 18, 21];
  const p = (z: number, y: number, back = 0): Vec3 => [face - back, y, z];
  const arch = (k: number, d: number, back = 0) => p(Math.cos(Math.PI * k / 14) * (3.57 + d), 5.28 + Math.sin(Math.PI * k / 14) * (1.72 + d), back);
  const upright = (a: number, b: number, foot: number, top: number, c: number[], back = 0) =>
    m.face([p(b,foot,back), p(a,foot,back), p(a,top,back), p(b,top,back)], c === shade || c === deep ? WOOD : PLASTER, c, band(-b/2,-foot/2,(b-a)/2,(top-foot)/2));
  upright(-3.6, 3.6, .2, 7.05, deep, 3.1);
  let arc = 0;
  for (let i = 0; i < 14; i++) {
    const a = arch(i, .42), b = arch(i + 1, .42), from = arch(i,0), to = arch(i+1,0);
    const span = Math.hypot(to[1] - from[1], to[2] - from[2]);
    m.face([from, to, b, a], DRESSED, i % 2 ? stone : lime);
    m.face([a, b, p(b[2],7.75), p(a[2],7.75)], PLASTER, brick, [a,b,p(b[2],7.75),p(a[2],7.75)].map(q => [-q[2]/2,-q[1]/2]));
    m.face([from, arch(i,0,3.1), arch(i+1,0,3.1), to], CONCRETE, shade, band(0,-arc/2,1.55,span/2));
    arc += span;
  }
  upright(-4.31, 4.31, 7.75, 7.98, lime, -.06);
  upright(-4.31, 4.31, 7.98, 8.18, brick);
  for (const side of [-1, 1]) {
    const z = 3.57 * side, a = 3.99 * side;
    upright(Math.min(z,a), Math.max(z,a), .6, 5.28, lime);
    upright(Math.min(a,side*4.31), Math.max(a,side*4.31), .6, 7.75, brick);
    const inside = [p(z,.4), p(z,5.28), p(z,5.28,3.1), p(z,.4,3.1)];
    if (side > 0) inside.reverse();
    m.face(inside, STONE, shade, inside.map(q => [q[0]/2,-q[1]/2]));
    for (let i = 0; i < 6; i++) {
      const h = 2.28 + .465 * i;
      upright(Math.min(z,a) + .064, Math.max(z,a) - .064, h, h + .44, i % 2 ? dark : gold, -.045);
    }
    const edge = 4.31 * side, wall = [p(edge,.66), p(edge,8.18), p(edge,8.18,7.8), p(edge,.66,7.8)];
    if (side < 0) wall.reverse();
    m.face(wall, STONE, stone, wall.map(q => [q[0]/2,-q[1]/2]));
  }
  m.face([p(4.31,8.18), p(-4.31,8.18), p(-4.31,8.18,7.8), p(4.31,8.18,7.8)], TILE, tile, band(0,0,3.25,3));
}

export function masonry() {
  const m = new Clay(), end = FIRST + ROWS * TREAD, high = LOW + (ROWS - 1) * RISE, top = high + 4.45;
  // The bays narrow at the ends of the oval. Measure round
  // each tier once so the two halves join and the last tile meets the first.
  const runs = new Map<number, Float64Array>();
  function around(r: number) {
    let s = runs.get(r);
    if (s) return s;
    s = new Float64Array(2 * bays + 1);
    for (let i = 0; i < 2 * bays; i++) {
      const a = ring(i / 2, r, 0), b = ring((i + 1) / 2, r, 0);
      s[i + 1] = s[i] + Math.hypot(a[0] - b[0], a[2] - b[2]);
    }
    runs.set(r, s);
    return s;
  }
  for (let i = 0; i < bays; i++) {
    const at = (u: number, y: number, r = end) => ring(i + u, r, y);
    const panel = (r: number, y: number, d: number, h: number, c: number[], material: number, span = 2.25) => {
      const s = around(r), length = s[2 * bays], scale = Math.round(length / span) / length;
      const depth = Math.hypot(d - r, h - y), tint = worn(c, i + r * .57);
      for (let j = 0; j < 2; j++) {
        const k = i * 2 + j;
        m.face([at(j / 2, y, r), at((j + 1) / 2, y, r), at((j + 1) / 2, h, d), at(j / 2, h, d)],
          material, tint, band(s[k] * scale, -(y + r) / span, (s[k + 1] - s[k]) * scale, depth / span));
      }
    };
    if (i !== 41 && i !== 42) {
      panel(BANK - .14, .1, BANK - .14, 2.56, [128,85,59], STONE);
      panel(BANK - .14, 2.56, BANK, 2.56, ash, DRESSED);
      // Red rails with the white board between, dark gaps and the two bolts in each upright.
      panel(BANK + .02, 2.46, BANK + .02, 3.95, [84,43,24], WOOD);
      for (let k = 0; k < 6; k++) {
        const low = 2.46 + .248*k;
        panel(BANK, low, BANK, low + .235, k === 3 ? lime : brick, WOOD, 1.8);
      }
      for (const u of [.035,.97]) {
        const bracket = (a: number, b: number, low: number, h: number, r: number, c: number[]) =>
          m.face([at(a,low,r), at(b,low,r), at(b,h,r), at(a,h,r)], ZINC, c);
        bracket(u-.015,u+.015,2.50,3.93,BANK-.028,[81,60,48]);
        for (const y of [2.67,3.78]) bracket(u-.007,u+.007,y,y+.06,BANK-.042,ash);
      }
      panel(BANK, 3.95, BANK + .32, 3.95, brick, WOOD);
      panel(BANK + .32, 3.95, BANK + .32, 3.24, brick, WOOD);
      panel(BANK + .32, 3.24, FIRST, LOW - RISE, stone, CONCRETE);
    }
    for (let j = 0; j < ROWS; j++) {
      const r = FIRST + j * TREAD, y = LOW + j * RISE;
      panel(r, y - RISE, r, y, ash, CONCRETE);
      panel(r, y, r + TREAD, y, stone, CONCRETE);
      panel(r-.026, y-.102, r-.026, y, j % 3 === 2 ? brick : lime, DRESSED);
    }
    panel(end, high, end + 3.3, high, stone, CONCRETE);
    panel(end + 3.3, high, end + 3.3, high + 5.3, ash, STONE);
    panel(end - .63, top, end + 3.6, high + 5.5, tile, TILE, 2.9);
    panel(end + 3.6, high + 5.5, end - .63, top, ash, WOOD);
    panel(end - .63, top - .18, end - .63, top, tile, TILE);
    panel(end - .35, top - .32, end - .35, top - .18, brick, WOOD);
    const arch = (a: number, y: number, b: number, h: number) => {
      if (a !== b) m.face([at(a, y), at(b, h), at(b, top), at(a, top)], PLASTER, lime, [[a*2,-y/2], [b*2,-h/2], [b*2,-top/2], [a*2,-top/2]]);
      m.face([at(a, y, end + .65), at(b, h, end + .65), at(b, h), at(a, y)], DRESSED, stone);
    };
    arch(0, high, .13, high); arch(.87, high, 1, high);
    arch(.13, high, .13, high + 2.2); arch(.87, high + 2.2, .87, high);
    const f = (j: number) => .5 - .37 * Math.cos(j * Math.PI / 10), y = (j: number) => high + 2.2 + 1.55 * Math.sin(j * Math.PI / 10);
    for (let k = 0; k < 10; k++) arch(f(k), y(k), f(k + 1), y(k + 1));
    // A proud ring of voussoirs and a larger keystone. The open arch still lets the sun in.
    const lip = end - .11;
    for (let k = 0; k < 10; k++) {
      const outer = (j: number, r: number) => at(.5 - .414 * Math.cos(j * Math.PI / 10), high + 2.2 + 1.80 * Math.sin(j * Math.PI / 10), r);
      const a = k + .018, b = k + .982, inner = (j: number, r: number) => at(f(j), y(j), r);
      m.face([inner(a,lip), inner(b,lip), outer(b,lip), outer(a,lip)], DRESSED, worn(k % 2 ? lime : stone, k + 13*i));
      m.face([inner(a,end), inner(b,end), inner(b,lip), inner(a,lip)], DRESSED, ash);
      m.face([outer(a,lip), outer(b,lip), outer(b,end), outer(a,end)], PLASTER, stone);
    }
    const edgeBand = (u: number, w: number, low: number, h: number, r: number, tint: number[]) => {
      const a = u - w, b = u + w;
      m.face([at(a,low,r), at(b,low,r), at(b,h,r), at(a,h,r)], PLASTER, tint, band(i*.19, 1, w*5, (h-low)*.62));
      m.face([at(b,low,r), at(b,low), at(b,h), at(b,h,r)], STONE, tint);
      m.face([at(a,low), at(a,low,r), at(a,h,r), at(a,h)], STONE, tint);
      m.face([at(a,h,r), at(b,h,r), at(b,h), at(a,h)], DRESSED, lime);
    };
    edgeBand(0, .062, high, high + 2.18, end - .15, stone);
    edgeBand(0, .081, high, high + .40, end - .20, ash);
    edgeBand(0, .09, high + 2.04, high + 2.27, end - .22, brick);
    edgeBand(.5, .035, high + 3.62, high + 4.15, end - .18, i % 3 ? lime : brick);
    // A rail across the arcade, with the stone bench and the shaded wall visible through it.
    const rail = (u: number, v: number, w: number, h: number, r: number, metal: number[]) =>
      m.face([at(u,high+v,r), at(u+w,high+v,r), at(u+w,high+v+h,r), at(u,high+v+h,r)], ZINC, metal);
    for (let k = 0; k < 9; k++) rail(.17 + .08*k, .06, .009, .89, end - .017, [48,50,46]);
    rail(.126, .17, .748, .045, end - .03, [73,72,61]);
    rail(.126, .93, .748, .075, end - .04, [70,64,49]);
    if (i % 3) continue;
    const [x, base, z] = at(0, top + .84, end + 2.55);
    const edge = (k: number, lift: number): Vec3 => [x + k * .51, base + 1.88 + lift + .1 * Math.sin(k + i), z + Math.sin(k * 1.3 + i) * .22];
    for (let side = 0; side < 4; side++) {
      const pole = (u: number, v: number): Vec3 => [x + Math.cos(u * Math.PI / 2) * .092, base + v, z + Math.sin(u * Math.PI / 2) * .092];
      m.face([pole(side, -.28), pole(side, 3.4), pole(side + 1, 3.4), pole(side + 1, -.28)], 1, lime);
    }
    for (let k = 0; k < 5; k++) {
      const q = [edge(k, 0), edge(k + 1, 0), edge(k + 1, 1.38), edge(k, 1.38)], c = i % 2 ? gold : brick;
      m.face(q, CLOTH, c); m.face(q.reverse(), CLOTH, c);
    }
  }
  gate(m);
  // The ruts are below this level. Where the sand stands a little higher it comes through again.
  m.face([[-52,-.085,21.8],[-30,-.085,21.8],[-30,-.085,6.2],[-52,-.085,6.2]], 15, [109,80,50]);
  for (const r of RAMPS) {
    const p = (s: number, d: number, y: number): Vec3 => [r.x + r.fx * (s + r.length) - r.fz * d * r.width / 2, r.height + y, r.z + r.fz * (s + r.length) + r.fx * d * r.width / 2];
    m.face([p(-.38, -1, -.076), p(-.38, 1, -.076), p(.04, 1, .07), p(.04, -1, .07)], 14, gold);
    m.face([p(.04, -1, .07), p(.04, 1, .07), p(.04, 1, -.3), p(.04, -1, -.3)], 14, gold);
  }
  return m.part();
}
