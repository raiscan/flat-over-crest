/** One long S. The breast is beside the driver, the head comes back over the bow. */
import type { Body, BodyKit, V } from '../body.ts';
import { face } from '../body.ts';
import { gull } from '../gull.ts';

const name = 'HISSY FIT';
const shell = 'primary', water = 'secondary', seat = 'accent', bill = '#ff700d', black = 'trim', chrome = 'metal_bright';
const cream = '#fff8dc', ink = '#073a40';

function swan(k: BodyKit) {
  const neck: V[] = [];
  const n = k.pick(11, 7, 5);
  function arc(a: V, b: V, c: V, d: V) {
    for (let i = neck.length ? 1 : 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      neck.push(a.map((v, j) => u ** 3 * v + 3 * u * t * (u * b[j] + t * c[j]) + t ** 3 * d[j]) as V);
    }
  }
  arc([.74, 2.37, -1.4], [.82, 2.52, -2.63], [.89, 2.83, -1.92], [.76, 3.075, -1.57]);
  arc(neck[n], [.63, 3.32, -1.22], [.38, 3.75, -1.12], [.24, 3.65, -2.18]);
  k.path(shell, neck, .259, k.pick(18, 10, 7), .122);
  k.oval(shell, [.735, 2.383, -1.506], [.396, .334, .736], k.pick(22, 13, 7));
  const pivot: V = [.24, 3.68, -2.403];
  k.spring('level', pivot, { move: m => -m.pitch, low: -.84, limit: .67, damping: .8, hz: 8 }, () =>
    k.oval(shell, [.24, 3.649, -2.279], [.192, .182, .249], n));
  k.spring('look', [.24, 3.648, -2.317], { parent: 'level', axis: [0, 1, 0], rear: .489, limit: .53, hz: 4.7, damping: .48 }, () => {
    k.loft(shell, [
      [-2.65, 3.483, 3.658, .154, .106, .24], [-2.518, 3.43, 3.813, .224, .17, .24],
      [-2.359, 3.413, 3.884, .268, .237, .24], [-2.199, 3.462, 3.901, .247, .211, .24],
      [-2.05, 3.508, 3.834, .178, .16, .24], [-1.955, 3.546, 3.762, .124, .104, .24],
    ], k.pick(5, 3, 1));
    k.loft(bill, [
      [-3.019, 3.375, 3.428, .086, .028, .24], [-2.961, 3.364, 3.476, .152, .057, .24],
      [-2.836, 3.379, 3.522, .149, .067, .24], [-2.592, 3.46, 3.669, .181, .081, .24],
    ]);
    k.oval(black, [.24, 3.677, -2.615], [.164, .108, .126], n);
    k.oval(black, [.24, 3.408, -3.004], [.091, .039, .047], n);
    k.both(s => {
      const p = (x: number, y: number, z: number): V => [.24 + s * x, y, z];
      k.path(black, [p(.072, 3.637, -2.646), p(.149, 3.608, -2.587), p(.217, 3.652, -2.461), p(.245, 3.677, -2.369)], .086, n, .021);
      if (k.lod < 2) k.oval('#d79f4b', p(.258, 3.657, -2.434), [.026, .056, .058], n);
      k.oval('visor', p(.267, 3.657, -2.434), [.033, .046, .049], n);
      if (k.lod === 2) return;
      k.oval(cream, p(.293, 3.674, -2.456), [.012, .016, .017], 6, 3);
      k.oval(black, p(.122, 3.521, -2.815), [.019, .014, .043], 7, 3);
      k.path(black, [p(.065, 3.389, -3.012), p(.151, 3.394, -2.962), p(.151, 3.417, -2.832), p(.183, 3.516, -2.591)], .008, 5, .016);
    });
  });
}

