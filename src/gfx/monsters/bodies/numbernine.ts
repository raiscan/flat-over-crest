/** A swan a moment before it goes for you. */
import type { Body, BodyKit, V } from '../body.ts';
import { gull } from '../gull.ts';

const name = 'HISSY FIT';
const white = 'primary', blue = 'secondary', orange = 'accent', black = '#141720';
const x = 1.055, y = 3.122, z = -2.145;
const p = (u: number, v: number, w: number): V => [x + u, y + v, z + w];

function breast(k: BodyKit) {
  // A low round bonnet. The high side swells into the base of the neck.
  const n = k.pick(36, 18, 8);
  k.rail(white, [
    [-3.113, 2.097, 2.169, .048], [-3.045, 1.856, 2.355, .442],
    [-2.867, 1.717, 2.467, .745], [-2.658, 1.826, 2.528, .971],
    [-2.336, 1.993, 2.522, 1.146], [-2.033, 2.048, 2.544, 1.224],
    [-1.687, 2.048, 2.552, 1.242], [-1.303, 2.046, 2.521, 1.19],
    [-.889, 2.048, 2.345, 1.088], [-.601, 2.049, 2.189, .972],
  ].map(([z, lo, hi, w]) => Array.from({ length: n }, (_, i): V => {
    const a = Math.PI * 2 * i / n, v = Math.sin(a), x = w * Math.cos(a);
    const swell = .263 * Math.max(0, v) * Math.exp(-5 * (x - .908) ** 2 - 1.83 * (z + 1.742) ** 2);
    return [x, (lo + hi + v * (hi - lo)) / 2 + swell, z];
  })));
  k.loft(white, [[-.974, 2.04, 2.201, 1.018, .079], [.47, 2.04, 2.192, 1.03, .071],
    [1.643, 2.07, 2.501, 1.089, .211], [2.391, 2.044, 2.562, .963, .245],
    [2.658, 2.091, 2.513, .829, .203], [2.767, 2.139, 2.487, .574, .172],
    [2.791, 2.168, 2.454, .355, .131]], k.pick(5, 3, 1));
  k.oval(white, [0, 2.664, 1.563], [1.121, .618, 1.222], k.pick(22, 14, 8));
  k.both(s => {
    const head = (d: number): V => [s * (.632 + d * .55), 2.175 + d * .093, -2.909 - d * .83];
    const stops = k.pick(18, 10, 5);
    k.tube(black, head(-.23), head(.023), .173, .158, stops);
    if (k.lod < 2) k.tube('metal_bright', head(.014), head(.047), .15, .134, stops);
    k.tube('lamp_head', head(.019), head(.055), .124, .118, stops);
    const light = (h: number, z: number): V => [.542 * s, 2.318 + h, z];
    if (k.lod < 2) k.tube(black, light(0, 2.63), light(0, 2.783), .137, .133, stops);
    k.tube('lamp_tail', light(0, 2.78), light(0, 2.798), .117, .113, stops);
    k.tube('lamp_brake', light(0, 2.796), light(0, 2.808), .081, .08, stops);
  });
  k.number('back', [0, 2.304, 2.796], .416);
}

function tail(k: BodyKit) {
  // Fan out under the folded tips. The gull has Quackers' egg cup.
  const n = k.pick(12, 8, 4);
  for (let i = -2; i <= 2; i++) {
    if (k.lod === 2 && Math.abs(i) === 1) continue;
    const f = Math.abs(i) / 2;
    k.dark(1 - .101 * f, () => k.rail(white, [
      [2.094, 2.719, .124, .245, .283], [2.546, 2.748, .233, .243, .222],
      [2.95, 2.736, .328, .212, .144], [3.146 - .128 * f, 2.759, .377, .143, .098],
      [3.262 - .167 * f, 2.814, .439, .024, .019],
    ].map(([z, y, x, w, h]) => Array.from({ length: n }, (_, j): V => {
      const a = j * 2 * Math.PI / n;
      return [i * x + w * Math.cos(a), y - .125 * f + h * Math.sin(a), z];
    }))));
  }
  k.both(s => {
    // Three splayed toes and the webs between them.
    const heel: V = [s * .718, 2.132, 2.547];
    k.rotate(heel, [.678, -.186 * s, 0], () => {
      const toe = (u: number, v: number, w: number): V => [heel[0] + u, heel[1] + v, heel[2] + w];
      k.rail(black, [[0, .067, .104], [.243, .119, .062], [.416, .213, .047], [.621, .259, .026]].map(([z, w, h]) =>
        [[1, 0], [.937, .84], [.5, .526], [0, 1], [-.5, .526], [-.937, .84], [-1, 0], [-.903, -.56], [0, -.84], [.903, -.56]]
          .map(([u, v]) => toe(u * w, v * h, z - (Math.abs(u) === .5 ? .098 * z : 0)))));
      if (!k.lod) for (let i = -1; i <= 1; i++) {
        k.path('trim', [toe(.055 * i, .034, .191), toe(.137 * i, .05, .387), toe(.248 * i, .014, .649)], .047, 7, .023);
      }
    });
  });
  const perch: V = [0, 2.861, 3.041];
  k.rotate(perch, [0, 2.675, 0], () => gull(k, perch, b => {
    k.tube('#fff8dc', b, [b[0], b[1] - .068, b[2]], .021, .059, 7);
    if (k.lod < 2) k.tube('#4f97b9', [b[0], b[1] - .047, b[2]], [b[0], b[1] - .062, b[2]], .055, .062, 7);
  }));
}

