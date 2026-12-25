/**
 * The roads of the career (src/shared/career.ts).
 *   bun tools/career.ts --scan [l1,c4] [--seeds 40] [--jobs 2] [--map out.svg]   tries seeds and shows those that suit the lesson best
 *   bun tools/career.ts --times [l1,c4] [--check] [--jobs 2]   lets the bot drive them all, or only these, and writes src/shared/pace.ts; after any change to roads, ground or driving
 */
import { writeFileSync } from 'node:fs';
import type { SimEvent, StageData, StageSpec } from '../src/contracts.ts';
import { LEVELS, ROADS } from '../src/shared/career.ts';
import { PACE } from '../src/shared/pace.ts';
import { createBot, createVehicle } from '../src/sim/index.ts';
import { createGround, generateStage } from '../src/stage/index.ts';
import { findBends } from '../src/stage/notes.ts';
import { makePlan } from '../src/stage/plan.ts';
import { RUN_UP } from '../src/stage/route.ts';

const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 || !args[i + 1] || args[i + 1]!.startsWith('--') ? d : args[i + 1]!; }, has = (n: string) => args.includes('--' + n), jobs = Number(opt('jobs', '2'));
const find = (id: string): StageSpec => ROADS.find(r => r.id === 'random-career-' + id)!, short = (r: StageSpec) => r.id.slice(14);

/** what the lesson asks of the road; anything else: a good mixture */
const WISH: Record<string, 'gentle' | 'turns' | 'hairpin' | 'zigzag' | 'jump' | 'fast' | 'narrow'> = { l1: 'gentle', l2: 'gentle', l3: 'turns', l4: 'hairpin', c1: 'zigzag', c2: 'zigzag', c3: 'narrow', c4: 'jump', n1: 'gentle', n2: 'turns', n4: 'turns', i1: 'fast', i2: 'jump', i3: 'zigzag', w2: 'narrow', w3: 'fast' };
export function look(spec: StageSpec) {
  const { track } = makePlan(spec), { road, jumps, speed } = track, bends = findBends(road).filter(b => b.s0 > 5 && b.s0 < road.length - 20 && b.angle > 0.13), n = (f: (b: (typeof bends)[number]) => boolean) => bends.filter(f).length;
  let time = 0; for (let i = RUN_UP; i < RUN_UP + road.length; i++) time += 1 / Math.max(5, speed[i]!);
  let turns = 0; for (let i = 1; i < bends.length; i++) if (bends[i]!.dir !== bends[i - 1]!.dir) turns++;
  return { road, length: road.length, bends, hairpins: bends.filter(b => b.grade === 0), tight: Math.min(999, ...bends.map(b => b.radius)), jumps, turns, slow: n(b => b.grade <= 2), mean: road.length / time };
}
function suit(id: string, spec: StageSpec): { score: number; words: string; shape: number[][] } {
  const q = look(spec), wish = WISH[id], { length: L, hairpins: H, jumps: J, bends: B } = q; let score = -Math.abs(L / spec.length - 1) * 6; const bad = (n: number) => { score -= n; };
  if (wish === 'gentle') { bad(H.length * 9 + J.length * 6 + Math.max(0, 60 - q.tight) / 8); score += Math.min(5, B.length) * 0.8 + q.turns * 0.4; }
  else if (wish === 'turns') { bad(H.length * 9 + J.length * 5 + Math.max(0, 34 - q.tight) / 5); score += q.turns * 1.5 / (spec.length / 1000) * 0.6; }
  else if (wish === 'hairpin') { bad(J.length * 5 + Math.abs(H.length - 1) * 8 + q.slow * 0.8); if (H[0]) score += 4 - Math.abs(H[0].apex / L - 0.5) * 10 + Math.min(120, H[0].s0 - (B[B.indexOf(H[0]) - 1]?.s1 ?? 0)) / 40; }
  else if (wish === 'zigzag') { bad(J.length * 4); score += H.length * 3 + q.slow + q.turns * 0.5; }
  else if (wish === 'jump') { bad(H.length * 5 + q.slow); if (!J.length) bad(20); else { const j = J.reduce((a, b) => (b.size > a.size ? b : a)), after = B.find(b => b.s1 > j.s); score += j.size * 5 + 3 - Math.abs(j.s / L - 0.62) * 9 + (after ? Math.min(90, after.s0 - j.s) / 30 : 3); } }
  else if (wish === 'fast') { bad(H.length * 9 + q.slow * 3 + J.length); score += q.mean * 0.5 + Math.min(6, B.length) * 0.3; }
  else if (wish === 'narrow') { bad(J.length * 4 + H.length); score += q.turns * 0.7 + Math.min(4, q.slow) * 0.5; }
  else { bad(Math.max(0, H.length - 2)); score += Math.min(3, H.length) * (spec.place === 'col' ? 1 : 0.3) + Math.min(2, J.length) * (spec.difficulty > 0.35 ? 1.4 : 0.5) + q.turns / (L / 1000) * 0.35 + q.mean * 0.06; }
  const shape: number[][] = []; for (let i = RUN_UP; i < RUN_UP + L; i += 5) shape.push([Math.round(q.road.x[i]!), Math.round(q.road.z[i]!)]);
  return { score, words: `${L.toFixed(0)} m, ${B.length} bends, tightest ${q.tight.toFixed(0)} m, ${H.length ? `hairpin at ${H.map(b => b.apex).join(' ')}, ` : ''}${J.length ? `jump at ${J.map(j => `${j.s} (${j.size.toFixed(2)})`).join(' ')}, ` : ''}${q.turns} changes, ${(q.mean * 3.6).toFixed(0)} km/h`, shape };
}

