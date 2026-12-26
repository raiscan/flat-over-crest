import { Hit } from '../../contracts.ts';
import { clamp } from '../../shared/mathx.ts';
import type { Circuit } from '../circuit.ts';
import { dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';

/** rows of the grandstand, metres from one to the next and up (art/place_island/props.py), and half its length */
const ROWS = 5, STEP = 0.82, RISE = 0.46, LONG = 8;
/** half the length of a piece of tyre wall */
const PIECE = 1;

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
  const { rng, props, zones, out, at, half } = k, { from, to, out: gap, ease, half: lane } = circuit.plan.joker, side = gap < 0 ? -1 : 1, away = Math.abs(gap);
  /** metres from the middle of the road to the middle of the longer way */
  const apart = (s: number) => { const q = clamp(Math.min(s - from, to - s) / ease, 0, 1); return away * q * q * (3 - 2 * q); };
  const wall = (path: [number, number][]) => { // from point to point, in whole pieces
    for (let i = 1; i < path.length; i++) { const [x0, z0] = path[i - 1]!, [x1, z1] = path[i]!, dx = x1 - x0, dz = z1 - z0, len = Math.sqrt(dx * dx + dz * dz); if (len < 0.6 || len > 5) continue;
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, y = k.ground.height(x, z); props.push({ type: 'tyres', x, y: y - 0.03, z, yaw: Math.atan2(-dz, dx), s: 0, d: 0, seed: rng.int(0, 65535) }); out.segment(x0, z0, x1, z1, 0.55, y + 0.75, Hit.Barrier); zones.push({ x, z, r: 1.9 }); } };
  const point = (s: number, d: number): [number, number] => { const p = at(s, d); return [p.x, p.z]; };

  // ---- the fork: a board in front of it on the outside, one more in the wedge, and tyres round the wedge at both ends
  const nose = (dir: 1 | -1) => { // where there is room for a wall between the two
    for (let q = 0; q < ease; q++) { const s = dir > 0 ? from + q : to - q; if (apart(s) - half(s, side) - lane > 2.6) return s; } return dir > 0 ? from + ease : to - ease; };
  const board = (s: number, d: number) => { const p = at(s, d); props.push({ type: side > 0 ? 'joker_R' : 'joker_L', x: p.x, y: p.y, z: p.z, yaw: p.psi + Math.PI, s, d, seed: 1 }); for (const e of [-1.45, 1.45]) out.circle(p.x + dcos(p.psi) * e, p.z - dsin(p.psi) * e, 0.12, p.y + 3, Hit.Post); zones.push({ x: p.x, z: p.z, r: 3.2 }); };
  board(from - 26, side * (half(from - 26, side) + 3.4));
  for (const dir of [1, -1] as const) {
    const s = nose(dir), inner = (q: number) => side * (half(q, side) + 1.15), outer = (q: number) => side * (apart(q) - lane - 1.15), arm = 5, road: [number, number][] = [], longer: [number, number][] = [];
    for (let i = 0; i <= arm; i++) { const q = s + dir * (0.6 + i * 2 * PIECE); road.push(point(q, inner(q))); longer.push(point(q, outer(q))); } wall([...road.reverse(), ...longer]); if (dir > 0) board(s + 5, side * (half(s + 5, side) + apart(s + 5) - lane) / 2);
  }

  // ---- tyres along the tight bends
  for (const b of k.bends) {
    if (b.radius > 26) continue; const o = tyres === 'outside' ? b.dir : -b.dir, a = b.apex, path: [number, number][] = []; if (o === side && b.s1 > from && b.s0 < to) continue; // there the longer way runs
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
