import type { CarId, Quat, Vec3 as V } from '../../contracts.ts';
import type { Node } from '../glb.ts';
import type { Part } from '../carmodel.ts';
import type { Arms, Pose } from '../arms.ts';
import { LOWER, SHIN, THIGH, UPPER } from '../shed/crew.ts';
import { bones } from './cut.ts';
import { inCar, type Outfit } from './wardrobe.ts';

type Pin = Pose & { stretch: number; hidden?: boolean };
const pin = (): Pin => ({ q: [0, 0, 0, 1], at: [0, 0, 0], stretch: 1 });
const origin: V = [0, 0, 0], still: Quat = [0, 0, 0, 1];
const { sin, cos, hypot, min, max } = Math;
// The bar is in the palm. The wrist of the wheel glove is at the end of the cuff instead.
const CUFF = .586 - UPPER;
const offset = (p: V, v: V, k = 1): V => [p[0] + k * v[0], p[1] + k * v[1], p[2] + k * v[2]];

/** The cutting pattern hangs straight down. Keep the elbow and knee exactly on the old pivots,
 * however long or short that made a particular sleeve. */
function hanging(p: Pin, a: V, b: V, length: number) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], d = hypot(x, y, z), q = p.q, l = hypot(x, z, d - y);
  p.at = a; p.stretch = d / length;
  if (l < 1e-8) { q[0] = 1; q[1] = q[2] = q[3] = 0; return; }
  q[0] = -z / l; q[1] = 0; q[2] = x / l; q[3] = (d - y) / l;
}
function about(p: Pin, x: number, back: boolean) {
  if (back) { p.q[0] = 0; p.q[1] = cos(x / 2); p.q[2] = -sin(x / 2); p.q[3] = 0; }
  else { p.q[0] = sin(x / 2); p.q[1] = p.q[2] = 0; p.q[3] = cos(x / 2); }
}

/** Position a cut round the seat the artist gave the car. The glass and the moving head still
 * belong to the car. A body may slope back a long way even with an upright helmet. */
class Seat {
  readonly rest = bones.map(pin);
  readonly pins = bones.map(pin);
  readonly pivot: V;
  readonly cloth: Outfit;
  readonly width: number;
  private elbows: V[] = [[0, 0, 0], [0, 0, 0]];

