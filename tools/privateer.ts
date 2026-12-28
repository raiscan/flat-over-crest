/**
 * The career for grown-ups, measured.
 *   bun tools/privateer.ts --times [l1,cr2] [--check] [--jobs 3]   the bot drives the reference car of every class over every road and writes src/shared/privateer/pace.ts; after any change to roads, driving or src/sim/workshop.ts
 *   bun tools/privateer.ts --cars            what every car does, from the dealer's to the works machine
 *   bun tools/privateer.ts --parts [vesper] [--on cr1,nr3,ir1]   what every single part brings on the clock, put on the dealer's car, and taken off the works machine
 *   bun tools/privateer.ts --gains [pip,dado] [--jobs 3]    the same for every car, on gravel, tarmac and snow, and writes src/shared/privateer/gains.ts for the parts page
 *   bun tools/privateer.ts --wear            what a drive takes out of a car, by how it is driven, and how the ice-cream arrives
 *   bun tools/privateer.ts --builds [pip,vesper,cricket]    drive free and restricted, seconds saved per mile and per £1,000. Use all for the fleet, --prepared to start with engine 1, body 1 and tyres 2
 *   bun tools/privateer.ts --careers [20]    four drivers, hours and races to each milestone [--goal cash|cup] [--trace 60 --of 1]
 */
import { writeFileSync } from 'node:fs';
import type { SimEvent, StageSpec } from '../src/contracts.ts';
import { van } from '../src/game/privateer.ts';
import { LEVELS, ROADS } from '../src/shared/career.ts';
import { LINES } from '../src/shared/privateer/cars.ts';
import { CLASSES, delivered, wage } from '../src/shared/privateer/events.ts';
import { FAULTS, TROUBLE, repairPrice, type Ills } from '../src/shared/privateer/faults.ts';
import { newFit } from '../src/shared/privateer/motor.ts';
import { GAINS } from '../src/shared/privateer/gains.ts';
import { BEST, REF } from '../src/shared/privateer/pace.ts';
import { FULL, GROUPS, steps, type GroupId } from '../src/shared/privateer/parts.ts';
import { createBot } from '../src/sim/index.ts';
import { bench, createOwned, tuned, type Build } from '../src/sim/workshop.ts';
import { createGround, generateStage } from '../src/stage/index.ts';
import { makePlan } from '../src/stage/plan.ts';
import { EVERY, MEASURED, TRACKS } from '../src/stage/stages.ts';
import { journey } from '../src/shared/dust.ts';

const ALL: readonly StageSpec[] = [...ROADS, ...TRACKS, ...MEASURED, ...journey(EVERY)];
const args = process.argv.slice(2), has = (n: string) => args.includes('--' + n), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 || !args[i + 1] || args[i + 1]!.startsWith('--') ? d : args[i + 1]!; }, short = (r: StageSpec) => r.id.replace('random-career-', ''), find = (id: string) => ALL.find(r => short(r) === id)!;
/** seconds for the longer way, once in a race on a circuit */ const JOKER = 4.4;
/** the parts that can be seen on the clock */ const TIMED = ['engine', 'gearbox', 'diffs', 'suspension', 'body', 'tyres'] as const;
const build = (b: Pick<Build, 'id' | 'parts' | 'ills'>): Build => ({ ...b, side: 1, fit: newFit() }), r2 = (x: number) => Math.round(x * 100) / 100, pad = (x: string | number, n: number) => String(x).padStart(n);

