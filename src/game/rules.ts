import { SURFACE_COUNT, type PaceNote, type RoadData, type StageData, type SurfaceId } from '../contracts.ts';
import { clamp, lerp, saturate } from '../shared/mathx.ts';
import type { Medal, StagePreview } from '../ui/types.ts';

export const STEP = 1 / 120;
export const COUNTDOWN = 5;
/** on a lap: seconds between a big crash and being back on the road */
export const DAZED = 1.4;
export const INTRO = 2.5;

export function lineTime(before: number, after: number, line: number, time: number, dt: number): number {
  return time + dt * (after > before ? saturate((line - before) / (after - before)) : 1);
}

export function medalTimes(length: number, careful: number, good: number, great: number): StageData['medals'] {
  const gold = Number.isFinite(great) && great > 0 ? great * 1.055 + 0.5 : length / 20 + 6;
  const silver = Math.max(gold * 1.14 + 1, Number.isFinite(good) ? good * 1.24 + 2 : 0);
  const bronze = Math.max(silver * 1.4, length / 7 + 45, Number.isFinite(careful) ? careful * 1.65 + 18 : 0);
  return { gold, silver, bronze };
}

/** three quarters of the way from gold to the best drive there is with real cars */
export const platinumTime = (gold: number, best: number): number => gold - 0.75 * (gold - best);

export function awardMedal(time: number, medals: StageData['medals']): Medal | null {
  return time <= medals.gold ? 'gold' : time <= medals.silver ? 'silver' : time <= medals.bronze ? 'bronze' : null;
}

export function makePreview(road: RoadData, splits: number[] = [], medals: StageData['medals'] = { gold: 0, silver: 0, bronze: 0 }): StagePreview {
  const n = clamp(Math.ceil(road.length / 5) + 1, 100, 1600), xz = new Float32Array(n * 2), y = new Float32Array(n);
  const surfaceCounts = new Uint32Array(SURFACE_COUNT);
  for (let i = 0; i < n; i++) {
    const at = i * road.length / (n - 1) - road.s0, k = Math.floor(at), t = at - k;
    const next = Math.min(k + 1, road.count - 1);
    xz[i * 2] = lerp(road.x[k], road.x[next], t);
    xz[i * 2 + 1] = lerp(road.z[k], road.z[next], t);
    y[i] = lerp(road.y[k], road.y[next], t);
    surfaceCounts[road.surface[k]]++;
  }
  const surfaces = Array.from(surfaceCounts.keys()).filter(i => surfaceCounts[i] > 0).sort((a, b) => surfaceCounts[b] - surfaceCounts[a]).slice(0, 3) as SurfaceId[];
  return { length: road.length, xz, y, surfaces, medals, splits };
}

interface Call { clips: string[]; end: number }
type Say = (clips: string[], urgent: boolean) => void;

/** What a co-driver says besides the calls. `ways`: how many recordings there are of it; `room`: so many seconds must be left until the next corner;
 *  `wait`: for so long it is still worth saying; `rest`: and then not again for so long; `takes` about so many seconds to say. */
const REMARKS = {
  praise: { ways: 6, room: 5.8, wait: 0, rest: 22, takes: 2.3 }, crash: { ways: 6, room: 5.8, wait: 0.6, rest: 22, takes: 2.3 },
  air: { ways: 2, room: 4.2, wait: 0.9, rest: 20, takes: 1.4 },
  splitup: { ways: 0, room: 5, wait: 5, rest: 9, takes: 2.2 }, splitdown: { ways: 0, room: 5.4, wait: 5, rest: 9, takes: 2.8 },
  lastcorner: { ways: 0, room: 3.4, wait: 5, rest: 60, takes: 2.4 },
  offroad: { ways: 0, room: 3, wait: 1, rest: 30, takes: 2.2 }, wrongway: { ways: 0, room: 0, wait: 0.5, rest: 9, takes: 2.4 }, reset: { ways: 0, room: 4, wait: 1.5, rest: 30, takes: 1.6 },
} as const;
export type Remark = keyof typeof REMARKS;

