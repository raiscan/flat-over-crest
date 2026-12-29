/** One brush for the yard, two for the tyres and a scrubbing brush for his muzzle. */
import { face, type Body, type BodyKit, type V } from '../body.ts';
import { add, tau } from '../kit.ts';
import { gull } from '../gull.ts';

const beech = '#e7ac61', coat = '#302422', black = '#181414', rust = '#90411f', tan = '#c77435', straw = '#df9048';
const mud = '#552b1a', brand = '#381e14', steel = 'metal_bright', rubber = 'trim';

function stock(k: BodyKit, [x, y, z]: V, l: number, w: number, h: number, cross = false) {
  const f = Math.min(.15, w * .29, h * .58);
  if (k.lod === 2) {
    k.box(beech, [x, y, z], cross ? [l, h, w] : [w, h, l]);
    return;
  }
  k.rotate([x, y, z], [0, cross ? tau / 4 : 0, 0], () => {
    k.loft(beech, [-1, -.77, 0, 0, .77, 1].map((t, i) => {
      const b = Math.abs(t), a = b * b * .4 * f;
      return [z + (i < 3 ? -1 : 1) * (l / 2 - (1 - b) * f), y - h / 2 + a, y + h / 2 - a, w / 2 - b ** 3 * f, Math.max(.01, .6 * f - a), x];
    }));
  });
}

// A bundle tapers towards its saw cut. Reverse the winding for the brushes underneath.
function tuft(k: BodyKit, mat: string, root: V, end: V, w: number, d: number) {
  k.rail(mat, [root, end].map(([x, y, z], i) => {
    const a = w * (i ? .853 : 1), b = d * (i ? .737 : 1) * Math.sign(end[1] - root[1]);
    const ring: V[] = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]];
    if (!k.lod) {
      ring[0][2] -= b * .36; ring[2][2] += b * .36;
      ring.splice(3, 0, [x + a * .4, y, z - b]);
      ring.splice(1, 0, [x - a * .4, y, z + b]);
    }
    return ring;
  }));
}

// Each stock carries a dense stand above and a shorter fringe between the wheels.
function flank(k: BodyKit, s: number) {
  const n = k.pick(23, 13, 10), m = k.pick(7, 5, 3);
  // The dense middle screens the daylight between the splayed outer bundles.
  k.loft(black, [[-1.53, 2.478, 3.302, .134, .042, s], [-.848, 2.478, 3.251, .134, .042, s],
    [.516, 2.478, 2.777, .151, .042, s], [2.267, 2.478, 2.701, .164, .042, s]]);
  const w = .395 / (m - 1), d = 2.462 / (n - 1);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), z = -2.151 + 4.378 * u;
    const fall = Math.min(1, Math.max(0, (u - .245) * 3.3));
    const top = 3.422 - .17 * u - .414 * fall * fall * (3 - 2 * fall);
    for (let j = 0; j < m; j++) {
      const v = 2 * j / (m - 1) - 1, r = 1.012 + (.379 - w) * v;
      const root: V = [s * r, 2.483, z];
      const end: V = [s * (r + .047 + (.171 - .096 * u) * v), top - .058 * v * v + .021 * Math.sin(2 * i + j),
        z + .165 + .208 * u + .039 * v];
      const mat = (i + j) % 7 ? coat : black;
      k.dark(.728 + .061 * ((i * 7 + j * 11) % 5), () => tuft(k, mat, root, end, w, d));
      if (j !== m - 1 || k.lod === 2) continue;
      const cut = ([x, y, z]: V, t: number): V[] => [1, -1].map(f =>
        [x + s * (w * (1 - .147 * t) + .002), y, z + (.18 + .76 * f) * s * d * (1 - .263 * t)]);
      k.drape([cut(end, 1), cut(root, 0)], [.177, .705], i % 3 ? coat : black, p => {
        for (let j = 0; j < 13; j++) {
          const a = j * 7.7;
          p.box([black, '#473634', '#725145', '#453634', '#211b1a'][j % 5], a, 0, 5.7, 94 - (j % 4) * 8);
          p.box(black, a, 85 - (j % 3) * 5, 7.8, 25);
        }
      });
    }
  }
  const count = k.pick(12, 8, 5);
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1), z = -.949 + 1.897 * u, a = z + .151, width = .93 / (count - 1);
    const floor = Math.max(k.arch(a + width, 1.557), k.arch(a - width, 1.557)) + .056;
    tuft(k, i % 3 ? coat : black, [1.221 * s, 2.095, z], [1.348 * s, floor + .041 * (i % 2), a], .138, width);
  }
}

