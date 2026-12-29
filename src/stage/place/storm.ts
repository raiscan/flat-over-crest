import { Hit, Surface, type RoadData, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { RIGHT, ROUGH } from '../../shared/lamps.ts';
import { Noise2 } from '../../shared/noise.ts';
import { paced, through } from '../circuit.ts';
import { dcos, dsin } from '../dmath.ts';
import { sp } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { RUN_UP } from '../route.ts';
import { gate, skyline } from './links.ts';
import { Mason } from './masonry.ts';
import { across, aslant, bent, country, drift, one, setter, trail } from './open.ts';

/**
 * Dust Run, 7: The Storm. Five kilometres in which one can hardly see, from the wall of sand at which The Big Nothing ends to the towers of a city.
 * Tense, but fair: the lamps say on which side of the way they stand, and from everywhere one sees three of them (lamps() below). Nothing but the thin posts stands nearer to the track than twelve metres, the valley
 * leads everybody back, and now and then the air thins and lets one breathe. A little red one at the foot of each leads along the rough side of the fork.
 */
const LONG = 5129, BAND = 100;
/** the track: x, n, radius. Never a hairpin, but the next bend is always near */
const POINTS: readonly (readonly [x: number, n: number, radius: number])[] = [[0, 0, 0], [0, 270, 150], [106, 520, 150], [-72, 790, 145], [96, 1060, 150], [56, 1330, 200], [-108, 1570, 140], [42, 1840, 140], [-22, 2070, 180], [122, 2340, 170], [-26, 2630, 160], [-102, 2860, 150], [92, 3110, 145], [-64, 3380, 145], [72, 3640, 150], [112, 3860, 190], [-72, 4120, 150], [44, 4390, 170], [0, 4760, 0]];
const way = trail(POINTS, LONG);
/** which side is the inside of each bend: 1 right, -1 left */
const INSIDE = POINTS.slice(1, -1).map(([x, n], i) => { const [a, an] = POINTS[i]!, [b, bn] = POINTS[i + 2]!; return { n, side: a + (b - a) * (n - an) / (bn - an) > x ? 1 : -1 }; });
const beside = (x: number, n: number) => x - way().at(n);
/** where the two ways of the fork part and meet, inside the bends before and behind it; and the hill between them: n, half its length, how far to the left of the track, half its width, how high */
const PARTED = [2030, 2690] as const, ISLE = [2345, 185, 74, 34, 10] as const;
/** dunes right across, on the straights between the bends: n, how high beside the track. Over some of them the track flies */
const DUNES: [n: number, high: number][] = [[395, 2], [655, 2.6], [925, 2.2], [1195, 2], [1450, 2.8], [1705, 2.4], [2485, 2.2], [2745, 2], [2985, 2.8], [3245, 2.6], [3510, 2.4], [3990, 2.8], [4255, 3], [4540, 3.2]];
const JUMPS: [n: number, size: number][] = [[1450, 0.95], [2985, 0.95], [4540, 1.4]];
const SOFT: [off: number, n: number, long: number, wide: number][] = INSIDE.filter(b => b.n > 400 && (b.n < 2000 || b.n > 2700)).map(({ n, side }) => [side * 27, n, 38, 13]);
const STONES: [off: number, n: number, many: number][] = INSIDE.filter(b => b.n > 700 && (b.n < 1900 || b.n > 2700)).map(({ n, side }) => [side * 32, n + 96, 4]); // on the inside of the way out of a bend: whoever cannot see and runs wide does not meet them
/** the huge van that came past in the Nothing: metres beside the track, n, which way it lies. Right beside the start, with its lamps towards whoever stands there */
const TIPPED = [8.6, 62, Math.PI - 0.34] as const;
/** how thick the air is: n, and how much of the thickest */
const AIR: [n: number, thick: number][] = [[0, 0.008], [120, 0.012], [330, 0.03], [470, 0.95], [1150, 1], [1290, 0.45], [1440, 1], [1950, 0.8], [2090, 0.6], [2250, 1.1], [2690, 1], [2830, 0.4], [3000, 1.15], [3640, 1.1], [3790, 0.5], [3910, 1], [4160, 0.8], [4390, 0.16], [4640, 0.03]];

const edge = new Noise2(0x77c3);
const soft = (x: number, z: number): number => drift(SOFT, edge, beside(x, -z), z);
/** metres beyond the floor of the valley, below zero on it; narrower on the outside of a bend, and round the hill in the fork three times as wide */
const beyond = (x: number, n: number): number => { const d = beside(x, n), b = bent(way(), n), more = 122 * smoothstep(2010, 2130, n) * smoothstep(2700, 2590, n); return Math.max(d - 42 + 20 * Math.max(0, -b), -d - more - 42 + 20 * Math.max(0, b)); };
function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, d = beside(x, n), e = beyond(x, n), side = Math.abs(d); let h = 30 + 0.9 * N.at((n + 0.3 * x) / 74, x / 240) + 2.5 * N.fbm(x / 650, n / 650, 2);
    for (const [at, high] of DUNES) { const t = n - at + aslant(way(), at) * d - 5 * N.at(x / 62, at); if (t > -90 && t < 56) h += smoothstep(260, 90, side) * across(t, 90, 56) * lerp(1.1, high, smoothstep(12, 44, side)) * (1 + 0.18 * M.at(x / 55, at)); }
    { const u = (n - ISLE[0]) / ISLE[1], v = (d + ISLE[2]) / ISLE[3], r = Math.sqrt(u * u * u * u + v * v) + 0.12 * M.at(x / 19, n / 19); if (r < 1.4) h += ISLE[4] * smoothstep(1.25, 0.05, r); }
    if (e > -22 && n > 230) { const from = smoothstep(230, 520, n), long = Math.sqrt(N.at(x / 170 + 0.6 * M.at(x / 420, n / 420) + 20, n / 480) ** 2 + 0.008); h += from * ((11 + 4 * M.at(n / 120, d > 0 ? 3.3 : 8.8)) * smoothstep(-22, 44, e) + smoothstep(18, 150, e) * 13 * (1 - saturate(long * 1.5)) ** 2); }
    return h + smoothstep(230, -60, n) * smoothstep(60, 260, side) * 4 * (1 + N.at(x / 90, n / 70)); // before the wall it is open and nearly level: from here one sees how large it is
  };
}
/** The rough way: nearly straight, over one hump after the other */
function short(road: RoadData) {
  const lane = paced(through(road, way().s(PARTED[0]) + RUN_UP, way().s(PARTED[1]) + RUN_UP, [], 1, 62, 330)), up = new Float32Array(lane.count);
  for (let q = 0; q < lane.count; q++) up[q] = 0.3 * smoothstep(70, 110, q) * smoothstep(60, 100, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 26)) * (0.75 + 0.5 * edge.at(q / 37, 2.2)); return { ...lane, up };
}

