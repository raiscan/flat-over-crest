import type { StageData, VehicleState } from '../contracts.ts';

/** seconds for whoever has not taken the longer way */
export const FORGOTTEN = 10;

/** What a circuit asks of everybody who drives there: so many laps, and once in the race the longer way round (the joker). One of these for every car */
export class Laps {
  readonly of: number;
  /** the lap somebody is in, from 1 */ lap = 1;
  /** how often the longer way was taken */ jokers = 0;
  private there = 0;
  constructor(private readonly stage: StageData) { this.of = stage.road.lap ? Math.round(stage.road.length / stage.road.lap) : 1; }

  /** after every step: what has just happened */
  step(car: VehicleState): 'joker' | 'lap' | null {
    const { lap } = this.stage.road; if (!lap) return null;
    // cutting across the grass from the one to the other is not enough: a hundred steps of the clock in the lane, half a second
    if (car.joker) { if (++this.there === 120) { this.jokers++; return 'joker'; } } else this.there = 0;
    const now = Math.min(this.of, Math.floor(car.s / lap) + 1); if (now <= this.lap) return null; this.lap = now; return 'lap';
  }
  /** seconds that are added at the line */
  get penalty(): number { return this.stage.joker && !this.jokers ? FORGOTTEN : 0; }
}
