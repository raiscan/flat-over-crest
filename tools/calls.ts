/**
 * Every call the co-driver can make, as clip lists joined by '+': what a recorded voice has to cover.
 *   bun tools/calls.ts [out.json]                 the ten fixed stages: { stages: { id: string[] }, all, clean }
 *   bun tools/calls.ts --random 96 [out.json]     so many random stages, as the game makes them: { count, heard: { call: times }, any: { call: times } }
 *   bun tools/calls.ts --print glen-1             one stage as { id, place, any: string[], heard: string[] }; anything but a fixed stage is the code of a random one
 * `clean` / `heard` are what a driver hears who misses none; after a skipped note any note can start a call, those are in `all` / `any`.
 * Stages are grown side by side, --jobs of them at a time.
 */
import { writeFileSync } from 'node:fs';
import { Calls } from '../src/game/rules.ts';
import { generateStage, randomStage, STAGES } from '../src/stage/index.ts';

interface Said { id: string; place: string; any: string[]; heard: string[] }
type Count = Record<string, number>;
const args = process.argv.slice(2), opt = (name: string, or = '') => { const i = args.indexOf('--' + name); return i < 0 ? or : args.splice(i, 2)[1]; };
const print = opt('print'), length = Number(opt('length', '3000')), road = Number(opt('road', '0.5')), random = Number(opt('random', '0')), jobs = Number(opt('jobs', '10')), out = args[0];

/** many stages, each grown by a process of its own */
export async function callsOf(stages: string[][], jobs = 5): Promise<Said[]> {
  const got: Said[] = [], next = stages.entries();
  await Promise.all(Array.from({ length: jobs }, async () => {
    for (const [i, how] of next) { const p = Bun.spawn(['bun', import.meta.path, '--print', ...how], { stdout: 'pipe', stderr: 'inherit' }); got[i] = JSON.parse(await new Response(p.stdout).text()) as Said; }
  }));
  return got;
}

if (!import.meta.main) { /* only callsOf is wanted */ }
else if (print) {
  const spec = STAGES.find(s => s.id === print) ?? randomStage(print, undefined, length, road), stage = await generateStage(spec);
  const calls = (new Calls(stage.notes) as unknown as { calls: { clips: string[]; end: number }[] }).calls, any = calls.map(c => c.clips.join('+')), heard: string[] = [];
  for (let i = 0; i < calls.length; i = calls[i].end + 1) heard.push(any[i]);
  console.log(JSON.stringify({ id: spec.id, place: spec.place, any, heard } satisfies Said));
} else if (!random) {
  const got = await callsOf(STAGES.map(s => [s.id]), jobs), clean = new Set(got.flatMap(g => g.heard)), all = [...new Set(got.flatMap(g => g.any))];
  for (const g of got) console.log(g.id, g.any.length, 'notes,', g.heard.length, 'calls in a clean run');
  console.log(all.length, 'different calls,', clean.size, 'of them in clean runs');
  if (out) writeFileSync(out, JSON.stringify({ stages: Object.fromEntries(got.map(g => [g.id, g.any])), all, clean: all.filter(k => clean.has(k)) }, null, 1));
} else {
  // the menu's lengths and roads; the longest are left out, they only say more of the same
  const LENGTHS = [3000, 5000, 3000, 8000], ROADS = [0.1, 0.3, 0.5, 0.7, 0.9], count = (lists: string[][]) => { const n: Count = {}; for (const k of lists.flat()) n[k] = (n[k] ?? 0) + 1; return n; };
  const got = await callsOf(Array.from({ length: random }, (_, i) => [`survey ${i}`, '--length', String(LENGTHS[i % 4]), '--road', String(ROADS[i % 5])]), jobs), any = count(got.map(g => g.any));
  if (out) writeFileSync(out, JSON.stringify({ count: random, heard: count(got.map(g => g.heard)), any }, null, 1));
  console.log(random, 'random stages,', Object.keys(any).length, 'different calls');
}
