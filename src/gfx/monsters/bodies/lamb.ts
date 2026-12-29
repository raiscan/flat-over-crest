import type { Body, BodyKit, Step, V } from '../body.ts';
import { face } from '../body.ts';
import { gull } from '../gull.ts';

const name = 'LITTLE LAMB';
const coal = '#35343d', wool = 'primary', brass = 'bronze', gold = '#f9bb35', chrome = 'metal_bright', ink = 'trim';
const bone = '#ca995a';

// Four rising sweeps with a drop between gears under the dying chime.
const baa: Step[] = [[0, .083, 552, 103, .66, 'clack'], [0, .719, 632, 628, .81, 'ring'], [.003, .443, 1658, 1639, .445, 'ring']];
for (let gear = 0; gear < 4; gear++) {
  const at = .089 + .19 * gear + .011 * gear ** 2, length = .206 + .023 * gear, f = 104 + 13 * gear;
  baa.push([at, length, f, f + 71, .58, 'horn'], [at, length, f * 3.08, (f + 71) * 2.99, .36, 'whine']);
}

// The first turn rises out of the brow. The second comes forward clear of the ear.
function horn(k: BodyKit, s: number) {
  const n = k.pick(31, 19, 12), cut = .793, sides = k.pick(12, 8, 5);
  function at(t: number): V {
    const a = .319 + 7.628 * t, r = .878 - .565 * t;
    return [s * (.633 + .943 * t * (2.46 - 2.18 * t + .72 * t * t)),
      2.912 + .903 * r * Math.sin(a) - .111 * Math.exp(-15 * t),
      -1.476 - 1.139 * r * Math.cos(a) + .328 * Math.exp(-18 * t)];
  }
  const width = (t: number) => .291 - .222 * t;
  k.path(bone, Array.from({ length: n + 1 }, (_, i) => at(cut * i / n)), width(0), sides, width(cut));
  const steps = k.pick(8, 5, 3);
  k.path(brass, Array.from({ length: steps + 1 }, (_, i) => at(cut + (1 - cut) * i / steps)), width(cut) * 1.128, sides, .022);
  k.tube(gold, at(cut - .009), at(cut + .018), .146, .126, sides);
  if (k.lod < 2) {
    const ridges = k.lod ? 8 : 17;
    for (let i = 1; i < ridges; i++) {
      const t = cut * i / ridges, r = width(t);
      k.dark(.69, () => k.tube(bone, at(t - .007), at(t + .007), r * 1.067, r * 1.006, k.pick(11, 7, 5)));
    }
    k.tube(gold, at(.918), at(.935), .081, .075, sides);
  }
}

function eye(k: BodyKit, s: number) {
  const x = s * .832, n = k.pick(12, 8, 5), q: V = [x, 2.794, -2.496];
  k.rotate(q, [0, -.546 * s, .239 * s], () => {
    k.oval(ink, q, [.249, .143, .138], n, k.pick(5, 4, 3));
    k.oval(gold, [x, 2.794, -2.583], [.191, .099, .094], n, k.pick(5, 4, 3));
    k.oval(ink, [x - s * .025, 2.794, -2.658], [.107, .037, .027], n, k.pick(4, 3, 3));
    if (!k.lod) k.oval('#fff8dc', [x - s * .077, 2.823, -2.676], [.024, .021, .019], 6, 3);
    k.oval(coal, [x, 2.938, -2.514], [.293, .095, .159], n, k.pick(5, 4, 3));
  });
}

