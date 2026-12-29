/** Each machine gets its own clock, best time, ghost and field of seven. */
import type { CarId } from '../contracts.ts';
import { NOSE } from './ascent.ts';
import { classOf, standings } from './dust.ts';
import { NOSE_TIMES } from './nose-times.ts';

export function noseTimes(id: CarId, real: boolean) {
  const row = NOSE_TIMES[id];
  if (!row) return null;
  const [gold, silver, bronze, pace] = (real && row[1]) || row[0];
  return { gold, silver, bronze, pace };
}

export function noseTable(id: CarId, real: boolean, time: number) {
  const times = noseTimes(id, real);
  return times && standings(classOf(id), NOSE.seed, 0, [time], [times]);
}
