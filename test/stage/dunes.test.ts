import { expect, test } from 'bun:test';
import { CIRCUITS, DUST, OPEN, RANDOM, Surface, type GroundHit } from '../../src/contracts.ts';
import { Laps } from '../../src/game/laps.ts';
import { Rescue, arrived, room } from '../../src/game/rescue.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { MEASURED, STAGES, TRACKS, createGround, generateStage, randomStage, stageById } from '../../src/stage/index.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { checkNotes, checkRoad, checkSizes, checkTiles } from './checks.ts';
import { level } from './desert.ts';

/** First Dunes (docs/DUST-RUN.md): six kilometres of open desert, a faint track, a band to roam in, two forks */
const spec = stageById('dunes-1')!, stage = await generateStage(spec), ground = createGround(stage), road = stage.road, other = stage.joker!, hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
const at = (s: number, d: number, r = road): [number, number] => { const i = Math.round(s - r.s0); return [r.x[i]! + Math.cos(r.psi[i]!) * d, r.z[i]! - Math.sin(r.psi[i]!) * d]; };
const apart = Array.from({ length: road.count }, (_, i) => i).filter(i => road.x[i] !== other.x[i]), gap = apart.findIndex((v, i) => i > 0 && v - apart[i - 1]! > 200), forks = [apart.slice(0, gap), apart.slice(gap)], forked = forks[0]!;

