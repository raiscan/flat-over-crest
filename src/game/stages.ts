import type { Ground, StageData, StageSpec } from '../contracts.ts';
import { hillById } from '../shared/climb.ts';
import { isStrip } from '../shared/strip.ts';
import { hillRoad } from '../stage/climb.ts';
import { referenceTime } from '../sim/index.ts';
import { spawnWorker } from '../shared/files.ts';
import { createGround, generateStage } from '../stage/index.ts';
import { bullring } from '../stage/bullring.ts';
import { turnedRoad } from '../stage/turn.ts';
import { makePlan } from '../stage/plan.ts';
import type { StagePreview } from '../ui/types.ts';
import { knownMedals } from './medals.ts';
import { makePreview, medalTimes } from './rules.ts';

export interface LoadedStage { stage: StageData; ground: Ground; preview: StagePreview }
type Progress = (done: number, label: string) => void;
export const sameStage = (a: StageSpec, b: StageSpec) => a.id === b.id && a.length === b.length && a.difficulty === b.difficulty && a.seed === b.seed && a.look === b.look;
/** One runway, three lines: only the finish moves. */
const upTo = ({ stage: old, ground }: LoadedStage, spec: StageSpec): LoadedStage => { const stage = { ...old, spec, road: { ...old.road, length: spec.length } }; return { stage, ground, preview: makePreview(stage.road, [], stage.medals) }; };
const task = () => new Promise<void>(resolve => setTimeout(resolve, 0));

interface Pending { spec: StageSpec; promise: Promise<LoadedStage>; done: number; label: string; stop: AbortController; /** nobody has asked for it yet */ quiet: boolean; /** now somebody has */ ask(): void }

export class Stages {
  current: LoadedStage | null = null;
  private glen: LoadedStage | null = null;
  private pending: Pending | null = null;
  private readonly previews = new Map<string, Promise<StagePreview>>();
  report: Progress = () => {};
  /** a road is being made */ get busy(): boolean { return !!this.pending && !this.pending.quiet; }

  /** Somebody looks at this road and may want it: its helpers begin without a word, and wait with the rest. null: at something else now */
  foresee(spec: StageSpec | null): void {
    const { pending } = this, same = (a?: StageSpec) => !!a && !!spec && sameStage(a, spec); if (pending?.quiet && !same(pending.spec)) this.drop();
    if (spec && !pending && !same(this.current?.stage.spec)) this.begin(spec, true).promise.catch(() => { /* It is made when it is asked for. */ });
  }

  async load(spec: StageSpec): Promise<LoadedStage> {
    if (this.current && sameStage(this.current.stage.spec, spec)) return this.current;
    if (this.glen && sameStage(this.glen.stage.spec, spec)) return this.glen;
    if (this.current && isStrip(spec) && isStrip(this.current.stage.spec)) return upTo(this.current, spec);
    while (this.pending) {
      const current = this.pending;
      if (sameStage(current.spec, spec) && !current.stop.signal.aborted) {
        current.quiet = false; current.ask(); this.report(current.done, current.label);
        return current.promise;
      }
      if (current.quiet) this.drop();
      try { await current.promise; } catch { /* The requested stage can still be generated. */ }
    }
    return this.begin(spec, false).promise;
  }
  private begin(spec: StageSpec, quiet: boolean): Pending {
    let ask = () => {}; const stop = new AbortController(), wanted = quiet ? new Promise<void>(done => { ask = done; }) : undefined;
    const pending: Pending = { spec, promise: this.generate(spec, stop.signal, wanted), done: 0, label: 'Surveying the route', stop, quiet, ask }, over = () => { if (this.pending === pending) this.pending = null; };
    this.pending = pending; pending.promise.then(over, over); return pending;
  }

  /** the one being made is no longer wanted */
  drop(): void { this.pending?.stop.abort(); this.pending?.ask(); }

  private async generate(spec: StageSpec, stop: AbortSignal, wanted?: Promise<void>): Promise<LoadedStage> {
    await task();
    const report: Progress = (done, label) => {
      if (this.pending) {
        this.pending.done = Math.max(done, this.pending.done);
        this.pending.label = label;
        if (!this.pending.quiet) this.report(this.pending.done, label);
      }
    };
    if (spec.arena) {
      const stage = bullring(spec);
      return { stage, ground: createGround(stage), preview: makePreview(stage.road, [], stage.medals) };
    }
    const stage = await generateStage(spec, (done, label) => report(done * 0.63, label), stop, wanted);
    if (stop.aborted) throw new Error('stopped');
    const ground = createGround(stage);
    report(0.64, 'Checking the road');
    await task();
    if (!spec.hill && !spec.practice && !isStrip(spec)) stage.medals = knownMedals(spec) ?? await this.driveForMedals(stage, ground, report);
    const loaded = { stage, ground, preview: makePreview(stage.road, stage.splits, stage.medals) };
    if (spec.id === 'glen-1') this.glen = loaded;
    report(0.73, 'Setting the gold time');
    return loaded;
  }

  /** a random stage: the bot drives it three times, unseen, and that sets the medals */
  private async driveForMedals(stage: StageData, ground: Ground, report: Progress): Promise<StageData['medals']> {
    const careful = referenceTime(stage, ground, 0.35);
    report(0.67, 'Setting the bronze time');
    await task();
    const good = referenceTime(stage, ground, 0.75);
    report(0.70, 'Setting the silver time');
    await task();
    return medalTimes(stage.road.length, careful, good, referenceTime(stage, ground, 1));
  }

  preview(spec: StageSpec): Promise<StagePreview> {
    if (this.current && sameStage(this.current.stage.spec, spec)) return Promise.resolve(this.current.preview);
    if (this.glen && sameStage(this.glen.stage.spec, spec)) return Promise.resolve(this.glen.preview);
    if (this.pending && !this.pending.quiet && sameStage(spec, this.pending.spec)) return this.pending.promise.then(value => value.preview);
    const key = spec.id + ':' + spec.length + ':' + spec.difficulty + ':' + spec.look;
    const cached = this.previews.get(key);
    if (cached) return cached;
    if (this.previews.size >= 12) this.previews.delete(this.previews.keys().next().value!);
    const preview = this.previewRoad(spec).catch(error => { this.previews.delete(key); throw error; });
    this.previews.set(key, preview);
    return preview;
  }

  private async previewRoad(spec: StageSpec): Promise<StagePreview> {
    if (spec.hill) return makePreview(hillRoad(hillById(spec.id)!), []);
    const worker = spawnWorker('game');
    if (!worker) {
      await task();
      const { road } = makePlan(spec).track; return makePreview(spec.back ? turnedRoad(road) : road, [], knownMedals(spec) ?? undefined);
    }
    return new Promise((resolve, reject) => {
      worker.onmessage = (message: MessageEvent<{ preview?: StagePreview; error?: string }>) => {
        worker.terminate();
        if (message.data.preview) resolve(message.data.preview); else reject(new Error(message.data.error));
      };
      worker.onerror = error => { worker.terminate(); reject(new Error(error.message)); };
      worker.postMessage(spec);
    });
  }
}
