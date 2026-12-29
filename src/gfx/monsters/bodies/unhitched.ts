/** Half jeep, half caravan, half travelling detective agency. */
import type { Body, BodyKit, V, Pair, Sign } from '../body.ts';
import { gull } from '../gull.ts';
import { face } from '../body.ts';

const cream = 'primary', plum = 'secondary', orange = 'accent', bright = 'metal_bright', iron = 'metal_dark', seal = 'trim';
const name = 'JEEPERS SLEEPERS';
const linen = '#fff6d6', ink = '#492116', damson = '#591647';

function skirts(k: BodyKit) {
  k.both(s => {
    const count = k.pick(47, 29, 17), lip: V[] = [], strip: V[][] = [];
    for (let i = 0; i <= count; i++) {
      const z = i / count * 4.335 - 1.709, step = 3.9 / count;
      const low = Math.max(...[-step, 0, step].map(d => k.arch(z + d, 1.541))) + .041 + Math.max(0, z - 2.182) * .84;
      const y = 2.149 + z * .061, x = 1.081 * s;
      strip.push([[x - .066, low, z], [x + .066, low, z], [x + .066, y, z], [x - .066, y, z]]);
      lip.push([s * 1.15, low + .009, z]);
    }
    k.dark(.89, () => k.rail(cream, strip));
    if (k.lod !== 2) {
      k.path(bright, lip, .023, 5);
      k.box(plum, [s * 1.146, 1.919, .122], [.013, .251, 1.337], .005);
      for (let i = 0; i < k.pick(12, 6, 0); i++) k.box(iron, [s * 1.158, 1.919, -.481 + i * 1.21 / k.pick(11, 5, 1)], [.031, .19, .055]);
      if (!k.lod) for (let j = 0; j < 9; j++) k.box(seal, [s * 1.233, 1.686, -.562 + j * .145], [.112, .012, .068]);
    }
  });
}

// Frames are proud of the skin. The glass and the curtains sit behind the rubber.
function pane(k: BodyKit, p: V, yaw: number, width: number, blind = false, open = false) {
  const [x, y, z] = p, near = !k.lod, w = width / 2;
  k.rotate(p, [0, yaw, 0], () => {
    if (!open) {
      k.box(seal, p, [width + .076, .577, .066], near ? .03 : 0);
      k.box(yaw ? 'visor' : '#221632', [x, y, z + .034], [width, .499, .018]);
    }
    k.box('glass', [x, y, z + .064], [width, .481, .006]);
    if (yaw && width > 1.2) k.box(bright, [x + width * .144, y, z + .057], [.028, .506, .041]);
    if (k.lod === 2) return;
    for (const t of [-1, 1]) {
      if (!blind) {
        const pleats = near ? 6 : 2;
        k.drape([.239, -.047, -.239].map((dy, j) =>
          Array.from({ length: pleats + 1 }, (_, i): V =>
            [x + t * (w - .119) + (i / pleats - .5) * (j === 1 ? .119 : .226),
              y + dy, z + .056 - .008 * (i % 2)])), [.225, .478], orange, p => {
          for (const [u, v] of [[32, 18], [79, 41], [21, 69], [72, 91]]) daisy(p, u, v, 15, 2.12);
          p.box(plum, 0, 56, 100, 8);
        });
      }
      k.box(iron, [x + (w + .014) * t, y, z + .051], [.023, .518, .044]);
      k.box(t < 0 ? bright : iron, [x, y + .257 * t, z + .054], [width + .044, .027, .054]);
    }
    if (near) k.box(cream, [x, y - .298, z + .027], [width + .135, .027, .121]);
  });
}

// One cutter for the body transfers and the printed curtains. Petals overlap like heart-shaped jam biscuits.
function daisy(p: Sign, x: number, y: number, r: number, ratio: number, petal = linen) {
  for (let i = 0; i < 5; i++) {
    const t = i * 1.257 + x * .021;
    const u = x + r * ratio * .58 * Math.sin(t), v = y + r * .58 * Math.cos(t);
    p.disc(petal, u, v, r * ratio * .429, r * .429);
  }
  p.disc(plum, x, y, r * ratio * .399, r * .399);
  p.disc('#ffcb33', x, y, r * ratio * .296, r * .296);
}

function stripe(k: BodyKit, s: number) {
  const l = 4.29, h = .676;
  k.box(cream, [s * 1.123, 2.386, .456], [.055, h, l]);
  k.sign(face(s), [s * 1.154, 2.386, .456], [l, h], cream, p => {
    const edge: Pair[] = [];
    for (let i = 0; i <= 32; i++) {
      const f = i / 32, y = 50 + 43 * Math.cos(f * 9.425) ** 5 * (2 * f - 1) ** 4;
      edge.push([f * 100, y]);
    }
    p.line(orange, 99, ...edge);
    p.line('#ffca38', 91, ...edge);
    p.line(damson, 84, ...edge);
    for (const [u, v, r] of [[5.7, 58, 36], [11, 20, 16], [94.6, 38, 36], [89, 73, 19], [97, 86, 11]]) {
      daisy(p, u, v, r, h / l, r > 20 ? linen : orange);
    }
    p.name('unhitched', 12, 1, 76, 98);
  });
}

