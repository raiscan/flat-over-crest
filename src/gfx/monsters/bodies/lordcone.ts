/** Measure from the bottom of the shoes, in head lengths. The near fore is up, the off hind steps under the barrel. */
import type { Body, BodyKit, V } from '../body.ts';
import { gull } from '../gull.ts';
import { face } from '../body.ts';
import { tau } from '../kit.ts';

const bronze = 'bronze', worn = '#d0964b', fold = '#343128', dark = 'trim', gilt = '#ffd883', green = 'verdigris';
const u = .68, x0 = 1.085, y0 = 1.17, z0 = -.019;
const p = (x: number, y: number, z: number): V => [x0 + x * u, y0 + y * u, z0 + z * u];
type Cut = [y: number, z: number, breadth: number, depth: number, x?: number, bend?: number];

function horse(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(24, 14, 7), m = k.pick(11, 7, 4);
  // Sections through the barrel run aft. Those through the neck and legs run down, turning with the bones.
  function cast(mat: string, count: number, cuts: Cut[], along = false, crest = false) {
    const rings = (far && cuts.length > 4 ? cuts.filter((_, i) => !i || i === cuts.length - 1 || i % 3 !== 1) : cuts).map(([y, z, w, r, x = 0, a = 0]) => Array.from({ length: count }, (_, i): V => {
      const t = tau * i / count, h = r * Math.sin(t), b = x + w * Math.cos(t);
      if (along) {
        const cleft = z < -1.24 ? .026 * Math.cos(2 * t) : 0;
        return p(b, y + h, z - cleft);
      }
      const neck = crest ? 1 + .084 * Math.cos(5 * t + 2.2 * y) * Math.cos(t) : 1;
      return p(b * neck, y - Math.sin(a) * h, z + Math.cos(a) * h);
    }));
    if (mat !== bronze) { k.rail(mat, rings); return; }
    k.dark(crest ? .396 : .433, () => k.rail(mat, rings));
    // Rain carries oxide out of the high folds. Trace the actual facets so it runs flush with the casting.
    if (far || along || cuts.length < 7 && !near) return;
    const line = (from: number, to: number, side: number, theta: number, r: number) => {
      const path = rings.slice(from, to);
      if (path.length < 2) return;
      const at = (ring: V[], j: number, lift: number) => {
        const a = Math.floor(j + count), b = j - Math.floor(j), left = ring[a % count], right = ring[(a + 1) % count];
        return left.map((v, c) => v + (right[c] - v) * b + (c ? 0 : lift * side)) as V;
      };
      k.rail(green, path.map((ring, i) => {
        const j = theta + .35 * Math.sin(1.92 * i + 13 * theta), f = i / (path.length - 1);
        const w = (.056 + 1.75 * (1 - f) ** 1.26) * r * count * (1 + .35 * Math.cos(7.81 * i + theta));
        const a = at(ring, j - w, .0037), b = at(ring, j + w, .0037);
        return [a, at(ring, j, .008), b, at(ring, j, -.012)];
      }));
    };
    if (crest || count === n) k.both(s => {
      const root = s > 0 ? 0 : count * .5;
      line(1, crest ? 8 : 7, s, root + count * .097 * s, crest ? .031 : .017);
      if (near) {
        line(2, crest ? 7 : 5, s, root - count * .092 * s, crest ? .015 : .009);
        line(2, crest ? 6 : 5, s, root + count * .059 * s, crest ? .012 : .008);
      }
    });
    else if (cuts.length > 5) {
      const s = Math.sign(cuts[0][4] ?? 1);
      line(1, cuts.length - 1, s, (s > 0 ? 0 : count * .5) + count * .117 * s, .019);
    }
  }
  function pad(mat: string, x: number, y: number, z: number, a: number, b: number, c: number, pitch = 0) {
    const at = p(x, y, z);
    k.rotate(at, [pitch, 0, 0], () => k.oval(mat, at, [a * u, b * u, c * u], m));
  }
  cast(bronze, n, [
    [1.841, -1.307, .069, .098], [1.883, -1.261, .232, .263], [1.916, -1.15, .336, .417],
    [1.953, -.946, .426, .55], [1.945, -.712, .438, .629], [1.889, -.437, .476, .583],
    [1.854, -.144, .502, .538], [1.907, .194, .475, .462], [1.981, .483, .413, .423],
    [2.013, .706, .462, .482], [2.012, .936, .481, .466], [1.972, 1.132, .394, .386],
    [1.942, 1.247, .251, .253], [1.932, 1.291, .104, .131],
  ], true);
  cast(bronze, n, [
    [3.246, -1.467, .104, .132], [3.22, -1.36, .161, .226], [3.142, -1.269, .206, .296],
    [3.013, -1.184, .246, .342], [2.818, -1.107, .285, .36], [2.598, -1.035, .316, .384],
    [2.433, -.985, .348, .414], [2.223, -.986, .381, .389], [1.916, -1, .362, .329],
  ], false, true);
  // Poll, orbit, bridge and jaw.
  cast(bronze, n, [
    [3.261, -1.539, .103, .115], [3.2, -1.576, .162, .165], [3.114, -1.59, .187, .205],
    [3.008, -1.628, .19, .228], [2.872, -1.669, .18, .242], [2.792, -1.691, .163, .245],
    [2.689, -1.754, .137, .219], [2.557, -1.884, .117, .159], [2.502, -1.918, .13, .153], [2.423, -1.96, .139, .126],
  ]);
  cast(worn, k.pick(14, 10, 6), [
    [2.572, -1.93, .108, .104], [2.513, -1.962, .145, .124], [2.457, -1.977, .158, .139],
    [2.399, -1.998, .142, .122], [2.348, -2.01, .103, .092], [2.328, -2.008, .065, .048],
  ]);
  pad(bronze, 0, 2.418, -1.873, .118, .091, .108, -.28);
  k.both(s => {
    const up = s === 1, a = s * .246;
    // The shoulder blade beds into the withers. The point of the shoulder comes well forward of the elbow.
    cast(bronze, k.pick(12, 8, 6), [
      [2.407, -.798, .073, .137, .178 * s], [2.235, -.91, .168, .286, .223 * s],
      [1.987, -.968, .213, .331, .247 * s], [1.798, -1.014, .213, .32, a],
      [1.583, up ? -1 : -.864, .181, .251, a], [1.423, up ? -1.022 : -.794, .139, .164, a],
      [1.333, up ? -1.023 : -.785, .088, .098, a],
    ]);
    // Gaskin and hock. The point of the hock belongs on the back of the leg.
    const hock = up ? 1.134 : .856;
    cast(bronze, k.pick(14, 9, 6), [
      [2.431, .851, .129, .163, .18 * s], [2.314, .888, .218, .321, .227 * s],
      [2.066, .875, .257, .416, a], [1.849, .859, .242, .421, a], [1.666, up ? .823 : .722, .218, .392, a],
      [1.479, up ? .801 : .578, .197, .307, a], [1.354, up ? .837 : .546, .164, .229, a],
      [1.207, hock - .184, .142, .194, a], [1.045, hock - .068, .097, .147, a],
      [.969, hock + .018, .089, .127, a], [.887, hock, .08, .106, a], [.777, hock, .051, .064, a],
    ]);
    // Cannon, fetlock, sloping pastern and shoe.
    function foot(knee: number, fetlock: number, lift: number) {
      const h = .315 + lift, z = fetlock - .086;
      cast(bronze, m, [
        [lift ? 1.374 : .866, knee, .082, .093, a, lift ? -.52 : 0],
        [lift ? 1.295 : .712, knee + (fetlock - knee) * .259, .059, .074, a, lift ? -.982 : 0],
        [h + (lift ? .069 : .126), fetlock + (knee - fetlock) * .235, .053, .065, a, lift ? -.956 : 0],
        [h + .021, fetlock, .074, .08, a, lift ? -.756 : 0], [h - .032, fetlock + .009, .069, .075, a, lift ? -.74 : 0],
      ]);
      k.rotate(p(a, h, fetlock), [lift ? -1.077 : 0, 0, 0], () => {
        cast(bronze, m, [[h + .018, fetlock, .073, .082, a], [h - .068, fetlock - .03, .057, .059, a],
          [h - .151, z, .084, .077, a], [h - .206, z, .092, .103, a]]);
        cast(fold, m, [[h - .156, z, .092, .096, a], [h - .191, z - .012, .101, .111, a],
          [h - .295, z - .043, .126, .145, a], [h - .315, z - .045, .121, .141, a]]);
      });
    }
    if (up) cast(bronze, m, [
      [1.674, -.978, .152, .182, a, .68], [1.547, -1.135, .164, .177, a, 1.14],
      [1.51, -1.3, .124, .117, a, 1.277], [1.451, -1.484, .089, .095, a, .915],
      [1.38, -1.544, .086, .103, a, .159], [1.317, -1.503, .072, .076, a, -.679],
    ]);
    else cast(bronze, m, [
      [1.594, -.833, .146, .182, a], [1.363, -.803, .125, .149, a], [1.15, -.829, .087, .102, a],
      [.955, -.84, .062, .075, a], [.878, -.835, .076, .095, a], [.799, -.831, .058, .069, a],
    ]);
    foot(up ? -1.545 : -.835, up ? -1.121 : -.793, up ? .801 : 0);
    foot(hock, up ? 1.23 : .598, 0);
    if (!far) {
      pad(bronze, s * .158, 1.835, -1.2, .169, .293, .151, -.222);
      cast(bronze, m, [
        [2.413, -.747, .086, .123, .182 * s], [2.227, -.859, .134, .137, .29 * s],
        [1.991, -1.037, .12, .222, .349 * s], [1.756, -1.132, .127, .145, .283 * s], [1.582, -1, .127, .169, .232 * s],
      ]);
      cast(bronze, m, [
        [2.379, .709, .069, .102, .246 * s], [2.163, .721, .122, .181, .36 * s],
        [1.932, .706, .174, .243, .316 * s], [1.627, up ? .62 : .541, .168, .193, .272 * s],
        [1.407, up ? .708 : .48, .097, .118, .262 * s],
      ]);
    }
    // Cheeks and the upper lid are raised. The near ear is pricked.
    pad(bronze, s * .097, 2.894, -1.611, .101, .192, .171, -.449);
    pad(dark, s * .173, 3.033, -1.732, .03, .027, .044, -.314);
    pad(bronze, s * .154, 3.063, -1.713, .054, .038, .085, -.25);
    if (near) pad('#fff8dc', s * .201, 3.04, -1.737, .006, .007, .007);
    if (!far) pad(worn, s * .1, 2.484, -2.041, .061, .079, .059, .26);
    pad(dark, s * .131, 2.484, -2.077, .03, .044, .031, .306);
    cast(bronze, m, [
      [3.516, -1.548 + .055 * s, .009, .011, s * .199], [3.445, -1.534 + .039 * s, .044, .037, s * .163],
      [3.351, -1.513 + .018 * s, .063, .059, s * .137], [3.27, -1.508, .044, .051, s * .11], [3.184, -1.517, .056, .063, s * .103],
    ]);
    if (!far) {
      pad(fold, s * .152, 3.382, -1.557 + .019 * s, .036, .085, .022, -.18);
      k.path(dark, [p(0, 2.349, -1.94), p(s * .094, 2.386, -1.912), p(s * .129, 2.433, -1.873), p(s * .111, 2.51, -1.826)], .009 * u, 5, .005 * u);
    }
  });
  // A cast curl widens, thins and kicks up at its tip. The same mould cuts the tail and the mane.
  function lock(points: V[], radius: number, patina: boolean) {
    const sides = k.pick(6, 5, 4), sizes = [.61, 1, .96, .85, .65, .36, .035];
    const rows = points.map((v, i) => [...v, sizes[i]]);
    const line = near ? rows.flatMap((a, j) => {
      const b = rows[Math.min(j + 1, 6)], c = rows[Math.max(0, j - 1)];
      return j === 6 ? [a] : [a.map((v, i) => .75 * v + .125 * (b[i] + c[i])), a.map((v, i) => (v + b[i]) * .5)];
    }) : rows;
    k.dark(patina ? .88 : .56, () => k.rail(patina ? green : bronze, line.map(([x, y, z, h], i) => {
      const [, a, b] = line[Math.max(0, i - 1)], [, c, d] = line[Math.min(line.length - 1, i + 1)];
      const roll = Math.atan2(c - a, d - b), w = radius * h;
      return Array.from({ length: sides }, (_, j) => {
        const t = tau * j / sides, f = w * 1.23 * Math.sin(t);
        return p(x + w * Math.cos(t), y + f * Math.cos(roll), z - f * Math.sin(roll));
      });
    })));
  }
  const mane = k.pick(12, 7, 3);
  for (let i = 0; i < mane; i++) {
    const f = i / mane, y = 3.228 - .683 * f ** 1.64, z = -1.421 + .793 * f ** .79;
    for (const s of far ? [1] : [-1, 1]) {
      const t = i * 8.1 + s, w = .112 + .027 * Math.sin(t), l = .31 + .068 * Math.cos(t) + .13 * f;
      lock([[0, y - .078, z], [.03 * s, y + .007, z + .06], [.064 * s, y + .027, z + .107],
        [w * s, y - .019, z + l * .54], [.171 * s, y - .126, z + l * .72],
        [s * .207, y - .201, z + l * .86], [.234 * s, y - .188 + .074 * Math.sin(t), z + l]], far ? .144 : .081, i % 3 === 1);
    }
  }
  k.spring('tail', p(0, 2.185, 1.158), { axis: [0, 1, 0], rear: .45, force: [.16, .074, .033], horn: -.25, flutter: .046, limit: .47, hz: 1.8 }, () => {
    const count = k.pick(16, 9, 3);
    for (let i = 0; i < count; i++) {
      const a = tau * i / count, x = Math.sin(a) * .174, h = Math.cos(a) * .193, w = Math.sin(3 * a + .6);
      const z = 2.695 - .16 * w - .64 * h;
      lock([[x * .28, 2.185, 1.148], [x * .72, 2.314 + .44 * h, 1.428], [x, 2.223 + h, 1.694],
        [x + .046, 1.966 + h, 1.909 + h * .53], [x + .05, 1.787 + h, 2.156 + h * .32],
        [x + w * .051, 1.742 + h, z - .238], [x * 1.34 - .093, 1.876 + h * 1.29 + .096 * w, z]], far ? .16 : .107 - .018 * w, i % 3 === 0);
    }
  });
}

