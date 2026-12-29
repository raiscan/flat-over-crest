/** The paint alternates. The child of each truck can move on its own springs, and goes along for the ride on the parent's. */
import type { Body, BodyKit, V } from '../body.ts';
import { face } from '../body.ts';
import { cabin } from '../tin.ts';
import { gull } from '../gull.ts';

const nickel = 'metal_bright', dark = 'trim', leaf = 'accent', black = 'rubber', cream = 'secondary', plum = 'primary';
const boxes = [
  { scale: 1, z: 0, y: 0 },
  { scale: .415, z: 1.797, y: .852 },
  { scale: .174, z: 2.61, y: 1.236 },
  { scale: .074, z: 2.949, y: 1.419 },
];
function load(k: BodyKit, i: number) {
  const { scale: f, z, y } = boxes[i], big = i === 0, last = i === 3, d = k.lod, near = !d, far = d === 2;
  const colour = i % 2 ? cream : plum, top = i % 2 ? plum : cream, h = y + k.floor;
  const p = (a: number, b: number, c: number): V => [a * f, h + b * f, z + c * f];
  const size = (w: number, a: number, l: number): V => [w * f, a * f, l * f];
  const box = (m: string, a: number, b: number, c: number, w: number, height: number, l: number, bevel = 0) =>
    k.box(m, p(a, b, c), size(w, height, l), near && i < 2 ? bevel * f : 0);
  const thin = i + d >= 3;
  function wheel(s: number, a: number) {
    const tyre = p(s * 1.123, -.953, a), rim = s * 1.535;
    if (thin || d) k.tube(black, p(.73 * s, -.953, a), p(rim, -.953, a), f * .666, f * .666, k.pick(10, 8, 6));
    else {
      k.lathe(black, tyre, [[-.31 * f, .214 * f], [-.404 * f, .446 * f], [-.336 * f, .635 * f],
        [.336 * f, .635 * f], [.404 * f, .446 * f], [.31 * f, .214 * f]], 17);
      for (let j = 0; j < 12; j++) k.rotate(tyre, [j * Math.PI / 6, 0, 0], () =>
        box(black, 1.123 * s, -.319, a, .75, .093, .117));
    }
    if (!far || i === 1) k.tube(leaf, p(s * 1.19, -.953, a), p(rim + s * .008, -.953, a), f * .294, f * .29, k.pick(13, 8, 5));
    if (!d) k.tube(nickel, p(rim, -.953, a), p(rim + s * .076, -.953, a), f * .159, f * .105, 8);
  }
  function truck() {
    if (big) {
      k.deck(plum, 2.014, false);
      cabin(k, { half: 1.02, brow: .758, back: .471 });
      k.both(s => {
        const count = k.pick(56, 36, 19), points: V[] = [];
        const rows: [number, number, number, number, number, number][] = [];
        for (let j = 0; j <= count; j++) {
          const z = (j / count - .5) * 5.22, d = 5.22 / count;
          const bottom = .041 + Math.max(...[-.66, 0, .66].map(t => k.arch(z + t * d, 1.578)));
          const flare = .069 * Math.min(1, Math.max(0, (Math.abs(z) - .74) * 3.2));
          const x = s * (.964 + flare);
          rows.push([z, bottom, h + .119, .077, .024, x]); points.push([x + s * .076, bottom + .019, z]);
        }
        k.loft(plum, rows, 1);
        if (!far) k.path(nickel, points, .02, near ? 6 : 4);
        if (near) for (const z of [-1.82, 1.804]) {
          box(plum, 1.046 * s, .064, z, .143, .183, 1.548, .049);
          for (const pz of [-.535, -.23, .23, .535]) k.bolt(p(1.119 * s, .078, z + pz), [s, 0, 0], .022);
        }
        box(nickel, 1.113 * s, -.51, -.012, .273, .069, 1.405, .024);
        if (!d) for (let j = -5; j <= 5; j++) box(dark, 1.166 * s, -.472, j * .119, .119, .01, .037);
      });
      k.loft(plum, [[-2.69, h + .021, h + .465, .947, .065], [-2.55, h + .014, h + .498, 1.034, .081],
        [-1.154, h + .028, h + .5, 1.027, .062], [-.84, h, h + .431, 1.02, .042]], k.pick(3, 2, 1));
      box(dark, 0, .235, -2.708, 1.918, .394, .074, .022);
      box(nickel, 0, .017, -2.75, 2.139, .129, .099, .024);
      for (let n = -7; n <= 7; n++) if (!far) box(nickel, n * .079, .256, -2.753, .014, .34, .03);
      for (let n = -2; n <= 2; n++) if (!far) box(leaf, 0, .255 + n * .077, -2.768, 1.163, .014, .023);
      k.both(s => {
        for (let j = 0; j < 3; j++) {
          const x = s * (.713 + (j === 2 ? .158 : 0)), y = .245 + (j === 0 ? -.084 : j === 1 ? .084 : 0);
          if (!far) k.tube(nickel, p(x, y, -2.736), p(x, y, -2.775), .091, .083, k.pick(14, 9, 6));
          k.tube('lamp_head', p(x, y, -2.741), p(x, y, -2.789), .07, .065, k.pick(15, 10, 6));
        }
        if (!d) {
          box(nickel, .456 * s, .497, -1.715, .024, .017, 1.409);
          for (let j = 0; j < 7; j++) box(dark, .616 * s, .495, -1.28 - j * .046, .188, .014, .021);
        }
        box(plum, .972 * s, .214, -.111, .116, .409, 1.472, .018);
        box(nickel, 1.038 * s, .39, .314, .035, .033, .185);
        box(dark, 1.032 * s, .224, .538, .021, .366, .014);
        box(plum, 1.068 * s, .28, -1.69, .113, .303, .461, .009);
        k.number(face(s), p(1.129 * s, .28, -1.69), .417, plum);
        k.sign(face(s), p(1.051 * s, .09, -.134), [1.316, .536], plum, pen => {
          pen.line(leaf, 3, [3, 29], [3, 8], [13, 8]); pen.line(leaf, 3, [87, 8], [97, 8], [97, 29]);
          pen.text(cream, 'STACK', 16, 7, 68, 43, .17, 1.69); pen.text(leaf, '& SON & SON', 4, 64, 92, 28, .1, 1.95);
        });
      });
      k.plate('front', p(0, .111, -2.802), 'TRK X3', .533);
    } else {
      box(colour, 0, .21, -1.024, 2.038, .468, 3.31, .073);
      box(top, 0, 1.178, -.066, 1.927, .12, 1.484, .054);
      box('visor', 0, .806, -.086, 1.795, .694, 1.328, .068);
      if (!far) k.both(s => {
        for (const a of [-.722, .512]) box(colour, .887 * s, .793, a, .112, .737, .099);
      });
      box(dark, 0, .244, -2.69, 1.924, .305, .071);
      box(nickel, 0, .031, -2.761, 2.113, .107, .086);
      if (!thin && !d) for (let n = -3; n <= 3; n++) box(leaf, n * .155, .244, -2.732, .034, .275, .036);
      box('metal_dark', 0, -.152, 0, .942, .275, 4.71);
      k.both(s => {
        box('lamp_head', s * .785, .246, -2.744, .284, .195, .041);
        for (const a of [-1.513, 1.513]) {
          if (a < 0 && last) continue;
          wheel(s, a);
        }
        if (!far) {
          for (const a of [-1.513, 1.513]) {
            k.tube(nickel, p(s * .45, -.184, a * .68), p(s * .81, -.951, a), .059 * f, .048 * f, 5);
            k.tube(dark, p(0, -.953, a), p(s * 1.021, -.953, a), .122 * f, .14 * f, 5);
          }
        }
      });
    }
    box(dark, 0, .093, 1.611, 1.855, .075, 2.09);
    k.both(s => {
      box(colour, 1.016 * s, .152, 1.626, .119, .253, 2.104, .038);
      if (i < 3 && !far) {
        box(nickel, s * .482, .133, 1.626, .37, .115, 1.991);
        for (const a of [.614, 2.61]) box(nickel, 1.045 * s, .21, a, .088, .418, .062);
      }
      if (!far || big) box(leaf, 1.014 * s, .286, 1.628, .16, .034, 2.131);
      box('lamp_brake', .967 * s, .319, 2.694, .155, .171, .061, .023);
      box('lamp_tail', .967 * s, .151, 2.694, .155, .127, .062, .012);
      if (big) {
        box('lamp_reverse', s * .969, .063, 2.696, .151, .034, .056);
        box('lamp_indicator', s * .967, .418, 2.696, .15, .045, .045);
      }
    });
    if (!big) box(colour, 0, .213, 2.642, 1.95, .407, .067);
    if (i === 1) k.words('right', p(1.09, .133, 1.642), [1.97 * f, .24 * f], 'SO IS MINE', cream, plum);
  }
  if (big) {
    truck();
    if (!far) k.both(s => {
      const x = s * 1.054;
      box(nickel, x, -.107, .543, .016, .533, .018);
      box(nickel, x, -.107, -.829, .016, .533, .018);
      box(nickel, x, -.342, -.133, .016, .02, 1.389);
      for (let i = 0; i < 5; i++) box(dark, x, -.262, -.62 + i * .061, .025, .083, .027);
    });
    box(leaf, -1.107, .157, 1.611, .078, .466, 2.082, .012);
    k.sign('left', p(-1.149, .157, 1.611), [2.038, .423], cream, pen => {
      pen.text(plum, 'MY OTHER TRUCK', 6, 8, 88, 34, .06, 1.92);
      pen.text(plum, 'IS ON THIS TRUCK', 2, 56, 96, 34, .06, 1.92);
    });
    box(nickel, 0, -.023, 2.728, 2.123, .119, .117, .034);
    k.spring('gate', p(0, .055, 2.686), { hang: 7, lose: 12, limit: 1.3, low: 0, toss: [1.27, 2, 3] }, () => {
      box(plum, 0, .248, 2.67, 1.782, .398, .071, .024);
      box(leaf, 0, .441, 2.67, 1.79, .043, .086);
      k.plate('back', p(0, .223, 2.714), 'TRK X3');
      for (const a of [-.69, .69]) box(nickel, a, .27, 2.712, .058, .297, .045);
    });
    k.reveal('gate', () => k.both(s => {
      const b = p(.32 * s, .154, 2.768);
      k.rotate(b, [-.68, 0, 0], () => {
        for (const x of [-.109, .109]) box(leaf, .32 * s + x, .154, 2.768, .037, .065, 1.171);
        for (let j = -4; j <= 4; j++) box(leaf, .32 * s, .154, 2.768 + .123 * j, .23, .051, .047);
      });
    }));
  } else {
    const name = 'load' + i, parent = i > 1 ? 'load' + (i - 1) : undefined;
    k.spring(name, p(0, -.89, 0), { parent, hz: 2.3 + i * .45, damping: .33, delay: i * .083,
      duration: .49, limit: .104, horn: .093, force: [0, -.083, .122] }, truck);
    if (last) k.both(s => k.spring('turn' + s, p(s * 1.123, -.953, -1.513), {
      axis: [0, 1, 0], rear: .62, hz: 6, limit: .65, parent: name,
    }, () => wheel(s, -1.513)));
  }
}

