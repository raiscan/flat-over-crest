import type { CarId, Ground, StageData, VehicleState } from '../contracts.ts';
import type { Foe } from '../shared/foes.ts';
import type { Standing } from '../ui/types.ts';
import { FoeDriver, type Seat } from './foe.ts';

/** the grid of a circuit: three in front, two behind them in the gaps; metres after the line, metres right of the middle */
export const GRID: readonly (readonly [s: number, d: number])[] = [[9, -4.2], [9, 0], [9, 4.2], [1, -2.1], [1, 2.1]];
/** what sets the four apart: their share of the pace, how far in front of the player they like to be, the lap in which they go the longer way */
const KIND: readonly (readonly [share: number, bias: number, joker: number])[] = [[1.03, 26, 2], [1.01, 10, 3], [0.98, -8, 1], [0.95, -24, 4]];

/** Everybody on a circuit but the player: up to four drivers of the computer, who see one another and can be bumped like everybody else */
export class Field {
  readonly drivers: FoeDriver[];
  /** `slot`: where the player stands, 0 to 4 */
  constructor(who: readonly Foe[], stage: StageData, ground: Ground, pace: number, mercy: number, real = false, readonly slot = 4) {
    const free = GRID.filter((_, i) => i !== slot); this.drivers = who.slice(0, KIND.length).map((foe, i) => { const [share, bias, joker] = KIND[i]!, [s, d] = free[i]!, seat: Seat = { s, d, bias, joker: stage.joker ? (joker - 1) % Math.round(stage.road.length / stage.road.lap!) + 1 : 0 }; return new FoeDriver(foe, stage, ground, Math.min(1, pace * share), mercy, real, 0, seat); });
  }
  go(): void { for (const f of this.drivers) f.go(); }
  /** nobody moves before all have seen where the others are */
  step(dt: number, me: VehicleState, their: CarId): void { for (const f of this.drivers) f.see(me, their, this.drivers); for (const f of this.drivers) f.step(dt, me, their, this.drivers); }
  /** everybody in the order in which they come home, with the seconds for a joker that was not taken; whoever is still on the road gets a guess */
  table(you: string, time: number): Standing {
    const table = this.drivers.map(f => ({ name: f.who.name as string, time: f.time ?? Math.max(time + 0.1, time * f.stageLength / Math.max(1, f.car.s)) + f.laps.penalty, you: false })); table.push({ name: you, time, you: true }); table.sort((a, b) => a.time - b.time); return { place: table.findIndex(r => r.you) + 1, table };
  }
  /** the player's place, from 1; `time`: they are home, and this is what the clock says with everything added */
  place(s: number, time: number | null = null): number { let place = 1; for (const f of this.drivers) if (time === null ? f.time !== null || f.car.s > s : f.time !== null && f.time < time) place++; return place; }
}
