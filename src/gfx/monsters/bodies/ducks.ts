import type { Body, BodyKit, Motion, Step, V } from '../body.ts';
import { face } from '../body.ts';
import { gull } from '../gull.ts';

const name = 'QUACKERS';
const white = '#fff8dc', yellow = '#ffcc19', beak = '#f77919', chrome = 'metal_bright', ink = 'trim';
const navy = '#102f4a', jade = '#40b5bd', wood = 'wood', bronze = 'bronze', red = '#df3923';

// A tin reed opens, then seven bulbs squeak in a cluster and one answers late.
const quack: Step[] = [
  [0, .054, 188, 382, .67, 'horn'], [.036, .166, 375, 206, .72, 'horn'],
  [.033, .161, 1218, 672, .334, 'whine'], [.014, .267, 1831, 1793, .275, 'ring'], [.015, .17, 2453, 864, .123, 'noise'],
];
for (let i = 0; i < 8; i++) {
  const at = .191 + (i === 7 ? .219 : .011 * i), top = 1365 + 41 * (5 * i % 8), gain = i === 7 ? .483 : .273;
  quack.push([at, .037, .61 * top, top, gain, 'whine'], [at + .027, .096, top, .44 * top, gain, 'whine']);
}

const sheer = [
  [-3.743, .336, 2.45], [-3.527, .729, 2.494], [-3.101, .967, 2.758], [-2.49, 1.027, 2.901],
  [-1.59, 1.039, 2.85], [1.751, 1.039, 2.85], [2.596, 1.013, 2.91],
  [3.154, .929, 2.958], [3.534, .741, 3.037], [3.775, .39, 3.141],
];

function bath(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.loft(white, [[-3.724, 2.25, 2.449, .392], [-3.476, 2.128, 2.396, .739], [-2.733, k.floor, 2.233, .894],
    [2.57, k.floor, 2.23, .862], [3.424, 2.174, 2.508, .776], [3.758, 2.594, 3.113, .375]], 1);
  k.outside(() => {
    k.both(s => {
      const foot = (z: number) => 2.074 + (z < 0 ? .138 : .298) * Math.max(0, Math.abs(z) - 2.68) ** 2;
      k.loft(wood, sheer.map(([z, w, y]) => [z, foot(z), y, .138, .054, s * (w - .135)]), k.pick(2, 1, 1));
      if (!far) for (let i = 1; i < 3; i++) {
        k.path(i === 1 ? '#793618' : '#e3a460', sheer.map(([z, w, y]) =>
          [s * (w + .004), foot(z) + (y - foot(z)) * i / 3, z]), near ? .011 : .016, 4);
      }
      k.path(white, sheer.map(([z, w, y]) => [s * w, y, z]), .096, k.pick(10, 7, 5));
    });
    for (const [z, w, y] of [sheer[0], sheer[sheer.length - 1]]) {
      k.tube(white, [-w, y, z], [w, y, z], .096);
      k.both(s => k.oval(white, [s * w, y, z], [.096, .096, .096], k.pick(9, 6, 4), k.pick(4, 3, 2)));
    }
  });
  if (far) return;
  k.both(s => k.box('secondary', [s * .562, 2.381, -.793], [.117, .352, 1.52], near ? .031 : 0));
  k.box('secondary', [0, 2.379, -1.492], [1.146, .321, .078], near ? .027 : 0);
  k.loft(jade, [[-3.38, 2.301, 2.458, .588], [-2.631, 2.153, 2.497, .846],
    [-1.489, 2.127, 2.49, .827]], 1);
  k.loft(jade, [[-.094, 2.15, 2.667, .823], [2.77, 2.159, 2.672, .83], [3.356, 2.378, 2.687, .632]], 1);
  for (let i = 0; i < 4; i++) {
    const z = berth(i);
    if (i < 2) k.outside(() => k.both(s => k.box(wood, [s * .72, 2.764, z], [.493, .089, .372])));
    else k.box(wood, [0, 2.764, z], [1.905, .089, .372], near ? .028 : 0);
  }
  // The suds gather against the sides of the bath, leaving the middle free.
  for (const [x, z] of [[-.47, -2.828], [.448, -2.538], [.594, .154], [-.546, 1.067], [.423, 2.695]]) {
    for (let i = 0; i < (near ? 6 : 3); i++) {
      const u = x + .134 * Math.sin(4.1 * i + x), v = z + .19 * Math.cos(3.79 * i);
      const r = .103 - i * .011, h = (v < 0 ? 2.484 : 2.67) + .023 * Math.sin(i * 2.8 + x);
      k.oval(white, [u, h, v], [r, r * .917, r], near ? 7 : 5, 3);
    }
  }
}

