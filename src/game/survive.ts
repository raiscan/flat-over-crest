import { CAR_SPEC, type CarId, type Ground, type RivalFrame, type SimEvent, type StageData, type Vehicle, type VehicleState } from '../contracts.ts';
import { team } from '../gfx/monsters/rack.ts';
import { START } from '../shared/bullring.ts';
import { LEVELS } from '../shared/help.ts';
import { clamp, saturate, smoothstep, wrapPi } from '../shared/mathx.ts';
import { createVehicle } from '../sim/vehicle.ts';
import { datan2, dcos, dsin } from '../stage/dmath.ts';
import { neutral } from './input.ts';
import { copyCar, interpolateCar, vehicleState } from './pose.ts';
import { STEP } from './rules.ts';

export const BULL = { id: 'pogo', livery: { ...team('pogo', 'overbite'), body: 'overbite', number: 12, wrap: 'none' }, metal: 0 } as const;
const yaw = ({ quat: q }: VehicleState) => datan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));

/** The tread has to be over the car. Leave the mirrors and the corners of the bumpers out of it. */
export function wheelOn(truck: VehicleState, car: VehicleState, id: CarId) {
  const [width, height, length] = CAR_SPEC[id].size, a = yaw(car), sn = dsin(a), cs = dcos(a);
  for (const w of truck.wheels) {
    const y = w.py - car.pos[1];
    if (y < -.38 || y > height) continue;
    const x = w.px - car.pos[0], z = w.pz - car.pos[2];
    if (Math.abs(x * cs - z * sn) < width * .5 + .14 && Math.abs(z * cs + x * sn) < length * .5 - .18) return true;
  }
  return false;
}

const WIND = 1.25;
export class Bull {
  readonly truck: Vehicle;
  private before = vehicleState();
  private frame: RivalFrame = { ...BULL, car: vehicleState(), lights: { head: false, brake: false, reverse: false }, tyres: 'gravel', ringed: false, horn: false, hornKind: 'own', events: [], jumped: true };
  private hands = { ...neutral, rear: 0 };
  private events: SimEvent[] = [];
  private aim = 0;
  private hop = false;
  private stuck = 0;
  phase: 'paw' | 'go' | 'turn' = 'paw';
  time = 0;
  constructor(stage: StageData, ground: Ground, car: VehicleState) {
    const v = this.truck = createVehicle(stage, ground, BULL.id);
    v.setAids(LEVELS.medium);
    v.place(START + 3, -28, true, 0, datan2(3 - car.pos[0], -28 - car.pos[2]));
    v.setHeld(false); v.state.vel[1] = 0;
    for (let i = 0; i < 96; i++) v.step(STEP, neutral, this.events);
    v.setHeld(true); copyCar(this.before, v.state);
  }