// One cupped vane, from the scales on the shoulder up to the primaries.
// Width is the half-span at the broadest part, before the shaft curves.
type Plume = (t: number, across: number, lift: number) => V;
type FeatherSize = 0 | 1 | 2 | 3;
const splits: Record<number, number> = { 5: -1, 7: 1, 9: -1 };
function plume(k: BodyKit, size: FeatherSize, width: number, shade: number, at: Plume) {
  const primary = size === 3, flat = k.lod === 2 && !primary;
  const shaft = !k.lod && size > 1;
  const rows = k.pick([6, 8, 10, 13][size], [3, 4, 5, 6][size], 3);
  const cols = k.pick(size > 1 ? 4 : 3, primary ? 4 : 2, primary ? 2 : 1);
  const quill: V[] = [];
  k.dark(shade, () => {
    const mesh: V[][] = [];
    for (let j = 0; j <= rows; j++) {
      // Three extra pairs of rows let the split follow the barbs
      // towards the shaft without a hard fold across the whole vane.
      const a = j / rows, slit = !k.lod && primary ? splits[j] : 0;
      for (let f = slit ? -1 : 0; f <= (slit ? 1 : 0); f++) {
        const t = .5 - .5 * Math.cos(Math.PI * (a + .006 * f));
        mesh.push(Array.from({ length: cols + 1 }, (_, i) => {
          let v = 2 * i / cols - 1;
          if (slit && !f && v === slit) v *= j === 9 ? .792 : .683;
          const b = t + t * (1 - t) * (.381 * Math.abs(v) + .069 * v);
          const taper = primary ? 1.317 - .765 * b : .836 + .305 * b;
          const r = (flat ? .12 : .037) + (4 * b * (1 - b)) ** (primary ? .588 : .479) * taper;
          const u = r * v * (1 + .131 * v), h = width * (.223 * r + .272 * b ** 4);
          if (shaft && !v && !f && j < rows && (primary || j >= 3)) {
            if (primary && !j) quill.push(at(-.091, 0, 0));
            quill.push(at(t, 0, h + .002));
          }
          const depth = h + width * r * (-.467 * v * v + .126 * v ** 4 + .13 * v * (1.58 * t - 1));
          return at(b, width * u, flat ? h * .765 + .136 * v * width : depth);
        }));
      }
    }
    if (k.lod === 2) {
      k.drape(mesh, [.14, .206], white, () => {}, .019);
      return;
    }
    k.drape(mesh, [.726, 1.28], white, pen => {
      pen.fill(blue, [0, 0], [100, 0], [100, 21], [48, 9], [0, 24]);
      if (!k.lod && size && width > .16) for (let i = 0; i < 21; i++) {
        const a = i * 2.761, y = 9 + 3.76 * i + .83 * Math.sin(a);
        const reach = 28 + 11 * Math.sin(1.674 * i), rake = 4.6 + 2.18 * Math.sin(.164 * i);
        k.both(s => {
          const x = s > 0 ? 0 : 100, w = s * (reach + s * 5 * Math.sin(a));
          const f = y + (s > 0 ? 0 : Math.sin(a) * 1.36);
          pen.fill(blue, [x, f + rake], [x + w * .52, f + rake * .379], [x + w, f],
            [x + w * .52, f + rake * .458], [x, f + rake + (i % 4 ? .426 : .635)]);
        });
      }
      pen.fill(blue, [46, 0], [53, 0], [50, 94]);
    }, Math.min(.019, .072 * width));
    if (quill.length) k.path(white, quill, width * (primary ? .056 : .038), 4, .004);
  });
}

