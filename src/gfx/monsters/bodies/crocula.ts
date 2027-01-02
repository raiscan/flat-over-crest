/** A pair of very old shoes would have met with his approval. */
import type { Body, BodyKit, Pair, Sign, Steps, V } from '../body.ts';
import { add, cross, normal, sub, tau } from '../kit.ts';
import { gull } from '../gull.ts';

const hide = 'primary', coat = 'secondary', lining = 'accent';
const ink = '#181225', flesh = '#582437', bone = '#fff5d6', chin = '#cad887';
const black = '#121327', gold = '#eab85a', plum = '#674578', lamp = 'lamp_head';
const pi = Math.PI, { sin, cos, exp, abs, min, max, sqrt } = Math;
const blend = (a: number, b: number, t: number) => a + (b - a) * t;
const bell = (a: number) => exp(-a * a);
const across = (n: number, at: (u: number, i: number) => V) => Array.from({ length: n + 1 }, (_, i) => at(i / n, i));
const ring = (n: number, at: (u: number, v: number) => V) =>
  Array.from({ length: n }, (_, i) => at(cos(tau * i / n), sin(tau * i / n)));
const cut = (k: BodyKit, rows: number[][], step = 2) =>
  rows.filter((_, i) => !k.lod || !(i % (step + k.lod - 1)) || i === rows.length - 1);

function section(rows: number[][], z: number) {
  let i = 1;
  while (i + 1 < rows.length && rows[i][0] < z) i++;
  const a = rows[i - 1], b = rows[i], f = (z - a[0]) / (b[0] - a[0]);
  return a.map((v, j) => blend(v, b[j], f));
}

// Take the mouth as the waterline. Each dip on one jaw has a rise on
// the other. The bridge sinks between two ridges so the driver can see.
const muzzle = [
  // depth, half width, smile, bridge, chin
  [-4.204, .064, 2.131, 2.209, 1.966], [-4.188, .232, 2.126, 2.36, 1.886],
  [-4.132, .374, 2.114, 2.417, 1.817], [-4.072, .506, 2.12, 2.466, 1.752],
  [-3.972, .621, 2.155, 2.492, 1.705], [-3.864, .671, 2.195, 2.49, 1.682],
  [-3.749, .678, 2.218, 2.475, 1.696], [-3.657, .667, 2.197, 2.452, 1.736],
  [-3.532, .623, 2.143, 2.431, 1.791], [-3.426, .611, 2.122, 2.414, 1.831],
  [-3.322, .624, 2.146, 2.392, 1.863], [-3.183, .677, 2.21, 2.389, 1.907],
  [-3.057, .731, 2.245, 2.408, 1.955], [-2.934, .783, 2.238, 2.432, 1.986],
  [-2.763, .852, 2.195, 2.479, 2.007], [-2.566, .941, 2.163, 2.507, 2.019],
  [-2.382, 1.033, 2.158, 2.531, 2.014], [-2.218, 1.124, 2.183, 2.574, 2.005],
  [-2.047, 1.213, 2.254, 2.615, 1.989], [-1.868, 1.289, 2.356, 2.652, 1.94],
  [-1.713, 1.321, 2.446, 2.669, 1.91], [-1.556, 1.309, 2.49, 2.637, 1.905],
  [-1.409, 1.269, 2.482, 2.524, 1.917], [-1.261, 1.235, 2.426, 2.437, 1.983],
];

function bridge([z, w, y, top]: number[], u: number, v: number): V {
  const t = max(0, v), f = abs(u);
  const ridge = bell((f - .77) * 5.6) * (.046 + .194 * bell((z + 1.762) * 1.86));
  return [u * w, y + (v < 0 ? v * .044 : (top - y) * (.76 * t + .24 * (1 - u ** 6))
    + t * (ridge + .024 * t ** 23 - .117 * bell((z + 1.627) * 3) * bell(u * 4))), z];
}

function nose(k: BodyKit) {
  const n = k.pick(28, 18, 12), rows = cut(k, muzzle);
  k.skin(hide, rows.map(row => ring(n, (u, v) => bridge(row, u, v))));
  k.skin(ink, rows.map(([z, w, y]) => ring(k.pick(14, 10, 6), (u, v) =>
    [u * (w - .008), y - .056 + .077 * v, z - .006])));
  if (!k.lod) k.skin(flesh, rows.slice(1).map(([z, w, y]) => ring(10, (u, v) =>
    [u * .91 * w, y - .072 + .061 * v, z])));
  // A shallow keel on the centre of the snout broadens at the saddle.
  k.skin(hide, cut(k, [
    [-2.779, .014, 2.462, .042], [-2.576, .067, 2.501, .044], [-2.354, .116, 2.548, .057],
    [-2.077, .173, 2.583, .066], [-1.813, .249, 2.602, .101], [-1.571, .361, 2.633, .111],
    [-1.482, .397, 2.607, .109], [-1.438, .339, 2.529, .067],
  ]).map(([z, w, y, h]) => ring(k.pick(16, 9, 6), (u, v) => [w * u, y + h * (v - .287 * max(0, v) ** 11), z])));
  k.both(s => {
    // A swollen socket for each canine. Draw the lip down over the neck of the tooth.
    k.skin(hide, cut(k, [
      [-4.249, .396, .016, 2.21, .025], [-4.234, .437, .116, 2.233, .092],
      [-4.174, .45, .188, 2.249, .122], [-4.1, .483, .184, 2.276, .147],
      [-4.016, .487, .204, 2.276, .157], [-3.901, .467, .218, 2.274, .147],
      [-3.744, .428, .181, 2.308, .087], [-3.627, .416, .091, 2.31, .044],
    ]).map(([z, x, w, y, h]) => ring(k.pick(14, 8, 5), (u, v) =>
      [s * x + w * u - .026 * v * s, y + h * v - .044 * s * u, z + .018 * s * u])));
    // A rolled rim around the nostril. Run the last two rings back into
    // the mound, keeping the dark well at the bottom of the fold.
    k.outside(() => {
      const top: V = [s * .274, 2.463, -3.916];
      k.rotate(top, [-.635, .288 * -s, -.153 * s], () => {
        const loop = ([h, w, l, x, d]: number[]) => ring(k.pick(20, 12, 6), (u, v) =>
          add(top, [s * x + w * u * (1 - .29 * v), h + s * w * u * .074, d - l * v]));
        k.skin(hide, cut(k, [
          [-.157, .221, .27, .035, .053], [-.071, .239, .277, .021, .029],
          [.037, .214, .266, .006, .014], [.128, .158, .221, .001, .018],
          [.174, .114, .171, -.006, .021], [.193, .099, .14, -.012, .014],
          [.191, .075, .118, -.018, .009], [.15, .066, .096, -.02, .005],
        ]).map(loop));
        k.skin(ink, [[.112, .079, .114, -.019, .003], [.176, .076, .116, -.018, .009],
          [.186, .067, .104, -.016, .01]].map(loop));
      });
    });
  });
}