function fan(k: BodyKit, s: number) {
  const far = k.lod === 2;
  const long = far ? [[0, .13], [.5, .245], [.77, .164], [1, .018]]
    : [[0, .103], [.22, .212], [.41, .253], [.61, .227], [.76, .167], [.873, .103], [.961, .065], [1, .012]];
  const short = [[0, .106], [.41, .17], [.76, .164], [.94, .111], [1, .043]];
  for (let layer = 0; layer < k.pick(3, 2, 1); layer++) for (let i = 0; i < 6; i++) {
    const f = i / 5, z = -.894 + f * .47, y = 2.681 + f * .119;
    const length = 1.39 + 1.94 * Math.sin(1.323 * f) - .1 * f;
    const rise = 1.176 - 1.043 * f ** 1.65;
    const row: V[][] = [], ridge: V[] = [];
    for (const [u, w] of layer ? short : long) {
      const t = u * (layer ? .568 - .162 * (layer - 1) : 1);
      const a = s * (.866 + f * .246 + (.799 - f * .663) * t + .17 * Math.sin(Math.PI * t) + .093 * layer * Math.min(1, t * 2.16));
      const b = y + rise * (.53 * t + .47 * t * t), c = z + length * t, h = .077 - .068 * u;
      const p = (v: number, u: number): V => [a + h * v, b + w * u * (1 - .234 * f), c - w * u * rise / length];
      row.push(k.lod || layer ? [p(1, 0), p(0, 1), p(-1, 0), p(0, -1)] :
        [p(1, -.07), p(.63, .76), p(0, 1), p(-.63, .76), p(-1, -.07), p(-.64, -.78), p(0, -1), p(.64, -.78)]);
      if (!layer && !k.lod) ridge.push(p(s, -.07));
    }
    k.dark(1 - i * .046 - .062 * (layer % 2), () => k.rail(shell, row));
    if (ridge.length) k.path(shell, ridge, .023, 5, .004);
  }
}

function roundel(k: BodyKit, s: number) {
  const n = k.pick(32, 17, 12), far = k.lod === 2;
  const p = (d: number, u = 0, v = 0): V => [s * (1.365 + d), 3.048 + v, -.914 - s * u];
  k.oval(shell, p(-.251, 0, -.072), [.236, .352, .528], k.pick(14, 9, 6));
  k.tube(water, p(-.103), p(.009), .362, .414, n);
  k.tube(cream, p(.009), p(.033), .386, .374, n);
  if (!far) k.hoop(chrome, 'x', p(.011), .393, .012, k.pick(27, 15, 9));
  // Draw a nine with a round bowl and an open, hooked tail. Turn the boat over for the six.
  k.hoop(ink, 'x', p(.037, 0, .091), .143, .054, k.pick(22, 14, 10));
  const end = p(.037, -.135, -.211);
  k.path(ink, [p(.037, .14, .088), p(.037, .137, -.06), p(.037, .1, -.167), p(.037, .023, -.223), p(.037, -.069, -.234), end], .054, k.pick(8, 5, 4));
  if (!far) k.oval(ink, end, [.053, .053, .053], 8);
}

function wing(k: BodyKit, s: number) {
  const pin: V = [s * 1.142, 2.701, -.88];
  k.tube(water, [s * 1.091, 2.398, -.786], pin, .177, .119, k.pick(14, 8, 5));
  if (k.lod < 2) k.tube(chrome, [s * 1.114, 2.547, -.832], [s * 1.126, 2.594, -.846], .156, .147);
  k.spring('sail' + s, pin, {
    axis: [-.302, s * .88, -s * .375], horn: .745, hz: 3.1, damping: .36, low: -.074, limit: .781,
    force: [s * .088, .038, -.023], wind: .045, ...(s > 0 && { lose: 10, toss: [3, 2.1, 1.2], float: true }),
  }, () => {
    fan(k, s);
    roundel(k, s);
  });
}

