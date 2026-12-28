import { Hit, Surface, type RoadData, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import { Noise2 } from '../../shared/noise.ts';
import { paced, through } from '../circuit.ts';
import { dcos } from '../dmath.ts';
import { sp } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { RUN_UP } from '../route.ts';
import { across, aslant, country, drift, field, one, setter, trail } from './open.ts';
import { KOPJES } from './safari.ts';

/**
 * Dust Run, 6: The Big Nothing. Seven kilometres over a salt lake, flat out, 160 metres of room on each side.
 * It begins on the shore at which the dunes end, and it ends before a wall of sand. Nowhere more than ten seconds with nothing to do or to look at: poles, ridges, brine, a ship, a mirror, islands.
 * Everything but the track is written down as metres beside the track, so that it stays where it belongs when a bend is moved.
 */
const LONG = 7251, BAND = 160;
/** long sweeping bends that one takes flat out and never lets go of; in the middle a straight, for the van and the mirror */
const way = trail([[0, -3500, 0], [120, -2960, 540], [-150, -2340, 520], [130, -1720, 520], [-110, -1120, 560], [-40, 100, 1400], [-90, 700, 560], [190, 1190, 480], [190, 1640, 480], [-80, 2130, 520], [140, 2720, 520], [0, 3200, 560], [0, 3500, 0]], LONG);
/** the short way: straight on through a field of ridges, where the lake has torn and pushed itself up; the track goes round it. Where they part and meet */
const PARTED = [590, 2220] as const, straight = (n: number): number => lerp(way().at(PARTED[0]), way().at(PARTED[1]), (n - PARTED[0]) / (PARTED[1] - PARTED[0]));
/** 1 on the short way and for so many metres beside it */
const onShort = (x: number, n: number, wide: number): number => (n > PARTED[0] && n < PARTED[1] ? smoothstep(wide * 1.3, wide, Math.abs(x - straight(n))) : 0);
/** metres to the right of the track */
const beside = (x: number, n: number) => x - way().at(n);

/** ridges where plates of salt have pushed against each other, right across: n, how high, how far they lean */
const RIDGES: [n: number, high: number, skew: number][] = [[-2650, 0.5, 0.1], [-2030, 0.5, -0.1], [-1420, 0.55, 0.12], [-1350, 0.4, 0.2], [1890, 0.55, -0.12], [1960, 0.4, -0.2], [2425, 0.5, 0.1]];
/** ridges high enough that the track itself flies over them, and the edge of the shore: n, how hard */
const JUMPS: [n: number, size: number][] = [[-3322, 1.3], [-2030, 1.2], [-1420, 1.2], [1890, 1.3], [2960, 1.2]];
/** brine, a hand deep, with the sky in it: metres beside the track, n, half its length, half its width */
const BRINE: [off: number, n: number, long: number, wide: number][] = [[-62, -1130, 105, 38], [58, -930, 120, 40], [-46, -735, 60, 24], [-50, 2200, 90, 32], [66, 2400, 120, 44], [-70, 2590, 90, 40]];
/** where the crust has broken, brown and soft underneath: a car ploughs in it */
const BROKEN: [off: number, n: number, long: number, wide: number][] = [[34, -560, 55, 24], [-40, -440, 60, 28], [30, -300, 50, 20], [-34, 1010, 60, 22], [44, 1480, 70, 26], [-36, 1640, 60, 24], [34, 2050, 50, 20], [26, 2740, 45, 16], [-40, 2860, 50, 20]];
/** stones that somebody has carried out here, or the ice: seen from far away */
const STONES: [off: number, n: number, many: number, spread: number][] = [[-24, -2050, 4, 6], [40, -1720, 5, 8], [16, -640, 4, 6], [-26, -240, 5, 8], [24, 1080, 4, 6], [-22, 1420, 5, 8], [22, 2140, 4, 6], [-20, 2480, 4, 6], [-34, 690, 5, 7], [26, 3110, 5, 8]];
/** islands of rock: metres beside the track, n, radius, how high */
const ISLES: [off: number, n: number, r: number, high: number][] = [[118, -2230, 46, 7], [-60, -2760, 34, 5], [-138, 1200, 50, 9], [-120, 1520, 44, 8], [72, 1410, 40, 6], [-56, 2290, 36, 6], [60, 2345, 32, 5], [-150, 480, 52, 9], [128, 3020, 40, 5]];
const SHIP = [44, 70, 0.7] as const;
/** a sheet of water as thin as paper: here one drives through the sky */
const MIRROR = [230, 960] as const;
const POLES = { from: -2960, to: -1700, every: 42 };

const edge = new Noise2(0x3a17), LEVEL = 20;
/** the short way for the wheels: nearly straight, and a hump at every ridge */
function short(road: RoadData) {
  const lane = paced(through(road, way().s(PARTED[0]) + RUN_UP, way().s(PARTED[1]) + RUN_UP, [], 1, 110, 480)), up = new Float32Array(lane.count);
  for (let q = 0; q < lane.count; q++) up[q] = 0.5 * smoothstep(110, 170, q) * smoothstep(100, 160, lane.count - q) * (0.5 - 0.5 * dcos(q * 6.2832 / 47)) * (0.7 + 0.6 * edge.at(q / 61, 5.5)); return { ...lane, up };
}
const shoreAt = (x: number) => -3290 + 26 * edge.at(x / 120, 4.4), farShore = (x: number) => 3080 + 40 * edge.at(x / 150, 8.1);
const brine = (x: number, z: number) => drift(BRINE, edge, beside(x, -z), z);

function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  const dunes = (x: number, n: number, tall: number) => tall * (1 - saturate(Math.sqrt(N.at(x / 210 + 0.5 * M.at(x / 400, n / 400), n / 320) ** 2 + 0.008) * 1.7)) + 1.2 * N.at(x / 70, n / 55);
  return (x, z) => {
    const n = -z, d = beside(x, n), side = Math.abs(d); let h = LEVEL + 0.05 * N.at(x / 40, n / 40) * (1 - brine(x, z));
    // the last dunes, and the bank from which one jumps down onto the white
    const s = shoreAt(x) - n; if (s > -30) h += 2.6 * smoothstep(-16, 12, s) + smoothstep(10, 160, s) * (3 + dunes(x, n, 7) * smoothstep(20, 90, side) + 6 * smoothstep(70, 200, side));
    // and where the lake ends the sand creeps out onto it
    const f = n - farShore(x); if (f > -260) h += 0.7 * smoothstep(-260, 0, f) * saturate(0.5 + 1.4 * M.at(x / 46, n / 30)) + smoothstep(0, 260, f) * (1.5 + dunes(x, n, 6) * smoothstep(14, 80, side) + 5 * smoothstep(60, 220, side));
    for (const [at, high, skew] of RIDGES) { const t = n - at - (skew - aslant(way(), at)) * d - 7 * N.at(x / 45, at); if (t > -17 && t < 15) h += high * across(t, 17, 15) * (0.75 + 0.5 * M.at(x / 21, at)); }
    { const field = onShort(x, n, 70) * smoothstep(4, 14, Math.abs(x - straight(n))); if (field > 0) h += field * 0.42 * across(((n + 0.24 * x + 9 * N.at(x / 38, n / 60)) % 47 + 47) % 47 - 27, 17, 13) * saturate(0.75 + 0.8 * M.at(x / 24, n / 47)); } // plates pushed up over one another, one row behind the other
    for (const [off, at, r, high] of ISLES) { const q = Math.sqrt((d - off) ** 2 + (n - at) ** 2) / r + 0.16 * M.at(x / 17, n / 17); if (q < 1.3) h += high * smoothstep(1.25, 0.1, q); }
    // all round, days away: the shore of the lake, blue hills
    const far = Math.sqrt(x * x + (n * 0.62) ** 2); if (far > 2300) h += smoothstep(2300, 2800, far) * (5 + dunes(x, n, 16)) + smoothstep(3800, 7000, far) * (150 + 260 * saturate(0.45 + N.fbm(x / 2100 + 7, n / 2100, 3)));
    return h;
  };
}
/** soft: broken crust, sand at both ends, and everything beyond the band, so that one feels where it ends */
const soft = (x: number, z: number): number => { const n = -z, d = beside(x, n); return Math.max(drift(BROKEN, edge, d, z), smoothstep(150, 172, Math.abs(d) + 9 * edge.at(x / 14, n / 14)) * (n > -3250 && n < 3000 ? 1 : 0.4) * (1 - onShort(x, n, 80)), 0.85 * onShort(x, n, 60) * smoothstep(0.30, 0.55, edge.at(x / 19 + 7, n / 30))) * (1 - smoothstep(0.1, 0.5, brine(x, z))); };
const GRASS: [off: number, n: number, r: number][] = [[-40, -3420, 26], [48, -3350, 24], [-80, -3310, 30], [90, -3420, 30], [-60, 3240, 28], [54, 3330, 26]];
const tufts = (x: number, z: number): number => field(GRASS, beside(x, -z), -z, 0.3 * edge.at(x / 11, z / 11)) * smoothstep(-0.1, 0.35, edge.at(x / 3.6 + 50, z / 3.6));
/** how wet it is, 0..1: over 0.75 water stands (carve.ts, SHORE) */
const wet = (x: number, z: number): number => { const n = -z, pool = brine(x, z), sheet = smoothstep(MIRROR[0] - 40, MIRROR[0] + 60, n) * smoothstep(MIRROR[1] + 40, MIRROR[1] - 80, n) * saturate(0.8 + 0.7 * edge.at(x / 60, n / 60)); return pool > 0.5 ? 0.975 : Math.max(0.74 * smoothstep(0, 0.5, pool), 0.735 * sheet); };

