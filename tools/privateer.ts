/**
 * The career for grown-ups, measured.
 *   bun tools/privateer.ts --times [l1,cr2] [--check] [--jobs 3]   the bot drives the reference car of every class over every road and writes src/shared/privateer/pace.ts; after any change to roads, driving or src/sim/workshop.ts
 *   bun tools/privateer.ts --cars            what every car does, from the dealer's to the works machine
 *   bun tools/privateer.ts --parts [vesper] [--on cr1,nr3,ir1]   what every single part brings on the clock, put on the dealer's car, and taken off the works machine
 *   bun tools/privateer.ts --gains [pip,dado] [--jobs 3]    the same for every car, on gravel, tarmac and snow, and writes src/shared/privateer/gains.ts for the parts page
 *   bun tools/privateer.ts --wear            what a drive takes out of a car, by how it is driven, and how the ice-cream arrives
 *   bun tools/privateer.ts --careers [20]    whole careers of four drivers: how many events and hours until what
 */
import { writeFileSync } from 'node:fs';
import type { SimEvent, StageSpec } from '../src/contracts.ts';
import { Privateer, van, type Kind, type Toll } from '../src/game/privateer.ts';
import { LEVELS, ROADS } from '../src/shared/career.ts';
import { Rng } from '../src/shared/rng.ts';
import { LINES, bodyOf, lineOf } from '../src/shared/privateer/cars.ts';
import { crossTable } from '../src/shared/privateer/calendar.ts';
import { CLASSES, checks, delivered, levelFor, passMark, table, wage, type Leaving } from '../src/shared/privateer/events.ts';
import { FAULTS, TROUBLE, repairPrice, type Ills } from '../src/shared/privateer/faults.ts';
import { gain, ill, mile, newFit, troubles, type Motor } from '../src/shared/privateer/motor.ts';
import { GAINS } from '../src/shared/privateer/gains.ts';
import { BEST, REF } from '../src/shared/privateer/pace.ts';
import { dealer } from '../src/shared/privateer/paper.ts';
import { FULL, GROUPS, steps, type GroupId } from '../src/shared/privateer/parts.ts';
import { createBot } from '../src/sim/index.ts';
import { bench, createOwned, tuned, type Build } from '../src/sim/workshop.ts';
import { createGround, generateStage } from '../src/stage/index.ts';
import { HEAT } from '../src/stage/circuit.ts';
import { makePlan } from '../src/stage/plan.ts';
import { MEASURED, TRACKS } from '../src/stage/stages.ts';

const ALL: readonly StageSpec[] = [...ROADS, ...TRACKS, ...MEASURED];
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
import type { RallyCar } from '../../contracts.ts';
import type { GroupId } from './parts.ts';

