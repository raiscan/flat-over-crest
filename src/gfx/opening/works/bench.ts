/** Everything is measured on the map. Boxes and turned pieces start at their foot, wheels at the axle. */
import type { Vec3 } from '../../../contracts.ts';
import { Kit, Material, tau } from '../../atlas/kit.ts';
import { Pose, type Axis, type Put } from '../motion.ts';
export { tau };
const { sin, cos, PI, min, max } = Math;

// The top byte on the tin tells the painter how to finish it. A plain RGB number gives satin paint.
export const enum Finish { Paint, Brass, Steel, Wood, Enamel, Felt, Glow, Glass }
const tin = (f: Finish) => (rgb: number) => rgb + f * 0x1000000;
export const brass = tin(Finish.Brass), steel = tin(Finish.Steel), wood = tin(Finish.Wood), enamel = tin(Finish.Enamel);
export const felt = tin(Finish.Felt), glow = tin(Finish.Glow), glass = tin(Finish.Glass);
export const GOLD = brass(0xf2ba60), BLUE = steel(0x526373), OAK = wood(0xb66b34), NICKEL = steel(0xcbd6cf);

export class Bench extends Kit {
  readonly names = ['fixed'];
  private id = 0;
  private frame = new Pose();
  private point: Vec3 = [0, 0, 0];
  constructor(readonly small: boolean) { super(); }

  piece(name: string, draw: () => void): number {
    const back = this.id, id = this.id = this.names.push(name) - 1;
    draw(); this.id = back; return id;
  }
  /** Draw in a local frame. Its origin, after turning, goes to (x,y,z). */
  at(x: number, y: number, z: number, axis: Axis, angle: number, draw: () => void) {
    const back = this.frame; this.frame = new Pose().turn(axis, angle).shift(x, y, z).follow(back);
    draw(); this.frame = back;
  }
  override vertex(x: number, y: number, z: number, colour: number, _kind = Material.Paint, tint = 1) {
    const p = this.frame.point(x, y, z, this.point);
    return super.vertex(p[0], p[1], p[2], colour & 0xffffff, Material.Paint, tint, this.id, colour >>> 24);
  }
  cylinder(x: number, y: number, z: number, radius: number, h: number, colour: number, n = this.small ? 12 : 32, end = radius) {
    this.lathe(x, y, z, radius, h, end, colour, Material.Paint, n);
    const centre = this.vertex(x, y, z, colour);
    for (let i = 0; i < n; i++) this.face(centre, centre - 2 * n + i * 2, centre - 2 * n + (i + 1) % n * 2);
  }
  /** The lathe laid on its side. The spindle is parallel to Z, centred between the two faces. */
  disc(x: number, y: number, z: number, r: number, thick: number, colour: number, n = this.small ? 10 : 28) {
    this.at(x, y, z - thick / 2, 'x', PI / 2, () => this.cylinder(0, 0, 0, r, thick, colour, n));
  }
  board(x: number, y: number, z: number, w: number, h: number, d: number, colour = OAK, bevel = .008) {
    const b = min(bevel, w * .24, h * .38, d * .24);
    if (b <= 0 || this.small && b < .006) return this.box(x, y, z, w, h, d, colour);
    let first = 0;
    for (let j = 0; j < 4; j++) {
      const lip = j === 0 || j === 3 ? b * .8 : 0, a = w / 2 - lip, c = d / 2 - lip, e = b - lip * .6;
      const v = y + [0, b, h - b, h][j];
      for (const [u, t] of [[-a+e,-c],[a-e,-c],[a,-c+e],[a,c-e],[a-e,c],[-a+e,c],[-a,c-e],[-a,-c+e]]) {
        first = this.vertex(x + u, v, z + t, colour, Material.Paint, lip ? 1 : 1.04) - 7;
      }
      if (j) for (let i = 0; i < 8; i++) {
        const p = first + i, q = first + (i + 1) % 8; this.face(p - 8, p, q, q - 8);
      }
      if (lip) for (let i = 1; i < 7; i++) this.face(first, first + i, first + i + 1);
    }
  }
  /** Washer or rim in the XY plane. */
  ring(x: number, y: number, z: number, inner: number, outer: number, depth: number, colour = GOLD, n = this.small ? 20 : 56) {
    for (let i = 0; i < n; i++) this.rim(x, y, z, inner, outer, depth, colour, tau * i / n, i, n);
  }
  private rim(x: number, y: number, z: number, inner: number, outer: number, depth: number, colour: number, a: number, i: number, n: number) {
    const c = cos(a), s = sin(a), b = min(.003, depth * .19, (outer - inner) * .28), d = depth / 2;
    const section = this.small ? [[inner, -d], [outer, -d], [outer, d], [inner, d]]
      : [[inner, -d], [outer-b, -d], [outer, -d+b], [outer, d-b], [outer-b, d], [inner, d]];
    let start = 0;
    for (const [r, h] of section) start = this.vertex(x + r * c, y + r * s, z + h, colour);
    const k = section.length, next = i + 1 < n ? k : (1 - n) * k; start -= k - 1;
    for (let j = 0; j < k; j++) {
      const p = start + j, q = start + (j + 1) % k; this.face(p, q, q + next, p + next);
    }
  }
  /** A slotted head looking towards +Z. */
  bolt(x: number, y: number, z: number, r = .013, colour = NICKEL, turn = .46) {
    this.disc(x, y, z, r, r * .56, colour, this.small ? 6 : 12);
    if (!this.small) this.at(x, y, z + r * .29, 'z', turn, () => this.box(0, -r * .1, 0, r * 1.54, r * .2, r * .045, 0x271e1a));
  }

