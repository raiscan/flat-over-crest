/** Who builds the cars: where they are at home, and what is said about them. A car knows its maker by name (`CAR_SPEC`), a maker counts its cars here. */
import { CARS, CAR_SPEC, type CarId } from '../../contracts.ts';
import type { LandId } from './world.ts';

export interface Maker { /** as it stands in CAR_SPEC */ name: string; /** where its works are, and with them its flag on the map */ home: LandId; /** what the village says about it */ line: string }
/** in the order in which they stand on the left of the dealer's page. The three with one car and a fan are missing: nobody sells those */
export const MAKERS: readonly Maker[] = [
  { name: 'Wade', home: 'village', line: 'Everybody has had one. Nobody remembers buying it.' },
  { name: 'Corran', home: 'glen', line: 'Built in the rain, by people who think rain is normal.' },
  { name: 'Tuppence', home: 'village', line: 'Small cars, for people who thought they were getting a bigger one.' },
  { name: 'Twigg', home: 'village', line: 'A shed, two brothers, and a very long bill for welding rods.' },
  { name: 'Lambkin', home: 'coast', line: 'Farm machinery. They are aware that it is too fast.' },
  { name: 'Folk', home: 'mainland', line: 'Sensible cars, sold by sensible people, driven by everybody else.' },
  { name: 'Hollbach', home: 'mainland', line: 'They measured it twice. Then they measured you.' },
  { name: 'Aurelle', home: 'col', line: 'They will ask what you do for a living, and then where you are going to park.' },
  { name: 'Brenta', home: 'terra', line: 'Wins everything. Rusts a little on the way home.' },
  { name: 'Saetta', home: 'terra', line: 'The brochure is loud as well.' },
  { name: 'Norrbo', home: 'fjell', line: 'Square, because snow is easier to push that way.' },
  { name: 'Maypole', home: 'jarvi', line: 'No engine, no noise, no smell. They call that progress and will not be argued with.' },
  { name: 'Kitami', home: 'sakura', line: 'Four-wheel drive since before it was needed.' },
  { name: 'Tanigawa', home: 'sakura', line: 'Every new one is only a little angrier than the last.' },
  { name: 'Honcho', home: 'sakura', line: 'Bolt it together properly, then let it scream.' },
  { name: 'Sorak', home: 'sakura', line: 'Came late to rallying, and has been early ever since.' },
];
export const makerOf = (id: CarId): Maker | undefined => MAKERS.find(m => m.name === CAR_SPEC[id].maker);
/** its cars, in the order of the garage */
export const carsOf = (m: Maker): CarId[] => CARS.filter(id => CAR_SPEC[id].maker === m.name);
