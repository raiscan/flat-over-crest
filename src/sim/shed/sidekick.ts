/** Three patches of rubber. The front one has a spring up each fork leg, the left rear one belongs to the chair. */
import { Hit, type SimEvent, type Trick, type VehicleState } from '../../contracts';
import { clamp, saturate } from '../../shared/mathx';
import { dcos } from '../../stage/dmath';
import type { Tuning, Changes } from '../tuning';
import type { Antics } from './index';

export const changes: Changes = {
  chassis: {
    feet: [.36,.36,-.84,.36], lead: .28, front: .4, mass: 390, cg: .55, belly: .17, yawInertia: 178, pitchInertia: 130, rollInertia: 110,
    spring: 14200, compression: 1040, rebound: 1350, antiRollFront: 0, antiRollRear: 1000, bumpRate: 52000, fastCompression: 3300, peakLoad: 15000, drag: .47, downforce: 0,
  },
  drive: {
    idle: 1000, launch: 3600, resume: 6100, shiftUp: 5900, shiftDown: 3500, shiftTime: .15, speeds: [20, 48, 76, 105, 138],
    torque: [38, 58, 72, 80, 82, 76, 62, 42], turboShare: 0, revRise: 14500, revFall: 10500, engineBrake: 18, blip: 4700,
    chain: true, rearShare: 1, centreLock: 0, axleLock: 0, inertia: .95, brake: 5200, frontBias: .62, handbrake: 3000,
  },
  tyres: { rearGrip: 1.08, traction: 1.13, loadSensitivity: .055 },
  steering: { rate: 4.6, lock: .49, speedScale: .005, ratio: 1 },
  driver: { cruise: 23, sprint: 14, braking: .56, preview: .39 },
};

function sound(car: VehicleState, events: SimEvent[], what: Trick, size = 1) {
  events.push({ type: 'trick', what, size, pos: [...car.pos] });
}

