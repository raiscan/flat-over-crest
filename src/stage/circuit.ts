import { Surface, type RoadData, type StageData, type SurfaceId } from '../contracts.ts';
import { clamp, lerp, smoothstep } from '../shared/mathx.ts';
import { datan2, dcos, dsin, wrap } from './dmath.ts';
import { ring, tangent, type Point } from './lap.ts';
import type { Branch } from './carve.ts';
import { RUN_OUT, RUN_UP, corner, type Route, type Seg } from './route.ts';

/**
 * A rallycross circuit, drawn by hand: a short lap that is driven several times, part tar and part loose, with a second, longer way round one of its corners
 * (the joker), which everybody has to take once in a race. x to the east, z to the south, metres before the whole map is brought to its length.
 */
export interface CircuitPlan {
  length: number; /** how often it is driven in a final */ laps: number; /** the line, on the straight that leads from the last bend to the first */ start: [number, number]; bends: Point[];
  /** half the width of the road, and at the start */ half: number; grid: number;
  /** loose stretches: from, to, metres along the lap */ loose: [number, number, SurfaceId][];
  /** where the car is thrown up: metres along the lap, half as long as the hump, how high */ humps: [number, number, number][];
  /** the longer way: leaves the road at `from`, swings out over `ease` metres until it runs `out` metres to the right of it (negative: left), on the outside of the bends, and is back at `to`; half its width.
   * `through`: it has points and bends of its own instead, leaves on the side `out` says, crosses the road on the level and comes back from the other side */
  joker: { from: number; to: number; out: number; ease: number; half: number; through?: readonly Point[] };
  /** still water that the longer way goes through: its middle in metres along that way, half its length and half its width, how far to the outside it lies, and whether a bridge of planks leads over it */ pond?: { at: number; long: number; wide: number; off: number; bridge?: true };
  /** a floor of boards somewhere on the longer way, for a house one drives through: its middle and half its length, metres along that way */ floor?: { at: number; long: number };
  splits: number[]; names: [number, string][];
  /** what the longer way is made of, for the wheels: gravel unless it says so; how wet the loose parts are and how deep the ruts in them, 0..1 */ earth?: SurfaceId; damp?: number; ruts?: number;
}
export interface Lane { x: Float32Array; z: Float32Array; psi: Float32Array; count: number; /** humps: so much higher than the ground lies there, metres */ up?: Float32Array }
/** a second way beside the road: the longer one of a circuit, or one side of a fork in open country */
export interface Aside { plan: Pick<CircuitPlan, 'joker' | 'pond' | 'floor' | 'earth' | 'damp'>; joker(road: RoadData): Lane }
/** in open country: one of the forks */
export interface Fork { from: number; to: number; half: number; lane(road: RoadData): Lane }
export interface Circuit { plan: CircuitPlan; readonly route: Route; /** the scale of the map */ readonly k: number; half(s: number): number; surface(s: number): SurfaceId | null; joker(road: RoadData): Lane }

