import type { StageData } from '../../src/contracts.ts';
import { STAGES, createGround, generateStage } from '../../src/stage/index.ts';

/**
 * Runs in a browser: how long a stage takes with workers, whether the workers give exactly what
 * the plain path gives, and what a ground query costs.
 */
function print(st: StageData): number {
  let h = 2166136261; const eat = (a: ArrayBufferView) => { const b = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); };
  for (const l of st.terrain.levels) { eat(l.height); eat(l.coarse); eat(l.d); eat(l.s); eat(l.mask); } eat(st.road.y); eat(st.road.x); for (const g of st.scatter) eat(g.data); eat(st.colliders.circles); eat(st.colliders.segments); for (const c of JSON.stringify([st.notes, st.props, st.cameras])) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
async function main() {
  const q = new URLSearchParams(location.hash.slice(1)), id = q.get('stage') ?? 'glen-2', spec = STAGES.find(s => s.id === id)!, plain = q.get('plain') === '1', crew = globalThis.__WORKERS__;
  const marks: string[] = []; let last = performance.now(), label = ''; const say = (_: number, l: string) => { const t = performance.now(); if (l !== label) { if (label) marks.push(`${label} ${(t - last).toFixed(0)}`); label = l; last = t; } };
  const t0 = performance.now(), st = await generateStage(spec, say), took = performance.now() - t0, a = print(st);
  let same: boolean | null = null, alone = 0; if (plain) { globalThis.__WORKERS__ = undefined; const t = performance.now(); same = print(await generateStage(spec)) === a; alone = performance.now() - t; globalThis.__WORKERS__ = crew; }
  const g = createGround(st), n = 400000; let sum = 0; const t1 = performance.now(); for (let i = 0; i < n; i++) { const k = (i * 7) % st.road.count; sum += g.height(st.road.x[k] + (i % 9) - 4, st.road.z[k] + (i % 7) - 3); } const ns = ((performance.now() - t1) / n) * 1e6;
  (globalThis as Record<string, unknown>).RESULT = { id, length: spec.length, workers: !!crew?.stage, ms: Math.round(took), alone: Math.round(alone), same, print: a, heightNs: Math.round(ns), marks, sum: sum > 0 };
}
main().catch(e => { (globalThis as Record<string, unknown>).RESULT = { error: String((e as Error).stack ?? e) }; });
