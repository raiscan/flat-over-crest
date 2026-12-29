import { factsOf } from '../shared/places.ts';
import { dcos, dsin, datan2 } from './dmath.ts';
import { Hit, type Ground, type GroundHit, type PropPlacement, type StageData, type StageSpec } from '../contracts.ts';
import { Rng } from '../shared/rng.ts';
import { clamp, saturate } from '../shared/mathx.ts';
import type { Carver } from './carve.ts';
import { findBends, type Bend } from './notes.ts';
import type { Land } from './land.ts';
import { widest, type Track } from './profile.ts';
import { LATER, PLACE, type Later } from './places.ts';
import { RUN_UP } from './route.ts';
import { CLIFFS, SPECIES, WALL_KINDS } from './species.ts';
import type { Collector, Zone } from './scatter.ts';
import type { Yards } from './yard.ts';

export interface Dressing { kit: Kit; welcome?: () => void; props: PropPlacement[]; /** circles in which nothing grows */ zones: Zone[]; /** circles that are cleared when everything has grown */ late: Zone[]; cameras: StageData['cameras']; splits: number[]; bridges: number[]; /** where there is gravel instead of grass */ yards: Yards; shut?: StageData['shut'] }

/** the tools a place gets to put its own things beside the road; `d` and `side` positive = right */
export interface Kit {
  spec: StageSpec; track: Track; land: Land; ground: Ground; carver: Carver; /** length of the road */ L: number; /** a die of the place's own: throwing it changes nothing else */ rng: Rng;
  props: PropPlacement[]; /** gravel round houses and along streets (yard.ts) */ yards: Yards; /** circles that stay free of trees, bushes and stones */ zones: Zone[]; /** trees and stones, and everything that is solid: out.circle(x, z, radius, top, Hit.X), out.segment(x0, z0, x1, z1, half thickness, top, Hit.X) */ out: Collector; bends: Bend[];
  /** a circuit: what shuts its longer way in a heat */ shut?: StageData['shut'];
  /** On a circuit, signs to move only after the trees have grown. In the order of the crosses that cover them in a heat. */
  backBoards?: PropPlacement[];
  /** half the width of the road there, at its widest within a few metres */ half(s: number, side: number): number;
  /** the ground d metres to the right of the centre line, and the road's heading */ at(s: number, d: number): { x: number; y: number; z: number; psi: number };
  /** index into the arrays of the road */ ix(s: number): number;
  /** puts a thing down and keeps `clear` metres round it free */ add(type: string, s: number, d: number, yaw: number, extra?: Partial<PropPlacement>, clear?: number): PropPlacement;
  /** a line beside the road, x y z triples */ run(s0: number, s1: number, d: (s: number) => number, step?: number): number[]; clearRun(path: number[], r: number): void; solidRun(path: number[], thick: number, tall: number, kind: number): void;
  /** stretches of roadside that nobody has taken yet */ free(s0: number, s1: number, side: number): boolean; take(s0: number, s1: number, side: number): void;
  /** metres from the edge of the nearest piece of road, whichever that is */ clearOf(x: number, z: number): number; /** 0 dry .. 1 deep */ wetAt(x: number, z: number): number; onBranch(x: number, z: number, r: number): boolean;
  /** level enough for four wheels? */ level(x: number, z: number, psi: number, lean?: number): boolean;
}

/**
 * Everything people brought to the stage. `yaw` is a heading like the car's: the front of the thing looks along it.
 * People only stand on the inside of corners or up on a bank, behind tape, well back from the road.
 */