// Three keys, with the ranks of pipes speaking a few milliseconds apart.
// Under the last note the longest pipe is still rumbling into life.
const organ: Steps = [
  [0, .134, 103, 33, .262, 'thump'], [.019, .647, 46, 42, .172, 'sine'],
  [.06, .617, 194, 58, .043, 'noise'],
  ...[[0, .173, 196], [.156, .155, 246.94], [.291, .434, 155.56]].flatMap(([t, length, f]): Steps => [
    [t, .041, 1289, 468, .068, 'noise'],
    [t, length, f, f, .253, 'sine'],
    [t + .016, length, 2 * f, 2 * f, .183, 'whine'],
    [t + .022, length * .92, 3.003 * f, 3 * f, .089, 'sine'],
    [t + .034, length, .499 * f, .501 * f, .223, 'whine'],
    [t + .042, length * .68, 4 * f, 4.012 * f, .059, 'sine'],
  ]),
];
const bite: Steps = [
  [0, .039, 1043, 576, .268, 'clack'], [.003, .059, 2879, 2804, .113, 'ring'],
  [.01, .058, 316, 138, .175, 'thump'],
];
const chatter: Steps = [...bite, [.063, .052, 862, 677, .181, 'clack'], [.072, .051, 2191, 2161, .075, 'ring']];

// The little cutters lean away from one another. The long pair curl
// under the chin, broad at the socket and almost flat along the inside.
function teeth(k: BodyKit, upper: boolean) {
  const dir = upper ? -1 : 1, count = k.pick(11, 8, 6);
  k.both(s => {
    function tooth(x: number, y: number, z: number, r: number, l: number, turn: number, fang = false) {
      const n = fang ? k.pick(14, 9, 6) : k.pick(6, 5, 3);
      const cuts = fang ? k.pick(9, 6, 4) : 2;
      const root = upper ? -.061 : -.033;
      k.skin(bone, Array.from({ length: cuts + 1 }, (_, j) => {
        const t = j / cuts;
        const w = r * (.016 + (1 - t ** (fang ? 1.122 : 1.131)) * (.847 + .159 * sin(pi * t * 1.34)));
        const reach = fang ? .173 * t - .256 * t ** 3 - .041 * (1 - t) ** 3 : .038 * t + turn * .016 * t * t - (upper ? .098 : .097) * (1 - t) ** 5;
        const sweep = fang ? -.103 * t + .262 * t ** 3 + .099 * (1 - t) ** 3 : turn * .033 * t + .014 * t * t + (z < -4 ? .097 : .008) * (1 - t) ** 5;
        return ring(n, (u, v) => [s * (x + reach) + u * w, y + dir * (l * t + root), z + sweep - dir * v * w * 1.074]);
      }));
    }
    if (upper) tooth(.519, 2.214, -4.101, .132, .896, 0, true);
    tooth(upper ? .098 : .209, upper ? 2.126 : 2.025, upper ? -4.211 : -4.202, .064, upper ? .216 : .186, .16);
    if (upper) tooth(.3, 2.133, -4.177, .062, .172, -.329);
    for (let i = 0; i < count; i++) {
      const t = (i + (upper ? .562 : .068)) / count, q = sin(37 * i + s * .191);
      const z = -3.933 + 1.994 * t, [ , w, y] = section(muzzle, z);
      const crook = !upper && abs(t - .228) < .49 / count, bulge = bell((z + 2.872) * 5);
      const l = crook ? .364 : .192 + .062 * bulge + .041 * q - .055 * t;
      const x = w + (upper ? .006 : .002) + (crook ? .054 : 0);
      tooth(x, y + (upper ? .014 : -.102), z, (crook ? .078 : .051 + .009 * q) * k.pick(1, 1.18, 1.52), l, cos(23 * i) * .74);
    }
  });
}

function mouth(k: BodyKit) {
  teeth(k, true);
  k.spring('jaw', [0, 2.276, -2.206], { axis: [-1, 0, 0], hz: 5.49, damping: .48, low: 0, limit: .343,
    force: [0, .052, -.021], duration: .932, stop: bite, move(m) {
      const shake = min(1, m.rpm / 1150) * (.005 + .004 * sin(39 * m.time));
      const gasp = m.horn < .724 ? .266 * min(1, 3.845 * m.horn) : 0;
      return shake + gasp + min(.099, .622 * m.air);
    } }, () => {
    const rows = cut(k, muzzle);
    k.skin(chin, rows.map(([z, w, y, , base]) => ring(k.pick(22, 14, 8), (u, v) => {
      const lip = y - .097;
      return [u * w * (.992 + .02 * v + .197 * (1 - u * u)), lip + (v > 0 ? .022 * v : v * (lip - base)), z + .027];
    })));
    if (k.lod < 2) k.skin(flesh, rows.map(([z, w, y]) => ring(k.pick(12, 8, 5), (u, v) =>
      [.938 * u * w, y - .101 + .064 * v, z + .031])));
    if (!k.lod) k.both(s => {
      for (let i = -2; i < 8; i++) scute(k, (u, v, h) => {
        const p = i < 0 ? -3.997 + .086 * i + .046 * v : -3.896 + .228 * i + .124 * v;
        const [z, w, y, , base] = section(muzzle, p);
        const a = .659 - .536 * u * s, lip = y - .097;
        return [s * (w * (.992 - .02 * sin(a) + .197 * sin(a) ** 2) + h) * cos(a), lip - sin(a) * (lip - base + h), z + .027 - (i < 0 ? h : 0)];
      }, 7 * i + 1, .031, chin);
    });
    teeth(k, false);
  });
}

