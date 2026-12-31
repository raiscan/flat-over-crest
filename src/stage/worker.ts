import { makeTrack } from './practice.ts';
import { makeStrip } from './strip.ts';
import { Carver } from './carve.ts';
import { finish, type Job } from './generate.ts';
import { buildLand, posted, type Land } from './land.ts';
import { choosePlan, drawnRoad, tryRoute } from './plan.ts';

/** One helper of the stage generator. It keeps the land and the plan between jobs. */
let land: Land | null = null, carver: Carver | null = null;
const reply = (id: number, result: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage({ id, result }, transfer);

self.onmessage = async (e: MessageEvent<Job>) => {
  const job = e.data;
  try {
    switch (job.type) {
      case 'land': land = buildLand(job.spec); return reply(job.id, job.copy ? posted(land) : null);
      case 'route': return reply(job.id, tryRoute(job.spec, land!, job.run));
      case 'lay': return reply(job.id, { ...choosePlan(job.spec, land!, [drawnRoad(job.spec, land!)]), land: null });
      case 'plan': carver = new Carver({ ...job.plan, land: land! }); return reply(job.id, true);
      case 'practice':
      case 'strip':
      case 'town': {
        const stage = job.type === 'practice' ? makeTrack() : job.type === 'strip' ? makeStrip(job.spec) : await finish(carver!.plan.spec, carver!.plan, job.raw, () => {});
        return reply(job.id, stage, stage.terrain.levels.flatMap(l => [l.height.buffer, l.coarse.buffer, l.d.buffer, l.s.buffer, l.mask.buffer] as Transferable[]));
      }
      case 'tiles': { const out = job.list.map(t => carver!.tile(t.level, t.ix, t.iz)); return reply(job.id, out, out.flatMap(t => [t.height.buffer, t.d.buffer, t.s.buffer, t.mask.buffer] as Transferable[])); }
    }
  } catch (problem) { (self as unknown as Worker).postMessage({ id: job.id, error: String((problem as Error)?.stack ?? problem) }); }
};
