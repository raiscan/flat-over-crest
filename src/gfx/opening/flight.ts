import type { Vec3 } from '../../contracts.ts';
import type { View } from '../frame.ts';
import { CORD, LAMP, PAPER, SCALE, score } from './score.ts';
import type { Land } from './work.ts';

const { cos, sin, hypot } = Math;
/** Second, eye, subject, vertical field and bank. All distances on the table until the lens goes on. */
type Mark = [number, number, number, number, number, number, number, number, number];
function orbit(t: number, centre: Vec3, bearing: number, pitch: number, span: number, bank = 0, field = .48): Mark {
  const d = span / (2 * Math.tan(field / 2)), r = d * cos(pitch), [x, y, z] = centre;
  return [t, x + r * sin(bearing), y + d * sin(pitch), z + r * cos(bearing), x, y, z, field, bank];
}
function visit(t: number, land: Land, angle: number, pitch: number, span: number, bank = 0, lift = 0) {
  const [x, y, z] = score[land].centre; return orbit(t, [x, y + lift, z], angle, pitch, span, bank);
}
const cottage: Vec3 = [PAPER[0], .49, PAPER[1]], green: Vec3 = [0, .53, 0];
const route: Mark[] = [
  orbit(0, CORD, .35, -.26, .88), orbit(1.5, CORD, .18, -.25, 1.35),
  orbit(3.75, LAMP, .4, -.25, 3.65, -.06), orbit(6, LAMP, -.38, -.08, 3.25, .03),
  orbit(7.5, LAMP, -1.12, .18, 1.2, .16), [8.5, -1.04, 5.14, .38, -4.47, 1.36, 4.85, .72, .3],
  [9.75, -4.96, 1.25, 4.75, -5.61, .04, 5.45, .8, .14],
  [10.5, -5.45, .54, 5.7, -4.56, .13, 3.78, .78, -.12],
  [11.25, -3.99, .95, 3.27, -.7, .42, .2, .69, -.17],
  orbit(12, [-.9,.29,-.34], -.42, .43, 1.97, -.06), orbit(12.75, cottage, -.32, .235, .89),
  orbit(14.45, cottage, .69, .25, 1.01), orbit(15.75, [-.18,.88,-.76], .75, .32, 1.55),
  orbit(18, [-1.68,.52,.63], .42, .31, 1.26), orbit(20.25, [.56,.54,.48], -.32, .27, 1.38),
  orbit(22.5, green, -.48, .51, 3.1, .04), orbit(23.45, [-2.69,.6,.28], .5, .25, 1.65, .094),
  visit(24, 'mainland', .7, .4, 2.68), visit(26, 'mainland', .25, .17, 1.8, 0, .2),
  visit(29.15, 'mainland', -.38, .33, 2.42, -.056, .33),
  visit(30, 'coast', .64, .32, 1.52, .09, -.34), visit(30.85, 'coast', .35, .21, 1.46, .023, -.23),
  visit(32.25, 'coast', -.28, .14, 1.94, 0, .028), visit(32.62, 'coast', -.52, .21, 2.08, -.066, .028),
  visit(33.18, 'glen', -.72, .32, 2.34, -.13), visit(35.4, 'glen', -.12, .44, 2.05),
  visit(36.2, 'fjell', -.59, .47, 2.87, -.11), visit(38.4, 'fjell', -.03, .25, 2.23),
  visit(41.22, 'fjell', .55, .32, 2.72, .04, .28), visit(42.1, 'noel', -.4, .41, 2.74),
  visit(44.7, 'noel', .08, .14, 1.98), visit(47, 'noel', .73, .32, 2.77, .11, .35),
  orbit(48.35, LAMP, 1.39, -.36, 3.56, .25), orbit(50.6, LAMP, .34, -.08, 1.8, .07),
  orbit(52.6, LAMP, -.67, .26, 3.6, -.25), [53.42, 1.2, 5.9, -.9, 4.71, .95, -3, .7, -.18],
  visit(54.28, 'jarvi', -.65, .85, 2.81), visit(56.8, 'jarvi', .29, .72, 1.87),
  visit(59.3, 'jarvi', 1.04, .54, 2.4, -.064), visit(60.15, 'col', .73, .43, 2.83),
  visit(62.42, 'col', -.56, .32, 2.29, .12, .23), visit(63.2, 'sakura', -.44, .35, 2.31, .12),
  visit(65.23, 'sakura', .43, .26, 2.4), visit(66.2, 'outback', 1.04, .54, 2.73, -.1),
  visit(68.42, 'outback', .12, .25, 2.17), visit(69.23, 'terra', .72, .34, 2.51, .11),
  visit(71.35, 'terra', -.34, .22, 2.23), visit(72.12, 'savanna', .44, .34, 2.31, .1), visit(73.55, 'savanna', .07, .19, 2.19, 0, .075),
  visit(74.43, 'savanna', -.23, .21, 2.23, 0, .13), visit(75.22, 'island', .31, .72, 2.54, .15),
  visit(77.21, 'island', -.22, .93, 3.18, .04), visit(78.2, 'lava', .68, .55, 3.25, .15),
  visit(80.23, 'lava', .18, .2, 2.04, 0, .2), visit(82.5, 'lava', -.47, .24, 2.74, -.06, .48),
  visit(83.4, 'lava', -.66, .47, 4.1), orbit(85.56, green, -.21, 1.03, 16.8, .01, .79),
  orbit(87, green, .02, 1.19, 16.55, 0, .72), orbit(87.94, [-.25,5.65,.68], .1, .17, 4.79, -.025),
  orbit(88.5, [-.25,5.65,.68], .041, .05, 4.47), orbit(90.27, [-.25,5.65,.68], -.028, -.024, 4.2), orbit(91.5, CORD, -.28, .1, 1.04),
  orbit(94.5, CORD, -.34, .08, .7), orbit(96, CORD, -.34, .08, .7),
];

