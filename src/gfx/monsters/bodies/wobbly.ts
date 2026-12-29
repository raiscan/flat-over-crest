/** A rib from the mould, twelve times round. The foot of the jelly stays in the dish. */
import type { Body, BodyKit, Pair, Sign, V } from '../body.ts';
import { face } from '../body.ts';
import { cabin } from '../tin.ts';
import { gull } from '../gull.ts';
import { tau, type Section } from '../kit.ts';

const blue = 'primary', milk = 'secondary', ink = 'accent', tin = 'metal_bright', black = 'trim';
const berry = '#cf003f', juice = '#8b0432', rim = '#f62a54', sweet = '#f31b32', leaf = '#48892a';
const centre = 1.963;

// Three little windows into the pudding. Draw the fruit first so the light crosses it.
function flavour(p: Sign, i: number) {
  const c = (v: number) => Math.floor(v).toString(16).padStart(2, '0');
  for (let j = 0; j < 40; j++) {
    const u = (j + .5) / 40, shine = Math.sin(Math.PI * u) ** .66;
    const shade = 1 - .27 * Math.sin(tau * (u - .31)) ** 2;
    p.box('#' + c(87 + 165 * shine * shade) + c(2 + 8 * shine) + c(28 + 48 * shine * shade), j * 2.5, 0, 2.56, 100);
  }
  const h = [31, 21, 39][i];
  const point = (x: number, y: number): Pair => [i === 1 ? 100 - x : x, 87 - h * y];
  const tip = point(79, 1), root = point(32, .06);
  const rind = [root, point(20, .17), point(23, .37), point(48, .59), point(59, .91), tip,
    point(76, .78), point(86, .56), point(88, .39), point(82, .22), point(64, .1), point(46, .05)];
  p.fill('#f65818', ...rind);
  p.line('#ffaf34', 1.29, ...rind.slice(5), root);
  p.fill('#ff7f14', root, point(27, .23), point(56, .49), point(74, .89), point(71, .61), point(79, .31), point(60, .16));
  for (let j = 0; j < 4; j++) p.line('#ffb14d', .51, point(45 + j * 6, .39 + j * .103), rind[10 - j]);
  p.fill(rim, [9, 9], [48, 3], [87, 9], [95, 27], [90, 49], [80, 21], [50, 17], [14, 27]);
  p.fill('#ff7d8a', [19, 43], [14, 26], [20, 19], [41, 14], [72, 17], [44, 17], [25, 24]);
  for (let j = 0; j < 5; j++) {
    const x = 39 + 38 * Math.sin(j * 3.79 + i), y = 27 + j * 9 + 3 * Math.cos(i + 2 * j);
    p.disc(rim, x, y, 2.2, 1.16); p.disc('#ffbbc2', x - .6, y - .4, .92, .5);
  }
  p.fill('#fff8eb', [27, 62 + i * 7], [22, 31], [26, 23], [34, 21], [29, 32]);
  p.disc('#ffffff', 42, 18, 5, 1.82);
  p.fill('#ff6a85', [76, 22], [83, 29], [82, 61]);
}

