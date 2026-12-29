/** Ten pieces per person. The coat turns at the hips, the trousers turn at either side of them. Everything here is in the machine's frame. */
import type { Quat, Vec3 as V } from '../../contracts.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Moment, Place } from './index.ts';

/** Length to the centre of the grip and to the underside of the boot. The drawings in art/range/crew.ts use the same rule. */
export const UPPER = .315, LOWER = .345, THIGH = .435, SHIN = .50;
/** On the pegs the shin slopes back, and the boot is turned round its arch by so much to meet them. */
export const ARCH = .46;
export const KNOT: V = [.109, .545, .064]; // on the shoulder of the coat
const { sin, cos, sqrt, atan2 } = Math;
const point = (): V => [0, 0, 0];
const place = (): Place => ({ at: point(), q: [0, 0, 0, 1] });
const set = (a: V, x: number, y: number, z: number) => { a[0] = x; a[1] = y; a[2] = z; };

function blend(v: V, a: number, x: number, y: number, z: number) { set(v, lerp(v[0], x, a), lerp(v[1], y, a), lerp(v[2], z, a)); }
function arc(t: number, a: number, b: number) { const u = saturate((t - a) / (b - a)); return 4 * u * (1 - u); }

export function angles(q: Quat, yaw: number, pitch: number, roll: number) {
  const a = sin(yaw * .5), b = cos(yaw * .5), c = sin(pitch * .5), d = cos(pitch * .5), e = sin(roll * .5), f = cos(roll * .5);
  q[0] = b * c * f + a * d * e; q[1] = a * d * f - b * c * e; q[2] = b * d * e - a * c * f; q[3] = b * d * f + a * c * e;
}
export function turn(q: Quat, a: Quat, b: Quat) {
  const x = b[0], y = b[1], z = b[2], w = b[3];
  q[0] = a[3] * x + a[0] * w + a[1] * z - a[2] * y; q[1] = a[3] * y + a[1] * w + a[2] * x - a[0] * z;
  q[2] = a[3] * z + a[2] * w + a[0] * y - a[1] * x; q[3] = a[3] * w - a[0] * x - a[1] * y - a[2] * z;
}
export function offset(out: V, o: V, q: Quat, x: number, y: number, z: number) {
  const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x);
  set(out, o[0] + x + q[3] * a + q[1] * c - q[2] * b, o[1] + y + q[3] * b + q[2] * a - q[0] * c, o[2] + z + q[3] * c + q[0] * b - q[1] * a);
}

// All four limbs are drawn down -Y. Keep the boots pointing ahead however far out the knees go.
function aim(q: Quat, a: V, b: V, yaw: number, arm: boolean) {
  const dx = b[0] - a[0], y = b[1] - a[1], dz = b[2] - a[2], x = dx * cos(yaw) - dz * sin(yaw), z = dx * sin(yaw) + dz * cos(yaw);
  if (arm) {
    // A quarter turn forwards, then the short way from -Z to the grip. An arm can point straight out to the side.
    const w = sqrt(x * x + y * y + z * z) - z, d = sqrt(2 * (x * x + y * y + w * w));
    if (d > 1e-9) {
      const c = cos(yaw / 2) / d, s = sin(yaw / 2) / d;
      q[0] = c * (w + y) + s * x; q[1] = -c * x + s * (w - y);
      q[2] = c * x - s * (w + y); q[3] = c * (w - y) + s * x;
      return;
    }
  }
  angles(q, yaw, atan2(-z, -y), atan2(x, sqrt(y * y + z * z)));
}

class Limb {
  readonly top = place(); readonly low = place();
  readonly want = point(); readonly bend = point(); readonly end = point();

  solve(a: number, b: number, yaw: number, air: number) {
    const root = this.top.at, joint = this.low.at, end = this.end, p = this.bend;
    let x = this.want[0] - root[0], y = this.want[1] - root[1], z = this.want[2] - root[2];
    const r = sqrt(x * x + y * y + z * z);
    if (r > 1e-8) { x /= r; y /= r; z /= r; } else { y = -1; x = z = 0; }
    // The elbow lies on a circle round the shoulder-to-grip line. Take the point nearest the hint.
    const reach = a + b, ease = .072 * air, t = ease ? saturate((reach - r) / ease) : 1;
    // Soften full extension in the air. On the machine the contact has to be exact.
    const d = t < 1 ? reach - ease * t * t * (2 - t) : clamp(r, b - a + .001, reach), along = (a * a - b * b + d * d) / (2 * d);
    const dot = p[0] * x + p[1] * y + p[2] * z;
    let u = p[0] - dot * x, v = p[1] - dot * y, w = p[2] - dot * z;
    if (u * u + v * v + w * w < 1e-10) {
      if (Math.abs(x) < .8) { u = 0; v = z; w = -y; } else { u = y; v = -x; w = 0; }
    }
    const h = sqrt(Math.max(0, a * a - along * along) / (u * u + v * v + w * w));
    set(joint, root[0] + x * along + h * u, root[1] + y * along + h * v, root[2] + z * along + h * w);
    set(end, root[0] + x * d, root[1] + y * d, root[2] + z * d);
    aim(this.top.q, root, joint, yaw, a === UPPER); aim(this.low.q, joint, end, yaw, a === UPPER);
  }
}

