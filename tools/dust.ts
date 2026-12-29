/**
 * Works out the medal times of the eight stages of Dust Run, and how much longer or shorter every machine that may go there needs, as it is and as a real one: into src/shared/dustpace.ts.
 *   --back measures single stages the other way, e.g. storm-1-back, into src/shared/backdust.ts. Use whole rows when measuring platinum.
 *   bun tools/dust.ts [--back] [--check] [--jobs 3] [--only conker,leek] [--rows folder] [stage ids]     after any change to these stages, to driving, or when a new machine is there
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ALL_CARS, CARS, CAR_SPEC, RALLY_CARS, isTruck, type CarId } from '../src/contracts.ts';
import { medalTimes, platinumTime } from '../src/game/rules.ts';
import { goes, journey } from '../src/shared/dust.ts';
import { roadFit } from '../src/shared/fit.ts';
import * as there from '../src/shared/dustpace.ts';
import * as home from '../src/shared/backdust.ts';
import { motorbike } from '../src/shared/shed.ts';
import { bikeTime, referenceTime } from '../src/sim/index.ts';
import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { byLamps, quickest, ways, type Way } from './quickline.ts';
import { threeLamps, visibleRuns, stormTarget } from './threelamps.ts';
import { createGround, EVERY, generateStage, stageById } from '../src/stage/index.ts';

/** whatever somebody can have in the normal game */
const EVERYBODY = ALL_CARS.filter(id => goes(id) && (CARS.includes(id) || motorbike(id) || isTruck(id)));
/** --only conker,leek: just these, the others keep what they have. For new machines */
const only = process.argv.indexOf('--only'), WHO = only < 0 ? EVERYBODY : EVERYBODY.filter(id => process.argv[only + 1]!.split(',').includes(id));
/** what the horn is worth on those that have a boost: the computer on the track never touches it (tools/medals.ts). In the storm the search uses the horn itself */
const HORN: Partial<Record<CarId, number>> = { buspass: .96, puddle: 0.97, margherita: 0.9, sidekick: 0.9 };
/**
 * Gold is measured on the quicker of the track and the best line, with the feet of somebody who dares (tools/quickline.ts), for every machine by itself: the computer keeps to the middle of the road, brakes for every crest and never plans for more
 * than 114 mph, and on long straights and in open country all of that costs it up to a fifth. In the storm both the planned line and a driver seeing three lamps try both ways through the fork. A drive outside the lamps does not count. Silver, bronze and pace still go by the computer on the track; the first two of the others also go by gold.
 * Try the usual setup for the road and the team setup. Keep the long gears in the search even where the garage now recommends short gears for the Daft on the track. In the storm try the tyres and springs with the team's gears on dirt too. Nothing from the shed can have parts, and the Kettle uses its whistle. With and without light help the driver in the dust must be within 3 % of gold.
 * GOLD: so much slower than that is still gold. The owner's own drive through the eight stages as they were on 28 December 2026 took 0.97 to 1.10 of the best line, 1.02 on average.
 */