function hull(k: BodyKit) {
  const near = k.lod === 0, far = k.lod === 2, cuts = k.pick(4, 2, 1);
  k.loft(water, [
    [-2.886, 2.158, 2.322, .574, .075], [-2.343, 2.065, 2.323, .978, .108],
    [-1.75, 2.04, 2.241, 1.158, .082], [-.774, 2.04, 2.154, 1.175, .043],
    [.726, 2.04, 2.154, 1.175, .043], [1.743, 2.04, 2.222, 1.16, .082], [2.671, 2.113, 2.323, .875, .092],
  ], cuts);
  k.loft(shell, [[-2.91, 2.234, 2.434, .559, .09], [-2.724, 2.211, 2.505, .822, .125],
    [-2.21, 2.176, 2.529, 1.108, .171], [-1.73, 2.154, 2.516, 1.177, .13], [-1.206, 2.123, 2.397, 1.145, .11]], cuts);
  k.loft(shell, [[1.569, 2.157, 2.424, 1.17, .117], [2.035, 2.163, 2.52, 1.135, .139],
    [2.466, 2.191, 2.627, 1.06, .162], [2.704, 2.224, 2.596, .888, .143]], cuts);
  k.both(s => {
    k.loft(shell, [[-1.96, 2.174, 2.495, .131, .071, s * 1.007], [-1.527, 2.119, 2.518, .146, .093, s * 1.046],
      [-.238, 2.089, 2.449, .145, .096, 1.047 * s], [1.42, 2.119, 2.487, .145, .097, 1.047 * s],
      [2.207, 2.189, 2.53, .153, .087, .967 * s]], cuts);
    // The moulding turns under the bow and stern. Leave a flat face between the screws.
    k.loft(water, [[-2.682, 2.277, 2.414, .109, .057, s * .839],
      [-2.422, 2.143, 2.501, .168, .079, s * 1.083], [-2.288, 2.046, 2.555, .151, .046, s * 1.137],
      [2.288, 2.046, 2.555, .151, .046, s * 1.137], [2.427, 2.142, 2.524, .158, .084, s * 1.096],
      [2.627, 2.262, 2.487, .118, .082, s * .946]], cuts);
    k.words(face(s), [1.293 * s, 2.301, 0], [4.486, .462], name, ink, cream);
    if (near) for (const z of [-2.266, 2.266]) k.bolt([s * 1.288, 2.301, z], [s, 0, 0], .02);
    const lamp = (z: number): V => [s * .655, 2.329, z], n = k.pick(19, 11, 6);
    k.tube(water, lamp(-2.684), lamp(-2.96), .161, .147, n);
    if (!far) k.tube(chrome, lamp(-2.954), lamp(-2.986), .142, .134, n);
    k.tube('lamp_head', lamp(-2.96), lamp(-2.996), .112, .095, n);
    k.box('lamp_tail', [s * .679, 2.304, 2.706], [.238, .083, .059], .019);
    k.box('lamp_brake', [s * .679, 2.402, 2.706], [.238, .088, .059], .019);
    if (!far) {
      k.box('lamp_reverse', [s * .526, 2.326, 2.709], [.063, .108, .062]);
      k.box('lamp_indicator', [s * .836, 2.346, 2.709], [.061, .166, .064]);
    }
  });
  // The bottom slat on the duckboard is still green from the pond.
  k.box(ink, [0, 2.321, -2.914], [1.247, .329, .108], .037);
  if (!far) {
    for (let i = -2; i <= 2; i++) k.box(i === -2 ? water : 'wood', [0, 2.322 + i * .063, -2.974], [1.021, .039, .033], near ? .009 : 0);
    k.both(s => {
      const p = (x: number, y: number, z: number): V => [s * x, y, z];
      k.box(chrome, p(.447, 2.32, -2.999), [.031, .322, .041]);
      k.path(water, [p(.722, 2.388, -2.854), p(.904, 2.392, -2.614), p(1.124, 2.392, -2.193), p(1.198, 2.392, -1.722),
        p(1.207, 2.392, 1.464), p(1.138, 2.413, 2.238), p(1.032, 2.464, 2.567), p(.845, 2.475, 2.697), p(0, 2.475, 2.705)], .031);
      if (!near) return;
      for (const z of [-2.269, 2.222]) {
        const x = z > 0 ? .77 : .696, y = z > 0 ? 2.564 : 2.517;
        for (const a of [-1, 1]) k.tube(chrome, p(x, y - .029, z + a * .05), p(x, y + .044, z + a * .061), .022);
        k.path(chrome, [p(x, y + .061, z - .145), p(x, y + .045, z - .112), p(x, y + .045, z + .112), p(x, y + .061, z + .145)], .023);
      }
      k.box(black, p(.682, 2.372, 2.697), [.408, .256, .024], .009);
    });
  }
  k.number('front', [0, 2.332, -3.014], .402, water);
  const ring: V = [-.743, 2.563, -1.779];
  k.hoop(bill, 'y', ring, .24, .06, k.pick(28, 16, 9));
  if (!far) for (let j = 0; j < 4; j++) k.rotate(ring, [0, j * Math.PI / 2 + .322, 0], () =>
    k.path(cream, [-.28, 0, .28].map(a => [ring[0] + .24 * Math.sin(a), ring[1], ring[2] + .24 * Math.cos(a)]), .068, near ? 9 : 6));
  if (!far) {
    // A boarding step below the gunwale.
    k.both(s => {
      const x = s * 1.091;
      k.path(chrome, [[x, 2.096, -.51], [x, 1.761, -.51], [x, 1.693, -.431], [x, 1.693, .235],
        [x, 1.761, .311], [x, 2.096, .311]], .029);
      k.box('wood', [x, 1.718, -.099], [.161, .06, .651], near ? .019 : 0);
      if (near) for (let i = -2; i <= 2; i++) k.box(black, [x, 1.748, -.096 + .112 * i], [.125, .007, .036]);
    });
  }
}

