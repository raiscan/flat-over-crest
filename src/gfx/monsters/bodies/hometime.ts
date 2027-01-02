/** Going home. The straps go round the load. The rug just keeps it warm. */
import { type Body, type BodyKit, type V, face } from '../body.ts';
import { gull } from '../gull.ts';
import { tau } from '../kit.ts';

const orange = 'primary', cream = 'secondary', blue = 'accent', steel = 'metal_dark', wear = 'metal_bright', black = 'trim';
const amber = '#f7ad23', pale = '#fff8dc';

function beacon(k: BodyKit, s: number) {
  const x = s * .886, y = 3.755, z = -.637, n = k.pick(16, 10, 6), p: V = [x, y, z];
  k.tube(black, [x, 3.581, z], [x, 3.649, z], .179, .169, n);
  if (k.lod !== 2) {
    k.tube(wear, [x, 3.633, z], [x, 3.661, z], .177, .177, n);
    k.tube('glass', [x, 3.644, z], [x, 3.87, z], .173, .169, n);
    k.tube(amber, [x, 3.861, z], [x, 3.878, z], .165, .132, n);
  }
  k.spring('beacon' + s, p, { axis: [0, 1, 0], motor: 4.1 * s }, () => {
    k.tube(amber, [x, 3.648, z], [x, 3.868, z], .112, .102, n);
    k.tube('#ff7319', p, [x, y, z + .102], .071, .098, n);
    k.tube('#ffe597', p, [x, y, z - .132], .084, .061, n);
  });
}

function scraper(k: BodyKit) {
  k.box(black, [0, 2.139, -2.794], [1.151, .601, .119], .049);
  const far = k.lod === 2, near = !k.lod, n = k.pick(6, 5, 3);
  for (let j = 0; j < n; j++) {
    const y = 1.942 + j * .384 / (n - 1);
    k.box(steel, [0, y, -2.891], [.948, .055, .117], near ? .01 : 0);
    if (!far) k.box(wear, [0, y + .012, -2.954], [.945, .012, .019]);
  }
  k.both(s => {
    const x = s * .488;
    k.box(steel, [x, 2.096, -2.879], [.086, .534, .184], near ? .022 : 0);
    if (!far) {
      k.path(steel, [[x, 2.271, -2.888], [x, 2.402, -2.871], [x * .963, 2.458, -2.85],
        [x * .842, 2.472, -2.851], [x * .786, 2.432, -2.86], [x * .823, 2.397, -2.873]], .037, near ? 8 : 5, .025);
      k.tube(wear, [x, 1.919, -2.977], [x, 2.382, -2.977], .01, .01, 4);
    }
    if (near) {
      for (let j = 0; j < 5; j++) k.box(steel, [s * (.044 + j * .083), 2.143, -2.868], [.012, .578, .024]);
      for (let i = 0; i < 25; i++) {
        const y = 1.906 + i * .019;
        k.tube(i % 3 ? '#a66538' : '#ebbd74', [s * .562, y, -2.879], [s * .618, y + .011 * Math.cos(i), -2.946 - .012 * Math.sin(i)], .014, .009, 4);
      }
      k.bolt([x, 1.914, -2.985], [0, 0, -1], .026);
    }
  });
}

