import { Hit, type PropPlacement } from '../../contracts.ts';
import { clamp } from '../../shared/mathx.ts';
import type { Circuit } from '../circuit.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';

/** rows of the grandstand, metres from one to the next and up (art/place_island/props.py), and half its length */
const ROWS = 5, STEP = 0.82, RISE = 0.46, LONG = 8;
/** half the length of a piece of tyre wall */
const PIECE = 1;
/** a plastic barrier with the gap to the next one; tape hangs so far before the row, for whoever comes along the road */
const BLOCK = 1.24, BEFORE = 1.5, /** so many metres further from the nose is its outer end */ SLANT = 9;

/** strings of flags from pole to pole along the road, so far beyond its edge; where somebody has taken the roadside already they hang behind it */
export function bunting(k: Kit, s0: number, s1: number, side: -1 | 1, off: number): void {
  for (let s = s0 + 6.6; s + 6.6 <= s1 + 0.1; s += 13.2) { const p = k.at(s, side * (k.half(s, side) + off)); k.props.push({ type: 'bunting', x: p.x, y: p.y, z: p.z, yaw: p.psi + Math.PI / 2, s, d: side * (k.half(s, side) + off), seed: k.rng.int(0, 65535) }); for (const e of [-6.5, 6.5]) k.zones.push({ x: p.x - dsin(p.psi) * e, z: p.z - dcos(p.psi) * e, r: 1.4 }); }
}

/** a wooden fence so far beyond the edge of the road, for somebody to look over */
export function fence(k: Kit, s0: number, s1: number, side: -1 | 1, off: number): void {
  const path = k.run(s0, s1, s => side * (k.half(s, side) + off), 3), s = (s0 + s1) / 2, d = side * (k.half(s, side) + off), m = k.at(s, d); k.take(s0, s1, side);
  k.props.push({ type: 'fence', x: m.x, y: m.y, z: m.z, yaw: m.psi, s, d, path, seed: 7 }); k.clearRun(path, 1); k.solidRun(path, 0.06, 0.8, Hit.Fence);
}

