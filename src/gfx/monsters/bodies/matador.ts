/** Wide wings, a low chin and two long, forward-swept horns. */
import { type Body, type BodyKit, type Pair, type Sign, type V, face } from '../body.ts';
import { cross, normal, sub, tau } from '../kit.ts';
import { jet } from '../jet.ts';
import { cabin } from '../tin.ts';

const milk = 'primary', ink = 'secondary', dark = 'trim', brass = '#d89c31';

// Rounded sections along the horn, square across its line at each station.
function horn(k: BodyKit, s: number) {
  const path = [[.496, 2.66, -2.163, .145], [.65, 2.716, -2.226, .129], [.873, 2.726, -2.321, .114],
    [1.066, 2.761, -2.446, .096], [1.213, 2.848, -2.584, .079], [1.282, 2.976, -2.73, .058],
    [1.314, 3.12, -2.852, .037], [1.306, 3.265, -2.929, .006]];
  const spine = path.map(([x, y, z]): V => [s * x, y, z]), n = k.pick(14, 9, 6);
  const sections = spine.map(([x, y, z], i) => {
    const dir = normal(sub(spine[Math.min(spine.length - 1, i + 1)], spine[Math.max(0, i - 1)]));
    const u = normal(cross(dir, [0, 0, 1])), v = cross(dir, u), r = path[i][3];
    return Array.from({ length: n }, (_, j): V => {
      const a = r * Math.cos(tau * j / n), b = r * Math.sin(tau * j / n);
      return [x + a * u[0] + b * v[0], y + a * u[1] + b * v[1], z + a * u[2] + b * v[2]];
    });
  });
  k.skin('#f1d9a4', sections.slice(0, 6));
  k.skin('#523d34', sections.slice(5));
}

function muzzle(k: BodyKit) {
  const n = k.pick(24, 14, 8);
  k.loft(ink, [[-2.893, 2.127, 2.223, .357, .047], [-2.804, 2.067, 2.28, .594, .1],
    [-2.633, 2.016, 2.306, .735, .119], [-2.246, 2.116, 2.369, .651, .1]], k.pick(4, 2, 1));
  k.loft('#f39b9f', [[-2.93, 2.315, 2.516, .398, .098], [-2.886, 2.26, 2.567, .543, .15],
    [-2.775, 2.207, 2.58, .627, .184], [-2.594, 2.215, 2.518, .65, .148], [-2.487, 2.274, 2.452, .574, .078]], k.pick(6, 3, 1));
  k.both(s => {
    const p: V = [s * .312, 2.446, -2.924];
    k.rotate(p, [0, 0, s * .417], () => k.oval('#371d27', p, [.112, .053, .021], k.pick(12, 8, 5), k.pick(6, 4, 3)));
    const x = .793 * s, y = 2.49;
    const at = (z: number): V => [x, y, z];
    k.tube('metal_dark', at(-2.436), at(-2.603), .239, .214, n);
    k.tube(brass, at(-2.585), at(-2.657), .222, .209, n);
    k.tube(dark, at(-2.654), at(-2.68), .184, .186, n);
    k.tube('lamp_head', at(-2.671), at(-2.696), .162, .134, n);
    const edge: Pair[] = Array.from({ length: 10 }, (_, j) => {
      const a = Math.PI * j / 9 + s * .248;
      return [x + .238 * Math.cos(a), y + .014 + .193 * Math.sin(a)];
    });
    k.panel(ink, 'z', -2.666, .136, edge);
    horn(k, s);
  });
  k.hoop(brass, 'z', [0, 2.201, -2.932], .137, .031, n);
  // A cowbell under the chin.
  k.tube(dark, [0, 2.126, -2.553], [0, 1.882, -2.553], .043);
  k.tube(brass, [0, 1.919, -2.553], [0, 1.682, -2.553], .082, .144, n);
  k.tube(brass, [0, 1.681, -2.553], [0, 1.626, -2.553], .141, .196, n);
  k.oval('#50362a', [0, 1.624, -2.553], [.049, .061, .049], 8);
}

function patch(p: Sign, x: number, y: number, w: number, h: number, phase = 0) {
  p.fill(ink, ...Array.from({ length: 48 }, (_, i): Pair => {
    const a = tau * i / 48;
    const r = 1 + .177 * Math.sin(3 * a + phase) + .114 * Math.sin(5 * a - phase);
    return [x + w * r * Math.cos(a), y + h * r * Math.sin(a)];
  }));
}

