/** The Fish Tank. The four tyre patches stand for the ends of the two tracks. */
import type { Antics, Body } from './index';
import type { Changes, Tuning } from '../tuning';
import { clamp, lerp, saturate } from '../../shared/mathx';
import { height, mouth, reload } from '../../shared/fishtank';
import { dcos, dsin } from '../../stage/dmath';

export const changes: Changes = {
  chassis: {
    mass: 7600, cg: .72, belly: .35, yawInertia: 14600, pitchInertia: 17200, rollInertia: 6200,
    spring: 228000, compression: 20900, rebound: 27800, antiRollFront: 30500, antiRollRear: 30500, bumpRate: 980000, fastCompression: 73000, peakLoad: 290000,
    droop: .13, bump: .15, drag: 2.3, downforce: 0, maxSpeed: 42,
  },
  drive: {
    idle: 750, launch: 2300, resume: 4750, shiftUp: 4500, shiftDown: 2200, shiftTime: .16, speeds: [26, 24, 42, 64, 92],
    torque: [900, 1300, 1550, 1600, 1450, 1050, 700], turboShare: 0, revRise: 8500, revFall: 6500, engineBrake: 190, blip: 3500,
    rearShare: .5, centreLock: 90, axleLock: 22, inertia: 38, brake: 104000, frontBias: .5, handbrake: 61000,
  },
  tyres: { traction: 1.17, frontGrip: 1.16, rearGrip: 1.11, digging: .026, loadSensitivity: .06 }, steering: { rate: 4, lock: .53 },
};

/** m/s at which the bends of the next 70 metres can be taken. Only for whoever has the car steer along: it could not hold the road after a full kick */
function room({ car, aids, stage }: Body): number {
  if (!aids?.lane) return 99;
  const r = car.joker && stage.joker || stage.road, from = Math.round(car.s - r.s0); let k = 1e-4;
  for (let i = 0; i < 70; i += 5) k = Math.max(k, Math.abs(r.k[clamp(from + i, 0, r.count - 1)]));
  return Math.sqrt(6 / k);
}

export function antics({ chassis: c, crash }: Tuning): Antics {
  // Still breakable, still just once. A bale costs about as much speed as its share of the weight.
  Object.assign(crash, { postLoss: .006, bushLoss: .003, baleLoss: .028, fenceLoss: .003, poleLoss: .001, blockLoss: .012, spin: .11, trip: .08 });
  let down = false, pending = 0, next = 0, age = 5, slew = 0, aim = 0, go = 0;
  const kick = 7.7;
  return {
    reset(car) {
      // Readiness, turret bearing, fish fired and time on this stretch of road. The wheel angles carry the two belt lengths.
      car.shed = [1, 0, 0, 0]; down = false; pending = next = slew = aim = 0; age = 5;
    },
    hands(b, hands) {
      const s = b.car.shed!; go = hands.throttle || b.car.gear < 0 && hands.brake || 0;
      // Remember which end was wanted at the press. A tap while the turret is turning can reserve the next fish too.
      if (hands.aero && !down) {
        const end = hands.brake > .1 ? -1 : 1;
        if (!pending) pending = end; else if (s[0] === 1 && !next) next = end;
      }
      down = !!hands.aero;
      age += b.dt; s[0] = Math.min(1, age / reload);
      if (pending && age > .55) aim = pending > 0 ? 1 : 0;
      else if (age > 4) aim = 0;
      const step = b.dt / (pending ? .38 : .86);
      slew += clamp(aim - slew, -step, step);
      s[1] = Math.PI * slew * slew * (3 - 2 * slew);
    },
    push(b, events) {
      const { car, dt, ahead } = b, s = car.shed!, wheels = car.wheels;
      s[3] += dt;
      if (b.grounded) {
        // At walking pace the inside belt can run backwards. Blend into the usual contact and steering help as speed builds.
        const crawl = saturate(1 - Math.abs(ahead) / 5), lever = wheels[0].steer;
        const turn = lever * (car.gear < 0 ? -2.35 : 2.35);
        b.turn = lerp(b.turn, c.yawInertia * (turn - b.yawRate) * 8, crawl);
        b.shove = lerp(b.shove, -c.mass * b.aside * 8, crawl);
        // With the pedals up it stays where it is. The rev limiter takes the throttle away as well, but nobody has asked to stop.
        if (!car.throttle && !go) b.push = lerp(b.push, -c.mass * ahead * 5, crawl);
        // The length between the contact patches scrubs sideways as well, especially once the tail breaks away.
        const scrub = (1 - crawl) * saturate((Math.abs(b.aside) - .8) / 3);
        b.turn -= c.yawInertia * scrub * clamp(3 * b.yawRate, -3, 3);
        b.shove -= c.mass * scrub * clamp(.24 * b.aside, -1.3, 1.3);
        // Wind the overspeed off in a few seconds. It should never pay to drive by button alone.
        b.push -= c.mass * Math.max(0, ahead - 25.5) * .65;
      }
      if (pending && s[0] === 1 && slew === aim) {
        const back = pending > 0, impulse = back ? Math.min(kick, Math.max(2.5, room(b) - ahead)) : -clamp(ahead, 0, kick);
        b.push += c.mass * impulse / dt;
        b.nose += c.pitchInertia * (back ? 1 : -1) * (b.grounded ? 1.85 : .52) / dt;
        for (let i = 0; i < 4; i++) wheels[i].spinRate += impulse / c.radius;
        // The muzzle is above the deck and the turret is a little behind the middle.
        const z = mouth(back), y = height * dcos(b.roll), x = -height * dsin(b.roll), d = z * dcos(b.pitch) + y * dsin(b.pitch), p = car.pos;
        const pos: [number, number, number] = [p[0] + dsin(b.yaw) * d + dcos(b.yaw) * x, p[1] + y * dcos(b.pitch) - z * dsin(b.pitch), p[2] + dcos(b.yaw) * d - dsin(b.yaw) * x];
        events.push({ type: 'trick', what: 'fire', size: back ? 1 : .8, pos });
        b.contacts.blast(pos, events);
        age = s[0] = 0; s[2]++; pending = next; next = 0;
      }
      // Each link goes as far as that side of the hull went, including the outside of a pivot turn.
      for (let i = 0; i < 4; i++) {
        const w = wheels[i], speed = ahead + (i & 1 ? .5 : -.5) * c.track * b.yawRate;
        if (b.grounded) w.spin += (speed / c.radius - w.spinRate) * dt;
      }
    },
    after(b) {
      // Keep both broad tracks under it even when one catches the end of a wall at full chat.
      if (Math.abs(b.roll) > .55) b.rollRate -= (b.roll * 36 + b.rollRate * 9) * b.dt;
    },
  };
}
