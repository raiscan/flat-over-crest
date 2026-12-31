import type { StageData, StageSpec } from '../contracts.ts';
import { spawnWorker } from '../shared/files.ts';
import { hillById } from '../shared/climb.ts';
import { isStrip } from '../shared/strip.ts';
import { makeTrack } from './practice.ts';
import { makeHill } from './climb.ts';
import { makeStrip } from './strip.ts';
import { Built } from './built.ts';
import { Carver, type Plan, type RawTile } from './carve.ts';
import { createGround } from './ground.ts';
import { buildLand, received, type Land } from './land.ts';
import { writeNotes } from './notes.ts';
import { longer, overLaps } from './circuit.ts';
import { LATER, type Later } from './places.ts';
import { RUNS, choosePlan, drawnRoad, isDrawn, tryRoute, type Candidate } from './plan.ts';
import { dress } from './props.ts';
import { Collector, scatter } from './scatter.ts';
import { assemble, listTiles, type TileId } from './tiles.ts';
import { lampsHome } from './place/storm.ts';
import { turned } from './turn.ts';
import { pave, tread } from './yard.ts';

export type Progress = (done: number, label: string) => void;
export const LABELS = { land: 'Raising the hills', route: 'Finding a good road', tiles: 'Digging ditches and filling puddles', join: 'Laying the road', trees: 'Planting the forest', people: 'Putting up the tape' };

/** messages to and from src/stage/worker.ts */
export type Job =
  | { id: number; type: 'practice' }
  | { id: number; type: 'strip'; spec: StageSpec }
  | { id: number; type: 'land'; spec: StageSpec; /** and send it here */ copy: boolean }
  | { id: number; type: 'route'; spec: StageSpec; run: number }
  /** the road somebody has drawn, with everything that belongs to it */ | { id: number; type: 'lay'; spec: StageSpec }
  | { id: number; type: 'plan'; plan: Plan }
  | { id: number; type: 'tiles'; list: TileId[] }
  | { id: number; type: 'town'; raw: RawTile[] };

interface Helper { send(job: Record<string, unknown>, transfer?: Transferable[]): Promise<any>; stop(): void }
function helpers(count: number): Helper[] {
  const out: Helper[] = [];
  for (let i = 0; i < count; i++) {
    const w = spawnWorker('stage'); if (!w) break;
    let next = 1, over = false; const waiting = new Map<number, { ok: (v: any) => void; bad: (e: Error) => void }>();
    w.onmessage = e => { const { id, error, result } = e.data, p = waiting.get(id); waiting.delete(id); if (!p) return; if (error) p.bad(new Error(error)); else p.ok(result); };
    w.onerror = e => { for (const p of waiting.values()) p.bad(new Error(e.message || 'stage worker failed')); waiting.clear(); };
    out.push({ send: (job, transfer = []) => new Promise((ok, bad) => { if (over) { bad(new Error('stopped')); return; } const id = next++; waiting.set(id, { ok, bad }); w.postMessage({ ...job, id }, transfer); }), stop: () => { over = true; w.terminate(); for (const p of waiting.values()) p.bad(new Error('stopped')); waiting.clear(); } });
  }
  return out;
}
const breathe = () => new Promise<void>(r => setTimeout(r, 0));

/** Same seed, same stage: with workers or without them. `stop`: nobody wants it any more. `wanted`: it is only foreseen; what would hold up the page waits until somebody has really asked for it */
export async function generateStage(spec: StageSpec, onProgress: Progress = () => {}, stop?: AbortSignal, wanted?: Promise<void>): Promise<StageData> {
  if (spec.hill) return makeHill(hillById(spec.id)!);
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4, flat = isStrip(spec), crew = helpers(spec.practice || flat ? 1 : Math.max(2, Math.min(8, cores - 1))); // more of them only get in each other's way
  stop?.addEventListener('abort', () => { for (const h of crew) h.stop(); }); const say: Progress = (done, label) => { if (stop?.aborted) throw new Error('stopped'); onProgress(done, label); };
  if (spec.practice || flat) {
    const make = () => flat ? makeStrip(spec) : makeTrack();
    try { await wanted; say(.12, flat ? 'Sweeping the runway' : 'Clearing the snow'); return crew.length ? await crew[0].send(flat ? { type: 'strip', spec } : { type: 'practice' }) : make(); }
    catch (error) { if (stop?.aborted || !crew.length) throw error; return make(); }
    finally { crew[0]?.stop(); }
  }
  try { if (crew.length >= 2) return await withCrew(spec, crew, say, wanted); await wanted; return await alone(spec, say); }
  catch (problem) { await wanted; if (!crew.length || stop?.aborted) throw problem; console.warn('stage workers failed, carrying on without them', problem); return await alone(spec, say); }
  finally { for (const h of crew) h.stop(); }
}

/** Hand jobs to whoever is free. Everybody has a second one lying ready: this thread draws pictures meanwhile and is slow to answer */
async function share<T, R>(crew: Helper[], jobs: T[], run: (h: Helper, job: T) => Promise<R>, done: (n: number) => void): Promise<R[]> {
  const out = new Array<R>(jobs.length); let next = 0, count = 0;
  await Promise.all([...crew, ...crew].map(async h => { while (next < jobs.length) { const i = next++; out[i] = await run(h, jobs[i]); done(++count); } })); return out;
}