const stages = new Map<string, Awaited<ReturnType<typeof make>>>();
async function make(spec: StageSpec) { const stage = await generateStage(spec); return { stage, ground: createGround(stage) }; }
const road = async (spec: StageSpec) => { let s = stages.get(spec.id); if (!s) stages.set(spec.id, s = await make(spec)); return s; };
/** the bot in this car. `flat`: with its foot down over the biggest ramp */
async function drive(spec: StageSpec, m: Build, skill: number, flat = false) {
  const { stage, ground } = await road(spec), dt = 1 / 60, car = createOwned(stage, ground, m), c = car.state, bot = createBot(stage, skill, m.id, tuned(m)), events: SimEvent[] = [], ramp = flat ? makePlan(spec).track.jumps.reduce((a, b) => (b.size > a.size ? b : a)).s : NaN; let far = 0, top = 0, air = 0, bumps = 0, calm = 0; car.place(0);
  for (let f = 1; f < 60 * 500; f++) {
    const before = c.s, speed = Math.hypot(c.vel[0], c.vel[2]), hands = bot.control(c, dt); events.length = 0; car.step(dt, c.s > ramp - 200 && c.s < ramp + 12 ? { ...hands, throttle: 1, brake: 0, handbrake: 0 } : hands, events); top = Math.max(top, speed); calm -= dt;
    for (const e of events) if (e.type === 'impact' && e.speed > 2.5 && calm <= 0) { bumps++; calm = 0.7; } if (c.airTime > 0) air += speed * dt; else { far = Math.max(far, air); air = 0; }
    if (c.s >= stage.road.length) return { time: (f - (c.s - stage.road.length) / (c.s - before)) * dt, far, top, bumps, strain: car.strain };
  }
  return { time: Infinity, far, top, bumps, strain: car.strain };
}

