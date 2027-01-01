/** Wide wings, a low chin and two long, forward-swept horns. */
import { type Body, type BodyKit, type Pair, type Sign, type V, face } from '../body.ts';
import { type Section, cross, normal, tau } from '../kit.ts';
import { afterburner, ignition, jet } from '../jet.ts';
import { gull } from '../gull.ts';
import { cabin } from '../tin.ts';

const milk = 'primary', ink = 'secondary', dark = 'trim', brass = 'brass';

// A single swept curve with each section normal to its tangent.
function horn(k: BodyKit, s: number) {
  const count = k.pick(16, 11, 7), n = k.pick(14, 9, 6);
  const centre = (t: number): V => [s * (.496 + t * (1.713 - .903 * t)), 2.66 + .139 * t + .466 * t ** 4,
    -2.163 - t * (.397 + t * (.68 - .311 * t))];
  const radius = (t: number) => .006 + .139 * (1 - t) ** .78;
  const sections = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, r = radius(t), [x, y, z] = centre(t);
    const dir = normal([s * (1.713 - 1.806 * t), .139 + 1.864 * t ** 3, -.397 - 1.36 * t + .933 * t * t]);
    const u = normal(cross(dir, [0, 0, 1])), v = cross(dir, u);
    return Array.from({ length: n }, (_, j): V => {
      const a = r * Math.cos(tau * j / n), b = r * Math.sin(tau * j / n);
      return [x + a * u[0] + b * v[0], y + a * u[1] + b * v[1], z + a * u[2] + b * v[2]];
    });
  });
  const tip = Math.round(count * .8);
  k.skin('#f1d9a4', sections.slice(0, tip + 1));
  k.skin('#523d34', sections.slice(tip));
  // A turned brass ferrule and the two dark grooves cut into it.
  if (k.lod !== 2) {
    k.tube(brass, centre(.409), centre(.492), radius(.409) + .013, radius(.492) + .011, n);
    if (!k.lod) for (const t of [.42, .464]) k.tube('metal_dark', centre(t), centre(t + .009), radius(t) + .015, radius(t) + .014, n);
  }
}

// A silver reflector in a brass bezel. The dark bulb shield sits just inboard of centre.
function lamp(k: BodyKit, s: number) {
  const n = k.pick(24, 14, 8), x = .793 * s, y = 2.49;
  const at = (z: number): V => [x, y, z];
  k.tube('metal_dark', at(-2.436), at(-2.581), .239, .214, n);
  k.rotate(at(0), [0, -tau / 4, 0], () => {
    k.lathe(brass, at(0), [[-2.704, .196], [-2.674, .218], [-2.561, .222],
      [-2.557, .157], [-2.698, .169]], n);
    k.lathe('metal_bright', at(0), [[-2.721, .179], [-2.687, .191], [-2.588, .071],
      [-2.637, .048], [-2.658, .114], [-2.702, .159]], n);
  });
  const bulb: V = [x - s * .028, y - .028, -2.709];
  k.oval('lamp_head', [x, y, -2.653], [.113, .113, .018], k.pick(16, 10, 6), k.pick(7, 4, 3));
  k.oval(dark, bulb, [.067, .066, .038], k.pick(14, 9, 6), k.pick(7, 5, 3));
  if (!k.lod) k.oval('metal_bright', [bulb[0] + .029, bulb[1] + .023, -2.741], [.015, .009, .007], 8, 4);
  // Roll the brow back over the bowl, lower towards the nose than at the temple.
  const cuts = k.pick(14, 8, 5), around = k.pick(12, 8, 5);
  k.skin(ink, Array.from({ length: cuts + 1 }, (_, i) => {
    const a = Math.PI * (.5 - i / cuts) * .978, u = Math.sin(a), t = Math.cos(a);
    return Array.from({ length: around }, (_, j): V => {
      const b = j * tau / around, v = Math.cos(b);
      return [x - .232 * u, y + .046 - s * .061 * u + .091 * t * (1 + Math.sign(v) * Math.abs(v) ** .685),
        -2.647 + (.012 + .146 * t) * Math.sin(b)];
    });
  }));
}