  step(dt: number, car: VehicleState) {
    const { truck, hands } = this, c = truck.state, p = c.pos;
    const x = p[0] - car.pos[0], z = p[2] - car.pos[2], distance = Math.sqrt(x * x + z * z), face = yaw(c);
    copyCar(this.before, c);
    this.time += dt;
    hands.throttle = hands.steer = hands.brake = hands.rear = 0;
    if (this.phase === 'paw') {
      hands.throttle = .24 + .68 * this.time / WIND;
      if (this.time >= WIND) {
        // Lead once. A driver who changes their mind now should get away.
        this.aim = datan2(x - car.vel[0] * 1.1, z - car.vel[2] * 1.1);
        this.phase = 'go'; this.time = 0; this.hop = false; truck.setHeld(false);
      }
    } else if (this.phase === 'go') {
      hands.throttle = 1;
      hands.steer = clamp(wrapPi(face - this.aim) * 1.9 + c.angVel[1] * .4, -.21, .21);
      const ahead = x * dsin(face) + z * dcos(face);
      if (!this.hop && !c.airTime && ahead > 0 && ahead < 2.6 + c.speed * .48 && distance < 14) {
        c.vel[1] = 4.5; this.hop = true;
      }
      if ((this.time > 1 && ahead < -11) || this.time > 4.5) { this.phase = 'turn'; this.time = 0; }
    } else {
      const angle = wrapPi(face - datan2(x, z));
      hands.steer = clamp(angle * 1.55 + c.angVel[1] * .4, -1, 1);
      // Opposite lock at the back, to come round in the width of the bank.
      hands.rear = -hands.steer;
      hands.throttle = saturate((12 - c.speed) * .45);
      hands.brake = saturate((c.speed - 13) * .2);
      const onSand = p[1] < .31 && !c.airTime && !c.upsideDown;
      if (distance > 16 && distance < 42 && Math.abs(angle) < .23 && onSand) {
        hands.throttle = 0; hands.brake = 1;
        if (Math.abs(c.speed) < 2) { truck.setHeld(true); this.phase = 'paw'; this.time = 0; }
      }
    }
    // A tight turn on the back of a jump can leave the wheels in the air.
    const fallen = c.quat[0] * c.quat[0] + c.quat[2] * c.quat[2] > .29;
    this.stuck = this.phase === 'turn' && (fallen || c.speed < 1 && hands.throttle > .5) ? this.stuck + dt : 0;
    if (this.stuck > .72) {
      truck.place(p[0] + START, p[2], false, 5, datan2(x, z));
      this.stuck = 0;
    }
    this.events.length = 0;
    truck.step(dt, hands, this.events);
    if (this.phase === 'paw') {
      const turn = dt * (5 + 9 * this.stamp());
      c.wheels[2].spin += turn; c.wheels[3].spin += turn;
    }
  }

  get landing() {
    const c = this.truck.state;
    return this.phase === 'go' && this.time >= .88 && this.hop && (c.airTime > 0 || c.vel[1] > 1);
  }

  private stamp() {
    const beat = this.time * 2 / WIND % 1;
    return smoothstep(.05, .62, beat) * smoothstep(.99, .63, beat);
  }

  show(t: number) {
    const f = this.frame, c = f.car;
    interpolateCar(c, this.before, this.truck.state, t);
    f.lights.brake = c.brake > .1; f.lights.head = false;
    if (this.phase === 'paw') {
      // Stamp twice on the front springs. Keep the wheel centres on the sand while the nose dips.
      const press = this.stamp(), pitch = -.126 * press, sn = Math.sin(pitch / 2), cs = Math.cos(pitch / 2);
      const q = c.quat, [x, y, z, w] = q;
      q[0] = x * cs + w * sn; q[1] = y * cs + z * sn; q[2] = z * cs - y * sn; q[3] = w * cs - x * sn;
      f.lights.head = press > .58;
      c.pos[1] -= .15 * press;
      for (let i = 0; i < 4; i++) {
        const tyre = c.wheels[i];
        tyre.travel += (i < 2 ? .376 : -.076) * press;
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

export class Survive {
  readonly bull: Bull;
  private since = -1;
  flat = 0;
  constructor(stage: StageData, ground: Ground, readonly id: CarId, private player: Vehicle) {
    player.place(START - 16, -13);
    this.bull = new Bull(stage, ground, player.state);
  }

  step(dt: number) {
    const { bull, player } = this, truck = bull.truck.state;
    bull.step(dt, player.state);
    if (this.since < 0) {
      // Keep the normal shove at the door. Only while the truck is hopping can a tyre land on the car.
      player.meet(bull.landing ? null : truck, BULL.id);
      if (bull.landing && wheelOn(truck, player.state, this.id)) {
        this.since = 0; player.setHeld(true);
      }
      return;
    }
    this.since += dt;
    const s = this.since;
    this.flat = smoothstep(0, .12, s) * smoothstep(1.28, 1.14, s);
    if (s >= 1.28) { this.since = -1; player.setHeld(false); player.state.vel[1] = 3.1; }
  }
  get squashed() { return this.since >= 0; }
}
