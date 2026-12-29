/**
 * The quickest sensible way over open country. The computer keeps to the track, and people do not: they cut across, over a dune or beside it, round the stones and the soft sand. So gold on the stages of Dust Run
 * (tools/dust.ts) is measured on a line that is looked for here: it begins as the track, is pushed about piece by piece, and whatever costs less time is kept.
 */
import type { CarId, GroundHit, Ground, RoadData, StageData } from '../src/contracts.ts';
import { Surface } from '../src/contracts.ts';
import { createBot, createVehicle } from '../src/sim/index.ts';
import { TEAM, surfaces, tuningFor, type Tuning } from '../src/sim/tuning.ts';
import { LEVELS } from '../src/shared/help.ts';

/** how much of the ground's grip goes into a bend, m/s² */
const HOLD = 7.4;

/** `cut`: so many metres beyond the edge of a road somebody goes who cuts a corner */
export function quickLine(stage: StageData, ground: Ground, cut = -0.5, /** how much humps and edges count */ humps = 1, /** how fast the car is at most, m/s */ FAST = 50): RoadData {
  const { road } = stage, L = road.length, open = !!road.wide && Math.max(...road.wide[0], ...road.wide[1]) > 25, /** metres between two knots of the line, and between two places at which its price is asked */ KNOT = open ? 50 : 14, ASK = open ? 5 : 2;
  /** how far the middle of a car may be beside the track: on a road as far as nobody fetches one back and nothing stands in the way, in open country the band */ const [toLeft, toRight] = [road.halfL, road.halfR].map((half, e) => half.map((v, i) => (open ? road.wide![e]![i]! - 4 : v + cut))) as [Float32Array, Float32Array];
  const hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 }, knots = Math.floor(L / KNOT) + 1, per = KNOT / ASK, { circles, segments } = stage.colliders;
  const things: [number, number, number][] = []; for (let i = 0; i < circles.length; i += 5) if (!open || circles[i + 2]! >= 0.1 /* out in the open a thin post is a tap, and with a row of lamps on both sides whoever goes round every one of them never leaves the track */) things.push([circles[i]!, circles[i + 1]!, circles[i + 2]! + (open ? 2 : 1.05)]); for (let i = 0; i < segments.length; i += 7) { const n = Math.ceil(Math.hypot(segments[i + 2]! - segments[i]!, segments[i + 3]! - segments[i + 1]!)); for (let q = 0; q <= n; q++) things.push([segments[i]! + (segments[i + 2]! - segments[i]!) * q / Math.max(1, n), segments[i + 1]! + (segments[i + 3]! - segments[i + 1]!) * q / Math.max(1, n), segments[i + 4]! + (open ? 2 : 1.05)]); }
  for (const p of stage.props) if (p.type === 'crowd' && p.path) for (let i = 0; i + 2 < p.path.length; i += 3) things.push([p.path[i]!, p.path[i + 2]!, 2.5]); // nobody drives through the people
  const cell = 16, near = new Map<string, [number, number, number][]>(); for (const t of things) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${Math.floor(t[0] / cell) + a},${Math.floor(t[1] / cell) + b}`; (near.get(k) ?? near.set(k, []).get(k)!).push(t); }
  /** metres beside the track at every knot; between them it runs softly */ const off = new Float64Array(knots), beside = (s: number): number => { const f = Math.max(0, Math.min(knots - 1.001, s / KNOT)), i = Math.floor(f), t = f - i, [a, b, c, d] = [off[Math.max(0, i - 1)]!, off[i]!, off[i + 1]!, off[Math.min(knots - 1, i + 2)]!]; return ((1 - t) ** 3 * a + (3 * t ** 3 - 6 * t * t + 4) * b + (-3 * t ** 3 + 3 * t * t + 3 * t + 1) * c + t ** 3 * d) / 6; };
  const point = (s: number): [number, number] => { const i = Math.max(0, Math.min(road.count - 1, Math.round(s - road.s0))), d = beside(s); return [road.x[i]! + Math.cos(road.psi[i]!) * d, road.z[i]! - Math.sin(road.psi[i]!) * d]; };
  /** seconds from knot to knot: length, bends, soft sand and water, slopes and edges, and whatever stands there */
  const price = (from: number, to: number): number => {
    let t = 0, a = point(from * KNOT - ASK), b = point(from * KNOT), y = ground.sample(b[0], b[1], hit).y, was = 0; for (let q = 1; q <= (to - from) * per; q++) {
      const s = from * KNOT + q * ASK, i = Math.round(s - road.s0), c = point(s), long = Math.hypot(c[0] - b[0], c[1] - b[1]), d = beside(s); if (i >= road.count) break; const u = Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])), k = Math.abs(u) / Math.max(1, long), h = ground.sample(c[0], c[1], hit), up = (h.y - y) / Math.max(1, long); y = h.y;
      t += long * Math.max(1 / FAST, Math.sqrt(k / (HOLD * surfaces[h.surface]![0]))) * (h.surface === Surface.SoftSand ? 2 : h.surface === Surface.Water ? 1.5 : 1 + 0.8 * Math.max(0, surfaces[h.surface]![4] - 0.045)) * (1 + 1.6 * Math.max(0, up)) + humps * 0.9 * Math.max(0, Math.abs(up - was) - 0.05); was = up;
      t += 0.5 * Math.max(0, -d - toLeft[i]!) + 0.5 * Math.max(0, d - toRight[i]!) + (road.k[i]! * -d > 0.7 ? 5 : 0); for (const [X, Z, r] of near.get(`${Math.floor(c[0] / cell)},${Math.floor(c[1] / cell)}`) ?? []) { const m = Math.hypot(X - c[0], Z - c[1]); if (m < r + (open ? 1.5 : 0.2)) t += 1.5 * (r + (open ? 1.5 : 0.2) - m); } a = b; b = c;
    } return t;
  };
  // begin on the track, then push it about, long pieces far and then short ones a little, and keep whatever is cheaper
  for (const far of open ? [48, 30, 30, 18, 18, 10, 10, 5, 5, 2.5, 2.5] : [3, 2, 2, 1.2, 1.2, 0.7, 0.7, 0.4, 0.4, 0.2]) for (const wide of [7, 5, 3, 2, 1]) for (let i = 1; i < knots; i++) { const a = Math.max(0, i - wide - 2), b = Math.min(knots - 1, i + wide + 2), before = price(a, b), keep = off.slice(a, b + 1); let best = before; let good: Float64Array | null = null; for (const push of [far, -far]) { for (let q = Math.max(1, i - wide + 1); q <= Math.min(knots - 1, i + wide - 1); q++) off[q] = keep[q - a]! + push * (0.5 + 0.5 * Math.cos(Math.PI * (q - i) / wide)); const now = price(a, b); if (now < best - 1e-6) { best = now; good = off.slice(a, b + 1); } off.set(keep, a); } if (good) off.set(good, a); }
  const line: [number, number][] = []; for (let s = 0; s <= L; s += ASK) line.push(point(s));
  // a way that turns softly, a point every metre, and on beyond the finish along the track
  for (let r = L + 20; r < L + 200; r += 20) { const i = Math.round(r - road.s0); if (i < road.count) line.push([road.x[i]!, road.z[i]!]); } const fine: [number, number][] = [line[0]!]; let left = 1; for (let i = 1; i < line.length; i++) { let [x, z] = line[i - 1]!; const [X, Z] = line[i]!; let d = Math.hypot(X - x, Z - z); while (d >= left) { const f = left / d; x += (X - x) * f; z += (Z - z) * f; d -= left; fine.push([x, z]); left = 1; } left -= d; }
  const n = fine.length, soften = (v: Float64Array, w: number) => { const sum = new Float64Array(n + 1); for (let i = 0; i < n; i++) sum[i + 1] = sum[i]! + v[i]!; return v.map((_, i) => { const r = Math.min(w, i, n - 1 - i); return (sum[i + r + 1]! - sum[i - r]!) / (2 * r + 1); }); }; let x = Float64Array.from(fine, p => p[0]), z = Float64Array.from(fine, p => p[1]); for (const w of open ? [5, 4] : [5, 4, 3]) { x = soften(x, w); z = soften(z, w); }
  const y = new Float32Array(n), surface = new Uint8Array(n), psi = new Float32Array(n), k = new Float32Array(n), grade = new Float32Array(n), bank = new Float32Array(n); for (let i = 0; i < n; i++) { const h = ground.sample(x[i]!, z[i]!, hit); y[i] = h.y; surface[i] = h.surface; const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); psi[i] = Math.atan2(-(x[b]! - x[a]!), -(z[b]! - z[a]!)); if (i) psi[i]! -= 2 * Math.PI * Math.round((psi[i]! - psi[i - 1]!) / (2 * Math.PI)); }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 5), b = Math.min(n - 1, i + 5); k[i] = (psi[b]! - psi[a]!) / (b - a); grade[i] = (y[b]! - y[a]!) / (b - a); } return { ...road, x: Float32Array.from(x), z: Float32Array.from(z), y, psi, k, grade, bank, surface, count: n, s0: 0, length: n - 1 } as unknown as RoadData;
}
/**
 * How long somebody needs who drives along it with the foot down wherever the bends allow it. The computer that knows the roads is no good at this: it lifts before every crest, and out here nobody does.
 * Whoever comes to grief somewhere begins again and is a little slower on the way there, as people are. `bold`: how much goes into a bend, m/s²; `light`: how light it lets the car get over a crest, in g, more than 1 flies
 */
export function quickTime(stage: StageData, ground: Ground, line: RoadData, bold: number, id: CarId, fit: Tuning, light = 9, /** a hand that keeps the wheels from spinning: whoever has light help is quicker on a long straight than somebody without */ held = false): number {
  const v = createVehicle(stage, ground, id, fit); if (held) v.setAids(LEVELS.light); const c = v.state, dt = 1 / 60, plan = new Float64Array(line.count), most = new Float64Array(line.count); for (let q = 0; q < line.count; q++) most[q] = Math.min(Math.sqrt(bold / Math.max(1e-4, Math.abs(line.k[q]!))), Math.sqrt(light * 9.81 / Math.max(1e-4, (line.grade[Math.max(0, q - 7)]! - line.grade[Math.min(line.count - 1, q + 7)]!) / 14)), 95);
  for (let again = 0; again < 16; again++) {
    for (let q = line.count - 1; q >= 0; q--) plan[q] = Math.min(most[q]!, Math.sqrt((plan[q + 1] ?? 1e3) ** 2 + 2 * 5.5)); v.place(0); let i = 0, grief = 0;
    for (let frame = 1; frame <= 60 * (30 + stage.road.length / 3) && grief < 45; frame++) {
      while (i < line.count - 2 && (line.x[i + 1]! - c.pos[0]) ** 2 + (line.z[i + 1]! - c.pos[2]) ** 2 <= (line.x[i]! - c.pos[0]) ** 2 + (line.z[i]! - c.pos[2]) ** 2) i++; const [x, y, z, w] = c.quat, psi = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)), j = Math.min(line.count - 1, i + Math.round(7 + c.speed * 0.5)), want = Math.atan2(-(line.x[j]! - c.pos[0]), -(line.z[j]! - c.pos[2])), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * 0.12, goal = plan[Math.min(line.count - 1, i + Math.round(c.speed * 0.3))]!, before = c.s;
      v.step(dt, { steer: Math.max(-1, Math.min(1, -err * 2.4)), throttle: c.speed < goal ? 1 : 0, brake: c.speed > goal + 1.5 ? 0.8 : 0, handbrake: 0, shiftUp: false, shiftDown: false }, []); if (c.upsideDown || Math.abs(err) > 1.6 || frame > 240 && c.speed < 6) grief++;
      if (c.s >= stage.road.length) return (frame - (c.s - stage.road.length) / Math.max(1e-3, c.s - before)) * dt;
    } for (let q = Math.max(0, i - 260); q < Math.min(line.count, i + 20); q++) most[q] = Math.min(most[q]!, plan[q]!, 60) * 0.85;
  } return Infinity;
}
/** The computer itself on that line, daring so many times as much as it does on the track; seconds, or Infinity if it comes to grief */
export function botTime(stage: StageData, ground: Ground, line: RoadData, dare: number, id: CarId = 'vesper', fit: Tuning = tuningFor(id, TEAM, false), limit = Infinity): number {
  const v = createVehicle(stage, ground, id, fit), c = v.state, bot = createBot({ ...stage, road: line }, 1, id, { ...fit, driver: { ...fit.driver, sprint: 200 /* it never plans for more than 114 mph otherwise, whatever the car can do */, minPace: fit.driver.minPace * dare, paceRange: fit.driver.paceRange * dare } }), dt = 1 / 60; v.place(0); let i = 0, slow = 0;
  for (let frame = 1; frame <= 60 * (30 + stage.road.length / 3); frame++) {
    const before = c.s, on = line === stage.road;
    let own = c;
    if (!on) {
      while (i < line.count - 2 && (line.x[i + 1]! - c.pos[0]) ** 2 + (line.z[i + 1]! - c.pos[2]) ** 2 <= (line.x[i]! - c.pos[0]) ** 2 + (line.z[i]! - c.pos[2]) ** 2) i++; const psi = line.psi[i]!, along = -(c.pos[0] - line.x[i]!) * Math.sin(psi) - (c.pos[2] - line.z[i]!) * Math.cos(psi);
      own = { ...c, s: i + Math.max(-0.5, Math.min(0.5, along)), d: (c.pos[0] - line.x[i]!) * Math.cos(psi) - (c.pos[2] - line.z[i]!) * Math.sin(psi) };
    }
    v.step(dt, bot.control(own, dt), []); if (Math.abs(c.d) > limit) return Infinity; if (c.upsideDown || frame > 240 && c.speed < 2) { if (++slow > 60) return Infinity; } if (c.s >= stage.road.length) return (frame - (c.s - stage.road.length) / Math.max(1e-3, c.s - before)) * dt;
  } return Infinity;
}
/** one way of driving a stage: which line, and how */
export interface Way { name: string; line: RoadData; time(id: CarId, fit: Tuning): number }
/** All ways that are tried. On a road the line keeps to it or cuts its corners, as far as nothing stands there; in open country it minds humps more or less, and is made for slow and for fast cars */
export function ways(stage: StageData, ground: Ground, fast: readonly number[] = [50, 70]): Way[] {
  const out: Way[] = [], open = !!stage.road.wide; for (const [cut, humps] of open ? [[0, 1], [0, 0.3], [0, 0.08]] as const : [[-0.5, 1], [8, 1]] as const) for (const most of open ? fast : [fast[0]!]) {
    const line = quickLine(stage, ground, cut, humps, most), name = open ? `humps ${humps}, for ${Math.round(most * 2.237)} mph` : cut > 0 ? 'cutting' : 'on the road'; for (const dare of [1.2, 1.4, 1.6, 1.8]) out.push({ name: `${name}, computer x${dare}`, line, time: (id, fit) => botTime(stage, ground, line, dare, id, fit) });
    if (open) for (const light of [9, 1.6]) for (const bold of [8.5, 11]) for (const held of [false, true]) out.push({ name: `${name}, foot down ${bold}, ${light} g${held ? ', held' : ''}`, line, time: (id, fit) => quickTime(stage, ground, line, bold, id, fit, light, held) });
  } return out;
}
/** The quickest of them: how good a drive can be */
export function quickest(all: readonly Way[], id: CarId = 'vesper', fit: Tuning = tuningFor(id, TEAM, false)): { time: number; way: Way; order: Way[] } { const done = all.map(way => ({ way, time: way.time(id, fit) })).sort((a, b) => a.time - b.time); return { ...done[0]!, order: done.map(d => d.way) }; }
if (import.meta.main) { // bun tools/quickline.ts dunes-1 [--car=bock] [--real] [--fit='{"gears":1}']: how much there is to be gained
  const { createGround, generateStage, stageById } = await import('../src/stage/index.ts'), { referenceTime } = await import('../src/sim/index.ts'), flag = (n: string) => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
  const real = process.argv.includes('--real'), who = (flag('car') ?? 'vesper') as CarId, fit = tuningFor(who, { ...TEAM, ...JSON.parse(flag('fit') ?? '{}') }, real); for (const id of process.argv.slice(2).filter(a => !a.startsWith('--'))) { const stage = await generateStage(stageById(id)!), ground = createGround(stage), t0 = performance.now(), track = referenceTime(stage, ground, 1, who, fit), { time, way } = quickest(ways(stage, ground), who, fit); console.log(id.padEnd(10), `the computer on the track ${track.toFixed(1)} s, the best line ${time.toFixed(1)} s = ${(time / track).toFixed(3)} (${way.name}); looked for in ${((performance.now() - t0) / 1000).toFixed(0)} s`); }
}