// On the tape: ready, how far out (positive over the chair), bounce in metres, and the push (negative at speed).
// A knock sends the two across one another, from 0 to -1 or back. Beyond either end is the bounce on that seat.
export function antics({ chassis: { mass, gravity, yawInertia, rollInertia, pitchInertia } }: Tuning): Antics {
  let down = false, asked = false, fast = false, up = false, swapped = false;
  let run = 0, jump = 0, rise = 0, swing = 0, swap = 0, last = 0, page = -1, touch = 0, approach = 0, strain = 0, pace = 0;
  return {
    reset(car) {
      car.shed = [1, 0, 0, 0];
      down = asked = fast = up = swapped = false;
      run = jump = rise = swing = swap = last = touch = approach = strain = pace = 0; page = -1;
    },
    hands(b, hands, events) {
      const { dt, car } = b, a = car.shed!;
      last = events.length;
      if (hands.aero && !down && a[0] === 1) asked = true;
      down = !!hands.aero;
      if (b.held) return;
      // One driven wheel gets nowhere in deep snow. At full throttle and no faster for a second, the passenger does not wait to be asked.
      const road = car.joker && b.stage.joker || b.stage.road, i = clamp(Math.round(car.s-road.s0),0,road.count-1);
      const keen = hands.throttle > .5 && !hands.brake && !hands.handbrake && car.gear > 0 && !car.airTime && !car.upsideDown && dcos(b.yaw-road.psi[i]) > .5;
      if (keen && car.speed < Math.min(2,pace+.5)) strain += dt; else { strain = 0; pace = car.speed; }
      if (strain > .9 && a[0] === 1) { asked = true; strain = 0; }
      if (asked && !swap && !car.airTime) {
        fast = car.speed > 9; run = dt; asked = false; a[0] = 0;
        sound(car, events, 'push', fast ? .5 : 1);
      }
      a[0] = Math.min(1, a[0]+dt/4);
      if (run) {
        run += dt;
        a[3] = (fast ? -1 : 1)*Math.min(1,run/(fast ? 1.2 : 1.9));
        if (a[0] > .6) { run = 0; a[3] = 0; }
      }
      const leaf = Math.max(0,Math.floor(car.s/96));
      if (leaf > page && page >= 0 && car.speed > 3) sound(car, events, 'page', .65);
      page = Math.max(page,leaf);
    },
    push(b, events) {
      const { car, dt, roll, pitch, grounded } = b, a = car.shed!;
      const out = run && Math.abs(a[3]) < 1 || swap;
      // The passenger catches up with the bend late. About 65 kg over the wheel or across the saddle.
      const want = grounded && !out ? clamp(-b.shove/(mass*6),-1,1) : 0;
      swing += ((want-a[1])*86-14*swing)*dt;
      a[1] = clamp(a[1]+swing*dt,-1,1);
      if (grounded) {
        b.lean += a[1]*65*gravity*.54;
        // Keep the slide, but take the spin out of it as the chair comes round ahead of the bike.
        if (b.ahead > 3) {
          const angle = b.aside/Math.max(8,b.ahead);
          b.turn -= yawInertia*clamp(14*(angle-clamp(angle,-.36,.36)),-7,7);
        }
        if (run && car.gear > 0) {
          // They keep running when the rider brakes, but know when to stop pushing.
          const free = saturate(1-8*Math.max(car.brake,car.handbrake));
          const effort = saturate((run-(fast ? .26 : .34))*14)*saturate(((fast ? .66 : 1.19)-run)*14);
          b.push += mass*effort*(fast ? 18 : 25)*saturate((45-b.ahead)/9)*free;
        }
      }
      // The near wheel can fly for a bend. The rider catches it before the bars can touch down.
      const lift = Math.max(0,-roll-.17), right = Math.max(0,roll-.075);
      b.lean += rollInertia*(lift*92-right*205-b.rollRate*(lift || right ? 9 : 1.8));
      b.nose -= pitchInertia*(b.pitchRate*1.3+85*(pitch-clamp(pitch,-.32,.32)));
      if (!up && roll < -.21 && !car.wheels[2].contact) { up = true; sound(car,events,'tip',.65); }
      if (up && car.wheels[2].contact) { up = false; rise = 2.3; sound(car,events,'right',.7); }
      if (!grounded && car.airTime <= dt) rise = 1.85;
      jump = Math.max(0,jump+rise*dt);
      rise = jump ? rise-dt*(grounded ? 14 : 6) : 0;
    },
    after(b, events) {
      const { car, dt } = b, a = car.shed!;
      let fall = car.upsideDown;
      if (touch > 0) touch -= dt;
      for (let i = last; i < events.length; i++) {
        const e = events[i];
        if (e.type === 'land' && e.speed > 2) rise = Math.min(3,.44*e.speed);
        if (e.type === 'impact' && (e.kind === Hit.Tree || e.kind === Hit.Rock || e.kind === Hit.Wall || e.kind === Hit.Barrier || e.kind === Hit.Building)) {
          if (e.speed > 9) fall = true;
          touch = b.tuning.crash.eventDelay; approach = Math.abs(car.speed);
        }
      }
      // Contacts reports the first tap. A glancing blow can hide a much harder one a few steps later.
      if (touch > 0 && approach > 9 && car.vel[0]*car.vel[0]+car.vel[2]*car.vel[2] < (approach-9)*(approach-9)) fall = true;
      if (fall && !swap) {
        // Even halfway through a running start the passenger now has to catch the bars.
        swap = dt; run = a[3] = 0; sound(car,events,'fall');
      }
      if (swap) {
        swap += dt;
        if (swap >= 1.35) {
          swapped = !swapped; swap = 0;
          b.remount = clamp(car.speed,6,14); sound(car,events,'mount');
        }
      }
      const h = swap ? -swap/1.35 : jump;
      a[2] = swapped ? -1-h : h;
    },
  };
}