function duck(k: BodyKit, x: number, y: number, z: number, angle: number, i: number) {
  const n = k.pick(12, 8, 5), far = k.lod === 2;
  const p = (a: number, b: number, c: number): V => [x + a, y + b, z + c];
  k.rotate([x, y, z], [0, angle, 0], () => {
    k.oval(yellow, p(0, 0, 0), [.246, .227, .365], n);
    k.tube(yellow, p(0, .018, -.21), p(0, .207, -.458), .149, .029, k.pick(9, 6, 4));
    k.oval(yellow, p(0, .26, .152), [.219, .216, .224], n);
    if (!k.lod) {
      k.loft(beak, [[z + .293, y + .142, y + .295, .124, .05, x], [z + .389, y + .15, y + .231, .163, .039, x],
        [z + .482, y + .169, y + .244, .174, .033, x], [z + .523, y + .201, y + .239, .136, .017, x]], 1);
      k.oval('#aa3a18', p(0, .195, .421), [.171, .019, .094], 9, 3);
      k.both(s => k.oval('#aa3a18', p(s * .081, .249, .378), [.014, .009, .018], 6, 2));
    } else k.oval(beak, p(0, .212, .387), [.185, .073, .153], far ? 5 : 7, 3);
    k.both(s => {
      k.oval(ink, p(.165 * s, .306, .278), [.044, .05, .043], k.pick(7, 5, 4), k.pick(4, 3, 2));
      if (!k.lod) k.oval(white, p(.184 * s, .326, .308), [.015, .015, .014], 5, 2);
      if (!far) {
        const root = p(s * .208, .029, .006);
        k.rotate(root, [.184, 0, 0], () => {
          k.oval('#ffaf13', root, [.081, .127, .19], k.pick(9, 5, 4), k.pick(4, 3, 2));
          if (!k.lod) k.oval(yellow, p(s * .241, .047, -.021), [.056, .084, .149], 8, 4);
        });
      }
    });
    // An egg cup upside down. The last one wears his at a different angle.
    const cap = p(0, .413, .132);
    k.rotate(cap, [-.217 + .04 * i, 0, .14 * Math.sin(2.6 * i)], () => {
      if (far) k.tube(white, cap, p(0, .569, .132), .177, .054, 6);
      else k.rotate(cap, [0, 0, Math.PI / 2], () => {
        k.lathe(white, cap, [[0, .175], [.023, .18], [.087, .146], [.13, .067], [.159, .039],
          [.176, .084], [.198, .083], [.199, .013], [.012, .013]], k.pick(11, 6, 4));
        k.tube(x > 0 && i === 3 ? 'primary' : 'secondary', p(.022, .413, .132), p(.051, .413, .132),
          .182 / Math.cos(Math.PI / n), .168 / Math.cos(Math.PI / n), n);
      });
    });
  });
}

const berth = (i: number) => -2.149 + i * 1.373;

function stroke(m: Readonly<Motion>, s: number, late: boolean) {
  const side = Math.min(1, Math.abs(m.side) * .31);
  const effort = Math.min(1, Math.abs(m.speed) * .113 + m.throttle * .28);
  const beat = .379 * m.spin - (late ? Math.PI : 0);
  const pull = .332 * Math.sin(beat) * effort;
  // Show the thin edge on a slide. In the trick one bank plants its blades instead.
  const dig = (m.side < -.1 ? -1 : 1) === s ? -.477 : .419;
  const trick = Math.sin(Math.PI * m.horn);
  return s * ((1 - trick) * (pull * (1 - side) + .357 * side) + trick * dig);
}

function oar(k: BodyKit, s: number, z: number) {
  const x = s * .689, y = 3.124, start: V = [x, y, z - .166], a = start[2];
  k.rotate(start, [.139, .812 * s, 0], () => {
    k.tube(wood, [x, y, a + .083], [x, y, a + .881], .037, .031, k.pick(9, 6, 4));
    if (k.lod) k.box('secondary', [x, y, a + .987], [.068, .184, .431]);
    else k.loft('secondary', [[a + .734, y - .033, y + .033, .032, .028, x],
      [a + .834, y - .104, y + .087, .034, .029, x], [a + 1.122, y - .129, y + .111, .023, .02, x],
      [a + 1.192, y - .094, y + .084, .015, .014, x]], 2);
    if (k.lod < 2) {
      k.tube(bronze, [x, y, a + .361], [x, y, a + .471], .054, .054);
      k.box('accent', [x, y - .009, a + 1.044], [.073, .226, .043]);
    }
  });
}

