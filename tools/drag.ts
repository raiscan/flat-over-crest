/**
 * The drag strip, two times for each machine and each distance. Run after a change to driving or to the rules of the strip.
 *   bun tools/drag.ts [--jobs 4] [--check]       --only vesper,daft prints just their rows
 * One driver has the foot down and does nothing else, the other one does everything right. Both have the gears that are quickest for it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL_CARS, isDragster, type CarId, type Fit, type Ground, type StageData } from '../src/contracts.ts';
import { stripAids, stripTuning, timed } from '../src/game/strip.ts';
import type { DragTimes } from '../src/shared/drag.ts';
import { stripFit } from '../src/shared/fit.ts';
import { LEVELS } from '../src/shared/help.ts';
import { STRIPS } from '../src/shared/strip.ts';
import { createBot, createVehicle } from '../src/sim/index.ts';
import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { createGround, generateStage } from '../src/stage/index.ts';

/** One run on the real strip. `gears`: others than the team would fit */
export function run(stage: StageData, ground: Ground, id: CarId, real: boolean, ace: boolean, gears?: Fit['gears']) {
  const team = stripFit(stage.spec, TEAM, id, real), tuning = stripTuning(tuningFor(id, { ...team, gears: gears ?? team.gears }, real), stage.spec), car = createVehicle(stage, ground, id, tuning); car.setAids(stripAids(LEVELS.strong));
  const rider = ace && id === 'secondwind' ? createBot(stage, 1, id, tuning) : null; // somebody has to pedal
  return timed(car, tuning, stage.spec, id, ace, rider ? dt => rider.control(car.state, dt) : undefined);
}

type Entry = [gears: string, normal: DragTimes, real?: DragTimes];
const sum = (t: readonly number[]) => t.reduce((a, b) => a + b);
const args = process.argv.slice(2), arg = (key: string) => args.includes(key) ? args[args.indexOf(key) + 1] : undefined;
async function part(cars: readonly CarId[], first: number, step: number) {
  const strips = await Promise.all(STRIPS.map(async spec => { const stage = await generateStage(spec); return { stage, ground: createGround(stage) }; }));
  for (let i = first; i < cars.length; i += step) {
    const id = cars[i]!; let gears = ''; // 0 short, 1 the usual ones, 2 long, for each distance: in normal cars and then in real ones
    const time = (real: boolean) => strips.flatMap(({ stage, ground }) => {
      const tried = ([0, -1, 1] as const).filter(g => !g || id !== 'secondwind' && !isDragster(id)).map(g => ({ g, t: [false, true].map(ace => Math.round(run(stage, ground, id, real, ace, g).time * 100) / 100) }));
      const best = tried.reduce((a, b) => sum(b.t) < sum(a.t) - .04 ? b : a); if (sum(best.t) === Infinity) throw new Error(`${id} does not get there in its lane`); gears += best.g + 1; return best.t;
    }) as unknown as DragTimes;
    const normal = time(false), same = JSON.stringify(tuningFor(id, TEAM, false)) === JSON.stringify(tuningFor(id, TEAM, true)), real = same ? undefined : time(true);
    console.log(JSON.stringify([id, [same ? gears + gears : gears, normal, ...(real ? [real] : [])]]));
  }
}

if (import.meta.main) {
  const cars = ALL_CARS.filter(id => !arg('--only') || arg('--only')!.split(',').includes(id)); if (!cars.length) throw new Error('No such machine');
  const jobs = Math.max(1, Math.min(cars.length, Math.floor(Number(arg('--jobs') ?? 1))));
  if (arg('--part') !== undefined) await part(cars, Number(arg('--part')), jobs);
  else {
    const got = new Map<CarId, Entry>();
    await Promise.all(Array.from({ length: jobs }, async (_, i) => {
      const p = Bun.spawn(['bun', import.meta.path, ...args, '--part', String(i)], { stdout: 'pipe', stderr: 'inherit' }), rows = await new Response(p.stdout).text();
      if (await p.exited) throw new Error('Could not measure part ' + i);
      for (const line of rows.trim().split('\n')) { const [id, entry] = JSON.parse(line); got.set(id, entry); }
    }));
    if (!cars.every(id => got.has(id))) throw new Error('Some times are missing');
    const lines = cars.map(id => '  ' + id + ': ' + JSON.stringify(got.get(id)!.slice(1)).replaceAll(',', ', ') + ',').join('\n'), sets = cars.map((id, i) => (i % 6 ? ' ' : '\n  ') + id + ": '" + got.get(id)![0] + "',").join('');
    const url = new URL('../src/shared/drag-times.ts', import.meta.url), old = readFileSync(url, 'utf8'), source = old.replace(/(DRAG_TIMES.*= )\{[^]*?\n\};/, (_, head) => `${head}{\n${lines}\n};`).replace(/(DRAG_GEARS.*= )\{[^]*?\n\};/, (_, head) => `${head}{${sets}\n};`);
    if (arg('--only')) console.log(lines + sets);
    else if (args.includes('--check')) { if (source !== old) throw new Error('The times have changed. Run bun tools/drag.ts'); }
    else writeFileSync(url, source);
    console.log(got.size, 'machines timed');
  }
}