// A tapered bottle brush. Turn the bundles round the bend a little further at each ring.
function tail(k: BodyKit) {
  const pin: V = [.136, 2.35, 2.503];
  k.spring('tail', pin, { axis: [0, .253, 1], rear: -.734, force: [-.41, .218, 0], flutter: .086,
    hz: 2.77, damping: .26, limit: .91, move: m => .71 * Math.sin(m.horn * 22) }, () => {
    const wire: V[] = [], n = k.pick(20, 12, 8), m = k.pick(7, 5, 0);
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = 2.47 * t, y = .691 * t + .458 * t * t;
      const p = add(pin, [-.226 * t * t, y, .557 * Math.sin(a)]);
      wire.push(p);
      const angle = Math.atan2(1.376 * Math.cos(a), .691 + .916 * t);
      for (let j = 0; j < m; j++) {
        const b = tau * (j + .331 * i) / m, r = .312 - .107 * t, d = r * Math.sin(b);
        const end = add(p, [r * Math.cos(b), -d * Math.sin(angle), d * Math.cos(angle)]);
        k.tube(j % 3 ? black : coat, p, end, .111, .063, k.pick(5, 4, 4));
      }
    }
    k.path(black, wire, k.lod === 2 ? .266 : .127, k.pick(8, 6, 5), k.lod === 2 ? .186 : .088);
  });
}

function scrub(k: BodyKit, [x, y, z]: V, big: boolean) {
  const length = big ? 1.652 : .8, half = big ? .318 : .174, h = big ? .251 : .182;
  stock(k, [x, y, z], length, half * 2, h, true);
  const n = big ? k.pick(15, 13, 8) : k.pick(8, 7, 5), m = k.pick(5, 3, 1);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const u = 2 * i / (n - 1) - 1, v = (2 * j + 1) / m - 1;
    const a = x + u * length * (big ? .422 : .49 - .53 / n), b = y - h * .366, c = z + v * half * .86;
    const w = .464 * length / (n - 1), d = .87 * half / m;
    const root: V = [a, b, c], end: V = big
      ? [a + u * .083 + .029 * Math.sign(u), b - .379 - .099 * Math.sin(Math.abs(u) * Math.PI) + .073 * Math.abs(u), c - .136 + v * .049]
      : [x + u * (.467 - w * .92), b - .286 - k.pick(.078, .073, .056) * u * u, c + v * .042];
    const mat = big ? Math.abs(u) < .3 ? black : (j + i * 4) % 5 ? tan : straw : (i + j) % 3 ? rust : tan;
    tuft(k, mat, root, end, w, d);
    if (big && Math.abs(u) >= .3 && !j && k.lod < 2) {
      const cut = ([px, py, pz]: V, t: number): V[] => [1, -1].map(f =>
        [px + (f * .648 + .3) * w * (1 - t * .147), py, pz - d * (1 - t * .263) - .002]);
      k.drape([cut(root, 0), cut(end, 1)], [.096, .548], i % 4 ? tan : straw, p => {
        for (let l = 0; l < 6; l++) {
          p.box(rust, l * 17, 0, 16, 15 + 5 * (l % 4));
          p.box(l % 2 ? straw : '#f3923f', l * 17 + 6, 15 + 6 * l, 6, 84 - 6 * l);
        }
      });
    }
  }
}