// The cheek is widest below the eye. The inner edge of each orbit runs
// backwards to the temple, leaving the driver a view between the crests.
const cheek = [
  // depth, inner, outer, underside, brow
  [-2.848, .557, .603, 2.346, 2.387], [-2.643, .491, .808, 2.321, 2.509], [-2.482, .409, .886, 2.303, 2.603],
  [-2.271, .372, 1.024, 2.299, 2.683], [-2.069, .361, 1.151, 2.293, 2.737],
  [-1.886, .353, 1.218, 2.322, 2.789], [-1.762, .322, 1.261, 2.359, 2.931],
  [-1.619, .312, 1.292, 2.331, 3.142], [-1.473, .307, 1.317, 2.257, 3.314],
  [-1.306, .31, 1.352, 2.136, 3.407], [-1.141, .354, 1.369, 2.008, 3.438],
  [-.985, .387, 1.354, 1.942, 3.424], [-.778, .463, 1.311, 1.932, 3.386],
  [-.511, .532, 1.249, 1.967, 3.352], [-.265, .511, 1.161, 2.045, 3.257],
  [.038, .334, 1.072, 2.123, 3.189], [.213, .187, .975, 2.218, 3.07],
];
function socket([z, inner, outer, low, high]: number[], s: number, u: number, v: number): V {
  const jaw = bell((v + .343) * 3.741) * bell((z + .96) * 1.921);
  const hollow = bell((v - .44) * 3.24) * bell((z + 1.667) * 4.274);
  const x = blend(inner, outer, .5 + u * .5) + .067 * jaw - .081 * hollow;
  return [s * x, blend(low, high, .5 + v * .5) - .099 * (1 - v * v) * u, z];
}
function cheeks(k: BodyKit) {
  k.both(s => {
    k.skin(hide, cut(k, cheek).map(row => ring(k.pick(20, 12, 8), (u, v) => socket(row, s, u * s, v))));
    // The lower jaw disappears into a muscle below the corner of his smile.
    const muscle = [
      [-1.914, .908, 1.184, 2.206, 2.291], [-1.769, .809, 1.288, 2.064, 2.33],
      [-1.614, .648, 1.344, 1.998, 2.392], [-1.394, .564, 1.383, 1.927, 2.471],
      [-1.127, .613, 1.412, 1.862, 2.536], [-.863, .69, 1.347, 1.831, 2.56],
      [-.527, .706, 1.202, 1.892, 2.455], [-.202, .719, 1.174, 2.037, 2.332],
    ];
    const jowl = ([z, a, b, lo, hi]: number[], u: number, v: number, h = 0): V =>
      [s * ((a + b) * .5 + ((b - a) * .5 + h) * u), blend(lo, hi, .5 + .5 * v) + h * v, z];
    k.skin(hide, cut(k, muscle).map(row => ring(k.pick(14, 8, 5), (u, v) => jowl(row, u * s, v))));
    if (!k.lod) for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
      const z = -1.493 + .187 * i + .091 * j;
      scute(k, (u, v, h) => {
        const a = -.243 - .508 * j + .28 * s * u + .081 * sin(i);
        return jowl(section(muscle, z + .101 * v), cos(a), sin(a), h);
      }, i + j * 9, .024, j ? chin : hide);
    }
  });
}

// Each scute is a little five or six sided shield with one bevel.
// Lay its foot against the same sections that describe the hide.
type Surface = (u: number, v: number, h: number) => V;
function scute(k: BodyKit, at: Surface, seed: number, h: number, colour = hide) {
  const skew = .161 * sin(seed * 41), shade = cos(seed * 3.613);
  const profile = (r: number, height: number) =>
    ring(k.pick(seed % 3 ? 5 : 6, 5, 4), (u, v) => at(r * (u + skew * v), r * (v - .083 * u + .109 * u * u), height));
  k.dark(.851 + .142 * shade, () =>
    k.skin(colour, [profile(1, -.027), profile(.949, h * .481), profile(.587, h * (1 + .29 * shade))]));
}
function shields(k: BodyKit) {
  if (k.lod === 2) return;
  const n = k.pick(8, 5, 0), m = k.pick(5, 2, 0);
  k.both(s => {
    // Fold staggered rows round the muscle below the ear.
    for (let j = 0; j < m; j++) {
      const row = j / (m - 1);
      for (let i = 0; i < n; i++) {
        const seed = 376 * j + i + s;
        const z = -1.707 + (i + .408 * (j % 2)) * 1.37 / n + .251 * row + .04 * sin(seed);
        const a = -.559 + 1.451 * row + .112 * sin(1.041 * i + .581 * j);
        scute(k, (u, v, h) => {
          const q = a + s * u * .959 / m - .039 * v, t = z + .881 * v / n;
          return add(socket(section(cheek, t), s, cos(q), sin(q)), [s * cos(q), sin(q), 0], h);
        }, seed, .021 + .018 * row);
      }
    }
    // Low, flat plates from the temple down the bridge of the nose.
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < n; i++) {
        const seed = s + 134 * i + 72 * j, z = -3.654 + (i + .417 * j) * 1.659 / n;
        scute(k, (u, v, h) => {
          const a = .332 + .626 * j + .257 * s * u + .051 * v + .021 * sin(seed);
          const row = section(muzzle, z - v * .908 / n), point = bridge(row, s * sin(a), cos(a));
          return add(point, [s * sin(a) * .51, 1, 0], h);
        }, seed, j ? .032 : .019);
      }
    }
    if (k.lod) return;
    // Small shields catch the light on the raised edges of the muzzle.
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5 + j; i++) {
      const t = i / (4 + j), a = -.212 + .312 * j + t * .607;
      const z = -2.481 + .774 * t + .034 * j;
      scute(k, (u, v, h) => {
        const f = a + .362 * u * s, row = section(cheek, z + .113 * v);
        return add(socket(row, s, cos(f), sin(f)), [s * cos(f), sin(f), 0], h);
      }, 91 * i + j * 33, .027);
    }
    for (let i = 0; i < 8; i++) {
      const z = -3.576 + .206 * i;
      scute(k, (u, v, h) => {
        const f = .094 + .077 * s * u, row = section(muzzle, z - .119 * v);
        return add(bridge(row, s * f, sqrt(1 - f * f)), [0, 1, 0], h);
      }, i, .011);
    }
    // Two smaller staggered rows tuck into the socket below the lid.
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) {
      const z = -2.548 + .151 * i + j * .073, a = 1.024 + .622 * j + .243 * sin(i * .38);
      scute(k, (u, v, h) => {
        const f = a + .359 * s * u, row = section(cheek, z + .084 * v);
        return add(socket(row, s, cos(f), sin(f)), [s * cos(f), sin(f), 0], h);
      }, 31 * i + j, .021);
    }
    // Run the last row out under the combed hair at the nape.
    for (let i = 0; i < 5; i++) {
      const z = -1.185 + .205 * i;
      scute(k, (u, v, h) => {
        const a = 1.146 + s * .234 * u - .061 * v, row = section(cheek, z + .117 * v);
        return add(socket(row, s, cos(a), sin(a)), [s * cos(a), sin(a), 0], h);
      }, i + s, .023);
    }
    // A fine pitted line round the lip and a few freckles on the swell.
    for (let i = 0; i < 22; i++) {
      const z = -3.854 + .083 * i, row = section(muzzle, z), a = .267 + .154 * cos(23 * i);
      const at = bridge(row, s * cos(a), sin(a)), r = .014 + .005 * cos(i * 71);
      k.dark(.411, () => k.oval(hide, at, [r * .746, r * .813, r], 5, 2));
    }
  });
}

