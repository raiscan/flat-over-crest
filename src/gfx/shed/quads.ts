import { CAR_SPEC, type CarId, type Quat, type Vec3 as V } from '../../contracts.ts';
import { CALL, QUADS, ROCKER, TANDEM, type Quad } from '../../shared/quads.ts';
import { clamp, smoothstep } from '../../shared/mathx.ts';
import { angles, Figure, offset, turn } from './crew.ts';
import type { Act, Place } from './index.ts';

const pose = (): Place => ({ at: [0, 0, 0], q: [0, 0, 0, 1] });
const origin: V = [0, 0, 0];

export function act(id: CarId): Act {
  const { grip: [x, y, z], hip, peg, mate, rest, dials } = QUADS[id as Quad];
  const rider = new Figure('rider'), reader = new Figure('mate'), bars = pose(), hand: V = [0, 0, 0], up = pose(), part = pose();
  const spin = [0, 0], rocker = [0, 0], point: V = [0, 0, 0], hub = pose(), height = [0, 0], spec = CAR_SPEC[id];
  const dog = pose(), head = pose(), tail = pose(), fore = pose(), hind = pose(), stick = pose(), joint: Quat = [0, 0, 0, 1];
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
          rocker[i] = clamp(rocker[i], -ROCKER, ROCKER);
        }
      }
      const side = state?.[2] ?? 0, route = state?.[3] ?? 0, reach = Math.abs(route) > 1 ? 0 : route, steer = wheels[0].steer;
      const roll = Math.atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]));
      speed = Math.abs(car.speed); rpm = car.rpm; fall = (state?.[1] ?? 0) % 1; inside = m.inside;
      along = !!m.pillion && !m.parked && !inside;
      let bump = 0;
      for (let i = 0; i < 4; i++) bump = Math.max(bump, Math.abs(wheels[i].travel));
      const stand = inside || id === 'buspass' ? 0 : smoothstep(2, 8, speed) * Math.max(smoothstep(.058, .145, bump), smoothstep(.015, .18, car.airTime));
      angles(bars.q, steer, 0, 0);
      if (id === 'collie') {
        // Everything from the whistle to the last hop belongs to the tape, even when the film runs backwards.
        const t = CALL * (state?.[0] ?? 1), run = !fall && !m.parked && Math.abs(route) > 1 && t < CALL;
        const out = run ? smoothstep(.22, .86, t) * (1 - smoothstep(3.14, 3.78, t)) : 0;
        const a = 2 * Math.PI * clamp((t - .22) / 3.56, 0, 1), r = Math.abs(route), step = Math.sin(21 * t);
        const x = run ? route * Math.sin(a) : 0, z = .956 + out * ((r + .46) * Math.cos(a) - .956);
        let road = 0;
        if (out && m.ground) {
          offset(point, car.pos, q, x, 0, z);
          road = clamp(m.ground.height(point[0], point[2]) - point[1], -.64, .64);
        }
        const hop = 4 * out * (1 - out), stride = out * step;
        dog.at[0] = x; dog.at[1] = 1 + (.067 * step * step + road - 1) * out + .51 * hop; dog.at[2] = z;
        const yaw = route > 0 ? Math.PI * (smoothstep(0, .32, t) - smoothstep(3.68, 4, t)) + a : -a;
        const bow = .3 * hop * (t < 2 ? 1 : -1);
        angles(dog.q, run ? yaw : 0, -.09 * stand * (1 - out), (out - 1) * .29 * side + bow + .14 * stride);
        offset(fore.at, dog.at, dog.q, -.184, .31, 0); offset(hind.at, dog.at, dog.q, .184, .31, 0);
        angles(joint, 0, 0, -.94 * stride - .67 * hop); turn(fore.q, dog.q, joint);
        angles(joint, 0, 0, .9 * stride + .48 * hop); turn(hind.q, dog.q, joint);
        const wrong = fall || Math.abs(car.d) > 3.4 || car.speed < -1, dip = run ? 1 - smoothstep(0, .24, Math.abs(t - 2)) : 0;
        offset(head.at, dog.at, dog.q, -.247, .373, 0);
        angles(joint, (out - 1) * (wrong ? 1.14 : .22), .12 * side * (1 - out), (wrong ? .43 * (1 - out) : 0) + dip * 1.05 - .1 * stride);
        turn(head.q, dog.q, joint);
        offset(tail.at, dog.at, dog.q, .203, .324, 0);
        angles(joint, Math.sin(13 * (run ? t : m.time)) * (.16 + out * .57), 0, .48 * out);
        turn(tail.q, dog.q, joint);
        // Toss the stick over the hats. Catch it at the front and lay it across the rack again.
        if (!run || t < 2) {
          const u = run ? clamp((t - .34) / 1.66, 0, 1) : 0;
          stick.at[0] = (route > 0 ? -.4 : .4) * u;
          stick.at[1] = 1.028 + u * (road - .74 + 8.8 * (1 - u));
          stick.at[2] = 1.115 - u * (r + 1.575);
          angles(stick.q, Math.PI * (.5 + (route > 0 ? 1.5 : 2.5) * u), .17 * u, 0);
        } else {
          offset(stick.at, head.at, head.q, -.19, .037, 0);
          angles(joint, -.14, .17, 0); turn(stick.q, head.q, joint);
          if (t > 3.8) {
            const drop = smoothstep(3.8, 4, t);
            stick.at[0] *= 1 - drop; stick.at[1] += (1.028 - stick.at[1]) * drop; stick.at[2] += (1.115 - stick.at[2]) * drop;
            angles(stick.q, (yaw % (2 * Math.PI)) * (1 - drop) + Math.PI * .5 * drop, .17 * (1 - drop), 0);
          }
        }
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
      if (name === 'dog_front') return fore;
      if (name === 'dog_back') return hind;
      if (name === 'dog_stick') return stick;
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