function muzzle(k: BodyKit) {
  const n = k.pick(24, 14, 8);
  k.loft(ink, [[-2.893, 2.127, 2.223, .357, .047], [-2.804, 2.067, 2.28, .594, .1],
    [-2.633, 2.016, 2.306, .735, .119], [-2.246, 2.116, 2.369, .651, .1]], k.pick(4, 2, 1));
  k.loft('#f39b9f', [[-2.93, 2.315, 2.516, .398, .098], [-2.886, 2.26, 2.567, .543, .15],
    [-2.775, 2.207, 2.58, .627, .184], [-2.594, 2.215, 2.518, .65, .148], [-2.487, 2.274, 2.452, .574, .078]], k.pick(6, 3, 1));
  k.both(s => {
    const p: V = [s * .312, 2.446, -2.924];
    k.rotate(p, [0, 0, s * .417], () => {
      k.oval('#371d27', p, [.112, .053, .021], k.pick(12, 8, 5), k.pick(6, 4, 3));
      if (!k.lod) {
        const rim = Array.from({ length: 17 }, (_, i): V => [p[0] + .112 * Math.cos(tau * i / 16),
          p[1] + .056 * Math.sin(tau * i / 16), p[2] - .01]);
        k.dark(.68, () => k.path('#f39b9f', rim, .011, 5));
      }
    });
    lamp(k, s);
    k.outside(() => horn(k, s));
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
    if (!k.lod) {
      k.hoop(brass, 'y', [0, 1.63, -2.553], .187, .014, 16);
      k.tube('metal_dark', [0, 1.618, -2.553], [0, 1.63, -2.553], .173, .166, 16);
      k.tube(brass, [0, 1.896, -2.553], [0, 1.919, -2.553], .104, .1, 14);
    }
    k.oval('#50362a', [0, 1.624, -2.553], [.049, .061, .049], k.pick(8, 7, 4));
  });
}

function patch(p: Sign, x: number, y: number, w: number, h: number, phase = 0) {
  p.fill(ink, ...Array.from({ length: 96 }, (_, i): Pair => {
    const a = tau * i / 96;
    const r = 1 + .177 * Math.sin(3 * a + phase) + .114 * Math.sin(5 * a - phase);
    return [x + w * r * Math.cos(a), y + h * r * Math.sin(a)];
  }));
}

// Pull the pied coat round the crown of each wing.
function wing(k: BodyKit, s: number) {
  // z, centre, half width, lower edge, crown
  const stations = [
    [-2.604, .791, .212, 2.254, 2.627], [-2.45, .826, .372, 2.186, 2.716],
    [-2.158, .882, .485, 2.213, 2.778], [-1.803, .916, .493, 2.329, 2.782],
    [-1.439, .925, .426, 2.282, 2.683], [-1.085, .92, .311, 2.062, 2.537],
    [-.831, .902, .201, 1.974, 2.33], [-.674, .894, .134, 1.974, 2.11],
  ];
  if (k.lod === 2) {
    for (const i of [6, 4, 1]) stations.splice(i, 1);
  }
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
  k.drape(rows, [.798, .56], milk, pen => {
    if (s > 0) patch(pen, 72, 39, 32, 49, 1.22);
    else patch(pen, 28, 63, 31, 42, -.54);
  });
}

