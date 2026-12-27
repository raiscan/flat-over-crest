/** The cars of the privateer: one line for each. Nothing else in the rules, the workshop or the paper knows a car by its name. */
import { RALLY_CARS, CAR_SPEC, type RallyCar } from '../../contracts.ts';
import type { SystemId } from './tech.ts';

const FLOOR = ['Flat floor', 'Sheet metal from nose to tail, and the air under it pulls the car down. Nobody will ever see it.'] as const;
/** ice-cream vans are this from the waist down */
export const PINK = '#ee8fab';
export interface Line {
  /** first and last year it was built */ years: readonly [number, number];
  /** pounds for a tidy one */ price: number;
  /** what its parts cost: 1 is the price list in parts.ts */ dear: number;
  /** as the dealer sold it: weight with two people in it, power, seconds for a change of gear */ kg: number; kw: number; shift: number;
  /** 0 a small car, 1 a good one, 2 the best its maker had. New technology comes to the dear ones first */ grade: 0 | 1 | 2;
  /** it had this from the first day, long before the others */ also?: readonly SystemId[];
  /** the works never made a rally car of it. Its parts go on where the works stopped, further than is sensible; there is always one of these in the paper */ humble?: true;
  /** an old diesel: slow, and water does not trouble it, for there are no sparks */ diesel?: true;
  /** how often it turns up in the paper: 1 is usual */ often?: number;
  /** what everybody writes who sells one */ said?: string;
  /** its maker's second and third colour; most have only the one */ trim?: readonly [string, string];
  /** it left the works with writing all over it, and never looks plain */ lettered?: true;
  /** what the last step of the bodywork is, where there is no place for a wing: name and line */ last?: readonly [string, string];
  /** where the lamp pod sits, when it is a piece of its own in the model. In the others the big lamps are always there, and dark until somebody has paid for them */ pod?: string;
}

/** Every car has a line but the three with the fans: the career is typed for those it knows, so that nobody asks it for another. */
export const LINES: Record<RallyCar, Line> = {
  pip: { years: [1979, 1988], price: 420, dear: 0.3, kg: 960, kw: 54, shift: 0.38, grade: 0, humble: true, last: FLOOR },
  bull: { years: [1968, 1979], price: 1400, dear: 0.75, kg: 1720, kw: 96, shift: 0.7, grade: 0, often: 0.35, pod: 'wing', last: FLOOR },
  bogey: { years: [1984, 1991], price: 1900, dear: 0.5, kg: 1150, kw: 102, shift: 0.4, grade: 1, often: 1.3, pod: 'lamp_pod' },
  citizen: { years: [1997, 2001], price: 2600, dear: 0.55, kg: 1190, kw: 136, shift: 0.34, grade: 1, also: ['abs'], pod: 'pods' },
  errand: { years: [1971, 1978], price: 900, dear: 0.4, kg: 1500, kw: 45, shift: 0.5, grade: 0, diesel: true, often: 0.8, said: 'Old diesel. Never late. Only ever full.', last: ['Roof rack with a ladder', 'From about sixty the ladder works as a wing. Before that it works as a ladder.'] },
  dripper: { years: [1974, 1985], price: 2200, dear: 0.45, kg: 1900, kw: 45, shift: 0.52, grade: 0, diesel: true, often: 0.35, said: 'Diesel, and the chimes work. They cannot be switched off.', trim: [PINK, '#78cbbb'], lettered: true, last: FLOOR },
  teatime: { years: [2003, 2010], price: 6600, dear: 1, kg: 1560, kw: 184, shift: 0.2, grade: 1, pod: 'pods', last: FLOOR },
  twostep: { years: [2021, 2024], price: 10500, dear: 1.05, kg: 2260, kw: 300, shift: 0.1, grade: 1, often: 0.6, pod: 'pods', last: FLOOR, said: 'Comes with a very long cable.' },
  dado: { years: [1987, 1993], price: 5600, dear: 1.15, kg: 1400, kw: 147, shift: 0.44, grade: 1 },
  vesper: { years: [1993, 1997], price: 4800, dear: 1, kg: 1425, kw: 167, shift: 0.42, grade: 1, often: 1.3 },
  tarn: { years: [1995, 1999], price: 6400, dear: 1.05, kg: 1425, kw: 162, shift: 0.4, grade: 1 },
  fubuki: { years: [1994, 2000], price: 6200, dear: 1.05, kg: 1385, kw: 155, shift: 0.42, grade: 1 },
  oni: { years: [1996, 2001], price: 8500, dear: 1.05, kg: 1510, kw: 206, shift: 0.4, grade: 1, also: ['vector'] },
  bock: { years: [1984, 1986], price: 11500, dear: 1.15, kg: 1450, kw: 225, shift: 0.44, grade: 2, also: ['abs'], often: 0.6 },
  lama: { years: [1973, 1978], price: 4400, dear: 0.95, kg: 1130, kw: 139, shift: 0.42, grade: 2, often: 0.6 },
  baram: { years: [2020, 2024], price: 12500, dear: 1.3, kg: 1340, kw: 150, shift: 0.3, grade: 1 },
  dorata: { years: [1990, 1996], price: 44000, dear: 1.6, kg: 1620, kw: 358, shift: 0.36, grade: 2, often: 0.4 },
  trophee: { years: [1992, 1995], price: 38000, dear: 1.6, kg: 2090, kw: 405, shift: 0.36, grade: 2, often: 0.4 },
};
export const lineOf = (id: RallyCar): Line => LINES[id];
/** is it a car that this career knows? The three with the fans are not: nobody advertises one in a village paper */
export const known = (id: unknown): id is RallyCar => (RALLY_CARS as readonly unknown[]).includes(id);

/** what can be in the paper: every car players can see, and always the humble ones, or nobody could begin */
export const forSale = (): RallyCar[] => RALLY_CARS.filter(id => !CAR_SPEC[id].soon || LINES[id].humble);
/** what is seen on the road: a car whose model does not exist yet borrows the body of the smallest that does */
export const bodyOf = (id: RallyCar): RallyCar => (CAR_SPEC[id].soon ? (['dado', 'lama', 'vesper'] as const).find(b => !CAR_SPEC[b].soon) ?? id : id);

/** the garage is full with this many */
export const ROOM = 6;