export class Figure {
  private readonly parts = new Map<string, Place>();
  private readonly list: Place[] = [];
  private readonly chest = place(); private readonly head = place();
  private readonly arms = [new Limb(), new Limb()]; private readonly legs = [new Limb(), new Limb()];
  /** boots that can do more than follow the shin: about the middle of the sole */ readonly boots: Place[] = [];
  private readonly hips: Quat = [0, 0, 0, 1];
  private readonly twirl: Quat = [0, 0, 0, 1]; private air = 0; private trail = 0;
  private parked = false; private inside = false; private onPegs = false;
  yaw = 0; pitch = 0; roll = 0; // hips, as on the machine
  lean = 0; bank = 0; twist = 0; // forward, left, left
  look = 0; nod = 0; // left, down

  constructor(prefix: string, boots = false) {
    const part = (name: string, p: Place) => { this.list.push(p); this.parts.set('crew_' + prefix + '_' + name, p); };
    part('chest', this.chest); part('head', this.head);
    for (let i = 0; i < 2; i++) {
      const s = i ? '_R' : '_L', arm = this.arms[i], leg = this.legs[i];
      part('arm' + s, arm.top); part('sleeve' + s, arm.low); part('thigh' + s, leg.top); part('shin' + s, leg.low);
      if (boots) part('boot' + s, this.boots[i] = place());
    }
  }

  /** Start afresh each picture. Put the hips nine centimetres above the cushion. */
  seated(x: number, y: number, z: number) {
    set(this.chest.at, x, y, z);
    this.air = this.trail = 0; this.twirl[3] = 1; this.onPegs = false;
    this.yaw = this.pitch = this.roll = this.lean = this.bank = this.twist = this.look = this.nod = 0;
    for (let s = -1; s <= 1; s += 2) {
      this.hand(s, x + s * .19, y + .32, z - .47).elbow(s, s * .32, -1, .42);
      this.foot(s, x + s * .138, y - .47, z - .555).knee(s, s * .08, .62, -1);
    }
    return this;
  }

  /** The point is still the seated hip. Stand and wheelie run to one. Hang is signed, positive to the right. */
  pegs(x: number, y: number, z: number, stand = 0, hang = 0, wheelie = 0) {
    this.seated(x + .13 * hang, y + .227 * stand, z - .068 * stand + .032 * wheelie);
    this.onPegs = true;
    this.lean = .31 + .2 * stand - .19 * wheelie; this.bank = -.17 * hang; this.twist = -.09 * hang;
    for (let s = -1; s <= 1; s += 2) {
      this.hand(s, x + s * .342, y + .245, z - .566).elbow(s, s * .82, -.62, .47);
      this.foot(s, x + s * .193, y - .613, z - .135).knee(s, s * .22, .32, -1);
    }
    return this;
  }

  hand(s: number, x: number, y: number, z: number) { set(this.arms[+(s > 0)].want, x, y, z); return this; }
  foot(s: number, x: number, y: number, z: number) { set(this.legs[+(s > 0)].want, x, y, z); return this; }
  elbow(s: number, x: number, y: number, z: number) { set(this.arms[+(s > 0)].bend, x, y, z); return this; }
  knee(s: number, x: number, y: number, z: number) { set(this.legs[+(s > 0)].bend, x, y, z); return this; }
  /** Before solving, for blending from the same reach or stride as the rest of the crew. */
  handTarget(s: number) { return this.arms[+(s > 0)].want; }
  footTarget(s: number) { return this.legs[+(s > 0)].want; }
  /** After solving, for anything that has to stay in a hand or under a foot. */
  grip(s: number) { return this.arms[+(s > 0)].end; }
  sole(s: number) { return this.legs[+(s > 0)].end; }