function pudding(k: BodyKit) {
  const far = k.lod === 2, n = k.pick(36, 20, 12);
  // Five rings. Ease the shoulder and lip between them on the two nearer drawings.
  const mould = [[3.55, .648], [3.584, .844], [3.531, .997], [3.402, 1.097],
    [3.223, 1.167], [3.038, 1.231], [2.822, 1.288], [2.634, 1.322], [2.359, 1.343]];
  function ring(upper: boolean) {
    if (upper) k.tube(berry, [0, 2.383, centre], [0, 3.555, centre], 1.019, .728, n);
    else k.tube(juice, [0, 2.237, centre], [0, 2.647, centre], 1.161, 1.039, n);
    const steps = k.pick(10, 6, 4);
    for (let j = 0; j < 12; j++) {
      const a = tau * j / 12;
      if (!upper) {
        const stretch = 1 - .119 * Math.cos(a) ** 2;
        const profile = far ? [[2.258, 1.445], [2.64, 1.29]] :
          [[2.25, 1.344], [2.383, 1.453], [2.524, 1.452], [2.592, 1.419], [2.662, 1.272]];
        k.rotate([0, 0, centre], [-tau / 4, a, 0], () =>
          k.loft(rim, profile.map(([y, r]) => [centre + y, -stretch * r, -.52 * stretch * r, .226 * r, .21 * r]), k.pick(3, 1, 1)));
        continue;
      }
      const rows = mould.filter((_, q) => !far || !(q % 2)).map(([y, r]) => Array.from({ length: steps + 1 }, (_, t): V => {
        const u = 2 * t / steps - 1, theta = a + u * tau / 24;
        const fold = 1 - Math.sqrt(1 - u * u), d = r * (1 - .159 * fold);
        return [Math.sin(theta) * d, y - .058 * fold, centre + .881 * Math.cos(theta) * d];
      }));
      k.drape(rows, [.635, 1.16], berry, p => flavour(p, j % 3));
    }
  }
  ring(false);
  k.spring('jelly', [0, 2.174, centre], {
    axis: [.18, 0, 1], rear: .152, horn: -.28, duration: .39, hz: 1.11, damping: .06,
    limit: .224, force: [.258, .15, -.084],
  }, () => {
    ring(true);
    if (!far) k.hoop(rim, 'y', [0, 3.542, centre], .323, .038, k.pick(30, 16, 8));
  });
  k.spring('cherry', [0, 3.345, centre], { parent: 'jelly', axis: [-.29, 0, 1], rear: .28, horn: -.58, delay: .145,
    duration: .58, hz: .86, damping: .087, limit: .61, force: [.35, .36, -.11] }, () => {
    const m = k.pick(22, 13, 7);
    k.oval(sweet, [0, 3.672, centre], [.211, .179, .203], m);
    k.path(leaf, [[0, 3.791, centre], [.036, 3.864, 2.037], [.121, 3.897, 2.151], [.209, 3.881, 2.21]], .017, k.pick(8, 6, 4), .011);
    const p: V = [.289, 3.855, 2.177];
    k.rotate(p, [.184, .44, -.263], () => k.oval(leaf, p, [.148, .024, .074], k.pick(13, 8, 5), k.pick(5, 3, 2)));
    if (!far) k.both(s => {
      const glint: V = [s * .113, 3.765, centre + s * .131];
      k.rotate(glint, [-s * .45, s * .56, -.62 * s], () => k.oval('#fff8dc', glint, [.053, .024, .021], 9, 4));
    });
  });
  k.rotate([0, 0, centre], [0, -1.098, 0], () => gull(k, [0, 3.555, centre + .589], b =>
    k.tube('#f7ad23', b, [b[0], b[1] - .026, b[2]], .048, .044, 8), { parent: 'jelly' }));
}

