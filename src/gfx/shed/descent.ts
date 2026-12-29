/** Once the two part company the point of departure stays on the tape. The rider uses the ground there, even when the bike has gone far down the hill. */
import type { Quat, Vec3 } from '../../contracts.ts';
import { landing, slide } from '../../shared/climb.ts';
import { lerp, smoothstep } from '../../shared/mathx.ts';
import { angles, Figure, offset, turn } from './crew.ts';
import type { Moment, Place } from './index.ts';

const zero: Vec3 = [0, 0, 0];
const pose = (): Place => ({ q: [0, 0, 0, 1], at: [0, 0, 0] });
const wave = (t: number, from: number, to: number) => Math.sin(Math.PI * smoothstep(from, to, t));

export class Dismount {
  private readonly who: Figure;
  private readonly inverse: Quat = [0, 0, 0, 1];
  private readonly frame = pose();
  private readonly part = pose();
  private readonly boot = pose();
  private readonly spin: Quat = [0, 0, 0, 1];
  private separate = 0;
  private lost = false;
  constructor(private steelShoe: boolean, bicycle = false) { this.who = new Figure('rider', steelShoe || bicycle); }

  update(m: Moment, time: number) {
    const { car, ground, hill } = m, state = car.shed!;
    const x0 = state[2], z0 = state[3], t = time, side = hill === 'rock' ? 1 : -1;
    const seated = smoothstep(.42, .90, t), getUp = smoothstep(1.62, 2.4, t), hop = wave(t, .94, 1.17);
    const x = landing(hill, x0, z0, t), z = slide(z0, t);
    const under = ground!.height(x, z);
    // A wheel over the edge can already be lower than the foot still on the rock.
    const floor = hill === 'rock' ? Math.max(under, ground!.height(landing(hill, x0, z0), z)) : under;
    const rim = hill === 'sand' ? Math.max(ground!.height(x + .47, z), ground!.height(x - .47, z)) : under;
    const y = floor + Math.max(0, rim - under - .28) * (1 - getUp) + lerp(.255, .87, getUp) + (1 - seated) * .78 + wave(t, 0, .86) * .82 + .14 * hop;
    const bow = Math.abs(Math.floor(z0)) % 2 !== 0, cheer = smoothstep(2.22, 2.68, t) * (1 - smoothstep(3.76, 4.41, t));
    const surprise = wave(t, 1.06, 1.72), bend = wave(t, 1.43, 2.21), shake = Math.sin(t * 19), laugh = bow ? wave(t, 2.28, 3.69) : 0;
    const q = car.quat, inv = this.inverse, frame = this.frame;
    inv[0] = -q[0]; inv[1] = -q[1]; inv[2] = -q[2]; inv[3] = q[3];
    offset(frame.at, zero, inv, x - car.pos[0], y - car.pos[1], z - car.pos[2]);
    // The first half turn brings the boots round to face down the hill.
    const yaw = side * (Math.PI * smoothstep(.025, .69, t) - .26 * seated);
    angles(this.spin, yaw, .52 * (1 - seated) - .28 * wave(t, .25, .88), side * .53 * wave(t, .04, .78));
    turn(frame.q, inv, this.spin);
    const a = this.who.seated(0, 0, 0);
    a.lean = -.21 + .42 * getUp + .56 * bend + .78 * laugh + .37 * wave(t, .86, 1.08);
    a.look = -.54 * side * surprise + .44 * shake * wave(t, 1.36, 1.92) + .47 * side * cheer;
    a.nod = .22 * wave(t, .38, .87) + .5 * wave(t, 1.02, 1.52) + .42 * laugh;
    a.twist = side * (.25 * surprise - .22 * cheer);
    for (let s = -1; s <= 1; s += 2) {
      const fist = bow || s !== side ? 0 : cheer, windmill = Math.sin(t * 16) * s;
      const arm = lerp(.74, .42, seated) - .12 * getUp;
      const bank = ground!.height(x + Math.cos(yaw) * s * arm, z - Math.sin(yaw) * s * arm) - y;
      const hand = Math.max(bank + .24, lerp(.72 + .34 * windmill, .21 + .23 * hop, seated) - .28 * getUp);
      a.hand(s, arm * s + .064 * shake * fist, hand + fist * (1.15 + .12 * shake), lerp(.42 * windmill, -.27 - .21 * fist + .35 * laugh, seated));
      a.elbow(s, s * .7, -.49 + .92 * smoothstep(.33, .77, t), .94 - 1.19 * smoothstep(.26, .71, t));
      const forward = lerp(-.32 + s * .16, -.48, seated) + .49 * getUp + .13 * s * getUp;
      const across = s * lerp(.29 + (hill === 'rock' ? 0 : .26 * smoothstep(.12, .25, t)), .203, seated), tx = x + Math.cos(yaw) * across + Math.sin(yaw) * forward, tz = z - Math.sin(yaw) * across + Math.cos(yaw) * forward;
      const sole = Math.max(-.84, ground!.height(tx, tz) - y + .078);
      a.foot(s, across, lerp(-.34 + .25 * windmill, sole, seated), forward).knee(s, .35 * s, 1 - .71 * getUp, -1);
    }
    a.solve(); this.separate = smoothstep(0, hill === 'grass' ? .19 : .12, t);
    // The flat track rider's steel shoe has a mind of its own. It stops where it came off.
    this.lost = this.steelShoe && t > .42;
    if (this.lost) {
      const k = smoothstep(.42, 1.03, t), bx = x0 + 1.6 * k, bz = z0 + .38;
      offset(this.boot.at, zero, inv, bx - car.pos[0], ground!.height(bx, bz) + .05 + 1.14 * (1 - k) + wave(t, .42, 1.03) - car.pos[1], bz - car.pos[2]);
      angles(this.spin, -1.5 * k, Math.PI * 2 * k, 1.44 * k); turn(this.boot.q, inv, this.spin);
    }
  }

  pose(name: string, from: Place) {
    const to = this.who.pose(name); if (!to) return from;
    if (this.lost && name === 'crew_rider_boot_R') return this.boot;
    const { at, q } = this.part, frame = this.frame, a = this.separate;
    offset(at, frame.at, frame.q, to.at[0], to.at[1], to.at[2]); turn(q, frame.q, to.q);
    if (a < 1) {
      for (let i = 0; i < 3; i++) at[i] = lerp(from.at[i], at[i], a);
      let dot = 0, length = 0;
      for (let i = 0; i < 4; i++) dot += from.q[i] * q[i];
      for (let i = 0; i < 4; i++) { q[i] = lerp(from.q[i], dot < 0 ? -q[i] : q[i], a); length += q[i] * q[i]; }
      const norm = 1 / Math.sqrt(length);
      for (let i = 0; i < 4; i++) q[i] *= norm;
    }
    return this.part;
  }
}
