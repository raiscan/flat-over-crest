/** The Dependable Royal, and what it looks like on its side. */
import type { ShedCar } from '../../contracts.ts';
import type { Act } from './index.ts';

/** nothing moves yet that does not move on a car */ export const act = (_id: ShedCar): Act | null => null;