  /** Over a crest, both feet briefly lose touch. k runs from take-off to landing. */
  kick(k: number) {
    if (k <= 0 || k >= 1) return this;
    const a = sin(Math.PI * k) ** 2, o = this.chest.at;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, leg = this.legs[i];
      blend(leg.want, a, o[0] + s * .91, o[1] - .21, o[2] - .36);
      blend(leg.bend, a, s * .15, .9, -.6);
    }
    return this;
  }

  /** Zero on the saddle, one trailing behind the bars by both hands. */
  hanging(amount: number) {
    const a = saturate(amount), o = this.chest.at;
    this.trail = .435 * a;
    o[1] += .345 * a; o[2] += this.trail; this.lean = lerp(this.lean, 1.36, a);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, leg = this.legs[i];
      blend(leg.want, a, o[0] + s * .247, o[1] + .092 + .07 * s, o[2] + .889);
      blend(leg.bend, a, s * .22, -.96, -.49);
    }
    return this;
  }

  /** Behind somebody who hangs from the bars: at the end of the chain, a boot in each hand. */
  trailing(amount: number, ahead: Figure) {
    const a = saturate(amount), o = this.chest.at, l = ahead.legs[0].want, r = ahead.legs[1].want;
    set(o, lerp(o[0], (l[0] + r[0]) / 2, a), lerp(o[1], (l[1] + r[1]) / 2 + .06, a), lerp(o[2], (l[2] + r[2]) / 2 + .97, a));
    this.lean = lerp(this.lean, 1.4, a); this.nod = lerp(this.nod, -.5, a);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, leg = this.legs[i], arm = this.arms[i], boot = ahead.legs[i].want;
      blend(arm.want, a, boot[0], boot[1], boot[2] + .04); blend(arm.bend, a, s * .5, -.6, .3);
      blend(leg.want, a, o[0] + s * .2, o[1] + .05 - .06 * s, o[2] + .9); blend(leg.bend, a, s * .2, -.9, -.5);
    }
    return this;
  }

  /** One fall, from the seat back to the seat. The bike may lie down under us. Work in its upright frame.
   *  No velocity to integrate, even when the film goes backwards. Leave enough time at the top to notice the ground. toss: how much higher than from a bike that only lies down. */
  tumble(k: number, seed: number, way: number, toss = 0) {
    if (k <= 0 || k >= 1) return this;
    const o = this.chest.at, side = way < 0 ? -1 : 1, kind = Math.abs(Math.trunc(seed)) % 3;
    const off = smoothstep(0, .115, k), back = smoothstep(.856, 1, k), free = off * (1 - back);
    const reach = smoothstep(.22, .426, k), rise = smoothstep(.625, .723, k), run = smoothstep(.667, .73, k);
    const beat = (clamp(k, .657, .835) - .7) * 18 * Math.PI, step = side * sin(beat), spring = arc(k, .43, .546);
    const lift = 1 - (1 - saturate(k / .188)) ** 2, drop = saturate((k - .24) / .19) ** 2;
    const hop = arc(k, .837, .992), board = smoothstep(.848, .978, k);
    const high = lerp(lerp(o[1], 1.87 + .85 * toss, lift), .102, drop) + spring * .253;
    const x = o[0] + side * (1.2 * smoothstep(0, .26, k) - .34 * run) * (1 - board);
    const y = lerp(lerp(high, .851 + .045 * step * step, rise), o[1], board) + .56 * hop;
    const z = o[2] - 1.8 * (1 - (1 - saturate(k / .392)) ** 2) + 2.62 * smoothstep(.41, .709, k) - .82 * smoothstep(.698, .964, k);
    set(o, x, y, z);

    // A windmill, a forward roll, or a pirouette. All three land sitting up, on the well padded bit.
    this.air = free; this.trail = 0;
    const spin = 2 * Math.PI * smoothstep(.067, .39, k);
    if (spin > 0 && spin < 2 * Math.PI) angles(this.twirl, kind === 2 ? spin * side : 0, kind === 1 ? -spin : 0, 0);
    const shake = arc(k, .522, .67), thump = arc(k, .404, .491);
    this.yaw *= 1 - free; this.pitch *= 1 - free; this.roll *= 1 - free;
    this.lean = lerp(this.lean, lerp(.16, -.19, reach) + .52 * thump + .45 * rise + .43 * arc(k, .61, .72), free);
    this.twist = lerp(this.twist, -.24 * side * (1 - rise) + .18 * step * run, free);
    this.bank = lerp(this.bank, side * (.19 * (1 - reach) + .24 * hop) + .08 * step * run, free);
    this.look = lerp(this.look, side * (.4 - .69 * (1 - reach) + .65 * sin(83 * k) * shake), free);
    this.nod = lerp(this.nod, .33 * (1 - reach) + .37 * thump - .23 * spring, free);

    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, arm = this.arms[i], leg = this.legs[i], swing = s * step;
      const flap = kind === 0 ? .19 * s * sin(31 * k) : 0;
      const wide = lerp(.676, .374, reach), wave = lerp(.804 + flap, .226 + .14 * spring, reach);
      const pumping = lerp(wave, .257 - .18 * swing, run), catchBar = smoothstep(.804, .911, k);
      blend(arm.want, free, x + s * lerp(wide, .267, run), y + lerp(pumping, .286, catchBar),
        z + lerp(lerp(-.26, -.452 + .235 * swing, run), -.632, catchBar));
      blend(arm.bend, free, s * .42, -.7, .84);

      // Feet ahead on the slide. Take two very high steps, then throw the far boot over the saddle.
      const stride = .319 * s * side * cos(beat), over = s !== side, mount = smoothstep(.827, .912, k);
      // The boot is cut for a raked shin. A flat shoe needs the heel to lift as the toes trail behind.
      const heel = this.onPegs ? .016 + .16 * Math.abs(stride) : .101 + .25 * stride;
      const floor = lerp(.161 + spring * .203, heel + .435 * Math.max(0, swing), rise);
      const spread = lerp(lerp(.788, .305, reach), .153, rise), foot = lerp(y - .442 - flap, floor, reach);
      const across = lerp(spread, over ? .625 : .314, mount), below = lerp(foot, y - (over ? .21 : .74), mount);
      blend(leg.want, off * (1 - smoothstep(.915, 1, k)), x + s * across, below,
        z + lerp(lerp(lerp(-.344, -.842, reach), stride, rise), -.23, mount));
      blend(leg.bend, free, s * .15, lerp(.75, .25, rise), -1);
    }
    return this;
  }

  solve(m?: Moment, driver = true) {
    this.parked = !!m?.parked; this.inside = driver && !!m?.inside && this.air < .98;
    const chest = this.chest, head = this.head, o = chest.at;
    const ride = m ? 1 - this.air : 0, breathe = m ? ride * sin(m.time * 2.7 + (driver ? 0 : 2.5)) : 0;
    const side = m ? ride * m.push[0] : 0, brake = m ? ride * m.push[2] : 0;
    const lean = this.lean + .004 * brake + .009 * breathe, bank = this.bank + .004 * side;
    angles(this.hips, this.yaw, this.pitch, this.roll);
    angles(chest.q, this.twist, -lean, bank); turn(chest.q, this.hips, chest.q);
    if (this.trail) {
      // The farther grip limits how far back the rider can fly when the bars turn under them.
      let pull = 0;
      for (let i = 0; i < 2; i++) {
        const arm = this.arms[i], a = arm.top.at, b = arm.want;
        offset(a, o, chest.q, i ? .19 : -.19, .45, 0);
        const x = b[0] - a[0], y = b[1] - a[1], reach = sqrt(Math.max(0, (UPPER + LOWER) ** 2 - x * x - y * y));
        pull = Math.max(pull, a[2] - b[2] - reach);
      }
      pull = Math.min(this.trail, pull);
      o[2] -= pull; this.legs[0].want[2] -= pull; this.legs[1].want[2] -= pull;
    }
    offset(head.at, o, chest.q, 0, .64, -.032);
    const corner = m ? ride * clamp(m.car.wheels[0].steer * .76, -.34, .34) : 0;
    angles(head.q, this.look + corner, lean * .84 - this.nod - .004 * brake, -.55 * bank + .002 * side); turn(head.q, chest.q, head.q);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, arm = this.arms[i], leg = this.legs[i];
      offset(arm.top.at, o, chest.q, s * .19, .45, 0); offset(leg.top.at, o, this.hips, s * .092, 0, 0);
      arm.solve(UPPER, LOWER, this.yaw, this.air); leg.solve(THIGH, SHIN, this.yaw, this.air);
      const boot = this.boots[i]; if (boot) { set(boot.at, leg.end[0], leg.end[1], leg.end[2]); angles(boot.q, 0, ARCH, 0); turn(boot.q, leg.low.q, boot.q); }
    }
    return this.twirl[3] === 1 ? this : this.turn(this.twirl);
  }

  /** Turn the whole solved figure round the hips, e.g. for a somersault. */
  turn(q: Quat) {
    const o = this.chest.at;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i]; spin(p.at, o, q); turn(p.q, q, p.q);
    }
    for (let i = 0; i < 2; i++) { spin(this.arms[i].end, o, q); spin(this.legs[i].end, o, q); }
    return this;
  }

  pose(name: string) {
    const p = this.parts.get(name);
    return p && (this.parked || this.inside && p === this.head) ? null : p;
  }
}

function spin(a: V, o: V, q: Quat) { offset(a, o, q, a[0] - o[0], a[1] - o[1], a[2] - o[2]); }