function side(k: BodyKit, s: number) {
  const near = !k.lod, far = k.lod === 2;
  const bay = (a: number, b: number, w: number, hole: number, door: boolean) => {
    const z = (a + b) * .5, l = b - a, x = s * 1.097;
    const open = s > 0 && a > 0 && !far;
    if (open) {
      k.box(cream, [x, 2.425, z], [.065, .661, l]);
      k.box(cream, [x, 3.338, z], [.065, .117, l]);
      k.both(f => {
        const length = l / 2 + f * (z - hole) - w / 2;
        k.box(cream, [x, 3.018, (f < 0 ? a : b) - f * length / 2], [.065, .534, length]);
      });
    } else k.box(cream, [x, door ? 3.043 : 2.746, z], [.065, door ? .704 : 1.299, l], near ? .018 : 0);
    const courses = k.pick(24, 10, 0);
    for (let j = 0; j < courses; j++) {
      const y = 2.14 + 1.209 * j / (courses - 1);
      if (y < 2.715) continue;
      k.both(f => {
        const span = l / 2 + f * (z - hole) - w / 2;
        if (span > .01) k.box(cream, [s * 1.13, y, (f < 0 ? a : b) - f * span / 2], [.017, .017, span]);
      });
    }
    pane(k, [s * 1.139, 3.04, hole], s * Math.PI / 2, w, door, open);
    if (door) {
      k.box(iron, [s * 1.14, 2.707, b - .097], [.053, .089, .156], .019);
      k.box(bright, [s * 1.18, 2.719, b - .108], [.049, .036, .151], .012);
      if (!far) for (const y of [2.823, 3.221]) k.box(bright, [s * 1.146, y, a], [.054, .109, .061]);
    }
  };
  const front = -1.689, back = 2.6;
  if (s > 0) {
    k.box('interior', [.777, 2.326, -1.228], [.566, .354, .884], near ? .029 : 0);
    k.box('wood', [.745, 2.475, -.817], [.51, .22, .144], near ? .028 : 0);
  }
  if (near) {
    k.box(seal, [s * .678, 2.505, -.743], [.269, .108, .023], .01);
    for (let i = -2; i <= 2; i++) k.box(iron, [s * .678, 2.505 + .019 * i, -.727], [.245, .009, .01]);
    k.box('visor', [s * 1.061, 3.04, -1.066], [.012, .488, 1.047]);
  }
  bay(front, -.427, 1.047, -1.066, false);
  bay(.48, back, 1.766, 1.532, false);
  k.box(seal, [s * 1.056, 2.735, .025], [.051, 1.264, .954]);
  const jamb: V = [s * 1.099, 2.74, -.408];
  k.rotate(jamb, [0, s < 0 ? -.258 : 0, 0], () => bay(-.41, .458, .419, .026, true));
  if (!far) {
    k.box(cream, [s * 1.151, 3.387, .031], [.136, .046, 1.044], near ? .016 : 0);
    k.box('lamp_indicator', [s * 1.203, 3.388, .03], [.049, .032, .257]);
  }
  stripe(k, s);
  k.box(iron, [s * 1.135, 2.045, .453], [.08, .034, 4.313]);
  if (!far) {
    k.dark(.57, () => k.box(cream, [s * 1.139, 2.01, .453], [.011, .014, 4.304]));
    if (near) for (let j = 0; j < 3; j++) k.dark(.6, () => k.box(cream, [s * 1.148, 1.9 - j * .057, 1.632], [.019, .014, 1.915]));
  }
}

