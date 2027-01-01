import { STUFFS, type Stuff } from '../../stage/place/masonry.ts';
import type { Shell } from './masonry.ts';

type Point = (right: number, up: number, forward: number) => number[];

/** The team lorries and the awnings share the château's scenery batches, including their shadows. */
export function paddock(m: Shell, origin: Point, shape: 'lorry' | 'wheel' | 'marquee', width: number, height: number, length: number) {
  const [,, paint, seed] = m.what, team = paint / 255;
  // The two solid boxes are still the load space and the cab. Work from the floor under the chassis.
  const at: Point = shape === 'lorry' ? (x, y, z) => origin(x, y - 1, z + 1.6) : origin;
  const finish = (material: Stuff, tone: number) => { m.what = [STUFFS.indexOf(material), 0, Math.round(tone * 255), seed]; };
  const box = (material: Stuff, tone: number, x: number, y: number, z: number, w: number, h: number, l: number) => {
    finish(material, tone);
    const a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2, e = z - l / 2, f = z + l / 2;
    for (const u of [a, b]) m.face([at(u, c, e), at(u, c, f), at(u, d, f), at(u, d, e)]);
    for (const v of [c, d]) m.face([at(a, v, e), at(b, v, e), at(b, v, f), at(a, v, f)]);
    for (const t of [e, f]) m.face([at(a, c, t), at(b, c, t), at(b, d, t), at(a, d, t)]);
  };
  const steel = (tone: number, x: number, y: number, z: number, w: number, h: number, l: number) => box('alloy', tone, x, y, z, w, h, l);

  if (shape === 'wheel') {
    // The outer face always looks to the right here. The stage turns the two sides separately.
    const r = height / 2, w = width / 2, sides = 16;
    const p = (i: number, x: number, a: number) => at(x, r + a * Math.cos(i * 2 * Math.PI / sides), a * Math.sin(i * 2 * Math.PI / sides));
    const ring = (x: number, a: number, y: number, b: number) => {
      for (let i = 0; i < sides; i++) {
        const q = [p(i, x, a), p(i + 1, x, a), p(i + 1, y, b)];
        if (b) q.push(p(i, y, b));
        m.face(q);
      }
    };
    finish('rubber', .2); ring(-w, r - .03, -w, 0); ring(-w, r - .03, w - .045, r); ring(w - .045, r, w, r - .045);
    ring(w, r - .045, w, .29);
    finish('alloy', .88); ring(w, .29, w + .014, .265); ring(w + .014, .265, w - .024, .228);
    finish('alloy', .38); ring(w - .024, .228, w - .024, 0); ring(w - .024, .099, w + .025, .09);
    finish('alloy', .84); ring(w + .025, .09, w + .025, 0);
    for (let i = 0; i < sides; i += 2) {
      finish('rubber', .05);
      m.face([p(i - .45, w - .02, .21), p(i + .45, w - .02, .21), p(i + .33, w - .02, .15), p(i - .33, w - .02, .15)]);
    }
    return;
  }

  if (shape === 'marquee') {
    const a = width / 2, b = length / 2, eave = height - 1.7;
    // The four panels bow between the ridge seams. Carry the folds out through the valance.
    for (const side of [-1, 1]) {
      for (const front of [false, true]) {
        const span = front ? a : b;
        const point = (u: number, v: number, h: number) => front ? at(u, h, side * v) : at(side * v, h, u);
        const corner = (i: number, t: number, drop = 0) => {
          const u = i / 12, fold = Math.sin(Math.PI * u) * (.08 + .035 * Math.sin(12 * Math.PI * u));
          return point((2 * u - 1) * span * (1 - t), (front ? b : a) * (1 - t), eave + 1.7 * t - (1 - t) * fold - drop);
        };
        for (let i = 0; i < 12; i++) {
          finish('canvas', .95);
          m.face([corner(i, 0), corner(i + 1, 0), corner(i + 1, .7), corner(i, .7)]);
          m.face([corner(i, .7), corner(i + 1, .7), at(0, height, 0)]);
          for (const [top, bottom] of [[0, .25], [.25, .33]]) {
            finish(top ? 'cloth' : 'canvas', top ? .35 : .95);
            m.face([corner(i, 0, top), corner(i + 1, 0, top), corner(i + 1, 0, bottom), corner(i, 0, bottom)]);
          }
        }
        const rail = (u: number, h: number) => point(u, (front ? b : a) - .25, h);
        for (const end of [-1, 1]) {
          const u = end * (span - .25), v = u - end * .76;
          finish('alloy', .55);
          m.face([rail(u, 1.91), rail(u, 1.99), rail(v, 2.78), rail(v, 2.70)]);
        }
      }
      for (const end of [-1, 1]) {
        const x = side * (a - .25), z = end * (b - .25);
        steel(.71, x, 1.18, z, .094, 3.29, .094);
        steel(.24, x, 1.9, z, .132, .18, .132);
        steel(.14, x, .11, z, .25, .48, .25);
      }
    }
    box('canvas', .76, 0, 1.18, .25 - b, width - .5, 3.22, .06);
    box('cloth', .35, 0, .53, .292 - b, width - .55, .28, .04);
    // A folding counter, tool chest, stacked flight cases, bottles and trays.
    const counter = .7 * (width - .5);
    for (const e of [-1, 1]) for (const f of [-1, 1]) steel(.58, e * (counter / 2 - .15), .34, .2 + .33 * f, .08, 1.06, .08);
    steel(.17, 0, .89, .2, counter, .10, .9);
    box('cloth', .33, 0, .51, .64, counter - .05, .7, .02);
    box('paint', .17, -1.37, 1.17, .16, 1.08, .47, .6);
    for (let i = 0; i < 3; i++) steel(.68, -1.37, 1.04 + i * .135, .47, .95, .03, .038);
    for (let i = 0; i < 4; i++) {
      box('paint', i % 2 ? 1 : team, .08 + i * .21, 1.09, .2, .15, .3, .16);
      steel(.15, .08 + i * .21, 1.27, .2, .09, .06, .1);
    }
    steel(.55, 1.63, 1.01, .24, .99, .14, .47);
    for (const i of [0, 1]) {
      const h = .2 + .57 * i;
      box('crate', .27, -1.76, h, -1.66, 1.75, .53, .71);
      steel(.7, -1.76, h + .25, -1.66, 1.8, .08, .76);
    }
    return;
  }

  // Aluminium corner posts, marker lights and a bank of roller shutters for the workshop.
  const side = width / 2, rear = -1.6 - length / 2, front = -1.6 + length / 2;
  box('paint', team, 0, 1 + height / 2, -1.6, width, height, length);
  steel(.08, 0, .74, -.36, 1.56, .44, 9.62);
  for (const axle of [3.3, -2.6, -3.9]) steel(.18, 0, .5, axle, 2, .21, .22);
  for (const y of [1.08, 1 + height]) steel(.82, 0, y, -1.6, width + .08, .12, length + .06);
  for (const e of [-1, 1]) {
    for (const z of [front, rear]) steel(.8, e * side, 2.45, z, .082, height, .095);
    for (const z of [-3.98, -1.58, .82]) {
      steel(.05, e * (side + .007), 2.24, z, .028, 1.77, 2.24);
      steel(.74, e * (side + .027), 2.24, z, .03, 1.65, 2.13);
      finish('alloy', .35);
      for (let i = 0; i < 9; i++) {
        const x = e * (side + .05), y = 1.53 + .18 * i;
        m.face([at(x, y, z - 1.05), at(x, y, z + 1.05), at(x, y + .028, z + 1.05), at(x, y + .028, z - 1.05)]);
      }
      steel(.1, e * (side + .08), 1.57, z, .075, .073, .46);
      box('lamp', .44, e * (side + .024), 3.75, z, .055, .092, .23);
    }
    box('enamel', .99, e * (side + .012), 3.25, -1.6, .026, .105, length - .08);
    steel(.18, e * .93, .63, -.08, .51, .67, 2.71);
    for (const y of [.49, .77]) steel(.92, e * 1.23, y, -.13, .095, .116, 3.45);
    steel(.81, e * .57, 2.46, rear - .05, .044, 2.61, .10);
    steel(.42, e * .4, 1.42, rear - .108, .42, .059, .063);
    box('lamp', .09, e * .98, 1.31, rear - .045, .35, .19, .079);
  }
  steel(.38, 0, .63, rear + .15, 2.34, .17, .2);
  steel(.12, 0, 2.47, rear - .014, .032, 2.74, .04);

  // Cab set back above the grille. Its lower lip clears the front tyres.
  box('enamel', .99, 0, 1.42, 3.4, 2.4, .82, 2.1);
  box('enamel', .99, 0, 2.37, 2.61, 2.34, 1.18, .52);
  box('glass', .16, 0, 2.34, 3.5, 2.305, 1.05, 1.34);
  box('enamel', .99, 0, 2.99, 3.34, 2.42, .20, 2.1);
  box('paint', team, 0, 1.55, 4.467, 2.41, .2, .056);
  steel(.05, 0, 1.135, 4.484, 1.47, .61, .107);
  for (let i = 0; i < 5; i++) steel(.59, 0, .9 + i * .116, 4.55, 1.37, .031, .062);
  steel(.12, 0, .69, 4.28, 2.43, .41, .61);
  steel(.89, 0, .525, 4.58, 2.38, .054, .055);
  box('enamel', .96, 0, .735, 4.595, .52, .15, .028);
  for (const e of [-1, 1]) {
    const pillar = (x: number, t: number, out = 0) => at(x, 1.81 + t * 1.12, 4.434 - .242 * t + out);
    finish('glass', .34);
    m.face([pillar(0, 0), pillar(e * 1.14, 0), pillar(e * 1.14, 1), pillar(0, 1)]);
    m.face([pillar(e * 1.14, 0), at(e * 1.14, 1.81, 4.15), at(e * 1.14, 2.93, 4.15), pillar(e * 1.14, 1)]);
    for (const x of [0, 1.14]) {
      const a = e * x, b = a + e * (x ? .065 : .018);
      finish('alloy', x ? .85 : .12);
      m.face([pillar(a, 0, .01), pillar(b, 0, .01), pillar(b, 1, .01), pillar(a, 1, .01)]);
    }
    finish('rubber', .1);
    m.face([pillar(e * .79, .03, .02), pillar(e * .81, .048, .02), pillar(e * .37, .168, .02), pillar(e * .34, .15, .02)]);
    m.face([pillar(e * .14, .137, .027), pillar(e * .86, .164, .027), pillar(e * .86, .194, .027), pillar(e * .14, .167, .027)]);
    // Rolled edge around the front tyre and a flap behind the rear pair.
    for (let k = 0; k < 8; k++) {
      const f = (i: number, d: number, r: number) => at(e * d, .49 + r * Math.sin(i * Math.PI / 8), 3.3 + r * Math.cos(i * Math.PI / 8));
      finish('rubber', .18);
      m.face([f(k, 1.22, .553), f(k + 1, 1.22, .553), f(k + 1, .86, .553), f(k, .86, .553)]);
      finish('enamel', .97);
      m.face([f(k, 1.22, .553), f(k + 1, 1.22, .553), f(k + 1, 1.22, .625), f(k, 1.22, .625)]);
    }
    box('rubber', .18, e, .41, -4.48, .437, .949, .037);
    for (const z of [2.704, 4.09]) steel(.16, e * 1.208, 1.421, z, .014, .821, .018);
    box('paint', team, e * 1.205, 1.55, 3.4, .028, .20, 2.1);
    steel(.25, e * 1.164, 2.36, 3.31, .055, 1.06, .082);
    steel(.16, e * 1.214, 1.72, 2.83, .04, .065, .26);
    steel(.36, e * 1.29, 2.68, 4.1, .32, .056, .067);
    steel(.09, e * 1.44, 2.46, 4.1, .20, .49, .116);
    box('glass', .85, e * 1.44, 2.46, 4.037, .16, .43, .018);
    steel(.12, e * .976, 1.14, 4.465, .443, .29, .071);
    box('lamp', .89, e * .91, 1.14, 4.501, .24, .209, .035);
    box('lamp', .38, e * 1.106, 1.14, 4.501, .098, .209, .035);
    box('lamp', .47, e * .91, 3.14, 4.05, .24, .115, .19);
    steel(.15, e * 1.05, .68, 2.511, .36, .637, .35);
    for (const y of [.46, .75]) steel(.85, e * 1.18, y, 2.511, .22, .05, .37);
  }
}