// Use a constant pitch along Z for the letters. Each end of the print wraps over
// the same .49 m of the haunch as the middle, even where the shoulder is deeper.
function haunch(k: BodyKit, s: number) {
  const cuts = k.pick(12, 8, 4), half = k.pick(10, 6, 3), band = k.pick(2, 1, 1);
  const tail = k.lod === 2 ? 1 : 2;
  const point = (i: number, j: number, d = 0): V => {
    const t = Math.min(i / cuts, 1), roll = 4 * t * (1 - t), end = Math.max(0, (i - cuts) / tail);
    const x = .989 + .258 * t + .33 * roll, inner = .797 - .091 * t;
    const c = (inner + x) / 2, w = (x - inner) / 2 * (1 - .59 * end ** 2);
    const y = 2.35 + .102 * roll, h = .285 + .131 * roll, r = h - .141 * end ** 2;
    const q = Math.abs(j), lip = Math.asin((.245 / h) ** (1 / .76));
    const a = q <= band ? Math.asin((.245 * q / (h * band)) ** (1 / .76))
      : lip + (Math.PI - lip) * (q - band) / (half - band);
    return [s * (c + (w + d) * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .76),
      y + Math.sign(j) * (r + d) * Math.abs(Math.sin(a)) ** .76, .33 + 2.32 * t + .098 * end];
  };
  k.skin(milk, Array.from({ length: cuts + tail + 1 }, (_, i) =>
    Array.from({ length: 2 * half }, (_, j) => point(i, (j - half) * s))));
  const rows = (top: number, bottom: number, first: number, last: number) =>
    Array.from({ length: top - bottom + 1 }, (_, j) => Array.from({ length: last - first + 1 },
      (_, i) => point(s > 0 ? last - i : first + i, top - j, .005)));
  k.drape(rows(band, -band, 0, cuts), [2.32, .49], milk, p => p.name('matador', 0, 0, 100, 100));
  k.drape(rows(half, band, 0, cuts + tail), [.423, .375], milk, p => {
    patch(p, s > 0 ? 36 : 64, 59, 33, 36, s * .64);
  });
  // The inner edge is charred where the exhaust washes the end of the bed.
  k.drape(rows(band, -Math.round(half * .52), cuts, cuts + tail), [.168, .257], milk, pen => {
    const u = (x: number) => s > 0 ? x : 100 - x;
    for (let i = 0; i < 4; i++) {
      const edge = Array.from({ length: 52 }, (_, j): Pair => {
        const v = j * 2, stain = 77 + 12 * Math.sin(.26 * v) + 9 * Math.cos(v * 2);
        return [u((1 - .163 * i) * stain), v];
      });
      pen.fill(['#8c7c6c', '#625144', '#393033', '#201d22'][i], [u(0), 0], ...edge, [u(0), 100]);
    }
  });
}