  /** Twenty degree involute. A tooth on +X at zero. Two wheels mesh at the sum of their pitch radii. */
  gear(x: number, y: number, z: number, teeth: number, m: number, depth = .035, colour = GOLD, phase = 0) {
    const r = radius(teeth, m), root = r - 1.22 * m, inside = root * .78, base = r * cos(pressure);
    const flank = (v: number) => {
      const a = Math.acos(min(1, base / v));
      return (PI / 4 - .034) * m / r + Math.tan(pressure) - pressure - (Math.tan(a) - a);
    };
    const tip = r + m, heel = max(base, root), land = min(flank(heel), 2.9 / teeth);
    const points = this.small ? [[root,-land],[tip,-flank(tip)],[tip,flank(tip)],[root,land]]
      : [[root,-land],[heel,-land],[r,-flank(r)],[tip,-flank(tip)],[tip,flank(tip)],[r,flank(r)],[heel,land],[root,land]];
    let i = 0;
    for (let j = 0; j < teeth; j++) for (const [v, a] of points)
      this.rim(x, y, z, inside, v, depth, colour, phase + tau * j / teeth + a, i++, teeth * points.length);
    const arms = teeth < 16 ? 3 : 4;
    for (let j = 0; j < arms; j++) this.at(x, y, z, 'z', phase + j * PI / arms, () =>
      this.box(0, -r * .075, 0, inside * 2.08, r * .15, depth * .65, colour));
    this.disc(x, y, z, r * .32, depth * 1.28, colour, this.small ? 8 : 16);
    this.bolt(x, y, z + depth * .66, min(r * .19, depth * .5), BLUE, phase);
    return r;
  }
  /** Pitch line X, first gap Y. Faces left towards a pinion at x-radius. */
  rack(x: number, y: number, z: number, teeth: number, m: number, depth = .035, colour = GOLD) {
    const pitch = PI * m, root = x + 1.22 * m, tip = x - m;
    const a = m * (PI / 4 + 1.22 * Math.tan(pressure) - .035), b = m * (PI / 4 - Math.tan(pressure) - .035);
    this.box(root + m * .87, y, z, m * 1.74, teeth * pitch, depth, colour);
    for (let i = 0; i < teeth; i++) {
      const u = y + pitch * (i + .5);
      this.at(0, 0, z, 'y', 0, () => {
        let v = 0;
        for (const h of [-depth / 2, depth / 2]) {
          v = this.vertex(root, u - a, h, colour); this.vertex(tip, u - b, h, colour);
          this.vertex(tip, u + b, h, colour); this.vertex(root, u + a, h, colour); this.face(v, v + 1, v + 2, v + 3);
        }
        for (let j = 0; j < 3; j++) this.face(v + j, v + j + 1, v + j - 3, v + j - 4);
      });
    }
  }

