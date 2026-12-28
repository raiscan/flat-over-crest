import type { StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { Rng } from '../shared/rng.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { dcos, dexp, dlog, dsin } from './dmath.ts';
import { Flow, droplets, relax, riverHills } from './erosion.ts';
import { Grid } from './grid.ts';
import { LATER, PLACE, type Later } from './places.ts';
import { coastHills, seaside, type Coast } from './coast.ts';
import { raiseCone } from './lava.ts';

export interface Lake { x: number; z: number; radius: number; y: number }

/** The land before any road: three grids inside each other (64 m, 16 m, 8 m), lakes, and where water runs. */
export interface Land {
  far: Grid; mid: Grid; near: Grid;
  /** log2 of the drained area in m2 on the near grid: 6 on a ridge .. 21 in a river */
  wetness: Float32Array;
  lakes: Lake[];
  /** direction the stage broadly travels */
  dirX: number; dirZ: number;
  /** half size of the square the road should stay in */
  reach: number;
  /** lowest ground near the stage: the valley floor */
  floor: number;
  /** the height at any point, for a place that wants no squares near the road (`sheer: 'exact'`) */ exact?: (x: number, z: number) => number;
  /** where the land ends, for a stage by the sea. The grids know the hills only; `landHeight` cuts them off */
  coast: Coast | null;
}

/** shape of one place in coordinates along (u) and across (v) the way we travel */
interface Shape {
  /** first guess of the heights, only there to send the water the right way */
  start(u: number, v: number): number;
  /** metres from the edge of the flat valley floor, negative on it */
  rise(u: number, v: number): number;
  floor(u: number): number;
  slope1(r: number, u: number, v: number): number;
  talus(r: number, u: number, v: number): number;
}

function shapeFor(spec: StageSpec, N: Noise2, M: Noise2, loch: { u: number; half: number }): Shape {
  const { like, bend, aside, wide, fall } = PLACE[spec.place];
  const centre = (u: number) => 1300 * (M.at(u / 7000, 31.5) - M.at(0, 31.5)) + bend[0] * N.at(u / bend[1], 3.3) + bend[2] * N.at(u / bend[3], 9.1) + aside;
  const rise = (u: number, v: number) => { const d = v - centre(u); return Math.abs(d) - wide * (0.7 + 0.9 * saturate(0.5 + N.at(u / 850, 17.7))); };
  // the valley floor falls evenly, but is level where the loch lies
  const floor = (u: number) => { const a = loch.u - loch.half, b = loch.u + loch.half; const past = loch.half <= 0 ? 0 : clamp(u, a, b) - a; return -fall * (u - past); };
  const vary = (u: number, v: number, w: number) => 0.62 + 0.8 * saturate(0.5 + 0.9 * N.fbm(u / w, v / w, 2));
  // some of the far country is high and some is low
  const mass = (u: number, v: number, r: number) => lerp(1, 0.22 + 1.5 * saturate(0.45 + 0.95 * M.fbm(u / 5200 + 3, v / 5200, 2)), smoothstep(900, 3200, r));
  switch (like) {
    case 'glen': return { rise, floor, start: (u, v) => floor(u) + 0.12 * Math.max(0, rise(u, v)) + 60 * N.fbm(u / 1500, v / 1500, 3), slope1: (r, u, v) => 0.1 * vary(u, v, 1700) * mass(u, v, r) * (0.45 + 0.55 * smoothstep(0, 900, r) + 0.7 * smoothstep(1800, 6000, r)), talus: (r, u, v) => (lerp(0.16, 0.62, smoothstep(0, 1000, r)) + 0.2 * smoothstep(1500, 5000, r)) * vary(v, u, 620) * lerp(1, mass(u, v, r), 0.6) };
    case 'fjell': return { rise, floor, start: (u, v) => floor(u) + 0.12 * Math.max(0, rise(u, v)) + 60 * N.fbm(u / 1900, v / 1900, 3), slope1: (r, u, v) => 0.12 * vary(u, v, 2300) * mass(u, v, r) * (0.45 + 0.55 * smoothstep(0, 1000, r) + 1.1 * smoothstep(1500, 4500, r)), talus: (r, u, v) => (lerp(0.17, 0.46, smoothstep(0, 1000, r)) + 0.3 * smoothstep(1600, 4500, r)) * vary(v, u, 800) * lerp(1, mass(u, v, r), 0.5) };
    case 'col': return { rise, floor, start: (u, v) => floor(u) + 0.4 * Math.max(0, rise(u, v)) + 90 * N.fbm(u / 1300, v / 1300, 3), slope1: (r, u, v) => 0.85 * vary(u, v, 1500) * lerp(1, mass(u, v, r), 0.45) * (0.45 + 0.55 * smoothstep(0, 500, r) + 0.6 * smoothstep(1500, 3500, r)), talus: (r, u, v) => (0.36 + 0.62 * smoothstep(950, 1700, r + 260 * N.at(u / 640, 5.5)) + 0.25 * smoothstep(2200, 3600, r)) * (0.35 + 0.65 * vary(v, u, 520)) };
    case 'terra': return { rise, floor, start: (u, v) => floor(u) + 0.09 * Math.max(0, rise(u, v)) + 70 * M.fbm(u / 900, v / 900, 3), slope1: (r, u, v) => 0.085 * vary(u, v, 900) * mass(u, v, r) * (0.7 + 0.3 * smoothstep(0, 400, r) + 1.5 * smoothstep(2000, 7000, r)), talus: (r, u, v) => (lerp(0.34, 0.8, smoothstep(0, 420, r)) + 0.3 * smoothstep(2000, 6000, r)) * vary(v, u, 420) };
    case 'jarvi': return { rise: () => 1, floor: () => 0, slope1: () => 0, talus: () => 1, start: (u, v) => {
      // the ice left long low waves of gravel lying across the way we travel
      const w = u + 0.35 * v + 60 * N.at(u / 700, v / 700), t = v - 0.35 * u, far = smoothstep(3000, 9000, Math.sqrt(u * u + v * v));
      return 12.5 * N.at(w / 230, t / 620) + 5.5 * M.at(w / 112, t / 300) + 15 * N.fbm(u / 1250, v / 1250, 2) + 2.2 * M.fbm(u / 90, v / 90, 2) + 55 * far * saturate(0.35 + N.fbm(u / 2600, v / 2600, 2));
    } };
  }
}

export function buildLand(spec: StageSpec): Land {
  const later = LATER[spec.place as keyof typeof LATER] as Later | undefined, own = later?.land; // a place may bring land of its own: like that of the lakes it is made in one go, without rivers
  const P = PLACE[spec.place], coast = seaside(spec), place = coast && !own ? 'sea' : own ? 'jarvi' : P.like, rng = new Rng(spec.seed, 11), n1 = new Noise2(spec.seed ^ 0x51ab), n2 = new Noise2(spec.seed ^ 0x77e1), n3 = new Noise2(spec.seed ^ 0x1f0c3);
  const turn = rng.range(0, 6.283), theta = later?.drawn ? 0 : turn /* a map that somebody has drawn lies as it was drawn */, c = dcos(theta), s = dsin(theta), loch = place === 'glen' ? { u: rng.range(-0.12, 0.16) * spec.length, half: rng.range(330, 520) } : { u: 0, half: 0 };
  const shape: Shape = coast && !own ? coastHills(coast, n1, n2) : own ? { ...shapeFor(spec, n1, n2, loch), start: own(spec, n1, n2) } : shapeFor(spec, n1, n2, loch), rivers = place !== 'jarvi', U = (x: number, z: number) => x * c + z * s, V = (x: number, z: number) => -x * s + z * c;
  const hills = (g: Grid, start: (x: number, z: number) => number, iterations: number, pull: number, creep: number, jitter: number) => {
    const m = g.n * g.n, s1 = new Float32Array(m), ta = new Float32Array(m), ro = new Float32Array(m), fx = new Uint8Array(m);
    for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
      const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, o = j * g.n + i, u = U(x, z), v = V(x, z), r = shape.rise(u, v); g.h[o] = start(x, z);
      if (r <= 0) { g.h[o] = shape.floor(u); fx[o] = 1; } else { s1[o] = shape.slope1(r, u, v); ta[o] = shape.talus(r, u, v); ro[o] = 1 + jitter * n3.at(x / (g.cell * 5.3), z / (g.cell * 5.3)); }
      if (i === 0 || j === 0 || i === g.n - 1 || j === g.n - 1) fx[o] = 1;
    }
    riverHills(g, s1, ta, fx, iterations, pull, creep, ro, spec.seed & 0xffff);
  };

  // ---- the wide country, solved coarse to fine so that whole river systems form cheaply
  const farHalf = 12800; let far: Grid | null = null;
  for (const [cell, iterations] of [[256, 34], [128, 12], [64, 5]] as const) {
    const g: Grid = new Grid((farHalf * 2) / cell + 1, cell, -farHalf, -farHalf), last: Grid | null = far, w = cell * 0.9;
    const start = (x: number, z: number) => last ? last.smooth(x + w * n2.at(x / 700, z / 700), z + w * n1.at(x / 700, z / 700)) + cell * 0.05 * n3.at(x / (cell * 3), z / (cell * 3)) : shape.start(U(x, z), V(x, z));
    if (rivers) hills(g, start, iterations, 0.6, 0.25, 0.35); else if (cell === 64) for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) g.h[j * g.n + i] = shape.start(U(g.x0 + i * cell, g.z0 + j * cell), V(g.x0 + i * cell, g.z0 + j * cell));
    far = g;
  }

  // ---- the country round the stage, 16 m cells
  const reach = spec.length * (P.onward ?? 0.36) + 260, midHalf = Math.ceil((reach + 2700) / 256) * 256, mn = (midHalf * 2) / 16 + 1, mid = new Grid(mn, 16, -midHalf, -midHalf), base = new Float32Array(mn * mn);
  if (own && later?.sheer === 'exact') { // nobody asks the squares here: they are only there to say how far the land near the road goes. No water runs, nothing is worn away
    const start = (x: number, z: number) => shape.start(U(x, z), V(x, z)), half = Math.ceil((reach + 760) / 64) * 64, n = half / 32 + 1, near = new Grid(n, 64, -half, -half); let low = 1e9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) low = Math.min(low, near.h[j * n + i] = start(-half + i * 64, -half + j * 64)); return { far: far!, mid: far!, near, wetness: new Float32Array(n * n), lakes: later.sea === undefined ? [] : [{ x: 0, z: 0, radius: 20000, y: later.sea }], dirX: c, dirZ: s, reach, floor: low, coast, exact: start };
  }
  const edge = (g: Grid, i: number, j: number, w: number) => smoothstep(3 * g.cell, w, Math.min(i, j, g.n - 1 - i, g.n - 1 - j) * g.cell);
  if (rivers) {
    far!.smoothBlock(mid.x0, mid.z0, 16, mn, mn, base);
    // knolls and hollows between the rivers: what makes a road through the hills rise and dip
    const [amp, size] = P.knolls;
    const bump = (x: number, z: number) => { const r = shape.rise(U(x, z), V(x, z)); return amp * smoothstep(-20, 260, r) * (n3.fbm(x / size, z / size, 3) * 1.25 + 0.3 * n2.at(x / 130, z / 130)); };
    hills(mid, (x, z) => { const i = Math.round((x - mid.x0) / 16), j = Math.round((z - mid.z0) / 16); return base[j * mn + i] + 2 * n1.at(x / 61, z / 61); }, 4, P.pull, 0.35, 0.5);
    for (let j = 0; j < mn; j++) for (let i = 0; i < mn; i++) { const o = j * mn + i, x = mid.x0 + i * 16, z = mid.z0 + j * 16, k = edge(mid, i, j, 700); mid.h[o] = lerp(base[o], mid.h[o] + bump(x, z), k); }
    const tmp = new Float32Array(mn * mn); for (let q = 0; q < P.smooth; q++) relax(mid.h, tmp, mn, 16, 0.6, 1.2);
    if (place === 'terra') { // hard beds of rock make steps in the hillsides
      for (let j = 0; j < mn; j++) for (let i = 0; i < mn; i++) { const o = j * mn + i, x = mid.x0 + i * 16, z = mid.z0 + j * 16, h = mid.h[o] + 4 * n2.at(x / 400, z / 400), step = 15, q = h / step, f = q - Math.floor(q); mid.h[o] += ((smoothstep(0.3, 0.75, f) - f) * step) * 0.55 * edge(mid, i, j, 700) * saturate(0.5 + 1.2 * n1.at(x / 700, z / 700 + 40)); }
    }
  } else for (let j = 0; j < mn; j++) for (let i = 0; i < mn; i++) mid.h[j * mn + i] = shape.start(U(mid.x0 + i * 16, mid.z0 + j * 16), V(mid.x0 + i * 16, mid.z0 + j * 16));

  // ---- lakes
  const lakes: Lake[] = [];
  const under = own ? 0 : place === 'jarvi' ? 0.2 : P.frozen?.[spec.look] ?? 0;
  if (under) { // all lakes stand at one level, as in real lake country, so the shore is simply a contour of the land
    const all: number[] = [], w = Math.floor((reach + 200) / 16), m = (mn - 1) / 2; for (let j = m - w; j <= m + w; j += 3) for (let i = m - w; i <= m + w; i += 3) all.push(mid.h[j * mn + i]); all.sort((a, b) => a - b);
    lakes.push({ x: 0, z: 0, radius: 11000, y: all[Math.floor(all.length * under)] });
  } else if (place === 'glen') { // a loch fills the level part of the valley floor
    let sx = 0, sz = 0, count = 0; const y = shape.floor(loch.u) + 0.1;
    const wet = (x: number, z: number) => { // metres inside the shore: a long rounded pool with bays and points
      const u = U(x, z), a = (u - loch.u) / (loch.half * 0.92), r = shape.rise(u, V(x, z)), end = a * a < 1 ? 125 * (1 - Math.sqrt(1 - a * a)) : 125 + 260 * (Math.abs(a) - 1);
      return -r - end + 26 + 34 * n2.at(x / 170, z / 170) + 17 * n1.at(x / 62, z / 62) + 5 * n3.at(x / 23, z / 23);
    };
    let far2 = 0; const pts: [number, number][] = []; for (let j = 0; j < mn; j++) for (let i = 0; i < mn; i++) { const x = mid.x0 + i * 16, z = mid.z0 + j * 16; if (Math.abs(U(x, z) - loch.u) > loch.half * 1.2 || shape.rise(U(x, z), V(x, z)) > 90) continue; if (wet(x, z) > 0) { pts.push([x, z]); sx += x; sz += z; count++; } }
    if (count > 40) {
      sx /= count; sz /= count; for (const [x, z] of pts) far2 = Math.max(far2, (x - sx) ** 2 + (z - sz) ** 2); lakes.push({ x: sx, z: sz, radius: Math.sqrt(far2) + 24, y }); LOCH = wet;
    }
  }
  const dig = (g: Grid) => { // hollow out the bed, soften the shore, and keep everything that should be dry above the water
    if (place !== 'glen' || !lakes.length || !LOCH) return; const l = lakes[0], R = l.radius + 260;
    for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
      const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, dd = (x - l.x) ** 2 + (z - l.z) ** 2; if (dd > R * R) continue; const o = j * g.n + i, w = LOCH(x, z); let h = g.h[o];
      if (w > 0) { const bed = l.y - 0.35 - 8 * (1 - dexp(-w / 34)); h = Math.min(h, bed); }
      else { const out = -w; h = Math.min(h, l.y + 0.7 + 0.2 * out + 0.0016 * out * out); const r = Math.sqrt(dd); h = Math.max(h, l.y + 0.45 + Math.min(1.1, 0.03 * out) - 0.07 * Math.max(0, r - l.radius)); }
      g.h[o] = h;
    }
  };
  dig(mid);

  // ---- the ground the road runs over, 8 m cells
  const nearHalf = Math.ceil((reach + 760) / 64) * 64, nn = (nearHalf * 2) / 8 + 1, near = new Grid(nn, 8, -nearHalf, -nearHalf), nk = new Float32Array(nn * nn), tmp = new Float32Array(nn * nn);
  if (own && later?.sheer) for (let j = 0; j < nn; j++) for (let i = 0; i < nn; i++) near.h[j * nn + i] = shape.start(U(near.x0 + i * 8, near.z0 + j * 8), V(near.x0 + i * 8, near.z0 + j * 8)); else mid.smoothBlock(near.x0, near.z0, 8, nn, nn, near.h);
  const [fine, size] = P.fine;
  for (let j = 0; j < nn; j++) for (let i = 0; i < nn; i++) {
    const x = near.x0 + i * 8, z = near.z0 + j * 8, k = edge(near, i, j, 300), r = shape.rise(U(x, z), V(x, z)); nk[j * nn + i] = k;
    near.h[j * nn + i] += k * fine * (place === 'jarvi' ? 1 : 0.25 + 0.75 * smoothstep(-30, 160, r)) * (n1.fbm(x / size, z / size, 3) + 0.35 * n2.at(x / 27, z / 27));
  }
  dig(near);
  // little valleys along every line where water gathers
  const flow = new Flow(nn), cut = new Float32Array(nn * nn); flow.route(near.h, 8);
  for (let i = 0; i < cut.length; i++) { const a = flow.area[i] * 1e-6; if (a > 0.012) cut[i] = Math.min(4.5, P.gullies * dlog(a / 0.012) * 1.1); }
  for (let q = 0; q < 3; q++) { tmp.set(cut); for (let z = 1; z < nn - 1; z++) for (let x = 1; x < nn - 1; x++) { const i = z * nn + x; cut[i] = tmp[i] * 0.4 + (tmp[i - 1] + tmp[i + 1] + tmp[i - nn] + tmp[i + nn]) * 0.15; } }
  for (let i = 0; i < cut.length; i++) near.h[i] -= cut[i] * 1.7 * nk[i];
  if (P.droplets > 0) droplets(near, rng, Math.floor(nn * nn * P.droplets), P.dropStrength, nk);
  relax(near.h, tmp, nn, 8, 0.45, P.steepest);
  if (coast) { for (const g of [far!, mid, near]) coast.raise(g); lakes.push({ x: 0, z: 0, radius: 11000, y: coast.level }); }
  dig(near); if (place === 'glen') relax(near.h, tmp, nn, 8, 0.35, P.steepest);
  for (const l of lakes) if (place === 'glen' && LOCH) for (let j = 0; j < nn; j++) for (let i = 0; i < nn; i++) { const x = near.x0 + i * 8, z = near.z0 + j * 8, o = j * nn + i; if ((x - l.x) ** 2 + (z - l.z) ** 2 < l.radius ** 2 && near.h[o] < l.y + 0.3 && LOCH(x, z) < -6) near.h[o] = l.y + 0.3; }
  flow.route(near.h, 8);
  const wetness = new Float32Array(nn * nn); for (let i = 0; i < wetness.length; i++) wetness[i] = dlog(flow.area[i]) * 1.4426950408889634;
  if (P.fire) raiseCone([far!, mid, near], { dirX: c, dirZ: s, reach }, spec.seed);
  let low = 1e9; const w0 = Math.floor((nearHalf - reach) / 8); for (let j = w0; j < nn - w0; j += 5) for (let i = w0; i < nn - w0; i += 5) low = Math.min(low, near.h[j * nn + i]);
  LOCH = null; return { far: far!, mid, near, wetness, lakes, dirX: c, dirZ: s, reach, floor: low, coast };
}
let LOCH: ((x: number, z: number) => number) | null = null;

/** Land from a helper: all its numbers can be posted, but no function. Those of a coast are made again here; a place whose land is one (`exact`) has to raise its hills itself */
export const posted = (l: Land): Land | null => (l.exact ? null : { ...l, coast: null });
export function received(spec: StageSpec, l: Land): Land { const grid = (g: Grid) => new Grid(g.n, g.cell, g.x0, g.z0, g.h); return { ...l, far: grid(l.far), mid: grid(l.mid), near: grid(l.near), coast: seaside(spec) }; }

/** natural height anywhere, from the finest grid that covers the place */
export function landHeight(l: Land, x: number, z: number): number { const h = hillHeight(l, x, z); return l.coast ? l.coast.cut(x, z, h) : h; }
/** the same without cliffs and beaches */
export function hillHeight(l: Land, x: number, z: number): number {
  return l.near.covers(x, z, 8) ? l.exact ? l.exact(x, z) : l.near.smooth(x, z) : l.mid.covers(x, z, 16) ? l.mid.smooth(x, z) : l.far.smooth(x, z);
}