  constructor(id: CarId, nodes: Node[], parts: Part[], reader: boolean) {
    const who = reader ? 'reader' : 'pilot', root = 'seat_' + who + '_';
    const at = (n: string) => nodes.find(p => p.name === n)?.translation;
    const find = (k: string, fallback: V) => at('fit_' + who + '_' + k) ?? fallback;
    const pivot = this.pivot = at(reader ? 'crew_codriver' : 'crew_driver') ?? at('crew_one_head')!;
    const back = reader && id === 'cricket', low = id === 'tarn', tractor = id === 'bull';
    const hip = low ? offset(pivot, [0, -.13, -.018]) : pivot;
    const brow = offset(pivot, find('brow', [0, .625, .075]));
    const y = tractor ? reader ? .397 : .409 : max(.39, brow[1] - hip[1] - .101);
    const z = tractor ? reader ? .032 : .055 : (brow[2] - hip[2]) * (back ? -1 : 1) + .047;
    const tilt = Math.atan2(z, y), w = this.width = reader && id === 'gale' ? .83 : min(reader ? .94 : 1, max(.86, y / .474));
    const p = this.rest;
    p[0].at = hip; p[0].stretch = hypot(y, z) / .552; about(p[0], tilt, back);
    const index = new Map<string, number>();
    for (const bone of bones) {
      const name = root + bone;
      index.set(name, parts.length);
      parts.push({ name, at: origin, turn: still, axis: origin });
    }
    this.cloth = inCar(id, index, root, reader, w);
    if (!reader) {
      // No loose scarf in a car. Use its row for the distance from a standard gauntlet
      // to this car's wrist. Both gloves keep their fingers on the rim.
      const t = at('fit_wrist')!;
      this.cloth.joints.set([-t[1]/w-.104, t[2]/w-.114, -t[0]/w+.012], 44);
    }
    for (let s = -1; s <= 1; s += 2) {
      const arm = s < 0 ? 1 : 6, hand = s < 0 ? 12 : 13, k = back ? -s : s;
      const end = (name: string, fallback: V) => offset(pivot, find(name + (k < 0 ? '_L' : '_R'), fallback));
      const knee = end('knee', [k * .12, .082, -.45]);
      const boot = end('foot', [k * .10, -.09, -.916]);
      // The old shoe is a box on end, tipped forwards by .6 radians. The last lies flat.
      const angle = low || tractor ? .18 : Math.PI / 2 - (back ? 1.25 : .6);
      const foot = p[arm + 4], a = .057 * w;
      foot.at = offset(boot, [0, -a * cos(angle) - a * sin(angle), (back ? -1 : 1) * a * (cos(angle) - sin(angle))]);
      about(foot, angle, back); foot.stretch = w;
      hanging(p[arm + 2], offset(hip, [k * .092, 0, 0], w), knee, THIGH);
      hanging(p[arm + 3], knee, foot.at, SHIN);
      if (reader) {
        const elbow = end('elbow', [k * .25, .205, -.095]);
        const grip = end('hand', [k * .10, .24, -.315]);
        const top = offset(hip, [k * .18 * w, .45 * cos(tilt) * p[0].stretch, (back ? -1 : 1) * .45 * sin(tilt) * p[0].stretch]);
        hanging(p[arm], top, elbow, UPPER); hanging(p[arm + 1], elbow, grip, LOWER);
        hanging(p[hand], grip, offset(grip, offset(grip, elbow, -1)), 1);
        p[hand].stretch = w;
      }
    }
  }
  /** The reader's hands stay on the book when it swings, including in last frame's positions. */
  lean(q: Quat, driving: boolean) {
    const x = this.pivot[0], y = this.pivot[1], s = q[2], c = q[3], cos = 1 - 2 * s * s, sin = 2 * s * c;
    for (let i = 0; i < this.rest.length; i++) {
      if (driving && (i === 1 || i === 2 || i === 6 || i === 7 || i >= 12)) continue;
      const a = this.rest[i], b = this.pins[i], dx = a.at[0] - x, dy = a.at[1] - y;
      b.at[0] = x + dx * cos - dy * sin; b.at[1] = y + dx * sin + dy * cos; b.at[2] = a.at[2];
      b.q[0] = c * a.q[0] - s * a.q[1]; b.q[1] = c * a.q[1] + s * a.q[0]; b.q[2] = c * a.q[2] + s * a.q[3]; b.q[3] = c * a.q[3] - s * a.q[2];
      b.stretch = a.stretch;
    }
  }
  drive(a: Arms, held: Pose[]) {
    for (let i = 0; i < 2; i++) {
      const top = held[i * 3], hand = held[i * 3 + 2], elbow = this.elbows[i], [x, y, z, w] = top.q;
      elbow[0] = top.at[0] + (1 - 2 * (y * y + z * z)) * a.upper;
      elbow[1] = top.at[1] + 2 * (x * y + w * z) * a.upper;
      elbow[2] = top.at[2] + 2 * (x * z - w * y) * a.upper;
      const j = i ? 1 : 6, glove = this.pins[i ? 12 : 13], q = hand.q, b = glove.q;
      hanging(this.pins[j], top.at, elbow, UPPER); hanging(this.pins[j + 1], elbow, held[i * 3 + 1].at, CUFF);
      // The bar runs along X through the palm. On the wheel this is the negative tangent,
      // with the thumb on the high side of the rim and the back of the hand to the outside.
      glove.at = hand.at; glove.stretch = this.width;
      b[0] = (q[3] + q[0] - q[1] + q[2]) * .5; b[1] = (-q[3] + q[0] + q[1] + q[2]) * .5;
      b[2] = (-q[3] - q[0] - q[1] + q[2]) * .5; b[3] = (q[3] - q[0] + q[1] + q[2]) * .5;
    }
  }
}

/** Extra rows follow the vehicle parts only when drawing. They never take a number away from
 * a window, a wheel or a loose part of a cab. Each Rig copies them before the next pose. */
export class Cabin {
  readonly first: number;
  readonly parts: Part[];
  readonly pilot: Seat;
  readonly reader?: Seat;
  readonly crew: Outfit[];
  constructor(id: CarId, nodes: Node[], parts: Part[]) {
    this.parts = parts.slice(); this.first = parts.length;
    this.pilot = new Seat(id, nodes, this.parts, false);
    this.crew = [this.pilot.cloth];
    if (nodes.some(n => n.name === 'crew_codriver')) {
      this.reader = new Seat(id, nodes, this.parts, true);
      this.crew.push(this.reader.cloth);
    }
  }
  arrange(arms: Arms, held: Pose[], lean: Quat) {
    this.pilot.lean(lean, true);
    this.reader?.lean(lean, false);
    this.pilot.drive(arms, held);
  }
  pose(i: number, parked: boolean, alone: boolean, inside: boolean): Pin | null {
    if (parked) return null;
    const k = i - this.first;
    if (k >= bones.length) return alone ? null : this.reader!.pins[k - bones.length];
    // Even unseen, the chest still carries the armhole alongside the camera.
    const p = this.pilot.pins[k];
    if (!k) p.hidden = inside;
    return p;
  }
}