function bullnose(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(24, 14, 8);
  k.box(blue, [0, 2.283, -.223], [1.75, .086, 1.845], .022);
  cabin(k, { half: .89, brow: .819, back: .466, mirrors: false });
  k.loft(milk, [[-.91, 3.408, 3.437, .733, .014], [-.723, 3.389, 3.477, .823, .043],
    [-.521, 3.394, 3.508, .822, .054], [.449, 3.387, 3.499, .819, .055], [.635, 3.364, 3.444, .768, .034]]);
  k.loft(blue, [[-2.934, 1.884, 2.575, .422, .187], [-2.856, 1.811, 2.66, .481, .21],
    [-2.676, 1.793, 2.699, .528, .206], [-1.17, 1.813, 2.701, .643, .196],
    [-.977, 1.812, 2.706, .815, .156], [-.807, 1.809, 2.683, .89, .083]], k.pick(5, 3, 1));
  // A cooling rack with eight bright wires in the nose.
  k.box(tin, [0, 2.226, -2.941], [.829, .758, .152], .071);
  k.box(black, [0, 2.233, -3.018], [.742, .671, .079], .036);
  if (!far) {
    for (let j = -3; j <= 3; j++) k.box('metal_dark', [0, 2.236 + .082 * j, -3.063], [.699, .015, .019]);
    k.path(tin, [[0, 2.718, -.853], [0, 2.71, -2.672], [0, 2.676, -2.865], [0, 2.572, -2.984]], .017);
  }
  for (let j = 0; j < 8; j++) {
    const x = (j - 3.5) * .088;
    k.box(tin, [x, 2.23, -3.079], [.029, .679 - x * x * .479, .034], near ? .011 : 0);
  }
  k.box(tin, [0, 1.826, -3.105], [2.246, .145, .165], .047);
  for (const [face, z] of [['front', -3.196], ['back', 3.372]] as const) {
    // The load board fits both halves of the instruction.
    k.box(black, [0, 1.867, z - .021 * Math.sign(z)], [.805, .192, .035], .014);
    k.sign(face, [0, 1.867, z], [.774, .171], '#ffda74', p => {
      p.line('#10293e', 4, [1, 5], [99, 5], [99, 95], [1, 95], [1, 5]);
      p.text('#10293e', 'KEEP FL4T', 6, 21, 88, 58, 0, 1.55);
    });
  }
  k.both(s => {
    const x = s * .807;
    k.loft(ink, [[-2.83, 1.931, 2.237, .159, .132, s * .791], [-2.61, 1.865, 2.39, .329, .2, s * .811],
      [-2.403, 1.883, 2.419, .356, .193, s * .835], [-1.656, 1.886, 2.384, .36, .177, s * .835],
      [-1.12, 1.806, 2.256, .308, .159, s * .843], [-.792, 1.593, 1.919, .236, .135, s * .819]], k.pick(4, 2, 1));
    k.tube(ink, [x, 2.199, -2.578], [x, 2.199, -2.883], .234, .191, n);
    k.tube(tin, [x, 2.199, -2.867], [x, 2.199, -2.933], .197, .177, n);
    k.tube('lamp_head', [x, 2.199, -2.932], [x, 2.199, -2.966], .15, .141, n);
    k.box(blue, [s * .813, 2.217, -.115], [.16, .901, 1.416], .069);
    k.box(ink, [s * .881, 1.684, -.083], [.391, .09, 1.48], .033);
    k.number(face(s), [s * .898, 2.281, -.131], .551, blue);
    k.box(tin, [s * .615, 1.861, -2.829], [.098, .102, .548]);
    if (far) return;
    k.box(black, [s * .566, 1.864, -3.175], [.104, .251, .104], .032);
    k.oval('lamp_indicator', [s * .856, 2.412, -2.428], [.078, .048, .081], n / 2);
    k.box(tin, [s * 1.067, 1.685, -.085], [.041, .053, 1.46], .014);
    k.path(tin, [[s * 1.035, 2.093, -2.756], [s * 1.148, 2.125, -2.624], [s * 1.191, 2.137, -2.4],
      [s * 1.194, 2.083, -1.656], [s * 1.146, 1.947, -1.12], [s * 1.044, 1.695, -.788]], .022);
    k.box(tin, [s * .902, 2.536, .274], [.047, .044, .203], .018);
    k.box(milk, [s * .894, 2.606, -.132], [.017, .039, 1.263]);
    for (const z of [-.751, .515]) k.box(ink, [s * .894, 2.174, z], [.014, .718, .015]);
    k.path(tin, [[s * .853, 3.244, -.752], [s * 1.198, 3.211, -.7], [s * 1.224, 2.857, -.69], [s * .88, 2.671, -.782]], .019);
    k.box(ink, [s * 1.218, 3.036, -.687], [.169, .312, .084], .035);
    k.box('mirror', [s * 1.218, 3.036, -.641], [.136, .282, .013]);
    if (near) {
      for (let j = 0; j < 9; j++) {
        const z = -2.362 + .099 * j;
        k.tube(ink, [s * (.552 + .0074 * j), 2.42, z], [s * (.542 + .0074 * j), 2.565, z + .05], .018, .011, 5);
        k.box(black, [s * .977, 1.736, -.687 + j * .149], [.136, .013, .061]);
      }
      for (let j = -3; j <= 3; j++) k.box('#fff8dc', [x + .033 * j, 2.199, -2.966], [.008, .252 - .011 * j * j, .006]);
      for (const y of [1.935, 2.408]) k.box(tin, [s * .899, y, -.739], [.047, .092, .068], .008);
    }
  });
}