function screen(k: BodyKit) {
  const near = !k.lod, pin: V = [0, 3.042, -1.747];
  k.rotate(pin, [.096, 0, 0], () => {
    k.box('glass', pin, [2.096, .881, .021]);
    for (const y of [2.612, 3.472]) k.box(seal, [0, y, -1.749], [2.193, .063, .067]);
    k.both(s => {
      if (k.lod !== 2) {
        k.box(plum, [s * .901, 2.686, -1.789], [.081, .184, .083]);
        k.tube(bright, [s * .786, 2.628, -1.835], [s * 1.042, 2.628, -1.835], .042, .042, 7);
        if (near) k.path(iron, [[s * .81, 2.657, -1.801], [s * .597, 2.701, -1.795], [s * .385, 2.699, -1.795]], .012, 5);
      }
      // The pleats hang inside the folding glass. Suction draws just the free hems in.
      const top: V = [s * .917, 3.428, -1.672];
      k.spring('net' + s, top, { outside: true, axis: [0, 0, -s], low: 0, limit: .486, horn: .959, duration: 1.19, hz: 5.1, damping: .39 }, () => {
        const n = k.pick(12, 6, 3);
        for (let j = 0; j < n; j++) {
          const f = (j + .5) / n, a = j % 2, z = -1.668 + .024 * a;
          const edge = (y: number, w: number): V[] => {
            const x = s * (1.006 - f * w), h = .536 * w / n;
            return [[x - h, y, z], [x + h, y, z], [x + h, y, z - .021], [x - h, y, z - .021]];
          };
          const bottom = 2.706 + .026 * Math.cos(j * 2.32);
          k.dark(a ? .65 : .99, () => k.rail(linen, [edge(bottom, .28), edge(2.921, .176), edge(3.434, .364)]));
          if (!k.lod) k.oval(linen, [s * (1.006 - f * .28), bottom, z - .01], [.021, .032, .012], 5, 2);
        }
        if (k.lod !== 2) k.box(plum, [s * .917, 2.919, -1.67], [.221, .051, .062], .011);
      });
      k.outside(() => {
        k.box(cream, [s * 1.065, 3.042, -1.747], [.112, .939, .1], .032);
        k.box(seal, [s * 1.008, 3.042, -1.761], [.042, .889, .043]);
        if (k.lod !== 2) {
          k.box(bright, [s * .667, 3.042, -1.775], [.024, .855, .028]);
          k.box(bright, [s * 1.06, 3.042, -1.801], [.023, .912, .024]);
        }
      });
    });
  });
}

// The rack leaves room for the old television aerial and the smoked bubble over the table.
function roof(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, pin: V = [.253, 3.552, 1.732];
  k.box(iron, pin, [.212, .064, .172]);
  k.spring('aerial', pin, { wind: .098, flutter: .051, force: [.08, .049, .273], hz: 3.5, limit: .211 }, () => {
    k.tube(bright, pin, [.253, 3.745, 1.732], .039, .022, 6);
    k.box(iron, [.253, 3.745, 1.732], [.036, .043, 1.371]);
    const n = k.pick(8, 6, 4);
    for (let j = 0; j < n; j++) {
      const f = j / (n - 1), z = 1.112 + f * 1.23;
      k.box(bright, [.253, 3.745, z], [.631 + f * .742, .033, .036]);
      if (near) k.both(s => k.box(seal, [.253 + s * (.311 + f * .373), 3.745, z], [.032, .041, .048]));
    }
  });
  k.box(seal, [-.098, 3.569, .428], [1.152, .068, .978], near ? .025 : 0);
  k.oval('visor', [-.098, 3.599, .428], [.557, .218, .466], k.pick(21, 10, 6), k.pick(8, 4, 3));
  if (near) k.oval('glass', [-.098, 3.603, .428], [.569, .227, .479], 21, 8);
  k.both(s => {
    k.box(bright, [s * .941, 3.637, -.242], [.044, .047, 2.624]);
    if (far) return;
    for (const z of [-1.386, -.37, .956]) k.box(iron, [s * .941, 3.595, z], [.114, .068, .111]);
    if (near) for (let j = 0; j < 3; j++) k.box(cream, [s * (.761 + .096 * j), 3.564, .481], [.042, .035, 3.727]);
  });
  for (const z of [-1.386, -.37, .956]) k.box(iron, [0, 3.63, z], [1.88, .044, .061]);
  const lamp: V = [.827, 3.784, -1.445];
  k.tube(iron, [.827, 3.604, -1.406], [.827, 3.691, -1.445], .108, .066, k.pick(14, 7, 4));
  k.spring('search', lamp, { axis: [0, 1, 0], limit: 2.06, horn: 2.03, hz: 3.5, delay: .28, duration: 1.65 }, () => {
    const [x, y, z] = lamp, n = k.pick(23, 11, 6);
    k.rotate(lamp, [.06, -.398, 0], () => {
      const lens = (m: string, a: number, b: number, r: number, h: number) =>
        k.tube(m, [x, y, z + a], [x, y, z + b], r, h, n);
      lens(orange, .237, .016, .07, .203);
      lens(bright, .02, -.058, .213, .211);
      lens('lamp_head', -.056, -.073, .185, .166);
      if (!far) {
        k.box(iron, [x, y - .147, z], [.444, .033, .059]);
        k.both(s => k.box(iron, [x + .209 * s, y - .077, z], [.032, .189, .05]));
      }
      if (near) {
        k.hoop(seal, 'z', [x, y, z - .059], .19, .012, 23);
        for (let i = -2; i <= 2; i++) k.box(iron, [x + i * .066, y, z - .081], [.009, .349 - .052 * Math.abs(i), .013]);
      }
    });
  });
  // The hoop pitches forward. Draw the string bag as rows of tapering mesh.
  const centre: V = [-.867, 3.765, -1.553];
  k.tube('wood', [-.942, 3.676, 1.059], [-.931, 3.935, -1.267], .029, .024, 6);
  if (!far) {
    k.box(iron, [-.94, 3.725, -.37], [.054, .173, .05]);
    k.box(orange, [-.935, 3.838, -.37], [.069, .068, .047]);
  }
  k.rotate(centre, [1.007, .186, 0], () => {
    k.hoop(orange, 'z', centre, .339, .023, k.pick(24, 12, 7));
    if (far) return;
    const ring = (t: number, r: number, d: number): V =>
      [centre[0] + r * Math.sin(t), centre[1] + r * Math.cos(t) + d * .681, centre[2] + d];
    const steps = near ? 12 : 5;
    for (let i = 0; i < steps; i++) {
      const t = 6.283 * i / steps;
      k.path(linen, [ring(t, .336, 0), ring(t + .25, .201, .206), ring(t, .012, .325)], .009, 4);
    }
    if (near) for (const d of [.107, .193, .254]) {
      k.path(linen, Array.from({ length: 13 }, (_, i) => ring(i * .524, .352 - d * .823, d)), .007, 4);
    }
  });
  gull(k, [-.107, 3.645, -.37], ([x, y, z]) => {
    const layers = k.pick(12, 8, 4);
    for (let i = 0; i < layers; i++) {
      const f = i / layers, dy = .258 / layers, filling = i % 2 && i !== layers - 1;
      const w = filling ? .146 : .13;
      k.rail(filling ? i % 4 === 1 ? '#759437' : '#b63425' : '#efb069', [0, dy].map(d => {
        const a = y - .209 + .258 * f + d;
        return [[x - w, a, z - .176], [x, a, z + .024], [x + w, a, z - .166]];
      }));
    }
  }, { scale: 1.057 });
}

