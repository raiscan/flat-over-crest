import { Cut, Panel, Piece, grip, samples, sole, stitch, tau } from './cut.ts';

const { sin, cos, abs, PI } = Math;

/** The bar passes through (0,0) in the palm, along X. Curl each finger around it, leaving room for the lever. */
function glove(k: Cut, s: number) {
  const wrist = s < 0 ? 12 : 13, x = s * .19, around = samples(k.pick(16, 9, 6), 0, tau);
  const hand = (panel: Panel, rows: number[][]) => k.sew(Piece.Hands, panel, around, rows.map((_, i) => i), (a, i) => {
    const [y, w, d, z, dark = 1] = rows[i], f = sin(a);
    return stitch([x + w * f, grip + y - .005 * f * s, z - d * cos(a)], a * .041, y, wrist, wrist, 0, dark, .26 + .32 * cos(a));
  }, true);
  if (k.level === 2) { hand(Panel.Glove, [[-.041, .028, .021, 0], [-.015, .054, .041, 0], [.045, .049, .033, -.01], [.11, .044, .043, 0]]); return; }
  hand(Panel.Glove, [[-.026, .036, .007, -.025, .76], [-.01, .049, .015, -.024], [.015, .054, .021, -.02],
    [.047, .049, .027, -.009], [.071, .042, .034, -.002, .81], [.09, .044, .043, 0], [.11, .046, .044, 0, .72]]);
  hand(Panel.Palm, [[.059, .043, .037, -.002], [.064, .048, .044, -.002], [.08, .049, .046, 0], [.084, .046, .044, 0]]);
  const circle = samples(k.pick(8, 5, 4), 0, tau);
  const finger = (i: number, size: number, angle: number) => {
    const steps = k.level ? [0, .28, .55, .84, 1] : [0, .11, .23, .32, .41, .53, .66, .8, .92, .97, 1];
    k.sew(Piece.Hands, Panel.Glove, circle, steps, (a, t) => {
      const b = -.37 + angle * t, r = size * (.92 + .11 * cos(6 * PI * t) - .74 * Math.max(0, t - .9) * 10);
      const D = .0295 + r * cos(a) + .0025 * sin(4 * PI * t) - .005 * t;
      const h = .005 - D * sin(b) - .006 * (i - 1.5);
      return stitch([x + s * ((i - 1.5) * .022 - t * .004 + r * sin(a)), grip + h, -D * cos(b)], a * size, t * .097, wrist, wrist, 0, .78 + .22 * cos(a), .3 + .46 * cos(a));
    }, s < 0);
  };
  for (let i = 0; i < 4; i++) {
    const size = [.0126, .0128, .0119, .0103][i];
    finger(i, size, [3.52, 3.95, 3.71, 3.26][i]);
    if (!k.level) k.oval(Piece.Hands, Panel.Palm, wrist, [x + s * (i - 1.5) * .022, grip + .017 - i * .003, -.036], [size * .94, .016, .009], 8);
  }
  const thumb = [[.021, .064, .005, .012], [.031, .047, .014, .022], [.041, .034, .023, .021], [.044, .018, .036, .017], [.039, -.003, .034, .013], [.036, -.013, .027, .005]];
  k.sew(Piece.Hands, Panel.Palm, circle, thumb.map((_, j) => j), (a, j) => {
    const [u, y, z, r] = thumb[j]; return stitch([x - s * u + r * sin(a), grip + y, z - r * cos(a)], r * a, y, wrist);
  });
}