function bank(k: BodyKit, s: number, late = false) {
  // All four rowlocks share a line along the rim. The last hand needs a pin to himself.
  k.spring(late ? 'late' : 'bank' + s, [s * .982, 3.065, 0], {
    seatOffset: [s * .389, -.236, 0], axis: [0, 0, 1], limit: .443, delay: late ? .193 : .043, duration: .956, hz: 5.6, damping: .56,
    move: m => stroke(m, s, late),
  }, () => {
    for (let i = late ? 3 : 0; i < (s > 0 && !late ? 3 : 4); i++) {
      const z = berth(i);
      duck(k, s * .798, 2.974, z, s * .145, i);
      oar(k, s, z);
    }
  });
}

const rackY = 2.898;

// Press a square of print into a shallow china dish. Draw the flower just once per colour.
function saucer(k: BodyKit, s: number, z: number, i: number) {
  const n = k.pick(6, 4, 2), rows: V[][] = [], blue = '#184f94';
  for (let j = 0; j <= n; j++) {
    const v = 2 * j / n - 1;
    rows.push(Array.from({ length: n + 1 }, (_, col): V => {
      const u = 2 * col / n - 1;
      const a = u * Math.sqrt(1 - v * v / 2), b = v * Math.sqrt(1 - u * u / 2);
      return [s * (1.166 + .067 * (a * a + b * b) ** 2), rackY - .228 * b, z - .228 * s * a];
    }));
  }
  k.drape(rows, [.456, .456], white, pen => {
    const flower = i % 2 ? '#ef5638' : blue;
    for (const r of [1.5, 6]) pen.line(blue, 3, [r, r], [100 - r, r], [100 - r, 100 - r], [r, 100 - r], [r, r]);
    for (let j = 0; j < 6; j++) {
      const t = j * Math.PI / 3, x = Math.cos(t), y = Math.sin(t);
      pen.line(flower, 12, [50 + x * 7, 50 + y * 7], [50 + x * 18, 50 + y * 18]);
      pen.disc(blue, 50 + x * 32, 50 + y * 32, 3);
    }
    pen.disc('#ffb822', 50, 50, 8);
  }, .032);
  if (k.lod < 2) k.tube(white, [s * 1.054, rackY, z], [s * 1.136, rackY, z], .081, .102, k.pick(10, 7, 4));
}

function shields(k: BodyKit, s: number) {
  const rack = () => {
    k.tube(wood, [s * 1.093, rackY, -2.544], [s * 1.093, rackY, 1.817], .05);
    for (let i = 0; i < 4; i++) saucer(k, s, berth(i) - .317, i);
  };
  if (s < 0) { rack(); return; }
  k.spring('china', [1.122, rackY, -.388], {
    limit: .001, lose: 9.5, toss: [4.357, 2.244, 1.726],
    off: [[0, .327, 1515, 1511, .49, 'ring'], [.051, .265, 2376, 2373, .39, 'ring']],
  }, rack);
  k.reveal('china', () => pipe(k));
}

function pipe(k: BodyKit) {
  const n = k.pick(12, 7, 5), hot = red;
  k.path(bronze, [[.952, 2.992, -2.813], [1.138, 2.992, -2.711], [1.162, 2.928, -2.576],
    [1.162, 2.805, -2.471], [1.162, 2.805, 1.982], [1.162, 3.008, 2.202], [.934, 3.008, 2.344]], .081, n);
  for (const z of [-2.273, -.633, .062, 1.826]) k.tube(chrome, [1.162, 2.805, z], [1.162, 2.805, z + .105], .106, .106, n);
  const valve = -1.133, handle: V = [1.313, 2.848, valve];
  k.tube(bronze, [1.162, 2.805, valve], handle, .066);
  k.hoop(hot, 'x', handle, .144, .033, k.pick(14, 9, 6));
  if (k.lod < 2) for (let j = 0; j < 3; j++) {
    const t = j * 2 * Math.PI / 3;
    k.tube(hot, handle, [1.313, 2.848 + .147 * Math.sin(t), valve + .147 * Math.cos(t)], .023, .023, 5);
  }
  const plug = (x: number): V => [x, 2.319, 3.215];
  k.rotate(plug(1.153), [0, .27, 1.123], () => {
    k.tube(ink, plug(1.049), plug(1.184), .147, .217, n);
    k.tube('rubber', plug(1.179), plug(1.223), .221, .223, n);
    k.tube(chrome, plug(1.223), plug(1.274), .051, .036, n);
  });
  k.hoop(chrome, 'x', [1.201, 2.489, 3.172], .073, .019, k.pick(12, 7, 4));
  const bead = (t: number): V => [1.165 + .042 * t, 3.008 + .152 * Math.sin(Math.PI * t) - .447 * t, 2.223 + .949 * t];
  k.path(chrome, Array.from({ length: 8 }, (_, j) => bead(j / 7)), .016, 5);
  if (k.lod < 2) for (let i = 0; i <= 11; i++) k.oval(chrome, bead(i / 11), [.037, .037, .037], k.pick(7, 5, 4), 3);
}

