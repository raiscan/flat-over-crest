/** The motor chases the rider's weight. Use a long enough fore and aft sample to feel a step before the tyre climbs it. */
import { Hit, type SimEvent, type Trick, type VehicleState } from '../../contracts';
import { clamp, lerp, saturate, wrapPi } from '../../shared/mathx';
import { datan, dcos, dsin } from '../../stage/dmath';
import type { Changes, Tuning } from '../tuning';
import type { Antics } from './index';

export const changes: Changes = {
  chassis: {
    feet: [0, 0, 0, 0], mass: 158, front: .5, cg: .39, belly: .165, yawInertia: 46, pitchInertia: 76, rollInertia: 47,
    spring: 6600, compression: 525, rebound: 640, droop: .064, bump: .107, antiRollFront: 0, antiRollRear: 0,
    bumpRate: 34000, fastCompression: 1350, peakLoad: 6900, drag: .54, downforce: 0, probeRoof: .21, maxYawRate: 2.35,
  },
  drive: {
    idle: 0, launch: 0, resume: 9200, shiftUp: 9400, shiftDown: 0, shiftTime: 0, speeds: [14, 30, 43, 56, 69, 82, 96],
    torque: [41, 41, 41, 41, 40, 36, 31, 27, 23, 21, 18], turboShare: 0, engineBrake: 0, rearShare: .5,
    centreLock: .7, axleLock: 0, inertia: .084, brake: 1900, frontBias: .5, handbrake: 1100,
  },
  electric: { coast: 107, charge: 351, chargePower: 5800, fade: .7, ease: .21, quick: 32, eager: .53, governed: true },
  steering: { rate: 3.1, lock: .49, speedScale: .0078, ratio: 1, liftStart: 13, liftFull: 25, hold: 4 },
  tyres: { traction: 1.19, rearGrip: 1.08, frontGrip: 1.05, depth: .37, wide: 1.14, loadSensitivity: .07, rearHandGrip: .52, maxSpin: 249 },
  driver: { preview: .4, braking: .59, maintenance: .25, response: .66 },
};

function say(events: SimEvent[], what: Trick, car: VehicleState, size = 1) {
  events.push({ type: 'trick', what, pos: [...car.pos], size: saturate(size) });
}