// Two opposite pairs. The foot of each bag stays on the bunk as its hood sits up.
function bunks(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  // Keep both stacks behind the driver and the cupboard high over the end of the table.
  k.box('wood', [.522, 2.761, 1.355], [.048, 1.245, 2.39]);
  for (const z of [.145, 1.35]) k.box('wood', [.808, 2.758, z], [.535, 1.249, .036]);
  k.box('wood', [.795, 2.179, .445], [.562, .093, 4.201]);
  k.both(s => {
    const z = (d: number) => 1.35 + s * d;
    if (!far) {
      k.box('visor', [.557, 3.033, z(.603)], [.019, .634, 1.153]);
      k.tube(bright, [1.041, 2.203, z(1.164)], [1.041, 3.36, z(1.164)], .026, .026, 6);
    }
    for (let shelf = 0; shelf < 2; shelf++) {
      const i = shelf * 2 + (s + 1) / 2, y = 2.276 + shelf * .551, a = [.211, .236, .191, .198][i];
      const bag = ['#c90544', '#376761', '#296db1', '#f69818'][i], x = .792;
      k.box(linen, [x, y - .03, z(.59)], [.495, .061, 1.126], near ? .022 : 0);
      if (!far) k.box('wood', [x, y - .082, z(.59)], [.559, .043, 1.153]);
      if (!far) k.box(linen, [x, y + .034, z(.199)], [.421, .082, .303], near ? .036 : 0);
      k.box(bag, [x, y + .097, z(.699)], [.417, .182, .435], near ? .071 : 0);
      if (near) for (const j of [.58, .702, .826]) {
        k.dark(.62, () => k.box(bag, [x, y + .099, z(j)], [.42, .184, .013], .005));
      }
      k.spring('bunk' + i, [x, y + .093, z(.518)],
        { axis: [s, 0, 0], delay: .403 + i * .112, duration: 1.203, horn: .824, low: 0, limit: .76, hz: 5 }, () => {
          k.box(bag, [x, y + .111, z(.334)], [.426, a, .451], near ? .093 : 0);
          if (far) return;
          k.oval(bag, [x, y + .141, z(.211)], [.212, .15, .172], near ? 12 : 6, near ? 6 : 3);
          k.box(linen, [x, y + .119, z(.329)], [.437, a + .006, .041], near ? .017 : 0);
          if (near) k.tube(bright, [1.009, y + .155, z(.314)], [1.014, y + .08, z(.27)], .011, .016, 5);
        });
      for (const f of [-1, 1]) {
        const u = x + f * .103, h = y + .092 + (f < 0 ? .063 : 0), toe = 1.047 - f * .057;
        k.path(linen, [[u, y + .098, z(.885)], [u, h, z(toe)], [u, h + .111, z(toe + .022)]], .046, k.pick(9, 5, 4));
        if (far) continue;
        k.oval(bag, [u, h + .118, z(toe + .023)], [.047, .048, .051], near ? 8 : 5, near ? 4 : 2);
        if (near) for (const dy of [.015, .053]) k.tube(bag, [u, h + dy, z(toe + .006)], [u, h + dy + .018, z(toe + .012)], .049, .049, 7);
      }
    }
  });
}

