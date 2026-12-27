import type { CoDriverId } from '../../../contracts.ts';
import { feathers } from './feathers.ts';
import { hooves } from './hooves.ts';
import type { Habits } from './habits.ts';
import { hen } from './hen.ts';
import { pig } from './pig.ts';

export const habits: Partial<Record<CoDriverId, Habits>> = { rory: pig, gran: hen, ...feathers, ...hooves };

/** Keep the rolling parts, pilot and notebook. The replacement has its own helmet, body and attachments. */
export function dressed<T extends { name: string }>(base: T[], suit: T[]): T[] {
  return base.filter(n => !/^(crew_pig_|wing_|ear_|suit_)/.test(n.name)).concat(suit);
}
