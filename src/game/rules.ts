import type { PaceNote, RoadData, StageData, SurfaceId } from '../contracts.ts';
import { clamp, lerp, saturate } from '../shared/mathx.ts';
import type { Medal, StagePreview } from '../ui/types.ts';

export const STEP = 1 / 120;
export const COUNTDOWN = 5;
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

export function awardMedal(time: number, medals: StageData['medals']): Medal | null {
  return time <= medals.gold ? 'gold' : time <= medals.silver ? 'silver' : time <= medals.bronze ? 'bronze' : null;
}

export function makePreview(road: RoadData, splits: number[] = [], medals: StageData['medals'] = { gold: 0, silver: 0, bronze: 0 }): StagePreview {
  const n = clamp(Math.ceil(road.length / 5) + 1, 100, 1600), xz = new Float32Array(n * 2), y = new Float32Array(n);
  const surfaceCounts = new Uint32Array(15);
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
const remarks = Array.from({ length: 6 }, (_, i) => ({ praise: ['praise' + (i + 1)], crash: ['crash' + (i + 1)] }));

/** Precompile each possible junction so missed calls can be skipped without slicing arrays mid-run. */
export class Calls {
  private readonly calls: Call[];
  private next = 0;
  private free = 0;
  private nextRemark = 17;
  private variation = 0;

  constructor(private readonly notes: PaceNote[]) {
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

  reset(): void { this.next = 0; this.free = 0.7; this.nextRemark = 17; this.variation = 0; }

  update(s: number, speed: number, time: number, say: (clips: string[], urgent: boolean) => void): void {
    while (this.next < this.notes.length && this.notes[this.next].s < s - 0.2) this.next++;
    if (this.next === this.notes.length) return;
    const remaining = this.notes[this.next].s - s, pace = Math.max(6, speed);
    const lead = lerp(3.5, 5, saturate((pace - 12) / 29));
    const eta = remaining / pace, urgent = eta < 1.45;
    if (eta > lead || (time < this.free && !urgent)) return;
    const call = this.calls[this.next];
    this.next = call.end + 1;
    this.free = time + 0.5 + call.clips.length * 0.62;
    if (call.clips.length) say(call.clips, urgent);
  }

  remark(kind: 'praise' | 'crash', s: number, speed: number, time: number, say: (clips: string[], urgent: boolean) => void): void {
    const upcoming = this.notes[this.next];
    if (time < this.nextRemark || time < this.free + 1 || upcoming && upcoming.s - s < Math.max(50, speed * 5.8)) return;
    say(remarks[this.variation++ % remarks.length][kind], false);
    this.free = time + 2.3;
    this.nextRemark = time + 22;
  }
}