function door(k: BodyKit, s: number) {
  const near = !k.lod, far = k.lod === 2, side = face(s), x = 1.214 * s;
  k.number(side, [x, 2.191, -.66], .495);
  if (far) return;
  // Five to a gate. Four in the last one.
  k.sign(side, [x, 2.191, -.101], [.529, .311], '#243743', pen => {
    for (let i = 0; i < 114; i++) {
      const bay = Math.floor(i / 5), j = i % 5, u = 3 + (bay % 8) * 12, v = 8 + Math.floor(bay / 8) * 31;
      if (j === 4) pen.line('#ff994f', 1.28, [u, v + 16], [u + 9, v + 2]);
      else pen.line(pale, 1.38, [u + 1 + 2.3 * j, v + Math.sin(i)], [u + 2.3 * j, v + 19 + Math.cos(i)]);
    }
  });
  for (const z of [-1, .291]) k.box(steel, [x, 2.183, z], [.014, .57, .014]);
  for (const y of [2.083, 2.372]) k.box(wear, [s * 1.224, y, -.998], [.031, .06, .092], near ? .009 : 0);
  k.box(black, [s * 1.218, 2.541, .119], [.018, .056, .232]);
  k.box(wear, [s * 1.246, 2.553, .119], [.043, .027, .203], near ? .007 : 0);
  k.box(black, [s * 1.155, 2.639, -.575], [.079, .042, 1.808]);
  if (near) {
    for (let j = 0; j < 7; j++) k.tube(black, [s * 1.14, 2.64, -.918 + j * .17], [s * 1.102, 3.437, -.918 + j * .17], .008, .008, 4);
    for (let j = 0; j < 3; j++) k.box(black, [s * (1.13 - j * .01), 2.847 + j * .193, -.355], [.016, .017, 1.287]);
  }
  for (const y of [2.69, 3.271]) k.tube(steel, [s * 1.133, y, -1.488], [s * 1.477, 2.857 + .52 * (y - 2.69), -1.404], .022, .018, 6);
  k.box(steel, [s * 1.472, 3.006, -1.405], [.233, .419, .082], near ? .03 : 0);
  k.box('mirror', [s * 1.472, 3.006, -1.359], [.202, .376, .019], near ? .007 : 0);
}

function ironwork(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.both(s => {
    const x = s * .992, p = (y: number, z: number): V => [x, y, z];
    k.box(cream, p(2.016, -2.804), [.494, .337, .093], near ? .04 : 0);
    k.box(black, p(2.021, -2.849), [.432, .249, .059], near ? .028 : 0);
    const n = k.pick(18, 11, 6);
    for (const j of [-1, 1]) {
      const u = x + j * .102;
      if (!far) k.tube(wear, [u, 2.026, -2.867], [u, 2.026, -2.899], .102, .101, n);
      k.headlamp([u, 2.026, -2.935], .095, .044, n);
    }
    k.box(steel, p(2.121, 2.821), [.478, .257, .072], near ? .023 : 0);
    k.box('lamp_tail', p(2.075, 2.863), [.236, .079, .042]);
    k.box('lamp_brake', p(2.171, 2.863), [.236, .069, .042]);
    if (far) return;
    k.box('lamp_indicator', [s * 1.169, 2.121, 2.862], [.086, .159, .031]);
    k.box('lamp_reverse', [s * .819, 2.121, 2.862], [.078, .159, .031]);
    k.box('lamp_indicator', [s * 1.229, 2.124, -2.848], [.062, .089, .026]);
    k.box(wear, [s * .57, 2.67, -1.616], [.759, .027, .03]);
    k.tube(black, [s * .84, 2.649, -1.61], [s * .468, 2.72, -1.583], .013, .012, 5);
    k.tube(black, [s * .18, 2.764, -1.572], [s * .894, 2.686, -1.59], .015, .015, 5);
    k.tube(cream, [s * .552, 2.493, -2.674], [s * .729, 2.607, -1.613], .024, .027, 6);
    k.path(cream, [[s * 1.402, 2.13, -2.588], [s * 1.433, 2.097, -1.827], [s * 1.379, 1.998, -1.268],
      [s * 1.3, 1.668, -.889]], .028, near ? 7 : 4);
    k.box(wear, [s * .788, 1.747, -2.922], [1.004, .034, .021]);
    k.box(steel, [s * .709, 1.772, -2.926], [.166, .294, .113], near ? .035 : 0);
    if (near) {
      k.hoop(wear, 'x', [s * .709, 1.694, -3.019], .104, .027, 13);
      for (let j = 0; j < 5; j++) k.bolt([s * (.085 + j * .283), 1.69, -2.917], [0, 0, -1], .016);
      for (let j = 0; j < 8; j++) {
        const t = j * .14, u = s * (.873 + .024 * Math.sin(j * 6));
        k.box(j % 3 ? wear : steel, [u + .32 * s * Math.cos(j * 4), 1.82 - .095 * t, -2.921], [.026 + .031 * t, .011, .006]);
      }
    }
  });
  scraper(k);
  if (!far) {
    for (let j = -2; j <= 2; j++)
      k.tube(cream, [j * .278, 3.596, -1.44], [j * .278, 3.61, .231], .025, .025, 5);
    // Mud on the hatch above the scraper. One small boot and one very large one.
    const lid: V = [0, 2.586, -2.175];
    k.rotate(lid, [-.117, 0, 0], () => {
      k.box(orange, [0, 2.577, -2.175], [.951, .015, .888], near ? .005 : 0);
      k.sign('top', lid, [.92, .861], orange, pen => {
        pen.line(cream, 1.1, [1, 1], [99, 1], [99, 99], [1, 99], [1, 1]);
        for (let b = 0; b < 2; b++) {
          const size = b ? .7 : 1, x = b ? 69 : 32, y = b ? 14 : 21;
          const ink = '#844530';
          for (let i = 0; i < 6; i++) {
            const w = size * (i === 0 ? 8 : i === 5 ? 10 : 14);
            const u = x + (i - 3) * (b ? -1 : 1), v = y + size * i * 6;
            pen.line(ink, 4 * size, [u - w, v], [u, v + 3 * size], [u + w, v]);
          }
          pen.box(ink, x - 7 * size, y + 42 * size, 19 * size, 12 * size);
          for (let j = 0; j < 15; j++) pen.disc(ink, x + 18 * Math.sin(j * 13), y + j * 3.7, .52 + .38 * Math.sin(j));
        }
      });
    });
  }
}

