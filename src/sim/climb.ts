/** The tyres of a hill bike work along the slope. The wheelbase, not a metre of road in the middle of the hill, says how steep it is. */
import { Surface, type Aids, type Controls, type Ground, type GroundHit, type SimEvent, type StageData, type Vehicle, type VehicleState } from '../contracts.ts';
import { FRAME, LID, type Bike } from '../shared/bikes.ts';
import { hillById, room, rut, shelf, summit, type Hill } from '../shared/climb.ts';
import { PLANKS } from '../shared/ascent.ts';
import { LEVELS } from '../shared/help.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { vehicleState } from '../shared/pose.ts';
import { datan, dcos, dsin } from '../stage/dmath.ts';
import { CheeseRun } from './cheese.ts';
import { Downhill } from './downhill.ts';
import { Powertrain } from './powertrain.ts';
import { MACHINES } from './shed/index.ts';
import { crank } from './shed/secondwind.ts';
import type { Lean } from './shed/lean.ts';
import { tuningFor, type Tuning } from './tuning.ts';

const HZ = 120, dt = 1 / HZ;
/** Radians a second. On the planks the front comes up slowly enough to see it. There's half a second to let go. */
const REAR = .75;
/** How far to let the throttle close (it follows the hand by about a tenth of a second) before the front drops again. Half way will do. */
const EASED = .6;
/** Seconds before the planks to ask for it. Whoever lets go a whole second early runs out of puff on the face. */
const WARN = .4;
/** Seconds of sliding or waving at the crowd after the mark. */
export const RUN_OUT = 6;
export type End = 'top' | 'back' | 'stuck' | 'out' | 'rock' | 'cheese' | 'home';

/** The team puts a big sprocket on the back. The road bikes already have enough torque to spin a knobbly tyre. */
function forHill(id: Bike, t: Tuning, steam: number) {
  const d = t.drive;
  const reduction = id === 'kettle' ? steam : clamp(Math.max(...d.torque) * d.limit * .377 * d.efficiency / (d.speeds[1] * t.chassis.mass * 11.7), .54, .95);
  return { ...t, chassis: { ...t.chassis, hz: HZ }, drive: { ...d, speeds: d.speeds.map(k => k * reduction) } };
}

/** What reaches the ground, in m/s². The rider need not have an engine, gears or even a throttle. */
export interface HillDrive {
  automatic: boolean;
  brake: number;
  /** Push on the frame, independent of the grip of the tyre. */ wind?: number;
  reset(car: VehicleState): void;
  starts(hands: Controls): boolean;
  pull(car: VehicleState, hands: Controls, shift: number, cut: number, events: SimEvent[], spin: number): number;
  release(car: VehicleState): void;
}

/** The low gear on the hill lets the rider keep pushing as the bike slows. */
class Pedals implements HillDrive {
  constructor(private readonly gear = 1) {}
  private readonly feet = crank(true);
  automatic = true;
  brake = 0;
  wind = 0;
  reset(car: VehicleState) {
    this.brake = this.wind = car.gear = car.rpm = 0; this.feet.reset(car);
  }
  starts(hands: Controls) { return !hands.handbrake && (hands.throttle > .08) !== (hands.brake > .08); }
  pull(car: VehicleState, hands: Controls, shift: number, cut: number, events: SimEvent[], spin: number) {
    const feet = this.feet;
    feet.press(car, hands, dt, spin, false, events);
    car.handbrake = 0; car.brake = feet.brake; this.brake = car.brake * 12;
    car.throttle = feet.power * (1 - cut);
    // The easy rider uses a lower gear. At full help that gives nearly the same pull, but less air.
    // On the hill a baffle takes half the kick out of a full blast. It can still lift the front wheel.
    this.wind = .5 * feet.blow(car, dt, car.speed);
    return car.throttle * (feet.easy ? 10 : 7.25) * this.gear * saturate((20 - car.speed * this.gear) / 6);
  }
  release(car: VehicleState) { car.throttle = this.wind = this.brake = 0; }
}