function wing(k: BodyKit, s: number) {
  function flight(i: number) {
    const f = i / 4, end = 2.688 + .605 * Math.sin(f * 1.392), tip = 2.413 + 1.029 * f ** 1.026;
    plume(k, 3, .257 - .024 * f, .893 + .025 * i, (t, u, h) => {
      const bow = 4 * t * (1 - t), sweep = 1.069 * t - .069 * t ** 3;
      const z = end * sweep + (.373 + .673 * f) * (1 - sweep);
      const x = 1.232 - .211 * t - (.269 + .572 * f + .585 * f * f) * t ** 4;
      const y = tip * t + (2.312 + .739 * f) * (1 - t) - (.033 + .039 * f) * bow + .167 * s * f * f * t ** 4;
      return [s * (x + h) + .16 * u, y - s * u, z + s * .339 * u * t];
    });
  }
  type Curve = (f: number) => [z: number, y: number];
  function plumeRow(size: FeatherSize, n: number, root: Curve, end: Curve,
    width: number, depth: number, shade: number, inside = false) {
    const turn = inside ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), [a, b] = root(f), [z, y] = end(f);
      const dz = z - a, dy = y - b, inv = 1 / Math.hypot(dz, dy);
      const w = width * (1.026 + .069 * Math.cos(2.74 * i)) * k.pick(1, 1.05, 1.13);
      plume(k, size, w, shade + .032 * Math.sin(2.43 * i), (t, across, lift) => {
        const bow = t * (1 - t), u = s * turn * across * inv;
        const run = a + t * dz + dy * u - .424 * bow * dy;
        const rise = b + t * dy - dz * u + .37 * bow * dz;
        const y = rise < 2.14 ? Math.max(rise, k.arch(run, 1.327) + .07) : rise;
        const crown = y - 2.476 - .181 * run;
        const x = 1.502 - .068 * (run - .214) ** 2 - .631 * Math.max(0, -.424 - run) ** 2
          - .291 * crown ** 2 - .155 * Math.max(0, crown) ** 3;
        const tuck = inside ? -.097 + .028 * f : .124 * (1 - t) ** 2 + .072 * f;
        return [s * (x + depth + turn * (lift - tuck)), y, run];
      });
    }
  }
  function cover() {
    // The feathers turn round the leading edge, then lengthen as they
    // sweep over one another. Only their ends describe the top of the sail.
    plumeRow(2, 9, f => [-1.063 + 2.104 * f, 2.378 + .377 * f],
      f => [-.836 + 3.326 * f, 3.106 + .658 * Math.sin(Math.PI * f ** .712) + .204 * f], .278, -.087, .998);
    plumeRow(2, 8, f => [-1.057 + 1.538 * f, 2.312 + .286 * f],
      f => [-.536 + 2.929 * f, 1.493 + 1.087 * f ** 1.269 + .122 * Math.cos(6.737 * f)], .267, -.087, .899);
    plumeRow(1, 8, f => [-1.183 + 1.625 * f, 2.278 + .176 * f],
      f => [-.897 + 3.065 * f, 2.76 + .312 * Math.sin(Math.PI * f ** .749) + .32 * f], .286, .013, .976);
    if (k.lod === 2) {
      // Join the roots across the fold when the small rows drop out.
      k.skin(white, [
        [-1.059, .931, 2.16, 2.84], [-.763, 1.039, 1.852, 3.084],
        [-.34, 1.134, 1.717, 3.341], [.678, 1.172, 1.819, 3.371],
        [1.18, 1.094, 2.046, 3.244], [2.043, .871, 2.228, 3.149],
      ].map(([z, x, lo, hi]) => round(6, (u, v) =>
        [s * x + .114 * u, (lo + hi + (hi - lo) * v) * .5, z])));
      return;
    }
    plumeRow(1, 7, f => [-1.176 + 1.344 * f, 2.44 + .259 * f],
      f => [-.718 + 2.64 * f, 1.861 + .798 * f ** 1.146 + .124 * Math.cos(6.143 * f)], .265, .004, .958);
    plumeRow(1, 6, f => [-1.143 + .96 * f, 2.327 + .151 * f],
      f => [-.682 + 2.429 * f, 2.196 + .414 * Math.sin(f * 2.411) + .233 * f], .249, .069, .993);
    plumeRow(0, 7, f => [-1.182 + .101 * Math.sin(Math.PI * f), 2.086 + .539 * f],
      f => [-1.082 + 1.061 * Math.sin(.22 + 2.51 * f), 2.365 - .444 * Math.cos(Math.PI * f)], .171, .152, .994);
    plumeRow(0, 7, f => [-1.017 + 2.217 * f, 1.924 + .157 * f],
      f => [-.662 + 2.679 * f, 2.764 + .408 * Math.sin(f * 2.367)], .343, -.323, .912, true);
  }
  // Tilt the hinge back from the shoulder so the trailing edge lifts as it
  // spreads. Take one slow stroke for every second in the air.
  const parent = 'wing' + s;
  k.spring(parent, [s * 1.042, 2.402, -1.107], {
    axis: [-.869, .485 * s, .064 * s], limit: .468, low: 0, horn: .234, hz: 5.37, damping: .66,
    move: m => m.air > 0 ? .327 + .141 * Math.cos((m.air - .14) * 6.283) : 0,
  }, () => {
    cover();
    if (s < 0) for (let i = 0; i < 5; i++) flight(i);
  });
  if (s < 0) return;
  for (let i = 0; i < 5; i++) {
    k.spring('flight' + i, [1.238 - .072 * i, 2.339 + .196 * i, 1.429 + .214 * i], {
      parent, limit: .001, lose: 10, float: true, lay: 2.648 * Math.sin(i * 2.13),
      toss: [4.233 + 2.4 * Math.cos(2.739 * i), 2.693 + 1.735 * Math.sin(1.68 * i), -3.12 + i * 1.872],
    }, () => flight(i));
  }
  k.reveal('flight0', () => armband(k));
}