function cab(k: BodyKit) {
  k.deck(orange, 2.43, false);
  k.loft(orange, [
    [-2.784, 1.882, 2.451, .599, .104], [-2.675, 1.872, 2.519, .706, .144],
    [-1.69, 1.883, 2.635, .854, .109], [-1.518, 1.994, 2.641, .954, .09],
  ]);
  k.box(orange, [0, 2.29, -1.496], [2.331, .702, .272], .082);
  k.box(orange, [0, 2.255, .411], [2.32, .78, .141], .057);
  k.box(cream, [0, 3.078, .415], [2.255, .922, .103], .042);
  k.loft(cream, [
    [-1.678, 3.443, 3.524, 1.023, .032], [-1.558, 3.421, 3.596, 1.17, .073],
    [.335, 3.41, 3.612, 1.17, .075], [.535, 3.422, 3.545, 1.053, .045],
  ]);
  k.loft(orange, [[-1.98, 3.348, 3.402, 1.128, .022], [-1.53, 3.444, 3.507, 1.218, .02]]);
  const glass: V = [0, 3.045, -1.501];
  k.rotate(glass, [.195, 0, 0], () => k.box('glass', glass, [2.182, .854, .018]));
  k.both(s => {
    k.box(orange, [s * 1.105, 2.222, -.541], [.212, .69, 1.991], .06);
    k.box(cream, [s * 1.102, 2.56, -.544], [.22, .171, 2.092], .038);
    k.tube(cream, [s * 1.123, 2.58, -1.577], [s * 1.091, 3.48, -1.415], .089, .078, 8);
    k.tube(cream, [s * 1.12, 2.6, .339], [s * 1.077, 3.484, .339], .106, .106, 8);
    k.loft(orange, [
      [-2.805, 1.788, 2.222, .303, .104, s * .991], [-2.681, 1.815, 2.347, .397, .143, s * 1.003],
      [-1.815, 1.897, 2.423, .414, .128, s * 1.017], [-1.265, 1.83, 2.226, .364, .092, s * 1.012],
      [-.852, 1.438, 1.848, .221, .075, s * 1.05],
    ]);
    door(k, s);
    beacon(k, s);
    k.box(cream, [s * 1.107, 3.003, -1.046], [.117, .912, .092], .018);
  });
  k.box(steel, [0, 1.744, -2.835], [2.716, .221, .165], .048);
  ironwork(k);
}

// Equal lengths along a catenary. Each oval turns through the one before it.
function chain(k: BodyKit, centre: V, links: number, sag?: number) {
  const [x, y, z] = centre, step = .132, half = links * step * .5, a = sag ?? 1, base = Math.hypot(half, a);
  function along(t: number): V {
    return sag ? [x, y + Math.hypot(t, a) - base, z + a * Math.asinh(t / a)] : [x, y - t - half, z];
  }
  if (k.lod === 2) {
    k.path(steel, [-1, -.5, 0, .5, 1].map(t => along(half * t)), .046, 4);
    return;
  }
  const n = k.pick(12, 8, 0);
  for (let i = 0; i < links; i++) {
    const t = (i + .5) * step - half, d = Math.hypot(t, a), c = sag ? a / d : 0, s = sag ? t / d : -1;
    const p = along(t), roll = .39 + i * tau / 4;
    const ring: V[] = [];
    for (let j = 0; j <= n; j++) {
      const f = tau * j / n, u = .085 * Math.cos(f), v = .056 * Math.sin(f), q = v * Math.cos(roll);
      ring.push([p[0] + v * Math.sin(roll), p[1] + u * s + q * c, p[2] + u * c - q * s]);
    }
    k.dark(.52 + .15 * Math.sin(i * 8), () => k.path(wear, ring, .019, k.pick(6, 4, 4)));
  }
}

