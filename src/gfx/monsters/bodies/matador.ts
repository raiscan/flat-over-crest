/** Wide wings, a low chin and two long, forward-swept horns. */
import { type Body, type BodyKit, type Pair, type Sign, type V, face } from '../body.ts';
import { type Section, cross, normal, sub, tau } from '../kit.ts';
import { afterburner, ignition, jet } from '../jet.ts';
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
  k.spring('ring', [0, 2.338, -2.932], {
    axis: [.47, 0, 1], rear: .24, force: [-.31, 0, .18], hz: 3.5, damping: .24, limit: .57,
  }, () => k.hoop(brass, 'z', [0, 2.201, -2.932], .137, .031, n));
  k.spring('bell', [0, 2.126, -2.553], {
    axis: [-1, 0, .27], wind: .31, rear: -.13, force: [-.11, .23, .58],
    limit: .68, damping: .18, hz: 2.1, stop: [[0, .35, 593, 521, .096, 'ring']],
  }, () => {
    k.tube(dark, [0, 2.126, -2.553], [0, 1.882, -2.553], .043);
    k.tube(brass, [0, 1.919, -2.553], [0, 1.682, -2.553], .082, .144, n);
    k.tube(brass, [0, 1.681, -2.553], [0, 1.626, -2.553], .141, .196, n);
    k.oval('#50362a', [0, 1.624, -2.553], [.049, .061, .049], k.pick(8, 7, 4));
  });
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
    [.446, .851, .096, 2.035, 2.603], [.703, .916, .179, 2.014, 2.668],
    [1.034, .995, .278, 2.012, 2.762], [1.426, 1.044, .346, 2.073, 2.864],
    [1.815, 1.059, .38, 2.146, 2.902], [2.138, 1.05, .365, 2.128, 2.859],
    [2.439, 1.015, .328, 2.058, 2.745], [2.634, .99, .258, 2.061, 2.599],
    [2.715, .969, .134, 2.159, 2.476],
  ] : [
    [-2.604, .791, .212, 2.254, 2.627], [-2.45, .826, .372, 2.186, 2.716],
    [-2.158, .882, .485, 2.213, 2.778], [-1.803, .916, .493, 2.329, 2.782],
    [-1.439, .925, .426, 2.282, 2.683], [-1.085, .92, .311, 2.062, 2.537],
    [-.831, .902, .201, 1.974, 2.33], [-.674, .894, .134, 1.974, 2.11],
  ];
  if (k.lod === 2) {
    for (const i of rear ? [7, 5, 3, 1] : [6, 4, 1]) stations.splice(i, 1);
  }
  const n = k.pick(20, 12, 6);
  const p = ([z, c, w, lo, hi]: number[], j: number, d = 0): V => {
    const a = tau * j / n;
    const arc = (v: number) => rear ? Math.sign(v) * Math.abs(v) ** .76 : v;
    return [s * (c + (w + d) * arc(Math.cos(a))), (lo + hi) * .5 + ((hi - lo) * .5 + d) * arc(Math.sin(a)), z];
  };
  k.skin(milk, stations.map(q => Array.from({ length: n }, (_, j) => p(q, s * j))));
  const span = Math.round(3 * n / 4);
  const rows = Array.from({ length: span + 1 }, (_, j) => {
    const row = stations.map(q => p(q, n / 2 - j, .005));
    return s > 0 ? row.reverse() : row;
  });
  k.drape(rows, [.563, .392], milk, pen => {
    if (!rear) {
      if (s > 0) patch(pen, 72, 39, 32, 49, 1.22);
      else patch(pen, 28, 63, 31, 42, -.54);
      return;
    }
    patch(pen, s > 0 ? 47 : 53, s > 0 ? 46 : 51, 24, 37, 1.27 * s);
    // Exhaust washes the inside lip and leaves fingers of soot round the tail.
    const u = (x: number) => s > 0 ? x : 100 - x;
    for (let i = 0; i < 4; i++) {
      const edge = Array.from({ length: 48 }, (_, j): Pair => {
        const v = j * 2, stain = 4 + 35 * Math.exp(-v * .043) + 3 * Math.sin(.26 * v) + 2 * Math.cos(v * 2);
        return [u((1 - .19 * i) * Math.max(0, stain)), v];
      });
      pen.fill(['#8c7c6c', '#625144', '#393033', '#201d22'][i], [u(0), 0], ...edge, [u(0), 94]);
    }
  });
}