function head(k: BodyKit) {
  k.loft(coal, [[-3.172, 1.926, 2.321, .391, .122], [-3.014, 1.852, 2.349, .458, .193], [-2.56, 1.97, 2.368, .727, .199],
    [-1.85, 2.04, 2.353, .848, .15], [-1, 2.06, 2.265, .723, .07]]);
  k.both(s => {
    k.outside(() => {
      k.loft(coal, [[-3.024, 2.109, 2.34, .085, .082, .343 * s], [-2.681, 2.043, 2.529, .117, .106, .637 * s],
        [-2.434, 2.025, 2.987, .169, .155, .825 * s], [-2.12, 2.045, 3.332, .2, .181, .899 * s],
        [-1.38, 2.119, 3.39, .21, .17, .786 * s], [-.934, 2.12, 2.82, .157, .13, .731 * s]]);
      const n = k.pick(12, 8, 5);
      k.oval(coal, [s * .827, 2.798, -2.31], [.287, .392, .289], n, k.pick(5, 4, 3));
      k.oval(coal, [s * .779, 3.193, -2.119], [.293, .256, .204], n, k.pick(5, 4, 3));
      horn(k, s); eye(k, s);
    });
    const p: V = [s * .256, 2.334, -3.131];
    k.rotate(p, [-.32, -.22 * s, -.445 * s], () => {
      k.oval(coal, p, [.203, .113, .146], k.pick(12, 8, 6));
      k.oval(ink, [p[0], 2.363, -3.223], [.137, .062, .083], k.pick(12, 8, 6));
    });
  });
  k.loft(coal, [[-2.351, 3.189, 3.227, .694, .018], [-2.165, 3.144, 3.448, .966, .131], [-1.372, 3.235, 3.632, .826, .188],
    [-.45, 3.194, 3.49, .74, .129]]);
  k.outside(() => k.box('glass', [0, 2.769, -2.15], [1.479, .888, .015]));
  k.box(coal, [0, 2.603, .314], [1.164, .935, .08], .025);
  if (k.lod < 2) {
    k.outside(() => {
      k.both(s => k.path(ink, [[s * .406, 2.351, -2.167], [s * .697, 2.558, -2.167], [s * .697, 3.164, -2.167]], .029));
      k.tube(ink, [-.411, 2.359, -2.173], [.411, 2.359, -2.173], .027);
    });
  }
}

function ear(k: BodyKit, s: number) {
  const ear: V = [s * .935, 2.762, -2.193];
  k.spring('ear' + s, ear, {
    outside: true, axis: [0, 0, 1], force: [.043, -.115 * s, .054], horn: .47 * s, flutter: .089, hz: s > 0 ? 3.3 : 4.1, damping: .22, limit: .43,
  }, () => {
    const x = 1.337 * s, p: V = [x, 2.734, -2.32];
    k.rotate(p, [0, .222 * s, -.13 * s], () => {
      k.oval(coal, p, [.383, .151, .129], k.pick(12, 8, 6));
      k.oval('#e99986', [x, 2.734, -2.41], [.306, .097, .067], k.pick(12, 8, 5), k.pick(5, 4, 3));
    });
    if (s < 0) return;
    k.rotate(p, [0, -.34, .045], () => {
      // A blank yellow tag, square at the bottom, narrowing to a round stud.
      k.rotate([x, 2.529, -2.446], [-Math.PI / 2, 0, 0], () => {
        const rows = [[-2.59, .118], [-2.56, .153], [-2.455, .153], [-2.367, .072], [-2.303, .063], [-2.283, .035]];
        k.loft(gold, rows.map(([z, r]) => [z, 2.502, 2.553, r, .017, x]), k.lod ? 1 : 2);
      });
      k.bolt([x, 2.645, -2.472], [0, 0, -1], .034);
    });
  });
}

function bell(k: BodyKit) {
  const pin: V = [0, 1.926, -2.626], n = k.pick(18, 10, 5);
  k.both(s => k.tube('secondary', [.081 * s, 1.921, -2.626], [s * .573, 2.083, -2.318], .067, .067, 5));
  k.spring('bell', pin, {
    force: [-.13, .114, -.4], wind: -.37, horn: .923, limit: .778, hz: 2.2, damping: .125,
    stop: [[0, .434, 851, 840, .52, 'ring']],
  }, () => {
    k.tube(brass, pin, [0, 1.461, -2.626], .062, .023, k.pick(8, 6, 4));
    k.oval(brass, [0, 1.445, -2.626], [.081, .079, .082], k.pick(12, 8, 5));
    const lip: V = [0, 1.521, -2.626];
    k.rotate(lip, [0, 0, Math.PI / 2], () => {
      k.lathe(brass, lip, [[0, .241], [.052, .246], [.12, .19], [.289, .152], [.333, .073], [.329, .039],
        [.286, .049], [.214, .125], [.055, .183], [0, .222]], n);
    });
    k.tube(gold, [0, 1.542, -2.626], [0, 1.567, -2.626], .252, .252, n);
    if (k.lod < 2) k.tube(gold, [0, 1.738, -2.626], [0, 1.758, -2.626], .18, .179, n);
  });
}