const round = (s: number, L: number) => ((s % L) + L) % L;
export function circuit(plan: CircuitPlan): Circuit {
  const L = plan.length; let made: ReturnType<typeof ring> | null = null; const ringed = () => made ??= ring(plan.bends, plan.start, L); // not before somebody asks: the files need each other
  return {
    plan, get route() { return ringed().route; }, get k() { return ringed().k; },
    half: s => { const q = round(s, L), near = Math.min(q, L - q); return lerp(plan.grid, plan.half, smoothstep(55, 110, near)); },
    surface: s => plan.loose.find(([a, b]) => { const q = round(s, L); return q >= a && q < b; })?.[2] ?? null,
    joker(road) {
      const { from, to, out, ease } = plan.joker, raw: [number, number][] = [];
      if (plan.joker.through) raw.push(...through(road, from + RUN_UP, to + RUN_UP, plan.joker.through, ringed().k));
      else for (let s = from; s <= to; s++) { const i = s + RUN_UP, d = out * smoothstep(0, ease, Math.min(s - from, to - s)); raw.push([road.x[i]! + dcos(road.psi[i]!) * d, road.z[i]! - dsin(road.psi[i]!) * d]); }
      return paced(raw);
    },
  };
}
/** a point every metre, and which way it goes there */
export function paced(raw: [number, number][]): Lane {
  const line: [number, number][] = [raw[0]!]; let left = 1;
  for (let i = 1; i < raw.length; i++) { let [x, z] = raw[i - 1]!; const [X, Z] = raw[i]!; let d = Math.sqrt((X - x) ** 2 + (Z - z) ** 2); while (d >= left) { const f = left / d; x += (X - x) * f; z += (Z - z) * f; d -= left; line.push([x, z]); left = 1; } left -= d; }
  line.push(raw[raw.length - 1]!);
  const n = line.length, x = Float32Array.from(line, p => p[0]), z = Float32Array.from(line, p => p[1]), psi = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); psi[i] = datan2(-(x[b]! - x[a]!), -(z[b]! - z[a]!)); if (i) psi[i] = psi[i]! - 2 * Math.PI * Math.round((psi[i]! - psi[i - 1]!) / (2 * Math.PI)); }
  return { x, z, psi, count: n };
}
/** From the road at one place to the road at another, over these points: a point every half a metre. It leaves and comes back along the road, so the first and the last bend are its own */
export function through(road: RoadData, a: number, b: number, points: readonly Point[], k: number, /** metres that it still runs along the road, and the radius of the first and the last bend */ LEAD = 22, turn = 50): [number, number][] {
  const ahead = (i: number, d: number): [number, number] => [road.x[i]! - dsin(road.psi[i]!) * d, road.z[i]! - dcos(road.psi[i]!) * d], P: Point[] = [[road.x[a]!, road.z[a]!, 0], [...ahead(a, LEAD), turn], ...points.map(([x, z, r]): Point => [x * k, z * k, r * k]), [...ahead(b, -LEAD), turn], [road.x[b]!, road.z[b]!, 0]], n = P.length;
  const gap = (i: number) => Math.sqrt((P[i + 1]![0] - P[i]![0]) ** 2 + (P[i + 1]![1] - P[i]![1]) ** 2), head = (i: number) => datan2(-(P[i + 1]![0] - P[i]![0]), -(P[i + 1]![1] - P[i]![1])), segs: Seg[] = []; let left = gap(0);
  for (let i = 1; i < n - 1; i++) { const turn = wrap(head(i) - head(i - 1)), angle = Math.abs(turn), room = i === 1 ? gap(0) * 0.96 : i === n - 2 ? gap(i) * 0.96 : 1e9, near = Math.min(room, 0.485 * Math.min(i > 1 ? gap(i - 1) : 1e9, i < n - 2 ? gap(i) : 1e9)); let R = P[i]![2], c = corner(R, angle, turn > 0 ? 1 : -1), t = tangent(c, angle); for (let q = 0; q < 60 && t > near; q++) { R *= 0.93; c = corner(R, angle, turn > 0 ? 1 : -1); t = tangent(c, angle); } segs.push({ len: left - t, k0: 0, k1: 0 }, ...c); left = gap(i) - t; }
  segs.push({ len: left, k0: 0, k1: 0 }); const out: [number, number][] = [[P[0]![0], P[0]![1]]]; let [x, z] = P[0]!, psi = head(0);
  for (const g of segs) { const m = Math.max(1, Math.round(g.len / 0.5)), d = g.len / m; for (let i = 0; i < m; i++) { const c = g.k0 + (g.k1 - g.k0) * (i + 0.5) / m, w = psi + c * d / 2; x -= dsin(w) * d; z -= dcos(w) * d; psi += c * d; out.push([x, z]); } }
  const ex = P[n - 1]![0] - x, ez = P[n - 1]![1] - z, all = out.length - 1; return out.map(([u, v], i) => [u + ex * i / all, v + ez * i / all]); // what is left over is shared out
}
/** how sharply a lane bends at the most, 1/m */
export const sharpest = (l: Lane): number => { let m = 0; for (let i = 4; i < l.count - 4; i++) m = Math.max(m, Math.abs(l.psi[i + 4]! - l.psi[i - 4]!) / 8); return m; };

/** in open country: so much room there is beside the other way of a fork at the least, metres */
const APRON = 88;
type Lines = 'x' | 'y' | 'z' | 'psi' | 'k' | 'grade' | 'bank' | 'halfL' | 'halfR';
const LINES: Lines[] = ['x', 'y', 'z', 'psi', 'k', 'grade', 'bank', 'halfL', 'halfR'];
/**
 * The same lap so many times, as one long road that lies on itself. Braking points, gaps, splits and the film need to know nothing about laps then;
 * only whoever asks the ground where a car is has to add the laps before (`follow` in src/sim/vehicle.ts).
 */