function sweep(k: BodyKit, s: number) {
  const x = s * 1.25, pin: V = [x, 1.19, -1.79], frontHub = s < 0 ? -1 : 1;
  // The curved runner fits inside the rim at either lock. It stays with the axle
  // when the tyre drops. Only the slider and the brush take the stroke.
  const parent = 'runner' + s;
  k.spring(parent, pin, { frontHub }, () => {
    const a = s * .501;
    k.path('primary', [[a, 1.19, -1.79], [a, 1.854, -1.79], [a, 1.921, -1.94], [a, 1.91, -2.191],
      [a, 1.687, -2.503], [a, 1.439, -2.621], [a, 1.19, -2.654]], .043);
    k.tube(steel, [a, 1.19, -1.79], [a, 1.351, -1.79], .046);
    if (!k.lod) k.path(steel, [[a, 1.692, -2.541], [a, 1.441, -2.659], [a, 1.19, -2.691]], .018);
  });
  k.spring('paw' + s, pin, { parent, hz: 4.54, damping: .528, limit: .374, low: -.246,
    move: m => .64 * (s < 0 ? m.frontLeft : m.frontRight) + .197 * Math.sin(m.spin * .68) * Math.min(1, Math.abs(m.speed) * .4)
      + (m.horn ? .411 * Math.sin(14 * m.horn) : 0) }, () => {
    k.rotate(pin, [-1.247, 0, 0], () => {
      scrub(k, [x, 2.545, -1.79], false);
      k.path('primary', [[s * .531, 1.961, -1.79], [s * .531, 2.336, -1.79],
        [s * .654, 2.556, -1.79], [x, 2.556, -1.79]], .049);
      k.box('metal_dark', [s * .524, 2.094, -1.79], [.101, .304, .147]);
      for (const t of [-1, 1]) k.bolt([x + t * .232, 2.636, -1.79], [0, 1, 0], .033);
      k.tube(steel, [s * .79, 2.556, -1.79], [s * .918, 2.556, -1.79], .063);
      if (!k.lod) k.sign('top', [x, 2.637, -1.79], [.554, .16], beech, p => {
        for (let j = 0; j < 5; j++) {
          const y = 8 + j * 18;
          p.line('#b97840', 2.9, [0, y], [16, y + 2], [61, y - 1], [73, y + .5 * j], [100, y]);
        }
      });
    });
  });
  k.spring('mud' + s, [x, 1.554, -2.803], { parent, drift: [s * 1.361, 1.292, -1.146], flutter: 1.1 }, () => {
    for (let i = 0; i < k.pick(7, 4, 1); i++) {
      k.tube(mud, [x + s * .085 * (i % 4), 1.5 + i * .026, -2.789],
        [x + s * (i % 4) * .103, 1.586 + i * .021, -2.843 - .046 * (i % 3)], .047 - .004 * i, .016, 5);
    }
  });
}

function back(k: BodyKit) {
  const centre: V = [0, 2.567, 1.507];
  k.rotate(centre, [.293, 0, 0], () => {
    k.box('primary', [0, 2.477, 1.507], [1.441, .176, 1.981], .061);
    k.spring('back', centre, { lose: 10.5, toss: [-2.301, 3.483, 2.951], off: [[0, .15, 380, 37, .55, 'thump']] }, () => {
      k.box(beech, [0, 2.632, 1.507], [1.397, .128, 1.924], .039);
      const n = k.pick(14, 9, 5), m = k.pick(7, 3, 1);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const u = (2 * j + 1) / m - 1, z = .597 + i * 1.834 / (n - 1);
        const x = .684 * u, h = 3.221 - .127 * u * u + .016 * ((i + 2 * j) % 3);
        k.dark(.56 + .077 * ((i + j) % 3), () => tuft(k, (i * 2 + j) % 3 ? black : coat,
          [x, 2.638, z], [x * 1.058, h, z + .354 - .056 * u * u], .731 / m, 1.039 / n));
      }
    });
    k.reveal('back', () => k.sign('top', centre, [1.362, 1.885], '#f5d493', p => {
      for (const [x, y] of [[25, 19], [72, 32], [31, 61], [76, 79]]) {
        p.disc('#a15b2c', x - 1, y + 5, 15, 8);
        p.disc(mud, x, y + 4, 14, 7);
        p.disc(mud, x, y, 8, 5);
        for (const u of [-1.5, -.5, .5, 1.5]) p.disc(mud, x + u * 9, y - 10 + u * u * 2, 4, 3.64);
      }
    }));
  });
}