function armband(k: BodyKit) {
  const at: V = [.784, 3.071, 2.49], n = k.pick(23, 14, 8);
  k.rotate(at, [-.392, -.388, 0], () => {
    k.rotate(at, [0, -Math.PI / 2, 0], () => {
      k.lathe('#ff6518', at, [[-.453, .506], [-.369, .601], [-.218, .643], [0, .612],
        [.218, .643], [.369, .601], [.453, .506], [.439, .413], [.312, .365], [-.319, .365], [-.439, .413]], n);
      if (k.lod < 2) k.lathe('#de4213', at, [[-.017, .611], [-.011, .632], [.011, .632], [.017, .611]], n);
    });
    const v = (r: number): V => [at[0] + r, at[1] - .083, at[2] + .214];
    k.tube('#ffaf68', v(.581), v(.648), .099, .069, n);
    k.tube('#fff8dc', v(.642), v(.688), .049, .043, k.pick(12, 8, 5));
  });
}

function neck(k: BodyKit) {
  const neck: V[] = [], n = k.pick(11, 7, 4);
  function arc(a: V, b: V, c: V, d: V) {
    for (let i = neck.length ? 1 : 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      neck.push(a.map((v, j) => u ** 3 * v + 3 * u * t * (u * b[j] + t * c[j]) + t ** 3 * d[j]) as V);
    }
  }
  arc([.742, 2.394, -1.182], [.841, 2.454, -2.49], [.914, 2.71, -1.381], [.749, 3.074, -.895]);
  arc(neck[n], [.457, 3.521, -.339], [.611, 4.103, -1.023], p(0, .119, .155));
  // The head rides on the stretching neck. Cancel pitch before steering
  // so that even at the top of a wheelie both eyes hold their level.
  const glance = (time: number) => {
    const t = (time % 10.8 - 6.2) / 2.4;
    return t > 0 && t < 1 ? -(Math.sin(Math.PI * t) ** 2) : 0;
  };
  k.spring('stretch', [.796, 2.49, -.823], {
    axis: [0, 1, 0], hop: [.059, .079, -.243], limit: .001, low: -.463, hz: 2.63, damping: .844,
    move: m => .461 * glance(m.time),
  }, () => k.path(white, neck, .346, k.pick(23, 12, 6), .192));
  k.spring('level', p(0, -.077, -.339), { parent: 'stretch', move: m => -m.pitch, low: -.793, limit: .641, hz: 8.8, damping: .67 }, () =>
    k.oval(white, p(0, .087, .229), [.262, .256, .348], k.pick(11, 8, 5)));
  k.spring('look', p(.151, 0, -.07), {
    parent: 'level', axis: [0, 1, 0], rear: .292, low: -1.84, limit: .189, hz: 2.43, damping: .795,
    move: m => 1.72 * glance(m.time),
  }, () => k.rotate(p(0, 0, 0), [0, 0, .031], () => face(k)));
  k.rotate(p(0, 0, 0), [0, 0, .031], () => {
    k.spring('pupils', p(0, .061, -.396), {
      parent: 'look', axis: [0, 0, 1], hz: 8.85, damping: .53, limit: .055,
      move: m => .042 * Math.min(1, m.rpm / 6180) * Math.sin(43 * m.time),
    }, () => eyes(k, 'pupils'));
    k.spring('lid', p(-.394, .068, -.396), {
      parent: 'look', axis: [.849, 0, -.528], hz: 8.5, damping: .51, low: -.269, limit: .329,
      move: m => {
        const t = (m.time % 4.736 - 3.05) / .426;
        return t > 0 && t < 1 ? .386 * Math.sin(t * Math.PI) * Math.sin(4 * t * Math.PI) : 0;
      },
    }, () => eyes(k, 'lid'));
  });
}