function eye(k: BodyKit, s: number) {
  const arch = s === 1, y = arch ? 3.033 : 2.991, pin: V = [s * .789, y, -1.713];
  const open = arch ? .412 : -.018, tilt = arch ? -.028 : .231;
  const n = k.pick(22, 12, 7), yaw = -.524 * s;
  const at = (u: number, v: number, w: number): V => add(pin, [s * u, v, w]);
  const glass = (x: number, v: number, h = 0) => at(x, v,
    -.322 * sqrt(max(.001, 1 - (x / .369) ** 2 - (v / .343) ** 2)) - h);

  k.rotate(pin, [0, yaw, 0], () => {
    // Return the green orbital rim around the outer corner of the eye.
    k.skin(hide, cut(k, [
      [-.145, .312, .213], [-.211, .35, .249], [-.223, .382, .29], [-.196, .434, .337],
      [-.129, .476, .398], [.002, .501, .441], [.156, .493, .451], [.31, .449, .408], [.476, .343, .309],
    ]).map(([z, w, h]) => ring(n, (u, v) => {
      const t = max(0, s * u);
      return at(s * u * w, h * v + .063 * t - .033 * (1 - v * v), z + .161 * t ** 4 - .058 * v * v);
    })));
    k.oval('bulb_ffb02b', pin, [.369, .343, .322], n, k.pick(8, 6, 4));
    k.rotate(pin, [0, 0, tilt * s], () => {
      // A rounded violet edge around each lid, darkest where they meet.
      function lid(top: boolean) {
        const first = top ? open : .563, dir = top ? 1 : -1, steps = k.pick(4, 3, 2);
        const cap = (a: number, r: number) => ring(n, (u, v) =>
          at(s * u * r * cos(a), dir * (r - .021) * sin(a), -v * dir * (r - .009) * cos(a)));
        const rows = k.lod ? [cap(first, .398)] :
          [cap(first + .05, .363), cap(first, .379), cap(first, .397), cap(first + .051, .404)];
        for (let i = 1; i <= steps; i++) rows.push(cap(blend(first, 1.541, i / steps), .402 - .018 * (i / steps) ** 3));
        k.skin(plum, rows);
        if (k.lod < 2) k.skin(ink, [cap(first - .036, .367), cap(first - .024, .396), cap(first + .013, .401)]);
      }
      lid(false);
      k.spring('lid' + s, pin, { axis: [1, 0, 0], limit: .479, low: -1.128, horn: .389, hz: 8.3, damping: .734,
        move: m => -(arch ? 1.201 : .747) * bell((m.time % 5.786 - 4.602 + s * .009) / .074) }, () => lid(true));

      // Heavy ridge carried back over the temple, then the narrow blade
      // of the brow rising to a point well behind it.
      const brow = (u: number, a: number, v: number, ridge: boolean) => {
        const f = (u + .465) / 1.031;
        const a0 = sin(pi * f), cut = .056 + .944 * a0 ** .531;
        const h = arch ? .132 + .264 * sin(pi * (.853 * f + .043)) - .082 * f
          : .023 + .122 * a0 - .017 * f + .057 * f ** 3;
        const reach = -.334 + 1.184 * (u - .044) ** 2 + .591 * max(0, u) ** 2;
        const r = ridge ? .197 * cut : .064 * cut * (1.204 - .64 * f);
        const z = ridge ? reach + .316 + (.027 + cut * .269) * v
          : reach - .049 + r * v * .863 + .052 * (1 - f) ** 5;
        const w = ridge ? .095 + .052 * cut - .207 * max(0, v) * f * f : .026 - .062 * f ** 6;
        return at(u, h + w + r * a, z);
      };
      for (const ridge of [true, false]) {
        const m = k.pick(ridge ? 21 : 14, 8, 4);
        const rows = Array.from({length: m + 1}, (_, i) => ring(k.pick(ridge ? 16 : 7, 6, 4),
          (u, v) => brow(1.031 * i / m - .465, s * u, v, ridge)));
        k.skin(ridge ? hide : black, rows);
      }
      if (!k.lod) for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) {
        const w = -.329 + .111 * i + .051 * j;
        scute(k, (u, v, h) => {
          const a = .481 + .625 * j + .094 * cos(6 * i) - .349 * v;
          const point = brow(w + u * s * .061, sin(a), -cos(a), true);
          return add(point, [0, sin(a), -cos(a)], h);
        }, i * 13 + j * 32, .014 + .003 * i);
      }
    });

    if (k.lod < 2) {
      // The creases stop just short of the temple.
      for (let j = 0; j < 2; j++) {
        const row = (t: number) => {
          const u = .096 + .345 * t + .021 * j, v = -.283 + .162 * t ** 1.66 - j * .051;
          const w = -.267 + .301 * t ** 1.621 + j * .048;
          const r = .002 + .027 * sin(pi * t) * (1 - .281 * j);
          return ring(k.pick(6, 4, 3), (a, b) => at(u, v + r * s * a, w + r * b));
        };
        k.dark(.746, () => k.skin(hide, Array.from({ length: 7 }, (_, i) => row(i / 6))));
      }
    }
    function pupil() {
      const x = arch ? -.092 : -.048, v = arch ? -.052 : -.082;
      // A pool of amber round a tapered slit. Both the slit and its two
      // little reflections follow the curvature of the cornea.
      const lens = (r: number, h: number, w: number) =>
        ring(k.pick(20, 12, 6), (a, b) => glass(x - s * a * r * (1 - .641 * b * b), v + b * h, w));
      k.skin('#d9630a', [lens(.124, .228, -.016), lens(.119, .224, .007), lens(.042, .101, .013)]);
      if (!k.lod) for (let i = 0; i < 13; i++) {
        const a = 1.224 + .273 * i, r = .104 + .048 * cos(21 * i);
        const near = glass(x + .149 * cos(a), v + .126 * sin(a), .004);
        const far = glass(x + (.177 + r * .434) * cos(a), v + .181 * sin(a), .003);
        k.tube('#d9630a', near, far, .006, .002, 3);
      }
      k.skin(ink, [lens(.091, .197, .004), lens(.081, .203, .023), lens(.033, .129, .037)]);
      k.oval('#fff9e9', glass(x + s * .044, v + .05, .039), [.039, .036, .013], k.pick(9, 6, 4));
      if (!k.lod) k.oval('#fff9e9', glass(x - s * .024, v + .004, .039), [.014, .013, .008], 6);
    }
    if (arch) k.spring('glance', pin, { axis: [0, 1, 0], hz: 5.431, damping: .658, move: m => .378 * m.front, limit: .389 }, pupil);
    else pupil();
  });
}

function hair(k: BodyKit) {
  // Part the hair at a low sharp peak. The comb travels up, then flat
  // over the crown and down behind the ear.
  function line(t: number, u: number, h: number): V {
    const f = abs(u), part = sin(pi * t), turn = 1 - (1 - t) ** 3;
    const tip = .427 * min(1, 1.916 * f) - .207 * f * f;
    const x = u * (1.061 + .149 * part - .137 * t * t) + .16 * part * (1 - f * f);
    const y = 3.076 + .635 * turn - .481 * t ** 4 + tip * (1 - t) ** 3 - .606 * f ** 3 * turn + h;
    const z = -1.976 + 2.093 * t + (.277 * f + .524 * f * f) * (1 - t) ** 3;
    return [x, y, z];
  }
  const n = k.pick(10, 7, 5), count = k.pick(7, 4, 0);
  k.skin(black, Array.from({ length: n + 1 }, (_, j) =>
    ring(k.pick(24, 14, 8), (u, v) => line(j / n, u, v > 0 ? 0 : v * (.023 + .128 * sin(j * pi / n))))));
  k.both(s => {
    for (let j = 0; j < count; j++) {
      const side = (j + .5) / count;
      const point = (t: number, a: number, b: number) => {
        const f = side - .162 * sin(2.4 * side) * (1 - t) ** 4, bow = sin(pi * t);
        return line(t, s * (f + a * .61 / count), ((.039 + .011 * cos(j * 4)) * b - .012) * (.247 + bow) - .019 * side);
      };
      k.skin(black, Array.from({length: n + 1}, (_, i) =>
        ring(k.pick(5, 4, 3), (a, b) => point(i / n, a * s, b))));
      if (!k.lod) {
        const shine = across(4, t => point(.06 + .46 * t + .018 * cos(j * 7), -.323 * s, .963));
        k.path('#3d415e', shine, .007, 4, .002);
      }
    }
  });
}

