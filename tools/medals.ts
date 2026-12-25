/**
 * Works out the medal times of the fixed stages (the bot drives each three times: carefully, well, very well) and puts them into src/game/medals.ts; and how much
 * longer or shorter every car needs there, as it is and as a real one, for the cars' own medals: into src/shared/carpace.ts.
 *   bun tools/medals.ts [--check] [--jobs 5]        after any change to roads, ground or driving; test/sim/fixed-stages.test.ts notices when it was forgotten
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CARS } from '../src/contracts.ts';
import { medalTimes } from '../src/game/rules.ts';
import { referenceTime } from '../src/sim/index.ts';
import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { createGround, generateStage, stageById, STAGES } from '../src/stage/index.ts';
const one = process.argv.indexOf('--one'), jobs = process.argv.indexOf('--jobs');
if (one > 0) {
  const stage = await generateStage(stageById(process.argv[one + 1])!), ground = createGround(stage), [careful, good, great] = [0.35, 0.75, 1].map(skill => referenceTime(stage, ground, skill)), m = medalTimes(stage.road.length, careful, good, great);
  const track = [m.gold, m.silver, m.bronze].map(t => Math.round(t * 100) / 100);
  // a car's gold, by the same rule, against that of the stage
  const own = (real: boolean) => CARS.map(id => Math.round((medalTimes(stage.road.length, careful, good, referenceTime(stage, ground, 1, id, tuningFor(id, TEAM, real))).gold / track[0]! - 1) * 1000));
  console.log(JSON.stringify([track, own(false), own(true)]));
} else {
  const todo = STAGES.map(s => s.id), out = new Map<string, number[][]>();
  await Promise.all(Array.from({ length: jobs > 0 ? Number(process.argv[jobs + 1]) : 5 }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn(['bun', import.meta.path, '--one', id], { stdout: 'pipe', stderr: 'inherit' }), text = await new Response(p.stdout).text(); if (await p.exited) throw new Error(id); out.set(id, JSON.parse(text)); } }));
  const track = STAGES.map(s => `  '${s.id}': [${out.get(s.id)![0]!.join(', ')}],\n`).join(''), pace = (set: 1 | 2) => CARS.map((id, i) => `    ${id}: [${STAGES.map(s => out.get(s.id)![set]![i]).join(', ')}],\n`).join('');
  console.log(`${track}\noff\n${pace(1)}\non\n${pace(2)}`);
  /** new rows between the line that ends with `from` and the one that is `to`; the same ones in another order stay as they are */
  const fill = (file: string, ...parts: [from: string, to: string, rows: string][]) => {
    const url = new URL(file, import.meta.url), sorted = (t: string) => t.trimEnd().split('\n').sort().join(); let text = readFileSync(url, 'utf8');
    for (const [from, to, rows] of parts) {
      const a = text.indexOf(from) + from.length, b = text.indexOf(to, a); if (a < from.length || b < 0) throw new Error(`${file}: where is "${from.trim()}"?`);
      if (sorted(text.slice(a, b)) !== sorted(rows)) text = text.slice(0, a) + rows + text.slice(b);
    }
    writeFileSync(url, text);
  };
  if (!process.argv.includes('--check')) {
    fill('../src/game/medals.ts', ['number]> = {\n', '};\n', track]);
    fill('../src/shared/carpace.ts', ['  off: {\n', '  },\n', pace(1)], ['  on: {\n', '  },\n', pace(2)]);
  }
}