function beak(k: BodyKit) {
  // Stations at the cutting edges. The roof loses most of its height
  // around the nostrils and flares again before the nail drops away.
  const upper = [
    [-1.156, -.238, .071, .038], [-1.144, -.231, .138, .061],
    [-1.113, -.22, .211, .084], [-1.056, -.209, .265, .092],
    [-.989, -.199, .29, .096], [-.91, -.183, .299, .099],
    [-.827, -.161, .29, .104], [-.763, -.144, .272, .126],
    [-.691, -.133, .265, .176], [-.621, -.124, .271, .256],
    [-.562, -.121, .292, .279], [-.507, -.132, .317, .234],
    [-.394, -.154, .327, .163],
  ];
  const lower = [
    [-1.077, -.527, .064, .039], [-1.058, -.525, .15, .064],
    [-1.019, -.526, .227, .091], [-.945, -.527, .264, .093],
    [-.844, -.501, .267, .089], [-.706, -.438, .255, .094],
    [-.586, -.377, .262, .102], [-.476, -.314, .288, .108],
    [-.374, -.254, .306, .137], [-.228, -.184, .276, .144],
  ];
  const roof = (v: number) => v > 0 ? .735 * v + .176 * v ** 3 + .089 * v ** 17 : v * .181;
  const n = k.pick(26, 16, 8), fine = k.pick(14, 8, 5);
  k.skin(orange, cuts(k, upper, 3).map(([w, edge, r, h]) => round(n, (u, v) =>
    p(u * r, edge + h * roof(v), w))));
  k.skin(orange, cuts(k, lower, 3).map(([w, edge, r, h]) => round(k.pick(18, 10, 6), (u, v) =>
    p(u * r, edge - .017 + (v > 0 ? .018 * v : v * h) - .029 * Math.max(0, v) ** 4, w))));
  // A curved black cutting edge, with the colour of the palate showing
  // in the hollow inside the lower mandible.
  for (const jaw of [upper, lower]) {
    const up = jaw === upper;
    if (k.lod === 2 && !up) continue;
    k.skin(black, cuts(k, jaw, 3).map(([w, edge, r]) => round(fine, (u, v) =>
      p(u * (r + .005), edge + (up ? -.013 : -.005) + .024 * v + (up ? .012 : -.013) * (1 - u * u), w - .003))));
  }
  if (k.lod < 2) k.skin('#75243d', cuts(k, lower).map(([w, edge, r]) => round(k.pick(10, 6, 4), (u, v) =>
    p(.929 * u * r, edge + .009 + .011 * u ** 2 + .024 * v, w + .013))));
  // Broad, hooked nail folded right over the end.
  k.skin(black, cuts(k, [
    [-1.177, -.249, -.242, .022], [-1.173, -.267, -.216, .069],
    [-1.164, -.277, -.166, .108], [-1.144, -.268, -.138, .146],
    [-1.107, -.227, -.112, .139], [-1.069, -.194, -.101, .114],
    [-1.028, -.17, -.106, .054], [-1.013, -.136, -.113, .018],
  ]).map(([w, lo, hi, r]) => round(fine, (u, v) =>
    p(u * r, (lo + hi + (hi - lo) * v) / 2 + .154 * r * u * u, w + .066 * r * u * u))));
  mouth(k);
  if (k.lod === 2) return;
  function sample(row: number[][], z: number) {
    const i = row.findIndex(([w]) => w >= z), a = row[i - 1], b = row[i];
    return a.map((v, j) => v + (b[j] - v) * (z - a[0]) / (b[0] - a[0]));
  }
  k.both(s => {
    const slit = (w: number, width: number, height: number) => {
      const [, edge, r, h] = sample(upper, w);
      return round(k.pick(11, 6, 4), (u, v) => {
        const a = .136 + width * u - .121 * (w + .814);
        return p(a * s, edge + h * roof(Math.sqrt(1 - (a / r) ** 2)) + height + s * .013 * v, w);
      });
    };
    k.skin(orange, [slit(-.949, .011, -.004), slit(-.913, .029, .003), slit(-.856, .035, .009),
      slit(-.787, .045, .013), slit(-.72, .042, .014), slit(-.65, .023, .007)]);
    k.skin(black, [slit(-.914, .008, .008), slit(-.876, .019, .014), slit(-.823, .024, .018),
      slit(-.762, .014, .021), slit(-.725, .003, .016)]);
    if (k.lod) return;
    // A comb tucked just inside each edge of the bill.
    for (let i = 0; i < 17; i++) {
      const z = -.964 + .023 * i;
      for (const jaw of [upper, lower]) {
        const [, edge, r] = sample(jaw, z), d = jaw === upper ? -1 : 1;
        k.skin('#ffe2af', [0, 1].map(f => round(4, (u, v) =>
          p((.872 + f * .016) * r * s + .009 * u, edge + d * (.018 + .023 * f) - .006, z - d * .01 * v + f * .008))));
      }
    }
  });
}