// Tuck the windscreen into the crease between the brow and the bridge
// of the nose. The lower lip follows the ridges of the snout.
function windscreen(k: BodyKit) {
  const n = k.pick(24, 14, 8);
  const pane = (z: number, bevel: number) => ring(n, (u, v) => {
    const x = .394 * u * (1 + .14 * v * v);
    const lip = v < 0 ? .205 : .246;
    return [x, 2.868 + (lip + bevel) * v + .036 * u * u, z];
  });
  k.skin('glass', [pane(-1.721, .003), pane(-1.705, .003)]);
  const rim = pane(-1.737, .017);
  k.path('trim', [...rim, rim[0]], .028, k.pick(6, 4, 3));
  for (const s of [-1, 1]) {
    const cuts = k.pick(14, 8, 4);
    const arc = (x: number, u: number, v: number): V => {
      const f = x / .486, hump = bell(f * 2.632);
      return [x, 2.879 + s * (.187 + .159 * abs(f) + u * (.072 + .062 * f * f))
        + (s > 0 ? .017 - .03 * hump : -.069 + .054 * hump), -1.767 + v * (.139 + .013 * hump) - .081 * hump];
    };
    k.skin(hide, Array.from({ length: cuts + 1 }, (_, i) =>
      ring(k.pick(10, 7, 4), (u, v) => arc(.972 * i / cuts - .486, s * u, v))));
    if (!k.lod) for (let i = -3; i <= 3; i++) {
      scute(k, (u, v, h) => {
        const a = s * (.156 - .523 * v);
        return add(arc(.099 * i + .053 * u, sin(a), -cos(a)), [0, sin(a) * s, -cos(a)], h);
      }, i + s, .017);
    }
  }
}

function head(k: BodyKit) {
  nose(k); mouth(k);
  k.outside(() => { cheeks(k); shields(k); windscreen(k); k.both(s => eye(k, s)); });
  hair(k);
}

// Five little fingers and a hooked thumb, with a scallop of stretched
// skin in each gap. The light is warmest where the skin is thinnest.
function wing(k: BodyKit, s: number) {
  const pin: V = [s * 1.009, 3.309, .631];
  const p = (u: number, v: number, h = 0) => add(pin, [s * u, v, .691 * u + .189 * v + h]);
  function finger(j: number, t: number): V {
    const [x, y, bow, depth] = [
      [.603, .143, .093, .027], [.425, .064, .028, .093],
      [.274, -.008, -.024, .112], [.111, -.088, -.048, .051], [.017, -.071, -.074, -.008],
    ][j];
    const b = 4 * t * (1 - t);
    return p(blend(.241, x, t) - (.026 + j * .005) * b, blend(.489, y, t) + bow * b,
      .048 + (depth - .048) * t - .062 * b + .021 * cos(j * 1.914) * t);
  }
  k.spring('bat' + s, pin, { axis: [0, .585 * s, s], limit: 1.01, low: -.89, damping: .399, hz: 8.74,
    move: m => m.air ? .843 * sin(47 * m.air) : m.horn ? .721 * sin(84 * m.horn) * min(1, 4 * (1 - m.horn)) : 0 }, () => {
    if (k.lod === 2) {
      // At a few pixels keep the thumb, the points and the warm web.
      k.drape([across(6, t => p(.214 + .387 * t, .568 - .402 * t + .068 * sin(pi * t))),
        across(6, (t, i) => p(.576 * t - .049, -.087 + .183 * t + (i % 2 ? .111 : 0)))],
        [.24, .354], '#562347', d => d.fill('#bc475c', [5, 18], [94, 70], [34, 91]));
      return;
    }
    const arm = [p(-.061, -.128), p(-.038, -.058, .043), pin, p(.104, .182, .087), p(.134, .214, .089), p(.166, .312, .052),
      p(.182, .409, .028), p(.242, .489, .048)];
    k.skin(black, arm.map(([x, y, z], i) =>
      ring(k.pick(9, 6, 4), (u, v) => [x + u * (.049 - .0036 * i), y - u * s * .022, z - v * (.059 - .0047 * i)])));
    const m = k.pick(6, 4, 2), n = k.pick(4, 3, 2);
    for (let j = 0; j < 5; j++) {
      k.path(black, across(m, t => finger(j, t)), j ? .018 : .027, k.pick(6, 4, 3), .005);
      if (j === 4) break;
      const rows = Array.from({ length: m + 1 }, (_, i) => {
        const t = .024 + .976 * i / m, a = finger(j, t), edge = sub(finger(j + 1, t), a);
        return across(n, u => {
          const f = sin(pi * u), scoop = f * (.113 - .011 * j) * t ** 4;
          return add(add(a, edge, u), [s * (.027 - .021 * j) * scoop, scoop, f * t * (.035 + .009 * t)]);
        });
      });
      k.drape(rows, [.234, .533], '#562347', d => {
        d.fill('#8d3663', [3, 84], [34, 0], [94, 47], [97, 96], [58, 94]);
        d.fill('#bc475c', [29, 75], [41, 16], [75, 52], [84, 92], [41, 88]);
        if (!k.lod) for (let i = 0; i < 3; i++) {
          const y = 29 + i * 25;
          d.line('#6c2447', 1.02, [0, y - 11], [17, y - 8], [26, y], [57, y + 9], [71, y + 16]);
          d.line('#6c2447', .712, [26, y], [49, y - 1], [63, y + 3]);
        }
      }, .005);
    }
    k.path(black, [finger(0, 0), p(.249, .547, .041), p(.215, .579, .013),
      p(.182, .573), p(.17, .541, -.002)], .024, k.pick(6, 5, 3), .003);
  });
}

// Project only the outside of the cloth onto the painted part of the
// print. The solid colour at the unused corner wraps round the edges
// and across the back, so a flap and its lining share one set of folds.
function silk(k: BodyKit, rows: V[][], size: Pair, trim: (pen: Sign) => void, thickness = .033, lapel = false) {
  const uv = new Map<V, Pair>();
  rows.forEach((row, j) => row.forEach((p, i) =>
    uv.set(p, [lapel ? .009 + .982 * i / (row.length - 1) : i / (row.length - 1), .1 + .9 * j / (rows.length - 1)])));
  k.project(p => uv.get(p)!, () => k.drape(rows, size, lapel ? coat : lining, d => {
    d.box(lapel ? lining : coat, 0, 6, 100, 94);
    trim(d);
  }, thickness));
}