// Leave room for the driver's cage by dropping the stone on this side between the two tyres.
function stonework(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, slate = 'primary', edge = 'secondary', brass = 'accent';
  // One pecked slab for the paving, cut back from the arrises so the capstones catch the light.
  function paving(x: number, y: number, z: number, w: number, l: number) {
    if (far) return;
    const cols = Math.ceil(w / .82), rows = Math.ceil(l / .82);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const at = (a: number, b: number): V => [x + w * ((i + a) / cols - .5), y, z + l * ((j + b) / rows - .5)];
      k.drape([[at(0, 0), at(1, 0)], [at(0, 1), at(1, 1)]], [.316, .316], edge, pen => {
        pen.line('#55544f', .86, [0, 0], [0, 100], [100, 100]);
        for (let n = 1; n < 117; n++) {
          const a = (n * 52.8521) % 98 + 1, b = (n * n * 7.3141) % 98 + 1, q = n % 4 * .31 + .59;
          pen.fill(n % 2 ? '#696c67' : '#c4c4b6', [a - q, b], [a, b - q * .63], [a + q * .84, b + .45]);
        }
      });
    }
  }
  const block = (x: number, y: number, z: number, w: number, h: number, l: number) => {
    paving(x, y + h * .5 + .0357, z, w - .016, l - .018);
    k.box(slate, [x, y, z], [w, h, l], near ? .058 : 0);
    k.box(edge, [x, y + h * .5, z], [w + .032, .068, l + .021], near ? .018 : 0);
    if (!far) {
      k.box(fold, [x, y + h * .5 - .052, z], [w + .003, .034, l]);
      k.box(edge, [x, y - h * .5 + .024, z], [w + .018, .046, l + .009]);
    }
  };
  k.deck(slate, 1.093, false);
  block(-.831, 2.239, 0, .676, .385, 4.99);
  // The capstones at the ends of the monument run right across.
  for (const s of [-1, 1]) {
    block(0, s < 0 ? 2.177 : 2.242, s * 2.339, 2.354, s < 0 ? .262 : .392, .527);
    block(0, 2.16, s * 1.445, 1.115, .22, 1.324);
    if (near) k.box(bronze, [0, 2.308, 2.6 * s], [2.263, .036, .076], .013);
  }
  // A shoe in a laurel wreath, inlaid once on each end.
  if (!far) for (const s of [-1, 1]) k.sign('top', [0, 2.316, 1.423 * s], [.826, .837], '#213a38', pen => {
    pen.line(gilt, 1.23, [2, 2], [98, 2], [98, 98], [2, 98], [2, 2]);
    pen.line(gilt, 8, [34, 29], [30, 49], [34, 62], [45, 69], [55, 69], [66, 62], [70, 49], [66, 29]);
    for (const t of [-1, 1]) {
      pen.box(gilt, 45 + t * 16, 24, 10, 6);
      for (let j = 0; j < 13; j++) {
        const a = .183 * j, x = 50 + 39 * t * Math.sin(a), y = 47 + 39 * Math.cos(a);
        const dx = t * Math.cos(a), dy = -Math.sin(a);
        pen.fill(j % 2 ? gilt : '#a67e42', [x, y], [x + 7 * dx + dy * t * 3, y + 7 * dy - dx * t * 3],
          [x + dx * 8 + dy * t * 9, y + dy * 8 - dx * t * 9]);
      }
      for (let i = 0; i < 3; i++) pen.disc('#263231', 50 + t * (18 + i % 2), 38 + 9 * i, 1.6);
    }
  });
  block(.834, 2.212, -1.704, .656, .329, .838);
  block(1.031, .946, .043, .963, .381, 1.617);
  if (!far) {
    block(-.873, 1.567, .033, .611, .938, 1.616);
    for (const s of [-1, 1]) {
      k.box(fold, [.589, 1.55, s * .584], [.145, 1.143, .169], .028);
      k.box(fold, [.528, 1.016, s * .515], [.647, .184, .176]);
    }
  }
  // The wedge-shaped stones follow the tread. The open side of the monument frames the stride.
  k.both(s => {
    for (const end of [-1, 1]) {
      const steps = k.pick(23, 15, 10), lip: V[] = [];
      const rows: V[][] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, f = .5 - .5 * Math.cos(t * Math.PI);
        const z = end < 0 ? -2.6 + 1.834 * f : .839 + 1.761 * f;
        const r = k.arch(z + Math.sign(end * 1.79 - z) * k.pick(.014, .028, .056), 1.082);
        const y = Math.abs(z) < (end < 0 ? .786 : .857) ? 1.074 : r + .036;
        const h = s < 0 ? Math.max(y + .129, Math.min(2.391, 1.08 + (Math.abs(z) - .796) * 3.91))
          : Math.max(y + .092, Math.min(2.391, .644 + (Math.abs(z) - (end < 0 ? .682 : 1.156)) * 1.86));
        const x = s === 1 ? 1.435 : 1.174;
        rows.push([[x * s - .089, y + .028, z], [x * s - .067, y, z], [x * s + .068, y, z],
          [x * s + .09, y + .028, z], [x * s + .09, h, z], [x * s - .089, h, z]]);
        lip.push([s * (x + .093), y + .044, z]);
      }
      k.rail(slate, rows);
      if (!far) k.path(edge, lip, .023, 5);
      if (near) for (let i = 2; i < steps; i += 2) {
        const [x, y, z] = lip[i], a = (Math.abs(z) - 1.79) * end;
        k.tube(fold, [x, y + .016, z], [x, Math.min(rows[i][4][1] - .018, y + .121), z + .043 * a], .007, .011, 4);
      }
      if (!far && end > 0) {
        const q = (h: number, z: number): V => [s > 0 ? 1.534 : -1.302, h, z];
        k.path(brass, [q(2.29, 2.038), q(2.23, 2.284), q(2.328, 2.541)], .011, 5);
        for (let j = 0; j < k.pick(10, 5, 0); j++) {
          const a = j / k.pick(9, 4, 1), z = 2.07 + .457 * a, y = 2.232 + .21 * (a - .45) ** 2;
          k.tube(worn, q(y, z), q(y + .087, z + (a - .49) * .12), .022, .003, 5);
        }
      }
      k.box(slate, [s * 1.16, 2.219, 2.367 * end], [s < 0 ? .245 : .571, .333, .451], near ? .026 : 0);
      k.box(edge, [s * (s < 0 ? 1.172 : 1.306), 2.405, 2.353 * end], [s < 0 ? .304 : .462, .063, .526], near ? .016 : 0);
    }
  });
  const plaque = (s: number, x: number, y: number, z: number, width: number) => {
    k.box(brass, [x, y, z], [.033, .289, width + .042], near ? .013 : 0);
    k.sign(face(s), [x + .019 * s, y, z], [width, .251], '#152828', pen => {
      if (s < 0) pen.text(gilt, 'CONE REMOVED 114 TIMES', 3, 18, 94, 64, 0, 1.71);
      else {
        pen.text(gilt, 'CONE REPLACED', 4, 8, 92, 36, 0, 1.67);
        pen.text(gilt, '115 TIMES', 18, 56, 64, 36, 0, 1.65);
      }
    });
  };
  k.box(slate, [-1.211, 2.248, 0], [.147, .328, 4.714]);
  plaque(-1, -1.303, 2.246, 0, 3.449);
  plaque(1, 1.524, .939, .043, 1.482);
  k.number('right', [1.532, 2.245, -2.21], .352, slate);
  k.number('left', [-1.298, 2.228, -2.171], .362, slate);
  k.plate('back', [0, 2.209, 2.651], 'T4XI', .719);
  // Copper ladder on the Council side.
  if (!far) {
    if (near) for (const z of [-.548, .548]) {
      k.box(fold, [-1.26, 1.661, z], [.049, .628, .069], .012);
      for (const y of [1.377, 1.953]) k.bolt([-1.287, y, z], [-1, 0, 0], .022);
    }
    for (const y of [1.429, 1.904]) k.box(worn, [-1.221, y, .02], [.087, .065, 1.558], near ? .014 : 0);
    for (let i = -3; i <= 3; i++) k.tube(bronze, [-1.221, 1.437, i * .217], [-1.221, 1.909, i * .217], .027, .027, 7);
  }
  k.both(s => {
    const x = s * .916;
    k.tube(bronze, [x, 2.239, -2.578], [x, 2.239, -2.669], .176, .161, k.pick(17, 12, 7));
    k.tube('lamp_head', [x, 2.239, -2.642], [x, 2.239, -2.685], .129, .12, k.pick(17, 12, 7));
    k.box(bronze, [x, 2.22, 2.614], [.43, .25, .06], near ? .021 : 0);
    k.box('lamp_brake', [x, 2.275, 2.654], [.267, .083, .039], near ? .018 : 0);
    k.box('lamp_tail', [x, 2.17, 2.654], [.267, .083, .039], near ? .018 : 0);
    if (!far) {
      k.box('lamp_reverse', [x - .167 * s, 2.214, 2.652], [.047, .166, .039]);
      k.box('lamp_indicator', [x + .167 * s, 2.214, 2.652], [.047, .166, .039]);
      for (const y of [2.161, 2.314]) k.box(brass, [x, y, -2.687], [.233, .012, .024]);
    }
  });
  // The same breastplate hangs on the animal and forms the grille on the stone.
  function plate([x, y, z]: V, f: number) {
    const q = (i: number, j: number, h: number): V => [x + i * f, y + j * f, z + h * f];
    k.box(fold, q(0, 0, 0), [1.307 * f, .35 * f, .075 * f], near ? .034 : 0);
    const count = k.pick(6, 4, 2);
    for (let i = -count; i <= count; i++) {
      const a = .586 * i / count, h = Math.abs(a) * .38 - .122;
      k.tube(bronze, q(a, h - .153, -.08 + a * a * .159), q(a, .176, -.08 + a * a * .159), .226 * f / count, .256 * f / count, near ? 8 : 4);
      if (near) k.oval(worn, q(a, h - .119, -.122 + a * a * .159), [.025 * f, .024 * f, .019 * f], 6, 3);
    }
    if (!far) k.both(s => k.path(worn, [q(0, -.27, -.124), q(.328 * s, -.161, -.102), q(.635 * s, -.026, -.071)], .029 * f));
  }
  plate([0, 2.191, -2.639], .95);
  plate(p(0, 1.889, -1.341), .347);
}

