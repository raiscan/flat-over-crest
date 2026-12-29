import { AIDS, type CarId, type Controls, type Ground, type HelpLevel, type RivalFrame, type Settings, type StageData, type VehicleState } from '../contracts.ts';
import type { Foe } from '../shared/foes.ts';
import { LEVELS } from '../shared/help.ts';
import { clamp } from '../shared/mathx.ts';
import type { Standing } from '../ui/types.ts';
import type { Tuning } from '../sim/tuning.ts';
import { isShut } from '../stage/circuit.ts';
import { Crossing } from './crossing.ts';
import { FoeDriver, type Seat } from './foe.ts';

/** the grid of a circuit: three in front, two behind them in the gaps; metres after the line, metres right of the middle */
export const GRID: readonly (readonly [s: number, d: number])[] = [[9, -4.2], [9, 0], [9, 4.2], [1, -2.1], [1, 2.1]];
/** what sets the four apart: their share of the pace, how far in front of the player they like to be, the lap in which they go the longer way */
const KIND: readonly (readonly [share: number, bias: number, joker: number])[] = [[1.03, 26, 2], [1.01, 10, 3], [0.98, -8, 1], [0.95, -24, 4]];

/** what the drivers of the computer are like: their share of the speed there is, how much they wait for somebody behind them, the most they do to catch up with somebody in front, and how many metres further back all of them feel at home */
export interface Temper { pace: number; wait: number; spurt: number; back: number; grip: number }
/**
 * What the others are like goes by the driving help: whoever has the car do most of it gets company that waits; whoever has switched everything off gets a race. How quick they are goes by it only as long as
 * nothing is known about the player (`form`). Set with tools/circuit.ts, which sends pretended people round.
 */
const TEMPERS: Record<Exclude<HelpLevel, 'custom'>, Omit<Temper, 'grip'>> = {
  full: { pace: 0.79, wait: 0.55, spurt: 0.85, back: 6 },
  extra: { pace: 0.94, wait: 0.45, spurt: 0.98, back: 0 },
  strong: { pace: 0.74, wait: 0.6, spurt: 0.81, back: 8 },
  medium: { pace: 0.7, wait: 0.6, spurt: 0.78, back: 26 },
  light: { pace: 0.75, wait: 0.45, spurt: 0.83, back: 26 },
  off: { pace: 0.79, wait: 0.25, spurt: 0.93, back: 18 },
};
/** how quick somebody is: 1 = as quick as the computer can be without better tyres. `time`: of a race over so many laps, with everything that was added */
export const formOf = (stage: StageData, time: number): number => (stage.medals.gold / GOLD * stage.road.length / WHOLE(stage) + (isShut(stage) ? 0 : JOKER) + STANDING * (1 - stage.road.length / WHOLE(stage))) / time;
/** the same from the best time on a circuit that is not loaded, over all its laps */
export const formFrom = (gold: number, best: number): number => (gold / GOLD + JOKER) / best;
/** the gold time of a circuit is that of the computer's best four laps and a little more (medalTimes in rules.ts); the longer way costs so many seconds, and so many a start from standing, of which a shorter race has as much as a long one */
const GOLD = 1.055, JOKER = 4.4, STANDING = 2.6, WHOLE = (stage: StageData) => stage.whole ?? stage.road.length;
/** In a heat there is one lap to pull away in or to wait for somebody. As they drive a final nearly everybody would be first: they take so much more of the speed there is and wait so much less, and what goes beyond the most there is they get as tyres */
const SPRINT = 1.07, HURRY = 0.55, RUBBER = 1.25;
/** `lost`: races on circuits lost in a row, below zero: won in a row. Each makes them a little kinder, or less kind */
export function temperFor(who: Pick<Settings, 'help' | 'aids'>, lost: number, form: number | null = null, heat = false): Temper {
  const t = usual(who, lost, form); if (!heat || form === null && who.help !== 'full' && who.help !== 'extra') return t; // the first race of somebody who steers alone is hard enough
  return { pace: Math.min(1, t.pace * SPRINT), wait: t.wait * HURRY, spurt: Math.min(1, t.spurt * SPRINT), back: t.back, grip: t.grip + RUBBER * Math.max(0, t.pace * SPRINT - 1) };
}
function usual({ help, aids }: Pick<Settings, 'help' | 'aids'>, lost: number, form: number | null): Temper {
  const sum = (a: Settings['aids']) => AIDS.reduce((n, id) => n + a[id], 0), like = (Object.keys(LEVELS) as (keyof typeof LEVELS)[]).reduce((a, b) => (Math.abs(sum(LEVELS[b]) - sum(aids)) < Math.abs(sum(LEVELS[a]) - sum(aids)) ? b : a));
  const t = TEMPERS[help === 'custom' ? like : help], k = 1 - 0.025 * clamp(lost, -4, 4); if (form === null) return { pace: Math.min(1, t.pace * k), wait: t.wait, spurt: Math.min(1, t.spurt * k), back: t.back, grip: 1 };
  // a tenth less haste makes a lap only a ninth longer or so; and who is quicker than the computer can be in the middle of the road gets rivals on better tyres
  // (whoever is slow is slowed down more by company than on their own)
  const pace = clamp(1 - (1 - form) / 0.9, 0.45, 1) * (0.88 + 0.12 * clamp((form - 0.75) / 0.25, 0, 1)) * (help === 'full' ? 0.92 : 1) * k; // with full help the car sets the pace: nobody can try harder
  return { pace: Math.min(1, pace), wait: t.wait, spurt: Math.min(1, pace * 1.07), back: t.back, grip: clamp(1 + (form - 1) * 3 * k, 1, 1.22) };
}

