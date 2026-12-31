/** The chassis itself pitches in the simulation. The bottles rock about the soles of their crates. */
import { angles } from './crew.ts';
import type { Act, Place } from './index.ts';

export function act(): Act {
  const part: Place = { at: [0,0,0], q: [0,0,0,1] };
  let t = 0, fly = 0, ring = 0, spin = 0, shake = 0, shift = false;
  return {
    update({ car, time, parked, reel, race }) {
      // The other lane shares the film but has no reel of its own.
      t = parked ? 0 : reel?.time ?? race?.reel?.time ?? time;
      fly = parked ? 0 : car.shed?.[3] ?? 0;
      ring = parked ? 0 : Math.min(1,Math.abs(car.speed)*.67);
      shake = parked ? 0 : Math.max(.6*ring,car.shed?.[1] ?? 0);
      spin = parked ? 0 : car.wheels[2].spin;
      shift = !parked && !car.shifting && car.gear < 4 && car.rpm >= 6900;
    },
    pose(name, _, at) {
      part.at = at;
      switch (name) {
        case 'hammer': angles(part.q,0,0,.94*ring*Math.sin(56*t)); break;
        case 'crow': angles(part.q,0,fly*(1.175+.053*Math.sin(18*t)),0); break;
        case 'wingL': case 'wingR': angles(part.q,0,0,Math.sign(at[0])*fly*(1.994+.137*Math.sin(21*t))); break;
        case 'ear': angles(part.q,0,0,.421*Math.max(0,Math.sin(4*t))**16); break;
        case 'rollerL': case 'rollerR': angles(part.q,0,-spin*.3/.083,0); break;
        case 'shift': return shift ? undefined : null;
        default:
          if (!name.startsWith('milk')) return;
          // Alternate bottles rock in opposite directions. A full row has only a few mm to spare.
          const phase = 47*t+name.charCodeAt(5)*2.37, lean = (name[4] === 'L' ? -1 : 1)*.014*shake;
          angles(part.q,0,lean*Math.cos(phase),lean*Math.sin(phase));
      }
      return part;
    },
  };
}