// On the tape: ready, number of falls (including this fraction of one), wings out, landing recoil (negative when he catches the visor).
const BACK = 1.4;
export function antics({ chassis: c }: Tuning): Antics {
  const { mass, yawInertia, pitchInertia, rollInertia, gravity } = c;
  let held = false, asked = false, flying = false, glide = false;
  let resting = 0, wings = 0, falls = 0, down = 0, safe = 0, air = 0, stuck = 0, from = 0, hard = 0;
  return {
    reset(car) {
      held = asked = flying = glide = false; resting = wings = falls = down = safe = air = stuck = hard = 0;
      car.shed = [1, 0, 0, 0];
    },
    hands(b, hands, events) {
      from = events.length;
      if (hands.aero && !held) asked = true;
      held = !!hands.aero;
      // Letting go on a self-balancing board means standing upright. With braking help, ease back
      // to a walking pace instead of coasting the length of a field. A touch on either edge cancels it.
      const idle = !hands.throttle && !hands.brake && !hands.handbrake && Math.abs(hands.steer) < .055 && !held;
      resting = idle ? Math.min(1, resting + b.dt) : 0;
      if (resting > .25 && (b.aids?.brakes ?? 0) >= 3 && !b.car.airTime) {
        hands.brake = .81 * saturate((resting - .25) * 3.5) * saturate((b.car.speed - 1) / 3);
      }
      if (down) hands.steer = hands.throttle = hands.brake = hands.handbrake = 0;
    },
    push(b, events) {
      const { car, dt, ahead, aside, pitch, roll, grounded, yawRate } = b, s = car.shed!;
      const road = car.joker && b.stage.joker || b.stage.road, i = clamp(Math.round(car.s - road.s0), 0, road.count - 1);
      const grade = datan(road.grade[i] * dcos(b.yaw - road.psi[i])), speed = Math.abs(ahead);
      const steer = car.wheels[0].steer, help = (b.aids?.slides ?? 2) * .25;
      s[0] = Math.min(1, s[0] + dt / 3); s[3] -= clamp(s[3], -dt * 2, dt * 2);
      safe = Math.max(0, safe - dt); air = car.airTime;
      if (down) {
        b.push = -mass * ahead * 3; b.shove = -mass * aside * 3; b.turn = -yawInertia * yawRate * 7;
        b.lean = rollInertia * (-92 * roll - 15 * b.rollRate);
        b.nose = pitchInertia * (135 * (grade - pitch - .29 * saturate((BACK - down - .2) * 4)) - 18 * b.pitchRate);
        return;
      }
      if (asked && s[0] === 1 && !flying) {
        // Add the hop to the upward speed of the road. Keep a crest's contribution, even if the tyre has just left it.
        const rise = grounded ? clamp(ahead * dsin(grade), -3, 4) : clamp(car.vel[1], -1, 5);
        b.lift = mass * (4.55 + rise - car.vel[1]) / dt;
        flying = true; glide = held; asked = false; s[0] = s[3] = 0; say(events, 'fly', car);
      }
      glide &&= held && s[0] < .5;
      // Fold the wings on the descent but keep the passenger crouched on the shoulders until the tyre touches.
      const flapping = glide || flying && s[0] < .15;
      wings = saturate(wings + dt * (flapping ? 5 : -4));
      s[2] = flapping ? wings : Math.max(flying ? .39 : 0, s[2] - dt * 4);
      const tilt = (car.brake * .11 - car.throttle * .072) * saturate(1 - speed / 28) + .083 * saturate((ahead - 21) / 5);
      b.nose = pitchInertia * (115 * (grade + (grounded ? tilt : .055 * wings) - pitch) - 18 * b.pitchRate);
      const arena = b.stage.spec.arena, lane = (b.aids?.lane ?? 0) * .25, look = Math.min(i + Math.round(speed * .46), road.count - 1);
      const line = arena ? 0 : wrapPi(road.psi[look] - b.yaw) + clamp(car.d * .103, -.74, .74);
      let carve = datan(yawRate * ahead / gravity);
      if (grounded) {
        // The brake lets go at walking speed, or it would ask for reverse. From there the motor brings the board to rest,
        // uphill and down, also when it has begun to roll backwards, and holds it there until a control is touched.
        if (resting > .25 && (b.aids?.brakes ?? 0) >= 3) {
          b.push = lerp(b.push, mass * clamp(-10 * ahead, -3, 3), saturate(2 - ahead));
          if (speed < .4 && Math.abs(aside) < .4) b.shove = -mass * aside * 10;
        }
        const slip = datan(aside / Math.max(4, speed)), settle = Math.abs(s[3]) * saturate(help * 1.25);
        // Catch a sideways touchdown while their knees are still bent. Keep the board pointing down the road.
        if (settle) {
          b.shove -= mass * settle * clamp(aside * 7, -18, 18);
          if (!arena) b.turn += yawInertia * settle * clamp(19 * wrapPi(road.psi[i] - b.yaw) + 2.1 * car.d, -4, 4);
        }
        b.turn -= yawInertia * ((14 + 31 * help) * (1 - settle) * (slip - clamp(slip, -.1, .1)) + 2.7 * yawRate);
        // Beyond the crown, help a rider who is already steering back. Only lane help can do it hands off.
        const rescue = arena ? 0 : Math.max(lane, saturate(steer * car.d * 5) * saturate((b.aids?.turning ?? 0) - 2));
        const edge = rescue * saturate((Math.abs(car.d) - 1.18) * .5) * saturate(ahead * .25);
        if (edge) {
          const guide = clamp(line * 2.5, -1.36, 1.36);
          b.turn += yawInertia * edge * 5.5 * (guide - yawRate);
          b.shove -= mass * edge * clamp(guide * ahead + 2.5 * aside, -7, 7);
        }
      } else {
        if (glide) b.lift += mass * gravity * (2 / 3);
        // A little control on the way down. With jump help, look through the bend rather than straight across the next field.
        const assist = (b.aids?.jumps ?? 2) * .25;
        // A ten-metre hairpin at 40 km/h needs 1.1 rad/s and 12 m/s² all the way to touchdown.
        const rudder = Math.max(wings, flying ? saturate(assist * 4 / 3) : lane);
        const rate = .91 + .58 * assist, grip = 4 + 18 * assist;
        const turn = clamp(steer * ahead * (.27 - .19 * assist) + line * assist * 2.8, -rate, rate) * rudder;
        b.turn = yawInertia * (6 * turn - 5.2 * yawRate);
        b.shove -= mass * rudder * clamp(turn * ahead + 3.5 * aside, -grip, grip);
        carve *= .44;
      }
      b.lean = rollInertia * (clamp(105 * (clamp(carve, -.57, .57) - roll), -37, 37) - 16 * b.rollRate);
      stuck = !arena && car.throttle > .5 && ahead < .7 && car.gear > 0 && Math.abs(car.d) > 2 ? stuck + dt : 0;
    },
    after(b, events) {
      const { car, dt } = b, s = car.shed!, help = (b.aids?.slides ?? 2) * .25;
      if (down) {
        car.airTime = 0; down += dt;
        if (down >= BACK) { down = 0; s[1] = ++falls; b.remount = 6; safe = 1.5; say(events, 'mount', car); }
        else s[1] = falls + down / BACK;
        return;
      }
      let hit = 0, jar = 0;
      for (let i = from; i < events.length; i++) {
        const e = events[i];
        if (e.type === 'land') jar = e.speed;
        if (e.type === 'impact' && (e.kind === Hit.Tree || e.kind === Hit.Rock || e.kind === Hit.Wall || e.kind === Hit.Barrier || e.kind === Hit.Building || e.car !== undefined)) hit = Math.max(hit, e.speed);
      }
      const landed = air > .08 && !car.airTime;
      if (!safe && (hit > 7 + 7 * help || stuck > 1.1 || landed && Math.abs(b.aside) > 4 + 10 * help)) {
        down = dt; s[1] = falls + dt / BACK; wings = s[2] = s[3] = stuck = 0; flying = glide = false;
        say(events, 'fall', car, Math.max(.5, hit / 16));
      } else if (landed) {
        s[3] = jar > 4.3 && ++hard % 3 === 1 ? -1 : clamp(air * 1.7, .24, 1);
        if (flying) {
          if (Math.abs(b.aside) < 3 + help * 7 && Math.abs(b.roll) < .49) {
            car.vel[0] -= 2.2 * dsin(b.yaw); car.vel[2] -= 2.2 * dcos(b.yaw);
          }
          say(events, 'grunt', car, .55 + jar * .056); flying = glide = false;
        }
      }
    },
  };
}