function hook(k: BodyKit, pin: V) {
  const z = pin[2], far = k.lod === 2, n = k.pick(14, 9, 6);
  const bow = -.218, tip: V = [.487, 1.992, z];
  k.spring('hook', pin, {
    axis: [0, 0, 1], force: [-.41, .045, -.082], horn: .268, hz: .76, damping: .212, limit: .357,
    stop: [[0, .113, 1270, 681, .21, 'ring'], [.021, .076, 903, 266, .18, 'clack']],
  }, () => {
    chain(k, pin, 8);
    k.tube(steel, [0, 2.642, z], [0, 2.721, z], .122, .133, n);
    k.tube(orange, [0, 2.512, z], [0, 2.651, z], .182, .155, n);
    k.rotate(pin, [0, bow, 0], () => {
      // Each section follows the bend of the forging. Full in the heel, drawn out at the point.
      const line = [[0, 2.551, .112], [0, 2.336, .136], [-.108, 2.195, .154], [-.314, 2.03, .163], [-.428, 1.81, .17],
        [-.426, 1.601, .17], [-.302, 1.393, .161], [-.119, 1.302, .153], [.104, 1.295, .142],
        [.311, 1.386, .126], [.454, 1.581, .103], [.498, 1.796, .077], [tip[0], tip[1], .036]];
      const cut = far ? [[1, 0], [0, .83], [-1, 0], [0, -.83]] :
        [[1, .36], [.77, .65], [.39, .785], [.26, .812], [-.26, .812], [-.39, .785], [-.78, .65], [-1, .36],
          [-1, -.36], [-.76, -.65], [.76, -.65], [1, -.36]];
      const lip: V[] = [];
      k.dark(.61, () => k.rail(wear, line.map(([x, y, r], i) => {
        const prev = line[Math.max(0, i - 1)], next = line[Math.min(i + 1, line.length - 1)];
        const t = Math.atan2(next[1] - prev[1], next[0] - prev[0]), u = Math.sin(t) * r, v = Math.cos(t) * r;
        lip.push([x - u * .93, y + v * .93, z + r * .43]);
        return cut.map(([a, b]): V => [x - a * u, y + a * v, z + b * r]);
      })));
      if (!far) {
        k.path(wear, lip, .022, 5, .01);
        k.tube(steel, [0, 2.463, z], [0, 2.522, z], .149, .159, n);
        k.bolt([0, 2.394, z + .094], [0, 0, 1], .038);
      }
    });
  });
  k.rotate(pin, [0, bow, 0], () => k.rotate(tip, [0, -1.324, 0], () => gull(k, tip, ([x, y, p]) => {
    // A traffic cone small enough to carry home.
    k.box(black, [x, y - .11, p], [.124, .019, .124]);
    k.tube('#ff5615', [x, y - .1, p], [x, y + .009, p], .058, .01, 7);
    if (!far) k.tube(pale, [x, y - .053, p], [x, y - .027, p], .04, .029, 7);
  }, { parent: 'hook' })));
}