// A shared tangent either side of a mark. Stop at a reversal instead of swinging past a small subject.
function slope(i: number, k: number) {
  if (!i || i === route.length - 1) return 0;
  const a = route[i-1], b = route[i], c = route[i+1];
  const left = (b[k] - a[k]) / (b[0] - a[0]), right = (c[k] - b[k]) / (c[0] - b[0]);
  return left * right <= 0 ? 0 : 2 * left * right / (left + right);
}
function between(t: number, out: Mark) {
  let i = 0;
  while (i < route.length - 2 && route[i+1][0] < t) i++;
  const a = route[i], b = route[i+1], d = b[0] - a[0], u = Math.min(1, Math.max(0, (t - a[0]) / d)), v = 1 - u;
  for (let k = 1; k < 9; k++) out[k] = a[k] + (b[k] - a[k]) * u * u * (3 - 2 * u)
    + d * u * v * (v * slope(i, k) - u * slope(i+1, k));
}
export interface Look { work?: Land; angle?: number; pitch?: number; span?: number; aim?: Vec3 }
export class Flight {
  readonly eye: Vec3 = [0,0,0]; readonly right: Vec3 = [1,0,0]; readonly up: Vec3 = [0,1,0]; readonly back: Vec3 = [0,0,1];
  focus = 0; fov = 0;
  private mark: Mark = [0,0,0,0,0,0,0,0,0];
  private fixed: boolean;
  constructor(look: Look = {}) {
    this.fixed = !!look.work;
    if (look.work) {
      const p = score[look.work];
      this.mark = orbit(0, look.aim ?? p.centre, look.angle ?? p.angle, look.pitch ?? .37, look.span ?? p.span, 0, .42);
    }
  }
  at(t: number) {
    const m = this.mark; if (!this.fixed) between(t, m);
    const dx = m[1] - m[4], dy = m[2] - m[5], dz = m[3] - m[6], reach = hypot(dx, dy, dz);
    const h = hypot(dx, dz) || 1, a = dx / h, b = dz / h, c = cos(m[8]), s = sin(m[8]), f = dy / reach;
    this.right[0] = b*c - a*f*s; this.right[1] = h/reach*s; this.right[2] = -a*c - b*f*s;
    this.up[0] = -b*s - a*f*c; this.up[1] = h/reach*c; this.up[2] = a*s - b*f*c;
    for (let i = 0; i < 3; i++) {
      this.back[i] = (m[i+1] - m[i+4]) / reach; this.eye[i] = m[i+1] * SCALE;
    }
    this.focus = reach * SCALE; this.fov = m[7]; return this;
  }
  set(view: View) {
    view.basis(this.eye, this.right, this.up, this.back); view.fov = this.fov; view.near = .061;
  }
  sound(p: Vec3) {
    const dx = p[0]*SCALE - this.eye[0], dy = p[1]*SCALE - this.eye[1], dz = p[2]*SCALE - this.eye[2];
    const dot = (v: Vec3) => dx*v[0] + dy*v[1] + dz*v[2];
    const w = Math.max(.01, -dot(this.back)) * Math.tan(this.fov / 2) * 16/9;
    return { x: Math.max(-1, Math.min(1, dot(this.right) / w)), distance: hypot(dx, dy, dz) };
  }
}