function mouth(k: BodyKit) {
  // One continuous throat from the floor of the bill to the roof.
  // Draw the stretched corners forward and pleat them into the cheeks.
  k.skin('#642139', cuts(k, [
    [-.442, .161, -.697, -.643], [-.402, .211, -.679, -.559],
    [-.357, .225, -.641, -.452], [-.315, .24, -.602, -.376],
    [-.28, .244, -.581, -.341], [-.256, .243, -.582, -.319],
    [-.218, .253, -.603, -.321], [-.167, .263, -.644, -.354],
    [-.133, .257, -.701, -.396], [-.101, .209, -.653, -.462],
  ]).map(([h, r, front, back]) => round(k.pick(20, 12, 6), (u, v) =>
    p(r * u, h, (front + back - v * (back - front)) / 2 - .084 * u * u))));
  // A wayward tongue. The two rolls meet in a groove and one of them
  // flops over the side of the bill.
  k.skin('#f16a82', cuts(k, [
    [-1.178, -.522, .011, .008, .154], [-1.171, -.514, .056, .026, .153],
    [-1.151, -.512, .095, .047, .149], [-1.118, -.499, .134, .06, .136],
    [-1.064, -.474, .156, .063, .107], [-1.007, -.455, .162, .059, .072],
    [-.922, -.44, .17, .058, .041], [-.841, -.423, .179, .066, .018],
    [-.743, -.396, .172, .068, -.009], [-.628, -.348, .17, .065, -.024],
    [-.528, -.282, .157, .054, -.012],
  ]).map(([w, v, r, h, a]) => round(k.pick(24, 14, 7), (u, b) => {
    const split = .444 * Math.max(0, b) ** 18;
    return p(a + u * r, v + h * (b - split) - 1.91 * a * u * r, w);
  })));
}