const ROCKS = [one('boulder_granite_01', 1.0, 1.25, 0.2), one('boulder_granite_02', 0.7, 0.78, 0.12)], BUSH = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04), sp('terra_grass_02', 2, 0.9, 1.7, 0, 0.42, 0.04)];
function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const { rng, out } = k, { stand, heap, lies, rock, put, posts, free } = setter(k), at = (off: number, n: number) => way().at(n) + off;
  for (const [off, n, many, spread] of STONES) heap(ROCKS, at(off, n), n, many, spread);
  for (const [off, n, r] of GRASS) for (let t = 0; t < r * 5; t++) { const x = at(off, n) + rng.range(-r, r), m = n + rng.range(-r, r); if (tufts(x, -m) > 0.5 && free(x, m, 0)) stand(rng.weighted(BUSH, s => s.weight), x, m, rng.range(0.7, 1.3), false); }
  for (const [off, n, r] of ISLES) for (const [i, u, v, size] of [[1, 0, 0, r / 26], [0, -0.35, 0.4, r / 38], [2, 0.42, -0.38, r / 30]] as const) rock(KOPJES[i]!, at(off, n) + u * r, n + v * r, size, 0.8);
  lies('ship', at(SHIP[0], SHIP[1]), SHIP[1], SHIP[2], 7.5, 2.0, 4.5, { s: way().s(SHIP[1]), d: SHIP[0] });
  // the telegraph went along here once; some of the poles still stand
  for (let n = POLES.from, i = 0; n < POLES.to; n += POLES.every, i++) { if (rng.chance(0.14)) continue; const x = at(-15 - 40 * smoothstep(POLES.to - 260, POLES.to, n), n), p = put('pole', x, n, rng.range(-0.1, 0.1), { n: rng.range(-0.09, 0.09) }); out.circle(x, -n, 0.14, p.y + 6, Hit.Post); }
  const from = way().s(-790); posts(200, 'post', 4, s => s > from - 300 && s < from + 1700 ? -1 : 0);
  // here somebody comes past, on the side where the sun stands; and at the end of it all a wall of sand waits, as high as a mountain
  { const p = k.at(from, 6); k.props.push({ type: 'passer', ...p, yaw: p.psi, s: from, d: 6 }); }
  put('wall', 60, 8900, Math.PI, { y: LEVEL, n: 1700, path: [26000, -9000, 14000] }); // a thin band at the start; at the finish it takes a third of the sky
}

