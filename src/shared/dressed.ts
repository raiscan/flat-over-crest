/** What the physics, the picture and the sound of the trucks in fancy dress have to agree about. */
import type { CarId, ShedCar } from '../contracts.ts';

/** which one in the garage it is a joke about: the same engine, the same weight, the same everything on the road */
export const TWIN = { dafter: 'daft', marketday: 'leek', greatgrandad: 'grandad', centopiedi: 'millepiedi', soupkitchen: 'kitchensink' } as const satisfies Partial<Record<ShedCar, CarId>>;
export type Dressed = keyof typeof TWIN;
/** seconds until the trick works again */ export const AGAIN = 4;
/** the leeks: how many fly, how many seconds after the button the last one sets off */ export const LEEKS = 6, SPREAD = .45;
/** the ripple through the Centopiedi: seconds from one segment to the next, and how long each is up */ export const NEXT = .11, UP = .42;
