/**
 * A car's own medals beside those of the stage. The outward book leaves out the island, the other way includes it. They say how well somebody drove THIS car here. So a slow van can have
 * gold as well. One collection, whether "Real cars" was on or not: a gold is a gold. No cup and no car depends on them; twenty golds bring that car a sticker. The motorbikes have theirs too.
 */
import { CARS, CAR_SPEC, TRUCKS, HOUSE_CARS, type CarId, type StageData, type StageSpec } from '../contracts.ts';
import { BACK_PACE } from '../shared/backpace.ts';
import { CAR_PACE } from '../shared/carpace.ts';
import { CAR_PAY, gradeOf, type Grade } from '../shared/prizes.ts';
import { dustTimes, journey } from '../shared/dust.ts';
import { EVERY, MEASURED, STAGES, stageById, otherWay } from '../stage/stages.ts';
import { MOTORBIKES, stickers } from '../shared/shed.ts';
import type { CarMedal, Medal } from '../ui/types.ts';
import { knownMedals } from './medals.ts';
import { Ghost, kept, type Records } from './records.ts';
import type { DustRun } from './dust.ts';
import { awardMedal } from './rules.ts';

const HOME = STAGES.map(otherWay), SAND = journey(EVERY), EXTRA = [...HOME, ...SAND, ...SAND.map(otherWay)];
const KEY = 'foc.v1.carmedals', MEDAL: readonly (Medal | null)[] = [null, 'bronze', 'silver', 'gold'];
/** who can win them */ const DRIVEN: readonly CarId[] = [...CARS, ...MOTORBIKES];
/** what is kept for a car and a stage: the best medal, and the best time with the cars as they are and with real ones; 0: none */
type Mark = [grade: Grade, off: number, on: number];

/** seconds for this car's own gold, silver and bronze; null on a random stage, and when nobody has measured it */
export function carTimes(spec: StageSpec, car: CarId, real: boolean): StageData['medals'] | null {
  const track = knownMedals(spec), more = (spec.back ? BACK_PACE : CAR_PACE)[real ? 'on' : 'off'][car]?.[(spec.back ? HOME : MEASURED).findIndex(s => s.id === spec.id)]; if (!track || more === undefined) return null;
  const k = 1 + more / 1000; return { gold: track.gold * k, silver: track.silver * k, bronze: track.bronze * k };
}

/** A medal may have been won with a slow car or on a whole journey, without a medal beside the fastest time. */
export function otherMedal(id: string, cars: Pick<CarMedals, 'grade'>, dust: Pick<DustRun, 'roads' | 'marks'>): Medal | null {
  const at = dust.roads.findIndex(q => q.id === id);
  let best = 0;
  for (const car of HOUSE_CARS) best = Math.max(best, cars.grade(car, id));
  if (at >= 0) for (const m of Object.values(dust.marks)) best = Math.max(best, m[at] ?? 0);
  return MEDAL[best]!;
}

/** Even a bronze with a slow machine counts. Dust Run stages stand on their own once the journey has been won. */
export function openWay(s: StageSpec, records: Pick<Records, 'shown'>, cars: Pick<CarMedals, 'grade'>, dust: Pick<DustRun, 'roads' | 'roadsOpen' | 'marks'>): StageSpec | null {
  if (s.place === 'nose' || s.place === 'strip' || !stageById(s.id)) return null;
  if (s.back) return stageById(s.id.slice(0, -5)) ?? null;
  if (!dust.roadsOpen && dust.roads.some(q => q.id === s.id)) return null;
  const medal = records.shown(s.id, false)?.medal ?? otherMedal(s.id, cars, dust);
  return medal ? otherWay(s) : null;
}

export class CarMedals {
  private back: Partial<Record<CarId, Record<string, Mark>>> = {};
  private marks: Partial<Record<CarId, Record<string, Mark>>> = {};
  /** cars that have had gold on every stage: for good, whatever stages are still to come */ private all = new Set<CarId>();

