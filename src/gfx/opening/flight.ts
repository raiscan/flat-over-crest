import type { Vec3 } from '../../contracts.ts';
import type { View } from '../frame.ts';
import { CORD, LAMP, PAPER, SCALE, score } from './score.ts';
import { endOfCord } from './actor.ts';
import { ease } from './motion.ts';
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
  // Start close enough for the braid and the turned acorn. Follow part of its first swing.
  orbit(0, [CORD[0]+.017,CORD[1]-.052,CORD[2]], .61, -.335, .303, -.095),
  orbit(.55, [CORD[0]+.084,CORD[1]-.028,CORD[2]], .50, -.29, .46, -.066),
  orbit(1.5, CORD, .28, -.24, .8, -.025),
  orbit(2.33, [.28,5.18,-.18], .82, -.22, 2.45, -.12),
  orbit(4.16, LAMP, .48, -.23, 3.99, -.057), orbit(5.9, LAMP, -.14, -.036, 3.58, .064),
  // The maker left the mug one diameter from its stain. Pull right back under the lamp,
  // then come down the enamel from the lip to the mark on the varnish.
  [6.89, -.3,5.518,1.221, -.837,5.43,.357, .558,.033],
  [7.2, -.384,5.426,1.131, -.84,5.43,.36, .546,.006],
  [7.409, -.51,5.89,2.829, -1.283,5.243,.623, .731,.016],
  [7.84, -.63,8.274,10.128, -.32,.18,1.489, 1.285,.026],
  [8.26, -.95,8.84,11.01, -.475,.12,1.158, 1.24,.055],
  [8.54, -1.31,8.59,10.665, -1.196,.215,1.47, 1.194,.092],
  [9.05, -3.83,4.31,7.495, -6.57,.8,5.274, .979,.143],
  [9.53, -5.91,2.94,6.43, -7.21,1.31,5.41, .851,.089],
  [9.92, -5.638,1.645,6.403, -7.09,1.12,5.415, .892,.06],
  [10.34, -5.25,.832,6.812, -6.703,.716,5.595, .843,-.046],
  [10.86, -5.496,.686,6.417, -5.806,.021,5.16, .912,-.151],
  [11.32, -4.65,.426,4.49, -3.365,.354,1.94, .746,-.164],
  orbit(12, [-1.21,.24,-.39], .31, .65, 1.46, -.12, .66),
  orbit(12.73, [PAPER[0]+.335,.298,PAPER[1]+.035], 1.25, .32, .33, -.038, .57),
  orbit(13.36, [PAPER[0]+.16,.42,PAPER[1]], .99, .346, .64, .036),
  orbit(14.22, cottage, .3, .175, .89), orbit(14.68, cottage, -.04, .17, .96),
  orbit(16.04, [-.18,.9,-.76], -.24, .195, 1.61, .06),
  orbit(16.65, [-1.54,.59,.83], .208, .395, 1.19, .072),
  orbit(17.23, [-1.65,.612,1], .81, .18, .51, -.044),
  orbit(17.71, [-1.67,.379,1], .99, .115, .432, -.029, .565),
  orbit(18.08, [-1.63,.33,1], 1.09, .08, .34, -.02, .62),
  orbit(18.79, [-1.49,.313,1], .81, .135, .37, .04),
  orbit(19.42, [-1.18,.336,.825], .1, .462, .7, .095),
  orbit(20.54, [.56,.54,.48], -.29, .22, 1.08, .036),
  orbit(21.7, [-.45,.37,.11], .33, 1.54, 3.56, .13, 1.08),
  orbit(23.26, [-3.18,.79,.12], 1.23, .24, 1.27, .16),
  orbit(24.05, [-3.48,.32,1.43], .67, .64, 2.36, .11),
  orbit(24.99, [-3.78,.511,1.55], .29, .179, 1.39, .056),
  visit(26.26, 'mainland', .145, .142, 2.42, 0, -.08),
  visit(27.52, 'mainland', -.024, .23, 2.55),
  visit(28.63, 'mainland', -.12, .29, 2.59, -.032),
  orbit(29.58, [-3.749,.413,1.811], -.247, .252, 1.07, -.042, .598),
  orbit(30.249, [-7.788,.604,-.808], .17, .355, 1.054, -.082, .64),
  orbit(30.67, [-7.986,.79,-.793], -.122, .128, .385, -.069),
  orbit(31.18, [-7.799,1.13,-.926], -.23, .168, 1.47, -.019),
  visit(32.25, 'coast', -.28, .14, 1.94, 0, .028), visit(32.62, 'coast', -.52, .21, 2.08, -.066, .028),
  orbit(33.771, [-4.166,.676,-3.198], -1.238, .184, .714, -.047),
  orbit(34.76, [-3.679,.933,-3.348], -.247, .323, 1.764, .013),
  orbit(35.831, [-3.421,.898,-3.464], .142, .342, 1.712, .037),
  orbit(36.286, [-3.32,.74,-3.5], .36, .395, 1.646, .072),
  orbit(36.979, [-.874,1.189,-5.342], -.531, .35, 1.695, -.073),
  visit(37.53, 'fjell', -.297, .334, 2.58, -.055, .3), visit(38.4, 'fjell', -.03, .25, 2.16, 0, .2),
  orbit(40.137, [-.738,1.668,-4.586], .225, .203, 1.91),
  orbit(40.85, [-.275,2.058,-4.64], .153, .18, .895, -.022, .406),
  orbit(41.231, [-.275,2.058,-4.64], .097, .178, .947, -.008, .421),
  visit(41.737, 'fjell', .36, .382, 2.63, .057, .426),
  orbit(42.32, [2.58,.72,-4.87], -.566, .56, 2.04, -.108),
  orbit(43.82, [2.67,1.28,-4.88], -.218, .31, 2.38),
  orbit(44.653, [2.82,1.292,-4.776], -.26, .264, 2.353),
  orbit(45.721, [3.381,.803,-4.18], -.313, .29, 1.038, .041, .58),
  orbit(46.46, [2.91,1.33,-4.88], -.148, .23, 2.46, .015),
  orbit(47.001, [2.91,1.315,-4.88], .092, .31, 2.625, .039),
  orbit(48.25, LAMP, 1.068, -.314, 3.65, .176),
  orbit(49.81, [-.115,4.742,.53], .38, .417, 1.07, .058),
  orbit(50.87, [-.095,4.744,.542], .07, .604, .848, -.026),
  orbit(52.24, LAMP, -.67, .26, 3.61, -.219),
  [52.942, -.627,6.827,2.306, .947,5.377,-.687, .655,-.208],
  [53.399, 1.823,6.268,.241, 4.71,1.373,-3, .7,-.154],
  orbit(54.251, [5.084,.162,-3.281], -.58, 1.05, 1.749, -.062),
  orbit(54.969, [4.741,.423,-3.423], .297, .838, 1.419),
  orbit(55.763, [4.69,.61,-3.407], 1.004, .329, .777, .052),
  orbit(56.268, [5.13,.396,-3.405], .913, .325, .834, .046),
  visit(56.967, 'jarvi', .534, .606, 1.81),
  orbit(58.6, [5.71,1.129,-3.127], .84, .383, 1.256, -.02, .438),
  visit(59.662, 'jarvi', 1.115, .536, 2.46, -.065), orbit(60.84, [2.76,1.18,-1.31], .597, .44, 1.925, -.065),
  orbit(61.66, [2.79,1.881,-1.31], -.14, .29, 2.386, .073),
  visit(62.42, 'col', -.56, .32, 2.465, .095, .36), visit(63.456, 'sakura', -.361, .32, 2.616, .087, .266),
  visit(65.23, 'sakura', .43, .26, 2.447, 0, .052), visit(66.2, 'outback', 1.04, .54, 2.73, -.1),
  visit(68.42, 'outback', .12, .25, 2.24, 0, .116), visit(69.23, 'terra', .72, .34, 2.51, .11, .08),
  visit(70.33, 'terra', .12, .275, 2.32, .016, .249),
  visit(71.35, 'terra', -.34, .22, 2.35, 0, .255), visit(72.12, 'savanna', .44, .34, 2.31, .1), visit(73.55, 'savanna', .07, .19, 2.19, 0, .075),
  visit(74.43, 'savanna', -.23, .21, 2.23, 0, .13), visit(75.22, 'island', .31, .72, 2.54, .15),
  visit(77.21, 'island', -.22, .93, 3.18, .04), visit(78.2, 'lava', .68, .55, 3.25, .15),
  visit(80.23, 'lava', .18, .2, 2.6, 0, .2),
  orbit(81.36, [-7.24,1.433,-4.086], .038, .164, .916, .012, .59),
  orbit(81.715, [-7.24,1.49,-4.086], -.052, .058, .772, -.028, .624),
  orbit(82.57, [-7.24,2.167,-4.82], -.47, .184, 3.71, -.054),
  orbit(83.358, [-7.24,2.173,-4.82], -.644, .437, 4.42), orbit(85.56, green, -.21, 1.03, 16.8, .01, .79),
  orbit(86.245, green, -.074, .902, 16.05, -.013, .76),
  orbit(87.362, [-.25,6.917,-.05], -.09, .205, .906, -.05),
  orbit(87.79, [-.25,6.917,-.05], .017, .103, .703, -.026),
  orbit(88.5, [-.25,5.65,.68], .041, .05, 4.47), orbit(90.27, [-.25,5.65,.68], -.028, -.024, 4.2), orbit(91.35, [1.412,3.587,.32], -.28, .054, .73),
  orbit(92.1, [1.367,3.665,.447], -.29, .05, .456), orbit(93.28, [1.322,3.62,.409], -.3, .05, .32),
  orbit(94.5, [1.328,3.558,.389], -.3, .05, .33), orbit(96, [1.328,3.558,.389], -.3, .05, .33),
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
  // The only knock the stand takes is the kettle lid hitting its stop.
  if (t > 82.5 && t < 83.25) {
    const u = t - 82.5, kick = (1-u/.75)**3;
    out[5] += .083*sin(39*u)*kick;
    out[8] += .012*sin(32*u)*kick;
  }
  // Directly over the green a few millimetres of lateral travel can spin the horizon.
  // Turn at the rate of the whole pass while the lens is pointing down.
  if (t > 20.54 && t < 23.26) {
    const x = out[1]-out[4], z = out[3]-out[6], r = hypot(x,z), bearing = Math.atan2(x,z);
    const rate = -.29 + 1.52*ease(t,20.54,23.26);
    const a = bearing + (rate-bearing)*ease(t,20.54,21.38)*(1-ease(t,22.12,23.26));
    out[1] = out[4]+r*sin(a); out[3] = out[6]+r*cos(a);
  }
}
export interface Look { work?: Land; angle?: number; pitch?: number; span?: number; aim?: Vec3 }
export class Flight {
  readonly eye: Vec3 = [0,0,0]; readonly right: Vec3 = [1,0,0]; readonly up: Vec3 = [0,1,0]; readonly back: Vec3 = [0,0,1];
  focus = 0; fov = 0;
  private mark: Mark = [0,0,0,0,0,0,0,0,0];
  private fixed: boolean;
  private pull = endOfCord();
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
    this.focus = reach * SCALE;
    if (!this.fixed && t < 1) {
      // Keep the near rim of the acorn sharp as the pull swings towards the lens.
      const [x,y,z] = this.pull(t), b = this.back;
      const near = (m[1]-x)*b[0] + (m[2]-y+.09)*b[1] + (m[3]-z)*b[2] - .044;
      this.focus += (near - reach) * SCALE * (1 - ease(t,.42,1));
    }
    this.fov = m[7]; return this;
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
