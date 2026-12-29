/** Run back down the face. A loose wheel can roll through the dip. On a bike it matters how fast the ground comes back up to meet you. */
import type { Aids, Controls, Ground, SimEvent } from '../contracts.ts';
import { CHEESES, FLAG, RUNNERS, slideWithBike } from '../shared/cheese.ts';
import { clamp, lerp, smoothstep } from '../shared/mathx.ts';
import { datan, dcos, dsin } from '../stage/dmath.ts';
import type { HillBike, HillDrive } from './climb.ts';
import type { Lean } from './shed/lean.ts';

const dt = 1 / 120;
export class Downhill {
  x = 0;
  s: number;
  yaw = Math.PI;
  pitch = 0;
  roll = 0;
  bounce = 0;
  place = 1;
  winner = -1;
  fallen = 0;
  locked = 0;
  private rise = 0;
  private across = 0;
  private aim = 0;
  private speed = 0;
  private heading = 0;
  private held = 0;
  constructor(private bike: HillBike, private ground: Ground, private drive: HillDrive, private lean: Lean) {
    bike.cheese!.reset(0, true);
    this.s = bike.hill.length + bike.tuning.chassis.wheelbase / 2;
  }
  private spill(events: SimEvent[]) {
    if (this.fallen) return;
    const { state: car } = this.bike;
    car.brake = car.throttle = car.handbrake = 0;
    car.shed![1] = dt; slideWithBike(car);
    this.fallen = dt; this.rise += 2.32; this.bounce += .02;
    car.speed *= .72;
    events.push({ type: 'trick', what: 'fall', pos: [...car.pos], size: .63 });
  }
  private slope() {
    const { ground, x, s, yaw } = this, reach = this.bike.tuning.chassis.wheelbase * Math.max(.5, dcos(this.pitch));
    return datan((ground.height(x - reach * dsin(yaw), -s - reach * dcos(yaw)) - ground.height(x, -s)) / reach);
  }
  tick(hands: Controls, events: SimEvent[], aids: Aids, request: number) {
    const bike = this.bike, { state: car, tuning: { chassis: c }, hill } = bike, race = bike.cheese!, field = race.live;
    if (!bike.started) {
      if (!this.drive.starts(hands)) {
        const reach = .38 - aids.lane * .045;
        this.aim = clamp(this.aim - hands.steer * dt * .38, -reach, reach);
        this.yaw = Math.PI + this.aim;
        this.s = hill.length + c.wheelbase * .5 * dcos(this.aim);
        return;
      }
      bike.started = true; this.heading = this.aim;
    }
    race.step(this.s, false);
    if (field.tick < FLAG) return;
    // With a shove from the rope team, under the same flag as the wheels.
    if (field.tick === FLAG) {
      car.speed = CHEESES.round.push;
      car.vel[0] = car.speed * dsin(this.heading); car.vel[2] = car.speed * dcos(this.heading);
      return;
    }
    const was = car.speed, g = c.gravity, slope = this.slope(), along = dcos(slope);
    const pitch = this.pitch, roll = this.roll;
    car.angVel[1] = 0;
    const help = aids.lane * .25;
    if (bike.end) {
      bike.after += dt; this.drive.release(car);
      const stop = smoothstep(0, 1, bike.after * this.speed / 17);
      car.brake = 1 - stop;
      car.speed = bike.end === 'home' ? this.speed * (1 - stop) : 0;
      this.heading *= 1 - dt * 5;
      if (!this.fallen) this.roll *= 1 - 4 * dt;
    } else if (this.fallen) {
      this.drive.release(car);
      car.speed = Math.max(0, was - dt * (2.91 * along + g * dsin(slope) + .0026 * was * was));
      this.heading *= 1 - 2 * dt;
    } else {
      const grip = .65, brakeHelp = aids.brakes * .25;
      car.handbrake = hands.handbrake;
      const pull = this.drive.pull(car, hands, request, 0, events, aids.spin);
      const brake = Math.min(this.drive.brake, 9.7 * (car.brake + 1.13 * car.handbrake)) * (1 - .3 * brakeHelp);
      const skid = brake > 8.75 * along && was > 9;
      this.locked = clamp(this.locked + dt * (skid ? 3.1 - 4 * brakeHelp : -4), 0, 1);
      let chosen = clamp(this.aim * 13, -1.6, 1.6);
      if (help) {
        const path = this.x + this.heading * Math.max(4, was * .6);
        for (let i = 0; i < RUNNERS.length; i++) {
          const w = field.wheels[i];
          if (w.kind === 'soft' || w.number < 0 || Math.abs(this.s + w.z) > 5) continue;
          const gap = w.x + .6 * w.vx - path;
          const k = CHEESES[w.kind], room = 1.52 + k.width + .53 * k.radius;
          if (Math.abs(gap) < room) chosen -= Math.sign(gap) * (room - Math.abs(gap)) * 3.8;
        }
      }
      const steer = clamp(hands.steer * (1 - .44 * help) + help * (this.heading * 2.84 + (this.x - chosen) * .12) + this.locked * .23, -1, 1);
      const rate = this.lean.rate(was, grip), want = datan(-steer * this.lean.top(was, grip) / g);
      this.roll += clamp((want - this.roll) * this.lean.pull, -rate, rate) * dt;
      const turn = g * dsin(this.roll) / (Math.max(5, was) * dcos(this.roll)) * (this.bounce ? .14 : 1);
      this.heading = clamp(this.heading + dt * turn, -1.05, 1.05);
      car.angVel[1] = turn;
      car.handwheel = datan(c.wheelbase * turn / Math.max(3, was));
      // Let the freewheel run beyond top gear. Going in too hard on the wet grass locks both wheels.
      const drag = Math.min(brake, 9 * along) * (1 - .59 * this.locked);
      // Straight down is short, but the wet, beaten grass drags hard on both tyres.
      const rut = (1 - smoothstep(.5, 3.9, Math.abs(this.x))) * smoothstep(0, 24, this.s);
      const drive = (this.drive.wind ?? 0) + clamp(pull, 0, (3.9 - 1.2 * rut) * along) * (1 - smoothstep(12, 20, was)) - drag;
      car.speed = Math.max(0, was + dt * (drive - g * dsin(slope) - .38 - (.0008 + .56 * c.drag / c.mass + .0044 * rut) * was * was));
      if (this.locked > .67 || this.locked > .3 && Math.abs(steer) > .74) this.spill(events);
    }
    this.yaw = Math.PI + this.heading;
    const floor = this.ground.height(this.x, -this.s);
    const air = this.bounce > 0, gap = this.bounce;
    // Beyond the chalk the helpers stop even a tumbling rider short of the bales.
    const horizontal = air && !bike.end ? this.across : car.speed * along;
    if (!air) this.across = horizontal;
    car.vel[0] = horizontal * dsin(this.heading); car.vel[2] = horizontal * dcos(this.heading);
    this.x += dt * car.vel[0]; this.s -= dt * car.vel[2];
    const here = this.ground.height(this.x, -this.s);
    const next = this.slope(), up = (here - floor) / dt;
    if (!air && !bike.end && !this.fallen && this.s < 106 && this.s > 32 && this.rise - up > g * dt * 1.76) this.bounce = .005;
    let impact = 0;
    if (this.bounce) {
      this.rise -= g * dt;
      this.bounce += floor + dt * this.rise - here;
      if (this.bounce <= 0) {
        const land = (up - this.rise) * dcos(next);
        if (land > 1.2) { impact = land; events.push({ type: 'land', speed: land }); }
        this.bounce = 0; this.rise = up;
        if (!bike.end && land > 7.35 + 14 * aids.jumps * .25) this.spill(events);
      }
    } else this.rise = up;
    // The two wheel contacts straddle the crest. Use the actual drop to count the work of gravity,
    // including any flight. Switching to a tangent here pays twice for some of the bumps.
    if (!bike.end && !this.fallen) {
      const free = was - dt * g * dsin(slope);
      const pull = air ? -.0004 * was * was * dt : car.speed - free;
      car.speed = Math.sqrt(Math.max(0, was * was + pull * (2 * was + pull) + 2 * g * (floor + gap - here - this.bounce) - .7 * impact * impact));
    }
    car.vel[1] = this.rise;
    car.airTime = this.bounce ? car.airTime + dt : 0;
    this.pitch = lerp(this.pitch, this.bounce ? datan(this.rise / Math.max(2, horizontal)) + .07 : next, this.bounce ? .06 : .35);
    car.angVel[0] = (this.pitch - pitch) / dt;
    if (Math.abs(this.x) > hill.width - 1) {
      this.x = clamp(this.x, 1 - hill.width, hill.width - 1);
      this.heading = -.22 * Math.sign(this.x);
      if (!bike.end) this.spill(events);
    }
    if (this.fallen) {
      this.fallen += dt;
      this.roll += (1.42 - this.roll) * dt * 7;
      car.shed![1] = Math.min(.94, this.fallen) + bike.after;
    } else if (bike.end) car.shed![1] = -bike.after;
    car.angVel[2] = (this.roll - roll) / dt;
  }

