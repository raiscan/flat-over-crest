/**
 * The drag strip, two times for each machine and each distance. Run after a change to driving or to the rules of the strip.
 *   bun tools/drag.ts [--jobs 4] [--check]       --only vesper,daft prints just their rows
 * One driver has the foot down and does nothing else, the other one does everything right.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL_CARS, type CarId, type Controls, type Ground, type StageData } from '../src/contracts.ts';
import { Lane, straight, stripAids, stripTuning } from '../src/game/strip.ts';
import type { DragTimes } from '../src/shared/drag.ts';
import { LEVELS } from '../src/shared/help.ts';
import { STRIPS } from '../src/shared/strip.ts';
import { createBot, createVehicle } from '../src/sim/index.ts';
import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { createGround, generateStage } from '../src/stage/index.ts';

const DT = 1 / 120;
/** One run. `ace` leaves a tenth of a second after green, off the brake, and changes gear in the best moment. */
export function run(stage: StageData, ground: Ground, id: CarId, real: boolean, ace: boolean) {
  const tuning = stripTuning(tuningFor(id, { ...TEAM, tyres: 'road' }, real), stage.spec), car = createVehicle(stage, ground, id, tuning); car.setAids(stripAids(LEVELS.strong));
  const lane = new Lane(car, tuning, stage, id, 0, { strict: ace, byHand: false }), hands: Controls = { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, quiet: never[] = [];
  const rider = ace && id === 'secondwind' ? createBot(stage, 1, id, tuning) : null; // somebody has to pedal
  lane.green = 2;
  for (let now = DT; !lane.time; now += DT) {
    if (now > 240) throw new Error(id + ' never arrives');
    straight(car.state, 0, hands); hands.brake = Number(ace && now < 2.1); hands.shiftUp = ace && lane.light === 4 && lane.revs >= 1;
    lane.step(DT, now, rider && now > 2.1 ? rider.control(car.state, DT) : rider ? { ...hands, throttle: 0, brake: 0 } : hands, quiet); quiet.length = 0;
  }
  return lane.slip;
}

type Entry = [normal: DragTimes, real?: DragTimes];
const args = process.argv.slice(2), arg = (key: string) => args.includes(key) ? args[args.indexOf(key) + 1] : undefined;
async function part(cars: readonly CarId[], first: number, step: number) {
  const strips = await Promise.all(STRIPS.map(async spec => { const stage = await generateStage(spec); return { stage, ground: createGround(stage) }; }));
  for (let i = first; i < cars.length; i += step) {
    const id = cars[i]!, time = (real: boolean) => strips.flatMap(({ stage, ground }) => [false, true].map(ace => Math.round(run(stage, ground, id, real, ace).time * 100) / 100)) as unknown as DragTimes;
    const same = JSON.stringify(tuningFor(id, TEAM, false)) === JSON.stringify(tuningFor(id, TEAM, true));
    console.log(JSON.stringify([id, same ? [time(false)] : [time(false), time(true)]]));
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
    const lines = cars.map(id => '  ' + id + ': ' + JSON.stringify(got.get(id)).replaceAll(',', ', ') + ',').join('\n');
    const url = new URL('../src/shared/drag-times.ts', import.meta.url), old = readFileSync(url, 'utf8'), source = old.replace(/= \{[^]*\};/, `= {\n${lines}\n};`);
    if (arg('--only')) console.log(lines);
    else if (args.includes('--check')) { if (source !== old) throw new Error('The times have changed. Run bun tools/drag.ts'); }
    else writeFileSync(url, source);
    console.log(got.size, 'machines timed');
  }
}
