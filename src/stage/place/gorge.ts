import { Hit, Surface, type RoadData, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Noise2 } from '../../shared/noise.ts';
import { paced, through, type Fork } from '../circuit.ts';
import { dcos, dsin } from '../dmath.ts';
import type { Point } from '../lap.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { RUN_UP } from '../route.ts';
import { GUM, YOUNG_GUM } from './bush.ts';
import { carpet, course, slope, type Near } from './carpet.ts';
import { boat, palm, stall } from './decor.ts';
import { pump, ship } from './links.ts';
import { Mason } from './masonry.ts';
import { country, one, setter } from './open.ts';
import { sp } from '../kinds.ts';

/**
 * Dust Run, 4: The Gorge. The door of the ship opens, and there it is: red rock, morning, another part of the world. Along the quay and into the mouth of a gorge with walls a hundred metres high. The road
 * follows the river, bend by bend and four times through it, round an island of rock; then it climbs along the wall on a ledge, into every hollow and out round every nose of rock, with the drop beside it; over the
 * rim, and one stands on a wide plain and sees as far as the first dune. Round a last table mountain, and there is the last petrol pump.
 */
const LONG = 5513, RIVER = 5023, SEA = 0, KEY = 3.6;
/** metres of the road at which it leaves the river, comes over the rim, and is out on the plain */
const CLIMB = 2130, RIM = 3510;
/** how high the plain lies: it begins behind the beach, farther to the sides it breaks off into the sea, and the gorge is cut into it */
const PLAIN = course([[180, 7], [330, 16], [620, 78], [1050, 104], [1900, 124], [3300, 130], [5200, 122]]), plain = (x: number, n: number): number => { const q = Math.max(0, Math.abs(x) - 190); return PLAIN(n + 0.55 * q * q / (q + 170)); };
/** the river: a line of its own on the map. How high its bed lies, how far it is from there to the foot of the walls */
const river = carpet([[170, -260, 0], [150, 60, 140], [66, 420, 90], [-84, 640, 75], [108, 796, 70], [122, 1010, 75], [-92, 1152, 75], [-74, 1396, 90], [140, 1580, 90], [112, 1815, 140], [-20, 2150, 300], [120, 2560, 300], [40, 3010, 300], [420, 3400, 220], [1300, 3560, 0]], RIVER,
  slope([[-90, -1], [330, -0.6], [600, 3], [2100, 27], [3500, 44], [5000, 60]]), [course([[0, 200], [330, 120], [640, 30], [1500, 24], [1980, 28], [2170, 64], [2330, 62], [2470, 32], [3300, 34], [5000, 40]])]);
/** dry washes across the plain: the road goes down into them and comes up again a little lighter */
const WASHES = [3790, 4265, 5200] as const, dip = (s: number): number => { let h = 0; for (const w of WASHES) { const t = (s - w) / 17; if (Math.abs(t) < 1) h -= 1.15 * (1 - t * t) * (1 - t * t); } return h; };
const climb = slope([[-90, KEY + 1.3], [4, KEY + 1.3], [38, KEY], [150, KEY], [420, 5], [700, 8], [2000, 28], [CLIMB, 31], [RIM - 60, 125], [RIM + 60, 130.5], [4100, 130], [4700, 127], [LONG, 124], [LONG + 200, 124]]);
const ground = carpet([[0, 0, 0], [0, 260, 130], [54, 440, 90], [-72, 650, 60], [104, 786, 55], [131, 1004, 50], [-80, 1164, 48], [-62, 1385, 80], [100, 1550, 70], [172, 1695, 62], [92, 1838, 80], [10, 1966, 110], [-14, 2085, 60], [-128, 2190, 55], [-26, 2335, 60], [-108, 2490, 60], [24, 2610, 60], [-60, 2800, 70], [-40, 2960, 70], [-170, 3130, 80], [-110, 3420, 130], [-230, 3640, 120], [-60, 3860, 110], [50, 4090, 120], [-70, 4330, 100], [36, 4500, 110], [-20, 4690, 120], [-20, 4900, 0]], LONG,
  s => climb(s) + dip(s));
const BAND = 21;