/** The best bot in the old banger and in the Vesper. It knows better than to jump far: for the tests about flying (`flat`) it is made to keep its foot down at the biggest ramp */
async function race(spec: StageSpec, flat: boolean, made?: StageData): Promise<{ time: number; far: number; top: number }[]> {
  const stage = made ?? await generateStage(spec), ground = createGround(stage), dt = 1 / 60, events: SimEvent[] = [], ramp = flat ? makePlan(spec).track.jumps.reduce((a, b) => (b.size > a.size ? b : a)).s : NaN;
  return (['pip', 'vesper'] as const).map(car => {
    const v = createVehicle(stage, ground, car), c = v.state, bot = createBot(stage, 1, car); let top = 0, far = 0, air = 0;
    for (let f = 1; f < 60 * 400; f++) { const before = c.s, speed = Math.hypot(c.vel[0], c.vel[2]), hands = bot.control(c, dt); events.length = 0; v.step(dt, c.s > ramp - 200 && c.s < ramp + 12 ? { ...hands, throttle: 1, brake: 0, handbrake: 0 } : hands, events); top = Math.max(top, speed);
      if (c.airTime > 0) air += speed * dt; else { far = Math.max(far, air); air = 0; }
      if (c.s >= stage.road.length) return { time: (f - (c.s - stage.road.length) / (c.s - before)) * dt, far, top }; }
    return { time: Infinity, far: 0, top };
  });
}

/** runs this file again for each piece of work, a few at a time; every line it prints is one answer */
async function share(work: string[], flags: string[]): Promise<string[]> {
  const todo = [...work], out: string[] = [];
  await Promise.all(Array.from({ length: Math.min(jobs, work.length) }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn(['bun', import.meta.path, '--one', id, ...flags], { stdout: 'pipe', stderr: 'inherit' }), text = await new Response(p.stdout).text(); if (await p.exited) throw new Error(id + ' failed'); out.push(...text.trim().split('\n')); } }));
  return out;
}