function tray(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.box(tin, [0, 2.177, centre], [2.869, .157, 2.574], .059);
  k.box(blue, [0, 2.213, .657], [2.971, .465, .083], .024);
  k.box(blue, [0, 2.209, 3.269], [2.993, .452, .125], .031);
  k.box(ink, [0, 1.922, 3.21], [2.805, .198, .199], .023);
  k.box(tin, [0, 1.821, 3.304], [2.9, .093, .113], .027);
  k.box(tin, [0, 2.444, 3.269], [3.049, .058, .167], .025);
  k.words('back', [0, 2.232, 3.337], [2.504, .338], 'WIDE LOAD. MAY WOBBLE.', '#fff0c9', '#182e40');
  k.both(s => {
    k.box('metal_dark', [s * .462, 2.041, 1.892], [.181, .169, 2.778]);
    const n = k.pick(16, 10, 5), rows: Section[] = [];
    for (let i = 0; i <= n; i++) {
      const d = 1.942 * (i / n - .5), y = 1.02 + Math.sqrt(1.035 - d * d);
      rows.push([1.86 + d, y - .091, y + .014, .364, .031, s * 1.132]);
    }
    k.loft(ink, rows, 1);
    k.box(ink, [s * 1.139, 2.078, 1.86], [.52, .117, .298]);
    if (near) k.path(tin, rows.map(([z, y]) => [s * 1.496, y + .044, z]), .019, 6);
    for (const z of [.741, 3.132]) k.box('metal_dark', [s * .924, 2.036, z], [.997, .143, .116]);
    const x = s * 1.106;
    k.box('lamp_brake', [x, 1.98, 3.333], [.287, .071, .044]);
    k.box('lamp_tail', [x, 1.907, 3.333], [.287, .062, .044]);
    if (!far) {
      k.box('lamp_indicator', [s * 1.302, 1.948, 3.333], [.076, .133, .044]);
      k.box('lamp_reverse', [s * .917, 1.945, 3.333], [.071, .142, .047]);
      for (const z of [.975, 2.745]) {
        k.tube(tin, [s * .525, 2.043, z], [s * 1.188, 1.493, z], .031);
        if (near) k.bolt([s * 1.188, 1.489, z + .017 * Math.sign(z - 1.86)], [0, .5, Math.sign(z - 1.86)], .036);
      }
      for (const x of [.549, 1.376]) {
        k.box(tin, [s * x, 2.009, 3.351], [.083, .137, .045], .007);
        k.tube(tin, [s * x - .075, 2.013, 3.381], [s * x + .075, 2.013, 3.381], .033);
      }
    }
    // The middle of the strap has disappeared into the pudding.
    const hook: V = [1.184 * s, 2.423, 3.223];
    k.rotate(hook, [-.665, 0, s * .712], () => {
      const web = (dy: number, dx = 0, dz = 0): V => [hook[0] + dx, hook[1] + dy, hook[2] + dz];
      k.box('#ed6b21', web(.479), [.123, 1.027, .029]);
      if (far) return;
      for (const t of [-1, 1]) {
        k.box(black, web(.479, t * .048, .016), [.007, 1.013, .004]);
        k.box(tin, web(.23, t * .077, .031), [.021, .238, .074], .007);
        if (near) k.bolt(web(.214, t * .088, .034), [t, 0, 0], .023);
      }
      for (const d of [.128, .239, .339]) k.tube(tin, web(d, -.097, .032), web(d, .097, .032), .022, .022, 6);
      k.box(black, web(.288, 0, .092), [.152, .102, .023], .009);
    });
    function side() {
      const p = (y: number, dx = 0, z = centre): V => [s * (1.466 + dx), y, z];
      k.box(blue, p(2.21), [.115, .445, 2.652], .033);
      k.box(tin, p(2.446), [.162, .062, 2.663], .02);
      k.words(face(s), p(2.226, .063), [2.381, .317], s < 0 ? 'STRUCTURAL JELLY' : 'ALLOW 4 HRS TO SET', '#154369', '#fff7d5');
      if (!far) for (const t of [-1, 1]) {
        k.box(tin, p(2.217, .065, centre + t * 1.249), [.042, .446, .086], .012);
        if (near) for (const y of [2.086, 2.354]) k.bolt(p(y, .086, centre + t * 1.249), [s, 0, 0], .025);
      }
    }
    if (s < 0) side();
    else k.spring('drop', [1.447, 2.014, centre], { axis: [0, 0, -1], hang: 8, limit: 1.03, low: 0,
      lose: 13, toss: [4.52, 2.17, 1.27], off: [[0, .18, 853, 196, .37, 'clack']] }, side);
  });
  k.reveal('drop', () => {
    // The usual two clips still hold the teaspoon.
    k.box(ink, [1.435, 2.202, centre], [.061, .422, 2.573], .016);
    k.loft(tin, [[.747, 2.168, 2.228, .014, .012, 1.498], [.784, 2.14, 2.256, .027, .02, 1.498],
      [.854, 2.126, 2.27, .031, .03, 1.498],
      [1.701, 2.144, 2.252, .026, .025, 1.498], [2.456, 2.172, 2.224, .025, .024, 1.496]], k.pick(2, 1, 1));
    k.oval(tin, [1.511, 2.203, 2.714], [.069, .177, .347], k.pick(22, 12, 6));
    if (!far) k.dark(.39, () => k.oval(tin, [1.55, 2.209, 2.731], [.044, .137, .279], k.pick(18, 10, 6)));
    if (near) k.path('#fff8dc', [[1.588, 2.225, 2.964], [1.591, 2.285, 2.842], [1.59, 2.298, 2.71]], .011, 5, .004);
    for (const z of [1.087, 2.066]) k.box(blue, [1.522, 2.202, z], [.129, .177, .067], .014);
  });
}

export default {
  id: 'wobbly', name: 'Wobbly Load', frames: ['stilts'],
  paint: ['#53b9df', '#fff1d3', '#155276'],
  line: 'You can drive off straight away. Give the top a moment to catch up.',
  horn: [[0, .439, 238, 952, .43, 'whine'], [.322, .149, 1002, 316, .269, 'noise'],
    [.469, .138, 437, 53, .74, 'thump'], [.479, .108, 81, 401, .57, 'sine'],
    [.557, .274, 95, 49, .51, 'sine'], [.809, .226, 49, 112, .38, 'sine'],
    [1.023, .316, 112, 58, .32, 'sine'], [1.305, .259, 58, 91, .237, 'sine'], [1.532, .315, 91, 65, .16, 'sine']],
  // Reserve the three full-height prints together before the lettering.
  draw(k) { pudding(k); bullnose(k); tray(k); },
} satisfies Body;
