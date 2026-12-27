/**
 * The shed behind the garage: things with an engine that nobody asked for. A sofa, a tank, whatever has fewer wheels than a car should have.
 *
 * They are there to be laughed at, so three things hold for all of them. Everybody can have them soon, for some silly deed or by cheating. They go everywhere that one
 * goes for fun: every road, every circuit, against each other from two computers. And nothing they do counts: no best time, no medal, no ghost, no coin, no cup, and no
 * career has heard of them. That is why they are not in CARS (src/contracts.ts), which all of that goes by.
 *
 * What they do on the road is in src/sim/shed/, what moves on them in src/gfx/shed/, their voices in src/audio/shed.ts.
 */
import { CAR_SPEC, type CarId, type ShedCar } from '../contracts.ts';

export const inShed = (id: CarId): id is ShedCar => !!CAR_SPEC[id]?.shed;

export const DEEDS = { tipped: 'royal', nap: 'potato', knocks: 'fishtank', splashes: 'puddle', finish: 'margherita', jump: 'sidekick' } as const;
export type Deed = keyof typeof DEEDS;