export function dress(c: Carver, ground: Ground, out: Collector): Dressing {
  const { plan } = c, { spec, track, land } = plan, road = track.road, L = road.length, rng = new Rng(spec.seed, 3131), props: PropPlacement[] = [], yards: Yards = { round: [], along: [] }, zones: Zone[] = [], cameras: StageData['cameras'] = [];
  const hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 }, bends = findBends(road), P = PLACE[spec.place], place = P.like, later = LATER[spec.place as keyof typeof LATER] as Later | undefined;
  const ix = (s: number) => clamp(Math.round(s) + RUN_UP, 0, road.count - 1), wideL = widest(road.halfL), wideR = widest(road.halfR), half = (s: number, side: number) => { const i = ix(s); return side < 0 ? wideL[i] : wideR[i]; };
  const at = (s: number, d: number) => { const q = clamp(s + RUN_UP, 0, road.count - 1.001), i = q | 0, f = q - i, psi = road.psi[i] + (road.psi[i + 1] - road.psi[i]) * f, x = road.x[i] + (road.x[i + 1] - road.x[i]) * f + dcos(psi) * d, z = road.z[i] + (road.z[i + 1] - road.z[i]) * f - dsin(psi) * d; return { x, y: ground.height(x, z), z, psi }; };
  const wetAt = (x: number, z: number) => { ground.sample(x, z, hit); return hit.wet; };
  /** metres from the nearest road edge: a place beside one bend can be on the road of the next */
  const clearOf = (x: number, z: number) => { ground.sample(x, z, hit); return Math.abs(hit.d) - half(hit.s, hit.d < 0 ? -1 : 1); };
  const onBranch = (x: number, z: number, r: number) => plan.branches.some(b => { for (let i = 0; i < b.count; i += 2) if ((b.x[i] - x) ** 2 + (b.z[i] - z) ** 2 < (b.half + r) ** 2) return true; return false; });
  const add = (type: string, s: number, d: number, yaw: number, extra: Partial<PropPlacement> = {}, clear = 1.5) => { const p = at(s, d), q: PropPlacement = { type, x: p.x, y: p.y, z: p.z, yaw, s, d, seed: rng.int(0, 65535), ...extra }; props.push(q); if (clear > 0) zones.push({ x: p.x, z: p.z, r: clear }); return q; };
  const run = (s0: number, s1: number, d: (s: number) => number, step = 2): number[] => { const path: number[] = []; for (let s = s0; s <= s1 + 0.01; s += step) { const p = at(s, d(s)); path.push(p.x, p.y, p.z); } return path; };
  const clearRun = (path: number[], r: number) => { for (let i = 0; i < path.length; i += 3) zones.push({ x: path[i], z: path[i + 2], r }); };
  const solidRun = (path: number[], thick: number, tall: number, kind: number) => { for (let i = 0; i + 5 < path.length; i += 3) out.segment(path[i], path[i + 2], path[i + 3], path[i + 5], thick, Math.max(path[i + 1], path[i + 4]) + tall, kind as 2); };
  /**
   * A parapet along points two metres apart. It is handed on in short pieces, some of them turned about, so that the same stones do not come back every two metres;
   * where it stops it steps down into the ground and a few boulders lie against it. What the car can hit is not decided here.
   */
  const parapet = (path: number[], s0: number, side: number, off: number, seed: number) => {
    const damp = (s: number) => [1, 2.5, 4].some(o => { const p = at(s, side * (half(s, side) + off + o)); ground.sample(p.x, p.z, hit); return hit.wet > 0.3 && p.y > road.y[ix(s)] + 0.1; }); // where a stream comes down the bank the end keeps its height and hides it
    const pick = new Rng(seed, 6), last = path.length / 3 - 2, small = SPECIES[spec.place].rock.reduce((a, b) => b.radius < a.radius ? b : a);
    for (let i = 0; i <= last;) {
      const end = i === 0 || i === last, n = end ? 1 : Math.min(last - i, pick.int(1, 3)), points: number[][] = []; for (let q = i; q <= i + n; q++) points.push([path[q * 3], path[q * 3 + 1] - (end && !damp(s0 + q * 2) ? 0.34 : 0), path[q * 3 + 2]]);
      if (pick.chance(0.5)) points.reverse();
      const m = points[n >> 1], s = s0 + (i + n / 2) * 2; props.push({ type: 'parapet', x: m[0], y: m[1], z: m[2], yaw: at(s, 0).psi, s, d: side * (half(s, side) + off), path: points.flat(), seed: pick.int(0, 65535) }); i += n;
    }
    for (const [s, dir] of [[s0, -1], [s0 + (last + 1) * 2, 1]]) for (let q = 0; q < 2; q++) { const S = s + dir * (0.12 + q * 0.4), p = at(S, side * (Math.max(half(s, side), half(S, side)) + off + pick.range(0.26, 0.46))); out.add(small, p.x, p.y - 0.1, p.z, pick.next() * 6.28, pick.range(0.26, 0.4) / small.radius, (pick.next() - 0.5) * 0.4, (pick.next() - 0.5) * 0.4, pick.next()); }
  };
  const used: { s0: number; s1: number; side: number }[] = []; // stretches of roadside that are taken
  const free = (s0: number, s1: number, side: number) => used.every(u => u.side !== side || s1 < u.s0 || s0 > u.s1), take = (s0: number, s1: number, side: number) => used.push({ s0, s1, side });
  for (const b of plan.branches) { take(b.s - 10, b.s + (b.to === undefined ? 10 : 34), b.side); if (b.to !== undefined) take(b.to - 34, b.to + 10, b.cross?.back ?? b.side); if (b.cross) for (const side of [-1, 1]) take(b.cross.s - 40, b.cross.s + 40, side); } for (const l of plan.laybys) take(l.s - l.len - 6, l.s + l.len + 6, l.side);

  /** is the ground level enough for four wheels? */
  const level = (x: number, z: number, psi: number, lean = 0.14) => { const fx = -dsin(psi), fz = -dcos(psi), rx = dcos(psi), rz = -dsin(psi), g = (a: number, b: number) => ground.height(x + fx * a + rx * b, z + fz * a + rz * b), a = g(1.5, -0.85), b = g(1.5, 0.85), e = g(-1.5, -0.85), f = g(-1.5, 0.85); return Math.abs(a - b) < 1.7 * lean && Math.abs(e - f) < 1.7 * lean && Math.abs((a + b - e - f) / 2) < 3 * 0.17 && Math.abs(a - b - e + f) < 0.22; };
  const park = (s: number, side: number, d: number, yaw: number, n: number) => { for (const more of [0, -0.5, 0.6, 1.2]) { const p = at(s, side * (d + more)); if (!level(p.x, p.z, yaw)) continue; const v = add('parked', s, side * (d + more), yaw, { n }, 4); out.circle(v.x, v.z, 1.3, v.y + 2, Hit.Building); return true; } return false; };

  const kit: Kit = { spec, track, land, ground, carver: c, L, rng: new Rng(spec.seed, 7373), props, yards, zones, out, bends, half, at, ix, add, run, clearRun, solidRun, free, take, clearOf, wetAt, onBranch, level };

  // ---------------------------------------------------------------- start, finish, splits
  for (const [type, s] of (later?.drawn && !later.open && !later.drawn.leads ? [['finish', L]] : [['start', 0], ['finish', L]]) as [string, number][]) { // one lap begins and ends under the same arch
    const p = at(s, 0); props.push({ type, x: p.x, y: road.y[ix(s)], z: p.z, yaw: p.psi, s, d: 0, n: Math.round((half(s, -1) + half(s, 1)) * 10) / 10 });
    for (const side of [-1, 1]) { const q = at(s, side * (half(s, side) + 1.1)); out.circle(q.x, q.z, 0.22, q.y + 4, Hit.Post); zones.push({ x: q.x, z: q.z, r: 2.5 }); take(s - 6, s + 6, side); }
  }
  const splits = later?.drawn ? later.drawn.splits() : L > 2900 ? [Math.round(L / 3), Math.round((2 * L) / 3)] : [Math.round(L / 2)];
  for (const s of splits) { const side = free(s - 3, s + 3, 1) ? 1 : -1; add('split', s, side * (half(s, side) + 1.9), at(s, 0).psi + Math.PI, {}, 2.2); take(s - 4, s + 4, side); }
  // start control: tent, vans, flags
  const s0 = -34; for (const side of [-1, 1]) { add('flags', -8, side * (half(-8, side) + 2.4), at(-8, 0).psi, { n: 3 }); add('flags', L - 12, side * (half(L - 12, side) + 2.4), at(L - 12, 0).psi, { n: 3 }); }
  const calm = c.calm;
  { const e = half(s0, calm); const p = add('tent', s0 + 14, calm * (e + 6), at(s0, 0).psi + calm * Math.PI / 2, {}, 5); out.circle(p.x, p.z, 1.9, p.y + 2.4, Hit.Building);
    for (let q = 0; q < 3; q++) park(s0 - 4 - q * 9, calm, e + 4.6 + rng.range(0, 0.8), at(s0 - 4 - q * 9, 0).psi + rng.range(-0.08, 0.08), q);
    take(s0 - 30, s0 + 24, calm); }

  // ---------------------------------------------------------------- bridges over the streams
  for (const b of plan.burns) {
    if (b.ford !== undefined) { for (const side of [-1, 1]) take(b.s - 9, b.s + 9, side); continue; }
    const p = at(b.s, 0), wL = half(b.s, -1), wR = half(b.s, 1), mid = (wR - wL) / 2, q = at(b.s, mid);
    if (Math.abs(road.grade[ix(b.s)]) > 0.028) { // a level slab cannot carry a road that climbs: an arch under it, and a low wall on each side that climbs along
      for (const side of [-1, 1]) {
        const path: number[] = []; for (let s = b.s - 7; s <= b.s + 7; s += 2) { const o = half(s, side) + 0.65, e = at(s, side * o), i = ix(s); path.push(e.x, road.y[i] + road.bank[i] * side * o - 0.12, e.z); }
        parapet(path, b.s - 7, side, 0.65, rng.int(0, 65535)); solidRun(path, 0.24, 0.85, Hit.Wall); take(b.s - 8, b.s + 8, side);
      }
      continue;
    }
    let deck = road.y[ix(b.s)] - 0.1; // no corner of the slab may stand out of the road
    for (let a = -4; a <= 4; a += 0.8) for (let d = -wL; d <= wR; d += 0.7) deck = Math.min(deck, at(b.s + a, d).y - 0.05);
    props.push({ type: 'bridge', x: q.x, y: deck, z: q.z, yaw: p.psi, s: b.s, d: mid, n: Math.round((wL + wR + 1.3) * 100) / 100, seed: rng.int(0, 65535) });
    for (const side of [-1, 1]) { const a = at(b.s - 4.05, side * ((wL + wR) / 2 + 0.65) + mid), e = at(b.s + 4.05, side * ((wL + wR) / 2 + 0.65) + mid); out.segment(a.x, a.z, e.x, e.z, 0.24, road.y[ix(b.s)] + 0.8, Hit.Wall); take(b.s - 7, b.s + 7, side); }
  }

  later?.dress?.(kit, 'first');

  // ---------------------------------------------------------------- side tracks: tape across, a marshal, sometimes a van or a timber stack
  for (const b of plan.branches) if (b.to === undefined) {
    const q = 7, nx = dcos(b.psi[q]), nz = -dsin(b.psi[q]), path: number[] = []; for (const o of [-2.6, -0.9, 0.9, 2.6]) { const x = b.x[q] + nx * o, z = b.z[q] + nz * o; path.push(x, ground.height(x, z), z); }
    props.push({ type: 'tape', x: b.x[q], y: b.y[q], z: b.z[q], yaw: b.psi[q], s: b.s, d: b.side * (half(b.s, b.side) + 6), path, seed: rng.int(0, 65535) });
    const m = 10, x = b.x[m] + nx * 0.6, z = b.z[m] + nz * 0.6; props.push({ type: 'marshal', x, y: ground.height(x, z), z, yaw: b.psi[m] + Math.PI, s: b.s, d: b.side * (half(b.s, b.side) + 9), seed: rng.int(0, 65535) });
    if (rng.chance(0.6)) { const k = 24, X = b.x[k], Z = b.z[k]; if (level(X, Z, b.psi[k], 0.2)) props.push({ type: 'parked', x: X, y: ground.height(X, Z), z: Z, yaw: b.psi[k] + (rng.chance(0.5) ? Math.PI : 0), s: b.s, d: b.side * 28, n: rng.int(0, 3), seed: rng.int(0, 65535) }); }
    const sg = b.s - 9; add('sign', sg, b.side * (half(sg, b.side) + 1.6), at(sg, 0).psi + Math.PI, { n: rng.int(0, 3) }, 1);
  }
  const wood = (place === 'glen' || place === 'jarvi' || place === 'fjell') && P.forest > 0.25; // timber lies only where there are trees
  for (const l of plan.laybys) {
    const w = half(l.s, l.side); let put = false;
    if (wood && rng.chance(0.75)) { const p = at(l.s, l.side * (w + 3.4)); if (clearOf(p.x, p.z) > 2.6) { const len = rng.range(5, 9), q = add('timber', l.s, l.side * (w + 3.4), p.psi, { n: Math.round(len * 10) / 10 }, len * 0.6); const hx = -dsin(p.psi) * len / 2, hz = -dcos(p.psi) * len / 2; out.segment(q.x - hx, q.z - hz, q.x + hx, q.z + hz, 1.25, q.y + 2.2, Hit.Wall); put = true; } }
    if (!put) park(l.s, l.side, w + 2.6, at(l.s, 0).psi, rng.int(0, 3));
  }

  // ---------------------------------------------------------------- slow corners: arrow boards on the outside
  const slow = bends.filter(b => b.s0 > 30 && b.s1 < L + 5 && b.grade <= 3 && b.angle > 0.7);
  const across = plan.branches.find(b => b.cross)?.cross; // there everybody has to see everybody
  for (const b of slow) {
    const outside = b.dir, stood: number[] = [], n = b.grade <= 1 ? 3 : 2; // positive curvature turns left, so the outside is on the right
    for (let q = 0; q < n; q++) {
      // a board is there to be read: beside a cutting or a drop it looks a few metres up and down the bend for ground at the height of the road
      const first = b.s0 + 2 + ((b.apex - b.s0) * (q + 0.35)) / n * 1.15, p0 = at(first, outside * (half(first, outside) + 2.7)); if (clearOf(p0.x, p0.z) < 2 || onBranch(p0.x, p0.z, 1.4) || props.some(o => o.type.startsWith('joker') && Math.hypot(o.x - p0.x, o.z - p0.z) < 5) || across && Math.abs(first - across.s) < 42) continue; let s = first, worst = 1e9;
      for (let k = 0; k <= 30; k++) { const S = first + (k % 2 ? 1 : -1) * Math.ceil(k / 2), p = at(S, outside * (half(S, outside) + 2.7)), score = Math.abs(p.y - road.y[ix(S)] - 0.1) + Math.abs(S - first) * 0.04; if (score < worst && clearOf(p.x, p.z) >= 2 && !onBranch(p.x, p.z, 1.4) && stood.every(o => Math.abs(o - S) > 4.5)) { worst = score; s = S; } }
      const d = outside * (half(s, outside) + 2.7), p = at(s, d), up = p.y - road.y[ix(s)]; if (worst === 1e9 || up < -1.1 || up > 1.3 && stood.length) { rng.int(0, 65535); continue; } // down there nobody would see it, and up on the rock it looks lost
      stood.push(s); const v = add(b.dir > 0 ? 'arrow_L' : 'arrow_R', s, d, at(s, 0).psi + Math.PI + b.dir * 0.12, {}, 1.4); v.y += clamp(-0.1 - up, up > 0.9 ? -0.15 : -0.42, 0.45); out.circle(p.x, p.z, 0.16, p.y + 1.2, Hit.Post);
    }
  }

  // ---------------------------------------------------------------- spectators
  /** something stands here, or too near for a person */
  const occupied = (x: number, z: number) => {
    if (props.some(p => !p.path && (p.x - x) ** 2 + (p.z - z) ** 2 < 4)) return true; const { circles: o, segments: w } = out;
    for (let i = 0; i < o.length; i += 5) if ((o[i] - x) ** 2 + (o[i + 1] - z) ** 2 < (o[i + 2] + 0.8) ** 2) return true;
    for (let i = 0; i < w.length; i += 7) { const ex = w[i + 2] - w[i], ez = w[i + 3] - w[i + 1], t = saturate(((x - w[i]) * ex + (z - w[i + 1]) * ez) / Math.max(1e-6, ex * ex + ez * ez)); if ((w[i] + ex * t - x) ** 2 + (w[i + 1] + ez * t - z) ** 2 < (w[i + 4] + 0.8) ** 2) return true; }
    return false;
  };
  /** people behind a tape, if there is room for them. `last`: everything else is already there */
  const gather = (q: { s: number; side: number; len: number; n: number; back: number; last?: true }): boolean => {
    let { side, back, len } = q, ok = false;
    // tight inside: a long line would run into the road again, so shorten it until it fits
    for (let t = 0; t < 7 && !ok; t++) {
      ok = true; for (let s = q.s - len; s <= q.s + len; s += 3) { const e = half(s, side) + back, p = at(s, side * e), p2 = at(s, side * (e + 1.8)); if (clearOf(p.x, p.z) < Math.min(4.6, back - 0.6) || clearOf(p2.x, p2.z) < 4.6 || hit.wet > 0.8 || Math.abs(p.y - road.y[ix(s)]) > (q.last ? 2.5 : 5) || onBranch(p.x, p.z, 1) || q.last && (occupied(p.x, p.z) || occupied(p2.x, p2.z))) { ok = false; break; } }
      if (!ok) len *= 0.72;
    }
    if (!ok || len < 2.5 || !free(q.s - len - 2, q.s + len + 2, side)) return false;
    const e = (s: number) => side * (half(s, side) + back + 0.4 * c.n1.at(s / 6, 3)), path = run(q.s - len, q.s + len, s => e(s) + side * 1.7), tape = run(q.s - len - 2, q.s + len + 2, s => e(s) + side * 0.2, 4), mid = at(q.s, e(q.s) + side * 1.7);
    props.push({ type: 'crowd', x: mid.x, y: mid.y, z: mid.z, yaw: mid.psi + side * Math.PI / 2, s: q.s, d: e(q.s) + side * 1.7, path, n: Math.max(4, Math.round(q.n * Math.min(1, len / q.len))), seed: rng.int(0, 65535) });
    props.push({ type: 'tape', x: tape[0], y: tape[1], z: tape[2], yaw: mid.psi, s: q.s, d: e(q.s), path: tape, seed: rng.int(0, 65535) }); clearRun(path, 1.6); clearRun(tape, 1.2); take(q.s - len - 3, q.s + len + 3, side);
    add('marshal', q.s - len - 3.5, side * (half(q.s - len - 3.5, side) + back - 0.4), mid.psi + side * Math.PI / 2, {}, 1);
    if (rng.chance(0.65)) add('photographer', q.s + len + 3, side * (half(q.s + len + 3, side) + Math.max(4.6, back - 1)), mid.psi + side * 0.6, {}, 2);
    return true;
  };
  const spots: { s: number; side: number; len: number; n: number; back: number; score: number }[] = [];
  for (const b of bends) if (b.s0 > 40 && b.s1 < L - 10 && b.angle > 0.8 && b.radius < 75) spots.push({ s: b.apex, side: -b.dir, len: clamp((b.s1 - b.s0) * 0.32, 7, 20), n: b.grade === 0 ? 46 : b.grade <= 2 ? 30 : 16, back: b.grade === 0 ? 5 : 6.5, score: (b.grade === 0 ? 5 : 3.2 - b.grade * 0.5) + rng.next() });
  if (!later?.open) for (const j of track.jumps) { const side = c.sideL[ix(j.s)] > c.sideR[ix(j.s)] ? -1 : 1; spots.push({ s: j.s + 7, side, len: 14, n: 34, back: 8, score: 4.5 + rng.next() }); }
  spots.push({ s: L + 14, side: -calm as number, len: 22, n: 50, back: 5.5, score: 9 }, { s: 12, side: -calm, len: 10, n: 16, back: 5.5, score: 8 }); // the arch takes nearly all of their room: this fits only now and then, and who really waits there comes at the end of this function
  spots.sort((a, b) => b.score - a.score); let crowds = 0; const most = Math.round(5 + L / 420);
  for (const q of spots) { if (crowds >= most) break; if (gather(q)) crowds++; }

  // ---------------------------------------------------------------- walls, fences, barriers, parapets
  const line = (type: string, s0: number, s1: number, side: number, off: number, step: number) => {
    const path = run(s0, s1, s => side * (half(s, side) + off + (type === 'wall' ? 0.35 * c.n2.at(s / 24, side) : 0)), step), a = at((s0 + s1) / 2, side * (half((s0 + s1) / 2, side) + off));
    const d = side * (half((s0 + s1) / 2, side) + off), seed = rng.int(0, 65535); if (type === 'parapet') parapet(path, s0, side, off, seed); else props.push({ type, x: a.x, y: a.y, z: a.z, yaw: a.psi, s: (s0 + s1) / 2, d, path, seed }); clearRun(path, type === 'wall' ? 1.1 : 0.8); take(s0 - 1, s1 + 1, side); return path;
  };
  const good = (s0: number, s1: number, side: number, off: number) => { for (let s = s0; s <= s1; s += 4) { const p = at(s, side * (half(s, side) + off)); if (clearOf(p.x, p.z) < off - 0.7 || onBranch(p.x, p.z, 1.2) || wetAt(p.x, p.z) > 0.8 || Math.abs(p.y - road.y[ix(s)]) > 1.5) return false; } return true; };
  if ((place === 'glen' || place === 'jarvi') && !later?.drawn) {
    const want = Math.round(L / (place === 'glen' ? 420 : 700)); let made = 0;
    for (let t = 0; t < 260 && made < want; t++) {
      const len = rng.range(34, 120), a = rng.range(20, L - 140), b = a + len, side = rng.chance(0.5) ? -1 : 1, off = place === 'glen' ? 3.6 : 5; if (!free(a, b, side) || !good(a, b, side, off)) continue;
      const m = at((a + b) / 2, side * 14); c.forest.at(m.x, m.z, m.y); if (c.forest.density > 0.45 && made > want / 2) continue; // walls belong to old fields, fences to open land
      let tight = false; for (let s = a; s < b; s += 4) if (road.k[ix(s)] * side > 0.012) tight = true; if (tight) continue; // never on the outside of a real corner
      if (place === 'glen') {
        const path = line('wall', a, b, side, off, 2), pick = new Rng(spec.seed + Math.round(a), 5);
        for (let i = 0; i + 5 < path.length; i += 3) { const dx = path[i + 3] - path[i], dy = path[i + 4] - path[i + 1], dz = path[i + 5] - path[i + 2], yaw = datan2(-dz, dx), flat = Math.sqrt(dx * dx + dz * dz); // piece lies along its own x axis; lean follows the slope
          const tilt = datan2(dy, flat), kind = pick.pick(WALL_KINDS); out.add({ kind, weight: 1, scale: [1, 1], radius: 0, height: 1.1, lean: 0 }, (path[i] + path[i + 3]) / 2, (path[i + 1] + path[i + 4]) / 2 - 0.07, (path[i + 2] + path[i + 5]) / 2, yaw, flat / 2, -dsin(yaw) * -tilt * -1, dcos(yaw) * tilt, pick.next()); }
        solidRun(path, 0.32, 1.05, Hit.Wall); if (free(b + 1, b + 6, side)) { const g = add('gate', b + 2.6, side * (half(b + 2.6, side) + off), at(b + 2.6, 0).psi, {}, 2); void g; take(b, b + 6, side); }
      } else solidRun(line('fence', a, b, side, off, 3), 0.06, 0.8, Hit.Fence);
      made++;
    }
  }
  if (place === 'col') {
    for (const side of [-1, 1]) { // bare rock set into the tall cuttings, in groups with plain bank between them
      const B = side < 0 ? c.bluffL : c.bluffR; let last = -1e9;
      for (let s = -50; s < L + 140; s += 2.5) {
        const i = ix(s), tall = B[i]; if (tall < 2.2 || s < last || c.n1.at(s / 64, side * 9 + 0.5) < -0.02 || !free(s - 4, s + 4, side) || Math.abs(road.k[i]) > 0.02) continue;
        const kind = CLIFFS[rng.chance(0.4) ? 0 : 1], toe = half(s, side) + 2.25, back = at(s, side * (toe + 6)), rise = back.y - road.y[i]; if (rise < 2.6) continue;
        const scale = clamp((rise + 0.1) / (kind.height + 0.9), 0.3, 1.05) * rng.range(0.9, 1), w = kind.wide * scale, p = at(s, side * (toe + 2.9 * scale)); if (clearOf(p.x, p.z) < 2.6) continue;
        const tilt = rng.range(0.22, 0.34), sn = dsin(p.psi), cs = dcos(p.psi), yaw = datan2(-side * cs, side * sn) + rng.range(-0.16, 0.16); // its face towards the road, leaning over it a little
        out.add(kind, p.x, road.y[i] - 0.55, p.z, yaw, scale, side * sn * tilt, side * cs * tilt, rng.next()); zones.push({ x: p.x, z: p.z, r: w * 0.45 });
        const f0 = at(s - w * 0.4, side * (toe + 0.5)), f1 = at(s + w * 0.4, side * (toe + 0.5)); out.segment(f0.x, f0.z, f1.x, f1.z, 0.45, road.y[i] + kind.height * scale - 1, Hit.Rock);
        last = s + w * rng.range(0.7, 1.7); take(s - w / 2, s + w / 2, side);
      }
    }
    for (const side of [-1, 1]) { // low walls and steel where the hillside falls away
      const drop = side < 0 ? c.sideL : c.sideR; let a = -1;
      for (let s = -60; s <= L + 150; s += 2) {
        const danger = drop[ix(s)] < -1.0 && free(s, s, side); if (danger && a < 0) a = s;
        if ((!danger || s >= L + 149 || s - a > 150) && a >= 0) { const b = s - 2; if (b - a > 12) { const steel = Math.floor(a / 160 + side * 0.5 + 40) % 3 === 0, path = line(steel ? 'barrier' : 'parapet', a, b, side, 0.75, 2); if (steel) { const q = props[props.length - 1], n = path.length / 3, seen: number[] = []; for (let i = 0; i < n; i++) { const k = (side < 0 ? n - 1 - i : i) * 3; seen.push(path[k], path[k + 1] - (i === 0 || i === n - 1 ? 0.66 : 0), path[k + 2]); } q.path = seen; } /* the rail looks at the road, the posts stand behind it; each end is led down into the ground */ solidRun(path, steel ? 0.12 : 0.24, steel ? 0.75 : 0.85, steel ? Hit.Barrier : Hit.Wall); } a = danger ? s : -1; }
      }
    }
  }
  if (place === 'fjell') {
    if (spec.place === 'fjell') for (let s = -70; s < L + 160; s += 25) for (const side of [-1, 1]) { /* in the face of the bank: a car that slides into it takes about every other one along, at 1.3 m hardly any */ const p = add('snowpole', s, side * (half(s, side) + 1.1), at(s, 0).psi, {}, 0); out.circle(p.x, p.z, 0.03, p.y + 1.7, Hit.Pole); }
    for (const side of [-1, 1]) { const path: number[] = []; let ok = false; const flush = () => { if (ok && path.length >= 6) solidRun(path, 0.5, 0.75, Hit.SnowBank); path.length = 0; ok = false; };
      for (let s = -84; s < L + 190; s += 4) { const p = at(s, side * (half(s, side) + 1.55)); if ((side < 0 ? c.bankL : c.bankR)[ix(s)] < 0.35 || clearOf(p.x, p.z) < 1) { flush(); continue; } path.push(p.x, p.y - 0.4, p.z); ok = true; } flush(); }
  }
  // hay bales round the finish and at one or two fast entries
  if (place !== 'col') for (const b of slow.slice(0, 5)) {
    const side = b.dir, want = b.apex - (b.apex - b.s0) * 0.2; let s = want, off = 0, best = Infinity;
    // three in a row on the most level strip outside the corner, not down in the ditch, and never nearer to the road than 1.6 m
    const foot = (s: number, d: number) => { const p = at(s, d); let low = p.y, high = p.y; for (let q = 0; q < 8; q++) { const y = ground.height(p.x + 0.55 * dcos(q * Math.PI / 4), p.z + 0.55 * dsin(q * Math.PI / 4)); low = Math.min(low, y); high = Math.max(high, y); } return { low, high }; };
    const boards = props.filter(p => p.type.startsWith('arrow') && p.d * side > 0), hides = (S: number, o: number) => o < 2.8 && boards.some(p => p.s > S - 0.8 && p.s < S + 9); // nor in front of an arrow board
    for (const along of [0, -3, 3, -6, 6, -9, 9]) for (let o = 1.6; o < 4.1; o += 0.2) {
      let worst = 0; for (let q = 0; q < 3; q++) { const S = want + along + q * 1.5, d = side * (half(S, side) + o), p = at(S, d); if (!free(S - 1, S + 1, side) || clearOf(p.x, p.z) < 1.2) { worst = Infinity; break; } const f = foot(S, d); worst = Math.max(worst, f.high - f.low + Math.max(0, road.y[ix(S)] - f.low - 0.2) + Math.max(0, f.high - road.y[ix(S)] - 0.4) * 0.5); }
      worst += o * 0.04 + Math.abs(along) * 0.01 + (hides(want + along, o) ? 0.3 : 0); if (worst < best) { best = worst; off = o; s = want + along; }
    }
    if (best === Infinity) { s = want; off = 1.6; }
    for (let q = 0; q < 3; q++) { const d = side * (half(s + q * 1.5, side) + off), p = at(s + q * 1.5, d); if (clearOf(p.x, p.z) < 1.2 || onBranch(p.x, p.z, 1.5) || props.some(o => o.type.startsWith('joker') && Math.hypot(o.x - p.x, o.z - p.z) < 6)) continue; const { low, high } = foot(s + q * 1.5, d), v = add('bale', s + q * 1.5, d, at(s, 0).psi, { y: low + (high - low) * 0.55 }, 1.1); v.yaw += (v.seed! & 3) * Math.PI / 2; out.circle(p.x, p.z, 0.62, p.y + 0.9, Hit.Bale); }
  }

  // ---------------------------------------------------------------- houses in open land
  let built = 0;
  for (let t = 0; t < 500 && built < P.homes; t++) {
    const s = rng.range(60, L - 40), side = rng.chance(0.5) ? -1 : 1, off = rng.range(15, 38), p = at(s, side * (half(s, side) + off)); if (clearOf(p.x, p.z) < 13 || hit.wet > 0.72 || hit.ny < 0.965 || onBranch(p.x, p.z, 7)) continue;
    c.forest.at(p.x, p.z, p.y); if (c.forest.density > 0.5 && t < 330) continue; if (land.lakes.some(l => p.y < l.y + 1.2 && Math.hypot(p.x - l.x, p.z - l.z) < l.radius)) continue; if (props.some(q => (q.type === 'barn' || q.type === 'cabin') && Math.hypot(q.x - p.x, q.z - p.z) < 160)) continue;
    const type = place === 'jarvi' ? (built % 2 ? 'cabin' : 'barn') : rng.chance(0.5) ? 'barn' : 'cabin'; add(type, s, side * (half(s, side) + off), p.psi + side * Math.PI / 2 + rng.range(-0.3, 0.3), {}, type === 'barn' ? 9 : 6.5); out.circle(p.x, p.z, type === 'barn' ? 5 : 3.6, p.y + 5, Hit.Building); built++;
  }

  later?.dress?.(kit, 'last');

  // ---------------------------------------------------------------- trackside cameras
  // `look` is where the car first comes into view. From there to the camera the road has to be in sight, not just one spot of it
  // On the long lap they stand further back and higher, for cars twice as quick, look over the walls, and keep clear of houses and shelters.
  const long = !!factsOf(spec.place)?.lap, posts = long ? Math.round(L / 300) : 15, apart = long ? 49 : 4, gap = long ? 260 : 70;
  // whole streets stand there: a house between camera and car, and the film shows its wall
  const houses: number[][] = []; if (long) for (let q = 0; q < out.segments.length; q += 7) if (out.segments[q + 6] === Hit.Building) houses.push(out.segments.slice(q, q + 5));
  const reach = (x: number, z: number, [a, b, c, d]: number[]) => { const u = c - a, v = d - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v || 1), 0, 1); return Math.sqrt((x - a - t * u) ** 2 + (z - b - t * v) ** 2); };
  const hidden = (x: number, z: number, tx: number, tz: number) => houses.some(h => { if (Math.abs(h[0] - x) + Math.abs(h[1] - z) > 260) return false; const far = Math.sqrt((tx - x) ** 2 + (tz - z) ** 2), n = Math.ceil(far / 1.5); for (let q = 0; q < n; q++) if (reach(x + (tx - x) * q / n, z + (tz - z) * q / n, h) < h[4] + 0.4) return true; return false; });
  const cam = (s: number, d: number, up: number, kind: 'low' | 'tripod' | 'high' | 'heli', look: number, room = apart): boolean => {
    const p = at(s, d); if (cameras.some(q => q.kind !== 'heli' && Math.abs(q.s - s) < gap)) return false; if (clearOf(p.x, p.z) < 1.3 || hit.wet > 0.9 || props.some(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < room)) return false;
    if (long && [0, 0.35, 0.7, 1, 1.18 /* and when it drives away */].some(f => { const t = at(look + (s - look) * f, 0); return hidden(p.x, p.z, t.x, t.z); })) return false;
    for (const h of [up, up + 0.8, up + 1.8]) {
      if (kind === 'low' && h > up + 1) break; const y = p.y + h; let seen = 0;
      for (const f of [0, 0.35, 0.7]) { const m = look + (s - look) * f, t = at(m, 0), ty = road.y[ix(m)] + 0.6; let open = true; for (let q = 1; q < 24 && open; q++) { const e = q / 24, x = p.x + (t.x - p.x) * e, z = p.z + (t.z - p.z) * e; if (ground.height(x, z) > y + (ty - y) * e - (kind === 'low' ? 0.15 : 0.28)) open = false; } if (open) seen++; }
      if (seen < 3) continue; cameras.push({ x: p.x, y, z: p.z, s, kind });
      for (const f of [0, 0.5]) { const t = at(look + (s - look) * f, 0); for (let q = 0; q < 14; q++) { const e = q / 14; zones.push({ x: p.x + (t.x - p.x) * e, z: p.z + (t.z - p.z) * e, r: 1.6 }); } } return true;
    }
    return false;
  };
  for (const f of later?.film?.(kit) ?? []) if (cameras.length < 11) cam(f.s, f.d, f.up, 'tripod', f.look);
  for (const j of track.jumps) { let done = false; for (const back of [13, 20, 8]) for (const side of [1, -1]) done ||= cam(j.s + back, side * (half(j.s + back, side) + 2.6), 0.55, 'low', j.s - 14); }
  for (const s of [...plan.burns, ...plan.pools.filter(p => p.ford)].map(b => b.s)) { let done = false; for (const [ds, o] of [[11, 4], [-9, 6], [16, 5]]) for (const side of [1, -1]) done ||= cam(s + ds, side * (half(s + ds, side) + o), 1.2, 'tripod', s - 24); }
  for (const b of bends) if (b.s0 > 20 && b.s1 < L && cameras.length < posts - 2) {
    if (b.grade <= 1) { if (!cam(b.apex, b.dir * (half(b.apex, b.dir) + 9), 5, 'high', b.s0 - 12)) cam(b.apex, b.dir * (half(b.apex, b.dir) + 6), 3, 'high', b.s0 - 8); }
    else if (b.angle > 0.6) { if (!cam(b.s1 - 4, b.dir * (half(b.s1 - 4, b.dir) + 4.5), 1.5, 'tripod', b.s0 - 10)) cam(b.s1 + 8, -b.dir * (half(b.s1 + 8, -b.dir) + 3.5), 1.6, 'tripod', b.s0); }
  }
  for (const u of c.puddles.filter(q => q.b > 1.2 && q.s > 40 && q.s < L - 20)) { if (cameras.length > posts) break; const side = u.d > 0 ? 1 : -1; cam(u.s + 9, side * (half(u.s + 9, side) + 1.9), 0.4, 'low', u.s - 14) || cam(u.s + 9, -side * (half(u.s + 9, -side) + 1.9), 0.4, 'low', u.s - 14); }
  if (long) for (let s = 150; s < L - 40; s += 40) { const side = rng.chance(0.5) ? 1 : -1; for (const [d, up, back, room] of [[15, 5, 110, apart], [10, 4, 110, apart], [2.6, 3, 70, 3] /* in a street: behind the wall, before the doors */] as const) if (cam(s, side * (half(s, side) + d), up, 'tripod', s - back, room) || cam(s, -side * (half(s, -side) + d), up, 'tripod', s - back, room)) break; }
  else for (let s = 120; s < L - 40 && cameras.length < 15; s += 90) cam(s, (rng.chance(0.5) ? 1 : -1) * (half(s, 1) + 3.4), 1.6, 'tripod', s - 45);
  // the helicopter flies beside the road, on whichever side the hill is not
  const hop = L / Math.max(5, Math.min(8, Math.round(L / 480))); for (let s = hop / 2; s < L; s += hop) { const side = c.sideL[ix(s)] < c.sideR[ix(s)] ? -1 : 1, p = at(s, side * 30); cameras.push({ x: p.x, y: Math.max(road.y[ix(s)] + 28, p.y + 26), z: p.z, s, kind: 'heli' }); }
  cameras.sort((a, b) => a.s - b.s); void saturate; void ({} as Bend);
  // the last to come: people on both sides behind the finish, and a few who see the cars off. What has to make room for them grows first and is taken away then; on the road nothing moves because of them
  const before = zones.length;
  for (const [side, len, n] of [[-calm, 14, 42], [calm, 11, 26]] as const) [L + 23, L + 37, L + 51].some(s => gather({ s, side, len, n, back: 5.5, last: true }));
  [-calm, calm].some(side => [17, 27].some(s => gather({ s, side, len: 8, n: 14, back: 5.5, last: true }))); const late = zones.splice(before);
  // On the way back the old service tent is the stop control. The far side has room for spectators.
  const welcome = spec.back && props.some(p => p.type === 'start') ? () => {
    [-21, -36, -50].some(s => gather({ s, side: -calm, len: 10, n: 32, back: 5.5, last: true }));
  } : undefined;
  return { kit, welcome, props, zones, late, cameras, splits, yards, shut: kit.shut, bridges: plan.burns.filter(b => b.ford === undefined).map(b => b.s) };
}