// No fifth bunk. A rose-print sheet in the dinette has helped itself to a cup.
function tea(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, red = '#b63425', green = '#376761', gold = '#efb069', lilac = '#c097ec';
  k.reveal('wall', () => {
    k.box('wood', [.522, 2.421, -.74], [.048, .565, 1.808]);
    k.box('glass', [.522, 3.024, -.74], [.009, .669, 1.799]);
    k.box('wood', [.801, 2.409, -1.646], [.535, .552, .035]);
    k.box('wood', [.669, 2.277, -.744], [.291, .213, 1.794]);
    const n = k.pick(14, 6, 4);
    const cup = (x: number, y: number, z: number) => {
      k.tube(linen, [x, y, z], [x, y + .15, z], .078, .108, n);
      if (far) return;
      k.tube(ink, [x, y + .149, z], [x, y + .153, z], .095, .095, n);
      k.tube(green, [x, y + .097, z], [x, y + .115, z], .101, .105, n);
      k.hoop(linen, 'x', [x, y + .082, z + .11], .051, .013, near ? 11 : 6);
    };
    k.both(s => {
      const z = -.741 + s * .642, a = z + s * .132;
      k.box('wood', [.794, 2.261, z], [.465, .132, .419]);
      k.box(red, [.794, 2.396, z], [.503, .217, .463], near ? .042 : 0);
      k.box(red, [.792, 2.689, a], [.502, .481, .183], near ? .04 : 0);
      if (far) return;
      for (const [h, w, y, c] of [[.155, .399, 2.395, z], [.417, .148, 2.699, a]]) {
        k.sign('right', [1.047, y, c], [w, h], red, pen => {
          for (const u of [13, 66]) {
            pen.box(green, u, 0, 19, 100); pen.box(green, 0, u, 100, 19);
            pen.box(gold, u + 7, 0, 4, 100); pen.box(gold, 0, u + 7, 100, 4);
          }
        });
      }
    });
    if (!far) {
      k.box('wood', [.694, 3.283, -1.007], [.339, .162, 1.224], near ? .017 : 0);
      for (const z of [-1.276, -.701]) {
        k.box(gold, [.872, 3.28, z], [.019, .142, .547]);
        k.box(iron, [.899, 3.249, z], [.041, .023, .087]);
      }
    }
    k.tube(iron, [.866, 2.206, -.741], [.866, 2.658, -.741], .054, .039, 6);
    k.box('wood', [.807, 2.636, -.741], [.554, .073, .785], near ? .031 : 0);
    k.box(linen, [.807, 2.681, -.741], [.572, .036, .802], near ? .013 : 0);
    cup(.936, 2.731, -.969);
    const dish = (m: string, z: number, y: number, h: number, r: number) =>
      k.tube(m, [.936, y, z], [.936, y + h, z], r, r, n);
    dish(linen, -.969, 2.699, .033, .14);
    dish(green, -.589, 2.698, .022, .177); dish(gold, -.589, 2.719, .157, .149);
    dish(red, -.589, 2.779, .028, .151); dish(linen, -.589, 2.876, .022, .152);
    if (near) for (let i = 0; i < 7; i++) {
      const t = 2 * Math.PI * i / 7;
      k.oval(red, [.936 + .104 * Math.sin(t), 2.91, -.589 + .104 * Math.cos(t)], [.025, .025, .025], 6);
    }
    const rows: V[][] = [], count = k.pick(14, 6, 3);
    for (const [y, w, depth] of [[3.252, .119, .137], [3.161, .191, .201], [2.975, .213, .207], [2.746, .237, .241], [2.499, .311, .275]]) {
      rows.push(Array.from({ length: count + 1 }, (_, i): V => {
        const f = 2 * i / count - 1, pleat = .021 * Math.cos(f * 12);
        return [.776 + depth * (1 - f * f) + pleat, y - .042 * f * f + pleat, -.166 - f * w];
      }));
    }
    k.oval(lilac, [.772, 3.024, -.15], [.176, .244, .196], k.pick(10, 6, 4), k.pick(6, 3, 2));
    k.drape(rows, [.574, .774], lilac, p => {
      for (let i = 0; i < 15; i++) {
        const x = 17 + i % 3 * 31 + (i % 2 ? 5 : -4), y = 9 + 19 * Math.floor(i / 3) + 5 * Math.sin(3 * i);
        p.fill('#376761', [x, y], [x - 13, y + 3], [x - 8, y + 7], [x, y + 4], [x + 6, y + 8], [x + 10, y + 6]);
        p.disc('#c90544', x, y, 7, 5);
        p.line('#ffb9b8', 1.2, [x, y], [x - 3, y], [x, y - 3], [x + 4, y], [x, y + 3], [x - 4, y + 2]);
      }
    });
    k.tube(lilac, [.928, 2.872, -.124], [1.019, 2.978, -.327], .091, .064, n);
    cup(1.012, 2.959, -.402);
  });
}