function cab(k: BodyKit) {
  k.deck(ink, 1.518, false);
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
  }), [.584, .609], milk, p => patch(p, 67, 45, 53, 25, .91));
  cabin(k, { half: .919, brow: .506, back: .467, roof: milk });
  // Rolled eaves carry the crown over the square opening in the cage.
  const roof = [[-.59, .681, 3.445], [-.527, .803, 3.501], [-.396, .854, 3.582],
    [-.195, .876, 3.638], [.083, .882, 3.657], [.352, .874, 3.631],
    [.523, .858, 3.57], [.618, .818, 3.473], [.648, .726, 3.416]];
  const around = k.pick(32, 18, 10);
  k.skin(milk, roof.filter((_, i) => !k.lod || i % 2 || i === 0 || i === 8).map(([z, w, h]) =>
    Array.from({ length: around }, (_, j): V => {
      const a = tau * j / around, u = Math.cos(a), v = Math.sin(a);
      return [w * Math.sign(u) * Math.abs(u) ** .81, 3.39 + (v < 0 ? .047 * v : (h - 3.39) * v ** .86), z];
    })));
  k.both(s => {
    const x = s * .842;
    k.box(milk, [x, 2.316, -.097], [.167, .707, 1.49], .079);
    k.box(milk, [s * .843, 2.935, .507], [.168, .869, .212], .063);
    if (k.lod !== 2) {
      k.path(milk, [[.874 * s, 2.662, -.855], [.812 * s, 3.245, -.515], [.785 * s, 3.335, -.418],
        [.786 * s, 3.383, -.291], [.787 * s, 3.39, .293], [.795 * s, 3.312, .449], [.855 * s, 3.046, .511]], .081);
    }
    k.number(face(s), [s * .931, 2.384, -.257], .413, milk);
    if (k.lod !== 2) {
      const door = (y: number, z: number): V => [s * .928, y, z];
      k.path(dark, [door(2.607, -.672), door(2.278, -.672), door(2.152, -.53),
        door(2.152, .19), door(2.244, .271), door(2.606, .271)], .007, 5);
      k.box(dark, door(2.534, .106), [.024, .072, .213], .012);
      k.box(brass, [s * .953, 2.542, .106], [.031, .027, .169]);
      k.box('accent', door(2.182, -.159), [.012, .022, .63]);
      k.box(brass, [s * 1.075, 2.054, -.131], [.013, .022, 1.484]);
      if (!k.lod) {
        k.bolt(door(2.466, .159), [s, 0, 0], .017);
        for (let i = 0; i < 8; i++) k.box('metal_dark', [s * 1.005, 2.106, .254 - i * .12], [.122, .013, .069]);
        for (const h of [2.292, 2.496]) k.box(brass, door(h, -.672), [.028, .062, .055], .009);
      }
    }
    if (k.lod !== 2) k.oval(milk, [s * 1.019, 2.801, -.628], [.12, .126, .04], 10, 5);
    k.box(ink, [s * .895, 2.053, -.096], [.363, .103, 1.93], .046);
    k.box(dark, [s * .791, 2.395, 2.683], [.341, .306, .108], .051);
    k.box('lamp_tail', [s * .791, 2.343, 2.752], [.248, .074, .058], .02);
    k.box('lamp_brake', [s * .791, 2.452, 2.752], [.248, .104, .058], .027);
    if (!k.lod) {
      for (const h of [2.301, 2.395, 2.518]) k.box(brass, [s * .791, h, 2.75], [.26, .013, .022]);
      for (let j = -2; j <= 2; j++) k.box('lamp_brake', [s * .791 + .043 * j, 2.452, 2.782], [.009, .073, .006]);
    }
    wing(k, s);
    haunch(k, s);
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

// One breath at ignition. The roots stay on the nostrils while the two wakes
// turn down past the jaw and disperse behind the face.
function snort(k: BodyKit) {
  k.both(s => {
    const pin: V = [.312 * s, 2.446, -2.936];
    k.spring(s < 0 ? 'leftPuff' : 'rightPuff', pin, {
      exhaust: m => m.burn && m.horn ? m.horn : 0, axis: [1, 0, 0],
      move: m => .121 * Math.sin(24 * m.time + s), hz: 6, damping: .51, limit: .124,
    }, () => {
      const plume: V[] = [pin, [s * .369, 2.317, -2.962], [s * .438, 2.211, -2.952],
        [s * .555, 2.145, -2.896], [s * .73, 2.104, -2.724]];
      k.path('helmet', plume, .012, k.pick(7, 5, 3), .043);
      if (k.lod === 2) return;
      const n = k.lod ? 5 : 11;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), r = (.043 + .036 * Math.sin(3.1 * t)) * (1 + .29 * Math.sin(2.57 * i));
        const x = .478 + .452 * t, y = 2.175 - .103 * t + .031 * Math.cos(2.48 * i);
        k.dark(.95 - .21 * t, () => k.oval('helmet', [s * x, y, -2.922 + .36 * t ** 1.53],
          [r, .87 * r, 1.15 * r], k.lod ? 5 : 7, 3));
      }
    });
  });
}

// The gull braces against the rush with both feet round a loop of the cape's cord.
function hitch(k: BodyKit) {
  const foot: V = [-1.019, 2.822, -2.39];
  k.spring('grip', foot, {
    axis: [1, 0, 0], move: m => m.burn * 1.02, low: 0, limit: 1.09, hz: 4.1, damping: .74,
  }, () => k.path('accent', [[-1.01, 2.782, -2.39], foot, [-1.02, 2.886, -2.39]], .023, k.pick(7, 5, 3)));
  // The usual take-off would send him through the intake. Keep the shared bird
  // and wing beats, but lower his head and let his breast follow the loop.
  const first = k.hinges.length;
  k.rotate(foot, [0, -.30, 0], () => gull(k, foot, ([x, y, z]) => {
    k.tube('accent', [x, y, z], [x + .015, y - .056, z + .026], .012, .017, 5);
    if (k.lod !== 2) k.hoop(brass, 'z', [x + .017, y - .088, z + .024], .035, .008, k.pick(10, 6, 4));
  }, { parent: 'grip', scale: 1.22 }));
  const bird = k.hinges[first];
  bird.axis = [1, 0, 0];
  const { spec } = bird;
  spec.hop = [0, .018, .012]; spec.horn = 0; spec.limit = 1.41;
  spec.hz = 4.1; spec.damping = .74; spec.move = m => -1.317 * m.burn;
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
    k.outside(() => hitch(k));
  },
} satisfies Body;
