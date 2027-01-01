import type { Aids, CarId, Controls, Ground, SimEvent, StageData, Vehicle } from '../contracts.ts';
import { Survive } from './survive.ts';
import { Chain } from './chain.ts';
import { START } from '../shared/bullring.ts';
import { Contact, Smash, type Look } from '../sim/smash.ts';
import { ArenaGround } from '../stage/arena-ground.ts';
import { datan2 } from '../stage/dmath.ts';

export class ArenaRun {
  readonly smash: Smash;
  readonly chain?: Chain;
  readonly survive?: Survive;
  constructor(ground: Ground, id: CarId, private readonly vehicle: Vehicle, stage?: StageData, trucks?: number, aids?: Aids) {
    if (stage?.spec.arena === 'points') this.chain = new Chain();
    if (!(ground instanceof ArenaGround)) throw new Error('The ring needs its floor');
    ground.reset(); this.smash = new Smash(ground, [new Contact(id, vehicle.state)]);
    if (stage?.spec.arena === 'survive') {
      this.survive = new Survive(stage, ground, id, vehicle, trucks, aids);
      this.smash.drivers.push(...this.survive.contacts);
    }
  }
  private down = 0;
  private stalled = 0;
  step(dt: number, hands: Controls, events: SimEvent[], look?: Look, from = 0) {
    const { vehicle } = this;
    if (this.survive) {
      // A shove shouldn't dent a door or break a window.
      let keep = from;
      for (let i = from; i < events.length; i++) {
        const e = events[i];
        if (e.type !== 'impact' && e.type !== 'backfire') events[keep++] = e;
      }
      events.length = keep;
      this.survive.drive(dt, hands);
    }
    this.smash.step(dt, events, look);
    this.survive?.step(dt, events);
    if (this.survive?.squashed) return;
    this.chain?.step(vehicle.state, events, from, this.smash.falling);
    const { quat: q, vel } = vehicle.state;
    const tilt = q[0] * q[0] + q[2] * q[2], stuck = vel[0] * vel[0] + vel[2] * vel[2] < 9;
    // Two wheels count as a trick. Lying on a door when the wheels don't pull any more doesn't.
    this.down = tilt > (stuck ? .31 : .46) && Math.abs(vel[1]) < 3 ? this.down + dt : Math.max(0, this.down - 2 * dt);
    // A short car can come to rest with the crest between its wheels. Help when it asks to drive on.
    const pushing = hands.throttle > .55 && !hands.brake && !hands.handbrake;
    this.stalled = pushing && vel[0] * vel[0] + vel[2] * vel[2] < 1 && Math.abs(vel[1]) < 2 ? this.stalled + dt : 0;
    if (this.down > .83 || this.stalled > 1.45) this.right(this.stalled > 1.45);
  }

  right(nudge = false) {
    const { vehicle } = this;
    if (this.survive?.squashed) return;
    this.chain?.rescue();
    const { pos, quat: q } = vehicle.state, yaw = datan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));
    vehicle.place(pos[0] + START, pos[2], false, nudge ? 3.8 : 0, yaw);
    this.down = this.stalled = 0;
  }
}