// A quilted saddlecloth over the ribs. The tree rises up at both ends, with nobody in the dip.
function tack(k: BodyKit) {
  const far = k.lod === 2, n = k.pick(14, 8, 4), velvet = '#204842';
  const rows = [[-.514, 2.545, .506, .613], [-.319, 2.454, .517, .589], [-.113, 2.418, .535, .553],
    [.153, 2.41, .52, .506], [.362, 2.427, .486, .467], [.528, 2.469, .469, .463]];
  const blanket = rows.map(([z, y, w, h]) => Array.from({ length: n + 1 }, (_, j) => {
    const a = (j / n - .5) * 3.41;
    return p(w * Math.sin(a), y - h * (1 - Math.cos(a)), z + .042 * Math.sin(a) ** 2);
  }));
  k.drape(blanket, [.65, .48], velvet, pen => {
    pen.line(gilt, 2.4, [3, 2], [3, 98], [97, 98], [97, 2], [3, 2]);
    for (let j = 0; j < 14; j++) for (const x of [5, 95])
      pen.fill('#ab803c', [x, 4 + 7 * j], [x + 1, 7 + 7 * j], [x, 10 + 7 * j], [x - 1, 7 + 7 * j]);
  }, .018);
  if (far) k.box(fold, p(0, 2.473, -.049), [.348, .09, .461]);
  else k.loft(fold, [[-.482, 2.491, 2.635, .157], [-.394, 2.436, 2.659, .184], [-.237, 2.396, 2.523, .182],
    [0, 2.365, 2.484, .241], [.246, 2.367, 2.55, .314], [.311, 2.392, 2.693, .318], [.391, 2.422, 2.641, .259]]
    .map(([z, a, b, w]) => [z0 + z * u, y0 + a * u, y0 + b * u, w * u, .039, x0]), k.pick(3, 1, 1));
  const card = p(.544, 2.021, .032);
  k.rotate(card, [-.115, 0, .119], () => {
    k.box(bronze, card, [.021, .245, .431], .008);
    k.sign('right', [card[0] + .014, card[1], card[2]], [.411, .227], '#ffedbf', pen => {
      pen.text('#142228', 'SIR IS AT', 7, 11, 86, 28, 0, 1.7);
      pen.text('#142228', 'LUNCH', 14, 51, 72, 38, 0, 1.94);
    });
  });
  if (far) return;
  k.both(s => {
    const half = (x: number, y: number, z: number) => p(s * x, y, z);
    k.path(worn, [half(.39, 2.267, -.282), half(.51, 1.879, -.271), half(.414, 1.552, -.253), half(.267, 1.385, -.24), half(0, 1.3, -.229)], .024, 5);
    k.path(fold, [half(.113, 3.243, -1.529), half(.193, 3.04, -1.607), half(.191, 2.832, -1.704), half(.144, 2.541, -1.876)], .014, 5);
    k.path(worn, [half(.143, 2.56, -1.852), half(.119, 2.615, -1.96), half(0, 2.624, -2.027)], .012, 5);
    k.path(fold, [half(.149, 2.538, -1.854), half(.311, 2.211, -1.554), half(.398, 2.13, -1.189),
      half(.424, 2.251, -.919), half(.309, 2.467, -.672), half(.125, 2.607, -.403)], .012, 5);
    k.path(worn, [half(.293, 1.953, -1.345), half(.424, 1.968, -1.219), half(.456, 2.02, -1.035), half(.396, 2.238, -.857)], .026, 6);
    if (!k.lod) {
      k.hoop(worn, 'x', half(.151, 2.533, -1.872), .031, .008, 10);
      for (let i = 0; i < 5; i++) k.oval(worn, half(.311, 2.496 + i * .026, .317), [.009, .009, .009], 5, 2);
    }
  });
}
function birds(k: BodyKit) {
  // The pigeon faces aft. It has seen this happen before.
  const [x, y, z] = p(.197, 2.436, .912), n = k.pick(10, 7, 4), grey = '#667282';
  k.oval(grey, [x, y + .078, z], [.068, .075, .126], n);
  k.oval('#275458', [x, y + .144, z + .078], [.048, .07, .061], n);
  k.tube(fold, [x, y + .152, z + .113], [x, y + .139, z + .166], .02, .004, 5);
  k.both(s => {
    const root: V = [x + s * .048, y + .111, z + .056];
    if (k.lod < 2) {
      k.tube('#c5725a', [x + s * .021, y - .013, z], [x + s * .026, y + .056, z], .008, .008, 4);
      k.oval('#f7ad23', [x + s * .043, y + .161, z + .1], [.009, .011, .011], 6, 3);
    }
    k.spring('pigeon' + s, root, { axis: [0, -1, .81], force: [0, s * .29, .018], limit: 1.74,
      hz: 6.4, damping: .49, move: m => s * Math.sin(m.horn * Math.PI) * (1.1 + .65 * Math.sin(21 * m.horn)) }, () => {
      k.tube(grey, root, [x + s * .058, y + .052, z - .115], .041, .022, n);
      if (!k.lod) for (let i = 0; i < 4; i++)
        k.tube(i % 2 ? grey : '#99aab6', [x + s * .072, y + .094 - i * .012, z - .02],
          [x + s * .061, y + .077 - .013 * i, z - .188 + .013 * i], .018, .006, 5);
      if (k.lod < 2) for (let i = 0; i < 2; i++)
        k.tube(fold, [x + s * .065, y + .064, z - .045 + i * .026], [x + s * .078, y + .05, z - .099 + i * .026], .017, .006, 5);
    });
  });
  gull(k, p(-.184, 2.442, .819), b => {
    const [a, h, c] = b;
    k.tube('#f7ad23', [a - .009, h - .032, c], [a + .009, h - .032, c], .043, .043, k.pick(13, 8, 5));
    if (!k.lod) k.hoop(worn, 'x', [a, h - .032, c], .039, .011, 12);
  }, { scale: .8 });
}
function cones(k: BodyKit) {
  const pin = p(.146, 3.278, -1.514), [x, y, z] = pin, orange = '#ff5405';
  function cone(size: number, base = 0) {
    const h = (t: number): V => [x, y + base + size * t, z], sides = k.pick(20, 12, 6);
    k.box('rubber', h(.016), [.349 * size, .039 * size, .34 * size], k.lod ? 0 : .012 * size);
    k.tube(orange, h(.031), h(.535), size * .153, size * .034, sides);
    k.tube('metal_bright', h(.212), h(.339), .114 * size, .085 * size, sides);
    if (!k.lod) {
      k.tube(orange, h(.516), h(.54), .042 * size, .041 * size, 14);
      k.tube(dark, h(.539), h(.542), .026 * size, .025 * size, 10);
    }
  }
  k.rotate(pin, [-.466, .084, -.25], () => {
    k.spring('cone', pin, { force: [.081, -.157, .289], wind: .122, horn: -.398, delay: .204, duration: .762,
      limit: .52, hz: 1.48, damping: .19, lose: 7, toss: [2.71, 1.365, -.672], off: [[0, .161, 125, 55, .59, 'thump']] }, () => cone(1));
    k.reveal('cone', () => {
      for (let i = 0; i < 3; i++) cone(.691 - i * .124, i * .111);
    });
  });
}
export default {
  id: 'lordcone', name: 'Lord Cone', frames: ['pogo'],
  line: 'Nobody has ever seen who puts it there. The Council has a ladder, a form and a man called Colin.',
  paint: ['#3f4e50', '#8e9189', '#c29449'],
  horn: [[0, .071, 314, 88, .62, 'thump'], [.024, 1.13, 204, 137, .68, 'ring'], [.071, .266, 238, 569, .46, 'whine'],
    [.315, .196, 551, 367, .37, 'horn'], [.494, .179, 409, 316, .3, 'horn'], [.653, .143, 327, 201, .29, 'horn'],
    [.918, .205, 271, 335, .54, 'sine'], [1.115, .337, 289, 211, .43, 'sine']],
  draw(k) { horse(k); stonework(k); tack(k); birds(k); cones(k); },
} satisfies Body;