// Pull the pied coat round the crown of each wing.
function wing(k: BodyKit, s: number, rear: boolean) {
  // z, centre, half width, lower edge, crown
  const stations = rear ? [
    [.701, .916, .121, 2.061, 2.19], [.923, 1.01, .214, 2.013, 2.381],
    [1.334, 1.043, .312, 2.158, 2.578], [1.822, 1.051, .362, 2.251, 2.68],
    [2.194, 1.051, .329, 2.222, 2.631], [2.525, 1.029, .28, 2.106, 2.539], [2.67, .997, .174, 2.094, 2.375],
  ] : [
    [-2.604, .791, .212, 2.254, 2.627], [-2.45, .826, .372, 2.186, 2.716],
    [-2.158, .882, .485, 2.213, 2.778], [-1.803, .916, .493, 2.329, 2.782],
    [-1.439, .925, .426, 2.282, 2.683], [-1.085, .92, .311, 2.062, 2.537],
    [-.831, .902, .201, 1.974, 2.33], [-.674, .894, .134, 1.974, 2.11],
  ];
  if (k.lod === 2) { stations.splice(-2, 1); stations.splice(1, 1); }
  const n = k.pick(20, 12, 6);
  const p = ([z, c, w, lo, hi]: number[], j: number, d = 0): V => {
    const a = tau * j / n;
    return [s * (c + (w + d) * Math.cos(a)), (lo + hi) * .5 + ((hi - lo) * .5 + d) * Math.sin(a), z];
  };
  k.skin(milk, stations.map(q => Array.from({ length: n }, (_, j) => p(q, s * j))));
  const span = Math.round(3 * n / 4);
  const rows = Array.from({ length: span + 1 }, (_, j) => {
    const row = stations.map(q => p(q, n / 2 - j, .005));
    return s > 0 ? row.reverse() : row;
  });
  k.drape(rows, [.563, .392], milk, pen => {
    patch(pen, rear ? 67 : 43, rear ? 45 : 58, 22, 32, s * 1.3);
    patch(pen, rear ? 18 : 89, rear ? 17 : 82, 17, 23, .56);
  });
}

function cab(k: BodyKit) {
  k.deck(milk, 1.793, false);
  k.loft(milk, [[-2.742, 2.237, 2.577, .471, .137], [-2.557, 2.187, 2.696, .664, .207],
    [-2.147, 2.178, 2.755, .723, .248], [-1.464, 2.107, 2.749, .819, .234], [-.751, 2.111, 2.646, .891, .12]], k.pick(6, 3, 2));
  k.drape([[-2.742, 2.577, .306], [-2.557, 2.696, .442], [-2.147, 2.755, .467],
    [-1.464, 2.749, .57], [-.751, 2.646, .751]].map(([z, h, w]) =>
      [[-w, h + .005, z], [w, h + .005, z]]), [.385, .571], milk, p => patch(p, 29, 54, 25, 21, .96));
  cabin(k, { half: .919, brow: .506, back: .467, roof: milk });
  k.loft(milk, [[-.542, 3.356, 3.402, .686, .022], [-.406, 3.353, 3.494, .811, .069],
    [-.143, 3.351, 3.595, .86, .12], [.203, 3.35, 3.622, .848, .134],
    [.454, 3.331, 3.547, .812, .101], [.609, 3.315, 3.399, .762, .04]], k.pick(5, 3, 2));
  k.both(s => {
    const x = s * .842;
    k.box(milk, [x, 2.316, -.097], [.167, .707, 1.49], .079);
    k.box(milk, [s * .843, 2.935, .507], [.168, .869, .212], .063);
    if (k.lod !== 2) {
      k.path(milk, [[.874 * s, 2.662, -.855], [.812 * s, 3.245, -.515], [.785 * s, 3.335, -.418],
        [.786 * s, 3.383, -.291], [.787 * s, 3.39, .293], [.795 * s, 3.312, .449], [.855 * s, 3.046, .511]], .081);
    }
    const row = (y: number): V[] => [[s * .928, y, -.097 + s * .65], [s * .928, y, -.097 - s * .65]];
    k.drape([row(2.585), row(2.056)], [.414, .187], milk, pen => patch(pen, s > 0 ? 19 : 81, 41, 16, 37, 1.6));
    k.number(face(s), [s * .931, 2.38, -.257], .378, milk);
    if (k.lod !== 2) k.oval(milk, [s * 1.019, 2.801, -.628], [.12, .126, .04], 10, 5);
    k.box(ink, [s * .895, 2.053, -.096], [.363, .103, 1.93], .046);
    k.box(milk, [s * .893, 2.386, 1.646], [.119, .584, 2.074], .048);
    k.box(ink, [s * .901, 2.667, 1.646], [.136, .049, 2.058], .022);
    k.box(dark, [s * .791, 2.395, 2.683], [.341, .306, .108], .051);
    k.box('lamp_tail', [s * .791, 2.343, 2.752], [.248, .074, .058], .02);
    k.box('lamp_brake', [s * .791, 2.452, 2.752], [.248, .104, .058], .027);
    wing(k, s, false);
    wing(k, s, true);
  });
}

function cape(k: BodyKit) {
  const across = k.pick(20, 12, 6), down = k.pick(10, 7, 3);
  const rows = Array.from({ length: down + 1 }, (_, j) => {
    const t = j / down;
    return Array.from({ length: across + 1 }, (_, i): V => {
      const u = 2 * i / across - 1, a = 10.5 * u + 1.9 * t;
      const wave = Math.sin(a) * t;
      return [.331 - .211 * t + (.058 + 1.038 * t ** .65) * u,
        2.752 + u * .033 - t * (1.523 - .246 * u - .12 * u * u) + .062 * wave,
        3.367 - .059 * t - .206 * t * (u + .408) ** 2 + .108 * wave];
    });
  });
  k.drape(rows, [.558, .453], 'accent', pen => {
    pen.line('#ffbd39', 3.1, [2, 0], [2, 96], [98, 96], [98, 0]);
    pen.line('#ffde71', 1.2, [5, 0], [5, 92], [95, 92], [95, 0]);
  }, .014);
}

export default {
  id: 'matador', name: 'Matador', frames: ['stilts'], rim: 'accent',
  paint: ['#fff9ed', '#19181e', '#f3292c'],
  draw(k) {
    cab(k);
    muzzle(k);
    jet(k);
    cape(k);
  },
} satisfies Body;