function flex(k: BodyKit) {
  const lead = '#ff5207', root: V = [-.483, 2.273, 2.722];
  k.box(iron, [-.483, 2.296, 2.63], [.198, .147, .149], .018);
  k.tube(seal, [-.483, 2.285, 2.634], root, .085, .072);
  k.cable('lead', [root, [-.478, 2.255, 2.83], [-.306, 1.923, 2.951], [-.199, 1.575, 2.902],
      [-.22, .924, 2.901], [-.148, .371, 3.04], [-.046, .13, 3.161], [.038, .099, 3.225]], .033, lead, ([x, y, z]) => {
    k.tube(seal, [x, y, z], [x, y, z + .135], .054, .092, 8);
    k.tube(lead, [x, y, z + .111], [x, y, z + .166], .093, .094, 8);
    if (k.lod !== 2) for (const a of [0, 2.1, 4.2]) {
      const p = x + .046 * Math.sin(a), q = y + .046 * Math.cos(a);
      k.tube(bright, [p, q, z + .161], [p, q, z + .207], .012, .012, 5);
    }
  });
}

// A pair of eyes rises behind the dark window. Stay between the curtains and the glass as the body leans.
function peep(k: BodyKit) {
  const n = k.pick(18, 8, 5);
  k.box(plum, [0, 2.623, 2.748], [.514, .315, .03]);
  k.spring('peep', [0, 2.636, 2.742], { delay: .122, duration: 1.563, hop: [0, .402, -.0246] }, () => {
    k.both(s => {
      const x = s * .125;
      k.oval(linen, [x, 2.636, 2.74], [.119, .137, .004], n, k.pick(8, 4, 2));
      k.oval(seal, [x - .047, 2.67, 2.745], [.044, .079, .003], n, k.pick(5, 3, 2));
      if (!k.lod) k.oval(linen, [x - .033, 2.704, 2.749], [.011, .018, .001], 5, 2);
    });
  });
}

function rear(k: BodyKit) {
  const near = !k.lod;
  pane(k, [0, 3.034, 2.69], 0, 1.801);
  peep(k); spare(k);
  k.box(iron, [0, 1.886, 2.622], [2.094, .148, .111], .021);
  k.box(cream, [0, 1.995, 2.607], [2.212, .235, .102], .024);
  if (k.lod !== 2) k.both(s => {
    const x = s * .894;
    k.box(seal, [x, 1.931, 2.668], [.271, .122, .059], .012);
    k.box('#c33723', [x, 1.932, 2.702], [.223, .081, .023], .008);
    if (near) {
      k.path(bright, [[x, 1.956, 2.555], [s * .689, 1.806, 2.481], [s * .474, 1.787, 2.222]], .026);
      k.bolt([x, 1.873, 2.674], [0, 0, 1], .023);
    }
  });
  k.box(plum, [0, 2.36, 2.694], [2.148, .312, .023]);
  k.box(orange, [0, 2.593, 2.694], [2.148, .091, .023]);
  k.box(bright, [0, 2.14, 2.721], [2.229, .092, .139], .034);
  k.both(s => {
    const x = s * .932;
    k.box(iron, [x, 2.391, 2.734], [.256, .455, .097], .026);
    for (const [j, m] of ['lamp_reverse', 'lamp_tail', 'lamp_brake', 'lamp_indicator'].entries()) {
      k.box(m, [x, 2.238 + j * .1, 2.786], [.215, .088, .047]);
    }
    if (!near) return;
    const hook: V[] = [[x, 2.676, 2.683], [x, 2.676, 2.763], [.721 * s, 2.676, 2.763], [.721 * s, 2.676, 2.683]];
    k.path(cream, hook, .028, 6);
    for (let j = 0; j < 5; j++) k.box(bright, [s * .635, 2.281 + .042 * j, 2.72], [.217, .018, .053]);
    k.box('lamp_indicator', [x, 3.403, 2.675], [.173, .059, .042], .015);
  });
  if (near) for (let i = 0; i < 6; i++) k.box(cream, [0, 2.15 + .107 * i, 2.684], [2.14, .017, .018]);
}

