/**
 * Works out the medal times of the fixed stages (the bot drives each three times: carefully, well, very well) and writes src/game/medals.ts.
 *   bun tools/medals.ts [--check]        after any change to roads, ground or driving; test/sim/fixed-stages.test.ts notices when it was forgotten
 */
import { writeFileSync } from 'node:fs';
import { medalTimes } from '../src/game/rules.ts';
import { referenceTime } from '../src/sim/index.ts';
import { createGround, generateStage, stageById, STAGES } from '../src/stage/index.ts';
const one = process.argv.indexOf('--one');
if (one > 0) {
  const stage = await generateStage(stageById(process.argv[one + 1])!), ground = createGround(stage), [careful, good, great] = [0.35, 0.75, 1].map(skill => referenceTime(stage, ground, skill)), m = medalTimes(stage.road.length, careful, good, great);
  console.log(JSON.stringify([m.gold, m.silver, m.bronze].map(t => Math.round(t * 100) / 100)));
} else {
  const rows: string[] = [], todo = STAGES.map(s => s.id), out = new Map<string, number[]>();
  await Promise.all(Array.from({ length: 5 }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn(['bun', import.meta.path, '--one', id], { stdout: 'pipe', stderr: 'inherit' }), text = await new Response(p.stdout).text(); if (await p.exited) throw new Error(id); out.set(id, JSON.parse(text.trim().split('\n').pop()!)); } }));
  for (const s of STAGES) rows.push(`  '${s.id}': [${out.get(s.id)!.join(', ')}],`); console.log(rows.join('\n'));
  if (!process.argv.includes('--check')) writeFileSync(new URL('../src/game/medals.ts', import.meta.url), `import type { StageData, StageSpec } from '../contracts.ts';
import { factsOf } from '../shared/places.ts';
import { stageById } from '../stage/stages.ts';

/** seconds for gold, silver and bronze on the fixed stages; written by tools/medals.ts */
export const MEDALS: Record<string, readonly [number, number, number]> = {
${rows.join('\n')}
};

/** known without driving; null for random stages */
export function knownMedals(spec: StageSpec): StageData['medals'] | null {
  const m = factsOf(spec.place)?.lap?.medals ?? MEDALS[spec.id], s = stageById(spec.id); if (!m || !s || s.seed !== spec.seed || s.length !== spec.length || s.difficulty !== spec.difficulty || s.look !== spec.look) return null;
  return { gold: m[0], silver: m[1], bronze: m[2] };
}
`);
}
