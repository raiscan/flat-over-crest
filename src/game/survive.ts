import { CAR_SPEC, RALLY_CARS, type Aids, type CarId, type Controls, type Ground, type RivalFrame, type SceneFrame, type SimEvent, type StageData, type Vehicle, type VehicleState } from '../contracts.ts';
import { EAST, SOUTH, START } from '../shared/bullring.ts';
import { LEVELS } from '../shared/help.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import { Contact } from '../sim/smash.ts';
import { dcos, dsin } from '../stage/dmath.ts';
import { BULLS, Bull, yaw } from './bull.ts';
import { STEP } from './rules.ts';

export const DODGERS: readonly CarId[] = RALLY_CARS.filter(id => !CAR_SPEC[id].up && !CAR_SPEC[id].soon);
export const SECONDS = 25, TARGETS = [1, 3, 5] as const;
export type Escape = { count: number; won: boolean; roses: number; best: number; flowers: number };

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

/** All around the picture, even when looking back. A hidden nose behind a ramp gets the same warning. */
export class Arrow {
  x = 0; y = 0; angle = 0; edge = false; show = false;
  point(camera: SceneFrame['camera'], aspect: number, bull: Bull) {
    const { pos, right, up, back, fov } = camera, p = bull.frame.car.pos;
    const x = p[0] - pos[0], y = p[1] + 2 - pos[1], z = p[2] - pos[2];
    const forward = -x*back[0] - y*back[1] - z*back[2], across = x*right[0] + y*right[1] + z*right[2];
    const high = x*up[0] + y*up[1] + z*up[2], height = Math.max(.01, forward) * Math.tan(fov * .5);
    let a = across / (height * aspect), b = -high / height;
    this.edge = forward <= 0 || Math.abs(a) > .93 || Math.abs(b) > .93;
    this.show = this.edge || bull.busy && forward > 12;
    if (!this.show) return;
    if (this.edge) {
      // A direction behind us belongs at the bottom, never above the clock.
      if (forward < 0) { a = across / aspect; b = Math.max(.1, -forward); }
      this.angle = Math.atan2(a * aspect, -b);
      const k = 1 / Math.max(.001, Math.abs(a), Math.abs(b));
      a *= k; b *= k;
    } else {
      this.angle = Math.PI; b -= 3.4 / height;
    }
    this.x = clamp(a, -1, 1); this.y = clamp(b, -1, 1);
  }
}

export class Survive {
  readonly bulls: Bull[] = [];
  readonly contacts: Contact[] = [];
  readonly arrows: Arrow[] = [];
  readonly others: RivalFrame[] = [];
  readonly count: number;
  private left = SECONDS / STEP;
  private wait = 0; private next = 0;
  private since = -1; private bounced = false;
  private help = 2;
  private driving = 0;
  roses = 0; flat = 0; done = false;
  shout: 'ole' | '' = '';
  constructor(stage: StageData, ground: Ground, readonly id: CarId, private player: Vehicle, count = 1, aids: Aids = LEVELS.medium) {
    this.count = clamp(Math.floor(count), 1, BULLS.length);
    this.help = aids.jumps;
    player.place(START - 16, -13);
    for (let i = 0; i < BULLS.length; i++) {
      player.meet(null, undefined, 0, i);
      if (i >= this.count) continue;
      const b = new Bull(stage, ground, player.state, i);
      this.bulls.push(b); this.contacts.push(new Contact(b.frame.id, b.truck.state));
      if (i) this.others.push(b.frame);
      this.arrows.push(new Arrow());
    }
  }

  get seconds() { return this.left * STEP; }
  get squashed() { return this.since >= 0 && !this.done; }
  get won() { return this.done && this.since < 0; }
  get again() { return Math.min(BULLS.length, this.count + +this.won); }
  get limit() { return Math.max(1, Math.ceil(this.count * .5) - (this.help >= 3 ? 1 : 0)); }

  /** Give the next idle truck the turn. Stagger the warnings even when several can go at once. */
  private call(dt: number) {
    this.wait -= dt;
    if (this.wait > 0) return;
    let busy = 0;
    for (const b of this.bulls) if (b.busy) busy++;
    if (busy >= this.limit) return;
    const { pos, vel } = this.player.state, x = pos[0], z = pos[2];
    const u = x / EAST, v = z / SOUTH, bank = u*u + v*v > .79;
    let best = Infinity, seat = -1;
    for (let i = 0; i < this.count; i++) {
      const j = (this.next + i) % this.count, b = this.bulls[j];
      if (b.phase !== 'wait') continue;
      if (!bank) { seat = j; break; }
      // On a steady circuit give the truck up ahead the next turn.
      const p = b.truck.state.pos, dx = p[0] - x - vel[0] * 3, dz = p[2] - z - vel[2] * 3;
      const d = dx*dx + dz*dz;
      if (d < best) { best = d; seat = j; }
    }
    if (seat < 0) return;
    this.bulls[seat].paw(this.help); this.next = (seat + 1) % this.count;
    this.wait = 1.37 + .06 * this.help;
  }

  drive(dt: number, hands: Controls) {
    if (this.done) return;
    // Lifting off to let one go by counts. A parked car being pushed across the ring doesn't.
    this.driving = Math.abs(hands.steer) + hands.throttle + hands.brake + hands.handbrake > .1 ? 1.5 : this.driving - dt;
    if (!this.squashed) this.call(dt);
    const { player, bulls } = this;
    for (const b of bulls) {
      for (const o of bulls) if (o !== b) b.truck.meet(o.truck.state, o.frame.id, 0, o.seat);
      if (b.step(dt, player.state, this.help) && this.driving > 0 && !this.squashed) { this.roses++; this.shout = 'ole'; }
      player.meet(b.landing || this.squashed ? null : b.truck.state, b.frame.id, 0, b.seat);
    }
  }

  /** Resolve collisions after the loos have had their chance to stop a truck. */
  step(dt: number, events: SimEvent[]) {
    if (this.done) return;
    const { player } = this;
    if (!this.squashed) {
      for (const b of this.bulls) {
        if (this.contacts[b.seat].covered) { b.miss(); continue; }
        if (b.landing && wheelOn(b.truck.state, player.state, this.id)) {
          this.since = 0; player.setHeld(true);
          events.push({ type: 'pancake', pop: false }); return;
        }
      }
      if (!--this.left) this.done = true;
      return;
    }
    const old = this.since, s = this.since += dt;
    // A whole still beat. Two little shivers to say what is coming. Let the springs do the rest.
    this.flat = smoothstep(0, .12, s) * smoothstep(1.41, 1.26, s);
    if (s > 1.1 && s < 1.26) this.flat -= .095 * (1 - dcos((s - 1.1) * 25 * Math.PI));
    if (old < 1.41 && s >= 1.41) {
      player.setHeld(false); player.state.vel[1] = 3.85;
      events.push({ type: 'pancake', pop: true });
    }
    if (!this.bounced && s > 1.9 && !player.state.airTime) {
      this.bounced = true; player.state.vel[1] = 1.58;
    }
    if (s >= 2.63) this.done = true;
  }

  show(t: number) {
    for (const b of this.bulls) b.show(t);
    return this.bulls[0].frame;
  }
  point(camera: SceneFrame['camera'], aspect: number) {
    for (let i = 0; i < this.count; i++) this.arrows[i].point(camera, aspect, this.bulls[i]);
  }
}