function eyes(k: BodyKit, part: 'mask' | 'pupils' | 'lid') {
  k.both(s => {
    const wide = s > 0;
    const eye = p(s * .394, wide ? .154 : .068, -.396);
    k.rotate(eye, [0, -s * .556, 0], () => {
      const at = (u: number, v: number, w: number): V => [eye[0] + s * u, eye[1] + v, eye[2] + w];
      if (part === 'mask') {
        // A turned lip, tight beside the bill, with a long corner at the temple.
        const n = k.pick(28, 14, 7);
        k.skin(black, cuts(k, [
          [-.09, .194], [-.117, .211], [-.109, .227], [-.078, .241],
          [-.023, .259], [.047, .271], [.126, .219], [.198, .11],
        ]).map(([w, r]) => round(n, (a, b) => {
          const u = s * a, corner = Math.max(0, u) ** 4;
          return at(r * u * (1.016 - b * .057), b * r * (1 - .522 * Math.max(0, b * w * 4.016)) + .02 * u + .027 * corner,
            w + corner * (.054 + .375 * (w + .12)) + .031 * b);
        })));
        k.oval('#ffffff', eye, [.223, .233, .205], k.pick(24, 14, 7));
        if (!wide) return;
      }
      if (part === 'pupils') {
        // Follow the globe right to the black edge. One pupil aims a
        // little nearer the bill and the other looks past it.
        const u = wide ? -.024 : -.074, v = wide ? -.071 : -.092;
        const spot = (x: number, y: number, h: number) =>
          at(x, y, -.205 * Math.sqrt(1 - (x / .223) ** 2 - (y / .233) ** 2) - h);
        k.skin(black, (k.lod > 0 ? [[.031, .018], [.05, .009], [.045, -.016]] :
          [[.011, .023], [.031, .019], [.042, .014], [.046, .008], [.046, -.013]]).map(([r, h]) =>
          round(k.pick(15, 9, 5), (a, b) => spot(u + s * a * r, v + b * r, h))));
        if (k.lod < 2) k.oval('#ffffff', spot(u - s * .013, v + .016, .021), [.011, .011, .006], 6, 3);
        return;
      }
      if (wide && part === 'lid') return;
      k.rotate(eye, [0, 0, (wide ? .539 : .349) * s], () => {
        const start = wide ? .709 : -.014, steps = k.pick(6, 4, 2);
        // The rolled edge returns under the shell, all on the same
        // latitude of the eye. The smaller lid can twitch independently.
        const cap = k.lod ? [[start, .244]] : [[start + .039, .215], [start - .008, .229],
          [start - .012, .244], [start + .028, .251], [start + .074, .249]];
        for (let i = 1; i <= steps; i++) cap.push([start + (1.53 - start) * i / steps, .242]);
        k.skin(black, cap.map(([a, r]) => round(k.pick(22, 14, 7), (u, v) =>
          at(s * u * r * Math.cos(a), (r + .013) * Math.sin(a), -v * (r - .019) * Math.cos(a)))));
        // Fold the white brow back into the crown. The heavy side covers
        // most of the shell, but leaves a dark line just above the pupil.
        const h = wide ? .193 : .055;
        k.skin(white, cuts(k, [
          [-.318, .066, .008, .115, .132], [-.278, .031, .055, -.021, .164],
          [-.259, -.01, .083, -.109, .233],
          [-.224, -.024, .106, -.156, .254], [-.154, -.032, .107, -.186, .287],
          [-.054, -.022, .109, -.208, .311], [.038, -.011, .125, -.226, .331],
          [.117, .012, .119, -.209, .326], [.186, .037, .103, -.171, .329],
          [.236, .044, .089, -.097, .329], [.268, .041, .066, -.006, .317],
          [.285, .028, .041, .101, .299], [.287, -.012, .012, .218, .263],
        ]).map(([u, rise, thick, front, back]) => round(k.pick(12, 7, 4), (a, b) => {
          const w = s * b, t = (w + 1) / 2;
          const v = h + rise + (wide ? .686 : .94) * thick * (1 + a)
            + t * (wide ? -.207 : .032) - .626 * u * t + (wide ? .072 : .024) * Math.max(0, a) ** 2;
          return at(u - .083 * t * t, v, front + t * (back - front) + .017 * Math.max(0, a) ** 2);
        })));
        if (k.lod === 2) return;
        for (let i = 0; i < 2; i++) {
          plume(k, 0, .056 - .006 * i, 1, (t, across, lift) => {
            const u = -.212 + (.436 - .041 * i) * t;
            const v = h + (wide ? .109 : .147) + .067 * i + .021 * Math.sin(t * Math.PI) - .032 * t;
            const w = -.199 + .042 * i + (u > 0 ? 1.675 : 3.708) * u * u;
            return at(u + .057 * lift, v - s * across + .42 * lift, w - lift - s * .527 * across);
          });
        }
      });
    });
  });
}

// A ring in the local frame of the section being drawn.
function round(n: number, at: (u: number, v: number) => V) {
  return Array.from({ length: n }, (_, i) => {
    const a = 2 * Math.PI * i / n;
    return at(Math.cos(a), Math.sin(a));
  });
}

// Retain the first and last stations at every distance.
function cuts(k: BodyKit, rows: number[][], step = 2) {
  if (!k.lod) return rows;
  const stride = k.lod === 2 ? step + 1 : step;
  return rows.filter((_, i) => i === rows.length - 1 || !(i % stride));
}