function muzzle(k: BodyKit) {
  const n = k.pick(14, 10, 6);
  // The wide flat forehead leaves the road open between the eyes.
  k.loft(coat, [[-2.538, 3.114, 3.259, 1.061, .062], [-2.321, 3.09, 3.362, 1.314, .147],
    [-1.553, 3.091, 3.391, 1.366, .166], [-.643, 3.042, 3.376, 1.191, .129]]);
  k.loft(coat, [[-2.813, 2.088, 2.398, .836, .141], [-2.537, 2.032, 2.444, 1.31, .154],
    [-2.318, 2.039, 2.441, 1.406, .15], [-.784, 2.128, 2.43, .805, .117]]);
  k.box('glass', [0, 2.754, -2.377], [1.492, .676, .045]);
  k.both(s => {
    const x = s * .925;
    k.loft(coat, [[-2.597, 2.346, 3.114, .269, .101, s * .931], [-2.424, 2.305, 3.336, .384, .16, s * 1.031],
      [-2.298, 2.532, 3.386, .401, .16, s * 1.041], [-1.723, 2.534, 3.339, .339, .14, s * .967],
      [-.912, 2.53, 3.178, .281, .143, s * .884]]);
    // Fold the small triangle over the outside of his cheek.
    k.rotate([0, 0, 0], [-tau / 4, 0, 0], () => {
      k.loft(black, [[2.653, 2.484, 2.581, .053, .043, s * 1.425], [2.864, 2.195, 2.636, .181, .091, s * 1.476],
        [3.227, 1.787, 2.611, .317, .127, s * 1.352], [3.447, 1.725, 2.436, .348, .168, s * 1.269],
        [3.508, 1.908, 2.203, .228, .089, s * 1.223]]);
    });
    // Comb the cheek outwards, then turn the longer tufts down over the breast.
    const m = k.pick(9, 6, 3);
    for (let j = 0; j < m; j++) {
      const t = j / (m - 1), y = 2.327 + .173 * t, w = .247 / m;
      k.tube(j ? tan : rust, [s * (.728 + .118 * t * t), y, -2.669], [s * (1.182 + .159 * Math.sin(2 * t)), y + .078, -2.615], w * 1.273, w, 5);
      tuft(k, j % 4 ? rust : tan, [s * (.848 + .304 * t), 2.362 - .04 * t, -2.668],
        [s * (.829 + .435 * t), 2.023 + .067 * t * t, -2.753 + .095 * t], .261 / m, .061);
    }
    k.oval(tan, [s * .572, 2.275, -2.868], [.302, .198, .3], n);
    k.oval(black, [x, 2.842, -2.551], [.231, .218, .095], n);
    k.oval('lamp_head', [x, 2.849, -2.608], [.161, .149, .069], n);
    k.oval('#4d261c', [x - s * .014, 2.835, -2.643], [.137, .131, .065], n);
    k.oval(rubber, [x - s * .029, 2.834, -2.678], [.108, .108, .047], n);
    k.oval('lamp_head', [x - s * .081, 2.834, -2.721], [.035, .037, .016], 7);
    // Hang the flat upper lid low over the lamp, a whisker lower on the inside.
    k.rotate([x, 2.848, -2.59], [0, 0, s * .091], () => {
      k.loft(coat, [[-2.741, 2.883, 2.916, .168, .014, x], [-2.691, 2.884, 2.998, .222, .018, x],
        [-2.602, 2.89, 3.116, .241, .036, x], [-2.529, 2.897, 3.142, .269, .055, x]]);
      if (k.lod < 2) k.path(black, [[x - .217, 2.887, -2.66], [x - .158, 2.887, -2.74],
        [x + .158, 2.887, -2.74], [x + .217, 2.887, -2.66]], .013, 5);
    });
    const mark: V = [s * .911, 3.1 + .025 * s, -2.573];
    if (k.lod < 2) {
      k.path(coat, [[s * 1.104, 3.393, -2.476], [s * 1.15, 3.267, -2.585],
        [s * 1.323, 2.894, -2.641], [s * 1.42, 2.715, -2.579]], .054, 6, .019);
    }
    k.rotate(mark, [0, 0, .125 * s - .072], () => k.oval(tan, mark, [.174, .101, .126], n));
  });
  // A flat top, clipped clear of the glass and shorter where the ears fold over.
  const count = k.pick(19, 11, 8), rows = k.pick(3, 2, 1);
  for (let j = 0; j < rows; j++) for (let i = 0; i < count; i++) {
    const u = 2 * i / (count - 1) - 1, x = u * (1.114 - .12 * j), z = -2.486 + (j + .5) * 1.442 / rows;
    const h = 3.439 - .079 * u * u + .019 * ((i + j) % 3) - .013 * j;
    tuft(k, (i + j) % 3 ? coat : black, [x, 3.193, z], [x * 1.047, h, z + .156], 1.244 / count, .704 / rows);
  }
  k.tube(steel, [0, 2.203, -2.441], [0, 2.203, -2.729], .084);
  k.spring('whiskers', [0, 2.203, -2.559], { axis: [0, 0, 1], force: [.13, .096, -.063],
    hz: 3.49, damping: .017, limit: .198, move: m => m.horn ? .146 * Math.sin(16 * m.horn) : 0 }, () => {
    scrub(k, [0, 2.146, -2.845], true);
    if (!k.lod) k.sign('front', [0, 2.136, -3.166], [1.36, .137], beech, p => {
      for (let j = 0; j < 5; j++) {
        const y = 14 + 20 * j;
        p.line('#c87a39', 3.1, [0, y], [22, y - 5], [55, y], [76, y + j * 2], [100, y - 1]);
      }
      p.disc('#a86337', 27, 29, 6, 8);
      p.disc('#ffca72', 26, 28, 4, 5);
    });
    k.both(s => k.bolt([s * .593, 2.157, -3.169], [0, 0, -1], .041));
  });
  k.loft(black, [[-3.235, 2.234, 2.412, .329, .082], [-2.984, 2.221, 2.473, .453, .118], [-2.342, 2.267, 2.433, .585, .108]]);
  k.oval(rubber, [0, 2.331, -3.129], [.374, .181, .185], n);
  k.both(s => {
    k.oval(black, [s * .162, 2.351, -3.288], [.085, .047, .03], n);
    k.box(rubber, [s * 1.056, 2.235, 2.44], [.409, .244, .181], .044);
    k.box('lamp_brake', [s * 1.056, 2.286, 2.538], [.313, .082, .044], .012);
    k.box('lamp_tail', [s * 1.056, 2.184, 2.538], [.313, .082, .044], .012);
    k.box('lamp_reverse', [s * .782, 2.182, 2.542], [.136, .081, .036], .011);
    k.box('lamp_indicator', [s * .782, 2.286, 2.542], [.136, .081, .036], .011);
  });
}