  /** Use the fresh pair of tyre contacts for the touch, and the middle of each entrant for the chalk. */
  score(events: SimEvent[]) {
    const bike = this.bike, { state: car } = bike, race = bike.cheese!, field = race.live;
    if (this.fallen) slideWithBike(car);
    if (bike.end || field.tick < FLAG) return;
    if (!this.fallen && race.meet(car)) this.spill(events);
    this.held = car.speed < .5 ? this.held + dt : 0;
    bike.time = (field.tick - FLAG) * dt;
    let first = Infinity; this.place = 1; this.winner = -1;
    for (let i = 0; i < RUNNERS.length; i++) {
      const w = field.wheels[i];
      if (w.home && w.home < first) { first = w.home; this.winner = i; }
      if (w.home || w.number >= 0 && w.split < 0 && w.z > -car.s) this.place++;
    }
    const past = -car.s;
    if (past >= 0) {
      const cross = field.tick - clamp(past / Math.max(.0001, car.vel[2] * dt), 0, 1);
      this.place = 1; this.speed = Math.max(1, car.speed);
      for (const w of field.wheels) if (w.home > 0 && w.home < cross) this.place++;
      if (this.place === 1) this.winner = -1;
      bike.time = (cross - FLAG) * dt;
      // The wheels straighten as the bike stops. Meet it where it comes to rest.
      let turn = this.heading, x = this.x;
      for (let t = dt; t * this.speed < 17 && Math.abs(turn) > .001; t += dt) {
        turn *= 1 - 5 * dt;
        x += dt * this.speed * (1 - smoothstep(0, 1, t * this.speed / 17)) * dsin(turn);
      }
      race.finish(this.winner, clamp(x, 1 - bike.hill.width, bike.hill.width - 1));
      if (!this.fallen) car.shed![1] = -dt;
      bike.end = 'home';
    } else if (this.held > 2.3 || bike.time > 58) {
      bike.end = 'stuck'; this.spill(events);
    }
  }
}