// The frame brings the clocks. The caravan brings the walnut veneer.
function dash(k: BodyKit) {
  k.box('interior', [-.283, 2.326, -1.481], [1.557, .354, 1.384], .055);
  if (k.lod === 2) return;
  k.box('wood', [-.256, 2.475, -.817], [1.498, .22, .144], .028);
}

function shell(k: BodyKit) {
  k.box(iron, [0, 2.107, .215], [2.214, .094, 4.86], .04);
  dash(k);
  k.loft(cream, [
    [-1.755, 3.376, 3.438, 1.084, .029], [-1.628, 3.366, 3.523, 1.128, .072],
    [-1.34, 3.356, 3.565, 1.139, .083], [2.367, 3.356, 3.565, 1.139, .08],
    [2.61, 3.355, 3.51, 1.121, .062], [2.693, 3.347, 3.403, 1.064, .025],
  ]);
  k.box(cream, [0, 2.747, 2.625], [2.232, 1.316, .119], .044);
  k.both(s => {
    const x = s * 1.096;
    k.number(face(s), [s * 1.139, 2.503, -1.926], .392);
    k.box(bright, [s * 1.145, 1.645, .052], [.329, .077, 1.483], .027);
    k.path(bright, [[s * 1.126, 2.691, -1.797], [s * 1.134, 3.391, -1.714], [s * 1.145, 3.45, -1.635],
      [s * 1.145, 3.453, 2.426], [s * 1.119, 3.385, 2.637], [s * 1.115, 2.12, 2.666]], .021, k.pick(7, 5, 4));
    if (s > 0) k.spring('wall', [x, 2.735, .475], { lose: 9, toss: [4.12, 2.4, 1.94], float: true,
      off: [[0, .16, 217, 77, .31, 'thump'], [.091, .25, 2061, 1944, .29, 'ring']] }, () => side(k, s));
    else side(k, s);
  });
  bunks(k); tea(k);
  rear(k);
  screen(k);
  roof(k);
}

// The three mouths of the supercharger poke through the hinged bonnet.
function blower(k: BodyKit) {
  const n = k.pick(22, 11, 7), near = !k.lod, far = k.lod === 2;
  k.box(bright, [0, 2.443, -2.664], [.935, .197, .647], .054);
  k.loft(bright, [[-3.042, 2.47, 2.684, .501, .096], [-2.8, 2.472, 2.68, .484, .103], [-2.31, 2.426, 2.661, .361, .082]]);
  for (let i = -1; i <= 1; i++) {
    const x = i * .306;
    k.tube(seal, [x, 2.58, -3.041], [x, 2.58, -3.077], .09, .094, n);
    if (near) k.hoop(bright, 'z', [x, 2.58, -3.079], .099, .014, 16);
    k.box(orange, [x, 2.579, -3.084], [.176, .031, .01]);
  }
}

// The fuel can and the shovel each have their own wing.
function tools(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, green = '#376761';
  k.box(green, [-1.177, 2.463, -2.401], [.252, .436, .353], near ? .044 : 0);
  k.box(iron, [-1.177, 2.256, -2.401], [.294, .055, .401]);
  k.path(green, [[-1.177, 2.653, -2.446], [-1.177, 2.747, -2.432], [-1.177, 2.747, -2.28], [-1.177, 2.662, -2.249]], .025, 5);
  k.tube(iron, [-1.177, 2.666, -2.497], [-1.177, 2.709, -2.513], .056, .056, 7);
  if (!far) {
    k.both(s => {
      k.path(green, [[-1.301, 2.311, -2.4 + .118 * s], [-1.311, 2.463, -2.4], [-1.301, 2.598, -2.4 - .118 * s]], .014, 5);
      k.box(seal, [-1.177, 2.453, -2.401 + s * .177], [.275, .068, .017]);
    });
    if (near) {
      k.box(seal, [-1.177, 2.453, -2.401], [.272, .053, .349]);
      k.box(iron, [-1.326, 2.451, -2.398], [.023, .074, .089], .009);
    }
  }
  const x = 1.384;
  k.tube('wood', [x, 2.191, -2.162], [x, 2.151, -2.882], .021, .024, 6);
  k.rail(bright, [[-3.154, .078, .016], [-3.095, .122, .014], [-2.848, .107, -.019]].map(([z, w, d]) =>
    [[x + d, 2.152 - w, z], [x + d + .023, 2.152 - w, z], [x + d + .023, 2.152 + w, z], [x + d, 2.152 + w, z]]));
  if (far) return;
  k.tube(iron, [x + .019, 2.152, -3.046], [x, 2.161, -2.746], .008, .031, 6);
  k.path(iron, [[x, 2.125, -2.021], [x, 2.191, -2.178], [x, 2.253, -2.023]], .016, 6);
  k.tube('wood', [x, 2.109, -2.024], [x, 2.274, -2.024], .023, .023, 6);
  for (const z of [-2.236, -2.742]) k.box(iron, [1.374, 2.176, z], [.089, .102, .047]);
}

