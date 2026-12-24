/** Generates stages and keeps them in cache/stages/, so that the workbench starts at once and does not depend on the generator being in one piece. bun tools/stage-cache.ts [glen-1 jarvi-1 ...] */
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STAGES, generateStage, randomStage } from '../src/stage/index.ts';
import { packTree } from '../src/shared/pack.ts';
const dir = join(import.meta.dir, '../cache/stages'); mkdirSync(dir, { recursive: true });
const names = process.argv.slice(2).length ? process.argv.slice(2) : STAGES.map(s => s.id);
for (const n of names) {
  const t = performance.now(), spec = STAGES.find(s => s.id === n) ?? randomStage(n), stage = await generateStage(spec), f = join(dir, n + '.bin'), bytes = packTree(stage); writeFileSync(f + '.new', bytes); renameSync(f + '.new', f);
  console.log(n, `${((performance.now() - t) / 1000).toFixed(1)} s, ${(bytes.length / 1048576).toFixed(1)} MB, ${stage.scatter.reduce((a, g) => a + g.count, 0)} plants and rocks, ${stage.props.length} props`);
}