// The collar is deep on the shoulders. Its raked points pass the ears
// and the stiff silk returns to the crown in one long curve.
function collar(k: BodyKit, s: number) {
  const n = k.pick(21, 12, 5), m = k.pick(6, 4, 2);
  function at(u: number, v: number, h: number): V {
    const a = u * pi * .5, tip = u ** 3, f = sin(a), roll = 4 * v * (1 - v);
    const breadth = 1.361 + .179 * v + .013 * roll;
    const x = breadth * f + .152 * tip * (1 - v) - .001 * (1 - u);
    const top = 3.558 + .306 * (u < .446 ? (u / .446) ** 2.13 : 1 - ((u - .446) / .554) ** .49 * 2.546);
    const y = blend(2.717 - .515 * f, top, v) + .106 * roll * f;
    const z = .447 + .201 * v - .186 * f - (.074 + .892 * tip) * (1.654 - .391 * v)
      - .212 * f ** 4 - .109 * roll * f + .042 * sin(13 * u) * roll;
    return [s * (x - h * f * f), y, z - h * (1 - f ** 4)];
  }
  const rows = Array.from({ length: m + 1 }, (_, j) => across(n, a =>
    at(s < 0 ? a : 1 - a, 1 - j / m, .021)));
  silk(k, rows, [.462, .441], d => {
    d.box(coat, 0, 6, 100, 7.59);
    d.box(gold, 0, 13.54, 100, .943);
    d.box(coat, s > 0 ? 0 : 96, 0, 4, 100);
    d.box(gold, s > 0 ? 4 : 95.56, 14, .463, 86);
  }, .06, true);
  if (k.lod < 2) k.path(coat, [...across(n, u => at(u, 1, -.006)), ...across(m, v => at(1, 1 - v, 0)).slice(1)],
    .036, k.pick(6, 4, 3), .041);
}

// The order of the bath. Pin the ribbon high and let it turn back
// through a little gold loop. Facets run from each point to the stone.
function medal(k: BodyKit) {
  const centre: V = [1.549, 2.512, -1.046];
  const star = (x: number, inner: number, outer: number) =>
    Array.from({ length: 16 }, (_, j) => {
      const a = j * pi / 8 + .107, r = j % 2 ? inner : outer * (j % 4 ? .802 : 1.054);
      return add(centre, [x, r * cos(a), r * sin(a)]);
    });
  k.rail(gold, [star(-.092, .075, .085), star(.008, .111, .248), star(.049, .073, .08)]);
  if (k.lod === 2) return;
  k.rail(lining, [.047, .069, .076].map((x, i) =>
    ring(10, (u, v) => add(centre, [x, u * (.075 - i * i * .009), v * (.069 - i * i * .009)]))));
  if (!k.lod) k.hoop(gold, 'x', [1.55, 2.757, -1.023], .049, .012, 12);
  k.both(s => {
    const rows = Array.from({ length: k.lod ? 3 : 7 }, (_, i) => {
      const t = i / (k.lod ? 2 : 6);
      return across(k.lod ? 1 : 3, u => [1.553 - .085 * (1 - t) ** 6 + .017 * sin(t * pi) + .011 * sin(u * pi),
        2.991 + .041 * s - (.229 + .041 * s) * t + (u - .5) * s * .067, -1.004 + .013 * t + .157 * s * (1 - t) + (.5 - u) * .129]);
    });
    k.drape(rows, [.128, .379], lining, d => {
      d.box(gold, 7, 0, 5, 100); d.box(gold, 88, 0, 5, 100);
    }, .016);
  });
}

// The gathers come from the nape, opening out into six scallops.
// Leave a deep hollow for the tail between the middle two.
function fall(f: number, v: number): V {
  const side = abs(f), edge = side ** 6, tip = v ** 6, bow = sin(pi * v);
  const neck = (1 - v) ** 8;
  const drift = (.121 * sin(pi * f) + .068 * sin(2.31 * pi * v) * (1 - edge)) * bow;
  const fold = -cos(6 * pi * (f + drift)), crest = fold + .347 * (1 - fold * fold);
  const point = 1 - abs(cos(3 * pi * f)) ** .63;
  const x = (1.352 + .009 * bow - .017 * tip) * f + .049 * bow * sin(6 * f);
  const y = 3.42 - .274 * neck * (1 - .947 * f ** 4) + .095 * bow - .226 * v - .256 * tip - .134 * f * f - (.074 - .07 * bow + .234 * tip) * edge
    + (.069 + .151 * v) * crest * (1 - .773 * edge) * (1 - tip) ** 2 - (.154 + .349 * side) * point * tip;
  const z = -.249 + (.762 - .297 * edge) * (1 - v) ** 4 + 3.73 * v + (.329 * point + .071 * side) * tip - .141 * edge;
  return [x, y, z];
}

function train(k: BodyKit) {
  const n = k.pick(48, 30, 12), m = k.pick(10, 7, 4);
  const rows = Array.from({ length: m + 1 }, (_, j) => across(n, u => fall(2 * u - 1, j / m)));
  silk(k, rows, [.18, .817], d => {
    d.box(lining, 0, 97.54, 100, 2.46); d.box(gold, 0, 97.03, 100, .56);
    d.box(gold, 0, 96.23, 100, .25);
  });
  // The turns under the hem put the root of the tail in deep shade.
  const count = k.pick(24, 24, 12);
  k.dark(.22, () => k.skin(hide, Array.from({ length: count + 1 }, (_, i) => {
    const f = 2 * i / count - 1, [x, y, z] = fall(f, 1), arc = .341 * f * f;
    return [[x, y - .043, z - .079], [x, y - .18, z - .254],
      [x * .93, 2.3 + .21 * (y - 2.72), 3.299 - arc], [x * .89, 2.45, 2.814 - arc],
      [x, y - .012, z - .23]];
  })));
  if (k.lod < 2) k.both(s => k.path(coat, across(m, v => fall(s, v)), .057, k.pick(6, 4, 3), .034));
}