/** the rock in the river between the two ways of the first fork, and the table mountain between those of the second: x, n, half as long, half as wide, how high */
const ISLES = [[137, 1696, 43, 12, 21], [-12, 4096, 92, 35, 38]] as const;
/** other table mountains on the plain, far enough away to be only looked at */
const TABLES = [[-420, 3300, 150, 95, 62], [330, 3950, 190, 90, 74], [-330, 4350, 120, 75, 46], [420, 4700, 140, 120, 85], [-760, 4150, 260, 150, 96], [980, 4300, 330, 170, 120], [-1250, 3300, 380, 210, 140], [760, 2300, 240, 150, 88], [-900, 2200, 300, 170, 104], [-1500, 5200, 420, 260, 160], [1500, 5400, 460, 240, 170], [-330, 1500, 130, 90, 40]] as const;
/** where the stream runs between the walls: so many metres to the right of the middle; and half as wide as its water: here a pool, there a trickle */
const stream = (s: number): number => { const by = smoothstep(2080, 2180, s) * smoothstep(2420, 2320, s); /* round the island, on the side of the track */ return lerp(9 * dsin(s / 57 + 0.8), 31, by); }, broad = (s: number): number => 4.6 + 2.6 * dsin(s / 83 + 2) + 1.3 * dsin(s / 29);
/** x, how far out it goes, how high it is */
const MOLE = [-66, -150, 2.3] as const;
const edge = new Noise2(0x60f1);
/** how far it is across the way: exact up to twelve metres, and beyond that as far as the line is away */
const beside = (q: Near): number => lerp(q.side * 12, q.side < 0 ? -q.far : q.far, smoothstep(9, 14, q.far));
/** hard beds of rock stand out as steps from every slope, everywhere at the same height */
const beds = (h: number, much: number): number => { const u = h / 13 + 0.3, f = u - Math.floor(u); return h + 13 * (smoothstep(0.28, 0.78, f) - f) * much; };

