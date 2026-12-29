import type { CarId, Vec3 as V } from '../../contracts.ts';
import { QUADS, type Quad } from '../../shared/quads.ts';
import { smoothstep } from '../../shared/mathx.ts';
import { angles, Figure, offset, turn } from './crew.ts';
import type { Act, Place } from './index.ts';

const pose = (): Place => ({ at: [0, 0, 0], q: [0, 0, 0, 1] });
const origin: V = [0, 0, 0];

export function act(id: CarId): Act {
  const { grip: [x, y, z], hip, peg, mate, rest, dials } = QUADS[id as Quad];
  const rider = new Figure('rider'), reader = new Figure('mate'), bars = pose(), hand: V = [0, 0, 0], up = pose(), part = pose();
  const pivot = z - .085;
  bars.at[1] = y; bars.at[2] = pivot;
  let along = false, inside = false, fall = 0, speed = 0, rpm = 0;
  return {
    update(m) {
      const { car } = m, state = car.shed, wheels = car.wheels, q = car.quat;
      const side = state?.[2] ?? 0, reach = state?.[3] ?? 0, steer = wheels[0].steer;
      const roll = Math.atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]));
      speed = Math.abs(car.speed); rpm = car.rpm; fall = (state?.[1] ?? 0) % 1; inside = m.inside;
      along = !!m.pillion && !m.parked && !inside;
      let bump = 0;
      for (let i = 0; i < 4; i++) bump = Math.max(bump, Math.abs(wheels[i].travel));
      const stand = inside ? 0 : smoothstep(2, 8, speed) * Math.max(smoothstep(.058, .145, bump), smoothstep(.015, .18, car.airTime));
      angles(bars.q, steer, 0, 0);
      rider.pegs(.023 * side, hip[0], hip[1] - .086 * reach, stand, side);
      rider.bank -= .19 * side; rider.lean += .17 * reach + .2 * smoothstep(16, 46, speed); rider.look = -.27 * side;
      for (let s = -1; s <= 1; s += 2) {
        offset(hand, bars.at, bars.q, x * s, 0, z - pivot);
        rider.hand(s, hand[0], hand[1], hand[2]).foot(s, s * peg[0], peg[1], peg[2]).knee(s, s * .4, .3, -1);
      }
      if (fall) rider.tumble(fall, Math.floor(state![1]), roll < 0 ? -1 : 1);
      rider.solve(m);
      if (along) {
        const chest = rider.pose('crew_rider_chest')!;
        reader.seated(.06 * side, mate[0] + .14 * stand, mate[1] - .04 * reach);
        reader.bank = -.18 * side; reader.lean = .16 + .08 * reach; reader.nod = .33 - .38 * stand;
        for (let s = -1; s <= 1; s += 2) {
          offset(hand, chest.at, chest.q, s * .16, s < 0 ? .11 : .3, s < 0 ? -.065 : .16);
          reader.hand(s, hand[0], hand[1], hand[2]).foot(s, s * rest[0], rest[1], rest[2]).knee(s, s * .55, .35, -1);
        }
        if (fall) reader.tumble(fall, Math.floor(state![1]) + 1, roll < 0 ? 1 : -1);
        reader.solve(m, false);
      }
      if (fall) angles(up.q, 0, 0, -roll * smoothstep(0, .125, fall) * (1 - smoothstep(.86, 1, fall)));
    },
    pose(name, _q, at) {
      if (name === 'bars') return bars;
      if (name === 'needle_rpm' || name === 'needle_speed') {
        const a = 1.135 - 2.27 * Math.min(1, name === 'needle_rpm' ? rpm / dials[0] : speed * 3.6 / dials[1]);
        part.at[0] = at[0]; part.at[1] = at[1]; part.at[2] = at[2]; part.q[0] = 0; part.q[1] = Math.sin(.77) * Math.sin(a); part.q[2] = Math.cos(.77) * Math.sin(a); part.q[3] = Math.cos(a);
        return part;
      }
      if (inside && (name === 'crew_rider_chest' || name.startsWith('crew_rider_arm'))) return null;
      const second = name === 'notes' || name.startsWith('crew_mate_');
      if (second && !along) return null;
      const who = name === 'notes' ? rider.pose('crew_rider_chest') : (second ? reader : rider).pose(name);
      if (!fall || !who) return who;
      offset(part.at, origin, up.q, who.at[0], who.at[1], who.at[2]); turn(part.q, up.q, who.q); return part;
    },
  };
}
