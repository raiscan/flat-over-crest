/**
 * The Nosebleed, one clock for each machine. Run after a change to the road or to driving.
 *   bun tools/nose.ts [--jobs 2] [--check]       --only vesper,daft prints just their rows
 * Make the road once for a whole column, including the lines that cut the corners.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { HOUSE_CARS, CAR_SPEC, type CarId, type Ground, type StageData } from '../src/contracts.ts';
import { medalTimes } from '../src/game/rules.ts';
import { goes } from '../src/shared/dust.ts';
import { oneSet, suits } from '../src/shared/fit.ts';
import { motorbike } from '../src/shared/shed.ts';
import { bikeTime, referenceTime } from '../src/sim/index.ts';
import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { createGround, generateStage, stageById } from '../src/stage/index.ts';
import { botTime, quickLine } from './quickline.ts';

// As in Dust Run. The computer leans into a bend but never touches the horn or asks the fans for more.
const HORN: Partial<Record<CarId, number>> = { puddle: .97, margherita: .9, sidekick: .9 };
const args = process.argv.slice(2), arg = (key: string) => args.includes(key) ? args[args.indexOf(key) + 1] : undefined;
const cars = HOUSE_CARS.filter(goes).filter(id => !arg('--only') || arg('--only')!.split(',').includes(id));
type Row = [gold: number, silver: number, bronze: number, pace: number];
type Entry = [normal: Row, real?: Row];

function clock(stage: StageData, g: Ground) {
  // Try two ways of taking the corners. Discard drives that go wide on the way out.
  const lines = [quickLine(stage, g, -1.45), quickLine(stage, g, -.46)], team = oneSet(stage.spec, TEAM);
  return (id: CarId): Entry => {
    let last = '';
    const time = (real: boolean): Row | null => {
      const road = tuningFor(id, team, real), chosen = tuningFor(id, { ...team, ...suits(stage.spec, id, real) }, real);
      const key = JSON.stringify([road, chosen]);
      if (last === key) return null;
      last = key;
      const usual = (skill: number) => referenceTime(stage, g, skill, id, road);
      const pace = motorbike(id) ? bikeTime(stage, g, id, road) : usual(1);
      if (!Number.isFinite(pace)) throw new Error(id + ' never arrives');
      const { silver, bronze } = medalTimes(stage.road.length, usual(.35), usual(.75), pace);
      let best = pace;
      for (const fit of [road, chosen]) {
        for (const dare of [1, 1.1, 1.17, 1.26, 1.42]) best = Math.min(best, botTime(stage, g, stage.road, dare, id, fit, 0, Infinity, 5.1));
        for (const line of lines) for (const dare of [1.12, 1.25, 1.41, 1.56]) best = Math.min(best, botTime(stage, g, line, dare, id, fit, 0, Infinity, 5.1));
      }
      const gold = best * 1.02 * (CAR_SPEC[id].fan ? .95 : HORN[id] ?? 1);
      return [gold, silver, bronze, pace].map(s => Math.round(s * 100) / 100) as Row;
    };
    const off = time(false)!, on = time(true);
    return on ? [off, on] : [off];
  };
}

if (!cars.length) throw new Error('No such machine in this event');
const jobs = Math.max(1, Math.min(cars.length, Math.floor(Number(arg('--jobs') ?? 1)))), part = arg('--part');
if (part !== undefined) {
  const stage = await generateStage(stageById('nose-1')!), measure = clock(stage, createGround(stage));
  for (let i = Number(part); i < cars.length; i += jobs) console.log(JSON.stringify([cars[i], measure(cars[i]!)]));
} else {
  const got = new Map<CarId, Entry>();
  await Promise.all(Array.from({ length: jobs }, async (_, i) => {
    const p = Bun.spawn(['bun', import.meta.path, ...args, '--part', String(i)], { stdout: 'pipe', stderr: 'inherit' });
    const rows = await new Response(p.stdout).text();
    if (await p.exited) throw new Error('Could not measure part ' + i);
    for (const line of rows.trim().split('\n')) { const [id, entry] = JSON.parse(line); got.set(id, entry); }
  }));
  if (cars.length !== got.size || !cars.every(id => got.has(id))) throw new Error('Some times are missing');
  const lines = cars.map(id => '  ' + id + ': ' + JSON.stringify(got.get(id)).replaceAll(',', ', ') + ',').join('\n');
  const source = `/** Measured by tools/nose.ts. Seconds in normal cars and, where they differ, in real ones. */
import type { CarId } from '../contracts.ts';

export type Times = readonly [gold: number, silver: number, bronze: number, pace: number];
export const NOSE_TIMES: Partial<Record<CarId, readonly [Times, Times?]>> = {
${lines}
};
`, url = new URL('../src/shared/nose-times.ts', import.meta.url);
  if (arg('--only')) console.log(lines);
  else if (args.includes('--check')) { if (source !== readFileSync(url, 'utf8')) throw new Error('The times have changed. Run bun tools/nose.ts'); }
  else writeFileSync(url, source);
  console.log(got.size, 'machines reached the observatory');
}
