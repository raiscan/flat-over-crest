import { Hit, type HitKind, type PropPlacement } from '../contracts.ts';
import { clamp } from '../shared/mathx.ts';
import { Rng } from '../shared/rng.ts';
import { dcos, dsin } from './dmath.ts';
import type { Species } from './kinds.ts';
import type { Kit } from './props.ts';

const tree = (kind: string, height: number, radius: number, crown: number): Species & { crown: number } => ({ kind, weight: 1, scale: [1, 1], radius, height, lean: 0, crown });
const SPRUCE = [tree('snow_spruce_03', 8.7, 0.15, 2.3), tree('snow_spruce_04', 13.6, 0.20, 3.1), tree('snow_spruce_05', 10.2, 0.15, 1.8)], BIG = tree('noel_tree', 17.2, 0.45, 5.4);
const HOUSE = [[8.4, 6.2], [6.2, 7.4], [10.6, 6.4]] as const;

/**
 * Santa's Wood: spruces in lights along the road, thick at the start, where the road turns and towards the end, with dark wood between them; snowmen, lanterns and sugar canes
 * for the bumper; a sleigh waiting in a glade; and round the finish the village, whose lights hang over the street, with the big tree on its square.
 * The other night is quiet: lanterns along the road and round the bends, few trees in lights and those all of one colour, a stag at the edge of the wood, a tree with
 * lanterns round it out on the frozen lake, and a chapel among the spruces.
 */