function tap(k: BodyKit) {
  const n = k.pick(16, 9, 6), p = (y: number, z: number): V => [-.324 - .46 * (z + 3.985) / 1.02, y, z];
  k.both(s => {
    const x = s * .711, z = -3.34, h = 3.022, cap = s < 0 ? red : '#248aca';
    k.tube(chrome, [x, 2.432, z], [x, h, z], .108, .069, n);
    k.tube(chrome, [x - .177, h, z], [x + .177, h, z], .042, .042, n);
    k.tube(chrome, [x, h, z - .177], [x, h, z + .177], .042, .042, n);
    k.tube(cap, [x, h + .029, z], [x, h + .086, z], .084, .073, n);
    if (k.lod < 2) {
      k.tube(chrome, [x, h - .079, z], [x, h + .058, z], .095, .117, n);
      k.tube('metal_dark', [x, 2.57, z], [x, 2.628, z], .159, .133, n);
      k.tube(chrome, [x, 2.62, z], [x, 2.706, z], .144, .094, n);
      if (!k.lod) for (let j = 0; j < 4; j++) {
        const a = j * Math.PI / 2;
        k.oval(chrome, [x + .171 * Math.cos(a), h, z + .171 * Math.sin(a)], [.056, .056, .056], 7, 4);
      }
    }
  });
  // Turn the swan neck in over the soap and leave the eye line clear underneath.
  const points = [p(2.545, -2.965)];
  for (let i = 0; i <= n; i++) {
    const a = i * Math.PI / n;
    points.push(p(3.383 + .396 * Math.sin(a), -3.475 + .51 * Math.cos(a)));
  }
  k.path(chrome, [...points, p(3.303, -3.985)], .091, n);
  k.tube(chrome, p(3.365, -3.985), p(3.261, -3.985), .109, .143, n);
  if (k.lod < 2) {
    k.tube('metal_dark', p(3.263, -3.985), p(3.234, -3.985), .121, .12, n);
    k.tube(chrome, p(2.559, -2.965), p(2.842, -2.965), .191, .14, n);
    k.tube(chrome, p(2.85, -2.965), p(2.898, -2.965), .126, .125, n);
    k.oval(jade, p(3.178, -3.985), [.047, .056, .047], n);
    k.tube(jade, p(3.242, -3.985), p(3.187, -3.985), .019, .045, n);
  }
}

function fittings(k: BodyKit) {
  // A cake of soap sits above the drain slots.
  const near = !k.lod;
  k.lights(-3.745, 3.776, 2.273, .629);
  k.box('secondary', [0, 2.265, -3.648], [1.695, .251, .261], .072);
  k.box(jade, [0, 2.393, -3.827], [.669, .187, .285], .079);
  k.box(chrome, [0, 2.211, -3.859], [.893, .164, .303], .069);
  if (k.lod < 2) {
    k.tube(chrome, [-.449, 2.306, -3.997], [.449, 2.306, -3.997], .031);
    for (let i = -3; i <= 3; i++) k.box(ink, [i * .107, 2.214, -4.011], [.064, .089, .024], near ? .012 : 0);
  }
  k.box('secondary', [0, 2.304, 3.634], [1.659, .273, .315], .07);
  k.box(wood, [0, 2.549, 3.711], [1.578, .273, .203], .057);
  k.number('back', [-.452, 2.549, 3.818], .36);
  if (near) k.both(s => k.bolt([s * .71, 2.552, 3.814], [0, 0, 1], .028));
}

function helm(k: BodyKit) {
  const rudder: V = [0, 2.852, 3.925];
  k.box(white, [0, 2.85, 3.236], [1.312, .168, .511], .064);
  k.tube(bronze, [0, 2.732, 3.61], [0, 2.732, 3.927], .105);
  k.spring('helm', rudder, { axis: [0, 1, 0], rear: .566, hz: 3.8, limit: .633 }, () => {
    duck(k, 0, 3.127, 3.218, Math.PI, 4);
    k.path(wood, [[0, 2.071, 3.925], [0, 3.261, 3.925], [.047, 3.325, 3.878],
      [.274, 3.276, 3.544], [.278, 3.173, 3.186]], .052, k.pick(8, 6, 4));
    k.loft('secondary', [[3.88, 2.046, 2.494, .049], [4.112, 2.011, 2.359, .039], [4.222, 2.084, 2.271, .021]], 1);
    if (k.lod < 2) {
      k.tube(bronze, [0, 3.127, 3.925], [0, 3.215, 3.925], .079);
      k.oval('accent', [.278, 3.173, 3.186], [.083, .083, .092], 8);
    }
  });
}