function cockpit(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(14, 8, 5);
  // The front bucket wraps round the cage seat. Space for one small passenger aft.
  for (const [z, y, w] of [[-.174, 2.161, .342], [1.107, 2.45, .458]]) {
    const aft = z > 0;
    if (aft) {
      k.box(water, [0, y - .163, z], [.841, .31, .671], .094);
      k.box(seat, [0, y, z], [2 * w, .117, .699], .047);
    }
    k.box(seat, [0, y + .249, z + .384], [2 * w, aft ? .477 : .766, .136], .065);
    if (!far) k.both(s => {
      const x = w * .947 * s;
      k.loft(seat, [[z - .301, y - .026, y + .04, .054, .025, x], [z - .184, y - .074, y + .13, .08, .062, x],
        [z + .132, y - .067, y + .163, .08, .078, x], [z + .294, y - .048, y + (aft ? .436 : .605), .082, .064, x],
        [z + .419, y, y + (aft ? .47 : .618), .064, .037, x]], 2);
      if (near) {
        k.tube(cream, [x, y + .128, z - .183], [x, y + .147, z - .033], .009, .003, 5);
        k.tube(cream, [x + .018, y + .126, z - .131], [x + .021, y + .139, z - .043], .006, .003, 4);
      }
    });
  }
  // The driver has the steering wheel. The passenger has to pedal.
  const spindle: V = [0, 2.584, .587];
  k.spring('pedals', spindle, { spin: -.615, limit: Math.PI }, () => k.both(s => {
    const x = s * .201, y = spindle[1] + s * .119;
    k.tube(chrome, spindle, [x, spindle[1], spindle[2]], .034, .034, n);
    k.tube(chrome, [x, spindle[1], spindle[2]], [x, y, spindle[2]], .022, .026, n);
    k.box(black, [s * .282, y, spindle[2]], [.166, .051, .072], near ? .016 : 0);
    if (!far) k.box(bill, [s * .282, y, spindle[2] + .037], [.123, .019, .01]);
  }));
  if (!far) k.both(s => k.tube(water, [.088 * s, 2.136, .626], [.088 * s, spindle[1], spindle[2]], .062, .045, n));
}