function face(k: BodyKit) {
  // The cheek carries the width. Scoop out the socket above it, bring
  // the two sides back in at the throat and let the crown come after.
  const n = k.pick(28, 16, 8);
  k.skin(white, cuts(k, [
    [-.621, -.189, .081, .11], [-.581, -.249, .157, .218],
    [-.51, -.284, .227, .327], [-.421, -.307, .317, .457],
    [-.322, -.33, .362, .519], [-.219, -.349, .403, .559],
    [-.112, -.367, .442, .579], [.037, -.365, .492, .578],
    [.159, -.352, .533, .558], [.271, -.318, .554, .502],
    [.384, -.259, .548, .438], [.467, -.19, .505, .386],
    [.545, -.111, .447, .326], [.618, -.019, .381, .254],
    [.661, .062, .318, .151], [.682, .153, .235, .053],
  ]).map(([w, lo, hi, r]) => round(n, (u, v) => {
    const ridge = Math.exp(-26 * (w + .278) ** 2);
    const cheek = .129 * Math.exp(-12 * (v + .346) ** 2);
    const hollow = ridge * .221 * Math.exp(-7.3 * (v - .266) ** 2);
    const top = Math.max(0, v) * u * u * (.081 + ridge * (.377 + .123 * u));
    return p(u * r * (1 - hollow + cheek - .053 * v), (lo + hi + v * (hi - lo)) / 2 + top + .024 * u, w);
  })));
  // The saddle runs from the corners of the mouth to the eyes.
  k.skin(black, cuts(k, [
    [-.768, -.115, .081, .082], [-.713, -.137, .139, .15],
    [-.659, -.207, .163, .223], [-.599, -.235, .192, .314],
    [-.552, -.221, .192, .389], [-.489, -.188, .192, .462],
    [-.424, -.125, .154, .508], [-.309, -.043, .151, .418],
  ]).map(([w, lo, hi, r]) => round(k.pick(14, 9, 5), (u, v) =>
    p(r * u * (1 + .21 * v), (lo + hi + v * (hi - lo)) / 2 + .041 * u + .067 * u * u, w + .049 * u * u))));
  k.both(s => k.skin(black, cuts(k, [
    [-.69, -.121, .084, .142, .041], [-.641, -.163, .079, .156, .056],
    [-.613, -.172, .047, .191, .052], [-.573, -.171, .009, .238, .069],
    [-.528, -.173, -.028, .311, .096], [-.466, -.169, -.062, .383, .082],
    [-.396, -.124, -.044, .442, .067], [-.334, -.046, .036, .468, .042],
  ]).map(([w, lo, hi, x, r]) => round(k.pick(12, 8, 4), (u, v) =>
    p(s * (x - .426 * r * v) + r * u, (lo + hi + v * (hi - lo)) / 2 + s * .032, w)))));
  // The knob sags over the bill and creases across its narrow end.
  k.skin(black, cuts(k, [
    [-.851, .053, .058, .006], [-.846, .025, .088, .049], [-.826, -.011, .132, .097],
    [-.799, -.026, .162, .129], [-.773, -.035, .189, .147], [-.753, -.032, .194, .153], [-.736, -.023, .209, .158],
    [-.704, -.006, .244, .164], [-.679, .04, .258, .164],
    [-.639, .069, .246, .154], [-.618, .095, .22, .138],
    [-.601, .1, .207, .137], [-.582, .12, .216, .158],
    [-.523, .14, .218, .119], [-.48, .15, .2, .082],
  ]).map(([w, lo, hi, r]) => round(k.pick(18, 10, 6), (u, v) =>
    p(u * r * (1 - .384 * v - .08 * v * v), (lo + hi + (hi - lo) * v) / 2 + .103 * r * u * u + .049 * r * u,
      w + (hi - lo) * (.054 * u * u + .127 * v)))));
  if (k.lod < 2) k.both(s => {
    // Turn the cheek into four soft points behind the eye.
    for (let i = 0; i < 4; i++) {
      const f = i / 3, a = -.487 + .256 * f, tip = .38 + .251 * Math.sin(1.9 * f);
      plume(k, 1, .102 - .021 * f, .995, (t, across, lift) => {
        const z = a + t * (tip - a) + s * .318 * across;
        const y = -.191 + .33 * f + (.038 + .064 * f) * t + .084 * t ** 3 - s * across;
        const x = .612 - .826 * (z - .018) ** 2 - 1.045 * (y + .052 - .213 * z) ** 2
          - 3.742 * Math.max(0, -y - .096) ** 2;
        return p(s * (x + lift + .024 * Math.sin(Math.PI * t) - .126 * (1 - t) ** 3), y, z);
      });
    }
  });
  eyes(k, 'mask');
  // The only three feathers the wind couldn't flatten.
  for (let i = -1; i <= 1; i++) {
    if (k.lod === 2 && i < 0) continue;
    plume(k, 1, .082 - .015 * i, 1, (t, u, lift) => {
      const rise = (.335 - .068 * i * i - .02 * i) * (1 - (1 - t) ** 2);
      return p(i * (.062 + .27 * t) + .131 * t ** 3 - .058 * Math.sin(Math.PI * t) + u, .431 + rise - .58 * u * i + .246 * lift,
        -.124 + (.411 - .203 * i) * t * t - .082 * t - lift);
    });
  }
  beak(k);
}

export default {
  id: 'numbernine', name, frames: ['pogo'],
  line: 'It saw you looking at its children.', paint: ['#fff9ef', '#d7e2ed', '#ff7815'],
  horn: [[0, .106, 562, 97, .43, 'clack'], [.073, .127, 1260, 6180, .356, 'noise'],
    [.147, .722, 7790, 2430, .615, 'noise'], [.219, .583, 881, 486, .092, 'whine'], [.821, .317, 2400, 334, .41, 'noise']],
  draw(k) {
    breast(k); tail(k); k.both(s => wing(k, s)); neck(k);
  },
} satisfies Body;