const GOLD = 1.02, FAN = 0.95, sure: readonly CarId[] = ['vesper', 'baram', 'pip'];
const args = process.argv.slice(2), back = args.includes('--back'), { DUST_LINE, DUST_MEDALS, DUST_PACE } = back ? home : there, one = args.indexOf('--one'), jobs = args.indexOf('--jobs'), url = new URL(back ? '../src/shared/backdust.ts' : '../src/shared/dustpace.ts', import.meta.url);
if (one >= 0) {
  const stage = await generateStage(stageById(args[one + 1])!), ground = createGround(stage), [careful, good, great] = [0.35, 0.75, 1].map(skill => referenceTime(stage, ground, skill)) as [number, number, number], m = medalTimes(stage.road.length, careful, good, great);
  const slow = (id: CarId) => (CAR_SPEC[id].fan ? 0.9 : HORN[id] ?? 1), pace = (real: boolean) => WHO.map(id => { const t = (motorbike(id) ? bikeTime(stage, ground, id, tuningFor(id, TEAM, real)) : referenceTime(stage, ground, 1, id, tuningFor(id, TEAM, real))) * slow(id); if (!Number.isFinite(t)) throw new Error(`${id} never arrives on ${stage.spec.id}`); return Math.round((medalTimes(stage.road.length, careful, good, t).gold / m.gold - 1) * 1000); });
  // In the storm everybody tries both ways of the fork. Elsewhere three cars try every line first and the others start with their quickest.
  const lamps = byLamps(stage), stock = (id: CarId) => lamps && CAR_SPEC[id].shed; // only this stage has been measured again on the parts the shed can have
  const all = ways(stage, ground), few = new Set<Way>(), rank = new Map<Way, number>(), fits = (id: CarId, real: boolean) => (stock(id) ? [TEAM] : [TEAM, { ...TEAM, ...roadFit(stage.spec, id, real) }]).map(f => tuningFor(id, f, real)), first = new Map<string, number>();
  const dirt = all.filter(w => w.dirt), timed = new Map<string, ReturnType<typeof quickest>>();
  const drive = lamps && threeLamps(stage, ground), seen = new Map<string, ReturnType<typeof visibleRuns>>(), floor = new Map<string, number>();
  for (const id of lamps ? new Set<CarId>(['vesper', ...WHO]) : sure) for (const real of [false, true]) {
    if (lamps && real && !WHO.includes(id)) continue;
    const tryFit = (f: ReturnType<typeof tuningFor>, list = all) => {
      if (!lamps) return quickest(list, id, f);
      const key = id + (list === dirt ? 'dirt' : '') + JSON.stringify(f); // bikes and trucks drive alike with Real cars on and off
      if (!timed.has(key)) timed.set(key, quickest(list, id, f)); return timed.get(key)!;
    }, setups = fits(id, real), tried = setups.map(f => tryFit(f));
    // A small machine may run flat out all the way but never pull the long gears. Try the tyres and springs without them there.
    if (dirt.length && !stock(id)) tried.push(tryFit(tuningFor(id, { ...TEAM, ...roadFit(stage.spec, id, real), gears: 0 }, real), dirt));
    const [best] = tried.sort((a, b) => a.time - b.time);
    if (drive) {
      const key = id + JSON.stringify(setups);
      if (!seen.has(key)) seen.set(key, visibleRuns(drive, id, setups));
      const runs = seen.get(key)!, { time, off, light, floor: minimum } = stormTarget(best!.time, runs), sight = runs.find(r => r.time === time);
      if (!Number.isFinite(minimum)) throw new Error(`${id} cannot get through the lamps with ${Number.isFinite(off) ? 'light help' : 'no help'}`);
      first.set(id + real, time); floor.set(id + real, minimum);
      console.error(id, real ? 'on' : 'off', time, sight ? `${sight.fork}, three lamps ${sight.help} ${sight.k}` : best!.way.name, 'off', off, 'light', light);
      continue;
    }
    first.set(id + real, best!.time);
    few.add(best!.way); for (const { order } of tried) order.forEach((way, n) => rank.set(way, Math.min(rank.get(way) ?? 999, n)));
  }
  const alone = (id: CarId, real: boolean) => { const fit = tuningFor(id, TEAM, real); return motorbike(id) ? bikeTime(stage, ground, id, fit) : referenceTime(stage, ground, 1, id, fit); }, usual = first.get('vesperfalse')! / alone('vesper', false), ranked = [...all].filter(w => !few.has(w)).sort((a, b) => rank.get(a)! - rank.get(b)!), done = new Map<string, number>(), /** on a road there are so few ways that everybody tries all of them */ road = all.length < 12;
  /**
   * Whoever gains less on the computer than the Vesper does with the ways of the three has perhaps only not found its own: then it goes through all the others, those that were good for the three first, until it gains as much or twenty more bring nothing. A small thing beside the
   * road is enough to throw a single way off, and without this gold was up to a fifth easier for some than for others. There are bikes that fall with all the thumbs at once and get through with one: so these are tried singly as well
   */
  const own = (id: CarId, real: boolean) => {
    const known = first.get(id + real); if (known) return known; const setups = fits(id, real), key = id + JSON.stringify(setups), same = done.get(key); if (same) return same; // to bikes and trucks "Real cars" makes no difference
    const enough = alone(id, real) * usual * 1.02, on = (list: readonly Way[], tuned: typeof setups) => Math.min(...tuned.map(f => quickest(list, id, f).time)), quick = on([...few], setups); let best = quick, n = 0;
    const search = (tuned: typeof setups) => { let vain = 0; for (let q = 0; q < ranked.length && (road || best > enough && vain < 20); q += 4) { const now = Math.min(best, on(ranked.slice(q, q + 4), tuned)); vain = now < best * 0.997 || now === Infinity ? 0 : vain + 4; best = now; n += 4; } }; if (quick > enough) search(setups);
    if (best > enough * 1.02) { const parts = roadFit(stage.spec, id, real); search((['tyres', 'springs', 'gears'] as const).filter(k => parts[k] !== undefined && parts[k] !== TEAM[k]).map(k => tuningFor(id, { ...TEAM, [k]: parts[k] }, real))); }
    if (n) console.error(`${stage.spec.id} ${id}${real ? ' real' : ''}: ${quick.toFixed(1)} s, after ${n} more ways ${best.toFixed(1)}`); done.set(key, best); return best;
  };
  // With the lamps, count only what a machine actually drove. The lower bound is rounded up so neither help setting loses its 3 % to rounding.
  // Sometimes the computer wins by staying on the track, especially on the pass. It never presses the horn.
  // Compare with the time it actually drove. Taking a tenth off that too would put the scooter out of reach.
  const line = (id: CarId, real: boolean) => {
    const track = alone(id, real), quick = own(id, real) * (lamps ? 1 : CAR_SPEC[id].fan ? FAN : HORN[id] ?? 1);
    return lamps ? GOLD * quick : Math.min(track * slow(id) * 1.055 + 0.5, GOLD * Math.min(quick, track)); // in the storm nobody has checked whether the computer stayed between the lamps
  };
  const lead = line('vesper', false), gold = lamps ? Math.max(Math.round(lead * 100), Math.ceil(floor.get('vesperfalse')! * 100)) / 100 : lead;
  const best = (real: boolean) => WHO.map(id => {
    const mark = Math.round((line(id, real) / gold - 1) * 1000);
    return lamps ? Math.max(mark, Math.ceil((floor.get(id + real)! / gold - 1) * 1000)) : mark;
  });
  const row = [[gold, m.silver, m.bronze, m.gold].map(t => Math.round(t * 100) / 100), pace(false), pace(true), best(false), best(true)];
  if (stage.spec.back && only < 0) {
    const fastest = Math.min(...RALLY_CARS.filter(goes).map(id => lamps ? own(id, true) : Math.min(own(id, true), alone(id, true))));
    row.push([Math.round(platinumTime(gold, fastest) * 100) / 100]);
  }
  console.log(JSON.stringify(row)); process.exit();
}
/** --rows folder: what `--one gorge-1` has printed lies there as gorge-1.json, for whoever lets the stages run beside each other */
const folder = args.indexOf('--rows'), ready = (id: string) => { const f = `${args[folder + 1]}/${id}.json`; return folder >= 0 && existsSync(f) ? readFileSync(f, 'utf8') : null; };
const roads = journey(EVERY).map(s => back ? s.id + '-back' : s.id), some = args.filter(a => roads.includes(a)), todo = [...(some.length ? some : roads)], out = new Map<string, number[][]>();
await Promise.all(Array.from({ length: jobs >= 0 ? Number(args[jobs + 1]) : 3 }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const made = ready(id); if (made) { out.set(id, JSON.parse(made)); console.log(id, JSON.parse(made)[0].join(' ')); continue; } const p = Bun.spawn(['bun', import.meta.path, '--one', id, ...(only < 0 ? [] : ['--only', process.argv[only + 1]!])], { stdout: 'pipe', stderr: 'inherit' }), text = await new Response(p.stdout).text(); if (await p.exited) throw new Error(id); out.set(id, JSON.parse(text)); console.log(id, JSON.parse(text)[0].join(' ')); } }));
const medals = roads.map(id => `  '${id}': [${((back && only >= 0 ? DUST_MEDALS[id] : out.get(id)?.[0]) ?? DUST_MEDALS[id] ?? [0, 0, 0, 0]).join(', ')}],\n`).join(''), rows = (at: number, was: Partial<Record<CarId, readonly number[]>>) => EVERYBODY.map(id => `    ${id}: [${roads.map((r, i) => out.get(r)?.[at]?.[WHO.indexOf(id)] ?? was[id]?.[i] ?? 0).join(', ')}],\n`).join('');
const text = readFileSync(url, 'utf8'), head = text.slice(0, text.indexOf('export const DUST_MEDALS')), table = (name: string, say: string, at: number, was: typeof DUST_PACE) => `/** ${say} */\nexport const ${name}: Record<'off' | 'on', Partial<Record<CarId, readonly number[]>>> = {\n  off: {\n${rows(at, was.off)}  },\n  on: {\n${rows(at + 1, was.on)}  },\n};\n`;
const platinum = back ? `export const DUST_PLATINUM: Record<string, number> = {\n${roads.map(id => `  '${id}': ${out.get(id)?.[5]?.[0] ?? home.DUST_PLATINUM[id]},\n`).join('')}};\n` : '';
const fresh = `${head}export const DUST_MEDALS: Record<string, readonly [gold: number, silver: number, bronze: number, pace: number]> = {\n${medals}};\n${platinum}${table('DUST_PACE', 'silver, bronze and the pace of the others: so many thousandths longer than the Vesper, by the computer on the track', 1, DUST_PACE)}${table('DUST_LINE', 'gold: so many thousandths longer than the Vesper, on the best line for that machine (between the lamps in the storm)', 3, DUST_LINE)}`;
if (args.includes('--check')) { console.log((fresh === text ? 'the same as in ' : 'DIFFERENT from ') + (back ? 'src/shared/backdust.ts' : 'src/shared/dustpace.ts')); process.exit(fresh === text ? 0 : 1); } writeFileSync(url, fresh);
