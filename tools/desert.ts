/**
 * Is open desert worth leaving the track for? Drives a stage with a band (docs/DUST-RUN.md) on several lines, with the physics, the rescue and the rolling restart of the game; no picture.
 *   bun tools/desert.ts [dunes-1] [--cars vesper,brolly] [--search 300] [--line "0:-1010 20:-600 ..."] [--skill 1]
 * track = the drawn line; fork = the same with the other way of the fork; straight = dead ahead over whatever lies there, and never lifting for sand or stones; ace = the best line that --search finds
 * by trying (what somebody finds who knows the desert), beginning with --line if there is one. --line: one of your own, x:n in metres on the map, n to the north. Seconds, top speed, seconds and metres in the air, how often fetched back, knocks.
 */
import type { CarId, Controls, RoadData, SimEvent, VehicleState } from '../src/contracts.ts';
import { Rescue, room } from '../src/game/rescue.ts';
import { Rng } from '../src/shared/rng.ts';
import { clamp, lerp, wrapPi } from '../src/shared/mathx.ts';
import { createBot, createVehicle } from '../src/sim/index.ts';
import { createGround, generateStage, stageById } from '../src/stage/index.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; };
const id = args[0]?.startsWith('--') || !args[0] ? 'dunes-1' : args[0], stage = await generateStage(stageById(id)!), ground = createGround(stage), road = stage.road, DT = 1 / 120, skill = Number(opt('skill', '1'));
type Way = [x: number, n: number][];