function bed(k: BodyKit) {
  const far = k.lod === 2;
  k.box(steel, [0, 2.179, 1.609], [2.642, .297, 2.411], !k.lod ? .044 : 0);
  k.box('rim', [0, 2.341, 1.67], [2.563, .026, 2.266]);
  if (!far) for (let i = -7; i <= 7; i++)
    k.box(steel, [i * .166, 2.353, 1.706], [.029, .014, 2.151]);
  k.both(s => {
    const x = s * 1.321;
    k.box(orange, [s * 1.316, 2.211, 1.49], [.132, .575, 2.635], !k.lod ? .043 : 0);
    k.name(face(s), [s * 1.386, 2.212, 1.49], [2.516, .486], 'hometime', '#213442');
    k.box(wear, [x, 2.501, 1.493], [.127, .029, 2.539]);
    if (far) return;
    k.box(steel, [x, 1.941, 1.49], [.135, .043, 2.54]);
    for (let j = 0; j < 2; j++) {
      const z = .929 + 1.647 * j, p: V = [s * 1.224, 2.393, z];
      k.strap([s * .49, 2.604, z + (j ? -.092 : .118)], p, .031, '#b96a40');
      k.box(steel, p, [.107, .079, .12]);
      if (!k.lod) {
        k.hoop(wear, 'z', [s * 1.185, 2.426, z], .059, .014, 11);
        k.bolt([s * 1.246, 2.434, z], [0, 1, 0], .019);
      }
    }
    if (!k.lod) for (let j = 0; j < 4; j++) {
      const z = .353 + j * .758;
      k.box(steel, [x, 1.926, z], [.172, .079, .126], .012);
      k.box(amber, [s * 1.41, 1.929, z], [.019, .052, .088]);
    }
  });
}

function recovery(k: BodyKit) {
  bed(k);
  k.both(s => {
    k.tube(orange, [s * 1.086, 2.245, .615], [s * .13, 3.706, .631], .123, .092, 8);
    k.tube(steel, [s * .672, 2.372, .521], [s * .121, 3.62, 1.383], .063, .039, 7);
    k.tube(steel, [s * .098, 3.884, .683], [s * .051, 3.897, 3.086], .019, .019, 6);
  });
  k.loft(orange, [[.506, 3.255, 3.749, .221, .049], [.974, 3.396, 3.749, .196, .046], [3.119, 3.669, 3.823, .102, .031]]);
  const pin: V = [0, 3.742, 3.196], far = k.lod === 2;
  k.both(s => {
    k.box(orange, [s * .132, 3.741, 3.016], [.057, .232, .349], .024);
    if (!far) {
      k.tube(wear, [s * .185, 3.742, 3.07], [s * .21, 3.742, 3.07], .099, .092, 10);
      k.tube(steel, [s * .212, 3.742, 3.07], [s * .225, 3.742, 3.07], .051, .051, 6);
      k.tube(cream, [s * 1.033, 2.31, .61], [s * .702, 2.829, .617], .137, .127, 8);
      k.tube(wear, [s * .672, 2.372, .521], [s * .331, 3.143, 1.055], .075, .067, 8);
      k.tube(wear, [s * .197, 3.557, .978], [s * .134, 3.71, 2.686], .026, .026, 5);
    }
  });
  k.tube(steel, [-.183, 3.742, 3.07], [.183, 3.742, 3.07], .155, .155, k.pick(18, 10, 7));
  k.tube(steel, [-.152, 3.755, .672], [.152, 3.755, .672], .145, .145, k.pick(16, 10, 6));
  hook(k, pin);
  chain(k, [-1.417, 1.842, 0], 13, .834);
}

