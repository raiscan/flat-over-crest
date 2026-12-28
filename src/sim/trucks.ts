/** What a truck does that no car does, on the same button and by the same rules as the machines of the shed (src/sim/shed/index.ts). */
import { saturate } from '../shared/mathx';
import type { Antics } from './shed';
import type { Tuning } from './tuning';

/** Both kettles on: so many seconds of all the power there is, and so long until they boil again */
export const BOIL = 3, AGAIN = 20;
// Two more engines, for as long as it lasts: watts, and the most they push when it is slow. From one speed on (m/s) the wind has the last word.
const POWER = 1.34e6, MOST = 40000, FAST = 61, END = 68;

// shed: how far the kettles are again, how hard they boil (for flames, steam and whistle), and two that nobody needs.
export function kettles({ chassis: c }: Tuning): Antics {
  let down = false, waiting = false, left = 0, heat = 0;
  return {
    // Put back on the road, everything is cold. The driver may still have the button down.
    reset(car) { waiting = false; left = heat = 0; car.shed = [1, 0, 0, 0]; },
    hands(b, hands, events) {
      const { car, dt } = b, state = car.shed!;
      if (hands.aero && !down) waiting = true;
      down = !!hands.aero;
      if (b.held) return; // a tap at the lights counts from the first moment of the run
      if (waiting && !left) { left = AGAIN; events.push({ type: 'trick', what: 'kettle', size: 1, pos: [...car.pos] }); }
      waiting = false;
      if (left > AGAIN - BOIL) car.boost = Math.max(car.boost, heat); // nobody waits for a turbocharger now
      heat += ((left > AGAIN - BOIL ? 1 : 0) - heat) * Math.min(1, 9 * dt); if (heat < .002) heat = 0;
      left = Math.max(0, left - dt);
      state[0] = 1 - left / AGAIN; state[1] = heat;
    },
    push(b) {
      const { car } = b;
      if (!heat || car.gear < 1 || car.handbrake || !b.grounded) return;
      // A house on wheels gets no push while it leans: that is what would lay it on its side. Whoever brakes means it.
      const [w0, w1, w2, w3] = car.wheels, lean = Math.abs(w0.travel + w2.travel - w1.travel - w3.travel) / (2 * c.track), steady = (1 - saturate((lean - .06) / .06)) * (1 - saturate(Math.abs(b.yawRate) / .6)) * (1 - car.brake);
      const extra = Math.min(MOST, POWER / Math.max(8, b.ahead)) * heat * steady * (1 - saturate((b.ahead - FAST) / (END - FAST)));
      b.push += extra; b.nose += extra * c.cg * .3;
    },
  };
}
