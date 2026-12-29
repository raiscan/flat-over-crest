import { CAR_SPEC, type CarId, type Quat, type Vec3 as V } from '../../contracts.ts';
import { CALL, QUADS, TANDEM, type Quad } from '../../shared/quads.ts';
import { smoothstep } from '../../shared/mathx.ts';
import { angles, Figure, offset, turn } from './crew.ts';
import type { Act, Place } from './index.ts';

const pose = (): Place => ({ at: [0, 0, 0], q: [0, 0, 0, 1] });
const origin: V = [0, 0, 0];

export function act(id: CarId): Act {
  const { grip: [x, y, z], hip, peg, mate, rest, dials } = QUADS[id as Quad];
  const rider = new Figure('rider'), reader = new Figure('mate'), bars = pose(), hand: V = [0, 0, 0], up = pose(), part = pose();
  const spin = [0, 0], rocker = [0, 0], point: V = [0, 0, 0], hub = pose(), height = [0, 0], spec = CAR_SPEC[id];
  const dog = pose(), head = pose(), tail = pose(), turnHead: Quat = [0, 0, 0, 1];
  dog.at[1] = 1; dog.at[2] = .956;
  const pivot = z - .085;
  bars.at[1] = y; bars.at[2] = pivot;
  let along = false, inside = false, fall = 0, speed = 0, rpm = 0;
  return {
    update(m) {
      const { car } = m, state = car.shed, wheels = car.wheels, q = car.quat;
      if (id === 'six') {
        // The tape has the spring at each pivot. The road under the two ends gives their difference.
        for (let i = 0; i < 2; i++) {
          spin[i] = wheels[i + 2].spin; height[i] = wheels[i + 2].travel; rocker[i] = 0;
          if (!m.ground || m.parked) continue;
          for (let s = -1; s <= 1; s += 2) {
            offset(point, car.pos, q, (i - .5) * spec.track, 0, spec.wheelbase / 2 + s * TANDEM);
            rocker[i] += s * .5 * (m.ground.height(point[0], point[2]) - point[1]);
          }
          const limit = Math.max(0, Math.min(.14, height[i] + .145, .19 - height[i]));
          rocker[i] = Math.max(-limit, Math.min(limit, rocker[i]));
        }
      }
      const side = state?.[2] ?? 0, reach = state?.[3] ?? 0, steer = wheels[0].steer;
      const roll = Math.atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]));
      speed = Math.abs(car.speed); rpm = car.rpm; fall = (state?.[1] ?? 0) % 1; inside = m.inside;
      along = !!m.pillion && !m.parked && !inside;
      let bump = 0;
      for (let i = 0; i < 4; i++) bump = Math.max(bump, Math.abs(wheels[i].travel));
      const stand = inside || id === 'buspass' ? 0 : smoothstep(2, 8, speed) * Math.max(smoothstep(.058, .145, bump), smoothstep(.015, .18, car.airTime));
      angles(bars.q, steer, 0, 0);
      if (id === 'collie') {
        const t = CALL * (state?.[0] ?? 1), call = Math.max(0, 1 - t), wrong = fall || Math.abs(car.d) > 3.4 || car.speed < -1;
        const wag = Math.sin(13 * m.time) * (.16 + call * .75);
        angles(dog.q, 0, -.09 * stand, -.29 * side);
        offset(head.at, dog.at, dog.q, -.247, .373, 0);
        angles(turnHead, wrong ? -1.14 : -.22 - .59 * call, .12 * side, (wrong ? .43 : 0) + .16 * call * Math.sin(t * 21));
        turn(head.q, dog.q, turnHead);
        offset(tail.at, dog.at, dog.q, .203, .324, 0); angles(turnHead, wag, 0, call * .69);
        turn(tail.q, dog.q, turnHead);
      }
      if (id === 'buspass') rider.seated(.105 * side, hip[0], hip[1]);
      else rider.pegs(.023 * side, hip[0], hip[1] - .086 * reach, stand, side);
      rider.bank -= .19 * side; rider.lean += .17 * reach + .2 * smoothstep(16, 46, speed); rider.look = -.27 * side;
      for (let s = -1; s <= 1; s += 2) {
        offset(hand, bars.at, bars.q, x * s, 0, z - pivot);
        rider.hand(s, hand[0], hand[1], hand[2]).foot(s, s * peg[0], peg[1], peg[2]).knee(s, s * (id === 'buspass' ? .026 : .4), .3, -1);
      }
      if (fall) rider.tumble(fall, Math.floor(state![1]), roll < 0 ? -1 : 1);
      rider.solve(m);
      if (along) {
        const chest = rider.pose('crew_rider_chest')!;
        reader.seated(.06 * side, mate[0] + .14 * stand, mate[1] - .04 * reach);
        // Look down with the neck. Leave room for the peak even behind Gran, who sits bolt upright.
        reader.bank = -.18 * side; reader.lean = (id === 'buspass' ? .085 : .13) + .08 * reach; reader.nod = .33 - .38 * stand;
        for (let s = -1; s <= 1; s += 2) {
          offset(hand, chest.at, chest.q, s * .16, s < 0 ? .11 : .3, s < 0 ? -.065 : .16);
          reader.hand(s, hand[0], hand[1], hand[2]).foot(s, s * rest[0], rest[1], rest[2]).knee(s, s * .55, .35, -1);
        }
        if (id === 'collie') {
          reader.hand(1, .22 + .06 * side, mate[0] + .12 + .14 * stand, mate[1] - .205).elbow(1, 1, -.5, -.1);
        }
        if (fall) reader.tumble(fall, Math.floor(state![1]) + 1, roll < 0 ? 1 : -1);
        reader.solve(m, false);
      }
      if (fall) angles(up.q, 0, 0, -roll * smoothstep(0, .125, fall) * (1 - smoothstep(.86, 1, fall)));
    },
    pose(name, _q, at) {
      if (id === 'six' && (name.startsWith('axle_') || name.startsWith('wheel_')) && name[6] !== 'F' && name !== 'axle_F') {
        const mid = name.endsWith('M') || name[6] === 'M', s = mid ? -1 : 1;
        const l = height[0] + s * rocker[0], r = height[1] + s * rocker[1];
        hub.at[0] = at[0]; hub.at[2] = at[2];
        if (name.startsWith('axle_')) {
          hub.at[1] = at[1] + .5 * (l + r); angles(hub.q, 0, 0, Math.atan((r - l) / spec.track));
        } else {
          const right = name[7] === 'R';
          hub.at[1] = at[1] + (right ? r : l); angles(hub.q, 0, -spin[+right], 0);
        }
        return hub;
      }
      if (name === 'dog') return dog;
      if (name === 'dog_head') return head;
      if (name === 'dog_tail') return tail;
      if (name === 'lamb') { if (!along) return null; name = 'crew_mate_chest'; }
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