function cygnet(k: BodyKit) {
  const grey = '#a4a396', n = k.pick(11, 7, 5), p: V = [0, 2.657, 1.12];
  k.rotate(p, [0, -1.859, 0], () => {
    k.oval(grey, p, [.213, .198, .303], n);
    k.path(grey, [[0, 2.646, .997], [0, 2.882, .881], [0, 3.001, .969], [0, 3.094, .852]], .126, n, .078);
    k.oval(grey, [0, 3.113, .809], [.144, .133, .165], n);
    k.tube(black, [0, 3.088, .707], [0, 3.031, .535], .067, .038, n);
    if (k.lod < 2) k.both(s => {
      k.oval(cream, [.172 * s, 2.69, 1.148], [.069, .112, .23], n);
      k.oval(black, [.123 * s, 3.131, .742], [.028, .032, .029], 7);
    });
  });
}

function stern(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.path(chrome, [[-.752, 2.503, 2.322], [-.752, 2.787, 2.417], [-.692, 2.866, 2.441],
    [.692, 2.866, 2.441], [.752, 2.787, 2.417], [.752, 2.503, 2.322]], .028, k.pick(10, 6, 4));
  if (!far) {
    k.both(s => {
      k.tube(chrome, [s * .749, 2.542, 2.344], [s * .749, 2.635, 2.34], .077, .068);
      k.tube(chrome, [s * .203, 2.58, 2.156], [s * .203, 2.863, 2.441], .023);
    });
    const turns = near ? 4 : 3, n = turns * (near ? 12 : 8);
    k.path(cream, Array.from({ length: n + 1 }, (_, i): V => {
      const a = i * turns * 2 * Math.PI / n;
      return [-.529 + .217 * i / n, 2.729 + .175 * Math.cos(a), 2.441 + .153 * Math.sin(a)];
    }), .023, near ? 5 : 4);
    if (near) k.path(cream, [[-.312, 2.904, 2.442], [-.268, 2.817, 2.622], [-.203, 2.606, 2.643], [-.116, 2.56, 2.68]], .021);
  }
  gull(k, [.543, 2.892, 2.441], b => {
    k.tube(cream, b, [b[0], b[1] - .058, b[2]], .024, .058, 7);
    if (!far) k.tube(seat, [b[0], b[1] - .048, b[2]], [b[0], b[1] - .062, b[2]], .057, .061, 7);
  });
}

function floats(k: BodyKit) {
  k.reveal('sail1', () => {
    const blue = '#29bde1', n = k.pick(12, 8, 5);
    k.oval(blue, [1.135, 2.59, .44], [.312, .043, 1.096], n, 3);
    if (k.lod < 2) for (const z of [-.589, .96, 1.55]) {
      k.oval(blue, [1.258, 2.59, z], [.131, .053, .165], k.pick(8, 5, 4), 3);
      k.oval(cream, [1.366, 2.609, z], [.013, .019, .057], 5, 2);
    }
    for (const z of [.013, .846]) {
      const p: V = [1.079, 2.771, z];
      k.rotate(p, [z > .1 ? .218 : -.262, 0, 0], () => {
        k.oval(bill, p, [.22, .223, .42], n);
        k.tube(cream, [p[0], p[1], z - .059], [p[0], p[1], z + .059], .229, .229, n);
        if (k.lod < 2) k.hoop(ink, 'x', [1.078, 2.771, z + .428], .056, .025, k.pick(9, 6, 5));
      });
    }
  });
}

export default {
  id: 'numbernine', name, frames: ['pogo'],
  line: "They've been calling it in for forty years.",
  say: 'Number six, are you in trouble?', paint: ['#fff9dd', '#087165', '#23c8c1'],
  horn: [[0, .106, 562, 97, .43, 'clack'], [.073, .127, 1260, 6180, .356, 'noise'],
    [.147, .722, 7790, 2430, .615, 'noise'], [.219, .583, 881, 486, .092, 'whine'], [.821, .317, 2400, 334, .41, 'noise']],
  draw(k) {
    hull(k); swan(k); k.both(s => wing(k, s)); floats(k);
    cockpit(k); cygnet(k); stern(k);
  },
} satisfies Body;