/** metres from lamp to lamp along the way, and how far beside its edge they stand */
export const EVERY = 28, OUT = 4.2;
/**
 * The lamps. On the straights one after the other, left and right by turns; before a bend and in it there is one on each side, so that its two edges are drawn into the dust. One lamp says where the way is, the second where it goes, the third whether it
 * bends: test/stage/storm.test.ts asks for three from every metre. They bend like reeds, nobody comes to harm on one.
 */
function lamps(k: Kit): void {
  const { rng, out, ground, zones, props } = k, stand = (x: number, z: number, yaw: number, s: number, d: number, n: number) => { props.push({ type: 'lamppost', x, y: ground.height(x, z), z, yaw, s, d, n, seed: rng.int(0, 65535) }); out.circle(x, z, 0.05, ground.height(x, z) + 4, Hit.Pole); zones.push({ x, z, r: 1 }); };
  const row = (count: number, on: (q: number) => readonly [number, number], bend: (q: number) => number, put: (q: number, side: number) => boolean) => {
    /** does whoever sits on a bike at metre a see the lamp at metre b, or is there a crest between them? */ const sees = (a: number, b: number) => { const [x, z] = on(a), [X, Z] = on(b), eye = ground.height(x, z) + 1.2, top = ground.height(X, Z) + 5; for (let t = 0.05; t < 0.98; t += 0.03) if (ground.height(x + (X - x) * t, z + (Z - z) * t) > eye + (top - eye) * t - 0.3) return false; return true; };
    let side = -1; for (let q = 0; q < count;) {
      let bends = 0; for (let u = q - 16; u <= q + 62; u += 3) bends = Math.max(bends, Math.abs(bend(u))); if (bends > 0.0021) { put(q, -1); put(q, 1); } else if (put(q, side) || put(q, -side)) side = -side;
      const next = q + EVERY; q = next < count && !sees(Math.max(0, next - 2.6 * EVERY), next) ? q + EVERY / 2 : next; // on the way up to a crest they stand twice as close: what is behind it nobody sees
    }
  };
  const { road } = k.track, first = 140; // before that the wreck is what one looks at
  row(k.L - 24 - first, q => { const p = k.at(q + first, 0); return [p.x, p.z]; }, q => road.k[k.ix(q + first)]!, (q, side) => { const s = q + first, d = side * (k.half(s, side) + OUT), p = k.at(s, d); if (k.onBranch(p.x, p.z, 2.5)) return false; stand(p.x, p.z, p.psi, s, d, side > 0 ? RIGHT : 0); return true; });
  for (const b of k.carver.plan.branches) if (b.to !== undefined) row(b.count - 20, q => { const a = Math.max(0, Math.min(b.count - 1, Math.round(q))); return [b.x[a]!, b.z[a]!]; }, q => { const a = Math.max(1, Math.min(b.count - 2, q)); return (b.psi[a + 1]! - b.psi[a - 1]!) / 2; }, (q, side) => { const d = side * (b.half + OUT), x = b.x[q]! + dcos(b.psi[q]!) * d, z = b.z[q]! - dsin(b.psi[q]!) * d; if (k.clearOf(x, z) < 2.5) return false; stand(x, z, b.psi[q]!, b.s + q, d, ROUGH + (side > 0 ? RIGHT : 0)); return true; });
}

