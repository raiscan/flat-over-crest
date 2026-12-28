/** Only the grown-ups' meetings use the pace book and the workshop. */
import { fitted } from '../shared/fit.ts';
import { crossPace } from '../shared/privateer/calendar.ts';
import { known } from '../shared/privateer/cars.ts';
import { CLASSES, type Class } from '../shared/privateer/events.ts';
import { trim } from '../shared/privateer/field.ts';
import { fitOf, newFit } from '../shared/privateer/motor.ts';
import { lookOf } from '../shared/privateer/parts.ts';
import { SPEEDS } from '../shared/privateer/speeds.ts';
import { CEILINGS, tuned } from '../sim/workshop.ts';
import type { StageSpec } from '../contracts.ts';
import type { Rules } from './field.ts';

/** A clear road misses the start and the first bend in company. In the heat
 * the player always starts at the back. Measure those gaps separately
 * (tools/grid-race.ts), quickest seat first in both races. A heat has one lap
 * and little room to get past anybody in it: the closer a class is, the more
 * its heat has to give away for the same places as over three laps. */
const COMPANY: Record<Class['id'], { heat: number[]; final: number[] }> = {
  l: { heat: [0.997, 0.997, 0.998, 0.999], final: [0.995, 0.999, 0.999, 0.999] },
  c: { heat: [1, 0.999, 0.997, 0.998], final: [0.999, 0.997, 0.999, 1.001] },
  n: { heat: [0.971, 0.974, 0.979, 0.980], final: [0.992, 0.993, 0.996, 0.999] },
  i: { heat: [0.969, 0.976, 0.976, 0.982], final: [0.995, 0.999, 0.998, 0.999] },
  w: { heat: [0.969, 0.972, 0.975, 0.976], final: [0.999, 0.984, 0.990, 0.995] },
};

export function meetingRules(cls: Class, road: StageSpec, heat: boolean): Rules {
  const company = COMPANY[cls.id][heat ? 'heat' : 'final'], ceiling = CEILINGS[CLASSES.indexOf(cls)];
  return ({ car }, i) => {
    if (!known(car)) throw new Error('Not on the entry list');
    const parts = trim(cls, car), fit = newFit(), { tyres } = fitOf({ parts, fit });
    const own = tuned({ id: car, parts, fit, side: 1, ills: {}, ceiling });
    const share = SPEEDS[road.place]?.[cls.id + '/' + car]?.[i];
    return { pace: share ? Math.min(1, share / 10000 * company[i]!) : crossPace(cls, i), own,
      bare: lookOf(car, parts).bare, tyres: fitted(tyres, road), ringed: tyres !== 'team' };
  };
}