function gear(k: BodyKit) {
  k.lights(-2.814, 2.583, 2.192, .754, true);
  k.both(s => k.box(coal, [s * .711, 2.191, -2.607], [.478, .306, .422], .107));
  k.box('secondary', [0, 2.187, 2.457], [1.941, .312, .272], .037);
  k.number('back', [0, 2.187, 2.598], .38);
  k.box(ink, [0, 2.059, -3.18], [.986, .337, .068], .025);
  for (let i = -2; i <= 2; i++) k.box(chrome, [0, 2.059 + i * .069, -3.221], [.962, .027, .023]);
  k.both(s => k.box(chrome, [.473 * s, 2.074, -3.239], [.043, .388, .046]));
  k.tube(chrome, [-.455, 1.917, -3.244], [.455, 2.201, -3.244], .021);
  if (k.lod < 2) {
    for (const y of [1.954, 2.154]) k.tube(brass, [-.469, y - .035, -3.257], [-.469, y + .035, -3.257], .035);
    k.box(gold, [.43, 2.129, -3.263], [.152, .034, .035]);
    k.both(s => k.box('accent', [s * .387, 2.162, 2.596], [.287, .067, .033]));
  }
}

// The outer lock tucks under the next one. The last turn stands proud of the fleece.
function lock(k: BodyKit, p: V, s: number, r: number, angle: number, tilt: number) {
  k.rotate(p, [0, 0, tilt * s], () => {
    const [x, y, z] = p;
    k.oval(wool, p, [r * .704, r, r * 1.066], k.pick(8, 6, 5), k.pick(4, 3, 3));
    if (k.lod === 2) return;
    const n = k.lod ? 9 : 16;
    const ring = Array.from({ length: n + 1 }, (_, i): V => {
      const t = i / n, a = angle + t * 8.428, q = r * (.91 - .853 * t);
      return [x + s * r * (.317 + .475 * Math.sqrt(t)), y + q * Math.sin(a), z + q * Math.cos(a)];
    });
    k.path(wool, ring, .363 * r, k.lod ? 4 : 5, .168 * r);
  });
}

function nest(k: BodyKit) {
  k.loft(wool, [[-2.353, 3.194, 3.231, .047], [-2.165, 3.37, 3.468, .157], [-1.372, 3.518, 3.661, .246],
    [-.837, 3.454, 3.616, .301], [-.572, 3.439, 3.534, .188]], 1);
  if (k.lod < 2) for (let i = 0; i < 9; i++) {
    const a = i * 2 * Math.PI / 9;
    k.oval(wool, [.263 * Math.cos(a), 3.594, -.865 + .282 * Math.sin(a)], [.135, .103, .123], k.pick(8, 5, 4), k.pick(4, 3, 2));
  }
  gull(k, [0, 3.609, -.856], p => {
    const centre: V = [p[0], p[1] - .066, p[2] - .013];
    k.hoop('#f17a26', 'z', centre, .064, .019, k.pick(14, 8, 5));
    if (!k.lod) k.both(s => k.box('#fff8dc', [p[0] + .064 * s, centre[1], centre[2]], [.043, .034, .039]));
  });
}

function bare(k: BodyKit) {
  const pink = '#ff538b', tip = '#ff98ad', n = k.pick(7, 5, 4);
  k.spring('shiver', [0, 2.184, .474], {
    show: 'fleece1', axis: [0, 0, 1], hz: 8.8, damping: .39, limit: .064,
    move: m => .043 * Math.sin(40 * m.time) + .012 * Math.sin(71 * m.time),
  }, () => {
    const count = k.pick(5, 4, 3);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), z = .361 + t * 1.951, w = .692 - t * .127, y = 3.268 - t * .345;
      k.path(pink, [[-w, 2.164, z], [-w - .065, y - .272, z], [-w + .099, y - .047, z], [-w + .284, y, z],
        [w - .284, y, z], [w - .099, y - .047, z], [w + .065, y - .272, z], [w, 2.164, z]], .074, n);
    }
    k.both(s => {
      k.path(pink, [[s * .831, 2.243, -1.012], [s * .811, 2.359, -.774], [s * .73, 2.389, .339], [s * .591, 2.383, 2.32]], .069, n);
      k.path(tip, [[s * .721, 3.302, -1.109], [s * .589, 3.271, -.552], [s * .522, 3.246, .341], [s * .425, 2.906, 2.334]], .065, n);
      k.tube(pink, [s * .691, 2.173, .336], [s * .667, 3.16, -.942], .061, .059, n);
      if (k.lod < 2) {
        k.tube(tip, [s * .765, 2.919, .348], [s * .586, 2.368, 2.301], .042, .053, n);
        k.tube(pink, [s * .731, 2.372, .335], [s * .621, 2.732, 2.352], .046, .046, n);
      }
    });
    k.tube(pink, [0, 3.269, .307], [0, 2.909, 2.413], .072, .071, n);
  });
}