function teddy(k: BodyKit, i: number) {
  const z = -.246 + i * .406, near = !k.lod, far = k.lod === 2, n = k.pick(10, 6, 4);
  const head: V = [1.14, 1.668 - (i === 1 ? .022 : 0), z];
  const plush = (p: V, size: V) => k.dark([.67, 1, .39][i], () => k.oval('fur', p, size, near && size[1] < .12 ? 7 : n));
  k.rotate(head, [i === 1 ? -.223 : .089, .074 * (i - 1), 0], () => {
    const [x, y] = head;
    plush(head, [.142, .159, .165]);
    k.both(s => {
      const u = z + s * .126;
      plush([x, y + .118, u], [.052, .063, .063]);
      if (near) k.oval('#ebbd74', [x + .037, y + .118, u], [.022, .04, .038], 7);
      if (i === 1 && near) k.path(black, [[1.27, y + .044, z + .043 * s], [1.271, y + .032, z + .067 * s],
        [1.26, y + .047, z + .089 * s]], .008, 4);
      else k.oval(black, [1.268, y + .031, z + .066 * s], [.018, .021, .02], near ? 7 : 4);
    });
    k.oval('#ebbd74', [1.26, y - .039, z], [.047, .063, .081], n);
    k.oval(black, [1.304, y - .018, z], [.018, .022, .035], near ? 8 : 4);
    if (near) {
      k.tube(black, [1.308, y - .025, z], [1.307, y - .062, z], .004, .004, 4);
      k.path(black, [[1.301, y - .05, z - .034], [1.307, y - .062, z], [1.301, y - .05, z + .034]], .004, 4);
    }
  });
  plush([1.129, 1.408, z], [.146, .166, .132]);
  k.both(s => {
    plush([1.217, 1.279, z + s * .091], [.101, .081, .079]);
    if (!far) plush([1.147, 1.431, z + s * .127], [.073, .107, .057]);
    if (near) k.oval('#ebbd74', [1.305, 1.276, z + s * .091], [.016, .049, .046], 7);
  });
  // The diagonal, lap strap and buckle run in front of the tummy.
  k.path('harness', [[1.018, 1.548, z - .159], [1.222, 1.527, z - .126], [1.279, 1.442, z - .049], [1.278, 1.351, z + .051], [1.21, 1.254, z + .172]], .025, 5);
  if (!far) {
    k.box('harness', [1.272, 1.348, z], [.032, .049, .303]);
    k.box(wear, [1.294, 1.352, z + .056], [.025, .068, .059]);
  }
}

function locker(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.box(black, [.857, 1.532, 0], [.213, .753, 1.647]);
  k.both(s => {
    const x = s * 1.318;
    k.box(steel, [x, 1.118, .02], [.31, .084, 1.695], near ? .022 : 0);
    k.box(wear, [x, 1.123, .02], [.326, .043, 1.636]);
    k.box(orange, [1.029, 1.535 + .388 * s, 0], [.632, .083, 1.705], near ? .022 : 0);
    k.box(orange, [1.029, 1.534, s * .821], [.632, .776, .061]);
    if (near) for (let j = -11; j <= 11; j++)
      k.box(steel, [s * 1.406, 1.155, .022 + j * .071], [.092, .023, .023]);
  });
  k.box(orange, [-1.018, 1.536, 0], [.615, .82, 1.667], near ? .052 : 0);
  k.box(steel, [-1.334, 1.526, 0], [.036, .666, 1.533], near ? .016 : 0);
  k.box(blue, [-1.356, 1.526, 0], [.017, .617, 1.479]);
  if (!far) {
    k.both(s => {
      k.tube(steel, [-1.297, 1.827, s * .751], [-1.452, 1.827, s * .751], .043, .045, 6);
      k.bolt([-1.455, 1.827, s * .751], [-1, 0, 0], .052);
      k.box(wear, [-1.388, 1.277, s * .502], [.045, .148, .128], near ? .014 : 0);
    });
    for (let i = -5; i <= 5; i++) k.box(steel, [-1.369, 1.583, i * .113], [.017, .401, .027]);
  }
  const p: V = [1.357, 1.539, 0];
  k.spring('locker', p, {
    lose: 10, limit: .001, toss: [3.18, .742, .36],
    off: [[0, .128, 1030, 218, .46, 'clack'], [.061, .32, 1320, 1298, .24, 'ring']],
  }, () => {
    k.box(orange, p, [.059, .749, 1.638], near ? .026 : 0);
    k.sign('right', [1.39, 1.467, 0], [1.572, .343], orange, pen => {
      for (let j = -3; j <= 3; j++) {
        const x = 50 + j * 14, dx = Math.sign(j) * 10;
        pen.fill('#754631', [x - 4.4, 8], [x + 4.4, 8], [x + 4.4 - dx, 92], [x - 4.4 - dx, 92]);
        pen.fill(cream, [x - 4, 10], [x + 4, 10], [x + 4 - dx, 90], [x - 4 - dx, 90]);
      }
    });
    k.box(steel, [1.393, 1.766, 0], [.025, .14, .336], near ? .012 : 0);
    k.box(wear, [1.414, 1.776, 0], [.032, .039, .236], near ? .011 : 0);
    if (!far) k.both(s => {
      k.box(wear, [1.397, 1.767, s * .714], [.024, .181, .082]);
      k.tube(steel, [1.394, 1.197, s * .559 - .112], [1.394, 1.197, s * .559 + .112], .026, .026, 6);
    });
  });
  k.reveal('locker', () => {
    for (let i = 0; i < 3; i++) teddy(k, i);
    const flask = (mat: string, bottom: number, top: number, r: number) =>
      k.tube(mat, [1.161, bottom, -.611], [1.161, top, -.611], r, r, k.pick(12, 7, 5));
    flask('harness', 1.184, 1.642, .119);
    flask(wear, 1.174, 1.232, .122);
    flask(wear, 1.621, 1.704, .112);
    flask(cream, 1.69, 1.818, .114);
    if (!far) {
      for (let i = 0; i < 3; i++) flask(pale, 1.387 + .036 * i, 1.406 + .036 * i, .122);
      k.path(wear, [[1.196, 1.562, -.71], [1.196, 1.562, -.765], [1.196, 1.339, -.765], [1.196, 1.339, -.71]], .015, 5);
    }
  });
}