export const salt: Later = {
  params: country({ half: [3.6, 3.6], grip: 6.6, topSpeed: 58, rough: 0.12, wild: 0.03, crests: 0.9, cutSlope: 0.3, fillSlope: 0.3, onward: 0.5, relief: 6, kmh: [180, 180] }),
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: BUSH, fern: [], heath: [], stump: [], log: [], stick: [], rock: ROCKS }, kinds: KOPJES.map(q => q.kind),
  roads: [{ id: 'salt-1', name: 'The Big Nothing', look: 'salt_noon', seed: 61, length: LONG, difficulty: 0.3 }],
  looks: ['salt_noon'], names: [['Big'], ['Nothing']], gap: ' ',
  sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => way().route, half: () => 3.6, crests: () => [], splits: () => [1, 2, 3].map(q => Math.round(LONG * q / 4)), names: () => [[0, 'The Big Nothing']], track: () => false, park: () => false },
  open: { plan: { earth: Surface.Dirt }, forks: () => [{ from: way().s(PARTED[0]), to: way().s(PARTED[1]), half: 3.4, lane: short }], firm: Surface.Dirt, wide: () => [BAND, BAND], soft, tufts, wet, jumps: () => JUMPS.map(([n, size]) => [way().s(n), size]) },
  dress,
};