function towel(k: BodyKit) {
  const mast: V = [0, 3.635, 1.315];
  // A long-handled bath brush carries the rail at the front fold.
  const x = -.213, z = .066;
  k.tube(wood, [x, 2.173, z], [x, 3.327, z], .062, .043, k.pick(11, 7, 5));
  k.oval(wood, [x, 3.402, z], [.148, .231, .083], k.pick(12, 8, 5));
  if (k.lod === 0) {
    for (let i = -2; i <= 2; i++) for (let j = -3; j <= 3; j++) {
      if (i * i + .471 * j * j > 5.13) continue;
      const y = 3.403 + j * .057;
      k.tube(white, [x + i * .048, y, .054], [x + i * .059, y + j * .007, -.123], .025, .036, 5);
    }
  } else k.oval(white, [x, 3.404, -.056], [.139, .197, .081], 6, 3);
  gull(k, [x, 3.618, z], b => {
    k.tube('#f7ad23', b, [b[0], b[1] - .033, b[2]], .018, .025, 6);
    k.tube(bronze, [b[0], b[1] - .033, b[2]], [b[0], b[1] - .116, b[2]], .026, .066, k.pick(10, 6, 4));
    if (k.lod < 2) k.oval('#f7ad23', [b[0], b[1] - .124, b[2]], [.019, .019, .019], 6, 3);
  });
  k.path(wood, [[x, 3.564, z], [-.171, 3.641, .153], [0, 3.596, 1.315], [.19, 3.724, 2.55]], .029, k.pick(9, 6, 4));
  k.rotate(mast, [0, -1.417, 0], () => {
    const rows: V[][] = [], high = k.pick(6, 4, 2), half = k.pick(8, 5, 2);
    for (let j = 0; j <= high; j++) {
      const t = j / high, bow = Math.sin(Math.PI * t);
      rows.push(Array.from({ length: 2 * half + 1 }, (_, i): V => {
        const u = i / half - 1;
        return [u * (1.186 + .1 * bow), 3.635 - t * .974 + .093 * u * u + .094 * u * t,
          1.275 - .198 * bow + .164 * u * u * bow + .052 * Math.sin(u * 16) * t];
      }));
    }
    k.drape(rows, [2.58, .974], 'primary', pen => {
      for (let i = 0; i < 5; i++) {
        pen.box(white, 5 + i * 20, 0, 10, 100);
        for (const edge of [5.6, 13.6]) pen.box(navy, edge + i * 20, 0, .62, 100);
      }
      for (const y of [4, 91]) {
        pen.box(white, 0, y, 100, 5);
        pen.box(navy, 0, y + 1.5, 100, 2);
      }
    }, .019);
    if (k.lod === 0) {
      for (const p of rows.at(-1)!) {
        const [a, b, c] = p;
        k.tube(white, p, [a + .017 * Math.sin(a * 12), b - .075, c - .033], .021, .017, 5);
      }
      for (const i of [1, 8, 15]) {
        const [a, b, c] = rows[0][i];
        k.box(wood, [a, b - .02, c], [.043, .122, .066], .008);
        k.box(chrome, [a, b, c], [.049, .016, .078]);
      }
    }
  });
}

export default {
  id: 'ducks', name, frames: ['sixpence'],
  line: 'They all pull together, which is why it goes sideways.',
  horn: quack, paint: ['#de4338', '#135c7c', '#ffbf38'],
  draw(k) {
    bath(k); k.outside(() => tap(k)); fittings(k); towel(k);
    k.both(s => {
      bank(k, s);
      k.outside(() => {
        shields(k, s);
        for (let i = 0; i < 4; i++) {
          const z = berth(i);
          if (k.lod < 2) k.tube(bronze, [s * .985, 2.823, z + .113], [s * .985, 3.070, z + .113], .049);
        }
      });
      k.box('secondary', [s * .986, 2.355, .037], [.199, .577, 5.715], .034);
      k.name(face(s), [s * 1.09, 2.355, .037], [5.62, .516], 'ducks', navy);
    });
    bank(k, 1, true); helm(k);
  },
} satisfies Body;