export const GAINS: Partial<Record<RallyCar, { mile: readonly number[]; by: Partial<Record<GroupId, readonly (readonly number[])[]>> }>> = {
${Object.keys(LINES).filter(id => rows.has(id)).map(id => `  ${id}: ${JSON.stringify(rows.get(id))},`).join('\n')}
};
`);
} else if (has('wear')) {
  console.log('road   car      skill   time  bumps  worst   heat  discs  km    bill  what'); const cost = (id: Build['id'], a: Ills, b: Ills) => FAULTS.reduce((n, f) => n + Math.max(0, (b[f] ?? 0) >= TROUBLE ? repairPrice(id, f, b[f]!) - repairPrice(id, f, a[f] ?? 0) : 0), 0);
  for (const id of ['lr3', 'cr1', 'cr3', 'nr2', 'nr3', 'ir4', 'wr2', 'wr4']) for (const c of [CLASSES.find(q => q.id === id[0])!]) for (const skill of [0.35, 0.7, 1]) { const m = build(c.ref), r = await drive(find(id), m, skill), s = r.strain; console.log(id.padEnd(6), m.id.padEnd(8), pad(skill, 5), pad(r.time.toFixed(1), 7), pad(r.bumps, 5), pad(s.worst.toFixed(1), 6), pad(s.heat.toFixed(2), 6), pad(s.discs.toFixed(2), 6), pad((s.metres / 1000).toFixed(1), 5), pad('£' + cost(m.id, m.ills, s.ills), 7), ' ', FAULTS.filter(f => (s.ills[f] ?? 0) - (m.ills[f] ?? 0) > 0.03).map(f => `${f} ${(s.ills[f]!).toFixed(2)}`).join(', ')); }
  console.log('\nice-cream   skill  time   spilt  arrived  wage'); for (const id of ['lr1', 'l3', 'lr3', 'c2', 'lr2', 'cr1', 'cr2']) for (const skill of [0, 0.3, 0.6, 1]) { const spec = find(id), r = await drive(spec, van(), skill), d = delivered(r.strain.spilt, r.bumps, r.time, spec); console.log(id.padEnd(10), pad(skill, 6), pad(r.time.toFixed(0), 6), pad(r.strain.spilt.toFixed(1), 7), pad(d.arrived, 7), pad('£' + wage(d.arrived), 7)); }
} else if (has('careers')) {
  // ---- what a car is worth on the clock: its parts by gains.ts, its faults by what the bot loses with each of them on two roads
  const best = mile('vesper', FULL)[0]!, one = opt('driver', ''), lose = (one ? JSON.parse(opt('lose', '{}')) : {}) as Record<(typeof FAULTS)[number], number>;
  if (!one) {
    const club = CLASSES[1]!.ref, lap = async (ills: Ills) => { let t = 0; for (const id of ['cr3', 'c2']) { const spec = find(id); t += (await drive(spec, build({ id: club.id, parts: club.parts, ills }), 1)).time / REF[spec.id]![4]!; } return Math.min(9, t / 2); }, sound = await lap({});
    for (const f of FAULTS) lose[f] = Math.max(0, (await lap({ [f]: 0.6 })) / sound - 1) / 0.6; console.log('a fault at its worst, per cent of the time:', FAULTS.map(f => `${f} ${(lose[f] * 100).toFixed(1)}`).join(', '), '\n');
  }
  const gauge = (m: Motor): number => FAULTS.reduce((k, f) => k * (1 + lose[f] * ill(m, f)), mile(m.id, m.parts)[0]! / best);
  interface Driver { name: string; /** seconds against the bot in the same car, at the start and after much practice */ from: number; to: number; /** chance of a real knock per kilometre */ knock: number; tidy: number }
  const DRIVERS: Driver[] = [{ name: 'has a licence', from: 1.42, to: 1.22, knock: 0.3, tidy: 13 }, { name: 'plays now and then', from: 1.28, to: 1.12, knock: 0.18, tidy: 16 }, { name: 'plays a lot', from: 1.16, to: 1.055, knock: 0.12, tidy: 19 }, { name: 'one of the best', from: 1.07, to: 1.02, knock: 0.07, tidy: 22 }];
  const N = Number(opt('careers', '20')), LIMIT = 40;
  const mean = (a: number[]) => { const q = a.filter(Number.isFinite).sort((x, y) => x - y); return q.length <= a.length / 2 ? '   -  ' : pad(q[Math.floor(a.length / 2)]!.toFixed(1), 6); };
  const MARKS = { first: 'first rally', better: 'better banger', car: 'a club car', club: 'Club', ready: 'rally-ready', national: 'National', modern: 'modern car', international: 'Internat.', world: 'World', full: 'full machine', won: 'World Cup won' } as const;
  if (!one) console.log(`median of ${N} careers: hours of play / rallies and sprints driven\n${'driver'.padEnd(20)} ${Object.values(MARKS).map(t => t.padStart(14)).join('')}   ice-cream  tests  rallycross   \u00a3 an hour`);
  if (!one) { const todo = DRIVERS.map((_, i) => String(i)), out: string[] = []; await Promise.all(Array.from({ length: Number(opt('jobs', '3')) }, async () => { for (let i = todo.pop(); i; i = todo.pop()) out[Number(i)] = await new Response(Bun.spawn(['bun', '--smol', import.meta.path, ...args, '--driver', i, '--lose', JSON.stringify(lose)], { stdout: 'pipe', stderr: 'inherit' }).stdout).text(); })); console.log(out.join('').trimEnd()); }
  for (const d of one ? [DRIVERS[Number(one)]!] : []) {
    const marks: Record<string, [number, number][]> = {}; let rounds = 0, tests = 0, crosses = 0, pay: number[] = [];
    for (let n = 0; n < N; n++) {
      const rng = new Rng(n * 31 + 7, 5), p = new Privateer(() => ({ getItem: () => null, setItem: () => {} }), () => rng.next()), hit: Record<string, [number, number]> = {}; p.begin(); let hours = 0, events = 0, rallies = 0, km = 0; const mark = (k: string) => { hit[k] ??= [hours, rallies]; };
      const practice = () => d.to + (d.from - d.to) * Math.exp(-km / 60);
      const toll = (m: Motor, spec: StageSpec): Toll => {
        const L = spec.length / 1000, ills = { ...m.ills }, add = (f: keyof Ills, x: number) => { ills[f] = Math.min(1, (ills[f] ?? 0) + x); }; add('tyres', 0.022 * L); add('dampers', 0.007 * L); add('discs', 0.006 * L); add('engine', 0.002 * L * (1 + 12 * ill(m, 'sump'))); add('clutch', 0.004 * L);
        if (rng.chance(1 - Math.exp(-d.knock * L))) { const hard = rng.range(0.1, 1) ** 1.6; add('body', 0.1 + 0.4 * hard); if (rng.chance(0.45)) add('radiator', 0.15 + 0.5 * hard); if (rng.chance(0.4)) add('lamp', 1); if (rng.chance(0.4)) add('steering', 0.1 + 0.6 * hard); if (rng.chance(0.25)) add('exhaust', 0.1 + 0.5 * hard); } if (rng.chance(0.12 * L) && !m.parts.guard) add('sump', rng.range(0.1, 0.4)); return { ills, side: 1, metres: spec.length, spilt: 0, blame: {} };
      };
      const run = async (m: Motor, spec: StageSpec): Promise<Leaving> => { const k = gauge(m), time = REF[spec.id]![4]! * k * practice() * (1 + 0.03 * rng.gauss()) + (rng.chance(0.05) ? rng.range(5, 20) : 0); km += spec.length / 1000; hours += (time + 25) / 3600; return { time, bumps: rng.chance(Math.exp(-d.knock * 2)) ? 1 : 4, jump: 0.85 * 60, speed: 0.95 * 60 / Math.max(1, k * 0.8), flicks: rng.chance(0.75) ? 3 : 1 }; };
      while (hours < LIMIT && events < 500) {
        const cls = CLASSES[p.open - 1]!, level = levelFor(cls); hours += 2.5 / 60; if (p.open > 1) mark('club'); if (p.open > 2) mark('national'); if (p.open > 3) mark('international'); if (p.open > 4) mark('world');
        const speed = (m: Motor) => gauge(m) * practice() * 1.015, real = (m: Motor) => mile(m.id, {})[0]! < 74, L = (spec: StageSpec) => spec.length / 1000, bill = (m: Motor, km: number) => km * (d.knock * (repairPrice(m.id, 'body', 0.2) * 0.7 + repairPrice(m.id, 'radiator', 0.35) * 0.45 + repairPrice(m.id, 'steering', 0.35) * 0.4 + repairPrice(m.id, 'lamp', 1) * 0.4) + repairPrice(m.id, 'tyres', 0.5) * 0.044 + repairPrice(m.id, 'dampers', 0.5) * 0.014);
        // buying: something quicker, as good as the money allows, after a look underneath; the old one goes to the dealer
        const mine = p.motor, budget = p.money + (mine ? dealer(mine) : 0) - (mine ? cls.entry * 1.5 + 80 : 110);
        if (p.ads.some(a => !lineOf(a.motor.id).humble && !a.gone && a.ask * 0.94 <= budget)) mark('better');
        if (!mine || !real(mine)) for (const { a, i } of p.ads.map((a, i) => ({ a, i })).filter(({ a, i }) => (p.shut(i) ?? 'money') === 'money' && a.ask <= Math.min(budget, 12000) && bodyOf(a.motor.id) === a.motor.id && (!mine || (real(a.motor) ? !lineOf(a.motor.id).humble : mile(a.motor.id, a.motor.parts)[0]! < mile(mine.id, mine.parts)[0]! * 0.975))).sort((x, y) => mile(x.a.motor.id, {})[0]! - mile(y.a.motor.id, {})[0]! || y.a.ask - x.a.ask)) {
          if (p.money > 200) { p.inspect(i); if (a.ask + troubles(a.motor).reduce((n, f) => n + p.price(a.motor, f) * (f === 'sills' ? 1 : lose[f] > 0.03 ? 0.4 : 0), 0) > budget) continue; } p.offer(i, Math.round(a.ask * 0.88)); if (a.gone) continue; if (mine) p.sell(mine); if (p.buy(i)) break;
        }
        // later: the works machine is finished and there is money left for one that can do more
        const ripe = p.motor; if (ripe && p.money > 24000 && GROUPS.every(g => (ripe.parts[g] ?? 0) === steps(g))) { const i = p.ads.findIndex((a, i) => !p.shut(i) && a.ask <= p.money - 6000 && !lineOf(a.motor.id).humble && mile(a.motor.id, FULL)[0]! < mile(ripe.id, FULL)[0]! * 0.99); if (i >= 0) { if (p.motors.length > 2) p.sell(p.motors.find(q => q !== ripe)!); p.buy(i); } }
        const m = p.motor; if (m && !lineOf(m.id).humble) { mark('car'); if (checks(CLASSES[2]!, m).every(c => c.ok || c.unsure)) mark('ready'); } if (p.wealth > lineOf('baram').price * 1.05 + cls.entry) mark('modern');
        if (m) {
          for (const f of troubles(m).filter(q => m.known.includes(q)).sort((x, y) => p.price(m, x) - p.price(m, y))) if (p.price(m, f) < (p.money - cls.test) * 0.6 && (lose[f] > 0.01 || p.price(m, f) < p.money * 0.15 || f === 'sills')) p.repair(m, f); if (cls.needs.length && p.money > 100 && !m.known.includes('sills') && ill(m, 'sills') >= TROUBLE) p.ramp(m);
          for (const c of checks(cls, m)) if (!c.ok) { const g = ({ guard: 'guard', cage: 'cage', harness: 'harness', extinguisher: 'extinguisher' } as const)[c.id as 'guard']; if (g && p.priceOf(m, g) < p.money - cls.entry) p.fit(m, g); }
          // parts: what brings most for its price, as long as the next entries can still be paid. A car that will be sold again gets only what is cheap
          const cap = real(m) ? Infinity : 180, worthIt = (g: GroupId) => { const x = gain(m.id, m.parts, g); return (x ? Math.max(0.03, x[0]! * 2 + x[1]! + x[2]!) : 0.03) / p.priceOf(m, g); };
          for (let k = 0; k < 4; k++) { const g = GROUPS.filter(q => (m.parts[q] ?? 0) < steps(q) && p.priceOf(m, q) < Math.min(cap, p.money - cls.entry * 2 - 100) && (real(m) || -(p.sums.parts ?? 0) < 450)).sort((x, y) => worthIt(y) - worthIt(x))[0]; if (!g) break; p.fit(m, g); }
          if (GROUPS.every(g => (m.parts[g] ?? 0) === steps(g)) && !lineOf(m.id).humble) mark('full');
        }
        if (hit.full && hit.won) break;
        // what next: a test that can be passed, then the rally that opens the next class, then whatever pays best by the minute, then Mr Frost
        const fair = (kind: Kind, c: (typeof CLASSES)[number]) => { const roads = kind === 'sprint' ? [p.sprint.road] : levelFor(c).rally.roads, times = roads.map(r => REF[r.id]![4]! * speed(m!)), prizes = p.prizes(kind, c.id + 'r'); let sum = 0; for (let s = 0; s < 4; s++) sum += prizes[table(c, n * 97 + events * 11 + s, roads, times).findIndex(r => r.who < 0)]! / 4; const pay = sum - p.fee(kind, c.id + 'r') - bill(m!, roads.reduce((s, r) => s + L(r), 0)); return { kind, id: kind === 'sprint' ? 'l' : c.id + 'r', pay, rate: pay / (times.reduce((s, x) => s + x + 25, 0) / 60 + 2.5 + (roads.length - 1) * 2) }; };
        const laps = () => { const { cls: c, road: r } = p.cross, lap = REF[r.id]![4]! * speed(m!), prizes = p.prizes('cross', 'l'); let sum = 0; for (let w = 0; w < 4; w++) sum += prizes[crossTable(c, n * 97 + events * 11 + w, p.week, r, 4, lap * 4).findIndex(x => x.who < 0)]! / 4; const pay = sum - p.fee('cross', 'l') - bill(m!, 7 * L(r)) * 1.5; return { kind: 'cross' as Kind, id: 'l', pay, rate: pay / ((lap * 7 + 50) / 60 + 4.5) }; };
        const test = m ? level.tests.find(t => !p.has(t.id) && (t.goal !== 'time' && t.goal !== 'stop' || REF[t.road.id]![4]! * speed(m) < passMark(cls, t) * 0.99)) : undefined; let kind: Kind = 'round', id = 'l';
        if (test && p.money > cls.test * 1.5 + 25) { kind = 'test'; id = test.id; } else if (m) {
          const all = CLASSES.slice(0, p.open).filter(c => !p.bar('rally', c.id + 'r')).map(c => fair('rally', c)), top = all.find(x => x.id === level.rally.id); if (!p.bar('sprint', 'l')) all.push(fair('sprint', p.sprint.cls)); if (!p.bar('cross', 'l')) all.push(laps()); all.sort((x, y) => y.rate - x.rate); const go = top && p.signatures(cls) < 2 && (top.pay > -cls.entry * 0.7 || cls.id === 'l') && p.money > cls.entry * 2.5 ? top : all[0] && all[0].pay > 5 ? all[0] : null; if (go) ({ kind, id } = go);
        }
        if (kind === 'round') rounds++; if (kind === 'test') tests++; if (kind === 'rally' || kind === 'sprint' || kind === 'cross') rallies++; if (kind === 'cross') crosses++;
        if (kind === 'rally') mark('first'); const got = p.enter(kind, id); if (!got) throw new Error(`nothing to do: ${kind} ${id} ${p.money} ${p.bar(kind, id)}`); if (has('trace') && one === opt('of', '1') && n === 0 && events < Number(opt('trace', '60'))) console.log(events, hours.toFixed(2), `\u00a3${p.money}`, m ? `${m.id} ${(gauge(m)).toFixed(2)} ${troubles(m).join(',')} ${JSON.stringify(m.parts)}` : 'no car', kind, id); if ('found' in got) continue; events++;
        while (p.event) {
          const e = p.event, spec = p.drive()!; if (kind === 'round') { hours += (REF[spec.id]![0]! * 1.4 + 25) / 3600; p.finish({ time: REF[spec.id]![0]! * 1.4, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ills: {}, side: 1, metres: spec.length, spilt: (24 - d.tidy) / 0.55 * rng.range(0.5, 1.5), blame: {} }); break; }
          const done = await run(e.motor, spec); if (kind === 'cross') { const n = e.times.length ? 4 : HEAT; hours += (n - 1) * done.time / 3600; done.time *= n; } if (test && kind === 'test') { const slow = Math.sqrt(mile(cls.ref.id, cls.ref.parts)[0]! / best / gauge(e.motor)); done.jump = passMark(cls, test) * rng.range(0.85, 1.4) * slow; done.speed = passMark(cls, test) * rng.range(0.92, 1.15) * slow; }
          const res = p.finish(done, toll(e.motor, kind === 'cross' ? { ...spec, length: spec.length * (e.times.length ? 4 : HEAT) } : spec)); if (res?.rally && !res.rally.over) { hours += 2 / 60; for (const t of p.tasks.filter(q => 'fault' in q.job && ill(e.motor, q.job.fault) >= TROUBLE && !['body', 'lamp', 'exhaust'].includes(q.job.fault))) if (e.service!.spent + t.minutes <= cls.minutes && t.price < p.money * 0.5) p.service(t.job); }
          if (res?.rally?.over && kind === 'rally' && cls.id === 'w' && res.cls.id === 'w' && res.rally.place === 1) mark('won');
        }
      }
      for (const k of Object.keys(MARKS)) (marks[k] ??= []).push(hit[k] ?? [Infinity, Infinity]); pay.push((p.sums.prizes ?? 0) / hours);
    }
    console.log(d.name.padEnd(20), Object.keys(MARKS).map(k => `${mean(marks[k]!.map(x => x[0])).trim()} / ${mean(marks[k]!.map(x => x[1])).trim().replace('.0', '')}`.padStart(14)).join(''), pad((rounds / N).toFixed(1), 11), pad((tests / N).toFixed(0), 6), pad((crosses / N).toFixed(0), 12), pad((pay.reduce((a, b) => a + b, 0) / N).toFixed(0), 11));
  }
} else console.log('bun tools/privateer.ts --times | --cars | --wear | --careers');