/** Sections from heel to toe. An arch over the footrest, a heel under the ankle and a welt turned out over the sole. */
function boot(k: Cut, s: number) {
  const foot = s < 0 ? 5 : 10, shin = foot - 1, x = s * .092;
  const angles = samples(k.pick(20, 12, 6), -PI, PI);
  const last = (panel: Panel, rows: number[][]) => k.sew(Piece.Shoes, panel, angles, rows.map((_, j) => j), (a, j) => {
    const [h, w, d, z, shade = 1] = rows[j], u = sin(a), t = cos(a);
    const toe = (.5 + .5 * t) ** 3, lift = .012 * toe + .007 * (1 - t * t) * (1 - h * 6);
    const wide = w * (1 + .245 * t * t + .038 * t - .096 * cos(2.4 * t - .64));
    return stitch([x + wide * u - .009 * s * toe, sole + h + lift, z - d * t], a * .1, h, foot, foot, 0, shade, toe + .17 * u * u);
  }, true);
  if (k.level === 2) last(Panel.Boot, [[.002, .055, .123, -.054], [.05, .063, .143, -.054], [.137, .055, .066, 0]]);
  else {
    last(Panel.Sole, [[.001, .002, .004, -.05], [.002, .056, .139, -.056], [.014, .062, .147, -.058], [.024, .062, .147, -.058], [.029, .059, .144, -.058]]);
    last(Panel.Boot, [[.025, .061, .145, -.058, .68], [.037, .063, .144, -.058], [.057, .061, .141, -.057],
      [.072, .057, .12, -.037], [.081, .054, .095, -.019], [.102, .05, .062, -.009], [.145, .038, .041, -.017, .65]]);
    if (!k.level) {
      last(Panel.Heel, [[-.002, .045, .041, .037], [.006, .052, .045, .033], [.023, .053, .045, .033]]);
      last(Panel.Heel, [[.024, .062, .147, -.058], [.027, .063, .147, -.058], [.031, .061, .146, -.058]]);
    }
  }
  if (k.level === 2) return;
  const tube = (panel: Panel, rows: number[][]) => k.sew(Piece.Riding, panel, angles, rows.map((_, i) => i), (a, i) => {
    const [h, r, d, shade = 1] = rows[i], lift = .015 * cos(a) * (h > .29 ? 1 : 0);
    return stitch([x + r * sin(a), sole + h + lift, .005 - d * cos(a)], .076 * a, h, shin, shin, 0, shade, .46 * abs(cos(a)));
  }, true);
  tube(Panel.Boot, [[.055, .055, .069, .74], [.119, .065, .077], [.17, .068, .079], [.214, .069, .081, .8], [.28, .076, .088], [.35, .085, .096], [.373, .084, .095], [.38, .058, .064, .46]]);
  for (const h of [.178, .248, .335]) {
    const r = .067 + .12 * (h - .167);
    tube(Panel.Palm, [[h, r, r + .008, .7], [h + .004, r + .004, r + .013], [h + .021, r + .006, r + .014], [h + .024, r, r + .006, .8]]);
    if (!k.level) k.oval(Piece.Riding, Panel.Buckle, shin, [x + s * (r + .003), sole + h + .013, -.004], [.008, .012, .022], 8);
  }
  for (const part of [Piece.Rabbit, Piece.Duck]) {
    const n = k.pick(14, 8, 6);
    k.oval(part, Panel.Boot, foot, [x, sole + .092, -.153], [.06, .054, .059], n);
    for (const side of [-1, 1]) {
      k.oval(part, Panel.Eye, foot, [x + side * .027, sole + .109, -.203], [.008, .009, .006], 6);
      if (part === Piece.Rabbit) {
        k.oval(part, Panel.Boot, foot, [x + side * .031, sole + .166, -.125], [.019, .054, .021], n, .014 * side);
        k.oval(part, Panel.Beak, foot, [x + side * .031, sole + .166, -.143], [.011, .04, .006], 7, .014 * side);
      }
    }
    if (part === Piece.Duck) {
      k.oval(part, Panel.Beak, foot, [x, sole + .077, -.212], [.044, .011, .036], n);
      k.oval(part, Panel.Beak, foot, [x, sole + .068, -.211], [.038, .007, .033], n);
    } else k.oval(part, Panel.Beak, foot, [x, sole + .085, -.211], [.013, .009, .009], 7);
  }
}

export function ends(k: Cut) { for (const s of [-1, 1]) { glove(k, s); boot(k, s); } }