function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, way = ground().read(x, z), far = way.far, high = way.high, s = ground().s(x, n), r = river().read(x, z), foot = r.more[0]!, bed = r.high, top = plain(x, n) + 5 * N.fbm(x / 430, n / 430, 3) + 1.2 * M.at(x / 60, n / 60);
    // the gorge: rubble, a cliff, a terrace, a second cliff, and the plain
    const e = r.far - foot - 6 * M.at(x / 34, n / 34) - 15 * (0.5 + 0.5 * N.at(x / 110 + 0.7, n / 110)) ** 2, up = 0.12 * smoothstep(-7, 7, e) + 0.40 * smoothstep(4, 15, e) + 0.07 * smoothstep(15, 34, e) + 0.31 * smoothstep(32, 44, e + 4 * M.at(x / 15, n / 15)) + 0.10 * smoothstep(48, 96, e); let h = lerp(bed, Math.max(bed, top), up);
    if (n > 60 && r.far < 40) { const at = river().s(x, n), q = Math.abs(beside(r) - stream(at) + 1.2 * M.at(x / 9, n / 9)) / broad(at); if (q < 2.4) h = Math.min(h, bed + 0.5) - 0.9 * smoothstep(1.5, 0.7, q); }
    // the ledge: the wall goes on above the road as far as the plain, and below it down to the river
    const on = far < 178 && r.side < 0.5 ? smoothstep(1862, 2000, n) * smoothstep(3086, 2950, n) * smoothstep(178, 160, far) : 0;
    if (on > 0) {
      const a = beside(way), rough = M.at(x / 17, n / 17) + 0.5 * M.at(x / 7, n / 7), wall = a < 0 ? Math.min(Math.max(top, high), beds(high + 1.35 * Math.max(0, -a - 5.4), 0.9 * smoothstep(6, 14, -a)) + 1.7 * rough * smoothstep(7, 18, -a)) : Math.max(Math.min(bed, high), beds(high - 1.25 * Math.max(0, a - 5.2), 0.8 * smoothstep(8, 20, a)) + 1.4 * rough * smoothstep(8, 20, a));
      h = lerp(h, a < 0 ? wall : Math.min(lerp(wall, Math.min(h, wall), smoothstep(45, 75, far)), lerp(1e3, bed + 2 + 0.5 * rough, smoothstep(foot + 14, foot, r.far))), on);
    }
    // the plain: tables of rock, and the road lies on it as it comes
    for (const [ix, iN, long, broad, tall] of n > 1200 ? TABLES : []) { const u = (n - iN) / long, v = (x - ix) / broad, q = u * u + v * v; if (q < 4.5) { const d = Math.sqrt(q) + 0.13 * M.at(x / 31, n / 31) + 0.12 * N.at(x / 90, n / 90); h += tall * (0.28 * smoothstep(1.75, 1.0, d) + 0.42 * smoothstep(1.03, 0.90, d) + 0.30 * smoothstep(0.84, 0.72, d)); } }
    for (const [ix, iN, long, broad, tall] of ISLES) { const u = (n - iN) / long, v = (x - ix) / broad, q = Math.sqrt(Math.sqrt(u * u * u * u + v * v * v * v)) + 0.05 * M.at(x / 22, n / 22); if (q < 1.45) h = Math.max(h, high) + tall * (0.24 * smoothstep(1.42, 0.98, q) + 0.46 * smoothstep(1.04, 0.72, q) + 0.30 * smoothstep(0.62, 0.28, q)); }
    { const k = smoothstep(s > CLIMB - 60 && s < RIM ? 9 : 26, 4, far); if (k > 0) h = lerp(h, high + smoothstep(4, 20, far) * (0.35 * M.at(x / 13, n / 13) + 0.5 * N.at(x / 44, n / 44)), k); }
    // behind the pump the first dunes
    if (n > 4620) { const long = Math.sqrt(N.at(x / 170 + 0.6 * M.at(x / 400, n / 400) + 20, n / 420) ** 2 + 0.008), off = Math.max(smoothstep(24, 130, Math.abs(x + 20)), smoothstep(5120, 5320, n)); h += off * smoothstep(4620, 4960, n) * (3 + (17 + 20 * smoothstep(5260, 5560, n)) * (1 - saturate(long * 1.5)) ** 2); }
    if (n < 90) h = lerp(h, KEY, smoothstep(90, 40, n) * smoothstep(60, 20, Math.abs(x)) * (n < 60 ? smoothstep(6.5, 12, far) : 1)); // the quay, and the ramp out of the ship
    // the sea behind us, and a flat shore; a mole of stones shelters the boats
    if (n < 220) { const water = sea(x, n, far); if (water > 0) h = lerp(h, SEA - 0.4, water); if (n < 6 && n > MOLE[1] - 12) h = Math.max(h, lerp(-3, MOLE[2], smoothstep(8.5, 3, Math.abs(x - MOLE[0]) + 1.2 * M.at(x / 3, n / 3)) * smoothstep(MOLE[1] - 8, MOLE[1], n))); }
    return h;
  };
}
/** 1 in the sea, 0 on land: it begins at the quay, and to both sides of it at a flat shore */
const sea = (x: number, n: number, far: number): number => Math.max(smoothstep(-6, -6.6, n) * (far > 9 ? 1 : 0), smoothstep(60, -40, n - 0.1 * Math.abs(x) + 26 * edge.at(x / 130, 1.1)) * smoothstep(34, 60, Math.abs(x)));
const wet = (x: number, z: number): number => {
  const n = -z; if (n < 220) { const w = sea(x, n, ground().read(x, z).far); if (w > 0.5 && !(n > MOLE[1] - 7 && Math.abs(x - MOLE[0]) < 6)) return w > 0.93 ? 1 : 0.9; } if (n < 90 || n > 3300) return 0;
  { const [ix, iN, long, broad] = ISLES[0]; if (Math.abs((n - iN) / long) < 1.35 && Math.abs((x - ix) / broad) < 1.35) return 0; }
  const r = river().read(x, z); if (r.far > 40) return 0; const at = river().s(x, n), q = Math.abs(beside(r) - stream(at)) / broad(at); return q < 1 ? 0.87 : 0.72 * smoothstep(2.2, 1, q);
};
const tufts = (x: number, z: number): number => { const n = -z, { far } = ground().read(x, z), r = river().read(x, z); return n < 150 ? 0 : saturate(0.8 * smoothstep(0.05, 0.4, edge.at(x / 9 + 50, z / 9)) * smoothstep(8, 16, far) * Math.max(smoothstep(r.more[0]! + 4, r.more[0]! - 6, r.far), 0.7 * smoothstep(150, 190, r.far))); };

