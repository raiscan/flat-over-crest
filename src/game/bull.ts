/** A charge has a long warning, one choice of line and a very poor turning circle. */
import { CAR_SPEC, type Ground, type RivalFrame, type SimEvent, type StageData, type Vehicle, type VehicleState } from '../contracts.ts';
import { team } from '../gfx/monsters/rack.ts';
import { EAST, SOUTH, START } from '../shared/bullring.ts';
import { LEVELS } from '../shared/help.ts';
import { clamp, saturate, smoothstep, wrapPi } from '../shared/mathx.ts';
import type { Monster } from '../shared/monsters.ts';
import { createVehicle } from '../sim/vehicle.ts';
import { datan2, dcos, dsin } from '../stage/dmath.ts';
import { neutral } from './input.ts';
import { copyCar, interpolateCar, vehicleState } from './pose.ts';
import { STEP } from './rules.ts';

const paint = (id: Monster, body: string, number: number) => ({ id, livery: { ...team(id, body), body, number, wrap: 'none' }, metal: 0 } as const);
export const BULLS = [paint('pogo', 'overbite', 12), paint('sixpence', 'crocula', 8), paint('pogo', 'numbernine', 9), paint('stilts', 'wobbly', 26), paint('stilts', 'hometime', 19)];
const STARTS = [[3, -28], [-36, 10], [24, -13], [11, 31], [-38, -20]];
export const yaw = ({ quat: q }: VehicleState) => datan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));

export class Bull {
  readonly truck: Vehicle;
  readonly frame: RivalFrame;
  private before = vehicleState();
  private hands = { ...neutral, rear: 0 };
  private spin = { turn: 0 };
  private events: SimEvent[] = [];
  private aim = 0;
  private push = 0;
  private hop = false;
  private stuck = 0;
  private wind = 0;
  private rim = 0;
  private line = 0;
  private closest = Infinity;
  private rose = false;
  private dodging = false;
  phase: 'wait' | 'paw' | 'go' | 'turn' = 'wait';
  time = 0; launches = 0;
  constructor(stage: StageData, ground: Ground, car: VehicleState, readonly seat: number) {
    const look = BULLS[seat];
    this.frame = { ...look, car: vehicleState(), lights: { head: false, brake: false, reverse: false }, tyres: 'gravel', ringed: false, horn: false, hornKind: 'own', events: [], jumped: true };
    const v = this.truck = createVehicle(stage, ground, look.id, undefined, false, this.spin);
    v.setAids(LEVELS.medium);
    const [x, z] = STARTS[seat];
    v.place(START + x, z, true, 0, datan2(x - car.pos[0], z - car.pos[2]));
    // Settle the long springs before the first picture.
    v.setHeld(false); v.state.vel[1] = 0;
    for (let i = 0; i < 96; i++) v.step(STEP, neutral, this.events);
    v.setHeld(true); copyCar(this.before, v.state);
  }

  get busy() { return this.phase === 'paw' || this.phase === 'go'; }
  paw(help: number) {
    this.phase = 'paw'; this.time = 0; this.wind = .87 + help * .19;
    this.closest = Infinity; this.hop = this.rose = this.dodging = false;
  }
  miss() {
    this.phase = 'turn'; this.time = 0; this.truck.setHeld(false);
  }

