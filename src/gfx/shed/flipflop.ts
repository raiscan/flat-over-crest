/** The driver stays put. Everything on the sandal turns about the pin through the toe. */
import type { Vec3 } from '../../contracts.ts';
import { angles, offset, turn } from './crew.ts';
import type { Act, Place } from './index.ts';

export const hinge: Vec3 = [0,.766,-2.29];
export function act(): Act {
  const sole: Place = { at:hinge, q:[0,0,0,1] }, loose: Place = { at:[0,0,0], q:[0,0,0,1] };
  let crab = 0, ticket = 0, change = false;
  return {
    update({car, parked}) {
      const lift = parked ? 0 : car.shed?.[3] ?? 0, wind = parked ? 0 : Math.min(1,Math.abs(car.speed)/52);
      angles(sole.q,0,-lift*28*Math.PI/180,0);
      // At each slap he swings on his claw. Once the chute opens he goes right over the end.
      crab = .36*Math.min(1,lift/.28)+2.48*Math.max(0,(lift-.28)/.72);
      ticket = -wind*(.47+.16*Math.sin(car.wheels[0].spin*.124));
      change = !parked && car.rpm >= 6900 && !car.shifting;
    },
    pose(name,_,at) {
      if (name === 'change' && !change) return null;
      if (name === 'sandal') return sole;
      if (name !== 'crab' && name !== 'ticket') return;
      offset(loose.at,hinge,sole.q,at[0],at[1]-hinge[1],at[2]-hinge[2]);
      angles(loose.q,0,name==='crab' ? crab : ticket,0);
      turn(loose.q,sole.q,loose.q);
      return loose;
    },
  };
}