/** the rough way behind each rock: stones and humps, but shorter */
const LANES: { from: number; to: number; points: readonly Point[]; /** how high its humps are, metres */ humps: number }[] = [{ from: 1752, to: 2176, points: [[108, -1655, 260], [107, -1748, 260]], humps: 0.13 }, { from: 4346, to: 4985, points: [[-72, -3990, 300], [-78, -4190, 300]], humps: 0.27 }];
const forks = (): Fork[] => LANES.map(({ from, to, points, humps }) => ({ from, to, half: 3.1, lane: (road: RoadData) => { const lane = paced(through(road, from + RUN_UP, to + RUN_UP, points, 1, 62, 120)), up = new Float32Array(lane.count); for (let q = 0; q < lane.count; q++) up[q] = humps * smoothstep(60, 95, q) * smoothstep(50, 90, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 23)) * (0.7 + 0.6 * edge.at(q / 31, from)); return { ...lane, up }; } }));

const ROCKS = [one('boulder_ochre_04', 1.1, 1.5, 0.12), one('boulder_ochre_01', 0.55, 0.53, 0.25), one('boulder_ochre_03', 0.28, 0.3, 0.3)], BUSH = [sp('thorn_scrub_01', 2, 0.6, 1.2, 0, 0.69, 0.04), sp('terra_grass_02', 1.4, 0.8, 1.5, 0, 0.42, 0.04), sp('thorn_scrub_02', 1, 0.7, 1.3, 0, 0.98, 0.06)];
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const m = new Mason(k), { rng, out, zones, at, half, ground: g, L } = k, { stand, free } = setter(k);
  ship(m, { x: 0, n: -8, yaw: Math.PI, up: KEY });
  // the harbour: a quay of concrete, boats behind the mole, nets and boxes, a shed
  for (const e of [-1, 1]) { m.put(e * 36.5, -6.4, 0, 49, 4.6, 1.3, { stuff: 'concrete', tone: 0.55, up: KEY - 4.4, level: true, solid: false }); for (let q = 14; q < 60; q += 9) m.put(e * q, -5.2, 0, 0.45, 0.6, 0.45, { shape: 'round', stuff: 'steel', tone: 0.1, solid: false }); }
  for (const [x, n, yaw, long, tone] of [[-27, -26, 1.45, 9, 0.12], [-46, -38, 0.3, 11, 0.6], [-34, -62, 2.6, 8, 0.4], [-50, -88, 0.1, 12, 0.05], [28, -34, -1.3, 10, 0.4], [66, -70, 0.9, 13, 0.6], [150, -190, 2.2, 14, 0.12], [-190, -260, 0.6, 15, 0.92]] as const) boat(m, x, n, yaw, long, tone, SEA);
  for (const [x, n, turn, tone] of [[-30, 12, 0.1, 0.1], [-36.5, 12.4, 0.1, 0.45], [-33, 19, 1.6, 0.8], [27, 16, -0.1, 0.3], [27.4, 9.6, 0, 0.95]] as const) m.put(x, n, turn, 2.5, 2.6, 6, { stuff: 'crate', tone }); m.house(-44, 34, 0.08, 14, 5, 22, { stuff: 'crate', tone: 0.75, windows: 'doors' }, { shape: 'gable', high: 2.4, stuff: 'crate', tone: 0.7 });
  m.put(MOLE[0], MOLE[1] + 5, 0, 2.6, 5.5, 2.6, { shape: 'round', stuff: 'paint', tone: 0.92, up: MOLE[2] - 0.4, level: true, solid: false }); m.put(MOLE[0], MOLE[1] + 5, 0, 1.4, 1.1, 1.4, { shape: 'round', stuff: 'lamp', tone: 0.1, up: MOLE[2] + 5.1, level: true, solid: false }); m.put(MOLE[0], MOLE[1] + 5, 0, 2.2, 0.9, 2.2, { shape: 'cone', stuff: 'paint', tone: 0.05, up: MOLE[2] + 6.2, level: true, solid: false });
  // the edge of the ledge: whitewashed stones on the straights, and in every bend a low wall that holds. On the other side one scrapes along the rock instead of climbing up it
  const road = k.track.road, bend = (s: number) => { let most = 0; for (let q = -24; q <= 24; q += 6) most = Math.max(most, Math.abs(road.k[k.ix(s + q)]!)); return most > 1 / 170; };
  for (let s = CLIMB + 50; s < RIM - 10; s += 2) { const a = at(s, -(half(s, -1) + 1.45)), b = at(s + 2, -(half(s + 2, -1) + 1.45)); out.segment(a.x, a.z, b.x, b.z, 0.2, Math.max(a.y, b.y) + 1.6, Hit.Rock); }
  for (let s = CLIMB + 60, wall = false; s < RIM - 20; s += wall ? 1.7 : 5) { wall = bend(s); const p = at(s, half(s, 1) + 1.05), q = at(s + 1.7, half(s, 1) + 1.05); m.put(p.x, -p.z, p.psi, 0.42, (wall ? 0.62 : 0.5) + 0.12 * edge.at(s, 3), wall ? 1.62 : 0.8, { stuff: 'plaster', tone: 0.72, solid: false }); if (wall) out.segment(p.x, p.z, q.x, q.z, 0.22, Math.max(p.y, q.y) + 0.75, Hit.Wall); }
  { const p = at(L - 60, 0); pump(m, { x: p.x, n: -p.z, yaw: p.psi, up: g.height(p.x + 17, p.z) }); } for (let q = 6; q < 90; q += 15) k.props.push({ type: 'glow', x: 0, y: KEY + 5.6, z: 8 + q, yaw: 0, s: -q, d: 0, n: 13, seed: 1 });
  // on the high plain one drives through a bridge that the wind has made
  { const S = 3705, p = at(S, 0), c = dcos(p.psi), q = dsin(p.psi); k.props.push({ type: 'rockarch', ...p, y: p.y - 0.6, yaw: p.psi, s: S, d: 0, seed: 1 }); for (const e of [-26, 26]) { out.circle(p.x + c * e, p.z - q * e, 7.6, p.y + 14, Hit.Rock); zones.push({ x: p.x + c * e, z: p.z - q * e, r: 11 }); } }
  // a village of mud where the river has room, and the ruins of two forts high up on the edge
  { const mud = { stuff: 'mud', tone: 0.45, windows: 'small' } as const, S = 1590; for (const [ds, d, wide, high, long] of [[-96, 20, 7, 4.4, 8], [-84, 22, 6, 3.4, 7], [-72, 20, 8, 6.4, 7], [-60, 22, 6, 3.6, 8], [40, -20, 7, 4.2, 9], [52, -22, 7, 6, 7], [66, -20, 6, 3.4, 8]] as const) { const p = at(S + ds, d), r = river().read(p.x, p.z); if (r.far > r.more[0]! + 1) continue; m.put(p.x, -p.z, p.psi + 0.1, wide, high, long, mud); m.put(p.x, -p.z, p.psi + 0.1, wide + 0.3, 0.45, long + 0.3, { ...mud, windows: 'none', tone: 0.3, up: high, solid: false }); if (wide > 6) stall(m, p.x - Math.sign(d) * dcos(p.psi) * 6.4, -p.z - Math.sign(d) * dsin(p.psi) * 6.4, p.psi - Math.sign(d) * Math.PI / 2, rng); }
    for (const [X, n, size] of [[255, 1180, 1], [215, 2560, 1.1]] as const) { for (const [a, b, wide, high] of [[0, 0, 8, 17], [13, 4, 6, 11], [-11, 6, 6, 9], [4, 15, 7, 13]] as const) m.put(X + a * size, n + b * size, 0.3, wide * size, high * size, wide * size, { ...mud, solid: false }); m.wall([[X - 16 * size, n - 4], [X + 18 * size, n - 2]], 6 * size, 1.4, { stuff: 'mud', tone: 0.4, solid: false }); } }
  // behind the quay: huts, boats pulled up on the sand, palms, and everybody who has nothing better to do
  for (const [x, n, yaw] of [[-34, 84, 0.2], [-47, 102, -0.3], [-31, 122, 0.1], [36, 84, 0.3], [50, 106, -0.2], [34, 132, 0.2]] as const) { m.put(x, n, yaw, 6.5, 3.2, 7.5, { stuff: 'mud', tone: 0.7, windows: 'small' }); m.put(x, n, yaw, 6.9, 0.4, 7.9, { stuff: 'mud', tone: 0.5, up: 3.2, solid: false }); } for (const [x, n, yaw, tone] of [[-24, 58, 0.6, 0.15], [27, 42, -0.7, 0.62]] as const) boat(m, x, n, yaw, 8, tone, g.height(x, -n) + 0.35);
  for (let t = 0; t < 13; t++) { const e = t % 2 ? 1 : -1; palm(m, e * rng.range(19, 62), rng.range(62, 210), rng.range(6, 11), rng); } for (const e of [-1, 1]) { const path: number[] = []; for (let q = 30; q <= 62; q += 2) { const p = at(q, e * 9.5); path.push(p.x, p.y, p.z); } const p = at(46, e * 9.5); k.props.push({ type: 'crowd', ...p, yaw: p.psi + e * Math.PI / 2, s: 46, d: e * 9.5, path, n: 26, seed: rng.int(0, 65535) }); k.take(28, 64, e); }
  // palms by the water, gums where it is drier
  for (let t = 0, many = 0; t < 220 && many < 46; t++) { const s = rng.range(560, 2300), p = river().line, i = Math.round(s) + RUN_UP, e = (rng.chance(0.5) ? 1 : -1) * rng.range(7, 17) + stream(s), x = p.x[i]! + dcos(p.psi[i]!) * e, z = p.z[i]! - dsin(p.psi[i]!) * e; if (k.clearOf(x, z) < 7 || k.onBranch(x, z, 6) || edge.at(x / 40 + 9, z / 40) > 0.12) continue; palm(m, x, -z, rng.range(5.5, 10.5), rng); many++; } m.done();
  // stones that have come down lie at the foot of the walls, never on the track; bushes, and a few gums by the water; on the plain only what the wind has left
  const put = (x: number, n: number) => { if (!free(x, n, 1.2)) return; if (rng.chance(0.12)) stand(ROCKS[0]!, x, n, rng.range(0.5, 1.1), true); else if (rng.chance(0.4)) stand(ROCKS[rng.chance(0.5) ? 1 : 2]!, x, n, rng.range(0.6, 1.3), false); else stand(rng.weighted(BUSH, q => q.weight), x, n, rng.range(0.7, 1.3), false); };
  for (let t = 0; t < 700; t++) { const s = rng.range(480, CLIMB + 60), p = at(s, (rng.chance(0.5) ? 1 : -1) * rng.range(11, 44)), near = river().read(p.x, p.z); if (near.far < near.more[0]! - 1) put(p.x, -p.z); }
  for (let t = 0; t < 520; t++) { const s = rng.range(RIM + 40, L - 90), p = at(s, (rng.chance(0.5) ? 1 : -1) * rng.range(13, 90)); if (edge.at(p.x / 60, p.z / 60) > -0.1 && river().read(p.x, p.z).far > 170) put(p.x, -p.z); }
  for (let t = 0; t < 150; t++) { const s = rng.range(420, 4100), p = river().line, i = Math.round(s) + RUN_UP, e = (rng.chance(0.5) ? 1 : -1) * rng.range(8, 19) + stream(s), x = p.x[i]! + dcos(p.psi[i]!) * e, z = p.z[i]! - dsin(p.psi[i]!) * e, y = g.height(x, z); if (k.clearOf(x, z) < 8 || k.onBranch(x, z, 6) || edge.at(x / 40 + 9, z / 40) < 0.05) continue; const tree = rng.chance(0.6) ? YOUNG_GUM : GUM, size = rng.range(0.6, 0.95); out.add(tree, x, y - 0.1, z, rng.next() * 6.2832, size, 0, 0, rng.next()); out.circle(x, z, tree.radius * size, y + 5, 3 as 2); zones.push({ x, z, r: 2 }); }
}