  /** Estimate the meeting point. At the boards, drive round the ellipse, not through the seats. */
  private pick(car: VehicleState, distance: number, help: number) {
    const [px,,pz] = this.truck.state.pos, [x,,z] = car.pos, [vx,,vz] = car.vel;
    const u = x / EAST, v = z / SOUTH, r = Math.sqrt(u*u + v*v), around = u * vz / SOUTH - v * vx / EAST;
    // On the far side even a slow start gives away which way the car is going round.
    const far = distance > EAST;
    const bank = r > .84 && Math.abs(around) > (far ? .045 : .09) && Math.abs(u * vx / EAST + v * vz / SOUTH) < .085;
    const charging = this.phase === 'go', speed = charging ? clamp(this.truck.state.speed, 0, 30) : 0;
    if (!charging) {
      this.rim = bank ? around / (r*r) : 0;
      if (bank && far && Math.abs(this.rim) < .165) this.rim = this.rim > 0 ? .165 : -.165;
      // A gentle first run with help. Take a longer run-up in a lower gear for a car across the ring.
      const first = !this.launches && help >= 2;
      this.push = (first ? 0 : 6.6 - help * .84) + 7 * saturate((distance - 25) / 20);
    } else if (!bank || around * this.rim <= 0) { this.rim = 0; return this.aim; }
    const lead = .99 - help * .089, accel = 6.21 + this.push;
    let dx = px - x, dz = pz - z;
    for (let i = 0; i < 5; i++) {
      const top = speed * speed + 2 * distance * accel;
      const t = top > 900 ? (distance + (30 - speed) ** 2 / (2 * accel)) / 30 : (Math.sqrt(top) - speed) / accel;
      if (bank) {
        const a = datan2(v, u) + t * (.45 * this.rim + .55 * around / (r*r)) * 1.04;
        dx = px - EAST * r * dcos(a); dz = pz - SOUTH * r * dsin(a);
      } else {
        const tx = x + vx * t * lead, tz = z + vz * t * lead, a = tx / EAST, b = tz / SOUTH, scale = Math.max(1, Math.sqrt(a*a + b*b));
        dx = px - tx / scale; dz = pz - tz / scale;
      }
      distance = Math.sqrt(dx*dx + dz*dz);
    }
    // Aim a front wheel just off the centre of the roof.
    return datan2(dx, dz) + (this.seat % 2 ? -1 : 1) * .59 / Math.max(6, distance);
  }

  step(dt: number, car: VehicleState, help: number) {
    const { truck, hands, spin } = this, c = truck.state, p = c.pos;
    const x = p[0] - car.pos[0], z = p[2] - car.pos[2], distance = Math.sqrt(x*x + z*z), face = yaw(c);
    copyCar(this.before, c);
    this.time += dt;
    hands.throttle = hands.steer = hands.brake = hands.rear = spin.turn = 0;
    let dodged = false;
    if (this.phase === 'paw') {
      // Wheelspin at the back swivels the nose. Pick one line during the warning.
      this.aim = this.pick(car, distance, help);
      spin.turn = clamp(wrapPi(this.aim - face) * 9, -2.45, 2.45);
      hands.throttle = .24 + .68 * this.time / this.wind;
      if (this.time + 1e-9 >= this.wind) {
        // A car already under our nose gets the right of way. Even one coming straight at us
        // needs a run-up before there can be a squash. The next attempt starts with a fresh warning.
        const vx = car.vel[0], vz = car.vel[2], t = clamp((x * vx + z * vz) / (vx * vx + vz * vz || 1), 0, .95);
        const dx = x - vx * t, dz = z - vz * t;
        if (dx * dx + dz * dz < 121) this.miss();
        else {
          this.line = this.aim; this.phase = 'go'; this.time = 0; this.launches++; truck.setHeld(false);
        }
      }
    } else if (this.phase === 'go') {
      const lock = .32 - help * .06, sn = dsin(face), cs = dcos(face);
      hands.throttle = 1;
      // A steady circuit allows a small correction early on. Changing course or drawing near commits the line.
      if (this.rim && distance > Math.max(14, c.speed * 1.06)) {
        const aim = this.pick(car, distance, help);
        this.aim = this.line + clamp(wrapPi(aim - this.line), -.22, .22);
      } else this.rim = 0;
      spin.turn = clamp(wrapPi(this.aim - face) * 2, -lock, lock);
      hands.steer = -spin.turn * .62;
      const ahead = x * sn + z * cs, closing = c.speed + car.vel[0] * sn + car.vel[2] * cs;
      if (!c.airTime && c.speed < 30) {
        c.vel[0] -= sn * this.push * dt; c.vel[2] -= cs * this.push * dt;
      }
      if (!this.hop && !c.airTime && this.time > .51 && ahead > 0 && ahead < 2.6 + Math.max(6, closing) * .45 && Math.abs(x * cs - z * sn) < 10) {
        c.vel[1] = 4.5; this.hop = true;
      }
      this.closest = Math.min(distance, this.closest);
      if (distance < 13 && Math.abs(car.speed) > 2) this.dodging = true;
      if (this.dodging && !this.rose && this.closest < 8.6 && distance > this.closest + 1 && distance > 5) dodged = this.rose = true;
      const past = ahead < -8 || ahead < distance * .5 && distance > this.closest + 9;
      const banked = p[1] > 1.35 && c.speed < 6 && !this.hop;
      // Allow a long run just enough time to land before turning back.
      const late = this.time > 4.84 && (!c.airTime || distance > 15 || this.time > 5.6);
      if (this.time > .95 && (past || banked) || late) this.miss();
    } else if (this.phase === 'turn') {
      // Run clear of the car before turning back. Pointing straight at it here would push it round in circles.
      const near = distance < (this.time > 2.4 ? 11 : 15);
      const stop = !near && distance < 75 && p[1] < .31 && !c.airTime && !c.upsideDown;
      let goal = this.pick(car, distance, help);
      if (near) {
        const u = p[0] / EAST, v = p[2] / SOUTH;
        goal = this.time < .83 && c.speed > 6 ? face : u*u + v*v > .73 ? datan2(u, v) : datan2(-x, -z);
      }
      const angle = wrapPi(goal - face);
      spin.turn = clamp(angle * 3.5, -2.8, 2.8);
      hands.steer = clamp(-angle * 1.55 + c.angVel[1] * .4, -1, 1);
      hands.rear = -hands.steer;
      if (stop) {
        hands.brake = 1;
        const slow = Math.max(0, 1 - dt * 3.7);
        c.vel[0] *= slow; c.vel[2] *= slow;
        if ((Math.abs(angle) < 1.55 || this.time > 2.1) && Math.abs(c.speed) < 5) { truck.setHeld(true); this.phase = 'wait'; this.time = 0; }
      } else {
        hands.throttle = saturate((21 - c.speed) * .35);
        hands.brake = saturate((c.speed - 23) * .2);
      }
    } else {
      spin.turn = clamp(wrapPi(datan2(x, z) - face) * 3, -1.4, 1.4);
    }
    const fallen = c.quat[0] * c.quat[0] + c.quat[2] * c.quat[2] > .29;
    this.stuck = this.phase === 'turn' && (fallen || c.speed < 1 && hands.throttle > .5) ? this.stuck + dt : 0;
    if (this.stuck > .72) {
      truck.place(p[0] + START, p[2], false, 5, datan2(x, z));
      this.stuck = 0;
    }
    this.events.length = 0;
    truck.step(dt, hands, this.events);
    for (const e of this.events) if (e.type === 'impact' && e.car !== undefined && this.phase === 'go') this.miss();
    if (this.phase === 'paw') {
      const turn = dt * (5 + 9 * this.stamp);
      c.wheels[2].spin += turn; c.wheels[3].spin += turn;
    }
    return dodged;
  }

