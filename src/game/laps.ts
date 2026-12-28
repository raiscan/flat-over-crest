import type { StageData, VehicleState } from '../contracts.ts';

/** seconds for whoever has not taken the longer way */
export const FORGOTTEN = 10;

/** where the longer way leaves the road and where it comes back, metres along the lap */
export function fork({ road, joker, crossing }: StageData): { from: number; to: number; /** on which side of the road it runs, 1 right, -1 left */ side: number } | null {
  if (!joker || !road.lap) return null; let from = -1, to = -1; for (let s = 0; s < road.lap; s++) if (road.x[s - road.s0] !== joker.x[s - road.s0] || road.z[s - road.s0] !== joker.z[s - road.s0]) { if (from < 0) from = s; to = s; } if (from < 0) return null;
  let m = ((from + to) >> 1) - road.s0; if (crossing) for (m = from - road.s0; (joker.x[m]! - road.x[m]!) ** 2 + (joker.z[m]! - road.z[m]!) ** 2 < 36;) m++; // one that crosses the road runs on both sides of it: what counts is where it leaves
  const psi = road.psi[m]!; return { from, to: to + 1, side: (joker.x[m]! - road.x[m]!) * Math.cos(psi) - (joker.z[m]! - road.z[m]!) * Math.sin(psi) < 0 ? -1 : 1 };
}

/** What a circuit asks of everybody who drives there: so many laps, and once in the race the longer way round (the joker). One of these for every car */
export class Laps {
  readonly of: number;
  /** the lap somebody is in, from 1 */ lap = 1;
  /** how often the longer way was taken */ jokers = 0;
  /** in which lap that was */ private last = 0; private readonly middle: number; private readonly fork: ReturnType<typeof fork>;
  constructor(private readonly stage: StageData) { this.of = stage.road.lap ? Math.round(stage.road.length / stage.road.lap) : 1; const f = this.fork = fork(stage); this.middle = f ? (f.from + f.to) / 2 : 0; }

  /** Whoever has the car steer for them cannot turn off by themselves: from the second lap on the help has to do it, until the joker is taken */
  due(car: VehicleState): boolean {
    const { fork: f } = this, { lap } = this.stage.road; if (!f || !lap || this.jokers || this.lap < Math.min(2, this.of)) return false; const q = car.s - (this.lap - 1) * lap; return q > f.from - 60 && q < f.to + 8;
  }

  /** after every step: what has just happened */
  step(car: VehicleState): 'joker' | 'lap' | null {
    const { lap } = this.stage.road; if (!lap) return null;
    // where the two divide and come together again nobody can tell which one a car is on: what counts is who comes past the middle of the lane
    if (car.joker && this.last !== this.lap && Math.abs(car.s - (this.lap - 1) * lap - this.middle) < 12) { this.last = this.lap; this.jokers++; return 'joker'; }
    const now = Math.min(this.of, Math.floor(car.s / lap) + 1); if (now <= this.lap) return null; this.lap = now; return 'lap';
  }
  /** seconds that are added at the line */
  get penalty(): number { return this.stage.road.lap && this.stage.joker && !this.jokers ? FORGOTTEN : 0; } // a fork on a road without laps asks for nothing
}