function littleWheel(k: BodyKit, s: number, axle: number) {
  const x = s * .905, y = 3.007, z = 1.166 + axle * 1.223, hub: V = [x, y, z];
  const key = (s < 0 ? 'left' : 'right') + axle, far = k.lod === 2, near = !k.lod;
  k.tube(black, [0, y - .115, z], [s * .727, y, z], .058, .048, 5);
  k.spring(key, hub, { axis: [0, 1, 0], rear: .218, limit: .244, hz: 2.28, damping: .51 }, () => {
    k.tube('matt', [s * .684, y, z], hub, .072, .089, 5);
  });
  k.spring('wheel' + key, hub, { parent: key, motor: 1.013 + .174 * axle + s * .041 }, () => {
    if (far) {
      k.tube('tyre', [x - .213, y, z], [x + .213, y, z], .382, .382, 9);
      k.tube(black, hub, [x + s * .232, y, z], .164, .166, 6);
      return;
    }
    k.lathe('tyre', hub, [[-.218, .154], [-.224, .299], [-.174, .369], [.174, .369], [.224, .299], [.218, .154]], k.pick(19, 11, 8), [.154, .382]);
    k.tube(black, [x - .2, y, z], [x + .2, y, z], .162, .162, 9);
    k.dark(.64, () => {
      for (let i = 0; i < 5; i++) k.rotate(hub, [i * tau / 5, 0, 0], () => {
        k.box('matt', [x + s * .199, y + .085, z], [.035, .156, .037]);
      });
      k.tube('matt', [x + s * .205, y, z], [x + s * .247, y, z], .078, .06, 7);
    });
    const bars = near ? 12 : 8;
    for (let j = 0; j < bars; j++) k.rotate(hub, [j * tau / bars, 0, 0], () => {
      if (near) k.both(t => {
        const p: V = [x + t * .103, y + .371, z];
        k.rotate(p, [0, t * .43, 0], () => k.box('tyre', p, [.22, .051, .063]));
      });
      else k.box('tyre', [x, y + .37, z], [.368, .049, .061]);
    });
  });
}