  get landing() {
    const c = this.truck.state;
    return this.phase === 'go' && this.time >= .88 && (c.airTime > .04 || this.hop && (c.airTime > 0 || c.vel[1] > 1));
  }

  get stamp() {
    if (this.phase !== 'paw') return 0;
    const beat = this.time * 2 / this.wind % 1;
    return smoothstep(.05, .62, beat) * smoothstep(.99, .63, beat);
  }

  show(t: number) {
    const f = this.frame, c = f.car;
    interpolateCar(c, this.before, this.truck.state, t);
    f.lights.brake = c.brake > .1; f.lights.head = false;
    f.huge = this.phase === 'paw' ? 1.7 : undefined;
    if (this.phase === 'paw') {
      // Keep the wheel centres on the sand while the nose dips.
      const press = this.stamp, pitch = -.45 * press / CAR_SPEC[f.id].wheelbase, sn = Math.sin(pitch / 2), cs = Math.cos(pitch / 2);
      const q = c.quat, [x, y, z, w] = q;
      q[0] = x * cs + w * sn; q[1] = y * cs + z * sn; q[2] = z * cs - y * sn; q[3] = w * cs - x * sn;
      f.lights.head = press > .58;
      c.pos[1] -= .15 * press;
      for (let i = 0; i < 4; i++) {
        const tyre = c.wheels[i];
        tyre.travel += (i < 2 ? .375 : -.075) * press;
        if (i > 1) {
          tyre.spinRate = 5 + 9 * press;
          tyre.slipLong = tyre.spinRate * CAR_SPEC[f.id].radius;
          tyre.slipLat = (i === 2 ? -3 : 3) * press;
        }
      }
    }
    f.jumped = this.phase === 'paw' && this.time === 0;
    return f;
  }
}