// A canvas-covered spare, just big enough for one transfer.
function spare(k: BodyKit) {
  const n = k.pick(25, 13, 7);
  k.tube(seal, [0, 2.451, 2.731], [0, 2.451, 2.9], .319, .333, n);
  k.tube(orange, [0, 2.451, 2.891], [0, 2.451, 2.944], .327, .309, n);
  k.sign('back', [0, 2.451, 2.95], [.434, .434], orange, p => daisy(p, 50, 50, 48, 1));
  if (k.lod) return;
  k.hoop(plum, 'z', [0, 2.451, 2.944], .287, .02, 24);
  for (let i = 0; i < 21; i++) k.rotate([0, 2.451, 2.817], [0, 0, i * 6.283 / 21], () =>
    k.box(iron, [0, 2.78, 2.816], [.064, .032, .128]));
}

// Flat wings straddle the bonnet. The horizontal louvres come from a caravan fridge.
function bonnet(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(22, 12, 7);
  k.box(plum, [0, 2.106, -2.579], [1.791, .541, 1.148], .049);
  k.box(plum, [0, 1.836, -2.95], [1.759, .183, .404], .026);
  k.box(orange, [0, 2.38, -2.569], [1.827, .093, 1.209], .032);
  k.box(plum, [0, 2.268, -1.932], [2.237, .54, .474], .033);
  k.box(orange, [0, 2.545, -1.931], [2.213, .077, .466], .028);
  blower(k); tools(k);
  k.grille([0, 2.056, -3.164], [1.004, .45], 5);
  k.box(iron, [0, 1.74, -3.225], [2.597, .178, .186], .021);
  k.both(s => {
    const x = s * .698;
    k.box(plum, [s * 1.159, 2.076, -1.975], [.363, .224, .186], near ? .042 : 0);
    k.box(orange, [s * 1.118, 2.185, -2.522], [.501, .109, 1.314], .026);
    if (!far) k.sign('top', [s * 1.122, 2.245, -2.883], [.434, .434], orange, p => daisy(p, 50, 50, 48, 1));
    k.box(plum, [s * 1.121, 2.074, -3.117], [.453, .211, .101], .018);
    k.box('lamp_indicator', [s * 1.116, 2.074, -3.176], [.239, .081, .032]);
    k.tube(seal, [x, 2.107, -3.132], [x, 2.107, -3.195], .192, .19, n);
    if (!far) k.tube(bright, [x, 2.107, -3.19], [x, 2.107, -3.236], .176, .151, n);
    k.tube('lamp_head', [x, 2.107, -3.19], [x, 2.107, -3.249], .142, .135, n);
    if (far) return;
    for (const z of [-2.863, -2.286]) {
      k.box(iron, [s * .91, 2.323, z], [.058, .156, .042]);
      k.box(bright, [s * .921, 2.387, z], [.048, .029, .111]);
    }
    k.box(bright, [s * 1.281, 1.74, -3.225], [.057, .191, .204], .022);
    k.box(iron, [s * .548, 1.759, -3.025], [.116, .133, .539]);
    k.path(orange, [[s * .549, 1.81, -3.292], [s * .549, 1.792, -3.394], [s * .549, 1.689, -3.399],
      [s * .549, 1.656, -3.36], [s * .549, 1.682, -3.311]], .036, near ? 8 : 5);
  });
}

export default {
  id: 'unhitched', name, frames: ['stilts'],
  line: 'The booking was for four.',
  paint: ['#ffebbb', '#632054', '#ff691d'],
  horn: [[0, .196, 248, 77, .64, 'horn'], [0, .135, 462, 102, .35, 'noise'], [.15, .226, 271, 1267, .22, 'whine'],
    [.326, .087, 1843, 214, .55, 'clack'], [.334, .251, 512, 96, .32, 'ring'],
    [.525, .094, 188, 468, .31, 'whine'], [.637, .097, 190, 536, .29, 'whine'],
    [.749, .099, 215, 565, .27, 'whine'], [.861, .094, 208, 631, .28, 'whine'],
    [1.065, .183, 2118, 1997, .38, 'ring'], [1.117, .151, 2530, 2431, .34, 'ring'], [1.18, .245, 1773, 1674, .26, 'ring'],
    [1.714, .09, 367, 106, .18, 'clack']],
  draw(k) {
    k.box(iron, [0, k.floor + .048, .11], [1.572, .096, 2.114], .026);
    skirts(k);
    k.rotate([0, k.floor, 0], [-.061, 0, 0], () => shell(k));
    bonnet(k); flex(k);
  },
} satisfies Body;