// Close to the shoulders the cloth turns all the way under. Further
// down, just a shallow roll under the name and a curled, pointed tip.
function curtain(k: BodyKit, s: number) {
  const p = k.pick(30, 16, 9), q = k.pick(8, 5, 2);
  function at(u: number, v: number): V {
    const edge = u ** 11, turn = (1 - v) ** 6, curl = (1 - u) ** 9;
    const tuck = bell(23 * (u - .067 - .049 * v)) + bell(21 * (u - .891 + .037 * v));
    const scallop = sin(5.3 * pi * u + 1.236 * v) * (.067 + .043 * edge);
    const z = -.636 + 4.137 * u + .069 * v + edge * (.337 * v - .246 * turn) + .191 * turn * curl;
    const [seam, crown] = fall(1, min(1, max(0, (z + .39) / 3.8)));
    const x = blend(1.451 + (.045 + .03 * u) * v + scallop - .181 * tuck - .085 * curl, seam - .024 + .064 * curl, turn);
    const top = crown - .032 - .074 * curl + .059 * bell(14 * (u - .098));
    const hem = 2.121 + .054 * sin(4.12 * pi * u + .157) + .227 * curl - .116 * edge + .102 * tuck;
    return [s * x, blend(top, hem, v) + .033 * sin(pi * v), z];
  }
  const rows = Array.from({ length: q + 1 }, (_, i) => across(p, a => at(s < 0 ? a : 1 - a, i / q)));
  silk(k, rows, [2.73, .84], d => {
    d.name('crocula', 17.76, 23.45, 66.5, 68.4);
    d.box(lining, 0, 95.5, 100, 4.5); d.box(gold, 0, 94.49, 100, 1.1);
  });
  if (k.lod < 2) k.path(coat, across(q, v => at(0, v)), .032, 5, .021);
}

function cape(k: BodyKit) {
  k.spring('cloak', [0, 3.03, 1.347], { lose: 13.5, toss: [-4.1, 7, 3.5], float: true,
    off: [[0, .391, 176, 1189, .127, 'noise'], [.143, .514, 534, 146, .081, 'noise']] }, () => {
    k.both(s => collar(k, s)); medal(k);
  });
  k.spring('train', [0, 3.34, .257], { parent: 'cloak', axis: [-1, 0, 0], low: 0, limit: .142,
    wind: .053, force: [0, -.05, .04], duration: 1.25, horn: .121, flutter: .021, hz: 2.331, damping: .447 }, () => train(k));
  k.both(s => k.spring('cape' + s, [s * 1.232, 3.203, -.052], {
    parent: 'train', axis: [-.408, s, .05 * s], low: 0, limit: 1.131,
    wind: .006, force: [-.017 * s, -.01, .009], duration: 1.194, move: m => 1.092 * min(1, 1.832 * sin(pi * m.horn)),
    flutter: .008, hz: 2.41, damping: .571,
  }, () => curtain(k, s)));
  // The spare pleat is folded flat across the shoulders. Pull it out
  // under the turned edge until its three points stand above the silk.
  k.both(s => k.spring('pleat' + s, [s * 1.353, 3.028, 1.382], {
    parent: 'cape' + s, axis: [0, .166 * s, -s], low: 0, limit: 1.603, hz: 3.12, damping: .63,
    duration: 1.163, move: m => 1.556 * min(1, 1.722 * sin(pi * m.horn)),
  }, () => {
    const rows = [1, 0].map(v => across(k.pick(18, 12, 6), t => {
      const u = s < 0 ? 1 - t : t, z = .416 + u * 2.973;
      const point = 1 - abs(cos(3 * pi * u)) ** .6;
      const span = .042 + (.292 + .558 * point) * sin(pi * u) ** .411 * (.814 + .399 * u);
      const seam = 1.352 - .041 * (1 - u) ** 7 - .091 * u ** 4;
      return [s * (seam - v * span), 3.026 - .166 * (z - 1.382) - .104 * (1 - v) + .041 * sin(5 * pi * u) * v - .1 * u ** 12 - k.pick(0, 0, .13) * u ** 3, z];
    }));
    k.dark(.634, () => k.drape(rows, [.241, .223], lining, d => {
      d.box(gold, 0, 1, 100, 3.4);
    }, .019));
  }));
}

// The stout shelf for the two little rear lanterns also carries the
// race number, just to the left of the tail.
function lamps(k: BodyKit) {
  const n = k.pick(13, 8, 5);
  k.loft(black, [[3.008, 2.081, 2.395, 1.103, .141], [3.312, 2.07, 2.453, 1.156, .141],
    [3.413, 2.079, 2.45, 1.126, .152], [3.459, 2.113, 2.423, 1.088, .113]], k.pick(2, 1, 1));
  k.both(s => {
    const beam: V = [1.293 * s, 2.066, -1.61];
    k.rotate(beam, [0, -.348 * s, .081 * s], () => {
      if (k.lod < 2) k.skin(gold, [[-.028, .148], [.018, .166], [.143, .157], [.237, .123]].map(([z, r]) =>
        ring(n, (u, v) => add(beam, [u * r, v * r * .612, z]))));
      k.oval(lamp, beam, [.131, .079, .073], n, k.pick(5, 4, 2));
    });
    const back: V = [.932 * s, 2.341, 3.442];
    if (k.lod < 2) k.skin(gold, [[-.059, .168], [.001, .184], [.055, .158]].map(([z, r]) =>
      ring(n, (u, v) => add(back, [u * r, v * r * .691, z]))));
    k.oval('lamp_tail', add(back, [0, 0, .046]), [.146, .099, .064], n, k.pick(5, 4, 2));
    k.oval('lamp_brake', add(back, [0, 0, .093]), [.104, .074, .054], n, k.pick(5, 4, 2));
  });
  k.number('back', [-.854, 2.16, 3.466], .272, black);
}

function bodywork(k: BodyKit) {
  k.box(coat, [0, 2.153, 1.021], [1.828, .106, 4.661], .032);
  const back: [number, number, number, number, number][] = [
    [-.783, 2.142, 2.248, .87, .032], [-.25, 2.149, 2.371, 1.162, .071],
    [.047, 2.175, 3.115, 1.236, .402], [.442, 2.132, 3.252, 1.301, .472],
    [.788, 2.131, 3.227, 1.312, .526], [1.151, 2.141, 3.124, 1.293, .464],
    [1.698, 2.111, 2.899, 1.256, .379], [2.483, 2.124, 2.743, 1.171, .298],
    [3.113, 2.113, 2.656, .921, .259], [3.362, 2.133, 2.549, .678, .201],
  ];
  k.loft(hide, k.lod < 2 ? back : back.filter((_, i) => i === 0 || i % 2 === 1));
  if (k.lod < 2) k.both(s => {
    // Broader and flatter scales below the two little shoulders.
    const n = k.pick(10, 6, 0), ranks = k.lod ? 1 : 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < ranks; j++) {
      const z = .171 + (i + .286 * j) * 2.988 / n;
      if (abs(z - 2.422) < .213) continue;
      scute(k, (u, v, h) => {
        const [t, lo, hi, w, radius] = section(back, z + v * 1.61 / n);
        const r = min(radius, (hi - lo) * .4975);
        const a = .473 + .686 * j + u * s * .397 - .133 * v + .071 * sin(9 * i);
        return [s * (w - r + (r + h) * cos(a)), hi - r + (r + h) * sin(a), t];
      }, 13 * i + j, .039);
    }
  });
  lamps(k);
}

