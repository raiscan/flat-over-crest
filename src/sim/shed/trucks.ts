/** The trucks in fancy dress. Each drives like the one in the garage it is a joke about (../trucks.ts), to the last digit, but for the Dafter, which has got out of hand: its trick is only for the eye and the ear, and pushes nothing. */
import type { Trick } from '../../contracts';
import { AGAIN, TWIN, type Dressed } from '../../shared/dressed';
import { DAFTER, TRUCK_CHANGES } from '../trucks';
import type { Antics, Machine } from './index';

// shed: readiness, seconds since the button (0: long ago), how fast it was going then, how often so far
function show(what: Trick): Antics {
  let down = false, waiting = false;
  return {
    reset(car) { waiting = false; car.shed = [1, 0, 0, 0]; },
    hands({ car, dt, held }, hands, events) {
      const s = car.shed!; if (hands.aero && !down) waiting = true; down = !!hands.aero; if (held) return; // a tap at the lights is kept for the start
      if (s[1]) { s[1] += dt; if (s[1] >= AGAIN) s[1] = 0; s[0] = s[1] ? s[1] / AGAIN : 1; }
      if (waiting && !s[1]) { s[0] = 0; s[1] = dt; s[2] = car.speed; s[3]++; events.push({ type: 'trick', what, size: 1, pos: [...car.pos] }); }
      waiting = false;
    },
  };
}
const machine = (id: Dressed, what: Trick): Machine => ({ changes: id === 'dafter' ? DAFTER : TRUCK_CHANGES[TWIN[id]], antics: () => show(what) });
export const TRUCKS_DRESSED: Record<Dressed, Machine> = {
  dafter: machine('dafter', 'steam'), marketday: machine('marketday', 'toss'), greatgrandad: machine('greatgrandad', 'cap'), centopiedi: machine('centopiedi', 'wave'), soupkitchen: machine('soupkitchen', 'dinner'),
};