test('it belongs to Dust Run and to nothing else', () => {
  expect(DUST).toContain('dunes'); for (const list of [OPEN, RANDOM, CIRCUITS]) expect(list).not.toContain('dunes'); for (const list of [STAGES, TRACKS, MEASURED]) expect(list.some(s => s.place === 'dunes')).toBe(false);
  for (let i = 0; i < 300; i++) expect(randomStage('road ' + i).place).not.toBe('dunes');
});
test('the track is a good road: as long as it says, no bend tighter than a long sweeper, nowhere near itself', () => {
  const plan = makePlan(spec); expect(checkRoad(plan)).toEqual([]); expect(checkTiles(stage)).toEqual([]); expect(checkSizes(stage)).toEqual([]); expect(checkNotes(stage)).toEqual([]);
  for (const r of [road, other]) for (let i = 0; i < r.count; i++) expect(Math.abs(r.k[i]!)).toBeLessThan(1 / 138);
  expect(road.lap).toBeUndefined(); expect(stage.once).toBeUndefined();
});
test('six is said only where nobody has to lift, and the fork is announced in time with its rough side', () => {
  const v = createVehicle(stage, ground), c = v.state, bot = createBot(stage, 1), speed = new Float32Array(road.length + 1); v.place(0); for (let t = 0; t < 300 && c.s < road.length; t += 1 / 120) { v.step(1 / 120, bot.control(c, 1 / 120), []); const s = Math.round(c.s); if (s >= 0 && s <= road.length) speed[s] = Math.hypot(c.vel[0], c.vel[2]); }
  const corners = stage.notes.filter(n => n.kind === 'corner'); expect(corners.length).toBeGreaterThanOrEqual(4);
  for (const n of corners) { if (stage.notes.some(j => j.kind === 'jump' && j.apex > n.s - 170 && j.apex < n.apex + 30)) continue; /* over a jump everybody lifts, whatever the bend */ const before = Math.max(...speed.slice(Math.max(0, Math.round(n.s) - 160), Math.round(n.s) + 1)), there = Math.min(...speed.slice(Math.round(n.s), Math.round(n.apex) + 30).filter(x => x > 0)); if (there < before * 0.92 && before > 30) expect([n.text, Math.round(n.s), Math.round(before * 2.237), Math.round(there * 2.237), n.grade! <= 5]).toEqual([n.text, Math.round(n.s), Math.round(before * 2.237), Math.round(there * 2.237), true]); }
  const fork = stage.notes.filter(n => n.kind === 'fork'); expect(fork.length).toBe(2); const from = forked[0]! + road.s0, m = forked[forked.length >> 1]!, side = (other.x[m]! - road.x[m]!) * Math.cos(road.psi[m]!) - (other.z[m]! - road.z[m]!) * Math.sin(road.psi[m]!); expect(fork[0]!.dir).toBe(side < 0 ? 'L' : 'R'); expect(from - fork[0]!.s).toBeGreaterThan(80);
});
test('the track itself leaves the ground at least twice: straight on, one sees where one comes down, and nobody lands beside it', () => {
  const v = createVehicle(stage, ground), c = v.state, bot = createBot(stage, 1), hops: { s: number; far: number; d: number }[] = []; v.place(0); let from = 0, up = 0;
  for (let t = 0; t < 300 && c.s < road.length; t += 1 / 120) { v.step(1 / 120, bot.control(c, 1 / 120), []); if (c.airTime > 0) { if (!up) from = c.s; up += 1 / 120; } else { if (up > 0.3) hops.push({ s: from, far: c.s - from, d: c.d }); up = 0; } expect(c.upsideDown).toBe(false); }
  console.log(hops.map(h => `flies at ${h.s.toFixed(0)} m for ${h.far.toFixed(0)} m`).join(', ')); expect(hops.length).toBeGreaterThanOrEqual(2);
  for (const h of hops) {
    expect(Math.abs(h.d)).toBeLessThan(2.5); const i = Math.round(h.s - road.s0), y = road.y[i]! + 1.25;
    for (let q = 12; q <= h.far + 40; q += 4) for (let m = 4; m < q; m += 4) expect(road.y[i + m]!).toBeLessThan(y + (road.y[i + q]! + 0.1 - y) * m / q); // from the edge the eye meets the track there and nothing before it
  }
});
level(stage, ground);
test('the ground knows every place in the band, far beyond where a road ends', () => {
  let seen = 0; for (let s = 0; s < road.length; s += 23) for (let d = -Math.floor(road.wide![0][s - road.s0]!); d <= road.wide![1][s - road.s0]!; d += 7) {
    const [x, z] = at(s, d); ground.sample(x, z, hit); if (Math.abs(hit.d - d) > 1.5 && Math.abs(d) < 60) throw new Error(`${s} m, ${d} m beside it: the ground says ${hit.s}, ${hit.d}`); expect(Math.abs(hit.d)).toBeLessThan(99); expect([Surface.Dirt, Surface.FirmSand, Surface.SoftSand]).toContain(hit.surface as any); seen++;
  } expect(seen).toBeGreaterThan(1200);
});
test('the track is clear on both ways of the fork: firm, and nothing solid within a car of it', () => {
  const { circles, segments } = stage.colliders;
  for (const r of [road, other]) for (let s = 0; s < road.length; s++) {
    const [x, z] = at(s, 0, r); expect(ground.sample(x, z, hit).surface).toBe(Surface.Dirt);
    for (let i = 0; i < circles.length; i += 5) if (Math.hypot(circles[i]! - x, circles[i + 1]! - z) - circles[i + 2]! < 4) throw new Error(`something stands ${Math.hypot(circles[i]! - x, circles[i + 1]! - z).toFixed(1)} m from the track at ${s} m`);
    for (let i = 0; i < segments.length; i += 7) expect(Math.min(Math.hypot(segments[i]! - x, segments[i + 1]! - z), Math.hypot(segments[i + 2]! - x, segments[i + 3]! - z))).toBeGreaterThan(5);
  }
});
test('out in the open there is soft sand, and stones are solid far beyond 25 metres from the road', () => {
  let soft = 0; for (let s = 0; s < road.length; s += 4) for (let d = -80; d <= 80; d += 4) { const [x, z] = at(s, d); if (ground.sample(x, z, hit).surface === Surface.SoftSand) soft++; } expect(soft).toBeGreaterThan(300);
  const { circles } = stage.colliders, far: number[] = []; for (let i = 0; i < circles.length; i += 5) if (circles[i + 2]! > 0.35 && Math.abs(ground.sample(circles[i]!, circles[i + 1]!, hit).d) > 30) far.push(i); expect(far.length).toBeGreaterThan(12);
  // drive into one of them
  const i = far[0]!, [x, z] = [circles[i]!, circles[i + 1]!], v = createVehicle(stage, ground), c = v.state, events: any[] = []; ground.sample(x, z, hit); v.place(hit.s - 60, 0, true, 20);
  for (let n = 0; n < 1200 && !events.some(e => e.type === 'impact' && e.kind >= 0); n++) { const [a, b, q, w] = c.quat, psi = Math.atan2(2 * (w * b + a * q), 1 - 2 * (a * a + b * b)), want = Math.atan2(-(x - c.pos[0]), -(z - c.pos[2])), off = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)); v.step(1 / 120, { steer: Math.max(-1, Math.min(1, -off * 3)), throttle: c.speed < 14 ? 1 : 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, events); }
  expect(events.some(e => e.type === 'impact' && e.kind >= 0)).toBe(true); expect(Math.hypot(c.pos[0] - x, c.pos[2] - z)).toBeGreaterThan(circles[i + 2]!);
});
test('nothing solid hides behind a crest: whoever comes sees it seventy metres before', () => {
  const { circles } = stage.colliders, lorry = stage.props.find(p => p.type === 'lorry')!, things: [number, number, number, string][] = [[lorry.x, lorry.z, lorry.y + 1.8, 'the lorry']], hidden: string[] = [];
  for (let i = 0; i < circles.length; i += 5) if (circles[i + 2]! > 0.55 && Math.abs(circles[i]!) < 60 && !(circles[i]! > -14 && circles[i + 1]! > -140 && circles[i + 1]! < 320) && !(circles[i]! < 14 && circles[i + 1]! > -2500 && circles[i + 1]! < -2100)) things.push([circles[i]!, circles[i + 1]!, circles[i + 3]!, 'a stone']); // the hills in the forks are seen from anywhere
  // a stone may stand in the shadow of a larger one: it is enough to see that something is there
  const seen = ([x, z, top]: [number, number, number, string], side: number, back: number) => { const ex = x + side, ez = z + back, ey = ground.height(ex, ez) + 1.25; for (let q = 1; q < back - 2; q++) { const t = q / back; if (ground.height(ex + (x - ex) * t, ez + (z - ez) * t) > ey + (top - 0.15 - ey) * t) return false; } return true; };
  expect(things.length).toBeGreaterThan(10); for (const t of things) for (const side of [-18, 0, 18]) if (!things.some(o => Math.hypot(o[0] - t[0], o[1] - t[1]) < 14 && seen(o, side, 70 + o[1] - t[1]))) hidden.push(`${t[3]} at x ${t[0].toFixed(0)}, n ${(-t[1]).toFixed(0)}, for somebody ${side} m beside it`);
  expect(hidden).toEqual([]);
});
test('two forks of half a kilometre and more, both ways lead home, nobody is fetched back and nobody pays for a joker', () => {
  for (const forked of forks) { const long = forked.at(-1)! - forked[0]!; expect(long).toBeGreaterThan(420); expect(long).toBeLessThan(800); expect(forked.length).toBeGreaterThan(long * 0.95); const apart = Math.max(...forked.map(i => Math.hypot(road.x[i]! - other.x[i]!, road.z[i]! - other.z[i]!))); expect(apart).toBeGreaterThan(50); }
  const times = [road, other].map(line => {
    const v = createVehicle(stage, ground), c = v.state, bot = createBot({ ...stage, road: line }, 1), rescue = new Rescue(), laps = new Laps(stage); let t = 0, took = 0;
    while (!arrived(road, c) && t < 330) {
      const i = Math.round(c.s - road.s0), own = { ...c }; if (line === other && !c.joker) { const dx = c.pos[0] - other.x[i]!, dz = c.pos[2] - other.z[i]!, psi = other.psi[i]!; own.d = dx * Math.cos(psi) - dz * Math.sin(psi); }
      const k = bot.control(own, 1 / 120); v.step(1 / 120, k, []); t += 1 / 120; if (c.joker) took++; laps.step(c); expect(rescue.step(c, k, c.joker ? other : road, ground, 1 / 120)).toBe('no');
    } expect(t).toBeLessThan(300); expect(took > 100).toBe(line === other); expect(laps.penalty).toBe(0); return t;
  });
  console.log(`the computer: smooth ${times[0]!.toFixed(1)} s, rough ${times[1]!.toFixed(1)} s`); expect(Math.abs(times[0]! - times[1]!)).toBeLessThan(4);
});
test('the rough way is worth it for somebody who knows how it winds, and costs something if they go straight on into the sand', () => {
  const first = forked[0]!, last = forked.at(-1)!, a = first + 75, b = last - 75, mix = (r: Float32Array, i: number) => i < a || i > b ? r[i]! : r[a]! + (r[b]! - r[a]!) * (i - a) / (b - a);
  const through = (how: 'smooth' | 'winding' | 'straight') => {
    const v = createVehicle(stage, ground), c = v.state, bot = createBot(stage, 1); v.setAids(LEVELS.light); v.place(0); let t = 0, from = 0; // who knows how, has little help
    while (c.s < last + road.s0 + 40 && t < 130) { const i = Math.round(c.s - road.s0); let k = bot.control(c, 1 / 120);
      if (how !== 'smooth' && i > first - 30) { const [x, y, z, w] = c.quat, psi = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)), j = Math.min(road.count - 1, i + Math.round(6 + c.speed * 0.6)), [X, Z] = how === 'winding' ? [other.x[j]!, other.z[j]!] : [mix(other.x, j), mix(other.z, j)], want = Math.atan2(-(X - c.pos[0]), -(Z - c.pos[2])), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * 0.12; k = { ...k, steer: Math.max(-1, Math.min(1, -err * 2.4)), throttle: 1, brake: 0 }; }
      v.step(1 / 120, k, []); t += 1 / 120; if (!from && i > first - 40) from = t; expect(c.upsideDown).toBe(false); }
    return t - from;
  }, smooth = through('smooth'), winding = through('winding'), straight = through('straight');
  console.log(`through the fork: smooth ${smooth.toFixed(1)} s, rough ${winding.toFixed(1)} s, rough and straight on ${straight.toFixed(1)} s`); expect(smooth - winding).toBeGreaterThan(1.3); expect(smooth - winding).toBeLessThan(2.6); expect(straight).toBeGreaterThan(smooth);
});
test('over the dunes beside the track the help never brakes for a bend that nobody takes', () => {
  // a good line, x and n, with the foot down from start to finish
  const line = [[0, -1010], [17, -929], [19, -849], [21, -768], [22, -687], [14, -606], [16, -525], [14, -444], [12, -364], [6, -283], [-2, -202], [-11, -121], [-19, -40], [-27, 40], [-32, 121], [-36, 202], [-33, 283], [-30, 364], [-14, 444], [11, 525], [33, 606], [43, 687], [36, 768], [17, 849], [-3, 929], [-22, 1010], [-40, 1200]];
  const x = (n: number) => { let i = 0; while (i < line.length - 2 && line[i + 1]![1]! < n) i++; const [a, b] = [line[i]!, line[i + 1]!], t = Math.max(0, (n - a[1]!) / (b[1]! - a[1]!)); return a[0]! + (b[0]! - a[0]!) * t; };
  for (const level of ['medium', 'strong'] as const) {
    const v = createVehicle({ ...stage, colliders: { circles: new Float32Array(0), segments: new Float32Array(0) } } /* stones are another matter */, ground), c = v.state; v.setAids(LEVELS[level]); v.place(0); let braked = 0, t = 0, apart = 0;
    while (c.s < 2640 && t < 110) { const [a, b, q, w] = c.quat, psi = Math.atan2(2 * (w * b + a * q), 1 - 2 * (a * a + b * b)), n = -c.pos[2] + 6 + Math.max(8, c.speed) * 0.75, want = Math.atan2(-(x(n) - c.pos[0]), n + c.pos[2]), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * 0.12;
      v.step(1 / 120, { steer: Math.max(-1, Math.min(1, -err * 2.4)), throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, []); t += 1 / 120; if (c.brake > 0.02) braked += 1 / 120; apart = Math.max(apart, Math.abs(c.d)); }
    console.log(`${level} help over the dunes: ${t.toFixed(1)} s, up to ${apart.toFixed(0)} m beside the track, braked for ${braked.toFixed(2)} s`); expect(apart).toBeGreaterThan(60); expect(braked).toBe(0); expect(t).toBeLessThan(90);
  }
});
test('both ways of the fork share one band, and from end to end there is room to roam', () => {
  for (const i of forks[0]!.slice(80, -80)) { const psi = road.psi[i]!, off = (other.x[i]! - road.x[i]!) * Math.cos(psi) - (other.z[i]! - road.z[i]!) * Math.sin(psi); expect(room(other, i, 1) + off).toBeGreaterThan(room(road, i, 1) - 12); expect(room(other, i, -1)).toBeGreaterThanOrEqual(40); }
  for (let i = 0; i < road.count; i++) { const l = road.wide![0][i]!, r = road.wide![1][i]!; expect(l + r).toBeGreaterThan(110); expect(Math.max(l, r)).toBeLessThanOrEqual(90); expect(Math.min(l, r)).toBeGreaterThan(30); }
});
test('made twice it is the same to the last bit', async () => {
  const again = await generateStage(spec); expect(again.road).toEqual(road); expect(again.joker).toEqual(other); expect(again.colliders).toEqual(stage.colliders); expect(again.terrain.levels.map(l => l.height)).toEqual(stage.terrain.levels.map(l => l.height));
}, 120000);