// The milk float is one bottle short.
function passenger(k: BodyKit) {
  gull(k, [-.568, 3.548, -.699], ([x, y, z]) => {
    const top: V = [x, y, z - .007];
    k.tube(bone, add(top, [0, -.116, -.014]), top, .033, .017, k.pick(10, 7, 4));
    if (k.lod < 2) k.tube(gold, top, add(top, [0, .012, 0]), .023, .024, 8);
  }, { scale: .94 });
}

// The tail goes down between the two tyres before curling back up.
// Use the tangent of the bend to turn both rows of crests with it.
function tail(k: BodyKit) {
  const path = (t: number): V => [
    1.465 * t * t - .164 * sin(3.337 * t),
    2.442 - .536 * sin(3.102 * t) + .059 * t ** 6,
    2.944 + 1.087 * sin(2.127 * t),
  ];
  function skin(t: number, u: number, v: number, h = 0): V {
    const tangent = sub(path(t + .001), path(t - .001));
    const right = normal([tangent[2], 0, -tangent[0]]), up = normal(cross(tangent, right));
    const r = .609 * max(0, 1 - t) ** .879 + .012;
    return add(add(path(t), right, u * (r + h)), up, v * ((.583 + .442 * t) * r + h));
  }
  const at = (t: number, a: number, h = 0) => skin(t, sin(a), cos(a), h);
  const count = k.pick(12, 9, 5), joint = .576;
  function section(start: number, end: number, taper: boolean) {
    const n = k.pick(10, 7, 4);
    k.dark(taper ? 1 : .701, () => k.skin(hide, Array.from({ length: n + 1 }, (_, i) => {
      const t = blend(start, end, i / n), inset = (taper ? !i : i === n) ? -.048 : 0;
      return ring(k.pick(16, 11, 6), (u, v) => skin(t, u, v, inset));
    })));
    k.both(s => {
      for (let j = 0; j < count; j++) {
        const t = .126 + (.812 - .048 * k.lod) * (j + .025 * s) / (count - 1);
        if ((t > joint) !== taper) continue;
        const single = t > .621, a = single ? 0 : s * (.689 - .783 * t);
        const height = (.172 + .064 * bell((t - .609) * 6)) * (1 - t ** 3);
        const row = (width: number, rise: number, shift: number) => ring(k.pick(7, 5, 3), (u, v) =>
          at(t + (.713 * shift - v * width) * .463 / count, a + u * width * (single ? .341 : .239), rise));
        const rows = [row(1, -.044, -.19), row(.062, height, 1.096)];
        if (k.lod < 2) rows.splice(1, 0, row(.936, .038, .064), row(.459, .738 * height, .779));
        if (!single || s > 0) k.dark(.731 + .099 * sin(21 * j + s), () => k.skin(hide, rows));
        if (k.lod) continue;
        for (let i = 0; i < 2; i++) scute(k, (u, v, h) => {
          const q = a + s * (.551 + .619 * i + .34 * t ** 3);
          return at(t - .041 * v - .027 * i, q + .308 * u, h);
        }, j + s + i, .023);
      }
    });
  }
  k.spring('tail', path(.025), { axis: [0, 1, 0], rear: .286, force: [-.197, .01, .094],
    hz: 1.626, damping: .347, limit: .352, flutter: .044 }, () => section(0, joint + .049, false));
  k.spring('curl', path(joint), { parent: 'tail', axis: [0, .92, .514], rear: .256, force: [-.183, -.22, .064],
    hz: 1.577, damping: .319, limit: .366, horn: .226, flutter: .059 }, () => section(joint - .052, 1, true));
}

// He does have a good reason for keeping the curtains drawn.
// A fat flip-top bottle, tied down like a spare wheel.
function sunCream(k: BodyKit) {
  const orange = '#ef8017', honey = '#ffd33d';
  const centre: V = [0, 2.622, 2.422];
  const bottle = [
    [2.616, .371, .24], [2.661, .497, .331], [2.727, .538, .362],
    [2.871, .531, .356], [3.142, .49, .312], [3.361, .487, .302],
    [3.511, .511, .311], [3.612, .472, .276], [3.689, .324, .219],
    [3.725, .238, .176], [3.758, .234, .175],
  ];
  k.rotate(centre, [-.254, -.071, .033], () => {
    const n = k.pick(24, 16, 10);
    const shape = (u: number) => Math.sign(u) * abs(u) ** .621;
    function shell(mat: string, rows: number[][]) {
      k.skin(mat, rows.map(([y, w, d]) => ring(n, (u, v) =>
        [shape(u) * w, y, centre[2] - shape(v) * d])));
    }
    shell(bone, cut(k, bottle));
    shell(orange, [[3.715, .262, .194], [3.749, .287, .197], [3.858, .283, .196], [3.885, .241, .176]]);
    if (k.lod < 2) {
      shell(honey, [[3.801, .288, .199], [3.818, .287, .198]]);
      k.oval(orange, [0, 3.824, 2.613], [.11, .048, .029], k.pick(12, 7, 5));
    }
    // One big sun. Follow the waist closely so the whole front shines
    // when the cape first comes off.
    const m = k.pick(7, 5, 3);
    const rows = Array.from({ length: m + 1 }, (_, j) => {
      const [y, w, d] = section(bottle, 3.592 - .786 * j / m);
      return across(k.pick(10, 6, 4), u => {
        const x = .786 * (u - .5);
        return [x, y, centre[2] + d * (1 - abs(x / w) ** 3.22) ** .311 + .007];
      });
    });
    k.drape(rows, [.517, .517], bone, d => {
      for (let j = 0; j < 12; j++) {
        const a = j * tau / 12;
        const p = (r: number, f: number): Pair => [50 + r * cos(a + f), 50 + r * sin(a + f)];
        d.fill(orange, p(28, -.159), p(46, -.063), p(28, .159), p(26, 0));
      }
      d.disc(orange, 50, 50, 23); d.disc(honey, 50, 50, 20.5);
    }, .013);
    k.both(s => {
      const band = [[.141, 3.711], [.318, 3.704], [.47, 3.642], [.534, 3.523], [.583, 3.186],
        [.631, 2.975], [.831, 2.793], [1.029, 2.634], [1.127, 2.431], [1.049, 2.283]];
      k.rail(flesh, cut(k, band).map(([x, y]) =>
        [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) =>
          [s * x + .018 * u, y + .014 * u * s, centre[2] + .108 * v])));
      if (k.lod < 2) for (let i = 0; i < 2; i++) {
        const x = (.592 + i * .038) * s, y = 3.147 - .166 * i;
        k.tube(gold, [x, y, 2.291], [x, y, 2.553], .027, .027, 7);
      }
    });
  });
}

export default {
  id: 'crocula', name: 'COUNT CROCULA', frames: ['sixpence'],
  line: 'Wears factor fifty.',
  paint: ['#659946', '#171427', '#e3123b'],
  horn: organ,
  landing: speed => speed > 9 ? chatter : bite,
  draw(k) {
    bodywork(k); head(k); cape(k); tail(k);
    k.reveal('cloak', () => sunCream(k));
    k.both(s => wing(k, s)); passenger(k);
  },
} satisfies Body;
