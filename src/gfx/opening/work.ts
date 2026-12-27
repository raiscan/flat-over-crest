import type { Vec3 } from '../../contracts.ts';
import type { Isle } from '../../shared/privateer/world.ts';
import type { Bench } from './works/bench.ts';
import { Pose, type Put } from './motion.ts';

export type Land = Isle | 'lamp' | 'mug';
export type Sound = 'click' | 'clunk' | 'slam' | 'spring' | 'bell' | 'clock' | 'door'
  | 'ratchet' | 'gear' | 'wind' | 'chain' | 'lift' | 'slide' | 'roll' | 'paper' | 'tape'
  | 'switch' | 'train' | 'ferry' | 'lighthouse' | 'splash' | 'elephant' | 'kettle' | 'cups' | 'sheep';
export interface Cue {
  at: number; kind: Sound; long?: number; weight: number;
  /** Map point as built. If carried, give the name of its piece too. */
  pos?: Vec3; piece?: string;
}
export interface Work {
  land: Land;
  length: number;
  build(k: Bench, small: boolean): void;
  /** Seconds since this place's cue. Carries on past length for things that keep turning. */
  move(t: number, put: Put): void;
  sounds: Cue[];
}

/** The top half of the texture holds this picture. The bottom half is sampled independently for velocity. */
export class Movement {
  readonly data: Float32Array;
  private rows: Pose[];
  private base = 0;
  readonly put: Put = id => this.rows[this.base + id];
  constructor(readonly works: Work[], readonly count: number) {
    this.data = new Float32Array(count * 32);
    this.rows = Array.from({ length: 2 * count }, (_, i) => new Pose(this.data.subarray(i * 16, i * 16 + 16)));
  }
  pair(id: number) { return [this.rows[id], this.rows[this.count + id]] as const; }
  sample(t: number, past = false) {
    const first = this.base = past ? this.count : 0;
    for (let i = 0; i < this.count; i++) this.rows[first + i].clear();
    for (let i = 0; i < this.works.length; i++) this.works[i].move(Math.max(0, t), this.put);
  }
  at(t: number, previous: number) { this.sample(previous, true); this.sample(t); }
}