if (has('one')) {
  const spec = find(opt('one', '')), test = LEVELS.flatMap(l => l.tests).find(t => t.road.id === spec.id), out: number[] = []; let best = 0;
  for (const [i, c] of CLASSES.entries()) { const r = await drive(spec, build(c.ref), 1), { road: { length, lap } } = (await road(spec)).stage; out.push(r2(lap ? (r.time + JOKER) * lap / length : r.time)); if (test && LEVELS[i]!.tests.includes(test)) best = test.goal === 'speed' ? r.top : test.goal === 'jump' ? (await drive(spec, build(c.ref), 1, true)).far : 0; }
  console.log(JSON.stringify([spec.id, out, test?.id, Math.round(best * 10) / 10]));
} else if (has('times')) {
  const some = opt('times', '').split(',').filter(Boolean), todo = some.length ? some : ALL.map(short), rows = new Map<string, number[]>(Object.entries(REF).map(([k, v]) => [k, [...v]])), best: Record<string, number> = { ...BEST }; let off = 0;
  await Promise.all(Array.from({ length: Number(opt('jobs', '3')) }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn(['bun', '--smol', import.meta.path, '--one', id], { stdout: 'pipe', stderr: 'inherit' }), [key, times, test, far] = JSON.parse(await new Response(p.stdout).text()) as [string, number[], string | undefined, number], was = rows.get(key);
    if (!was || times.some((t, i) => Math.abs(t - was[i]!) > 0.011) || far && Math.abs(far - (best[test!] ?? 0)) > 0.11) off++; rows.set(key, times); if (far) best[test!] = far; console.log(id.padEnd(5), times.map(t => pad(t.toFixed(2), 8)).join(''), far || ''); } }));
  if (!has('check')) writeFileSync(new URL('../src/shared/privateer/pace.ts', import.meta.url), `/** How long the best (our bot) needs on every road, and for a lap of every circuit, with the reference car of each class, Novice to World, and how far or how fast it gets where a test asks for that. Written by tools/privateer.ts --times */
export const REF: Record<string, readonly number[]> = {
${ALL.map(r => `  '${r.id}': [${rows.get(r.id)!.join(', ')}],`).join('\n')}
};
export const BEST: Record<string, number> = { ${Object.entries(best).map(([k, v]) => `${k}: ${v}`).join(', ')} };
`); console.log(off ? `${off} of ${some.length || ALL.length} have changed` : 'all the same'); if (off && has('check')) process.exit(1);
} else if (has('cars')) {
  console.log('car      parts      kW     kg  shift  0-100  100-0');
  for (const id of Object.keys(LINES) as (keyof typeof LINES)[]) for (const [n, parts] of Object.entries({ dealer: {}, club: CLASSES[1]!.ref.parts, national: CLASSES[2]!.ref.parts, international: CLASSES[3]!.ref.parts, works: FULL })) { const b = bench(build({ id, parts, ills: {} })); console.log(id.padEnd(8), n.slice(0, 5).padEnd(6), pad(b.power.toFixed(0), 6), pad(b.weight.toFixed(0), 6), pad(b.shift.toFixed(2), 6), pad(b.sprint.toFixed(1), 6), pad(b.stop.toFixed(1), 6)); }
} else if (has('parts')) {
  const id = opt('parts', 'vesper') as Build['id'], on = opt('on', 'cr1,nr3,ir1').split(','), time = async (parts: Build['parts']) => { const out: number[] = []; for (const r of on) out.push((await drive(find(r), build({ id, parts, ills: {} }), 1)).time); return out; };
  const none = await time({}), all = await time(FULL), less = (a: number[], b: number[]) => a.map((x, i) => pad(((1 - x / b[i]!) * 100).toFixed(1), 7)).join('');
  console.log(`${id}, per cent of the time on ${on.join(', ')}\n${'dealer\'s car, s'.padEnd(26)}${none.map(x => pad(x.toFixed(1), 7)).join('')}\n${'works machine, s'.padEnd(26)}${all.map(x => pad(x.toFixed(1), 7)).join('')}   ${less(all, none)}\n${''.padEnd(26)}${'on the dealer\'s car'.padStart(on.length * 7)}   ${'less on the machine'.padStart(on.length * 7)}`);
  for (const g of GROUPS) for (let n = 1; n <= steps(g); n++) console.log(`${g} ${n}`.padEnd(26) + less(await time({ [g]: n }), none) + '   ' + less(await time({ ...FULL, [g]: n - 1 }), all));
} else if (has('gains-of')) {
  const id = opt('gains-of', '') as Build['id'], grounds = [['cr2', 'cr3'], ['cr1'], ['nr2']], rubber = ['gravel', 'road', 'snow'] as const, known = new Map<string, number[]>(), mile = async (parts: Build['parts']) => {
    const key = JSON.stringify(GROUPS.map(g => parts[g] ?? 0)); let out = known.get(key); if (out) return out; out = []; for (const [k, g] of grounds.entries()) { let s = 0; for (const r of g) { const spec = find(r), m = build({ id, parts, ills: {} }); m.fit.tyres = rubber[k]!; s += (await drive(spec, m, 1)).time / spec.length * 1609 / g.length; } out.push(s); } known.set(key, out); return out;
  }, by: Partial<Record<GroupId, number[][]>> = {};
  for (const g of TIMED) { by[g] = []; for (let n = 1; n <= steps(g); n++) { const a = await mile({ [g]: n - 1 }), b = await mile({ [g]: n }), c = await mile({ ...FULL, [g]: n - 1 }), d = await mile({ ...FULL, [g]: n }); by[g]!.push(a.map((x, i) => Math.round(((1 - b[i]! / x) + (1 - d[i]! / c[i]!)) * 500))); } }
  console.log(JSON.stringify([id, (await mile({})).map(x => Math.round(x * 10) / 10), by]));
} else if (has('gains')) {
  const some = opt('gains', '').split(',').filter(Boolean), todo = some.length ? some : Object.keys(LINES), rows = new Map<string, object>(Object.entries(GAINS)); await Promise.all(Array.from({ length: Number(opt('jobs', '3')) }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn(['bun', '--smol', import.meta.path, '--gains-of', id], { stdout: 'pipe', stderr: 'inherit' }), [, mile, by] = JSON.parse(await new Response(p.stdout).text()) as [string, number[], object]; rows.set(id, { mile, by }); console.log(id, JSON.stringify(mile), JSON.stringify(by)); } }));
  writeFileSync(new URL('../src/shared/privateer/gains.ts', import.meta.url), `/** What a part is worth on the clock. Our bot drove a mile of gravel, of tarmac and of snow in the car as the dealer sold it (seconds), and then once with and once without every step; \`by\` is what the step takes off, in thousandths of the time. Brakes are not in it: the bot never gets them hot. Written by tools/privateer.ts --gains */
import type { PrivateCar } from './cars.ts';
import type { GroupId } from './parts.ts';

export const GAINS: Partial<Record<PrivateCar, { mile: readonly number[]; by: Partial<Record<GroupId, readonly (readonly number[])[]>> }>> = {
${Object.keys(LINES).filter(id => rows.has(id)).map(id => `  ${id}: ${JSON.stringify(rows.get(id))},`).join('\n')}
};
`);
} else if (has('wear')) {
  console.log('road   car      skill   time  bumps  worst   heat  discs  km    bill  what'); const cost = (id: Build['id'], a: Ills, b: Ills) => FAULTS.reduce((n, f) => n + Math.max(0, (b[f] ?? 0) >= TROUBLE ? repairPrice(id, f, b[f]!) - repairPrice(id, f, a[f] ?? 0) : 0), 0);
  for (const id of ['lr3', 'cr1', 'cr3', 'nr2', 'nr3', 'ir4', 'wr2', 'wr4']) for (const c of [CLASSES.find(q => q.id === id[0])!]) for (const skill of [0.35, 0.7, 1]) { const m = build(c.ref), r = await drive(find(id), m, skill), s = r.strain; console.log(id.padEnd(6), m.id.padEnd(8), pad(skill, 5), pad(r.time.toFixed(1), 7), pad(r.bumps, 5), pad(s.worst.toFixed(1), 6), pad(s.heat.toFixed(2), 6), pad(s.discs.toFixed(2), 6), pad((s.metres / 1000).toFixed(1), 5), pad('£' + cost(m.id, m.ills, s.ills), 7), ' ', FAULTS.filter(f => (s.ills[f] ?? 0) - (m.ills[f] ?? 0) > 0.03).map(f => `${f} ${(s.ills[f]!).toFixed(2)}`).join(', ')); }
  console.log('\nice-cream   skill  time   spilt  arrived  wage'); for (const id of ['lr1', 'l3', 'lr3', 'c2', 'lr2', 'cr1', 'cr2']) for (const skill of [0, 0.3, 0.6, 1]) { const spec = find(id), r = await drive(spec, van(), skill), d = delivered(r.strain.spilt, r.bumps, r.time, spec); console.log(id.padEnd(10), pad(skill, 6), pad(r.time.toFixed(0), 6), pad(r.strain.spilt.toFixed(1), 7), pad(d.arrived, 7), pad('£' + wage(d.arrived), 7)); }
} else if (has('builds')) {
  const { builds } = await import('./builds.ts');
  await builds(opt('builds', 'pip,vesper,cricket').split(','), find, drive, has('prepared'));
} else if (has('careers')) {
  // ---- what a car is worth on the clock: its parts by gains.ts, its faults by what the bot loses with each of them on two roads
  const one = opt('driver', ''), lose = (one ? JSON.parse(opt('lose', '{}')) : {}) as Record<(typeof FAULTS)[number], number>;
  if (!one) {
    const club = CLASSES[1]!.ref, lap = async (ills: Ills) => { let t = 0; for (const id of ['cr3', 'c2']) { const spec = find(id); t += (await drive(spec, build({ id: club.id, parts: club.parts, ills }), 1)).time / REF[spec.id]![4]!; } return Math.min(9, t / 2); }, sound = await lap({});
    for (const f of FAULTS) lose[f] = Math.max(0, (await lap({ [f]: 0.6 })) / sound - 1) / 0.6; console.log('a fault at its worst, per cent of the time:', FAULTS.map(f => `${f} ${(lose[f] * 100).toFixed(1)}`).join(', '), '\n');
  }
  const { careers, DRIVERS, MARKS } = await import('./drivers.ts');
  const count = Number(opt('careers', '20')), goal = opt('goal', '');
  if (!['', 'cash', 'cup'].includes(goal) || !(Number(opt('jobs', '3')) >= 1) || !Number.isInteger(count) || count < 1) throw new Error('Expected --careers N [--goal cash|cup]');
  if (one) {
    careers(DRIVERS[Number(one)], count, lose, goal, Number(opt('trace', '0')), one === opt('of', '1'));
  } else {
    console.log('Median of ' + count + ' careers each, ' + (goal || 'ordinary') + ', hours / races, then cash at the end');
    console.log('driver'.padEnd(20), Object.values(MARKS).map(t => t.padStart(14)).join(''));
    const todo = DRIVERS.map((_, i) => String(i)), out: string[] = [];
    await Promise.all(Array.from({ length: Number(opt('jobs', '3')) }, async () => {
      for (let i = todo.pop(); i; i = todo.pop()) {
        const child = Bun.spawn(['bun', '--smol', import.meta.path, ...args, '--driver', i, '--lose', JSON.stringify(lose)], { stdout: 'pipe', stderr: 'inherit' });
        out[Number(i)] = await new Response(child.stdout).text();
        if (await child.exited) throw new Error('Career failed for driver ' + i);
      }
    }));
    console.log(out.join('').trimEnd());
  }
} else console.log('bun tools/privateer.ts --times | --cars | --wear | --builds | --careers');

