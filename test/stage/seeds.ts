import type { PlaceId, StageSpec } from '../../src/contracts.ts';
import { generateStage } from '../../src/stage/index.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { checkNotes, checkRoad, checkThings, checkTiles } from './checks.ts';

/**
 * `bun test/stage/seeds.ts glen 0 10` tries seeds 0 to 9 of one place and prints one line of JSON. Every seed must give a
 * road within the limits; every tenth is built completely. stage.test.ts runs many of these side by side.
 */
export const seedSpec = (place: PlaceId, i: number): StageSpec => ({ id: `seed-${place}-${i}`, name: 'Seed', place, look: 'glen_mist', seed: 1000 + i * 7919, length: 2000 + ((i * 613) % 2500), difficulty: ((i * 37) % 100) / 100 });
if (import.meta.main) {
  const [place, from, to] = [process.argv[2] as PlaceId, Number(process.argv[3]), Number(process.argv[4])], bad: string[] = []; let made = 0;
  for (let i = from; i < to; i++) {
    const spec = seedSpec(place, i), say = (list: string[]) => { if (list.length) bad.push(`${place} seed ${spec.seed} length ${spec.length}: ${list.slice(0, 4).join('; ')}`); };
    try {
      say(checkRoad(makePlan(spec))); made++;
      if (i % 10 === 3) { const st = await generateStage(spec); say([...checkTiles(st), ...checkThings(st), ...checkNotes(st)]); }
    } catch (e) { bad.push(`${place} seed ${spec.seed}: ${String((e as Error).stack ?? e).slice(0, 300)}`); }
  }
  console.log(JSON.stringify({ made, bad }));
}