  /** `records`: the first time, whoever has driven before gets what their best times are worth. The ghost knows the car; no coins, it is long ago */
  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage, records?: Pick<Records, 'get' | 'ghost'>) {
    this.look(true); if (this.look() || !records) return; let found = false;
    for (const spec of MEASURED) for (const real of [false, true]) { const id = kept(spec.id, real), best = records.get(id)?.best, car = Ghost.carOf(records.ghost(id)); if (best && car) { this.note(car, spec, best, real); found = true; } }
    if (found) this.save();
  }

  /** what lies in the store: at the start, and before every change, for the game may be open twice. The better one stays */
  private look(back = false): boolean {
    let saved: { cars?: Record<string, Record<string, unknown>>; all?: unknown } | null = null; try { saved = JSON.parse(this.storage().getItem(back ? KEY + '.back' : KEY) ?? 'null'); } catch { /* A new collection, then. */ }
    if (!saved || typeof saved !== 'object') return false; const time = (x: unknown) => (typeof x === 'number' && x > 0 && x < 1e5 ? x : 0);
    for (const car of back ? [...DRIVEN, ...TRUCKS] : DRIVEN) for (const spec of back ? EXTRA : MEASURED) {
      const m = saved.cars?.[car]?.[spec.id]; if (!Array.isArray(m)) continue; const mark = this.mark(car, spec.id);
      if (m[0] === 1 || m[0] === 2 || m[0] === 3) mark[0] = Math.max(mark[0], m[0]) as Grade;
      for (const real of [false, true]) if (time(m[real ? 2 : 1])) this.note(car, spec, time(m[real ? 2 : 1]), real); // the times to beat may have moved since
    }
    if (!back && Array.isArray(saved.all)) for (const car of DRIVEN) if (saved.all.includes(car)) this.all.add(car);
    return true;
  }
  private save(back = false): void { try { this.storage().setItem(back ? KEY + '.back' : KEY, JSON.stringify(back ? { cars: this.back } : { cars: this.marks, all: [...this.all] })); } catch { /* Then it lasts until the page is closed. */ } }

  private book(stage: string) { return stage.endsWith('-back') || SAND.some(s => s.id === stage) ? this.back : this.marks; }
  private mark(car: CarId, stage: string): Mark { return (this.book(stage)[car] ??= {})[stage] ??= [0, 0, 0]; }
  /** a drive; the medal it is worth */
  private note(car: CarId, spec: StageSpec, time: number, real: boolean): Medal | null {
    const mark = this.mark(car, spec.id), i = real ? 2 : 1, times = carTimes(spec, car, real) ?? dustTimes(spec.id, car, real), medal = times && awardMedal(time, times);
    if (!mark[i] || time < mark[i]) mark[i] = time; mark[0] = Math.max(mark[0], gradeOf(medal)) as Grade;
    if (this.book(spec.id) === this.marks && MEASURED.every(s => this.grade(car, s.id) === 3)) this.all.add(car);
    return medal;
  }

  grade(car: CarId, stage: string): Grade { return this.book(stage)[car]?.[stage]?.[0] ?? 0; }
  /** how many of gold, silver and bronze a car has */
  count(car: CarId): [gold: number, silver: number, bronze: number] { const n: [number, number, number] = [0, 0, 0]; for (const s of MEASURED) { const g = this.grade(car, s.id); if (g) n[3 - g]!++; } return n; }
  /** it may wear the golden sticker */
  golden(car: CarId): boolean { return this.all.has(car); }

  /** somebody is over the line. null: here are no medals for cars. The coins are only the difference to the medal it had */
  finish(car: CarId, spec: StageSpec, time: number, real: boolean): CarMedal | null {
    const medals = carTimes(spec, car, real);
    if (!medals) {
      // On the sand a slower machine can earn the first medal without setting a new fastest time. Keep it for the way line. It has already been paid.
      if (dustTimes(spec.id, car, real)) { this.look(true); this.note(car, spec, time, real); this.save(true); }
      return null;
    }
    this.look(spec.back); const had = this.grade(car, spec.id), golden = this.golden(car), medal = this.note(car, spec, time, real), now = this.grade(car, spec.id); this.save(spec.back);
    return { car, medal, medals, best: MEDAL[now]!, coins: CAR_SPEC[car].fan ? 0 /* it is a prize itself */ : CAR_PAY[now] - CAR_PAY[had], golden: this.golden(car) && !golden && stickers(car) /* a bike has no room for one */ };
  }

  reset(): void { this.marks = {}; this.back = {}; this.all.clear(); this.save(); this.save(true); }
}