class Motor extends Powertrain implements HillDrive {
  brake = 0;
  constructor(private t: Tuning) { super(t); }
  override reset(car?: VehicleState) {
    super.reset(); this.brake = 0;
    if (car) { car.gear = 1; car.rpm = this.t.drive.idle; }
  }
  starts(hands: Controls) { return hands.throttle >= .04; }
  pull(car: VehicleState, hands: Controls, shift: number, cut: number, events: SimEvent[]) {
    this.update(car, false, hands.throttle, hands.brake, shift, cut, events);
    const { drive: d, chassis: c } = this.t;
    this.brake = (d.brake * car.brake + d.handbrake * car.handbrake) / c.mass;
    return (this.torque(2, car.handbrake) + this.torque(3, car.handbrake)) / (c.mass * c.radius);
  }
  release(car: VehicleState) {
    car.shifting = car.limiter = false; car.throttle = 0; car.rpm = Math.max(this.t.drive.idle, car.rpm - dt * this.t.drive.revFall);
  }
}

export class HillBike implements Vehicle {
  readonly state = vehicleState();
  readonly hill: Hill;
  readonly cheese?: CheeseRun;
  down?: Downhill;
  readonly mass: number;
  readonly tuning: Tuning;
  private readonly drive: HillDrive;
  private readonly downhillDrive: HillDrive;
  private readonly lean: Lean;
  private readonly tyre: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0, wet: 0, surface: Surface.Rock };
  private aids: Aids = LEVELS.medium;
  private held = false;
  private accumulator = 0;
  private request = 0;
  /** position of the driven tyre */
  private x = 0;
  private s = 0;
  private yaw = 0;
  private aimed = 0;
  private roll = 0;
  private pitch = 0;
  private readonly rates = new Float64Array(2);
  private lift = 0;
  private tip = 0;
  private spin = 0;
  private pull = 0;
  private lost = 0;
  private bounce = 0;
  /** The planks have thrown the front wheel up and the throttle is still open. */
  rearing = false;
  /** They have thrown it up, and it has not been down since. */
  tipped = false;
  /** Where the rear tyre meets them. */
  private readonly planks: number;
  private rise = 0;
  private side = 1;
  started = false;
  end: End | null = null;
  height = 0;
  markX = 0;
  markS = 0;
  time = 0;
  after = 0;
  private ticks = 0;

  constructor(readonly stage: StageData, private readonly ground: Ground, readonly id: Bike, tuning = tuningFor(id), drive?: HillDrive) {
    this.hill = hillById(stage.spec.id)!; this.planks = PLANKS[this.hill.hill] - .2;
    if (this.hill.hill === 'cheese') this.cheese = new CheeseRun(this.hill, ground);
    if (!drive && id === 'secondwind') drive = new Pedals(this.hill.hill === 'rock' ? 1.1 : 1);
    const steam = this.hill.hill === 'rock' ? .24 : this.hill.hill === 'sand' ? .43 : .29;
    this.tuning = drive ? tuning : forHill(id, tuning, steam);
    this.mass = this.tuning.chassis.mass;
    this.lean = MACHINES[id].lean!(this.tuning);
    this.drive = drive ?? new Motor(this.tuning);
    // The steam bike needs its low sprocket to get going again after the lift. Change back for the race down.
    this.downhillDrive = !drive && this.cheese && id === 'kettle' ? new Motor(forHill(id, tuning, .43)) : this.drive;
    this.place(0);
  }

  /** Outside Hard Cheese the planks are only a bump with full help, where the rider leans on the bars, and on the steam bike. That hasn't the
   * pull to lift its front wheel. */
  private get bucks() { return !!this.cheese || this.aids.lane < 4 && this.id !== 'kettle'; }
  /** Time to let go: the planks are just ahead, or have lifted the front wheel, and the throttle is still open. */
  get ease() {
    const left = this.planks - this.s;
    return this.started && !this.end && !this.down && this.bucks && this.pull >= EASED && (this.rearing || left > 0 && left < Math.max(1.5, this.state.speed * WARN));
  }
  setAids(aids: Aids | null) { this.aids = aids ?? LEVELS.medium; }
  setAutoGears(auto: boolean) { this.drive.automatic = this.downhillDrive.automatic = auto; }
  setHeld(held: boolean) { this.held = held; }
  turnOff() {}
  meet() {} // one rider at a time

  place(s: number, x = 0, again = true, fast = 0) {
    const car = this.state, { chassis: b } = this.tuning;
    car.shed = [1, 0, 0, 0]; car.shifting = car.limiter = false;
    car.throttle = car.brake = car.handbrake = car.airTime = car.boost = car.handwheel = 0;
    car.vel.fill(0); car.angVel.fill(0); this.rates.fill(0);
    for (const w of car.wheels) { w.steer = w.travel = w.spin = w.spinRate = w.slipLat = w.slipLong = 0; }
    this.end = null; this.started = fast > 0 || s > 0; car.speed = fast;
    this.ticks = this.request = this.accumulator = this.time = this.after = this.lost = this.bounce = this.rise = this.lift = this.tip = this.yaw = this.aimed = this.roll = this.spin = this.pull = 0;
    this.markS = this.markX = this.height = 0; this.rearing = this.tipped = false;
    this.down = undefined; this.cheese?.reset(0);
    this.drive.reset(car);
    this.x = x; this.s = s - b.wheelbase / 2;
    this.pitch = 0; this.pitch = this.slope();
    this.publish();
  }

  descend() {
    if (!this.cheese) return;
    if (this.downhillDrive !== this.drive) this.downhillDrive.reset(this.state);
    this.down = new Downhill(this, this.ground, this.downhillDrive, this.lean);
    this.pointDown(this.down);
  }

  private pointDown(d: Downhill) {
    this.x = d.x; this.s = d.s; this.yaw = d.yaw; this.roll = d.roll; this.pitch = d.pitch; this.bounce = d.bounce;
    this.springs(this.bounce ? 0 : this.tuning.chassis.gravity * dcos(this.pitch), -this.downhillDrive.brake);
    this.publish();
    if (d.locked || d.fallen) {
      const skid = d.fallen ? 1 : d.locked;
      for (const w of this.state.wheels) {
        w.spin -= w.spinRate * skid * dt;
        w.spinRate *= 1 - skid;
        w.slipLong = this.state.speed * skid;
      }
    }
  }

  step(seconds: number, controls: Controls, events: SimEvent[]) {
    if (controls.shiftUp || controls.shiftDown) this.request = Number(controls.shiftUp) - Number(controls.shiftDown);
    this.accumulator += seconds * HZ;
    while (this.accumulator >= 1 - 1e-10) { this.tick(controls, events); this.accumulator--; }
  }

  /** Project the wheelbase onto the ground, then take the chord between the two contact patches. */
  private slope() {
    const { ground, x, s, yaw } = this, base = this.tuning.chassis.wheelbase, y = ground.height(x, -s);
    const reach = base * Math.max(.35, dcos(this.pitch - this.lift));
    return datan((ground.height(x - reach * dsin(yaw), -s - reach * dcos(yaw)) - y) / reach);
  }

  private finish(end: End, events: SimEvent[]) {
    this.end = end;
    if (this.id === 'secondwind') {
      // Mark this very picture: the next two numbers are about to change hands.
      this.drive.release(this.state);
      this.state.shed![1] = end === 'top' ? -dt : dt;
    }
    if (end === 'top') this.height = this.hill.rise;
    else {
      const car = this.state;
      events.push({ type: 'trick', what: 'fall', pos: [...car.pos], size: end === 'back' ? 1 : .6 });
      // The last three numbers travel on the tape. Time after the fall (negative for a win), then the fixed point the rider left.
      car.shed![2] = car.pos[0]; car.shed![3] = car.pos[2];
      if (this.id === 'margherita') {
        // The rider sits down just short of lunch. The event gives the film the same landing spot.
        const z = car.pos[2] + 2.57, x = this.hill.hill === 'rock' ? shelf(-z) : car.pos[0] - .37;
        car.shed![0] = 0;
        events.push({ type: 'trick', what: 'pizza', pos: [x, this.ground.height(x, z) + .045, z], size: .65 });
      }
      // The rider gets off on the left. Tip right, unless a bank or a boulder sends it the other way.
      const dx = .72 * dcos(this.yaw), dz = -.72 * dsin(this.yaw);
      const bank = this.ground.height(this.x + dx, -this.s + dz) - this.ground.height(this.x - dx, -this.s - dz);
      this.side = end === 'back' || bank < (end === 'stuck' ? .68 : 0) ? -1 : 1;
      if (end === 'back') this.rise = 2.2;
      if (this.cheese) car.airTime = 0;
      if (end === 'cheese') { this.rise = 3.5; car.speed = -2; }
      if (end === 'rock') {
        events.push({ type: 'land', speed: Math.max(2, car.speed * .54) });
        this.rise = Math.min(3, car.speed * .22); car.speed = -.17 * car.speed;
      }
    }
  }

  private tick(hands: Controls, events: SimEvent[]) {
    if (this.held) return;
    if (this.down) {
      this.down.tick(hands, events, this.aids, this.request); this.request = 0;
      this.pointDown(this.down); this.down.score(events); return;
    }
    const car = this.state, { chassis: c, tyres, surfaces } = this.tuning;
    if (this.end) { this.cheese?.step(this.s, true); this.coast(events); return; }
    if (!this.started) {
      if (!this.drive.starts(hands)) {
        const room = datan(this.hill.width * .96 / this.hill.length);
        const limit = lerp(.63, room, this.aids.lane * .25);
        this.yaw = clamp(this.yaw - hands.steer * dt * (.65 - .06 * this.aids.lane), -limit, limit);
        this.s = -c.wheelbase * dcos(this.yaw) / 2; this.x = c.wheelbase * dsin(this.yaw) / 2;
        this.publish(); return;
      }
      this.cheese?.aim(-dsin(this.yaw) / dcos(this.yaw));
      this.aimed = this.yaw; // the rider chose the line, even with all the steering help on
      this.started = true;
    }
    this.time = ++this.ticks / HZ; // a tie with the clock is a tie
    this.cheese?.step(this.s, false, this.aids.lane * .25);
    const h = this.ground.sample(this.x, -this.s, this.tyre), v = car.speed, g = c.gravity, a = this.slope(), normal = g * dcos(a);
    const surface = surfaces[h.surface], help = this.aids.slides * .25, line = this.aids.lane * .25;
    const sand = this.hill.hill === 'sand', grass = this.hill.hill === 'grass', rock = this.hill.hill === 'rock';
    const track = grass ? (this.x < .5 * (rut(this.s, -1) + rut(this.s, 0)) ? -1 : this.x > .5 * (rut(this.s, 0) + rut(this.s, 1)) ? 1 : 0) : 0;
    const offset = rock ? this.x - shelf(this.s) : grass ? this.x - rut(this.s, track) : 0;
    const groove = grass ? (1 - smoothstep(.27, 1.03, Math.abs(offset))) * smoothstep(22, 49, this.s) : 0;
    const steer = this.cheese?.steer(car, hands.steer, line) ?? hands.steer;
    const stick = clamp(steer + line * (this.yaw - this.aimed) * 2.4 * (1 - .7 * Math.abs(hands.steer)), -1, 1);
    // With steering help a sweep from one footrest to the other takes about the same time on any bike.
    const steady = rock ? 1 - line * .37 * smoothstep(3, 5, v) * (1 - smoothstep(5, 10, v)) : 1;
    const bank = this.lean.top(v, surface[0]) * steady, free = this.lean.rate(v, surface[0]);
    const rate = line ? lerp(free, 2.32 * datan(bank / g), line) : free, to = datan(-stick * bank / g), roll = this.roll;
    this.roll += clamp((to - roll) * lerp(this.lean.pull, 3.12, line), -rate, rate) * dt;
    const turn = (g * dsin(this.roll) / dcos(this.roll)) / Math.max(3, v) * (1 - .82 * saturate(this.lift * 2.5)) * (this.bounce ? .09 : 1);
    // A rut pushes on both tyres. Cross it squarely to break free.
    const toe = groove * (datan((this.x - rut(this.s + 3, track)) / 3) - this.yaw) * Math.min(1, v / 5);
    this.yaw = clamp(this.yaw + (turn + toe * .66) * dt, -1.18, 1.18);
    car.handwheel = datan(turn * c.wheelbase / Math.max(3, v));
    car.handbrake = hands.handbrake;
    const caught = saturate((this.lift + .2 * this.tip) * 5) * help;
    const drive = this.drive.pull(car, hands, this.request, caught * .7, events, this.aids.spin), wind = this.drive.wind ?? 0;
    this.request = 0;
    // A spade tyre cuts into the face. Harder pull transfers weight to the rear until the front has none.
    const load = clamp(1 - c.front + (drive * c.cg) / (normal * c.wheelbase), .35, 1);
    const turf = this.cheese?.turfAt(this.x, this.s);
    const deep = h.surface === Surface.SoftSand ? smoothstep(16, 24, h.y) : 0;
    const bog = deep * saturate(this.spin / 3);
    const rubber = sand ? 1.075 - .32 * deep - .24 * bog : turf ? turf.grip : rock ? 1.27 - .49 * smoothstep(.51, .97, Math.abs(offset) / room(this.s)) : grass ? 1.23 + .17 * groove : 1;
    const grip = rubber * surface[0] * tyres.rearGrip * tyres.traction * 1.79 * normal * load * (1 - .22 * Math.abs(this.roll));
    const spin = Math.max(0, drive - grip) * (1 - this.aids.spin * .21);
    this.spin += (spin - this.spin) * 9 * dt;
    const thrust = clamp(drive, -grip, grip) * (1 - .28 * saturate(this.spin / 6));
    // A fast knobbly tyre throws loose ground out of the way. The meadow grass runs out below the brow.
    const digging = sand ? .0075 + .048 * smoothstep(9, 16, v) + .105 * deep + .14 * bog :
      grass ? .0025 + .064 * smoothstep(8, 15, v) - .002 * groove :
      rock ? .001 + .064 * smoothstep(8.5, 15, v) + .007 * smoothstep(0, 2, Math.abs(offset)) :
      (.001 + .063 * smoothstep(8, 15, v)) * (1 - smoothstep(91, 99, this.s));
    const rolling = turf ? tyres.rolling * turf.rolling : tyres.rolling;
    const loss = normal * ((surface[4] + surface[5] * v) * rolling + .23 * deep + .16 * bog) + (c.drag / c.mass + digging) * v * v;
    const speed = car.speed = Math.max(0, v + (thrust + wind - g * dsin(a) - loss - this.drive.brake) * dt);
    // Moment about the rear axle. Once the bars come up, the centre of mass moves back and it takes less to keep them there.
    const arm = c.front * c.wheelbase + help * .18 + .28, tilt = this.lift;
    const torque = wind * .24 + thrust * (c.cg * dcos(tilt) + arm * dsin(tilt)) - normal * (arm * dcos(tilt) - c.cg * dsin(tilt));
    this.tip += (torque * c.mass / (c.pitchInertia + c.mass * (arm * arm + c.cg * c.cg)) - 3.1 * this.tip - (15 + 5 * help) * tilt) * dt;
    const press = this.id === 'secondwind' ? Math.abs(hands.throttle - hands.brake) : hands.throttle;
    // At speed on short grass even part throttle can fully load the tyre. Ease off to let it unload.
    const pressure = this.cheese ? lerp(press, 1, smoothstep(.5, .6, press + .2 * smoothstep(3.5, 6, v))) : press;
    this.pull += (pressure - this.pull) * 9 * dt;
    // The planks throw the front wheel up and an open throttle keeps it climbing.
    if (this.pull < EASED || !this.bucks) this.rearing = false;
    if (this.rearing) this.tip = Math.max(this.tip, REAR);
    this.lift = Math.max(0, tilt + this.tip * dt); if (!this.lift) { this.tip = 0; this.tipped &&= this.rearing; }
    const jump = this.cheese?.takeOff(car, speed, a);
    const horizontal = jump ? jump.across : speed * dcos(a), vx = -horizontal * dsin(this.yaw), forward = horizontal * dcos(this.yaw);
    const before = this.s <= this.planks;
    this.x += vx * dt; this.s += forward * dt;
    if (before && this.s > this.planks) { this.rearing = this.tipped = this.bucks; events.push({ type: 'land', speed: 4.5 }); }
    const height = this.ground.height(this.x, -this.s), slope = this.slope();
    if (jump) this.bounce = jump.land(height, slope, g, car, events);
    this.pitch = (jump ? jump.pitch : slope) + this.lift;
    this.springs(this.bounce ? 0 : normal + (this.pitch - this.lift - a) * speed * HZ, thrust + wind - this.drive.brake);
    car.angVel[0] = this.tip; car.angVel[1] = turn; car.angVel[2] = (this.roll - roll) / dt;
    car.vel[0] = vx; car.vel[1] = jump ? jump.up : speed * dsin(a); car.vel[2] = -forward;
    this.publish();
    if (height > this.height) { this.height = Math.min(height, this.hill.rise - .01); this.markX = this.x; this.markS = this.s; }
    // A foot down and a brake held buys time for the next wheel to pass. The row keeps coming.
    const waiting = this.cheese && (this.id === 'secondwind' ? car.brake > .5 : hands.throttle < .12 && (hands.brake > .5 || hands.handbrake > .5));
    this.lost = !waiting && speed < .45 && (this.s > 30 || this.time > 2) ? this.lost + dt : 0;
    if (this.lift > .58) this.finish('back', events);
    else if (this.cheese?.meet(car)) this.finish('cheese', events);
    else if (grass && this.hitsStone()) this.finish('rock', events);
    else if (rock && Math.abs(this.x - shelf(this.s)) > room(this.s)) this.finish(this.s > 30 && this.x < shelf(this.s) ? 'rock' : 'out', events);
    else if (!rock && Math.abs(this.x) > this.hill.width) this.finish('out', events);
    else if (this.s >= summit(this.hill, this.x)) this.finish('top', events);
    else if (this.lost >= .48 || this.time > 65) this.finish('stuck', events);
  }

  /** Load the rear under power. The change in grade compresses both springs at the foot and lets them go over the lip. */
  private springs(rise: number, pull: number) {
    const c = this.tuning.chassis, w = this.state.wheels, g = c.gravity;
    const down = clamp(rise, 0, 2.6 * g), front = clamp(c.front * down - pull * c.cg / c.wheelbase, 0, down);
    for (let i = 0; i < 2; i++) {
      const a = w[i * 2], b = w[i * 2 + 1], mass = .5 * c.mass * (i ? 1 - c.front : c.front);
      const load = .5 * c.mass * (i ? down - front : front);
      const rate = this.rates[i], damp = rate > 0 ? c.compression : c.rebound;
      const next = rate + dt * (load - mass * g - c.spring * a.travel - damp * rate) / mass;
      const raised = clamp(a.travel + next * dt, -c.droop, c.bump);
      this.rates[i] = (raised - a.travel) * HZ;
      a.travel = b.travel = raised;
    }
  }

  private hitsStone() {
    const a = this.stage.colliders.circles, front = this.state.wheels[0];
    for (let i = 0; i < a.length; i += 5) {
      const r = a[i + 2] + .19, dx = a[i] - front.px, dz = a[i + 1] - front.pz;
      if (dx * dx + dz * dz <= r * r && front.py < a[i + 3]) return true;
    }
    return false;
  }

  private coast(events: SimEvent[]) {
    if (this.after >= RUN_OUT) return;
    const car = this.state, top = this.end === 'top', g = this.tuning.chassis.gravity;
    this.after += dt;
    const t = this.after, slope = this.slope(), was = car.speed;
    const flight = top && this.bounce ? this.cheese?.jump : undefined;
    const roll = this.roll, tilt = this.pitch;
    this.drive.release(car);
    this.spin *= 1 - 6 * dt;
    if (top) {
      car.shed![1] = -t;
      car.brake = was > 0 && !flight ? .67 : 0;
      car.speed = Math.max(0, was - (5 + 4 * smoothstep(6, 14, was)) * dt);
      this.lift *= 1 - 6 * dt; this.roll *= 1 - 5 * dt;
    }
    else {
      if (this.id === 'margherita') car.shed![0] = Math.min(1, t / LID);
      car.shed![1] = t;
      this.roll = lerp(this.roll, 1.32 * this.side + .14 * dsin(t * 14) * (1 - smoothstep(1, 2, t)), dt * 5);
      // The bars dig in. Be at rest before the tape runs out or the wheels keep throwing dirt for ever.
      const free = 1 - smoothstep(4.32, 5.9, t);
      car.speed = free ? clamp(was - dt * (g * dsin(slope) + clamp(was * 3, -1, 1) * 2.8), -13 * free, 36 * free) : 0;
      if (this.end === 'back') this.lift = .58 + (2 * Math.PI - .58) * smoothstep(0, 1.22, t);
      else this.lift *= 1 - 4 * dt;
      this.rise -= g * dt; this.bounce += this.rise * dt;
      if (this.bounce <= 0) {
        if (this.rise < -1.4) events.push({ type: 'land', speed: -this.rise });
        this.bounce = 0; this.rise = this.rise < -1 ? -this.rise * .54 : 0;
      }
    }
    const across = flight ? flight.across : car.speed * dcos(slope);
    car.vel[0] = -across * dsin(this.yaw); car.vel[1] = car.speed * dsin(slope) + this.rise; car.vel[2] = -across * dcos(this.yaw);
    this.x += car.vel[0] * dt; this.s -= car.vel[2] * dt;
    if (flight) {
      this.bounce = flight.land(this.ground.height(this.x, -this.s), this.slope(), g, car, events);
      car.vel[1] = flight.up;
    }
    this.pitch = (flight ? flight.pitch : slope) + this.lift;
    car.angVel[0] = (this.pitch - tilt) * HZ; car.angVel[1] = 0; car.angVel[2] = (this.roll - roll) * HZ;
    this.springs(flight && this.bounce ? 0 : g, 0);
    this.publish();
  }

  /** A fallen bike may be sliding on its bars or on the side of a tyre. How far is that point under the ground? */
  private under(x: number, y: number, z: number, radius = 0) {
    const { pos: p, quat: q } = this.state;
    const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x);
    const px = p[0] + x + q[3] * a + q[1] * c - q[2] * b, py = p[1] + y + q[3] * b + q[2] * a - q[0] * c, pz = p[2] + z + q[3] * c + q[0] * b - q[1] * a;
    if (!radius) return this.ground.height(px, pz) - py;
    const h = this.ground.sample(px, pz, this.tyre);
    // Project the circular rim onto the ground normal, then measure along the vertical.
    const nx = 1 - 2 * (q[1] * q[1] + q[2] * q[2]), ny = 2 * (q[0] * q[1] + q[2] * q[3]), nz = 2 * (q[0] * q[2] - q[1] * q[3]);
    const lean = nx * h.nx + ny * h.ny + nz * h.nz;
    return h.y - py + radius * Math.sqrt(Math.max(0, 1 - lean * lean)) / Math.max(.42, h.ny);
  }

  private publish() {
    const car = this.state, { x, s, yaw, pitch, roll, ground } = this, c = this.tuning.chassis;
    const fork = car.wheels[0].travel, back = car.wheels[2].travel, body = pitch + datan((back - fork) / c.wheelbase);
    const q = car.quat, a = dcos(yaw / 2), b = dsin(yaw / 2), u = dcos(body / 2), v = dsin(body / 2), r = dcos(roll / 2), t = dsin(roll / 2);
    q[0] = a * v * r + b * u * t; q[1] = b * u * r - a * v * t; q[2] = a * u * t - b * v * r; q[3] = a * u * r + b * v * t;
    const reach = c.wheelbase * dcos(pitch), dx = -dsin(yaw) * reach, dz = -dcos(yaw) * reach, dy = dsin(pitch) * c.wheelbase;
    const y = Math.max(ground.height(x, -s), ground.height(x + dx, -s + dz) - dy) + this.bounce;
    car.d = car.pos[0] = x + dx * .5; car.pos[1] = y + dy * .5; car.pos[2] = -s + dz * .5; car.s = -car.pos[2];
    // Keep s and d at the middle of the contact patches. Only the sprung frame pitches and sinks about that point.
    const drop = .5 * (fork + back);
    car.pos[0] -= dsin(yaw) * dsin(pitch) * drop;
    car.pos[1] -= dcos(pitch) * drop;
    car.pos[2] -= dcos(yaw) * dsin(pitch) * drop;
    const sliding = this.down ? this.down.fallen : this.end === 'top' ? 0 : this.after;
    if (sliding) {
      const grip = FRAME[this.id].grip, half = c.wheelbase * .5;
      const bars = Math.max(this.under(-grip[0], grip[1], grip[2]), this.under(grip[0], grip[1], grip[2]));
      const rims = Math.max(this.under(0, c.radius + fork, -half, c.radius), this.under(0, c.radius + back, half, c.radius));
      const saddle = Math.max(this.under(-.19, .69, .24), this.under(.19, .69, .24));
      car.pos[1] += smoothstep(0, .18, sliding) * clamp(Math.max(bars, rims, saddle), 0, 2.7);
    }
    for (let i = 0; i < 4; i++) {
      const front = i < 2, w = car.wheels[i], h = ground.sample(x + (front ? dx : 0), -s + (front ? dz : 0), this.tyre);
      w.px = x + (front ? dx : 0); w.pz = -s + (front ? dz : 0); w.py = y + (front ? dy : 0);
      w.surface = h.surface; w.wet = h.wet; w.steer = front ? car.handwheel : 0;
      w.contact = w.py - h.y < .05;
      w.load = w.contact ? Math.max(0, this.mass * c.gravity * .5 * (front ? c.front : 1 - c.front) + w.travel * c.spring) : 0;
      w.slipLong = front || !w.contact ? 0 : Math.min(12, this.spin * 1.4) + car.throttle * car.speed * .07;
      w.spinRate = (car.speed + w.slipLong) / c.radius; w.spin += w.spinRate * dt;
    }
  }
}