function cab(k: BodyKit) {
  k.deck(milk, 1.793, false);
  const hood: Section[] = [[-2.742, 2.237, 2.577, .471, .137], [-2.557, 2.187, 2.696, .664, .207],
    [-2.147, 2.178, 2.755, .723, .248], [-1.464, 2.107, 2.749, .819, .234], [-.751, 2.111, 2.646, .891, .12]];
  const cuts = k.pick(6, 3, 1);
  k.loft(milk, hood, cuts);
  // Continue the patch round the rolled edge of the bonnet, under the root of the horn.
  k.drape(hood.map(([z, , h, w, r = 0]) => {
    const edge = w - r;
    const row = Array.from({ length: 2 * cuts }, (_, j): V => [-edge + edge * j / cuts, h + .005, z]);
    for (let j = 0; j <= cuts; j++) {
      const a = tau * j / (4 * cuts);
      row.push([edge + (r + .005) * Math.sin(a), h - r + (r + .005) * Math.cos(a), z]);
    }
    return row;
  }), [.437, .557], milk, p => patch(p, 67, 45, 53, 25, .91));
  cabin(k, { half: .919, brow: .506, back: .467, roof: milk });
  k.loft(milk, [[-.542, 3.356, 3.402, .686, .022], [-.406, 3.353, 3.494, .811, .069],
    [-.143, 3.351, 3.595, .86, .12], [.203, 3.35, 3.622, .848, .134],
    [.454, 3.331, 3.547, .812, .101], [.609, 3.315, 3.399, .762, .04]], k.pick(5, 3, 1));
  k.both(s => {
    const x = s * .842;
    k.box(milk, [x, 2.316, -.097], [.167, .707, 1.49], .079);
    k.box(milk, [s * .843, 2.935, .507], [.168, .869, .212], .063);
    if (k.lod !== 2) {
      k.path(milk, [[.874 * s, 2.662, -.855], [.812 * s, 3.245, -.515], [.785 * s, 3.335, -.418],
        [.786 * s, 3.383, -.291], [.787 * s, 3.39, .293], [.795 * s, 3.312, .449], [.855 * s, 3.046, .511]], .081);
    }
    k.number(face(s), [s * .931, 2.38, -.257], .378, milk);
    if (k.lod !== 2) k.oval(milk, [s * 1.019, 2.801, -.628], [.12, .126, .04], 10, 5);
    k.box(ink, [s * .895, 2.053, -.096], [.363, .103, 1.93], .046);
    k.box(dark, [s * .791, 2.395, 2.683], [.341, .306, .108], .051);
    k.box('lamp_tail', [s * .791, 2.343, 2.752], [.248, .074, .058], .02);
    k.box('lamp_brake', [s * .791, 2.452, 2.752], [.248, .104, .058], .027);
    wing(k, s, false);
    wing(k, s, true);
  });
}

function cape(k: BodyKit) {
  // Sling the cape under the opening leaves, from the fixed part of the nozzle.
  const pin: V = [.204, 2.51, 3.336];
  k.spring('cape', pin, {
    parent: 'turbine', axis: [-1, 0, 0], wind: .879, flutter: .098, rear: .072,
    force: [.031, .068, .17], low: 0, limit: 1.615, move: m => 1.58 * m.burn,
    hz: 2.49, damping: .58,
  }, () => {
    const across = k.pick(24, 14, 6), down = k.pick(11, 7, 3);
    const rows = Array.from({ length: down + 1 }, (_, j) => {
      const t = j / down;
      return Array.from({ length: across + 1 }, (_, i): V => {
        const u = 2 * i / across - 1, wave = Math.sin(12.8 * u + 1.68 * t);
        const fray = j === down ? .044 * Math.max(0, Math.cos(27 * u + 2)) : 0;
        return [pin[0] - .136 * t + (.042 + 1.109 * t ** .623) * u,
          pin[1] + u * .016 - t * (1.442 - .203 * u - .162 * u * u) + t * .037 * wave + fray,
          pin[2] - .058 * t - .086 * t * (u + .307) ** 2 + (.022 + .096 * t) * wave];
      });
    });
    k.drape(rows, [.638, .533], 'accent', pen => {
      pen.line('#ffbd39', 3.1, [2, 0], [2, 94], [98, 94], [98, 0]);
      pen.line('#ffde71', 1.18, [5, 0], [5, 90], [95, 90], [95, 0]);
      for (let i = 0; i < 3; i++) {
        const edge = Array.from({ length: 80 }, (_, j): Pair => [j * 1.27,
          96 + 1.57 * i - Math.max(0, 4.5 * Math.sin(.24 * j) + 3.24 * Math.cos(j * 3))]);
        pen.fill(['#97271d', '#572019', '#261d1a'][i], [0, 100], ...edge, [100, 100]);
      }
    }, .014);
    if (k.lod !== 2) k.oval('accent', pin, [.069, .063, .052], k.pick(10, 7, 4), 4);
  });
  k.spring('tether', pin, { parent: 'turbine' }, () => {
    k.path(dark, [[.23, 2.582, 2.687], [.235, 2.462, 2.767], [.212, 2.458, 3.252], pin], .023, k.pick(8, 6, 3));
    if (!k.lod) k.hoop(brass, 'x', [.204, 2.496, 3.295], .059, .014, 14);
  });
}

// A single breath on ignition, drifting outwards so the driver can still see the road.
function snort(k: BodyKit) {
  k.both(s => {
    const nose: V = [.312 * s, 2.446, -2.944];
    k.spring(s < 0 ? 'leftPuff' : 'rightPuff', nose, {
      exhaust: m => m.burn && m.horn ? m.horn : 0, hop: [.363 * s, .118, -.156],
    }, () => {
      const n = k.pick(6, 4, 1);
      for (let i = 0; i < n; i++) {
        const r = .044 + .068 * (i + 1) / n, t = (i + 1) / n;
        k.dark(.97 - .17 * t, () => k.oval('helmet',
          [s * (.313 + .285 * t), 2.438 + .041 * Math.sin(i * 2.6) + .048 * t, -2.946 - .222 * t],
          [r, r * .76, r], k.pick(8, 6, 4), k.pick(4, 3, 2)));
      }
    });
  });
}

export default {
  id: 'matador', name: 'Matador', frames: ['stilts'], rim: 'accent', jet: true, horn: ignition,
  paint: ['#fff9ed', '#19181e', '#f3292c'],
  draw(k) {
    cab(k);
    muzzle(k);
    jet(k);
    afterburner(k);
    cape(k);
    snort(k);
  },
} satisfies Body;
