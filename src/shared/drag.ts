/** A drag race: medals for each machine, who is in the other lane, and what a fair head start is. */
import { HOUSE_CARS, isDragster, type CarId, type StageSpec } from '../contracts.ts';
import { DRAG_TIMES } from './drag-times.ts';
import { FOES, type Foe } from './foes.ts';
import { clamp } from './mathx.ts';
import { STRIPS } from './strip.ts';
import { coat, OWNERS } from './topfuel.ts';

/** how a change of gear went */
export type Change = 'perfect' | 'good' | 'soon' | 'late';
/** What is printed on the slip: seconds from the green light, and m/s over the line. */
export interface Slip { /** when the car left */ off: number; /** the first twenty metres */ start: number; half: number; time: number; speed: number; perfect: number; changes: number }
/** two for each distance: the foot down and nothing else, and everything right */
export type DragTimes = readonly [number, number, number, number, number, number];
/** seconds from the green light: with the foot down and nothing else, and with everything right */
export type Pace = readonly [hold: number, best: number];

/** What is printed on the slip counts: 12.419 seconds are printed as 12.41. */
const cents = (t: number): number => Math.round(t * 100) / 100 + .0099;
const lineOf = (s: StageSpec): number => Math.max(0, STRIPS.findIndex(x => x.id === s.id));
/** null: nobody has timed this one */
export function dragPace(car: CarId, real: boolean, spec: StageSpec): Pace | null {
  const row = DRAG_TIMES[car], t = row && (real && row[1] || row[0]), i = lineOf(spec) * 2; return t ? [t[i]!, t[i + 1]!] : null;
}
/** What the computer takes in the other lane, with its own clock running true: it makes no mistakes, but it pedals no better than anybody */
export function rivalPace(car: CarId, real: boolean, spec: StageSpec): number | null { const t = dragPace(car, real, spec); return t && t[car === 'secondwind' ? 0 : 1]; }
/** That clock is set so that they come home when they mean to. So much slower or faster it may run */
export const HASTE = [.7, 1.3] as const;
/** Silver is for whoever keeps the foot down. Gold takes a quick start and most of the changes on the light, bronze is for arriving. */
export function dragMedals(car: CarId, real: boolean, spec: StageSpec): { gold: number; silver: number; bronze: number } {
  const [hold, best] = dragPace(car, real, spec) ?? [60, 59], shifts = Math.max(0, hold - best - .17);
  return { gold: cents(hold - .06 - .65 * shifts), silver: cents(hold + .15), bronze: cents(hold * 1.08 + 1) };
}

/** What the player will probably take: `usual` is what they have been taking, once they have been here (`DragBook.usual`). `now`: with the foot down in the car as it is set up today, which may be slower than it was then. Nobody is reckoned slower than that */
export function expected(car: CarId, real: boolean, spec: StageSpec, usual?: number, now?: number): number {
  const team = dragPace(car, real, spec)?.[0] ?? 60, hold = now ?? team; return usual ? Math.min(hold, usual * Math.max(1, hold / team)) : hold;
}
/** When the rival means to be home, in seconds after the player's green light: a close race, and an easier one after each that was lost. `lost` is below zero after races won, `luck` 0..1. */
export const aimFor = (usual: number, lost: number, luck: number): number => usual * (1 + clamp(lost > 0 ? lost * .012 : lost * .004, -.016, .06) + (luck - .5) * .02);
/** Nobody means to be home before this, however many races the player has won in a row: whoever does nearly everything right can be first. */
export const soonest = ([hold, best]: Pace): number => best + Math.max(.1, (hold - best) * .25);
/** So many seconds later than the player's comes the green light of a rival who takes `theirs` where the player takes `mine`. Below zero: earlier. Nobody waits longer than twenty. */
export const headStart = (mine: number, theirs: number): number => clamp(mine - theirs, -20, 20);

/** Somebody for a fair race: one of the seven, in a machine that takes about as long over this distance. `seen`: the player may know that it exists. */
export function fairFoe(car: CarId, real: boolean, spec: StageSpec, aim: number, seen: (id: CarId) => boolean, luck: () => number, last: CarId | null = null): Foe {
  const near = HOUSE_CARS.flatMap(id => { const t = id !== car && id !== last && seen(id) && rivalPace(id, real, spec); return t ? [{ id, t, off: Math.abs(Math.log((t + .15) / aim)) }] : []; }).sort((a, b) => a.off - b.off);
  const close = near.filter(n => n.off < .06), pool = close.length > 4 ? close : near.slice(0, 5).filter((n, i) => !i || aim - n.t / HASTE[0] < 20 /* that is how long they can wait for the slowest of all */), pick = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(luck() * list.length))]!;
  return driverOf(pool.length ? pick(pool).id : 'vesper', luck);
}
/** Whoever drives this machine: its owner, if it belongs to one of the seven. */
export function driverOf(car: CarId, luck: () => number): Foe {
  const foe = FOES.find(f => isDragster(car) ? f.name === OWNERS[car] : f.car === car) ?? FOES[Math.min(FOES.length - 1, Math.floor(luck() * FOES.length))]!;
  return { ...foe, car, ...(isDragster(car) && { livery: coat(car, foe.livery.number), metal: 0 }) };
}