if (has('one') && has('scan')) {
  const id = opt('one', ''), spec = find(id), list: { seed: number; score: number; words: string; shape: number[][] }[] = [];
  for (let seed = 1; seed <= Number(opt('seeds', '40')); seed++) try { list.push({ seed, ...suit(id, { ...spec, seed }) }); } catch { /* no road fits that land */ }
  list.sort((a, b) => b.score - a.score);
  if (WISH[id] === 'jump') { // the plan only says where a ramp should be: how far one flies shows when somebody drives there, and also whether they land on the road
    list.splice(0, 99, ...list.filter(q => q.words.includes('jump at')).slice(0, 12)); for (const q of list) { const at = { ...spec, seed: q.seed }, made = await generateStage(at), [calm] = await race(at, false, made), [pip, vesper] = await race(at, true, made); q.score = pip!.far - Math.max(0, pip!.time - calm!.time) * 2; q.words = `flies ${pip!.far.toFixed(1)} and ${vesper!.far.toFixed(1)} m, ${(pip!.time - calm!.time).toFixed(1)} s lost, ${q.words}`; }
    list.sort((a, b) => b.score - a.score);
  }
  console.log(JSON.stringify({ id, best: list.slice(0, 3) }));
} else if (has('one')) {
  const spec = find(opt('one', '')), goal = LEVELS.flatMap(l => l.tests).find(t => t.road.id === spec.id)?.goal, [a, b] = await race(spec, goal === 'jump');
  console.log(JSON.stringify([spec.id, a.time.toFixed(2), b.time.toFixed(2), ...(goal === 'jump' ? [a.far.toFixed(1), b.far.toFixed(1)] : goal === 'speed' ? [a.top.toFixed(1), b.top.toFixed(1)] : [])]));
} else if (has('scan')) {
  const ids = opt('scan', '') ? opt('scan', '').split(',') : ROADS.map(short), out = (await share(ids, ['--scan', '--seeds', opt('seeds', '40')])).map(t => JSON.parse(t) as { id: string; best: { seed: number; score: number; words: string; shape: number[][] }[] }); let svg = '', y = 0;
  for (const id of ids) { const spec = find(id), { best } = out.find(o => o.id === id)!; console.log(`${id.padEnd(4)} ${spec.name} (${spec.look}, ${spec.length} m, ${spec.difficulty})`);
    best.forEach((b, i) => { console.log(`     seed ${String(b.seed).padEnd(3)} ${b.score.toFixed(1).padStart(5)}  ${b.words}`); const xs = b.shape.map(p => p[0]!), zs = b.shape.map(p => p[1]!), x0 = Math.min(...xs), z0 = Math.min(...zs), k = 200 / Math.max(200, Math.max(...xs) - x0, Math.max(...zs) - z0);
      svg += `<g transform="translate(${20 + (i + (y % 2) * 3.4) * 240} ${20 + Math.floor(y / 2) * 250})"><text y="-4" font-size="15" font-family="sans-serif">${id} ${i ? '' : spec.name.replace('&', '')} ${b.seed}</text><polyline fill="none" stroke="#222" stroke-width="3" points="${b.shape.map(p => `${((p[0]! - x0) * k).toFixed(0)},${((p[1]! - z0) * k).toFixed(0)}`).join(' ')}"/><circle cx="${((b.shape[0]![0]! - x0) * k).toFixed(0)}" cy="${((b.shape[0]![1]! - z0) * k).toFixed(0)}" r="6" fill="#0a0"/></g>`; }); y++; }
  if (has('map')) writeFileSync(opt('map', 'career.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="1640" height="${Math.ceil(y / 2) * 250 + 20}"><rect width="100%" height="100%" fill="#fff"/>${svg}</svg>`);
} else if (has('times')) {
  const some = opt('times', '').split(',').filter(Boolean), rows = new Map((await share(some.length ? some : ROADS.map(short), [])).map(t => { const [id, ...v] = JSON.parse(t) as string[]; return [id!, v.map(Number)] as const; })); let off = 0;
  for (const r of ROADS) { const was = PACE[r.id], now = rows.get(r.id) ?? was?.map(Number) ?? []; rows.set(r.id, now); if (!now.length) continue; if (!was || now.length !== was.length || now.some((v, i) => Math.abs(v - was[i]!) > (i > 1 ? 0.1 : 0.02))) { off++; console.log(r.id, was?.join(' ') ?? 'new', '->', now.join(' ')); } }
  if (!has('check')) writeFileSync(new URL('../src/shared/pace.ts', import.meta.url), `/** The best our bot can do on the roads of the career; written by tools/career.ts --times */
/** seconds for the old banger and for the Vesper; where a test is about flying or speed also how many metres or metres per second those two can reach */
export const PACE: Record<string, readonly [number, number, number?, number?]> = {
${ROADS.map(r => `  '${r.id}': [${rows.get(r.id)!.join(', ')}],`).join('\n')}
};
`);
  console.log(off ? `${off} of ${ROADS.length} have changed` : 'all the same'); if (off && has('check')) process.exit(1);
} else console.log(LEVELS.map(l => `${l.id} ${l.name}: ${l.tests.map(t => t.word).join(' ')} / ${l.rally.name}: ${l.rally.roads.map(r => r.name).join(', ')}`).join('\n'));
