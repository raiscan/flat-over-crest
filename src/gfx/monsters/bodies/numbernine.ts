/** A swan a moment before it goes for you. */
import type { Body, BodyKit, V } from '../body.ts';
import { gull } from '../gull.ts';

const name = 'HISSY FIT';
const white = 'primary', blue = 'secondary', orange = 'accent', black = '#141720';
const x = 1.055, y = 3.122, z = -2.145;
const p = (u: number, v: number, w: number): V => [x + u, y + v, z + w];

function tween(rows: number[][], at: number, point: (row: number[]) => V): V {
  const i = Math.floor(at), t = at - i, a = point(rows[i]), b = point(rows[i + 1]);
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
}

function breast(k: BodyKit) {
  // Walk from the sharp entry of the keel, through the shoulders, to
  // the flat under the tail. The deep part fits between the front tyres.
  const bow = [
    // z, half beam, chine, crown, keel, fall at the sides
    [-3.295, .011, 1.792, 1.864, 1.699, 0],
    [-3.269, .182, 1.831, 2.059, 1.497, 0],
    [-3.202, .36, 1.889, 2.208, 1.33, .041],
    [-3.104, .553, 1.939, 2.342, 1.236, .086],
    [-2.992, .738, 1.994, 2.424, 1.183, .125],
    [-2.859, .914, 2.057, 2.462, 1.161, .176],
    [-2.718, 1.048, 2.125, 2.482, 1.154, .157],
    [-2.519, 1.186, 2.19, 2.493, 1.186, .155],
    [-2.319, 1.293, 2.224, 2.518, 1.238, .167],
    [-2.119, 1.357, 2.256, 2.532, 1.311, .187],
    [-1.897, 1.398, 2.277, 2.548, 1.392, .201],
    [-1.621, 1.392, 2.289, 2.549, 1.488, .222],
    [-1.335, 1.328, 2.291, 2.482, 1.657, .266],
    [-1.101, 1.239, 2.224, 2.393, 1.841, .239],
    [-.892, 1.186, 2.135, 2.266, 2.04, .095],
  ];
  const deck = [
    [-.634, 1.158, 2.115, 2.198], [.464, 1.168, 2.153, 2.227],
    [.684, 1.172, 2.324, 2.512], [.976, 1.21, 2.512, 2.886],
    [1.42, 1.224, 2.589, 3.071], [1.839, 1.175, 2.601, 3.109],
    [2.218, 1.086, 2.613, 3.054], [2.58, .928, 2.537, 2.907],
    [2.726, .746, 2.464, 2.791], [2.781, .568, 2.379, 2.656],
    [2.791, .32, 2.342, 2.513],
  ];
  const rows = [...bow.filter((_, i) => !k.lod || i % 2 === 0 || i >= 7 && i <= 11),
    deck[0], ...cuts(k, deck.slice(1))];
  function surface([z, w, chine, crown, keel, fall]: number[], u: number, v: number): V {
    const x = w * u;
    const swell = Math.exp(-2.41 * (z + 1.68) ** 2 - 6.04 * (Math.abs(x) - .966) ** 2);
    const keelLine = Math.exp(-10.7 * Math.abs(x) - 2.51 * (z + 2.897) ** 2);
    if (v >= 0) {
      const top = chine + (crown - chine) * v + (x < 0 ? .286 : .484) * v * swell;
      return [x, top + .05 * v * keelLine, z - .036 * keelLine];
    }
    const depth = Math.min(1, -1.64 * v);
    const bottom = keel === undefined ? 2.04 + (chine - 2.04) * (1 - depth) ** 2
      : chine + v * fall - (chine - fall - keel) * (-v) ** (1 + 23 * Math.min(1, w / 1.36) ** 6);
    return [x, bottom, z - .036 * keelLine];
  }
  k.skin(white, rows.map(row => round(k.pick(32, 20, 12), (u, v) => surface(row, u, v))));
  k.both(s => {
    if (k.lod < 2) {
      // Short feathers over the lamps, longer ones sweeping back and
      // over the joint where the shoulder and the moving neck meet.
      for (let j = 0; j < 3; j++) {
        const count = (k.lod ? 3 : 4) + j;
        for (let i = 0; i < count; i++) {
          const f = i / (count - 1), a = Math.sin(2.413 * i + 2.11 * j);
          const width = (.106 + .032 * j + .008 * a) * (k.lod ? 1.26 : 1);
          plume(k, -1, width, .931 + .06 * f + .032 * a, (t, u, h) => {
            const at = 3.153 + 2.281 * j + 1.078 * f + t * (3.728 + .525 * j + .316 * a);
            const angle = -.137 + 1.17 * f + .24 * (1 - t) + .102 * a;
            const turn = angle - s * u / (.367 + .764 * f);
            const r = h - .056 * (1 - t) ** 2 + .084 * t;
            const v = Math.sin(turn), c = s * Math.cos(turn);
            return tween(bow, at, row => {
              const [x, y, z] = surface(row, c, v);
              return [x + r * c, y + r * v, z - .426 * r];
            });
          });
        }
      }
      for (let i = 0; i < 4; i++) {
        const f = i / 3;
        plume(k, -1, .083 + .019 * f, .957 + .021 * i, (t, u, h) => {
          const angle = .48 + .912 * f - (.421 + .161 * f) * t - s * u / (.396 + .427 * f);
          const at = 1.54 + (4.067 + 1.31 * f) * t + .382 * Math.sin(i * 2.468);
          const lift = h + .061 * t - .023 - .093 * (1 - t) ** 2;
          return tween(bow, at, row => {
            const [x, y, z] = surface(row, s * Math.cos(angle), Math.sin(angle));
            return [x + s * lift, y + .611 * lift, z - lift - .053 * t];
          });
        });
      }
    }
    // Taper each headlight towards the wing and tilt it back into the breast.
    function lamp(mat: string, rows: number[][]) {
      k.skin(mat, rows.map(([d, w, h]) => round(k.pick(16, 10, 6), (u, v) => {
        const a = s * u;
        return [s * (.746 + w * a - .517 * d), 1.977 + h * v * (1 - .394 * a) + .406 * w * a,
          -3.017 + d + w * a * (.754 + .374 * a) + .026 * v * v];
      })));
    }
    lamp(black, [[-.022, .208, .099], [.002, .223, .119], [.084, .168, .103]]);
    lamp('lamp_head', [[-.045, .151, .054], [-.038, .177, .081], [-.015, .191, .091]]);
    const stops = k.pick(16, 10, 5);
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
type FeatherSize = -1 | 0 | 1 | 2 | 3;
const splits: Record<number, number> = { 5: -1, 7: 1, 9: -1 };
function plume(k: BodyKit, size: FeatherSize, width: number, shade: number, at: Plume) {
  const primary = size === 3, flat = k.lod === 2 && !primary;
  const shaft = !k.lod && size > 1;
  const rows = size < 0 ? k.pick(4, 3, 2) : k.pick([6, 8, 10, 13][size], [3, 4, 5, 6][size], 3);
  const cols = size < 0 ? k.pick(2, 1, 1) : k.pick(size > 1 ? 4 : 3, primary ? 4 : 2, primary ? 2 : 1);
  const quill: V[] = [];
  k.dark(shade, () => {
    const mesh: V[][] = [];
    for (let j = 0; j <= rows; j++) {
      // Three extra pairs of rows let the split follow the barbs
      // towards the shaft without a hard fold across the whole vane.
      const a = j / rows, slit = !k.lod && primary ? splits[j] : 0;
      for (let f = slit ? -1 : 0; f <= (slit ? 1 : 0); f++) {
        const t = size < 0 ? a * (1.77 - .77 * a) : .5 - .5 * Math.cos(Math.PI * (a + .006 * f));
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
      if (!k.lod && size > 0 && width > .16) for (let i = 0; i < 21; i++) {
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
        const arch = Math.max(0, crown - .451);
        const x = 1.502 - .068 * (run - .214) ** 2 - .631 * Math.max(0, -.424 - run) ** 2
          - .291 * crown ** 2 - .155 * Math.max(0, crown) ** 3 + .515 * arch ** 2;
        const tuck = inside ? -.097 + .028 * f : .124 * (1 - t) ** 2 + .072 * f;
        return [s * (x + depth + turn * (lift - tuck)), y, run];
      });
    }
  }
  function cover() {
    // The feathers turn round the leading edge, then lengthen as they
    // sweep over one another. Only their ends describe the top of the sail.
    plumeRow(2, 9, f => [-1.063 + 2.104 * f, 2.378 + .377 * f],
      f => [-.896 + 3.454 * f ** 1.08, 3.031 + .812 * Math.sin(Math.PI * f ** .695) ** 1.496 + .1 * f + .023 * f ** 4], .269, -.087, .998);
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
    plumeRow(-1, 7, f => [-1.017 + 2.217 * f, 1.924 + .157 * f],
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
  const at: V = [.784, 3.071, 2.49], n = k.pick(18, 11, 6);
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
  // Two outlines of the same S. The shorter curve on the inside of
  // the bend keeps its shape even where the throat doubles back.
  const spine = [
    // centre, half width, front y/z, nape y/z
    [.852, .394, 2.221, -2.395, 2.132, -1.035],
    [.862, .457, 2.429, -2.369, 2.184, -1.011],
    [.879, .465, 2.552, -2.27, 2.247, -1.005],
    [.892, .456, 2.658, -2.147, 2.324, -.981],
    [.899, .438, 2.769, -2.014, 2.413, -.942],
    [.903, .409, 2.864, -1.859, 2.505, -.893],
    [.896, .381, 2.954, -1.683, 2.578, -.831],
    [.865, .351, 3.029, -1.502, 2.659, -.743],
    [.827, .329, 3.102, -1.314, 2.762, -.645],
    [.781, .308, 3.169, -1.156, 2.88, -.544],
    [.728, .284, 3.243, -1.025, 3.008, -.455],
    [.681, .266, 3.303, -.952, 3.159, -.392],
    [.638, .245, 3.354, -.929, 3.327, -.363],
    [.613, .229, 3.391, -.943, 3.493, -.379],
    [.601, .218, 3.413, -.98, 3.631, -.446],
    [.612, .212, 3.422, -1.028, 3.736, -.561],
    [.635, .203, 3.426, -1.089, 3.796, -.712],
    [.672, .194, 3.421, -1.164, 3.811, -.889],
    [.719, .189, 3.407, -1.249, 3.791, -1.072],
    [.789, .181, 3.363, -1.376, 3.752, -1.268],
    [.868, .182, 3.288, -1.537, 3.682, -1.449],
    [.956, .192, 3.177, -1.709, 3.57, -1.647],
    [1.019, .209, 3.054, -1.902, 3.427, -1.866],
    [1.062, .194, 2.978, -2.008, 3.267, -2.082],
  ];
  function throat() {
    k.skin(white, cuts(k, spine).map(([x, w, y, z, n, b]) => round(k.pick(22, 12, 6), (u, v) => {
      const f = .5 + .5 * v;
      const tendon = .073 * Math.cos(7 * v - .61) * w;
      return [x + (w + tendon) * u, n + f * (y - n), b + f * (z - b)];
    })));
    // The throat feathers radiate down and back into the breast.
    if (k.lod < 2) k.both(s => {
      const count = k.pick(6, 4, 0);
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1);
        plume(k, -1, .096 + .038 * f, 1 - .04 * f, (t, u, h) => {
          const a = .567 + 1.086 * f + .718 * t - s * u * 2.203;
          return tween(spine, 6.774 + f * 2.53 - (4.531 + .421 * Math.sin(2.483 * i)) * t, ([x, w, y, z, n, b]) => {
            const r = .5 + .5 * Math.cos(a);
            return [x + s * (w + h + .053 * t - .025) * Math.sin(a),
              n + (y - n) * r, b + (z - b) * r];
          });
        });
      }
    });
    // Three staggered ranks. Lift each tip away from the curve of
    // the neck and rake it towards the shoulder.
    if (k.lod === 2) return;
    for (let j = -1; j <= 1; j++) {
      const count = k.pick(j ? 9 : 11, j ? 5 : 7, 0);
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1), shift = Math.sin(2.72 * i + j);
        const w = (.084 + .063 * f + .009 * shift) * (k.lod ? 1.29 : 1);
        plume(k, -1, w, .96 + .04 * shift, (t, u, h) => {
          const at = (j ? 20.73 : 21.12) - f * 12.74 - t * (3.216 + .247 * shift);
          const a = u / (.183 + .168 * f) + j * (.58 + .303 * t) + .084 * shift;
          const lift = h + t * t * (j ? .034 : .093 + .036 * shift) - .017 * (1 - t);
          return tween(spine, at, ([x, w, y, z, n, b]) => {
            const d = (y - n) ** 2 + (z - b) ** 2;
            const r = .5 - (.5 + lift / Math.sqrt(d)) * Math.cos(a);
            return [x + (w + lift) * Math.sin(a), n + (y - n) * r, b + (z - b) * r];
          });
        });
      }
    }
  }
  // The head rides on the stretching neck. Cancel pitch before steering
  // so that even at the top of a wheelie both eyes hold their level.
  const glance = (time: number) => {
    const t = (time % 10.8 - 6.2) / 2.4;
    return t > 0 && t < 1 ? -(Math.sin(Math.PI * t) ** 2) : 0;
  };
  k.spring('stretch', [.796, 2.49, -.823], {
    axis: [0, 1, 0], hop: [.059, .079, -.243], limit: .001, low: -.463, hz: 2.63, damping: .844,
    move: m => .461 * glance(m.time),
  }, throat);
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