function tail(k: BodyKit) {
  const base: V = [0, 2.84, 2.43];
  k.tube(coal, [0, 2.157, 2.426], base, .05, .053, k.pick(9, 6, 4));
  k.spring('tail', base, { axis: [0, 1, 0], rear: .849, horn: -.39, flutter: .131, hz: 4.1, limit: .96 }, () => {
    k.tube(coal, base, [0, 2.875, 2.668], .06, .067, 6);
    k.oval(wool, [0, 2.903, 2.728], [.204, .186, .315], k.pick(12, 8, 5));
    if (k.lod < 2) {
      k.both(s => k.oval(wool, [s * .121, 2.889, 2.847], [.108, .139, .172], k.pick(9, 6, 4)));
      k.oval(wool, [0, 3.01, 2.856], [.121, .102, .192], k.pick(9, 6, 4));
    }
  });
}

// The two halves of the shepherd's mark meet under the tail.
function raddle(k: BodyKit, s: number) {
  const mark = '#00b8ab';
  const rows = [3.011, 2.727, 2.453].map(y => [-1, 0, 1].map((a): V =>
    [.445 * s + .343 * a, y, 2.637 - .022 * a * a - .273 * (y - 2.727) ** 2]));
  k.drape(rows, [.686, .558], wool, pen => {
    const x = (a: number) => s < 0 ? 100 - a : a;
    pen.line(mark, 22, [x(6), 78], [x(57), 47], [x(88), 22]);
    for (let i = 0; i < 57; i++) {
      const t = (i * .618) % 1;
      pen.disc(mark, x(4 + 90 * t), 80 - 62 * t + 16 * Math.sin(2 * i), 1.3 + .945 * Math.cos(7 * i));
    }
  }, .068);
}

function jacket(k: BodyKit, s: number) {
  if (k.lod < 2) k.box('interior', [s * .48, 2.782, -.609], [.097, 1.186, 1.658], .043);
  k.loft(wool, [[-1.4, 2.086, 3.325, .291, .236, s * .799], [-.64, 2.08, 3.44, .367, .282, s * .852],
    [.178, 2.085, 3.431, .378, .332, s * .858], [.517, 2.097, 3.451, .613, .397, s * .616],
    [1.277, 2.16, 3.374, .597, .448, s * .6], [2.05, 2.212, 3.257, .562, .46, s * .565],
    [2.45, 2.267, 3.154, .504, .334, s * .506], [2.589, 2.383, 3.064, .428, .206, s * .431]]);
  for (let i = 0; i < 6; i++) {
    const z = -.537 + i * .549, r = .342 + .029 * Math.sin(2 * i + s), d = .019 * i * i;
    lock(k, [s * (1.168 - d * .258), 3.068 - d * .243, z + .095], s, r, i * 2.73 + s, .15);
    lock(k, [s * (.776 - i * .042), 3.373 - d * .454, z + .084], s, r * 1.071, i * 2, 1.069);
    if (k.lod < 2) k.oval(wool, [s * (1.022 - d * .091), 2.228, z + .076 - .155 * d], [.226, .187, .319], k.pick(9, 6, 4), k.pick(4, 3, 2));
  }
  if (k.lod < 2) for (let i = 0; i < 4; i++) {
    k.oval(wool, [s * .211, 3.318 - i * .082, .562 + i * .528], [.259, .25, .362], k.pick(8, 6, 4), k.pick(4, 3, 2));
  }
  raddle(k, s);
  k.box('secondary', [s * 1.188, 2.41, .917], [.386, .534, 3.114], .057);
  k.name(face(s), [s * 1.386, 2.41, .917], [2.976, .482], 'lamb', '#ffeec4');
  if (!k.lod) k.both(end => k.bolt([s * 1.384, 2.41, .917 + end * 1.519], [s, 0, 0], .022));
}

export default {
  id: 'lamb', name, frames: ['pogo'],
  paint: ['#fff1cb', '#236661', '#f5b843'],
  line: 'It was a very small lamb when we named it.', horn: baa,
  draw(k) {
    k.loft('secondary', [[-2.7, 2.048, 2.205, .69], [-2.21, k.floor, 2.18, .968], [1.9, k.floor, 2.179, .918], [2.389, 2.054, 2.171, .641]], 1);
    head(k); gear(k); bell(k); k.both(s => ear(k, s));
    k.both(s => k.spring('fleece' + s, [s * .731, 2.757, .84], {
      seatOffset: [s * .327, -.113, 0], limit: .001, lose: 10.5, toss: [s * 4.6, 2.3, 1.2], float: true,
    }, () => k.dark(.938, () => jacket(k, s))));
    bare(k); tail(k); nest(k);
  },
} satisfies Body;