export default {
  id: 'triple', name: 'Truck Truck Truck', frames: ['stilts'],
  line: "You can take the little one with you. It's bringing the little one.",
  paint: ['#722342', '#ffe39a', '#dfa12e'],
  horn: [[0, .446, 119, 113, .68, 'horn'], [0, .443, 161, 155, .49, 'horn'],
    [.71, .16, 324, 308, .58, 'horn'], [.967, .127, 691, 751, .87, 'horn']],
  draw(k) {
    for (let i = 0; i < 4; i++) load(k, i);
    const roof = k.floor + 1.511;
    gull(k, [0, roof, 2.927], b => {
      k.tube('trim', b, [.091, roof + .045, 2.788], .006);
      k.words('back', [.099, roof + .032, 2.795], [.102, .061], '£25', '#ffeba3', '#642533');
    }, { scale: .54, parent: 'load3' });
    k.spring('tag', [.107, roof - .04, 3.04], { parent: 'load3', axis: [0, 0, 1], force: [.37, .06, 0], wind: .21, limit: .76 }, () => {
      k.tube('trim', [.107, roof - .04, 3.04], [.193, roof - .153, 3.168], .007);
      k.words('back', [.193, roof - .19, 3.169], [.236, .128], '£25', '#fff3ce', '#77193b');
    });
  },
} satisfies Body;
