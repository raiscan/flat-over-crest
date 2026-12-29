import type { Controls, StageData, VehicleState } from '../contracts.ts';
import { clamp, saturate } from '../shared/mathx.ts';

/** metres before the middle of the crossing at which somebody stands who waits; seconds between two who come over it one after the other; the longest anybody waits; and from how far one looks */
const LINE = 11.5, ROOM = 1.15, PATIENCE = 2, FAR = 75;

/**
 * Where the longer way crosses the road, whoever is on the road has the right of way. Whoever comes from the longer way looks out for them, lifts off or stops, but not for ever:
 * after two seconds they go. One of these for every car that looks out by itself: those of the computer, and that of a player with the car steering along.
 */
export class Crossing {
  /** seconds it has held somebody up this time */ waited = 0;
  private readonly lap: number;
  constructor(private readonly stage: StageData) { this.lap = stage.road.lap ?? stage.road.length; }
  private round(s: number): number { return s - this.lap * Math.floor(s / this.lap); }

  /** no faster than this just now, m/s */
  limit(dt: number, car: VehicleState, others: readonly VehicleState[]): number {
    const x = this.stage.crossing; if (!x) return Infinity; const q = this.round(car.s), left = Math.sqrt((car.pos[0] - x.x) ** 2 + (car.pos[2] - x.z) ** 2);
    if (!car.joker || q > x.lane || left > FAR) { this.waited = 0; return Infinity; } if (left < LINE - 3) return Infinity; // it is on its way over: now nothing helps but the right foot
    const mine = left / Math.max(4, car.speed); let most = Infinity;
    for (const o of others) {
      if (o === car || o.joker) continue; const far = x.road - this.round(o.s); if (far < -6 || far > FAR || o.speed < 1.5 && far > 7) continue; // past it, not there yet, or standing somewhere on the way
      const theirs = Math.max(0, far) / Math.max(3, o.speed); if (Math.abs(theirs - mine) < ROOM) most = Math.min(most, Math.max(0, left - LINE) / (theirs + ROOM * 0.6)); // so that they have gone when it gets there
    }
    if (most < car.speed + 0.5) { this.waited += dt; if (this.waited > PATIENCE) return Infinity; } return most;
  }

  /** lifts off and brakes as much as that takes; changes `c` */
  ease<T extends Controls>(dt: number, c: T, car: VehicleState, others: readonly VehicleState[], bicycle = false): T {
    const most = this.limit(dt, car, others); if (car.speed <= most - 0.5) return c;
    const brake = car.speed > .8 ? saturate((car.speed - most) * .4) : 0;
    if (bicycle) {
      // Squeezing both feet is also a brake. A single foot must come up, whichever one it is.
      c.handbrake = Math.max(c.handbrake, brake, Math.min(c.throttle, c.brake));
      c.brake = 0;
    } else c.brake = car.speed > .8 ? Math.max(c.brake, brake) : 0;
    c.throttle = 0; return c;
  }

  /** Somebody who stands or crawls where the two ways cross, seen from the way of `car`: as if they stood on it. null: nobody it has to look out for. Written into `out` */
  inTheWay(car: VehicleState, o: VehicleState, out: VehicleState): VehicleState | null {
    const { crossing: x, road, joker } = this.stage; if (!x || !joker || Math.abs(o.speed) > 5 || (o.pos[0] - x.x) ** 2 + (o.pos[2] - x.z) ** 2 > 100) return null;
    const own = car.joker ? joker : road, at = car.joker ? x.lane : x.road, i = clamp(Math.round(at - own.s0), 0, own.count - 1), psi = own.psi[i]!, dx = o.pos[0] - own.x[i]!, dz = o.pos[2] - own.z[i]!, sn = Math.sin(psi), cs = Math.cos(psi);
    out.s = Math.round((car.s - at) / this.lap) * this.lap + at - (dx * sn + dz * cs); out.d = dx * cs - dz * sn; out.speed = -(o.vel[0] * sn + o.vel[2] * cs); out.joker = car.joker; return out;
  }
}