export function unroll(once: RoadData, laps: number): RoadData {
  const L = once.length, count = RUN_UP + laps * L + RUN_OUT, turn = once.psi[RUN_UP + L]! - once.psi[RUN_UP]!, out = { ...once, count, length: laps * L, lap: L, surface: new Uint8Array(count) }; for (const a of LINES) out[a] = new Float32Array(count);
  for (let i = 0; i < count; i++) { const n = i < RUN_UP + L ? 0 : Math.floor((i - RUN_UP) / L), q = i - n * L; for (const a of LINES) out[a][i] = once[a][q]!; out.psi[i] = once.psi[q]! + n * turn; out.surface[i] = once.surface[q]!; }
  return out;
}
/** the road with the longer way in place of the corner it goes round, on as many metres as that corner has: whoever is there is as far as the car beside them on the road */
export function longer(once: RoadData, lane: Branch, earth: SurfaceId = Surface.Gravel): RoadData {
  const out = { ...once, surface: once.surface.slice() }; for (const a of LINES) out[a] = once[a].slice(); const from = lane.s, to = lane.to!, n = to - from, m = lane.count - 1, step = m / n;
  const at = (a: Float32Array, q: number) => { const f = clamp(q, 0, m), i = Math.min(m - 1, f | 0); return lerp(a[i]!, a[i + 1]!, f - i); }, whole = 2 * Math.PI * Math.round((once.psi[from + RUN_UP]! - lane.psi[0]!) / (2 * Math.PI));
  if (once.wide) out.wide = [once.wide[0].slice(), once.wide[1].slice()]; // in open country both ways share one band, whose edges stay where they are
  for (let q = 1; q < n; q++) { const i = from + RUN_UP + q, w = q * step; out.x[i] = at(lane.x, w); out.y[i] = at(lane.y, w); out.z[i] = at(lane.z, w); out.psi[i] = at(lane.psi, w) + whole; out.k[i] = (at(lane.psi, w + 3) - at(lane.psi, w - 3)) / 6; out.grade[i] = (at(lane.y, w + 1) - at(lane.y, w - 1)) / 2; out.bank[i] = 0; out.halfL[i] = out.halfR[i] = lane.half; out.surface[i] = earth; if (out.wide) { const off = (out.x[i]! - once.x[i]!) * dcos(once.psi[i]!) - (out.z[i]! - once.z[i]!) * dsin(once.psi[i]!); out.wide[0][i] = Math.max(APRON, once.wide![0][i]! + off); out.wide[1][i] = Math.max(APRON, once.wide![1][i]! - off); } }
  return out;
}
/** laps of a heat; the final has as many as the circuit says */
export const HEAT = 1;
/** the same circuit for a shorter race: the road just ends sooner */
export function shorter(stage: StageData, laps: number): StageData {
  const { lap } = stage.road; if (!lap || laps * lap >= stage.road.length) return stage; const length = laps * lap; return { ...stage, whole: stage.road.length, road: { ...stage.road, length }, joker: stage.joker && { ...stage.joker, length }, splits: stage.splits.filter(s => s < length) };
}
/** The same circuit for a heat: one lap, and the longer way is shut. Nobody has to take it, nobody can: for the laps, the drivers of the computer and the map there is none, and at both ends of it stands what `shut` says */
export function heatOf(stage: StageData): StageData {
  const { joker: _, crossing: __, ...rest } = { whole: stage.road.length, ...shorter(stage, HEAT) }, { circles, segments } = stage.colliders, more = stage.shut?.segments ?? new Float32Array(0), all = new Float32Array(segments.length + more.length); all.set(segments); all.set(more, segments.length);
  return { ...rest, colliders: { circles, segments: all } };
}
/** nobody may take the longer way now */
export const isShut = (stage: StageData): boolean => !!stage.shut && !stage.joker;
/** what the generator has made of one lap, for a race over so many */
export function overLaps(stage: StageData, lane: Branch, { laps, earth }: CircuitPlan): StageData {
  const once = stage.road, L = once.length; return { ...stage, once, ...lane.cross && { crossing: { road: lane.cross.s, lane: lane.s + lane.cross.q / (lane.count - 1) * (lane.to! - lane.s), x: once.x[lane.cross.s + RUN_UP]!, z: once.z[lane.cross.s + RUN_UP]! } }, road: unroll(once, laps), joker: unroll(longer(once, lane, earth), laps), splits: Array.from({ length: laps - 1 }, (_, i) => (i + 1) * L), notes: [],
    cameras: Array.from({ length: laps }, (_, i) => stage.cameras.map(c => ({ ...c, s: c.s + i * L }))).flat() }; // the same men with the same tripods, once for every lap
}
