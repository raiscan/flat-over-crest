/** A single top hinge survives. The wind gets under the felt even after the burner goes out. */
import { angles } from './crew.ts';
import type { Act, Place } from './index.ts';

export function act(): Act {
  const part: Place = { at: [0,0,0], q: [0,0,0,1] };
  let t = 0, jet = 0, wind = 0, shake = 0, spin = 0, shift = false;
  return {
    update({ car, time, parked, reel, race }) {
      // The other lane shares the film but has no reel of its own.
      t = parked ? 0 : reel?.time ?? race?.reel?.time ?? time;
      jet = parked ? 0 : car.shed?.[3] ?? 0;
      wind = parked ? 0 : Math.min(1, Math.abs(car.speed) / 85);
      shake = Math.max(wind,jet,parked ? 0 : .35 * (car.shed?.[1] ?? 0));
      spin = parked ? 0 : car.wheels[0].spin;
      shift = !parked && !car.shifting && car.gear < 4 && car.rpm >= 6900;
    },
    pose(name, _, at) {
      part.at = at;
      switch (name) {
        case 'compressor': angles(part.q,0,0,3*t+.018*spin); break;
        case 'vane': angles(part.q,.28+.049*spin,0,0); break;
        case 'cap': angles(part.q,0,wind*(.135+.072*Math.sin(t*24)),0); break;
        case 'felt_corner': angles(part.q,0,-wind*(.59+.34*Math.sin(33*t)+.19*Math.sin(53*t)),0); break;
        case 'loose_door': angles(part.q,.18+jet*(1.06+.42*Math.sin(17*t)+.18*Math.sin(29*t)),0,.096+.047*shake*Math.sin(17*t)); break;
        case 'rake': angles(part.q,0,.064*shake*Math.sin(t*31),0); break;
        case 'spade': angles(part.q,0,.048*shake*Math.sin(t*37),0); break;
        case 'reel': angles(part.q,0,.059*shake*Math.sin(t*19),0); break;
        case 'can': angles(part.q,0,-.118*shake*(1+Math.sin(t*26)),0); break;
        case 'potsL': case 'potsR': angles(part.q,0,.029*shake*Math.sin(t*49+at[0]),0); break;
        case 'shift': return shift ? undefined : null;
        default: return;
      }
      return part;
    },
  };
}
