/**
 * Works out the medal times of the fixed stages (the bot drives each three times: carefully, well, very well) and puts them into src/game/medals.ts; those for platinum, from the quickest of the real cars; and how much
 * longer or shorter every car needs there, as it is and as a real one, for the cars' own medals: into src/shared/carpace.ts.
 * Of the circuits only the times for a whole race are kept: they say how quick somebody is (src/game/field.ts), and nobody has to wait for them.
 *   bun tools/medals.ts --back [--check] [--jobs 3]    every fixed road the other way, including the island, and every circuit
 *   --rows folder     keep one result per road and use the ones already there. Use a fresh folder after a change to cars, physics or roads.
 *   bun tools/medals.ts --circuits                    only those
 *   bun tools/medals.ts --bikes                       only how long the motorbikes need, for their own medals
 *   bun tools/medals.ts [--check] [--jobs 5]        after any change to roads, ground or driving; test/sim/fixed-stages.test.ts notices when it was forgotten
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CARS, CAR_SPEC, RALLY_CARS, TRUCKS, type CarId } from '../src/contracts.ts';
import { MEDALS } from '../src/game/medals.ts';
import { CAR_PACE } from '../src/shared/carpace.ts';
import { MOTORBIKES, motorbike } from '../src/shared/shed.ts';
import { medalTimes, platinumTime } from '../src/game/rules.ts';
import { bikeTime, referenceTime } from '../src/sim/index.ts';
import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { createGround, generateStage, stageById, MEASURED, STAGES, TRACKS, otherWay } from '../src/stage/index.ts';
const back = process.argv.includes('--back'), roads = back ? STAGES.map(otherWay) : MEASURED, circuits = back ? TRACKS.map(otherWay) : TRACKS;
const bikes = process.argv.includes('--bikes'), WHO: readonly CarId[] = bikes ? MOTORBIKES : [...CARS, ...MOTORBIKES, ...(back ? TRUCKS : [])];
/** What the horn is worth on a machine from the shed: the bot never touches it. Measured on Glen Corrie 1 and Terra Rossa 1 with a driver who uses it on every straight */
const HORN: Partial<Record<CarId, number>> = { buspass: .96, puddle: .97, margherita: .9, sidekick: .9, longweekend: .96, fullenglish: .97, boilwash: .984, kettle: .88 };
const one = process.argv.indexOf('--one'), jobs = process.argv.indexOf('--jobs');
if (one > 0) {
  const stage = await generateStage(stageById(process.argv[one + 1])!), ground = createGround(stage), [careful, good, great] = [0.35, 0.75, 1].map(skill => referenceTime(stage, ground, skill)), m = medalTimes(stage.road.length, careful, good, great);
  const track = [m.gold, m.silver, m.bronze].map(t => Math.round(t * 100) / 100); if (stage.road.lap) { console.log(JSON.stringify([track])); process.exit(); }
  // a car's gold, by the same rule, against that of the stage
  // The bot never quite believes what fans and wind do for a car, and people do: whoever drove them first was a tenth quicker (Col des Aigles 1 in the Midge 1:24.6 against 1:34, the island in the Gale 7:33 against 8:38)
  const measured = new Map<string, number>();
  const best = (real: boolean) => WHO.map(id => {
    const key = id + JSON.stringify(tuningFor(id, TEAM, real)), known = measured.get(key); if (known) return known;
    const time = (motorbike(id) ? bikeTime(stage, ground, id, tuningFor(id, TEAM, real)) : referenceTime(stage, ground, 1, id, tuningFor(id, TEAM, real))) * (CAR_SPEC[id].fan ? 0.9 : HORN[id] ?? 1);
    if (!Number.isFinite(time)) throw new Error(`${id} never arrives on ${stage.spec.id}`); measured.set(key, time); return time;
  }), own = (times: number[]) => times.map(t => Math.round((medalTimes(stage.road.length, careful, good, t).gold / track[0]! - 1) * 1000)), off = best(false), on = best(true);
  console.log(JSON.stringify([track, own(off), own(on), [Math.round(platinumTime(m.gold, bikes ? m.gold : Math.min(...RALLY_CARS.map(id => on[CARS.indexOf(id)]!))) /* nobody else could win it if the fans counted */ * 100) / 100]]));
} else {
  const laps = process.argv.includes('--circuits'), todo = [...(laps ? [] : roads), ...(bikes ? [] : circuits)].map(s => s.id), out = new Map<string, number[][]>();
  if (back && (laps || bikes)) throw new Error('--back measures both roads and circuits with every machine');
  const rows = process.argv.indexOf('--rows');
  await Promise.all(Array.from({ length: jobs > 0 ? Number(process.argv[jobs + 1]) : 5 }, async () => {
    for (let id = todo.shift(); id; id = todo.shift()) {
      const f = rows > 0 ? Bun.file(`${process.argv[rows + 1]}/${id}.json`) : null;
      if (f && await f.exists()) out.set(id, await f.json());
      else {
        const p = Bun.spawn(['bun', import.meta.path, '--one', id, ...(bikes ? ['--bikes'] : []), ...(back ? ['--back'] : [])], { stdout: 'pipe', stderr: 'inherit' });
        const text = await new Response(p.stdout).text(); if (await p.exited) throw new Error(id);
        out.set(id, JSON.parse(text)); if (f) await Bun.write(f, text);
      }
      if (back) console.log(id, out.get(id)![0]!.join(' '));
    }
  }));
  if (back) {
    const url = new URL('../src/shared/backpace.ts', import.meta.url);
    const table = [...roads, ...circuits].map(s => `  '${s.id}': [${out.get(s.id)![0]!.join(', ')}],\n`).join('');
    const platinum = roads.map(s => `  '${s.id}': ${out.get(s.id)![3]![0]},\n`).join('');
    const pace = (set: 1 | 2) => WHO.map((id, i) => `    ${id}: [${roads.map(s => out.get(s.id)![set]![i]).join(', ')}],\n`).join('');
    const text = `import type { CarId } from '../contracts.ts';

/** The other way, measured by tools/medals.ts --back. Car times in thousandths against the road, in the order of STAGES. */
export const BACK_MEDALS: Record<string, readonly [number, number, number]> = {
${table}};
export const BACK_PLATINUM: Record<string, number> = {
${platinum}};
export const BACK_PACE: Record<'off' | 'on', Partial<Record<CarId, readonly number[]>>> = {
  off: {
${pace(1)}  },
  on: {
${pace(2)}  },
};
`;
    if (process.argv.includes('--check')) { if (readFileSync(url, 'utf8') !== text) throw new Error('The times in backpace.ts have changed'); }
    else writeFileSync(url, text); process.exit();
  }
  /** new rows between the line that ends with `from` and the one that is `to`; the same ones in another order stay as they are */
  const fill = (file: string, ...parts: [from: string, to: string, rows: string][]) => {
    const url = new URL(file, import.meta.url), sorted = (t: string) => t.trimEnd().split('\n').sort().join(); let text = readFileSync(url, 'utf8');
    for (const [from, to, rows] of parts) {
      const a = text.indexOf(from) + from.length, b = text.indexOf(to, a); if (a < from.length || b < 0) throw new Error(`${file}: where is "${from.trim()}"?`);
      if (sorted(text.slice(a, b)) !== sorted(rows)) text = text.slice(0, a) + rows + text.slice(b);
    }
    writeFileSync(url, text);
  };
  const track = [...MEASURED, ...TRACKS].map(s => `  '${s.id}': [${(out.get(s.id)?.[0] ?? MEDALS[s.id]!).join(', ')}],\n`).join(''), pace = (set: 1 | 2) => [...CARS, ...MOTORBIKES].map(id => `    ${id}: [${(WHO.includes(id) ? MEASURED.map(s => out.get(s.id)![set]![WHO.indexOf(id)]) : CAR_PACE[set === 1 ? 'off' : 'on'][id]!).join(', ')}],\n`).join('');
  if (laps) { console.log(track); fill('../src/game/medals.ts', ['number]> = {\n', '};\n', track]); process.exit(); }
  if (bikes) { console.log(`off\n${pace(1)}\non\n${pace(2)}`); if (!process.argv.includes('--check')) fill('../src/shared/carpace.ts', ['  off: {\n', '  },\n', pace(1)], ['  on: {\n', '  },\n', pace(2)]); process.exit(); }
  const platinum = MEASURED.map(s => `  '${s.id}': ${out.get(s.id)![3]![0]},\n`).join('');
  console.log(`${track}\nplatinum\n${platinum}\noff\n${pace(1)}\non\n${pace(2)}`);
  if (!process.argv.includes('--check')) {
    fill('../src/game/medals.ts', ['number]> = {\n', '};\n', track], ['number> = {\n', '};\n', platinum]);
    fill('../src/shared/carpace.ts', ['  off: {\n', '  },\n', pace(1)], ['  on: {\n', '  },\n', pace(2)]);
  }
}
