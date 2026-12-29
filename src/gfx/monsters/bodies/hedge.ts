/** A long low neck over the windscreen. Only one of the neighbours has a pair of shears. */
import type { Body, BodyKit, V, Steps } from '../body.ts';
import { face } from '../body.ts';
import { gull } from '../gull.ts';

const leaf = 'privet', hedge = 'primary', lime = 'secondary', copper = 'accent', iron = 'metal_dark', black = 'trim', bright = 'metal_bright';
const pot = '#bd5534', yolk = '#ffb322', shell = '#fff5dd', twig = 'wood', moss = '#234826';
const tau = Math.PI * 2;
function sprig(k: BodyKit, [x, y, z]: V, n: number, reach = 1, tip = lime) {
  if (k.lod === 2) return;
  const t = n * 2.399, l = (.084 + .037 * Math.cos(t * 3.3)) * reach;
  if (!k.lod && reach > 1.4) k.tube(moss, [x - l * .273, y - l * .4, z], [x + l * .61, y + l * .87, z + .034], .012, .005, 4);
  for (const a of (k.lod ? [1] : [-1, 1])) {
    const p: V = [x + l * .31, y + l * .48, z + a * l * .24];
    k.rotate(p, [t + a * .43, .7 * t, a * .73], () => k.oval(a > 0 ? tip : leaf, p, [l * .49, l * .87, .013 + l * .105], 4, 2));
  }
}
function planter(k: BodyKit, [x, y, z]: V, radius: number) {
  const tip = y + 1.388 * radius, n = k.pick(13, 8, 5);
  k.tube(pot, [x, y, z], [x, tip, z], radius * .697, radius, n);
  if (k.lod < 2) {
    k.tube(pot, [x, tip - radius * .263, z], [x, tip + .005, z], radius * 1.096, radius * 1.103, n);
    k.tube(black, [x, tip, z], [x, tip + .009, z], radius * .905, radius * .91, n);
  }
  return tip;
}
function head(k: BodyKit) {
  const base: V = [0, 3.426, -.374], near = !k.lod, n = k.pick(14, 9, 6);
  k.spring('neck', base, { horn: .074, low: -.012, limit: .084, hz: 1.36, damping: .52, delay: .19,
    force: [0, -.019, .023], wind: .016 }, () => {
    k.loft(leaf, [
      [-4.289, 3.317, 3.474, .289, .078], [-4.197, 3.254, 3.598, .42, .161],
      [-3.897, 3.213, 3.683, .475, .198], [-3.616, 3.226, 3.708, .412, .215],
      [-3.298, 3.196, 3.551, .317, .177], [-2.911, 3.121, 3.478, .272, .172],
      [-2.374, 3.104, 3.512, .294, .191], [-1.777, 3.145, 3.583, .351, .211],
      [-1.362, 3.177, 3.67, .51, .211], [-.451, 3.208, 3.639, .687, .188],
      [.176, 3.263, 3.503, .58, .117],
    ], k.pick(4, 2, 1));
    k.both(s => {
      const x = s * .413;
      k.oval(yolk, [x, 3.57, -3.822], [.059, .099, .111], n);
      k.oval(black, [x * 1.105, 3.57, -3.846], [.031, .074, .059], n);
      if (near) k.oval(shell, [x * 1.151, 3.606, -3.881], [.014, .022, .023], 6);
      k.path(hedge, [[x, 3.589, -3.962], [x + s * .063, 3.672, -3.861], [x, 3.636, -3.683]], .037, 6);
      k.oval(moss, [.201 * s, 3.479, -4.259], [.062, .035, .037], 7, 3);
      if (k.lod !== 2) {
        k.path(moss, [[0, 3.364, -4.301], [.292 * s, 3.36, -4.282], [.425 * s, 3.342, -4.142], [.466 * s, 3.371, -3.951]], .014, 5);
        k.path(lime, [[.239 * s, 3.293, -3.506], [.254 * s, 3.216, -2.919], [.263 * s, 3.213, -2.294], [.481 * s, 3.295, -1.321]], .037, 6);
      }
    });
    const m = k.pick(28, 11, 0);
    for (let i = 0; i < m; i++) {
      const f = i / m, z = -3.298 + f * 2.64;
      sprig(k, [.058 * Math.sin(23 * f), 3.463 + .171 * f * f, z], i, .97, i % 3 ? lime : copper);
    }
    // A robin has first claim to the head.
    k.oval(twig, [0, 3.766, -3.806], [.073, .085, .099], n);
    k.oval(pot, [0, 3.769, -3.856], [.066, .064, .071], n);
    k.oval(twig, [0, 3.849, -3.862], [.063, .062, .064], n);
    k.tube(black, [0, 3.828, -3.918], [0, 3.817, -3.983], .019, .004, 5);
    k.tube(twig, [0, 3.743, -3.736], [.041, 3.826, -3.628], .032, .01, 5);
    if (near) k.both(s => k.oval(black, [s * .049, 3.865, -3.887], [.012, .012, .012], 6));
  });
}
function crown(k: BodyKit) {
  const n = k.pick(18, 11, 6);
  k.loft(hedge, [
    [-.056, 2.193, 3.328, .842, .121], [.21, 2.196, 3.496, 1.022, .359],
    [1.12, 2.142, 3.385, 1.053, .412], [1.82, 2.145, 3.267, .994, .449],
    [2.601, 2.133, 3.024, .804, .409], [3.298, 2.101, 2.576, .54, .186],
  ], k.pick(4, 2, 1));
  const balls: [number, number, number][] = [[.36, 3.496, .336], [1.183, 3.46, .385], [2.068, 3.311, .355], [2.817, 3.018, .271]];
  balls.forEach(([z, y, r], j) => {
    const ball = () => {
      k.oval(leaf, [0, y, z], [r, r, r], n);
      const m = k.pick(24, 9, 0);
      for (let i = 0; i < m; i++) {
        const t = i * 2.4, h = .83 - i / m, d = Math.sqrt(1 - h * h) * r * .98;
        sprig(k, [Math.sin(t) * d, y + h * r, z + Math.cos(t) * d], j * 11 + i, .745, i % 3 ? hedge : lime);
      }
    };
    if (j !== 1) { ball(); return; }
    k.spring('ball', [0, y, z], { lose: 7, toss: [2.7, 2.234, .776], roll: r, off: [[0, .29, 1300, 71, .42, 'noise']] }, ball);
    k.reveal('ball', () => {
      const q = k.pick(14, 9, 5), p: V = [0, y, z];
      for (let i = 0; i < k.pick(6, 3, 1); i++) k.rotate(p, [0, i * Math.PI / k.pick(6, 3, 1), 0], () => {
        k.hoop(iron, 'x', p, r, .009, q);
      });
      if (k.lod === 0) for (const h of [.246, .152, .027, -.122]) k.hoop(iron, 'y', [0, y + h, z], Math.sqrt(r * r - h * h), .007, q);
      k.hoop(twig, 'y', [0, y + .054, z], .183, .052, q);
      for (let i = 0; i < 3; i++) k.oval(shell, [.097 * Math.cos(i * tau / 3), y + .147, z + .097 * Math.sin(i * tau / 3)], [.07, .1, .069], k.pick(9, 7, 5));
    });
  });
  k.both(s => {
    const count = k.pick(65, 25, 0), reach = s > 0 ? 1.95 : .791;
    for (let i = 0; i < count; i++) {
      const u = i / count, z = .12 + u * 2.888, a = i * 8.47;
      const x = Math.min(1.019, 1.1 - .37 * u ** 3) * s, y = 2.824 + .197 * Math.cos(a) - .272 * u * u;
      sprig(k, [x, y, z], i, reach, i % 4 ? leaf : lime);
      if (!k.lod) sprig(k, [x * .77, y + .321, z], i + 16, reach, i % 3 ? lime : hedge);
    }
    for (let i = 0; i < k.pick(8, 5, 2); i++) {
      const z = .071 + .27 * i, x = s * (1.056 - .046 * Math.max(0, i - 5));
      k.tube(copper, [x, 2.674, z], [x * .94, 2.832 + .138 * Math.sin(1.411 * i), z + .383], .094, .008, k.pick(8, 5, 3));
    }
  });
  for (let i = 0; i < 4; i++) {
    const p: V = [i % 2 ? -.47 : .57, 3.164, .43 + i * .49];
    k.spring('leaf' + i, p, { drift: [i % 2 ? -1.18 : .91, 1.104 + i * .18, 2], spin: .67 }, () => k.oval(i % 2 ? copper : lime, p, [.057, .013, .097], 5, 2));
  }
}
function tail(k: BodyKit) {
  const start: V = [0, 2.798, 2.139];
  k.spring('tail', start, { axis: [0, 1, 0], rear: .482, horn: -.25, delay: .21, force: [.18, -.043, .029], flutter: .039, hz: 1.46, damping: .37, limit: .51 }, () => {
    k.loft(leaf, [
      [2.139, 2.473, 3.072, .434, .269], [2.987, 2.541, 2.966, .38, .203],
      [3.541, 2.637, 3.017, .277, .161], [3.953, 2.885, 3.166, .183, .139],
      [4.243, 3.33, 3.482, .117, .059],
    ], k.pick(3, 2, 1));
    if (k.lod < 2) {
      k.path(lime, [[0, 2.544, 2.985], [0, 2.648, 3.545], [0, 2.946, 4.016], [0, 3.373, 4.276]], .029, 5);
      for (let i = 0; i < 19; i++) sprig(k, [.06 * Math.cos(i), 2.97 + .0012 * i * i, 2.893 + .069 * i], 17 + i, .97);
    }
    // The ladder sways with the tail. The little gardener keeps his shears level.
    for (const x of [.42, .75]) k.tube(twig, [x, 2.168, 3.269], [x - .434, 3.25, 3.947], .028, .03, 6);
    for (let i = 0; i < k.pick(6, 5, 3); i++) {
      const t = .064 + i * .15;
      k.tube(twig, [.411 - .434 * t, 2.168 + 1.082 * t, 3.269 + .678 * t], [.781 - .434 * t, 2.168 + 1.082 * t, 3.269 + .678 * t], .021, .021, 5);
    }
  });
  k.spring('gardener', [.298, 2.963, 3.831], { parent: 'tail', axis: [0, 0, 1], force: [.31, .032, 0], rear: .22, hz: 2.74, limit: .52 }, () => {
    const n = k.pick(12, 8, 5);
    k.oval('#245673', [.319, 3.128, 3.842], [.126, .162, .121], n);
    k.oval('#f0b58c', [.311, 3.324, 3.845], [.125, .132, .116], n);
    k.tube('#c5341d', [.311, 3.393, 3.845], [.412, 3.737, 3.873], .157, .019, n);
    k.tube(shell, [.29, 3.317, 3.895], [.302, 3.106, 3.992], .11, .019, n);
    k.oval('#f0b58c', [.284, 3.34, 3.951], [.062, .055, .051], n);
    k.both(s => {
      k.oval(black, [.311 + s * .054, 3.369, 3.944], [.014, .015, .014], 6);
      k.tube('#245673', [.31 + .103 * s, 3.215, 3.847], [.173, 3.262 + s * .065, 4.047], .046, .039, 6);
      k.tube(bright, [.211, 3.263 + s * .063, 4.045], [-.12, 3.264 - s * .107, 4.193], .026, .007, 5);
      k.box(black, [.309 + .069 * s, 2.986, 3.819], [.111, .075, .147], .018);
    });
  });
}
function gate(k: BodyKit) {
  const { front: f, tail: t } = k, a = f - .061, n = k.pick(10, 7, 5);
  k.box(iron, [0, 2.247, f], [1.816, .339, .121], .034);
  for (let i = -5; i <= 5; i++) {
    const x = i * .12, y = 2.54 - .192 * Math.abs(x);
    k.tube(black, [x, 2.073, a], [x, y, a], .021, .019, 5);
    if (!k.lod) k.tube(yolk, [x, y, a], [x, y + .047, a], .033, .004, 6);
  }
  k.both(s => {
    k.path(iron, [[0, 2.488, a], [.23 * s, 2.469, a], [.602 * s, 2.39, a], [.778 * s, 2.399, a]], .023);
    k.box(black, [s * .793, 2.301, a], [.246, .492, .227], .021);
    k.box('lamp_head', [.793 * s, 2.461, a - .045], [.226, .193, .189], .019);
    k.tube(iron, [.793 * s, 2.559, a - .045], [.793 * s, 2.675, a - .045], .205, .024, 4);
    k.box('lamp_tail', [s * .76, 2.185, t], [.237, .083, .067]);
    k.box('lamp_brake', [s * .76, 2.283, t], [.237, .086, .067]);
    if (k.lod < 2) {
      k.box('lamp_indicator', [s * .883, 2.24, t], [.046, .161, .071]);
      k.box('lamp_reverse', [s * .642, 2.21, t], [.043, .092, .069]);
    }
    k.tube(hedge, [s * .886, 2.422, -1.505], [.58 * s, 3.332, -.998], .083, .096, n);
    k.number(face(s), [s * 1.122, 2.302, -2.883], .437, hedge);
    k.box(leaf, [s * .964, 2.302, -.127], [.279, .41, 6.671], .137);
    const length = s < 0 ? 4.34 : 1.966, centre = s < 0 ? -.304 : -1.314;
    k.box(twig, [s * 1.113, 2.294, centre], [.073, .31, length + .06], .012);
    k.box(twig, [s * 1.104, 2.422, 1.548], [.315, .049, 3.081]);
    if (k.lod < 2) {
      for (const z of [.159, 1.531, 2.922]) k.tube(iron, [s * .99, 2.213, z], [s * 1.238, 2.422, z], .023, .023, 5);
      for (const off of [-1, 1]) k.bolt([s * 1.158, 2.294, centre + (length / 2 - .058) * off], [s, 0, 0], .021);
    }
    k.words(face(s), [1.153 * s, 2.294, centre], [length, .252], s < 0 ? 'THIS HEDGE IS THE SUBJECT OF A DISPUTE' : "NO IT ISN'T", hedge, shell);
    const count = k.pick(8, 5, 3);
    for (let j = 0; j < count; j++) {
      const z = .18 + j * 2.991 / count, x = 1.159 * s;
      const y = planter(k, [x, 2.433, z], .134);
      k.oval(j % 3 ? leaf : copper, [x, y + .066, z], [.146, .163, .146], n);
    }
  });
  k.words('front', [0, 2.295, a - .071], [1.075, .176], 'PRIVET PROPERTY', '#fce8c4', '#17421f');
  k.box(iron, [0, 2.234, t - .034], [1.927, .273, .084], .024);
  k.plate('back', [0, 2.234, t + .031], 'KEEP OFF', .669);
}
const pull: Steps = [0, .347, .72, 1.066].flatMap((at, i): Steps => [
  [at, .204, 612, 72, .46, 'noise'], [at + .09, .125, 123, 33, .377, 'thump'],
  [at + .19, i === 3 ? .762 : .071, 74, i === 3 ? 169 : 38, i === 3 ? .534 : .34, 'horn'],
]);
export default {
  id: 'hedge', name: 'Hedgeosaurus', frames: ['sixpence'],
  line: 'It was a peacock until about 1996. Mr Pringle sneezed.', paint: ['#206537', '#aaca43', '#ca5b28'],
  horn: [[0, 1.72, 2840, 462, .35, 'noise'], ...pull],
  draw(k) {
    k.deck(hedge, 2.093); gate(k); head(k); crown(k); tail(k);
    const y = planter(k, [-1.16, 2.685, 1.124], .205);
    gull(k, [-1.16, y, 1.124], b => k.tube(shell, b, [b[0], b[1] - .085, b[2]], .063, .022, 7));
  },
} satisfies Body;