export function dressNoel(t: Kit): void {
  const { L, out, props, zones, half, at, add, run, clearRun, free, take, clearOf, onBranch } = t, quiet = t.spec.look === 'noel_night', calm = t.carver.calm, rng = new Rng(t.spec.seed, 2412), away = -calm, VILLAGE = L - 104, facing = (s: number, side: number) => at(s, 0).psi + side * Math.PI / 2;
  const soft = (p: PropPlacement, r: number, tall: number, kind: HitKind) => out.circle(p.x, p.z, r, p.y + tall, kind);
  /** a spruce in lights, a hand's breadth of its foot in the snow; false = no room for it */
  const lit = (k: number, s: number, d: number, scale: number, gay: number, sp = SPRUCE[k]): boolean => {
    const q = at(s, d), x = Math.fround(q.x), z = Math.fround(q.z), room = sp.crown * scale; if (clearOf(x, z) < room * 0.9 + 0.45 || onBranch(x, z, room) || zones.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + room * 0.55) ** 2)) return false;
    const y = t.ground.height(x, z) - 0.12 * scale, yaw = Math.fround(rng.next() * 6.2832), lean = sp === BIG ? 0 : 0.03; out.add(sp, x, y, z, yaw, scale, (rng.next() - 0.5) * lean, (rng.next() - 0.5) * lean, rng.next()); out.circle(x, z, sp.radius * scale, y + sp.height * scale, Hit.Tree);
    props.push({ type: 'lit', x, y, z, yaw, s, d, n: gay, seed: rng.int(0, 65535) }); zones.push({ x, z, r: room * 0.75 }); return true;
  };
  const one = (s: number, side: number, gay: number, back = 0): boolean => { const k = rng.weighted([0, 1, 2], i => [5, 2.4, 0][i] /* the third bows too low to be dressed */), scale = [rng.range(0.62, 1.08), rng.range(0.7, 1), rng.range(0.65, 1)][k]; return lit(k, s, side * (half(s, side) + SPRUCE[k].crown * scale + 0.9 + back), scale, gay); };
  const lantern = (s: number, side: number) => { const p = add('lantern', s, side * (half(s, side) + 1.0), at(s, 0).psi + (side > 0 ? Math.PI : 0) + rng.range(-0.2, 0.2), {}, 0.7); soft(p, 0.12, 1.7, Hit.Post); };
  const cane = (s: number, side: number) => { const p = add('cane', s, side * (half(s, side) + 0.55), at(s, 0).psi + (side > 0 ? Math.PI : 0) + rng.range(-0.3, 0.3), {}, 0.5); soft(p, 0.12, 1.4, Hit.Post); };
  const snowman = (s: number, d: number, look: number) => { const p = add('snowman', s, d, look + rng.range(-0.35, 0.35), {}, 1.1); soft(p, 0.42, 1.5, Hit.Bush); };
  const gift = (s: number, d: number) => { const p = add('gift', s, d, rng.next() * 6.28, {}, 0.6); soft(p, 0.3, 0.45, Hit.Bush); };
  const walls = (p: PropPlacement, w: number, d: number, tall: number) => { const c = dcos(p.yaw), k = dsin(p.yaw), q = ([[-w, -d], [w, -d], [w, d], [-w, d]] as const).map(([x, z]) => [p.x + c * x / 2 + k * z / 2, p.z - k * x / 2 + c * z / 2]); q.forEach((a, i) => { const b = q[(i + 1) % 4]; out.segment(a[0], a[1], b[0], b[1], 0.15, p.y + tall, Hit.Building); }); };

  // ---------------------------------------------------------------- the village
  /** looks a little up and down the street for ground that is level enough; the house is dug a little into the slope, and its stone foot reaches down where the ground falls away */
  const build = (type: string, s: number, side: number, w: number, d: number, set: number, tall: number, extra: Partial<PropPlacement>): boolean => {
    let best: { s: number; o: number; y: number; bad: number } | null = null;
    for (let i = 0; i < 40; i++) { const S = s + ((i % 5) - 2) * 2, o = half(S, side) + set + d / 2 + (i / 5 | 0) * 0.8, q = at(S, side * o), yaw = facing(S, side), c = dcos(yaw), k = dsin(yaw); let lo = 1e9, hi = -1e9, near = 1e9; const mid = q.y;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [0, 0]]) { const x = q.x + c * a * w / 2 + k * b * d / 2, z = q.z - k * a * w / 2 + c * b * d / 2, h = t.ground.height(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); near = Math.min(near, clearOf(x, z)); if (onBranch(x, z, 1.5)) near = -1; }
      const bad = hi - lo + (i / 5 | 0) * 0.12 + Math.abs(S - s) * 0.05 + Math.max(0, Math.abs(hi - at(S, 0).y) - 1) * 0.5; if (near < set * 0.8 || hi - lo > 1.9 || zones.some(z => (z.x - q.x) ** 2 + (z.z - q.z) ** 2 < (z.r * 0.55 + Math.min(w, d) / 2) ** 2)) continue; if (!best || bad < best.bad) best = { s: S, o, y: Math.min(hi - 0.06, mid + 0.42), bad }; }
    if (!best) return false; const p = add(type, best.s, side * best.o, facing(best.s, side) + (type === 'house' ? rng.range(-0.05, 0.05) : 0), extra, Math.max(w, d) * 0.62); p.y = best.y; walls(p, w, d, tall); return true;
  };
  const home = (s: number, side: number, kind: number) => build('house', s, side, HOUSE[kind][0], HOUSE[kind][1], 4.3, 6, { n: kind });
  const square = L + 30; { const o = half(square, calm) + BIG.crown + 3.2; for (let i = 0; i < 12; i++) if (lit(0, square + ((i % 3) - 1) * 4, calm * (o + (i / 3 | 0) * 1.2), 1, 0, BIG)) { const p = props[props.length - 1]; props.push({ ...p, type: 'star', yaw: at(square, 0).psi, n: 0 }); zones[zones.length - 1].r = 8.5; break; } }
  build('church', L + 66, calm, 8, 17, 15, 9, {}); for (const [s, k] of [[-86, 0], [-66, 1], [-46, 2], [-24, 0]]) home(L + s, calm, k); for (const [s, k] of [[-92, 1], [-74, 2], [-54, 0], [-34, 1], [52, 2], [72, 0], [92, 1]]) home(L + s, away, k);
  for (const s of [25, 32]) build('stall', L + s, away, 3, 2, 3.4, 2.4, {});
  const garland = (S: number, gay: number) => { // from mast to mast over the road
    const [a, b] = [-1, 1].map(side => { const p = add('mast', S, side * (half(S, side) + 1.9), 0, {}, 0.8); out.circle(p.x, p.z, 0.12, p.y + 5, Hit.Post); p.y += clamp(at(S, 0).y + 0.2 - p.y, 0, 0.45); return p; });
    props.push({ type: 'garland', x: a.x, y: a.y, z: a.z, yaw: 0, s: S, d: 0, n: gay, path: [a.x, a.y + 5.05, a.z, b.x, b.y + 5.05, b.z], seed: rng.int(0, 65535) });
  };
  for (const s of [-82, -60, -38, -16, 20, 44]) garland(L + s, s % 4 === 0 && !quiet ? 1 : 0);
  for (let s = -96; s <= 100; s += 11) for (const side of [-1, 1]) if (Math.abs(s) > 5 && !(side === away && s > -8 && s < 38)) lantern(L + s + side * 2.5, side);
  { const sl = L + 14, o = half(sl, calm) + 4.2, p = add('sleigh', sl, calm * o, at(sl, 0).psi + calm * 2.2, { n: 1 }, 2.4) /* somebody stands in this one and looks at who comes over the line */; walls(p, 1.5, 3, 1.4); }
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3; gift(square + dcos(a) * 6.1, calm * (half(square, calm) + BIG.crown + 3.2 + dsin(a) * 6.1)); }
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) gift(L + 9 + i * 1.3 + rng.next(), side * (half(L + 10, side) + 0.75 + rng.next() * 0.5)); // one may drive into these
  snowman(L + 24, calm * (half(L + 24, calm) + 1.5), facing(L + 24, calm)); snowman(L - 40, away * (half(L - 40, away) + 1.1), facing(L - 40, away));
  for (const s of [-58, 61]) { const side = s < 0 ? calm : away, p = add('sledge', L + s, side * (half(L + s, side) + 2.4), rng.next() * 6.28, {}, 0.6); soft(p, 0.3, 0.4, Hit.Bush); }
  const people = (s0: number, s1: number, side: number, off: number, n: number) => { const m = at((s0 + s1) / 2, side * (half((s0 + s1) / 2, side) + off)), path = run(s0, s1, s => side * (half(s, side) + off)); props.push({ type: 'crowd', x: m.x, y: m.y, z: m.z, yaw: m.psi + side * Math.PI / 2, s: (s0 + s1) / 2, d: side * off, path, n, seed: rng.int(0, 65535) }); clearRun(path, 1.6); };
  people(L + 8, L + 20, away, 4.5, 24); people(L + 37, L + 47, calm, 4.6, 14); people(L - 14, L - 8, away, 5, 7); people(5, 12, away, 4.6, 12);
  for (let s = -99, i = 0; s < 100; s += 10.5, i++) for (const side of [-1, 1]) if (!(side === calm && s > 0 && s < 48) && !(side === away && s > -4 && s < 38)) one(L + s, side, i % 3 === 1 && !quiet ? 1 : 0, 0.8); // where there is room between the houses
  for (let s = VILLAGE - 8; s < L + 108; s += 9) for (const side of [-1, 1]) { const p = at(s, side * (half(s, side) + 9)); zones.push({ x: p.x, z: p.z, r: 9.5 }); } // the wood stands back from the street
  take(VILLAGE, L + 105, calm); take(VILLAGE, L + 105, away);

  // ---------------------------------------------------------------- the gate at the start, and the avenue behind it
  garland(15, quiet ? 0 : 1); garland(37, 0); for (const side of [-1, 1]) { snowman(18.5, side * (half(18, side) + 1.3), facing(18, side) + side * 0.5); for (let i = 0; i < 2; i++) gift(20.4 + i * 1.1, side * (half(20, side) + 0.9 + i * 0.5)); }
  for (const side of [-1, 1]) for (let s = side === calm ? 4 : 27; s < 150; s += (quiet ? 33 : 15) + rng.range(-1.5, 2.5)) if (free(s - 2, s + 2, side)) { if (one(s, side, 0)) take(s - 2.5, s + 2.5, side); }
  for (let s = 11; s < 140; s += 15) lantern(s, s % 2 ? 1 : -1); lantern(3, away); lantern(13.4, away); // the last two light the people's faces
  /** where the sleigh crosses the sky: over the road where that is straightest */
  let start = 0, straight = -1; for (let q = Math.round(L * 0.5); q < Math.min(L * 0.74, L - 420); q += 10) { const a = at(q, 0), b = at(q + 330, 0), l = Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2); if (l > straight + 1) { straight = l; start = q; } }
  /** a clearing beside the road: the best place between two metres for things at these spots (metres along, metres from the edge), all of them good ground */
  const clearing = (from: number, to: number, mean: number, reach: number, spots: readonly (readonly [number, number])[], good: (x: number, z: number, d: number) => boolean) => {
    let best: { S: number; side: number; bad: number } | null = null;
    for (let S = from; S < to; S += 5) for (const side of [-1, 1]) {
      const w = half(S, side), y = at(S, 0).y; if (!free(S - reach, S + reach, side)) continue; let bad = Math.abs(S - mean) / 110;
      for (const [o, d] of spots) { const p = at(S + o, side * (w + d)); if (clearOf(p.x, p.z) < d - 1.5 || !good(p.x, p.z, d)) bad += 50; bad += Math.abs(p.y - y - 0.6) * 0.5; }
      if (!best || bad < best.bad) best = { S, side, bad };
    }
    return best && best.bad < 40 ? best : null;
  };
  const firm = (x: number, z: number) => !onBranch(x, z, 5) && t.wetAt(x, z) <= 0.3;
  if (quiet) night(); else {
  // ---------------------------------------------------------------- the glade: a sleigh waits beside the road, and its reindeer stand round it. The first of them has the nose (gfx/noel/index.ts)
  { const best = clearing(172, Math.min(VILLAGE - 60, L * 0.4), 200, 14, [[0, 6], [-5, 8], [5, 8], [-7, 13], [0, 13], [7, 13], [0, 18], [-6, 18], [6, 18]], firm);
    if (best) {
      const { S, side } = best, w = half(S, side), p = add('sleigh', S, side * (w + 6.4), at(S, 0).psi - side * 0.35, {}, 4.5); walls(p, 1.5, 3, 1.4);
      for (const [o, d, turn] of [[4.8, 10.2, 1.2], [0.6, 12.4, -0.9], [-4.6, 10.8, 0.4], [9.2, 11.6, 2.2], [-9, 12.6, -1.6], [4.4, 15.4, 0.2]]) add('reindeer', S + o, side * (w + d), at(S + o, 0).psi + side * turn, {}, 3.2);
      for (const o of [-8, 8]) lantern(S + o, side); one(S + 14, side, 0, 2.5); for (const [o, d, k] of [[-10, 21, 0], [0, 23.5, 2], [10, 20.5, 0], [17, 18, 1]]) lit(k, S + o, side * (w + d), 0.9, 0); // they light it from behind
      for (let q = -34; q <= 14; q += 6) { const g = at(S + q, side * (half(S + q, side) + 7)); zones.push({ x: g.x, z: g.z, r: q < -12 ? 5.5 : 8 }); } // nothing in front of it for those who come;
      for (let i = 0; i < 4; i++) gift(S - 3 + rng.range(-1, 1), side * (w + 4 + i * 0.7)); take(S - 32, S + 16, side);
    }
  }
  // ---------------------------------------------------------------- a house alone in the wood, with its lamp out for whoever comes by
  for (let S = L * 0.4, done = false; S < L * 0.54 && !done; S += 9) for (const side of [calm, away]) if (!done && free(S - 15, S + 15, side) && build('house', S, side, HOUSE[1][0], HOUSE[1][1], 5.4, 6, { n: 1 })) {
    done = true; const w = half(S, side); lantern(S - 7, side); lantern(S + 7, side); for (const o of [-11, 11]) one(S + o, side, 0, 2); snowman(S + 4.4, side * (w + 2.6), facing(S, side)); snowman(S + 6, side * (w + 3.8), facing(S, side)); gift(S - 4, side * (w + 2.2)); const p = add('sledge', S - 4.6, side * (w + 3.4), rng.next() * 6.28, {}, 0.6); soft(p, 0.3, 0.4, Hit.Bush); take(S - 15, S + 15, side);
  }
  // ---------------------------------------------------------------- the wood: chapters of light and of dark
  let s = 165, chapter = 0;
  while (s < VILLAGE - 20) {
    const kind = chapter++ % 3, long = [rng.range(70, 100), rng.range(80, 120), rng.range(90, 130)][kind], end = Math.min(s + long, VILLAGE - 12), gay = kind === 2 ? 1 : 0;
    if (kind === 0) for (let q = s; q < end; q += rng.range(26, 40)) { const side = rng.chance(0.5) ? 1 : -1; if (free(q - 2, q + 2, side) && one(q, side, 0, rng.range(0, 4))) take(q - 2.5, q + 2.5, side); } // here and there
    else if (kind === 1) { const side = rng.chance(0.5) ? 1 : -1, m = (s + end) / 2; for (let i = 0; i < 5; i++) { const q = m + (i - 2) * 6.5; if (free(q - 2, q + 2, side)) one(q, side, 0, [0.5, 5.5, 1.5, 8.5, 0.8][i]); } } // a stand of them, one behind the other
    else for (const side of [-1, 1]) for (let q = s; q < end; q += rng.range(17, 23)) if (free(q - 2, q + 2, side) && one(q + side * 4, side, gay)) take(q + side * 4 - 2.5, q + side * 4 + 2.5, side); // an avenue with coloured lights
    s = end + rng.range(20, 45);
  }
  // where the road turns, lights on the outside show the way
  for (const b of t.bends) if (b.s0 > 150 && b.s1 < VILLAGE && b.angle > 0.35) for (let i = 0; i < 3; i++) { const q = b.s0 + (b.s1 - b.s0) * (0.35 + i * 0.32), side = b.dir; if (free(q - 2, q + 2, side)) one(q, side, 0, 1.6); }
  }
  // ---------------------------------------------------------------- for the bumper, and to point at
  for (let q = 90, i = 0; q < VILLAGE - 10; q += rng.range(120, 170), i++) for (let k = 0; k < 14; k++) { const S = q + k * 3, side = i % 2 ? 1 : -1; if (!free(S - 2, S + 2, side)) continue; const n = [1, 3, 2][i % 3], w = half(S, side); snowman(S, side * (w + 0.92), facing(S, side)); if (n > 1) snowman(S + 1.7, side * (w + 2.9), facing(S, side)); if (n > 2) snowman(S - 1.5, side * (w + 3.1), facing(S, side)); take(S - 3, S + 3, side); break; }
  if (!quiet) for (let q = 52, i = 0; q < VILLAGE; q += 26, i++) for (const side of i % 4 === 0 ? [-1, 1] : [i % 2 ? 1 : -1]) if (free(q - 0.6, q + 0.6, side)) cane(q, side);
  // ---------------------------------------------------------------- the way of the sleigh through the sky: low at first, then up and away (gfx/noel/index.ts)
  if (start) {
    // from behind on the left, over the trees, then right across in front of whoever drives there, and away in a wide bend: metres ahead, metres to the right, metres up
    const by = [[-60, -10, 46], [-20, -13, 34], [40, -20, 26], [110, -32, 23], [190, -48, 22], [270, -62, 21.5], [322, -52, 21.5], [345, -20, 22], [354, 22, 23], [366, 62, 25], [396, 92, 28], [444, 100, 33], [500, 80, 40], [552, 36, 48], [600, -22, 57], [650, -84, 67], [704, -146, 78], [762, -206, 90]] as const;
    const mid = (f: number) => { let x = 0, z = 0; for (let k = -4; k <= 4; k++) { const S = start + f + k * 12, over = Math.max(0, S - L - 60), p = at(S - over, 0); x += (p.x - dsin(p.psi) * over) / 9; z += (p.z - dcos(p.psi) * over) / 9; } return [x, z]; };
    const path: number[] = []; let high = -1e9, run = 0, over = 0, was: number[] | null = null; for (let f = -60; f < 460; f += 20) high = Math.max(high, at(Math.min(L, start + f), 0).y);
    for (let i = 0; i + 1 < by.length; i++) for (let k = 0; k < 24; k++) {
      const t = k / 24, [f, side, up] = [0, 1, 2].map(n => { const [a, b, c, d] = [-1, 0, 1, 2].map(o => by[Math.min(by.length - 1, Math.max(0, i + o))][n]); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); });
      const [x, z] = mid(f), [ax, az] = mid(f - 8), [bx, bz] = mid(f + 8), l = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2), q = [x - (bz - az) / l * side, high + up, z + (bx - ax) / l * side]; if (was) run += Math.sqrt((q[0] - was[0]) ** 2 + (q[2] - was[2]) ** 2); was = q; if (path.length === 0 || run >= 20) { path.push(...q); run = run >= 20 ? run - 20 : 0; if (!over && side > 0) over = (path.length / 3 - 2) * 20; }
    }
    const p = at(start, 0); props.push({ type: 'crossing', x: p.x, y: p.y, z: p.z, yaw: p.psi, s: start, d: 0, n: over, path, seed: 1 }); // n = metres of the way until it is over the road
  }

  // ================================================================ the quiet night
  function night() {
    /** nothing stands between the road and what is to be seen from it: metres before it, metres along */
    const open = (S: number, side: number, before: number, far: number) => { for (let q = -before; q <= 10; q += 6) for (let d = 7; d < far * (1 + q / before * 0.75); d += 7) { const g = at(S + q, side * (half(S + q, side) + d)); zones.push({ x: g.x, z: g.z, r: 5.5 }); } };
    // ---- out on the ice: a tree in lights, lanterns round it, and lanterns that show the way there
    const ring = Array.from({ length: 8 }, (_, i) => [dcos(i * 0.7854) * 9, dsin(i * 0.7854) * 9] as const); let lake: { S: number; side: number; d: number; bad: number } | null = null;
    for (let S = 180; S < VILLAGE - 160; S += 8) for (const side of [-1, 1]) if (free(S - 10, S + 10, side)) for (let d = 18; d < 52; d += 3) {
      const m = at(S, side * (half(S, side) + d)), a = at(S - 90, 0), b = at(S, 0), bent = 90 - Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2); if (clearOf(m.x, m.z) < d - 2 || !ring.every(([x, z]) => t.wetAt(m.x + x, m.z + z) > 0.96)) continue;
      let hill = 0; for (let k = 4; k < d; k += 4) hill = Math.max(hill, at(S - 25, side * (half(S, side) + k)).y - at(S - 25, 0).y); const bad = d + bent * 2 + Math.max(0, hill - 0.4) * 25 + Math.abs(S - L * 0.4) * 0.012; if (!lake || bad < lake.bad) lake = { S, side, d, bad }; break;
    }
    if (lake) {
      const { S, side, d } = lake, w = half(S, side), m = at(S, side * (w + d)), put = (x: number, z: number) => { const psi = at(S, 0).psi, c = dcos(psi), k = dsin(psi); return [S - ((x - m.x) * k + (z - m.z) * c), side * (w + d) + ((x - m.x) * c - (z - m.z) * k)] as const; };
      lit(1, S, side * (w + d), 0.95, 0); open(S, side, 160, d + 16); for (let i = 0; i < 12; i++) { const a = i * 0.5236, [q, o] = put(m.x + dcos(a) * 7.5, m.z + dsin(a) * 7.5), p = add('lantern', q, o, a, {}, 0.7); soft(p, 0.12, 1.7, Hit.Post); }
      for (let o = 3, i = 0; o < d - 9; o += 4.5, i++) for (const e of [-1.6, 1.6]) { const p = add('lantern', S - 4 + e + (i % 2) * 0.6, side * (w + o), at(S, 0).psi + (e > 0 ? Math.PI : 0), {}, 0.7); soft(p, 0.12, 1.7, Hit.Post); }
      snowman(S - 5.2, side * (w + d - 4.6), facing(S, side) - side * 0.4); snowman(S + 4.6, side * (w + d - 4.8), facing(S, side) + side * 0.3); { const p = add('sledge', S + 6.6, side * (w + d - 5.4), 1.1, {}, 0.6); soft(p, 0.3, 0.4, Hit.Bush); }
      take(S - 34, S + 14, side);
    }
    // ---- a stag and his hinds at the edge of the wood, where the headlamps find them
    const stag = clearing(230, Math.min(VILLAGE - 60, L * 0.6), lake && lake.S < 700 ? lake.S + 420 : 430, 14, [[0, 6], [-5, 8], [5, 8], [-4, 11], [4, 11], [0, 14]], firm);
    if (stag) {
      const { S, side } = stag, w = half(S, side); for (const [type, o, d, turn] of [['stag', 0, 4.9, 1.2], ['hind', 5.4, 6.6, 1.9], ['hind', -4.4, 8.4, 0.5], ['hind', 2.2, 10.4, -0.7]] as const) add(type, S + o, side * (w + d), at(S + o, 0).psi + side * turn, {}, 3);
      open(S, side, 60, 13); lantern(S + 17, side); lantern(S - 22, side); take(S - 34, S + 14, side);
    }
    // ---- the chapel: its door and its belfry look at the road, and somebody has set lanterns along the path
    const near = (S: number) => Math.min(Math.abs(S - (lake?.S ?? -999)), Math.abs(S - (stag?.S ?? -999)) + 60);
    for (let k = 0, done = false; k < 60 && !done; k++) { const S = L * 0.68 + (k % 2 ? 1 : -1) * k * 12; if (S < 260 || S > VILLAGE - 130 || near(S) < 260 || start && S > start - 40 && S < start + 330) continue; for (const side of [calm, away]) if (!done && free(S - 18, S + 14, side) && build('chapel', S, side, 5, 8, 15, 8, {})) {
      done = true; const p = props[props.length - 1], w = half(p.s, side), d = Math.abs(p.d) - w; for (const [o, b, e] of [[-9, 0, 0.75], [9.5, 1.5, 0.9]]) lit(0, p.s + o, side * (w + d + b), e, 0); open(p.s, side, 70, d - 3);
      for (let o = 1.2; o < d - 6; o += 3.6) for (const e of [-1.5, 1.5]) { const l = add('lantern', p.s + e, side * (w + o), at(p.s, 0).psi + (e > 0 ? Math.PI : 0), {}, 0.7); soft(l, 0.12, 1.7, Hit.Post); }
      take(p.s - 26, p.s + 14, side);
    } }
    // ---- few trees in lights: one here, three there, and dark wood between them
    for (let q = 190, i = 0; q < VILLAGE - 20; q += rng.range(75, 125), i++) { const side = rng.chance(0.5) ? 1 : -1, many = i % 3 === 2 ? 3 : 1; for (let k = 0; k < many; k++) if (free(q + k * 6.5 - 2, q + k * 6.5 + 2, side) && one(q + k * 6.5, side, 0, [0.4, 5, 1.8][k])) take(q + k * 6.5 - 2.5, q + k * 6.5 + 2.5, side); }
    // ---- lanterns: close together on the outside of the bends, further apart where the road runs straight, so that one always sees the next
    for (const b of t.bends) if (b.s0 > 150 && b.s1 < VILLAGE && b.angle > 0.25) for (let q = b.s0 - 6; q < b.s1 + 4; q += 11) if (free(q - 1, q + 1, b.dir)) { lantern(q, b.dir); take(q - 5, q + 5, b.dir); }
    for (let q = 158, i = 0; q < VILLAGE - 4; q += 21, i++) { const side = i % 2 ? 1 : -1; if (free(q - 1, q + 1, side)) { lantern(q, side); take(q - 1, q + 1, side); } }
  }
}