// The wreck is now behind the driver as they come to the line. The far side of the crest on the rough way needs a lamp too.
// These go in after the last die has been thrown. No new clearings in the scrub.
export function lampsHome(k: Kit): void {
  const put = (s: number, d: number, x: number, z: number, yaw: number, n: number) => {
    const y = k.ground.height(x, z); k.props.push({ type: 'lamppost', x, y, z, yaw, s, d, n, seed: s }); k.out.circle(x, z, .05, y + 4, Hit.Pole);
  };
  for (const s of [112, 84, 56, 28]) {
    const d = -(k.half(s, -1) + OUT), p = k.at(s, d); put(s, d, p.x, p.z, p.psi, 0);
  }
  const b = k.carver.plan.branches.find(b => b.to !== undefined)!;
  for (const q of [126, 154]) {
    const a = b.psi[q]!, d = -(b.half + OUT);
    put(b.s + q, d, b.x[q]! + dcos(a) * d, b.z[q]! - dsin(a) * d, a, ROUGH);
  }
}

const ROCKS = [one('boulder_granite_01', 1.0, 1.25, 0.25), one('boulder_granite_02', 0.7, 0.78, 0.16)], BUSH = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04)];
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { heap, lies, put } = setter(k), at = (off: number, n: number) => way().at(n) + off;
  for (const [off, n, many] of STONES) heap(ROCKS, at(off, n), n, many, 8);
  lies('tipped', at(TIPPED[0], TIPPED[1]), TIPPED[1], TIPPED[2], 2.2, 2.0, 3.2, { s: way().s(TIPPED[1]), d: TIPPED[0] }); k.out.circle(at(TIPPED[0], TIPPED[1]), -TIPPED[1], 2.6, k.ground.height(at(TIPPED[0], TIPPED[1]), -TIPPED[1]) + 3.2, Hit.Building);
  lamps(k);
  put('wall', 0, 520, Math.PI, { path: [3600, -1500], n: 520 }); { const m = new Mason(k), spot = { x: 0, n: 5210, yaw: 0, up: k.ground.height(0, -5210) - 0.5 }; gate(m, spot, 170); skyline(m, spot); m.done(); } put('murk', 0, 0, 0, { path: AIR.flatMap(([n, thick]) => [way().s(n), thick]) });
}

export const storm: Later = {
  params: country({ onward: 0.9, half: [3.5, 3.5], relief: 12 }),
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS },
  roads: [{ id: 'storm-1', name: 'The Storm', look: 'storm_dust', seed: 88, length: LONG, difficulty: 0.4 }],
  looks: ['storm_dust'], names: [['The'], ['Storm']], gap: ' ',
  sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => way().route, half: () => 3.5, crests: () => [], splits: () => [1, 2].map(q => Math.round(LONG * q / 3)), names: () => [[0, 'The Storm']], track: () => false, park: () => false },
  open: { plan: { earth: Surface.Dirt, damp: 0 }, forks: () => [{ from: way().s(PARTED[0]), to: way().s(PARTED[1]), half: 3.2, lane: short }], wide: () => [BAND, BAND], soft, tufts: () => 0, jumps: () => JUMPS.map(([n, size]) => [way().s(n), size]) },
  dress,
};