/** What every circuit needs: boards that say where the joker goes off, walls of tyres where the road divides and on the outside of the tight bends, and stands full of people */
export function dressCircuit(k: Kit, when: 'first' | 'last', circuit: Circuit, stands: readonly (readonly [s: number, side: -1 | 1])[], /** where the tyres of the tight bends stand: outside, for whoever slides off, or inside, for whoever cuts them */ tyres: 'outside' | 'inside' = 'outside'): void {
  if (when === 'last') return;
  const { rng, props, zones, out, at, half } = k, { from, to, out: gap, ease, half: lane } = circuit.plan.joker, side: 1 | -1 = gap < 0 ? -1 : 1, first = side, away = Math.abs(gap);
  const aside = k.carver.plan.branches.find(b => b.to !== undefined)!, { cross } = aside;
  /** metres from the middle of the road to the middle of the longer way */
  const apart = (s: number) => { if (cross) { const p = at(s, 0), [a, b] = s < cross.s - 20 ? [0, cross.q] : [cross.q, aside.count - 1]; let d = 1e9; for (let q = a!; q <= b!; q++) d = Math.min(d, (aside.x[q]! - p.x) ** 2 + (aside.z[q]! - p.z) ** 2); return Math.sqrt(d); } const q = clamp(Math.min(s - from, to - s) / ease, 0, 1); return away * q * q * (3 - 2 * q); };
  const wall = (path: [number, number][]) => { // from point to point, in whole pieces
    for (let i = 1; i < path.length; i++) { const [x0, z0] = path[i - 1]!, [x1, z1] = path[i]!, dx = x1 - x0, dz = z1 - z0, len = Math.sqrt(dx * dx + dz * dz); if (len < 0.6 || len > 5) continue;
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, y = k.ground.height(x, z); props.push({ type: 'tyres', x, y: y - 0.03, z, yaw: Math.atan2(-dz, dx), s: 0, d: 0, seed: rng.int(0, 65535) }); out.segment(x0, z0, x1, z1, 0.55, y + 0.75, Hit.Barrier); zones.push({ x, z, r: 1.9 }); } };
  const point = (s: number, d: number): [number, number] => { const p = at(s, d); return [p.x, p.z]; };

  // ---- the fork: a board in front of it on the outside, one more in the wedge, and tyres round the wedge at both ends
  /** the longer way leaves at an angle: so much further from its middle, measured across the road, is its edge. Soggy Bottom, whose tyres stand inside, was built without it and stays as it is */
  const lean = (s: number) => cross || tyres === 'inside' ? 1 : Math.sqrt(1 + ((apart(s + 1) - apart(s - 1)) / 2) ** 2), beyond = (s: number) => (lane + 1.15) * lean(s);
  const nose = (dir: 1 | -1, side: 1 | -1) => { // where there is room for a wall between the two
    for (let q = 0; q < ease; q++) { const s = dir > 0 ? from + q : to - q; if (apart(s) - half(s, side) - beyond(s) > 1.45) return s; } return dir > 0 ? from + ease : to - ease; };
  const board = (s: number, d: number) => { const p = at(s, d); props.push({ type: side > 0 ? 'joker_R' : 'joker_L', x: p.x, y: p.y, z: p.z, yaw: p.psi + Math.PI, s, d, seed: 1 }); for (const e of [-1.45, 1.45]) out.circle(p.x + dcos(p.psi) * e, p.z - dsin(p.psi) * e, 0.12, p.y + 3, Hit.Post); zones.push({ x: p.x, z: p.z, r: 3.2 }); };
  board(from - 26, side * (half(from - 26, side) + 3.4));
  for (const dir of [1, -1] as const) {
    const side = cross && dir < 0 ? cross.back as 1 | -1 : first, s = nose(dir, side), inner = (q: number) => side * (half(q, side) + 1.15), outer = (q: number) => side * (apart(q) - beyond(q)), arm = 5, road: [number, number][] = [], longer: [number, number][] = [];
    for (let i = 0; i <= arm; i++) { const q = s + dir * (0.6 + i * 2 * PIECE); road.push(point(q, inner(q))); longer.push(point(q, outer(q))); } wall([...road.reverse(), ...longer]); if (dir > 0) board(s + 5, side * (half(s + 5, side) + apart(s + 5) - lane) / 2);
  }

  if (k.spec.back) {
    const e = cross ? first > 0 ? -1 : 1 : first, q = nose(-1, e) - 5;
    k.backBoards = [to + 26, q].map((s, i) => {
      const d = e * (i ? (half(s, e) + apart(s) - lane) / 2 : half(s, e) + 3.4), p = at(s, d);
      return { type: e > 0 ? 'joker_L' : 'joker_R', x: p.x, y: p.y, z: p.z, yaw: p.psi, s: k.L - s, d: -d, seed: 1 };
    });
  }

  // ---- a heat has no longer way: a row of barriers slants across each end of it, from the nose of the tyres outwards and towards whoever comes along, tape before the row, and a red cross over every board that speaks of it.
  // None of this belongs to the circuit (`shut` in StageData): no die is thrown for it and nothing makes room for it, or the woods would grow otherwise
  const shut: PropPlacement[] = [], solid: number[] = [], height = (x: number, z: number) => k.ground.height(x, z);
  const row = ([x0, z0]: [number, number], [x1, z1]: [number, number], s: number, /** the side on which the tape hangs, seen from the first point to the second */ tape: 1 | -1) => {
    const len = Math.sqrt((x1 - x0) ** 2 + (z1 - z0) ** 2), ux = (x1 - x0) / len, uz = (z1 - z0) / len, yaw = datan2(-uz, ux), n = Math.floor(len / BLOCK), path: number[] = [];
    for (let i = 0; i < n; i++) { const o = (i + 0.5) * BLOCK, x = x0 + ux * o, z = z0 + uz * o, y = height(x, z); shut.push({ type: 'block' + (i & 1), x, y: y - 0.02, z, yaw, s, d: 0, seed: i * 97 + 5 }); solid.push(x - ux * 0.6, z - uz * 0.6, x + ux * 0.6, z + uz * 0.6, 0.22, y + 0.86, Hit.Block); }
    const bays = Math.max(2, Math.round((len + 1) / 2)); for (let i = 0; i <= bays; i++) { const o = -0.5 + (len + 1) * i / bays, x = x0 + ux * o - uz * BEFORE * tape, z = z0 + uz * o + ux * BEFORE * tape; path.push(x, height(x, z), z); }
    shut.push({ type: 'tape', x: path[0]!, y: path[1]!, z: path[2]!, yaw, s, d: 0, path, seed: 11 });
  };
  for (const dir of [1, -1] as const) {
    const side = cross && dir < 0 ? cross.back as 1 | -1 : first, s = nose(dir, side), far = s - dir * SLANT;
    let end = point(far, side * (apart(far) + (lane + 0.9) * lean(far))); if (cross) { // one with bends of its own leaves more steeply: its outer edge is where the lane itself says
      const m = at(far, 0); let q = 0, near = 1e9; for (let i = dir > 0 ? 0 : cross.q; i <= (dir > 0 ? cross.q : aside.count - 1); i++) { const d = (aside.x[i]! - m.x) ** 2 + (aside.z[i]! - m.z) ** 2; if (d < near) { near = d; q = i; } } const o = side * (lane + 1.3), psi = aside.psi[q]!; end = [aside.x[q]! + dcos(psi) * o, aside.z[q]! - dsin(psi) * o]; }
    row(point(s - dir * 0.6, side * (half(s, side) + 1.6)), end, s, side * dir as 1 | -1);
  }

  // ---- where it crosses the road: boards and a painted band before it on both, and low corners of tyres that say who goes where. From there on nothing stands higher than a tyre
  if (cross) {
    const by = (q: number, d: number) => { const psi = aside.psi[q]!, x = aside.x[q]! + dcos(psi) * d, z = aside.z[q]! - dsin(psi) * d; return { x, y: k.ground.height(x, z), z, psi }; }, sign = (p: { x: number; y: number; z: number; psi: number }, s: number, d: number) => { props.push({ type: 'crossing', x: p.x, y: p.y, z: p.z, yaw: p.psi + Math.PI, s, d, seed: 1 }); for (const e of [-0.8, 0.8]) out.circle(p.x + dcos(p.psi) * e, p.z - dsin(p.psi) * e, 0.12, p.y + 3, Hit.Post); zones.push({ x: p.x, z: p.z, r: 2.6 }); };
    const s = cross.s - 46, d = -first * (half(s, -first) + 2.6), q = cross.q - 46; sign(at(s, d), s, d); sign(by(q, first * (lane + 2.4)), from + q, first * 20); const road = k.track.road, set = lane + 2.2;
    if (k.backBoards) {
      const S = cross.s + 46, D = first * (half(S, first) + 2.6), Q = cross.q + 46, A = -first * (lane + 2.4);
      for (const [p, s, d] of [[at(S, D), S, D], [by(Q, A), from + (to - from) * Q / (aside.count - 1), A]] as const)
        k.backBoards.push({ type: 'crossing', x: p.x, y: p.y, z: p.z, yaw: p.psi, s: k.L - s, d: -d, seed: 1 });
    }
    for (const e of [-1, 1]) { const S = cross.s + Math.round(e * (lane + 3)), c = at(S, 0), i = k.ix(S); props.push({ type: 'stripes0', x: c.x, y: road.y[i]!, z: c.z, yaw: c.psi, s: S, d: 0, n: road.bank[i]!, seed: 1 }); const Q = cross.q + e * Math.round(half(cross.s, 1) + 3), l = by(Q, 0); props.push({ type: 'stripes1', x: l.x, y: aside.y[Q]! + 0.03, z: l.z, yaw: l.psi, s: from + Q, d: 0, seed: 1 }); }
    for (const e of [-1, 1]) for (const w of [-1, 1]) { let a = half(cross.s, e) + 5.2; const spot = (o: number): [number, number] => { const Q = Math.round(cross.q - o * first), t = by(clamp(Q, 0, aside.count - 1), w * set); return [t.x, t.z]; }, clear = ([x, z]: [number, number]) => { let d = 1e9; for (let s = cross.s - 30; s <= cross.s + 30; s++) { const m = at(s, 0); d = Math.min(d, Math.sqrt((m.x - x) ** 2 + (m.z - z) ** 2) - half(s, e)); } return d; }; while (clear(spot(e * a)) < 1.5 && a < 24) a += 0.5; /* along the longer way as far from the road as it takes, and beside it */ wall([spot(e * a), spot(e * (a + 4))]); }
    for (const e of [-1, 1]) { const Q = cross.q + Math.round(e * (half(cross.s, 1) + 8)), a = by(Q, -lane - 0.7), b = by(Q, lane + 0.7); row([a.x, a.z], [b.x, b.z], cross.s, e as 1 | -1); } // in a heat nobody turns off here either
    for (let q = cross.q - 44; q <= cross.q + 44; q += 6) { const p = by(clamp(q, 0, aside.count - 1), 0); zones.push({ x: p.x, z: p.z, r: 13 }); } for (let s = cross.s - 44; s <= cross.s + 44; s += 6) { const p = at(s, 0); zones.push({ x: p.x, z: p.z, r: 15 }); }
  }

  for (const p of props) if (/^(joker_.|crossing)$/.test(p.type)) shut.push({ type: 'shut', x: p.x, y: p.y, z: p.z, yaw: p.yaw, s: p.s, d: p.d, ...p.type === 'crossing' && { n: 0.56 } /* narrower; by the sea n = 1 is a boat */, seed: 1 });
  k.shut = { props: shut, segments: Float32Array.from(solid), from, to, side: cross ? 0 : side };

  // ---- tyres along the tight bends
  for (const b of k.bends) {
    if (b.radius > 26) continue; const o = tyres === 'outside' ? b.dir : -b.dir, a = b.apex, path: [number, number][] = []; if ((o === side || cross) && b.s1 > from && b.s0 < to) continue; /* there the longer way runs */
    for (let s = a - 4; s <= Math.min(b.s1 + 10, k.L - 6); s += 2 * PIECE / (tyres === 'outside' ? 1 + Math.abs(k.track.road.k[k.ix(s)]!) * (half(s, o) + 4.2) : 1) /* out there a metre of road is longer */) path.push(point(s, o * (half(s, o) + 4.2))); if (path.length < 3 || !k.free(a - 6, b.s1 + 11, o)) continue; k.take(a - 6, b.s1 + 11, o); wall(path);
  }

  // ---- and ducks, on the side of the pond where nobody drives
  if (circuit.plan.pond && !circuit.plan.pond.bridge) for (const p of k.carver.plan.pools) for (let i = 0; i < 6; i++) { const q = 2 + rng.int(0, p.count - 5), psi = Math.atan2(-(p.x[q + 1]! - p.x[q - 1]!), -(p.z[q + 1]! - p.z[q - 1]!)), d = p.side * p.half[q]! * rng.range(0.25, 0.72), x = p.x[q]! + dcos(psi) * d, z = p.z[q]! - dsin(psi) * d; props.push({ type: 'duck', x, y: p.y, z, yaw: rng.range(0, 6.28), s: p.s, d: 0, n: 1, seed: rng.int(0, 65535) }); }

  // ---- the stands; every row has its people
  for (const [mid, way] of stands) {
    const off = 6.4, D = way * (half(mid, way) + off + 2.7), p = at(mid, D), yaw = p.psi + way * Math.PI / 2, cs = dcos(yaw), sn = dsin(yaw); let y = 1e9; for (const u of [-LONG, 0, LONG]) for (const v of [-2.4, 0, 2]) y = Math.min(y, k.ground.height(p.x + cs * u + sn * v, p.z - sn * u + cs * v)); k.take(mid - LONG - 2, mid + LONG + 2, way);
    props.push({ type: 'stand', x: p.x, y, z: p.z, yaw, s: mid, d: D, seed: 3 }); out.segment(p.x - cs * LONG, p.z + sn * LONG, p.x + cs * LONG, p.z - sn * LONG, 2.5, y + 4.5, Hit.Building); for (const u of [-6, 0, 6]) zones.push({ x: p.x + cs * u, z: p.z - sn * u, r: 5 });
    for (let i = 0; i < ROWS; i++) { const v = -2.15 + i * STEP, floor = y + 0.335 + i * RISE, path: number[] = []; for (const u of [-LONG + 0.5, 0, LONG - 0.5]) path.push(p.x + cs * u + sn * v, floor, p.z - sn * u + cs * v); props.push({ type: 'crowd', x: path[3]!, y: floor, z: path[5]!, yaw, s: mid, d: D, path, floor, n: 12 + (i * 5) % 4, seed: rng.int(0, 65535) }); }
  }
}