/** Precompile each possible junction so missed calls can be skipped without slicing arrays mid-run. */
export class Calls {
  private readonly calls: Call[];
  private readonly last: number;
  private next = 0;
  private free = 0;
  private wish: Remark | null = null;
  private until = 0;
  /** when each remark may be made again */
  private readonly rests = new Map<Remark, number>();
  private readonly told = new Map<Remark, number>();

  constructor(private readonly notes: PaceNote[]) {
    this.last = notes.findLastIndex(n => n.kind === 'corner');
    this.calls = notes.map((note, i) => {
      let end = i, clips = note.voice.slice();
      while (end < i + 2 && end + 1 < notes.length && clips.length < 6) {
        const a = notes[end], b = notes[end + 1];
        if (b.s - note.s > 90 || (!a.into && b.s - a.s > 34)) break;
        if (a.into && clips[clips.length - 1] !== 'into') clips.push('into');
        clips.push(...b.voice);
        end++;
      }
      if (clips[clips.length - 1] === 'into') clips.pop();
      return { clips, end };
    });
  }

  reset(): void {
    this.next = 0; this.free = 0.7; this.wish = null; this.told.clear();
    this.rests.clear(); this.rests.set('praise', 17).set('crash', 17);
  }

  /** `early`: seconds by which a co-driver who takes longer has to begin sooner */
  update(s: number, speed: number, time: number, say: Say, early = 0): void {
    while (this.next < this.notes.length && this.notes[this.next].s < s - 0.2) this.next++;
    const pace = Math.max(6, speed), i = this.next, call = this.calls[i];
    const eta = call ? (this.notes[i].s - s) / pace : Infinity, urgent = eta < 1.45;
    // from more than 110 mph the brakes need longer than the words: at 200 he speaks eight seconds before
    if (eta <= lerp(3.5, 5, saturate((pace - 12) / 29)) + Math.max(0, pace - 50) * 0.075 + early) {
      if (time < this.free && !urgent) return;
      this.next = call.end + 1;
      this.free = time + 0.5 + call.clips.length * 0.62 + early;
      if (call.clips.length) say(call.clips, urgent);
      if (this.last >= i && this.last <= call.end) this.remark('lastcorner', time);
    } else if (this.wish && time >= this.free) this.chat(call?.clips.length ? eta : Infinity, time, say);
  }

  /** something worth saying has happened: it is said in update() as soon as there is time for it, or not at all */
  remark(kind: Remark, time: number): void {
    const { wait } = REMARKS[kind];
    if (time < (this.rests.get(kind) ?? 0) || !wait && this.wish && time <= this.until) return;
    this.wish = kind; this.until = time + wait;
  }

  private chat(room: number, time: number, say: Say): void {
    const kind = this.wish!, { ways, room: needed, rest, takes } = REMARKS[kind];
    if (time > this.until + STEP / 2) { this.wish = null; return; }
    if (room < needed) return;
    const n = this.told.get(kind) ?? 0; this.told.set(kind, n + 1);
    say([ways ? kind + (n % ways + 1) : kind], false);
    this.wish = null; this.free = time + takes; this.rests.set(kind, time + rest);
    // nobody talks all the time
    for (const other of ['praise', 'crash'] as const) this.rests.set(other, Math.max(this.rests.get(other) ?? 0, time + (kind === 'praise' || kind === 'crash' ? rest : 9)));
  }
}

/** What is said on the start line: a welcome to every new place, then good luck; whoever tries the same road again hears that all is ready, but not each time. */
export class Welcome {
  private readonly places = new Set<string>(); private road = ''; private tries = 0;
  words(road: string, place: string): string[] {
    this.tries = road === this.road ? this.tries + 1 : 0; this.road = road;
    const been = this.places.has(place); this.places.add(place);
    return this.tries % 3 === 1 ? ['reset'] : this.tries % 3 === 2 ? [] : been || place === 'nose' || place === 'strip' ? ['goodluck'] : ['welcome_' + place, 'goodluck'];
  }
}
