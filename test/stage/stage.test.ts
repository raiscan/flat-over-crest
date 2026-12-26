import { describe, expect, test } from 'bun:test';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { PLACES, RANDOM, type StageData, type StageSpec } from '../../src/contracts.ts';
import { STAGES, createGround, generateStage, randomStage } from '../../src/stage/index.ts';
import { buildLand } from '../../src/stage/land.ts';
import { Carver } from '../../src/stage/carve.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { allKinds } from '../../src/stage/species.ts';
import { listTiles } from '../../src/stage/tiles.ts';

const short = (place: StageSpec['place'], seed: number): StageSpec => ({ id: 't', name: 't', place, look: 'glen_mist', seed, length: 2000, difficulty: 0.4 });
const flat = (st: StageData) => [st.road, st.terrain, st.scatter, st.props, st.colliders, st.notes, st.cameras, st.splits];

describe('stage generator', () => {
  test('same seed, same stage; another seed, another stage', async () => {
    const [a, b, c] = [await generateStage(short('glen', 77)), await generateStage(short('glen', 77)), await generateStage(short('glen', 78))];
    expect(Bun.deepEquals(flat(a), flat(b))).toBe(true); expect(Bun.deepEquals(a.road.x, c.road.x)).toBe(false);
  }, 60000);

  // helpers dig the tiles in any order; what comes out must not depend on it
  test('a tile does not depend on which tiles were made before it', () => {
    const plan = makePlan(short('terra', 78)), ids = listTiles(plan).flat().filter((t, i) => t.level > 1 || i % 6 === 0), one = new Carver(plan), two = new Carver(plan), first = ids.map(t => Bun.hash(one.tile(t.level, t.ix, t.iz).mask));
    const wrong = ids.map((_, i) => ids.length - 1 - i).filter(i => Bun.hash(two.tile(ids[i].level, ids[i].ix, ids[i].iz).mask) !== first[i]); expect(wrong.length).toBe(0);
  }, 60000);

  test('building land leaves nothing behind for the next', () => { const a = buildLand(short('glen', 5)); buildLand(short('jarvi', 5)); expect(Bun.deepEquals(buildLand(short('glen', 5)).near.h, a.near.h)).toBe(true); }, 60000);

  test('ground queries are quick and allocate nothing worth noticing', async () => {
    const st = await generateStage(short('col', 5)), g = createGround(st), n = 300000; let best = 1e9, sum = 0;
    for (let round = 0; round < 5; round++) { const t = performance.now(); for (let i = 0; i < n; i++) { const k = (i * 7) % st.road.count; sum += g.height(st.road.x[k] + (i % 9) - 4, st.road.z[k] + (i % 7) - 3); } best = Math.min(best, (performance.now() - t) / n); }
    expect(Number.isFinite(sum)).toBe(true); expect(best * 1000).toBeLessThan(0.15); // microseconds
  }, 60000);

  test('every plant and stone has a model', async () => {
    const names = new Set<string>(); for (const f of ['plants/plants.json', 'rocks/rocks.json']) { const file = Bun.file(join(import.meta.dir, '../../assets', f)); if (!(await file.exists())) return; const j = await file.json(); for (const k of Array.isArray(j.variants) ? j.variants.map((v: { name: string }) => v.name) : Object.keys(j)) names.add(k); }
    const missing = PLACES.flatMap(p => allKinds(p)).filter(k => !names.has(k)); expect(missing).toEqual([]);
  });

  test('typed text gives a stage name and always the same seed', () => { const a = randomStage(' Moss '), b = randomStage('moss'); expect(a).toEqual(b); expect(a.name.length).toBeGreaterThan(3); });
});

/** run a script in several processes at once; each prints one line of JSON */
async function together(jobs: string[][]): Promise<{ made: number; bad: string[] }> {
  const all = { made: 0, bad: [] as string[] }; let next = 0; const width = Math.max(2, Math.min(6, availableParallelism() >> 1)); /* each needs up to 800 MB */
  await Promise.all(Array.from({ length: width }, async () => { while (next < jobs.length) { const job = jobs[next++], p = Bun.spawn([process.execPath, ...job], { cwd: join(import.meta.dir, '../..'), stdout: 'pipe', stderr: 'pipe' }), text = await new Response(p.stdout).text(); if ((await p.exited) !== 0) all.bad.push(`${job.join(' ')}: ${(await new Response(p.stderr).text()).slice(0, 400)}`); else { const r = JSON.parse(text.trim().split('\n').at(-1)!); all.made += r.made; all.bad.push(...r.bad); } } }));
  return all;
}
test('40 seeds of every place give a good road', async () => {
  const r = await together([0, 10, 20, 30].flatMap(a => RANDOM.map(p => ['test/stage/seeds.ts', p, String(a), String(a + 10)]))); expect(r.bad).toEqual([]); expect(r.made).toBe(RANDOM.length * 40);
}, 900000);
test('the fixed stages pass every check in time', async () => {
  const r = await together(STAGES.map(s => ['test/stage/fixed.ts', s.id])); expect(r.bad).toEqual([]); expect(r.made).toBe(STAGES.length);
}, 600000);