function handle(k: BodyKit) {
  k.box('secondary', [0, 3.113, -.121], [1.22, .198, 1.142], .057);
  k.box('primary', [0, 3.222, -.1], [1.389, .113, 1.29], .04);
  if (!k.lod) k.both(s => {
    for (const z of [-.619, .408]) k.bolt([s * .583, 3.281, z], [0, 1, 0], .031);
  });
  const a: V = [0, 3.371, -.608], b: V = [0, 3.551, .869];
  k.tube(steel, [0, 3.284, -.498], [0, 3.392, -.498], .196, .17, k.pick(16, 10, 6));
  k.tube(beech, a, b, .121, .087, k.pick(16, 10, 6));
  k.hoop(beech, 'x', [0, 3.57, 1.027], .156, .073, k.pick(22, 14, 8));
  if (!k.lod) {
    k.hoop(steel, 'x', [0, 3.57, 1.027], .103, .028, 21);
    k.tube('secondary', [0, 3.409, -.285], [0, 3.418, -.214], .119, .118, 14);
  }
  k.tube('accent', a, [0, 3.395, -.391], .129, .114);
  gull(k, [0, 3.498, -.433], p => {
    const ball = add(p, [0, -.074, -.047]);
    k.oval('#b2ce25', ball, [.09, .09, .09], k.pick(12, 8, 6));
    if (!k.lod) k.hoop(straw, 'x', ball, .088, .009, 14);
  });
}

export default {
  id: 'paws', name: 'Brushweiler', frames: ['pogo'],
  line: 'He checks every boot at the gate.',
  paint: ['#9d1d23', '#2e2220', '#cf712c'],
  horn: [[0, .59, 814, 2923, .297, 'noise'], [.295, .387, 1110, 184, .46, 'noise'],
    [.581, .121, 149, 57, .335, 'thump'], [.754, .067, 305, 584, .471, 'horn'],
    [.807, .111, 569, 243, .399, 'horn'], [.789, .115, 1486, 786, .235, 'noise']],
  draw(k) {
    k.deck('primary', 1.97, false);
    k.box('primary', [0, 2.166, .03], [2.64, .196, 4.94], .068);
    k.both(s => {
      stock(k, [s * .997, 2.282, .047], 4.78, .766, .496);
      flank(k, s);
      k.box('primary', [s * 1.308, 2.057, .031], [.17, .044, 4.473], .011);
      sweep(k, s);
      if (k.lod < 2) for (const z of [-2.217, -1.552, 2.19]) {
        k.box(steel, [s * 1.384, 2.282, z], [.029, .459, .071], .012);
        for (const y of [2.134, 2.43]) k.bolt([s * 1.395, y, z], [s, 0, 0], .026);
      }
      k.number(face(s), [s * 1.414, 2.282, -1.886], .499);
      k.box(beech, [s * 1.371, 2.282, .319], [.043, .488, 3.631], .016);
      k.words(face(s), [s * 1.395, 2.282, .319], [3.587, .463], 'BRUSHWEILER', beech, brand);
    });
    k.box('secondary', [0, 2.19, 2.483], [2.459, .29, .115], .027);
    k.tube(steel, [-1.328, 2.089, 2.537], [1.328, 2.089, 2.537], .048);
    back(k); tail(k); muzzle(k); handle(k);
  },
} satisfies Body;
