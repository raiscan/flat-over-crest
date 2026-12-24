/** Which animals stand where, without a picture: bun tools/animals-where.ts [terra-1 terra-2 ...]  (stages from cache/stages, see stage-cache.ts) */
import { readFileSync } from 'node:fs';
import type { StageData } from '../src/contracts.ts';
import { settle } from '../src/gfx/animals/place.ts';
import { unpackTree } from '../src/shared/pack.ts';
import { STAGES, createGround } from '../src/stage/index.ts';
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : STAGES.map(s => s.id)) {
  const b = readFileSync(`cache/stages/${id}.bin`), stage = unpackTree<StageData>(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), ground = createGround(stage), t = performance.now(), { animals, groups } = settle(stage, ground);
  console.log(`${id}: ${animals.length} animals in ${groups.length} groups, ${(performance.now() - t).toFixed(0)} ms, ${stage.terrain.lakes.length} lakes`);
  for (const g of groups) { let near = 1e9; for (let i = g.first; i < g.first + g.count; i++) for (let j = 0; j < stage.road.count; j++) near = Math.min(near, Math.hypot(stage.road.x[j] - animals[i].x, stage.road.z[j] - animals[i].z)); console.log(`  s ${g.s.toFixed(0).padStart(5)}  ${g.names} x${g.count}, nearest ${near.toFixed(1)} m from the middle of the road, seen ${g.seen.map(([s, d]) => `${s.toFixed(0)}(${d.toFixed(0)} m)`).join(' ')}`); }
}