async function withCrew(spec: StageSpec, crew: Helper[], say: Progress, wanted?: Promise<void>): Promise<StageData> {
  say(0.02, LABELS.land);
  // every helper raises the same hills itself: quicker than one doing it and copying megabytes about. This thread has pictures to draw, a second without any on the title page if it did the same, so it takes the one copy
  const town = spec.place === 'medina' && !wanted, foreseen = town || !!wanted && isDrawn(spec), exact = LATER[spec.place as keyof typeof LATER]?.sheer === 'exact', lands = Promise.all(crew.map((h, i) => h.send({ type: 'land', spec, copy: !i && !exact }))), own = exact && !foreseen ? buildLand(spec) : null, [copy] = await lands as [Land | null];
  const raised = () => own ?? (copy ? received(spec, copy) : buildLand(spec)); let land = foreseen ? null : raised(), slim: Plan;
  say(0.2, LABELS.route);
  if (!land) slim = await crew[0].send({ type: 'lay', spec });
  else {
  const here = land, only = drawnRoad(spec, here), runs = Array.from({ length: RUNS }, (_, i) => i); let list = only ? [only] : await share<number, Candidate | null>(crew, runs, (h, run) => h.send({ type: 'route', spec, run }), n => say(0.2 + (0.18 * n) / RUNS, LABELS.route));
  if (!list.some(c => c)) list = await share<number, Candidate | null>(crew, Array.from({ length: 60 - RUNS }, (_, i) => i + RUNS), (h, run) => h.send({ type: 'route', spec, run }), () => {});
  slim = { ...choosePlan(spec, here, list), land: null! };
  }
  await Promise.all(crew.map(h => h.send({ type: 'plan', plan: slim })));
  const ids = listTiles(slim).flat(), jobs: TileId[][] = []; for (let i = 0; i < ids.length; i += 12) jobs.push(ids.slice(i, i + 12));
  const raw = (await share<TileId[], RawTile[]>(crew, jobs, (h, list) => h.send({ type: 'tiles', list }), n => say(0.4 + (0.38 * n) / jobs.length, LABELS.tiles))).flat();
  if (wanted) { for (const h of crew) h.stop(); await wanted; } say(0.79, LABELS.join);
  // A helper already knows the ground under every house. Leave the streets to it too.
  if (town) {
    say(0.86, LABELS.people);
    const stage = await crew[0].send({ type: 'town', raw }, raw.flatMap(t => [t.height.buffer, t.d.buffer, t.s.buffer, t.mask.buffer] as Transferable[]));
    say(1, 'Ready'); return stage;
  }
  return finish(spec, { ...slim, land: land ?? raised() }, raw, say);
}

async function alone(spec: StageSpec, say: Progress): Promise<StageData> {
  say(0.02, LABELS.land); await breathe(); const land = buildLand(spec); say(0.12, LABELS.route); await breathe();
  const only = drawnRoad(spec, land), list: (Candidate | null)[] = only ? [only] : []; for (let r = 0; r < RUNS && !only; r++) { list.push(tryRoute(spec, land, r)); if (r % 3 === 2) { say(0.12 + (0.2 * r) / RUNS, LABELS.route); await breathe(); } }
  if (!list.some(c => c)) for (let r = RUNS; r < 60; r++) list.push(tryRoute(spec, land, r));
  const plan = choosePlan(spec, land, list), carver = new Carver(plan), ids = listTiles(plan).flat(), raw: RawTile[] = [];
  for (let i = 0; i < ids.length; i++) { raw.push(carver.tile(ids[i].level, ids[i].ix, ids[i].iz)); if (i % 40 === 39) { say(0.32 + (0.48 * i) / ids.length, LABELS.tiles); await breathe(); } }
  return finish(spec, plan, raw, say);
}

export async function finish(spec: StageSpec, plan: Plan, raw: RawTile[], say: Progress): Promise<StageData> {
  say(0.8, LABELS.join); await breathe();
  const terrain = assemble(raw); terrain.lakes = plan.land.lakes.map(l => ({ x: l.x, z: l.z, radius: l.radius, y: l.y }));
  const stage: StageData = { spec, road: plan.track.road, terrain, scatter: [], props: [], colliders: { circles: new Float32Array(0), segments: new Float32Array(0) }, notes: [], splits: [], medals: { gold: 0, silver: 0, bronze: 0 }, cameras: [] };
  say(0.86, LABELS.people); await breathe();
  const carver = new Carver(plan), ground = createGround(stage), out = new Collector(), set = dress(carver, ground, out), sown = out.mark(); if (set.yards.round.length || set.yards.along.length) pave(terrain, stage.road, set.yards, carver.n1, carver.n2);
  const own = (LATER[spec.place as keyof typeof LATER] as Later | undefined)?.drawn; if (own?.town) tread(terrain, out.segments, own.town, own.water ?? (() => 0));
  say(0.9, LABELS.trees); await breathe(); await scatter(carver, ground, set.zones, out, breathe); await breathe(); out.thin(set.late, sown); if (!isDrawn(spec)) out.prune(new Built(out.segments));
  if (spec.back && spec.place === 'storm') lampsHome(set.kit);
  stage.scatter = out.groups(); stage.props = set.props; stage.cameras = set.cameras; stage.splits = set.splits; stage.colliders = { circles: new Float32Array(out.circles), segments: new Float32Array(out.segments) };
  if (set.shut) stage.shut = set.shut;
  if (!spec.back) stage.notes = writeNotes(carver, stage.colliders, set.bridges);
  const lanes = plan.branches.filter(b => b.to !== undefined); let made = stage;
  if (lanes.length) {
    const { circuit, open } = LATER[spec.place as keyof typeof LATER] as Later;
    made = circuit ? overLaps(stage, lanes[0], circuit.plan) : { ...stage, joker: lanes.reduce((road, lane) => longer(road, lane, open!.plan.earth), stage.road) };
  }
  if (spec.back) made = turned(made, set);
  say(1, 'Ready'); return made;
}
