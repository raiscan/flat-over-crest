/** Ten pieces per person. The coat turns at the hips, the trousers turn at either side of them. Everything here is in the machine's frame. */
import type { Quat, Vec3 as V } from '../../contracts.ts';
import { clamp } from '../../shared/mathx.ts';
import type { Moment, Place } from './index.ts';

/** Length to the centre of the grip and to the underside of the boot. The drawings in art/range/crew.ts use the same rule. */
export const UPPER = .315, LOWER = .345, THIGH = .435, SHIN = .50;
const { sin, cos, sqrt, atan2 } = Math;
const point = (): V => [0, 0, 0];
const place = (): Place => ({ at: point(), q: [0, 0, 0, 1] });
const set = (a: V, x: number, y: number, z: number) => { a[0] = x; a[1] = y; a[2] = z; };

function angles(q: Quat, yaw: number, pitch: number, roll: number) {
  const a = sin(yaw * .5), b = cos(yaw * .5), c = sin(pitch * .5), d = cos(pitch * .5), e = sin(roll * .5), f = cos(roll * .5);
  q[0] = b * c * f + a * d * e; q[1] = a * d * f - b * c * e; q[2] = b * d * e - a * c * f; q[3] = b * d * f + a * c * e;
}
function turn(q: Quat, a: Quat, b: Quat) {
  const x = b[0], y = b[1], z = b[2], w = b[3];
  q[0] = a[3] * x + a[0] * w + a[1] * z - a[2] * y; q[1] = a[3] * y + a[1] * w + a[2] * x - a[0] * z;
  q[2] = a[3] * z + a[2] * w + a[0] * y - a[1] * x; q[3] = a[3] * w - a[0] * x - a[1] * y - a[2] * z;
}
function offset(out: V, o: V, q: Quat, x: number, y: number, z: number) {
  const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x);
  set(out, o[0] + x + q[3] * a + q[1] * c - q[2] * b, o[1] + y + q[3] * b + q[2] * a - q[0] * c, o[2] + z + q[3] * c + q[0] * b - q[1] * a);
}

// All four limbs are drawn down -Y. Keep the boots pointing ahead however far out the knees go.
function aim(q: Quat, a: V, b: V, yaw: number) {
  const dx = b[0] - a[0], y = b[1] - a[1], dz = b[2] - a[2], x = dx * cos(yaw) - dz * sin(yaw), z = dx * sin(yaw) + dz * cos(yaw);
  angles(q, yaw, atan2(-z, -y), atan2(x, sqrt(y * y + z * z)));
}

class Limb {
  readonly top = place(); readonly low = place();
  readonly want = point(); readonly bend = point(); readonly end = point();

  solve(a: number, b: number, yaw: number) {
    const root = this.top.at, joint = this.low.at, end = this.end, p = this.bend;
    let x = this.want[0] - root[0], y = this.want[1] - root[1], z = this.want[2] - root[2];
    const r = sqrt(x * x + y * y + z * z);
    if (r > 1e-8) { x /= r; y /= r; z /= r; } else { y = -1; x = z = 0; }
    // The elbow lies on a circle round the shoulder-to-grip line. Take the point nearest the hint.
    const d = clamp(r, b - a + .001, a + b), along = (a * a - b * b + d * d) / (2 * d);
    const dot = p[0] * x + p[1] * y + p[2] * z;
    let u = p[0] - dot * x, v = p[1] - dot * y, w = p[2] - dot * z;
    if (u * u + v * v + w * w < 1e-10) {
      if (Math.abs(x) < .8) { u = 0; v = z; w = -y; } else { u = y; v = -x; w = 0; }
    }
    const h = sqrt(Math.max(0, a * a - along * along) / (u * u + v * v + w * w));
    set(joint, root[0] + x * along + h * u, root[1] + y * along + h * v, root[2] + z * along + h * w);
    set(end, root[0] + x * d, root[1] + y * d, root[2] + z * d);
    aim(this.top.q, root, joint, yaw); aim(this.low.q, joint, end, yaw);
  }
}

export class Figure {
  private readonly parts = new Map<string, Place>();
  private readonly list: Place[] = [];
  private readonly chest = place(); private readonly head = place();
  private readonly arms = [new Limb(), new Limb()]; private readonly legs = [new Limb(), new Limb()];
  private readonly hips: Quat = [0, 0, 0, 1];
  private parked = false; private inside = false;
  yaw = 0; pitch = 0; roll = 0; // hips, as on the machine
  lean = 0; bank = 0; twist = 0; // forward, left, left
  look = 0; nod = 0; // left, down

  constructor(prefix: string) {
    const part = (name: string, p: Place) => { this.list.push(p); this.parts.set('crew_' + prefix + '_' + name, p); };
    part('chest', this.chest); part('head', this.head);
    for (let i = 0; i < 2; i++) {
      const s = i ? '_R' : '_L', arm = this.arms[i], leg = this.legs[i];
      part('arm' + s, arm.top); part('sleeve' + s, arm.low); part('thigh' + s, leg.top); part('shin' + s, leg.low);
    }
  }

  /** Start afresh each picture. Put the hips nine centimetres above the cushion. */
  seated(x: number, y: number, z: number) {
    set(this.chest.at, x, y, z);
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
  /** After solving, for anything that has to stay in a hand or under a foot. */
  grip(s: number) { return this.arms[+(s > 0)].end; }
  sole(s: number) { return this.legs[+(s > 0)].end; }

  solve(m?: Moment, driver = true) {
    this.parked = !!m?.parked; this.inside = driver && !!m?.inside;
    const chest = this.chest, head = this.head, o = chest.at;
    const breathe = m ? sin(m.time * 2.7 + (driver ? 0 : 2.5)) : 0, side = m ? m.push[0] : 0, brake = m ? m.push[2] : 0;
    const lean = this.lean + .004 * brake + .009 * breathe, bank = this.bank + .004 * side;
    angles(this.hips, this.yaw, this.pitch, this.roll);
    angles(chest.q, this.twist, -lean, bank); turn(chest.q, this.hips, chest.q);
    offset(head.at, o, chest.q, 0, .64, -.032);
    const corner = m ? clamp(m.car.wheels[0].steer * .76, -.34, .34) : 0;
    angles(head.q, this.look + corner, lean * .84 - this.nod - .004 * brake, -.55 * bank + .002 * side); turn(head.q, chest.q, head.q);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, arm = this.arms[i], leg = this.legs[i];
      offset(arm.top.at, o, chest.q, s * .19, .45, 0); offset(leg.top.at, o, this.hips, s * .092, 0, 0);
      arm.solve(UPPER, LOWER, this.yaw); leg.solve(THIGH, SHIN, this.yaw);
    }
    return this;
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
