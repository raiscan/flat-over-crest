/**
 * Works out the medal times of the eight stages of Dust Run, and how much longer or shorter every machine that may go there needs, as it is and as a real one: into src/shared/dustpace.ts.
 *   bun tools/dust.ts [--check] [--jobs 3] [stage ids]     after any change to these stages, to driving, or when a new machine is there
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL_CARS, CARS, CAR_SPEC, isTruck, type CarId } from '../src/contracts.ts';
import { medalTimes } from '../src/game/rules.ts';
import { goes, journey } from '../src/shared/dust.ts';
import { DUST_MEDALS, DUST_PACE } from '../src/shared/dustpace.ts';
import { motorbike } from '../src/shared/shed.ts';
import { bikeTime, referenceTime } from '../src/sim/index.ts';
import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { shareAcross } from './quickline.ts';
import { createGround, EVERY, generateStage, stageById } from '../src/stage/index.ts';

/** whatever somebody can have in the normal game */
const WHO = ALL_CARS.filter(id => goes(id) && (CARS.includes(id) || motorbike(id) || isTruck(id)));
/** what the horn is worth on those that have a boost: the computer never touches it (tools/medals.ts) */
const HORN: Partial<Record<CarId, number>> = { puddle: 0.97, margherita: 0.9, sidekick: 0.9 };
/** Where the computer is no measure of a good driver: in the alleys it brakes for corners at which people lean on the wall. Gold asks for so much less there. Over open country tools/quickline.ts looks for the quickest line, and gold asks for that */
const SHARP: Record<string, number> = { 'medina-1': 0.95 };
const args = process.argv.slice(2), one = args.indexOf('--one'), jobs = args.indexOf('--jobs'), url = new URL('../src/shared/dustpace.ts', import.meta.url);
if (one >= 0) {
  const stage = await generateStage(stageById(args[one + 1])!), ground = createGround(stage), [careful, good, great] = [0.35, 0.75, 1].map(skill => referenceTime(stage, ground, skill)) as [number, number, number], m = medalTimes(stage.road.length, careful, good, great);
  const pace = (real: boolean) => WHO.map(id => { const t = (motorbike(id) ? bikeTime(stage, ground, id, tuningFor(id, TEAM, real)) : referenceTime(stage, ground, 1, id, tuningFor(id, TEAM, real))) * (CAR_SPEC[id].fan ? 0.9 : HORN[id] ?? 1); if (!Number.isFinite(t)) throw new Error(`${id} never arrives on ${stage.spec.id}`); return Math.round((medalTimes(stage.road.length, careful, good, t).gold / m.gold - 1) * 1000); });
  console.log(JSON.stringify([[m.gold * (SHARP[stage.spec.id] ?? 1) * shareAcross(stage, ground, great), m.silver, m.bronze].map(t => Math.round(t * 100) / 100), pace(false), pace(true)])); process.exit();
}
const roads = journey(EVERY).map(s => s.id), some = args.filter(a => roads.includes(a)), todo = [...(some.length ? some : roads)], out = new Map<string, number[][]>();
await Promise.all(Array.from({ length: jobs >= 0 ? Number(args[jobs + 1]) : 3 }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn(['bun', import.meta.path, '--one', id], { stdout: 'pipe', stderr: 'inherit' }), text = await new Response(p.stdout).text(); if (await p.exited) throw new Error(id); out.set(id, JSON.parse(text)); console.log(id, JSON.parse(text)[0].join(' ')); } }));
const medals = roads.map(id => `  '${id}': [${(out.get(id)?.[0] ?? DUST_MEDALS[id] ?? [0, 0, 0]).join(', ')}],\n`).join(''), rows = (set: 'off' | 'on') => WHO.map((id, w) => `    ${id}: [${roads.map((r, i) => out.get(r)?.[set === 'off' ? 1 : 2]?.[w] ?? DUST_PACE[set][id]?.[i] ?? 0).join(', ')}],\n`).join('');
const text = readFileSync(url, 'utf8'), head = text.slice(0, text.indexOf('export const DUST_MEDALS')), fresh = `${head}export const DUST_MEDALS: Record<string, readonly [gold: number, silver: number, bronze: number]> = {\n${medals}};\nexport const DUST_PACE: Record<'off' | 'on', Partial<Record<CarId, readonly number[]>>> = {\n  off: {\n${rows('off')}  },\n  on: {\n${rows('on')}  },\n};\n`;
if (args.includes('--check')) { console.log(fresh === text ? 'the same as in src/shared/dustpace.ts' : 'DIFFERENT from src/shared/dustpace.ts'); process.exit(fresh === text ? 0 : 1); } writeFileSync(url, fresh);
