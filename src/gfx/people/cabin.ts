import type { CarId, Quat, Vec3 as V } from '../../contracts.ts';
import type { Node } from '../glb.ts';
import type { Part } from '../carmodel.ts';
import type { Arms, Pose } from '../arms.ts';
import { LOWER, SHIN, THIGH, UPPER } from '../shed/crew.ts';
import { monsterFrame, prizeScale } from '../../shared/monsters.ts';
import { bones, CUFF } from './cut.ts';
import { inCar, type Outfit } from './wardrobe.ts';

type Pin = Pose & { stretch: number; hidden?: boolean };
const pin = (): Pin => ({ q: [0, 0, 0, 1], at: [0, 0, 0], stretch: 1 });
const origin: V = [0, 0, 0], still: Quat = [0, 0, 0, 1];
const { sin, cos, hypot, min, max } = Math;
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
  private readonly restAngle = Math.PI / 6;
  private readonly bends: V[] = [[0, 0, 0], [0, 0, 0]];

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
    const truck = monsterFrame(id), tilt = Math.atan2(z, y);
    const w = this.width = truck ? id === 'moonster' ? prizeScale : 1 : reader && id === 'gale' ? .83 : min(reader ? .94 : 1, max(.86, y / .474));
    const p = this.rest;
    p[0].at = hip; p[0].stretch = hypot(y, z) / .552; about(p[0], tilt, back);
    const index = new Map<string, number>();
    for (const bone of bones) {
      const name = root + bone;
      index.set(name, parts.length);
      parts.push({ name, at: origin, turn: still, axis: origin });
    }
    this.cloth = inCar(id, index, root, reader, w);
    if (truck) {
      if (id === 'moonster') this.restAngle = Math.PI / 4;
      this.truck(reader); return;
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
  /** The truck kit draws the cab about the floor under the helmet. Keep the elbows on the old pins. */
  private truck(reader: boolean) {
    const p = reader ? this.rest : this.pins, w = this.width, at = (x: number, y: number, z: number) => offset(this.pivot, [x, y-.744, z], w);
    p[0].at = at(0, .185, .041); p[0].stretch = .795*w; about(p[0], -.035, false);
    for (let s = -1; s <= 1; s += 2) {
      const arm = s < 0 ? 1 : 6, glove = p[s < 0 ? 12 : 13];
      // Tuck the padded knee under the rim without moving the foot on its pedal.
      const thigh = at(s*.11,.185,.05), knee = reader ? at(s*.13,.19,-.395) : at(s*.15,.16,-.427);
      const shoe = p[arm+4];
      shoe.at = at(s*.128, .009, reader ? -.52 : -.594); shoe.stretch = w;
      hanging(p[arm+2], thigh, knee, THIGH); hanging(p[arm+3], knee, shoe.at, SHIN);
      const elbow = reader ? at(s*.212,.279,-.021) : at(s*.238,.328,-.109);
      hanging(p[arm], at(s*.18,.53,.025), elbow, UPPER);
      if (reader) {
        const hand = at(s*.14, .309, -.263);
        hanging(p[arm+1], elbow, hand, LOWER);
        hanging(glove, hand, offset(hand, offset(hand,elbow,-1)), 1);
      } else p[arm+1].at = elbow;
      glove.stretch = w;
    }
  }
  /** Start high on the wheel. Let the rim slide through the fingers at the end of the reach.
   * The wrist sits on the circle where two spheres meet, one about the elbow and one
   * about the grip. Pick the point nearest the natural lie of the gauntlet. */
  steer(turn: number) {
    const w = this.width, rest = this.restAngle;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, g = this.pins[12+i], sleeve = this.pins[i ? 7 : 2], e = sleeve.at;
      // Let go before the cuff reaches the knee. Lift a little as a spoke comes round.
      const room = s*turn > 0 ? .91-rest : rest-.345;
      const at = rest + room * Math.tanh(s*turn/room), phase = (i ? at : Math.PI-at) - turn;
      const near = max(Math.abs(cos(phase))*sin(1.63) + sin(phase)*cos(1.63), -sin(phase));
      const ease = min(1, max(0, (near-.840)/.068)), open = ease*ease*(3-2*ease);
      const t = at + .073*open, c = cos(t), a = sin(t), half = .5 * (i ? t : Math.PI-t);
      // A wheel glove keeps the size of the suit. Its spare length carries the finger bend.
      g.stretch = 1 + open;
      const h = g.at, q = g.q;
      h[0] = e[0]+w*s*(.166*c-.238); h[1] = e[1]+w*(.077+.166*a); h[2] = e[2]-.278*w;
      q[0] = q[3] = .5*(cos(half)+sin(half)); q[1] = q[2] = .5*(sin(half)-cos(half));

      // Unit direction from grip to elbow in the frame of the rim. All lengths below are before scaling.
      const dx = .238*c-.077*a-.166, dy = -.238*a-.077*c, d = hypot(dx,dy,.278);
      const x = dx/d, y = dy/d, z = .278/d, r2 = .012**2+.104**2+.114**2;
      // Project (-1,-5,4) onto that circle to clear the knee and gear lever.
      const along = (d*d + r2 - .232**2)/(2*d), dot = -x-5*y+4*z;
      const side = Math.sqrt(max(0,r2-along*along)/(1 + 5*5 + 4*4 - dot*dot));
      const radial = x*(along-side*dot)-side, tangent = y*(along-side*dot)-5*side;
      const wrist = this.bends[i];
      wrist[0] = h[0]+w*s*(radial*c-tangent*a); wrist[1] = h[1]+w*(radial*a+tangent*c);
      wrist[2] = h[2]+w*(z*(along-side*dot)+4*side);
      hanging(sleeve, e, wrist, CUFF);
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
      const top = held[i * 3], hand = held[i * 3 + 2], elbow = this.bends[i], [x, y, z, w] = top.q;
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