/** In a meeting each entry has a fixed pace and its own trim. */
export type Rules = (foe: Foe, seat: number) => { pace: number; own: Tuning } & Partial<Pick<RivalFrame, 'tyres' | 'ringed' | 'bare'>>;

/** Everybody on a circuit but the player: up to four drivers of the computer, who see one another and can be bumped like everybody else */
export class Field {
  readonly drivers: FoeDriver[]; private nerve = 0; private readonly length: number;
  private readonly over: Crossing; private readonly cars: VehicleState[];
  /** `slot`: where the player stands, 0 to 4 */
  constructor(who: readonly Foe[], stage: StageData, ground: Ground, readonly temper: Temper, real = false, readonly slot = 4, private readonly rules: Rules | null = null) {
    this.length = stage.road.length; const free = GRID.filter((_, i) => i !== slot); this.drivers = who.slice(0, KIND.length).map((foe, i) => { const [share, bias, joker] = KIND[i]!, [s, d] = free[i]!, seat: Seat = { s, d, bias: bias - temper.back, wait: temper.wait, spurt: temper.spurt * share, grip: temper.grip, joker: stage.joker ? (joker - 1) % Math.round(stage.road.length / stage.road.lap!) + 1 : 0 };
      if (!rules) return new FoeDriver(foe, stage, ground, Math.min(1, temper.pace * share), 0, real, 0, seat);
      const { pace, own, ...look } = rules(foe, i);
      const driver = new FoeDriver(foe, stage, ground, pace, 0, real, 0, { ...seat, bias: 0, wait: 0, spurt: pace, grip: 1, own });
      Object.assign(driver.frame, look, { engine: own.drive });
      return driver;
    }); this.over = new Crossing(stage); this.cars = this.drivers.map(f => f.car);
  }
  go(): void { for (const f of this.drivers) f.go(); }
  /** for a player whose car steers along: where the longer way crosses the road it looks out for the others as the drivers of the computer do */
  care(dt: number, me: VehicleState, controls: Controls, bicycle = false): Controls {
    if (bicycle) this.held.aero = controls.aero;
    return this.over.ease(dt, Object.assign(this.held, controls), me, this.cars, bicycle);
  }
  private readonly held: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  /** nobody moves before all have seen where the others are */
  step(dt: number, me: VehicleState, their: CarId, mass?: number): void {
    // whoever drives away from all of them has been underrated: they take heart, a hundredth in a second. Once one of them is in front they calm down again
    let first = -1e9; for (const f of this.drivers) first = Math.max(first, f.car.s); if (me.s < this.length && !this.rules) this.nerve = me.s - first > 45 ? Math.min(0.4, this.nerve + dt * 0.012) : first > me.s ? Math.max(0, this.nerve - dt * 0.03) : this.nerve;
    for (const f of this.drivers) f.nerve = this.nerve; for (const f of this.drivers) f.see(me, their, this.drivers, mass); for (const f of this.drivers) f.step(dt, me, their, this.drivers); }
  /** everybody in the order in which they come home, with the seconds for a joker that was not taken; whoever is still on the road gets a guess */
  table(you: string, time: number, heat = false): Standing {
    const table = [{ name: you, time, you: true }, ...this.drivers.map(f => ({ name: f.who.name as string, time: f.time ?? Math.max(time + 0.1, time * f.stageLength / Math.max(1, f.car.s)) + f.laps.penalty, you: false }))]; table.sort((a, b) => a.time - b.time); // a dead heat goes to the player, as in place()
    return { heat, place: table.findIndex(r => r.you) + 1, table };
  }
  /** the player's place, from 1; `time`: they are home, and this is what the clock says with everything added */
  place(s: number, time: number | null = null): number { let place = 1; for (const f of this.drivers) if (time === null ? f.time !== null || f.car.s > s : f.time !== null && f.time < time) place++; return place; }
}