export const gorge: Later = {
  params: { ...country({ onward: 0.96, half: [3.7, 3.7], grip: 6.8, topSpeed: 50, relief: 80, stones: 0, rough: 0.5, wild: 0.6, cutSlope: 1.3, fillSlope: 0.9, kmh: [110, 110] }) },
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS }, kinds: [GUM.kind, YOUNG_GUM.kind],
  roads: [{ id: 'gorge-1', name: 'The Gorge', look: 'gorge_morning', seed: 44, length: LONG, difficulty: 0.4 }],
  looks: ['gorge_morning'], names: [['The'], ['Gorge']], gap: ' ', sheer: 'exact', sea: SEA, land, wood: () => 0,
  drawn: { route: () => ground().route, half: () => 3.7, crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => [[0, 'The harbour'], [480, 'The gorge'], [CLIMB, 'The ledge'], [RIM, 'The high plain']], track: () => false, park: () => false },
  open: { plan: { earth: Surface.Dirt, damp: 0 }, forks, firm: Surface.Dirt, wide: s => { if (s < 60) return [6, 6]; const open = s < 420 || s > RIM + 260 ? 40 : BAND, ledge = smoothstep(CLIMB - 40, CLIMB + 90, s) * smoothstep(RIM + 60, RIM - 60, s); return [lerp(open, 5.4, ledge), lerp(open, 5.2, ledge)]; }, soft: () => 0, wet, tufts, jumps: () => [] },
  dress,
};