function blanket(k: BodyKit) {
  // One check, gathered to pass between the wheels, with the ends hanging down.
  const rows: V[][] = [], n = k.pick(16, 9, 4);
  const cuts = k.lod === 2 ? [0, .333, .5, .69, .83, .928, 1] : [0, .163, .331, .446, .5, .617, .69, .773, .856, .928, 1];
  if (!k.lod) for (const i of [10, 9, 8, 7, 6, 2, 1]) cuts.splice(i, 0, .5 * (cuts[i - 1] + cuts[i]));
  const m = cuts.length - 1;
  for (let j = 0; j <= n; j++) {
    const f = 2 * j / n - 1, row: V[] = [];
    for (let i = -m; i <= m; i++) {
      const a = cuts[Math.abs(i)], t = Math.sign(i) * a, r = Math.max(0, Math.min(1, (a - .329) / .17));
      const w = Math.sin(13 * f + 3 * t) + .55 * Math.sin(18 * t - 7 * f);
      const u = Math.max(0, (a - .691) / .309), end = Math.max(0, Math.abs(f) - .86);
      const x = Math.min(.483, a * 1.46) + .046 * r + .608 * Math.max(0, Math.min(1, (a - .5) / .19)) - .074 * u ** 2;
      const spread = .947 - .831 * r + .606 * Math.max(0, (u - .46) / .54) ** 2;
      row.push([Math.sign(t) * x + .017 * w, 3.141 - .103 * a - .615 * u - 1.62 * end * (1 - r) + .024 * w,
        1.777 + f * spread + .015 * Math.sin(13 * a) + .009 * w]);
    }
    rows.push(row);
  }
  k.drape(rows, [.962, .575], blue, pen => {
    const dark = '#20404e', wool = '#f5eac6', red = '#d45939';
    for (let i = 0; i < 6; i++) {
      const x = i * 18 + 2;
      pen.box(dark, x, 0, 4.6, 100);
      pen.box(wool, x + 6, 0, .73, 100);
      pen.box(red, x + 12, 0, 1.22, 100);
    }
    for (let i = 0; i < 5; i++) {
      const y = i * 23 + 1;
      pen.box(dark, 0, y, 100, 5);
      pen.box(wool, 0, y + 5, 100, 1.32);
      pen.box(red, 0, y + 12, 100, 1.93);
      for (let j = 0; j < 6; j++) pen.box('#142734', j * 18 + 2, y, 4.6, 5);
    }
    for (const x of [.45, 99.55]) {
      pen.box(wool, x - 1, 0, 2, 100);
      for (let j = 0; j < 18; j++) pen.line(dark, .44, [x - .36, 5.6 * j], [x + .36, 5.6 * j + 3]);
    }
  }, .016);
}

function sleeper(k: BodyKit) {
  // The glass, bumpers, wheels and spikes are all black. There is no badge.
  // From afar the cloth has a straight edge at each end. Keep the glass under it.
  const far = k.lod === 2, low = far ? .071 : 0;
  k.dark(.32, () => {
    k.loft('matt', [[.827, 2.71, 2.953 - low, .473, .041], [.959, 2.593, 2.986 - low, .561, .062],
      [2.598, 2.587, 2.979 - low, .562, .049], [2.746, 2.659, 2.894 - low, .476, .051]], 1);
    k.loft('matt', [[1.224, 2.627, 2.776, .511], [1.384, 2.343, 2.765, .477],
      [2.102, 2.343, 2.76, .471], [2.31, 2.603, 2.757, .501]], 1);
  });
  k.box(black, [0, 2.368, 1.757], [1.039, .092, .835], .028);
  // The arrows on the folded edge of its roof point the wrong way.
  const hem = (y: number): V[] => [-.453, .453].map(x => [x, y, 2.111 + .8 * (y - 2.343)]);
  k.drape([hem(2.583), hem(2.416)], [.906, .219], '#12151a', pen => {
    for (const x of [14, 86]) {
      pen.box(amber, x - 2.7, 9, 5.4, 42);
      pen.fill(amber, [x - 9, 48], [x, 93], [x + 9, 48]);
    }
  });
  k.box(black, [0, 2.816, 2.719], [1.204, .136, .16], .047);
  k.both(s => {
    for (const i of [0, 1]) littleWheel(k, s, i);
    if (!far) {
      k.box(black, [s * .492, 2.506, 1.739], [.048, .191, .684], .019);
      k.tube(black, [s * .389, 2.667, 2.65], [s * .439, 2.409, 2.819], .104, .01, 7);
    }
    for (let j = 0; j < k.pick(4, 3, 2); j++) {
      const x = s * (.133 + j * .132);
      k.tube('tyre', [x, 2.801, 2.771], [x * 1.194, 2.671 + j * .024, 2.896 + .041 * j], .069, .011, k.pick(8, 5, 4));
    }
  });
  blanket(k);
}

export default {
  id: 'hometime', name: 'Home Time', frames: ['stilts'],
  line: 'All 114 champions said they had meant to do that.',
  paint: ['#f55114', '#ffefc4', '#297f88'],
  horn: [
    [0, .153, 866, 862, .56, 'sine'], [.006, .143, 1732, 1724, .106, 'sine'],
    [.283, .153, 866, 862, .56, 'sine'], [.289, .143, 1732, 1724, .106, 'sine'],
    [.566, .177, 866, 859, .55, 'sine'], [.572, .168, 1732, 1718, .1, 'sine'],
  ],
  draw(k) {
    cab(k);
    recovery(k);
    sleeper(k);
    locker(k);
  },
} satisfies Body;