/** a line over open ground as a road of its own, so that the computer can drive it: a soft curve through the points, a sample every metre, slopes and sand as they lie there */
function lay(points: Way): RoadData {
  const P = [points[0]!, ...points, points.at(-1)!], fine: Way = []; for (let i = 1; i < P.length - 2; i++) for (let q = 0; q < 200; q++) { const t = q / 200, f = (j: 0 | 1) => { const [a, b, c, d] = [P[i - 1]![j], P[i]![j], P[i + 1]![j], P[i + 2]![j]]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }; fine.push([f(0), f(1)]); }
  const line: Way = [fine[0]!]; let left = 1; for (let i = 1; i < fine.length; i++) { let [x, n] = fine[i - 1]!; const [X, N] = fine[i]!; let d = Math.hypot(X - x, N - n); while (d >= left) { const k = left / d; x += (X - x) * k; n += (N - n) * k; d -= left; line.push([x, n]); left = 1; } left -= d; }
  const count = line.length, f = () => new Float32Array(count), hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 } as any, r: RoadData = { count, s0: 0, length: count, x: Float32Array.from(line, p => p[0]), y: f(), z: Float32Array.from(line, p => -p[1]), psi: f(), k: f(), grade: f(), bank: f(), halfL: f().fill(4), halfR: f().fill(4), surface: new Uint8Array(count) };
  for (let i = 0; i < count; i++) { const a = Math.max(0, i - 2), b = Math.min(count - 1, i + 2); r.psi[i] = Math.atan2(-(r.x[b]! - r.x[a]!), -(r.z[b]! - r.z[a]!)); ground.sample(r.x[i]!, r.z[i]!, hit); r.y[i] = hit.y; r.surface[i] = hit.surface; }
  for (let i = 0; i < count; i++) { const a = Math.max(0, i - 6), b = Math.min(count - 1, i + 6), c = Math.max(0, i - 2), d = Math.min(count - 1, i + 2); r.k[i] = wrapPi(r.psi[b]! - r.psi[a]!) / (b - a); r.grade[i] = (r.y[d]! - r.y[c]!) / (d - c); } return r;
}
interface Run { /** mph and metres above the track's lowest place, every 50 metres */ pace: string[]; time: number; top: number; air: number; far: number; fetched: number; knocks: number; out: number; where: string }
/** `line`: null = the road itself, with or without the other way of the fork */
function drive(line: RoadData | null, car: CarId, aside = false, bold = false): Run {
  const v = createVehicle(stage, ground, car), c = v.state, bots = [line ?? road, stage.joker ?? road].map(r => createBot({ ...stage, road: bold ? { ...r, surface: new Uint8Array(r.count).fill(road.surface[0]!), grade: new Float32Array(r.count) } : r }, skill, car)), rescue = new Rescue(), events: SimEvent[] = [], out: Run = { pace: [], time: 0, top: 0, air: 0, far: 0, fetched: 0, knocks: 0, out: 0, where: '' };
  v.place(0); let at = 0, resetAt = 0, hop = 0, calm = 0, last = 0; const own: VehicleState = { ...c };
  while (c.s < road.length && out.time < 400) {
    const lane = c.joker && stage.joker || road, i = clamp(Math.round(c.s - road.s0), 0, road.count - 1); let k: Controls;
    if (line) { const near = (q: number) => (line.x[q]! - c.pos[0]) ** 2 + (line.z[q]! - c.pos[2]) ** 2; for (let q = Math.max(0, at - 40); q < Math.min(line.count, at + 60); q++) if (near(q) < near(at)) at = q; const psi = line.psi[at]!, dx = c.pos[0] - line.x[at]!, dz = c.pos[2] - line.z[at]!; Object.assign(own, c, { s: at - (dx * Math.sin(psi) + dz * Math.cos(psi)), d: dx * Math.cos(psi) - dz * Math.sin(psi) }); k = bots[0]!.control(own, DT); }
    else { k = bots[0]!.control(c, DT); if (stage.joker && aside && (c.joker || stage.joker.x[i + 24] !== road.x[i + 24])) { const j = stage.joker, psi = j.psi[i]!, dx = c.pos[0] - j.x[i]!, dz = c.pos[2] - j.z[i]!; Object.assign(own, c, c.joker ? {} : { s: i + road.s0 - (dx * Math.sin(psi) + dz * Math.cos(psi)), d: dx * Math.cos(psi) - dz * Math.sin(psi) }); k = bots[1]!.control(own, DT); } }
    events.length = 0; v.step(DT, k, events); out.time += DT; calm -= DT; const flat = Math.hypot(c.vel[0], c.vel[2]); out.top = Math.max(out.top, flat); if (c.s > out.pace.length * 50) out.pace.push(`${(flat * 2.237).toFixed(0)}${c.airTime > 0 ? '^' : ''}`); if (c.airTime > 0) { out.air += DT; hop += flat * DT; out.far = Math.max(out.far, hop); } else hop = 0;
    for (const e of events) if (e.type === 'impact' && e.kind >= 0 && e.speed > 3 && calm <= 0) { out.knocks++; calm = 1; }
    const j = clamp(Math.round(c.s - road.s0), 0, road.count - 1), inside = Math.abs(c.d) <= room(lane, j, c.d); if (!inside) { if (!out.out || c.s > last + 40) out.where += ` ${c.s.toFixed(0)} m, ${c.d.toFixed(0)} beside${c.joker ? ' the other way' : ''};`; last = c.s; out.out += DT; } else if (!c.upsideDown && c.airTime === 0) resetAt = c.s;
    if (rescue.step(c, k, lane, ground, DT) !== 'no') { out.fetched++; v.place(resetAt, 0, false, 14); rescue.clear(); if (line) at = 0; if (line) for (let q = 0; q < line.count; q += 5) if ((line.x[q]! - c.pos[0]) ** 2 + (line.z[q]! - c.pos[2]) ** 2 < (line.x[at]! - c.pos[0]) ** 2 + (line.z[at]! - c.pos[2]) ** 2) at = q; }
  }
  return out;
}
const say = (name: string, r: Run) => { console.log(`${name.padEnd(22)} ${r.time >= 400 ? ' never' : r.time.toFixed(1).padStart(6)} s   top ${(r.top * 2.23694).toFixed(0).padStart(3)} mph   air ${r.air.toFixed(1).padStart(4)} s, longest ${r.far.toFixed(0).padStart(3)} m   fetched ${r.fetched}   knocks ${r.knocks}   outside ${r.out.toFixed(1)} s${r.where && ':' + r.where}`); if (args.includes('--pace')) console.log('   mph every 50 m: ' + r.pace.join(' ')); };
const first: [number, number] = [road.x[-road.s0]!, -road.z[-road.s0]!], end = Math.round(road.length - road.s0), last: [number, number] = [road.x[end]!, -road.z[end]!], beyond: [number, number] = [road.x[end + 120]!, -road.z[end + 120]!], before: [number, number] = [road.x[0]!, -road.z[0]!];
const over = (xs: number[]): Way => [before, first, ...xs.map((x, i): [number, number] => [x, lerp(first[1], last[1], (i + 1) / (xs.length + 1))]), last, beyond];
const given = opt('line', '').split(/\s+/).filter(Boolean).map(p => p.split(':').map(Number) as [number, number]), N = 24, ahead = Array.from({ length: N }, (_, i) => lerp(first[0], last[0], (i + 1) / (N + 1)));
for (const car of opt('cars', 'vesper').split(',') as CarId[]) {
  console.log(car); say('track', drive(null, car)); if (stage.joker) say('fork, the other way', drive(null, car, true)); say('straight, bold', drive(lay(over(ahead)), car, false, true)); say('straight, careful', drive(lay(over(ahead)), car));
  if (given.length) say('your line', drive(lay([before, ...given, beyond]), car));
  const tries = Number(opt('search', '0')); if (tries) { // one point after the other is moved a little; what is quicker stays
    const rng = new Rng(Number(opt('seed', '7')), 7), cost = (r: Run) => r.time + 8 * r.fetched + r.out; let xs = given.length ? ahead.map((_, i) => { const n = lerp(first[1], last[1], (i + 1) / (N + 1)), q = clamp(given.findIndex(p => p[1] > n), 1, given.length - 1), [a, b] = [given[q - 1]!, given[q]!]; return lerp(a[0], b[0], (n - a[1]) / (b[1] - a[1])); }) : ahead, best = drive(lay(over(xs)), car);
    for (let t = 0; t < (given.length ? 0 : tries / 4); t++) { const swing = [2, 3, 4, 5, 6, 7].map(q => [q, rng.range(-1, 1) * 34, rng.range(0, 6.28)] as const), next = ahead.map((x, i) => x + swing.reduce((a, [q, w, p]) => a + w / 2 * (Math.sin(q * Math.PI * (i + 1) / (N + 1) + p) - Math.sin(p) * (1 - (i + 1) / (N + 1))), 0) * Math.min(1, i / 3, (N - i) / 3)), r = drive(lay(over(next)), car); if (cost(r) < cost(best)) { best = r; xs = next; } } // first quite different ones
    for (let t = 0; t < tries; t++) { const i = rng.int(0, N - 1), wide = rng.int(0, 2), by = rng.range(-1, 1) * (t < tries / 2 ? 26 : 10), next = xs.map((x, q) => x + by * Math.max(0, 1 - Math.abs(q - i) / (wide + 1))), r = drive(lay(over(next)), car); if (cost(r) < cost(best)) { best = r; xs = next; } }
    say('ace', best); console.log('  --line "' + over(xs).slice(1, -1).map(([x, n]) => `${x.toFixed(0)}:${n.toFixed(0)}`).join(' ') + '"');
  }
}
process.exit(0);