  /** A right-handed lift screw along Y. One positive turn raises the captive nut by lead. */
  screw(x: number, y: number, z: number, r: number, h: number, lead: number, colour = GOLD) {
    this.cylinder(x, y, z, r * .73, h, colour, this.small ? 8 : 18);
    const n = Math.ceil(h / lead * (this.small ? 9 : 18)), w = min(r * .27, lead * .23);
    for (let i = 0; i <= n; i++) {
      const v = h * i / n, a = tau * v / lead;
      const q = this.vertex(x + r * .71 * cos(a), y + v - w, z + r * .71 * sin(a), colour);
      this.vertex(x + r * cos(a), y + v, z + r * sin(a), colour);
      this.vertex(x + r * .71 * cos(a), y + v + w, z + r * .71 * sin(a), colour);
      if (i) { this.face(q - 3, q - 2, q + 1, q); this.face(q - 2, q - 1, q + 2, q + 1); }
    }
  }
  cam(x: number, y: number, z: number, r: number, eccentric: number, depth: number, colour = GOLD) {
    this.disc(x + eccentric, y, z, r, depth, colour); this.bolt(x, y, z + depth / 2, r * .18);
  }
  /** Piano hinge along X. */
  hinge(x: number, y: number, z: number, width: number, r = .012, colour = GOLD) {
    this.rod([x-width*.55,y,z], [x+width*.55,y,z], r * .46, BLUE);
    for (let j = -1; j <= 1; j++) {
      const u = x + width * j / 3;
      this.rod([u-width*.155,y,z], [u+width*.155,y,z], r, colour);
      this.box(u, y - r, z + (j ? -1 : 1) * r * 1.8, width * .31, r * .5, r * 3.6, colour);
    }
  }
  /** Two crossing arms with sliding feet. Give the returned function a height in [0, length]. */
  scissors(name: string, x: number, y: number, z: number, length: number, w = .028, colour = BLUE) {
    const sides = [-1, 1].map(sign => this.piece(name + sign, () => {
      this.board(x, y - w / 2, z + sign * w * .39, length, w, w * .65, colour, w * .12);
      for (const u of [-.46, 0, .46]) this.bolt(x + length * u, y, z + sign * w * .39 + w * .34, w * .47, GOLD);
    }));
    return (put: Put, height: number) => {
      const a = Math.asin(min(1, max(0, height / length)));
      for (let i = 0; i < 2; i++) put(sides[i]).turn('z', i ? a : -a, x, y, z).shift(0, height / 2, 0);
    };
  }
  /** A hanging fall of alternating links. Move the whole piece with the weight. */
  chain(x: number, y: number, z: number, links: number, pitch = .045, colour = BLUE) {
    for (let i = 0; i < links; i++) this.at(x, y + pitch * i, z, 'y', (i % 2 ? .5 : 0) * PI, () => {
      this.ring(0, 0, 0, pitch * .55, pitch * .69, pitch * .18, colour, this.small ? 6 : 10);
    });
  }
}

const pressure = PI / 9;
export const radius = (teeth: number, module: number) => teeth * module / 2;
/** Phase of wheel B to the right of A. Both angles are about +Z, in radians. */
export const mesh = (teethA: number, teethB: number, angleA: number) => PI - (PI + angleA * teethA) / teethB;
