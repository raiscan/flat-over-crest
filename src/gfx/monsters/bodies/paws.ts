/** One brush for the yard, two for the tyres and a scrubbing brush for his muzzle. */
import { face, type Body, type BodyKit, type V } from '../body.ts';
import { add, tau } from '../kit.ts';
import { gull } from '../gull.ts';

const beech = '#e7ac61', coat = '#302422', black = '#181414', straw = '#df9048';
const mud = '#552b1a', steel = 'metal_bright', rubber = 'trim';

// The two rails, moustache and wheel brushes are cut from the same beech stock.
function stock(k: BodyKit, [x, y, z]: V, l: number, w: number, h: number, cross = false) {
  const f = Math.min(.15, w * .29, h * .58);
  if (k.lod === 2) {
    k.box(beech, [x, y, z], cross ? [l, h, w] : [w, h, l]);
    return;
  }
  k.rotate([x, y, z], [0, cross ? tau / 4 : 0, 0], () => {
    k.loft(beech, [-1, -.77, 0, 0, .77, 1].map((t, i) => {
      const b = Math.abs(t), a = b * b * .4 * f;
      return [z + (i < 3 ? -1 : 1) * (l / 2 - (1 - b) * f), y - h / 2 + a, y + h / 2 - a, w / 2 - b ** 3 * f, Math.max(.01, .6 * f - a), x];
    }));
  });
}

const bassine = '#8b5e43', sable = '#614332', ebony = '#25191a', clay = '#c39564';
const copper = '#ff963f', chestnut = '#e57230', honey = '#ffc45c';
const up: V = [0, 1, 0], down: V = [0, -1, 0];

// Four staggered rows in the beech. Only the fibres at the edge part far enough
// to show daylight. The last row rocks about the line of its sockets.
function broom(k: BodyKit, s: number) {
  if (!k.lod) {
    k.box(beech, [s, 2.527, .034], [.706, .019, 4.531], .008);
    for (let band = 0; band < 4; band++) {
      const plank = (i: number): V[] => [-1, 1].map(t => [s + t * .342, 2.538, -2.222 + i * 1.128]);
      k.drape([plank(band), plank(band + 1)], [.498, .367], '#db9b54', p => {
        for (let i = 0; i < 57; i++) {
          const l = i * 1.79, a = Math.sin(454 * i);
          p.line(i % 3 ? '#cc8847' : '#edb574', .471, [l, 0], [l + a, 28], [l + a * 1.45, 43], [l - 1, 74], [l, 100]);
        }
      });
    }
  }
  const n = k.pick(30, 20, 12), m = k.pick(4, 3, 2), pitch = 4.349 / (n - 1);
  const row = (j: number) => {
    const v = 2 * j / (m - 1) - 1, outer = j === m - 1, x = 1 + (.335 - .477 * pitch) * v;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), z = -2.168 + pitch * (i + .48 * (j & 1) - (k.lod ? .24 : 0));
      const r = Math.sin(101 * i + 7 * j), curl = Math.cos(9 * j - 46 * i);
      const fall = Math.min(1, Math.max(0, (u - .241) * 3.26));
      const height = 3.423 - .159 * u - .369 * fall * fall * (3 - 2 * fall) - .062 * v * v;
      const tip: V = [s * (x + .059 + .102 * v + .024 * r), height + .04 * curl, z + .139 + .176 * u + .031 * r];
      const neck = pitch * (.323 + .022 * curl), end = pitch * ((outer ? .645 : .794) + .069 * r);
      const root: V = [s * x, k.lod ? 2.526 : 2.542, z];
      // One badly worn tuft half way down an outside row.
      const stray = outer ? i === 17 ? 82 : i % 5 === 2 ? 12 : 5 : i === n - 1 || i % 4 === 1 ? 1 : 0;
      const fly = k.pick(stray, outer && i % 2 ? 2 : 0, 0);
      k.dark(.89 + .108 * r, () => k.bundle((i + j) % 4 ? bassine : sable, root, tip, up,
        neck, end, k.pick(fly > 25 ? 11 : outer ? 8 : 5, 5, 4), fly, !k.lod && outer));
    }
  };
  k.outside(() => { for (let j = 0; j + 1 < m; j++) row(j); });
  k.spring('flank' + s, [s * 1.264, 2.54, 0], { axis: [0, 0, s], hz: 5.63 + s * .28, force: [.121 * s, -.097, .061],
    limit: .114, horn: -.064, damping: .01, flutter: .0016 }, () => row(m - 1));

  // The shortest fringe clears either tyre at full bump and lock. The tips
  // behind the front wheel have picked up a crust of dry clay.
  const count = k.pick(15, 10, 6);
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1), z = -.868 + 1.772 * u, a = z + .156, w = 1.063 / (count - 1);
    const floor = Math.max(k.arch(a + w, 1.548), k.arch(a - w, 1.548)) + .076;
    const end: V = [s * 1.351, floor + .03 * Math.cos(81 * i), a];
    k.bundle(i % 3 ? bassine : sable, [s * 1.284, 2.047, z], end, down, w * .609, w * 1.144, k.pick(7, 5, 4), k.pick(4, 1, 0));
    if (u < .52 && i % 4 !== 2) {
      const t = Math.sin(i * 43 + s), h = .088 + .051 * t;
      k.dark(.67 + .167 * t, () => k.bundle(clay, [s * 1.372, end[1] + h, a - .022],
        [s * 1.365, end[1] - .014, a], down, w * .846, w * 1.209, k.pick(7, 4, 3)));
      if (!k.lod) for (let j = 0; j < 3; j++) {
        const dz = .055 * Math.sin(i * 19 + j * 43), size = .016 + .008 * Math.cos(i * 52 + j * 7);
        k.dark(.52 + .183 * j, () => k.oval('#af7d50', [s * (1.441 - .011 * j - .271 * Math.abs(dz)),
          end[1] + h * (.049 + .492 * j), a + dz], [size * .638, size * 1.479, size * 1.115], 5));
      }
    }
  }
}

// Twist a pair of wires around the centre line. The first turn is bare. Then
// turn each ring of fibres a little further round the wire than the last.
function tail(k: BodyKit) {
  const pin: V = [.136, 2.35, 2.503];
  k.spring('tail', pin, { axis: [0, .253, 1], rear: -.734, force: [-.41, .218, 0], flutter: .086,
    hz: 2.77, damping: .26, limit: .91, move: m => .71 * Math.sin(m.horn * 22) }, () => {
    const at = (t: number) => add(pin, [-.27 * t * t, .734 * t + .417 * t * t, .543 * Math.sin(2.617 * t)]);
    const radial = (t: number, a: number): V => {
      const b = Math.atan2(1.421 * Math.cos(2.617 * t), .734 + .834 * t);
      return [Math.cos(a), -Math.sin(a) * Math.sin(b), Math.sin(a) * Math.cos(b)];
    };
    const steps = k.pick(52, 24, 7);
    k.both(s => {
      if (k.lod === 2 && s < 0) return;
      const wire: V[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        wire.push(add(at(t), radial(t, 5.75 * tau * t), k.lod === 2 ? 0 : s * .034));
      }
      k.path(s < 0 ? steel : 'metal_dark', wire, k.pick(.036, .038, .08), k.pick(5, 4, 4));
    });
    if (!k.lod) k.hoop(steel, 'z', at(1), .059, .023, 12);
    if (k.lod === 2) k.nap(sable, [1.72, .373, .91], mat => {
      const core = Array.from({ length: 6 }, (_, i) => at(.187 + i * .154));
      k.path(mat, core, .214, 6, .147);
    });
    const n = k.pick(19, 13, 5), m = k.pick(12, 7, 4);
    for (let i = 0; i < n; i++) {
      const t = .187 + .757 * i / (n - 1), p = at(t), width = k.pick(.036, .057, .122) * (1 - .204 * t);
      for (let j = 0; j < m; j++) {
        const q = radial(t, tau * (j + .327 * i + .12 * Math.sin(i * 78 + j * 39)) / m), length = .289 - .091 * t + .023 * Math.cos(i * 41 + j * 9);
        k.bundle(j % 3 ? sable : ebony, add(p, q, .026), add(p, q, length), q, width * .388, width,
          k.pick(i % 3 ? 3 : 4, 4, 3), !k.lod && (i + 3 * j) % 5 === 0 ? 1 : 0);
      }
    }
  });
}

function scrub(k: BodyKit, [x, y, z]: V, big: boolean) {
  const length = big ? 1.652 : .8, half = big ? .318 : .174, h = big ? .251 : .182;
  stock(k, [x, y, z], length, half * 2, h, true);
  const n = big ? k.pick(15, 11, 8) : k.pick(8, 6, 5), m = big ? k.pick(4, 3, 1) : k.pick(3, 2, 1);
  const pitch = length / n, b = y - h / 2 - .004;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const u = 2 * i / (n - 1) - 1, v = (2 * j + 1) / m - 1, t = Math.sin(i * 101 + j * 61);
    const a = x + u * length * (big ? .419 : .49 - .53 / n), c = z + v * half * .818;
    const cut: V = big
      ? [a + u * .083 + .026 * Math.sign(u), b - .341 - .112 * Math.sin(Math.abs(u) * Math.PI) + .063 * Math.abs(u) + .012 * t, c - .136 + v * .052]
      : [x + u * (.451 - pitch * .78), b - .242 - .032 * u * u + .008 * t, c + v * .047];
    const tone = big ? Math.abs(u) < .293 ? ebony : (j + i * 4) % 5 ? honey : copper : (i + j) % 3 ? chestnut : copper;
    const edge = !j || j === m - 1 || !i || i === n - 1;
    k.bundle(tone, [a, b, c], cut, down, pitch * .323, pitch * ((big ? .696 : .634) + .049 * t),
      k.pick(edge ? 7 : 5, 5, 4), k.lod || !edge ? 0 : i % 4 ? 2 : 4, !k.lod && !j);
  }
}

function sweep(k: BodyKit, s: number) {
  const x = s * 1.25, pin: V = [x, 1.19, -1.79], frontHub = s < 0 ? -1 : 1;
  // The curved runner fits inside the rim at either lock. It stays with the axle
  // when the tyre drops. Only the slider and the brush take the stroke.
  const parent = 'runner' + s;
  k.spring(parent, pin, { frontHub }, () => {
    const a = s * .501;
    k.path('primary', [[a, 1.19, -1.79], [a, 1.854, -1.79], [a, 1.921, -1.94], [a, 1.91, -2.191],
      [a, 1.687, -2.503], [a, 1.439, -2.621], [a, 1.19, -2.654]], .043);
    k.tube(steel, [a, 1.19, -1.79], [a, 1.351, -1.79], .046);
    if (!k.lod) k.path(steel, [[a, 1.692, -2.541], [a, 1.441, -2.659], [a, 1.19, -2.691]], .018);
  });
  k.spring('paw' + s, pin, { parent, hz: 4.54, damping: .528, limit: .374, low: -.246,
    move: m => .64 * (s < 0 ? m.frontLeft : m.frontRight) + .197 * Math.sin(m.spin * .68) * Math.min(1, Math.abs(m.speed) * .4)
      + (m.horn ? .411 * Math.sin(14 * m.horn) : 0) }, () => {
    k.rotate(pin, [-1.247, 0, 0], () => {
      scrub(k, [x, 2.545, -1.79], false);
      k.path('primary', [[s * .531, 1.961, -1.79], [s * .531, 2.336, -1.79],
        [s * .654, 2.556, -1.79], [x, 2.556, -1.79]], .049);
      k.box('metal_dark', [s * .524, 2.094, -1.79], [.101, .304, .147]);
      for (const t of [-1, 1]) k.bolt([x + t * .232, 2.636, -1.79], [0, 1, 0], .033);
      k.tube(steel, [s * .79, 2.556, -1.79], [s * .918, 2.556, -1.79], .063);
      if (!k.lod) k.sign('top', [x, 2.637, -1.79], [.554, .16], beech, p => {
        for (let j = 0; j < 5; j++) {
          const y = 8 + j * 18;
          p.line('#b97840', 2.9, [0, y], [16, y + 2], [61, y - 1], [73, y + .5 * j], [100, y]);
        }
      });
    });
  });
  k.spring('mud' + s, [x, 1.554, -2.803], { parent, drift: [s * 1.361, 1.292, -1.146], flutter: 1.1 }, () => {
    for (let i = 0; i < k.pick(7, 4, 1); i++) {
      k.tube(mud, [x + s * .085 * (i % 4), 1.5 + i * .026, -2.789],
        [x + s * (i % 4) * .103, 1.586 + i * .021, -2.843 - .046 * (i % 3)], .047 - .004 * i, .016, 5);
    }
  });
}

function back(k: BodyKit) {
  const centre: V = [0, 2.567, 1.507];
  k.rotate(centre, [.293, 0, 0], () => {
    k.box('primary', [0, 2.477, 1.507], [1.441, .176, 1.981], .061);
    k.spring('back', centre, { lose: 10.5, toss: [-2.301, 3.483, 2.951], off: [[0, .15, 380, 37, .55, 'thump']] }, () => {
      k.box(beech, [0, 2.632, 1.507], [1.397, .128, 1.924], .039);
      const n = k.pick(12, 9, 4), m = k.pick(8, 5, 3);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const u = (2 * j + 1) / m - 1, z = .557 + (i + .25 + .443 * (j & 1)) * 1.893 / n;
        const x = .669 * u, h = 3.238 - .111 * u * u + .021 * Math.sin(i * 76 + j * 43);
        const edge = i === n - 1 || !j || j === m - 1;
        k.dark(.84 + .071 * ((i + j) % 3), () => k.bundle((i * 2 + j) % 3 ? bassine : sable,
          [x, 2.698, z], [x * 1.119, h, z + .331 - .052 * u * u], up, .391 / m, .918 / m,
          k.pick(edge ? 7 : 5, 5, 4), k.pick(edge ? 2 : 0, i === n - 1 ? 1 : 0, 0), !k.lod && edge));
      }
    });
    k.reveal('back', () => k.sign('top', centre, [1.362, 1.885], '#f5d493', p => {
      for (const [x, y] of [[25, 19], [72, 32], [31, 61], [76, 79]]) {
        p.disc('#a15b2c', x - 1, y + 5, 15, 8);
        p.disc(mud, x, y + 4, 14, 7);
        p.disc(mud, x, y, 8, 5);
        for (const u of [-1.5, -.5, .5, 1.5]) p.disc(mud, x + u * 9, y - 10 + u * u * 2, 4, 3.64);
      }
    }));
  });
}

function shear(k: BodyKit, mat: string, a: V, b: V, axis: V, r: number, fly: number, neck = .713) {
  const p = Math.sin(417 * b[0] + 1061 * b[1] - 773 * b[2]);
  k.dark(.863 + .122 * p, () => k.bundle(mat, a, add(b, axis, .008 * p), axis, neck * r, r * (1 + .044 * p),
    k.pick(5, 4, 3), k.lod ? 0 : fly));
}

// Each flap swings on the fold. Its leather piping follows the same sections as
// the backing. Stagger the rows of short black pile down towards the point.
function ear(k: BodyKit, s: number) {
  const pin: V = [s * 1.313, 3.529, -2.437];
  k.nap(ebony, [3, .41, 1.96], mat => k.loft(mat, [[-2.563, 3.488, 3.594, .269, .046, s * 1.279],
    [-2.398, 3.323, 3.69, .352, .117, s * 1.301], [-2.207, 3.23, 3.64, .274, .106, s * 1.326],
    [-1.931, 3.22, 3.378, .196, .064, s * 1.321]], k.pick(2, 1, 1)));
  k.spring('ear' + s, pin, { axis: [.91, -.12 * s, .522 * s], force: [.14 * s, .153, -.114], rear: .058 * s,
    hz: 3.11 + s * .171, damping: .204, wind: .081, flutter: .048, horn: .367, limit: .49, low: -.078 }, () => {
    k.rotate(pin, [0, -.418 * s, 0], () => {
      const flap = [[2.659, 2.727, 1.398, .025], [2.712, 2.748, 1.398, .087], [3.406, 2.631, 1.351, .291],
        [3.552, 2.591, 1.319, .318], [3.652, 2.529, 1.317, .247], [3.696, 2.484, 1.342, .154]];
      k.rotate([0, 0, 0], [-tau / 4, 0, 0], () => {
        k.nap(ebony, [s * 5.16, .033, 1.981], mat => k.loft(mat,
          flap.map(([y, d, x, width]) => [y, d - .097, d, width, .031, s * x]), 1));
      });
      const edge = (a: number) => flap.map(([y, d, x, width]): V => [s * (x + a * (width - .006)), y, .011 - d]);
      const one = edge(1);
      k.path('#4d261c', [...one, ...edge(-1).reverse(), one[0]], k.pick(.019, .022, .029), k.pick(5, 4, 3));
      const rows = k.pick(4, 2, 1);
      const point = (u: number, t: number, dz: number): V => [
        s * (1.311 + .088 * t + u * (.289 - .265 * t)), 3.659 - .941 * t - .127 * u * u * (1 - t),
        -2.549 - .262 * t + .066 * t * t - dz - .046 * u * u * (1 - t),
      ];
      for (let j = 0; j < rows; j++) {
        const t = j / rows, n = Math.round((1 - t * .712) * k.pick(15, 9, 5));
        for (let i = 0; i < n; i++) {
          const u = (2 * i + 1) / n - 1, reach = (j + 1) / rows;
          const to = reach + (1 - reach) * (.039 + .076 * Math.sin(i * 19.23 + j * 11.71));
          shear(k, ebony, point(u, t, .026), point(u, to, .042 + .011 * (i % 3)), down,
            (.396 - .277 * t) / n, j === rows - 1 ? 2 : 1, .849);
        }
      }
    });
  });
}

function chops(k: BodyKit, s: number) {
  // Close-cut velvet below the eye, on the jowls and above the lid.
  const n = k.pick(8, 6, 3);
  for (let i = 0; i < n; i++) {
    const u = (2 * i + 1) / n - 1, x = .945 + .263 * u;
    const y = 2.494 + .092 * (u > 0 ? u : -u * .621);
    const a = 2.678 + .166 * u * u;
    shear(k, sable, [s * x, a, -2.539], [s * (x + .035), y, -2.638], down, .361 / n, 1);
    const h = 3.12 + .031 * s + .067 * (1 - u * u) + .023 * u;
    shear(k, i % 3 ? copper : honey, [s * (.915 + .144 * u), 3.021 + .019 * s, -2.683],
      [s * (.933 + .153 * u), h, -2.699], up, .277 / n, 2);
  }
  const m = k.pick(4, 3, 2);
  for (let i = 0; i < m; i++) {
    const u = (2 * i + 1) / m - 1, y = 2.425 + .105 * u;
    shear(k, i ? copper : chestnut, [s * .747, y, -2.656], [s * (1.271 + .065 * u - .056 * u * u), y + .072, -2.663],
      [s, 0, 0], .163 / m, 4);
  }
  const l = k.pick(7, 5, 3);
  for (let i = 0; i < l; i++) {
    const u = i / (l - 1), x = .811 + .413 * u;
    shear(k, i % 3 ? chestnut : copper, [s * (x - .054 * u), 2.357, -2.641],
      [s * (x + .071 * u), 2.016 + .043 * u, -2.798 + .071 * u], down, .402 / l, 4);
  }
  // Rake the muzzle out and up from the smooth beech.
  k.nap(copper, [s * 3.144, .02, -1.58], mat => k.oval(mat, [s * .573, 2.297, -2.865], [.292, .14, .24], k.pick(10, 7, 4)));
  const b = k.pick(9, 6, 3);
  for (let i = 0; i < b; i++) {
    const u = (2 * i + 1) / b - 1;
    const y = 2.356 + .139 * Math.sqrt(1 - u * u) - .027 * u;
    for (let j = 0; j < (k.lod ? 1 : 2); j++) {
      const z = -3.113 + .145 * j + .107 * u * u;
      shear(k, i % 5 ? copper : honey, [s * (.566 + .231 * u), 2.188, z + .021],
        [s * (.582 + .258 * u), y, z], up, .465 / b, 2);
    }
  }
}

function crown(k: BodyKit) {
  const m = k.pick(5, 3, 1);
  for (let j = 0; j < m; j++) {
    const n = j ? k.pick(10, 6, 4) : k.pick(22, 13, 7);
    for (let i = 0; i < n; i++) {
      const u = (2 * i + 1) / n - 1, v = j / m, x = u * (1.13 - .312 * v);
      const z = -2.557 + 1.598 * v, y = 3.433 - .046 * u * u + .031 * Math.cos(i * 132 + j * 83);
      shear(k, i % 4 ? sable : bassine, [x, j ? 3.246 : 3.136, z], [1.021 * x, y, z + (j ? .171 : -.034)], up, 1.531 / n, j ? 0 : 4);
    }
  }
}

function muzzle(k: BodyKit) {
  const n = k.pick(12, 10, 6);
  // The wide flat forehead leaves the road open between the eyes.
  k.nap(sable, [4, .21, 1.66], mat => k.loft(mat, [[-2.538, 3.114, 3.259, 1.061, .062], [-2.321, 3.09, 3.362, 1.314, .147],
    [-1.553, 3.091, 3.391, 1.366, .166], [-.643, 3.042, 3.376, 1.191, .129]], 2));
  k.nap(bassine, [3.96, .18, 2.217], mat => k.loft(mat, [[-2.813, 2.088, 2.398, .836, .141], [-2.537, 2.032, 2.444, 1.31, .154],
    [-2.318, 2.039, 2.441, 1.406, .15], [-.784, 2.128, 2.43, .805, .117]], 2));
  k.outside(() => {
    k.box('glass', [0, 2.754, -2.377], [1.492, .676, .045]);
    k.both(s => {
      const x = s * .925;
      k.nap(sable, [s * 4.611, .208, 2.115], mat => k.loft(mat, [[-2.597, 2.346, 3.114, .269, .101, s * .931], [-2.424, 2.305, 3.336, .289, .137, s * .972],
        [-2.298, 2.532, 3.386, .341, .147, s * .972], [-1.723, 2.534, 3.339, .339, .14, s * .967],
        [-.912, 2.53, 3.178, .281, .143, s * .884]], 2));
      ear(k, s); chops(k, s);
      k.oval(black, [x, 2.842, -2.551], [.231, .218, .095], n);
      k.oval('lamp_head', [x, 2.849, -2.608], [.161, .149, .069], n);
      k.oval('#4d261c', [x - s * .014, 2.835, -2.643], [.137, .131, .065], n);
      k.oval(rubber, [x - s * .029, 2.834, -2.678], [.108, .108, .047], n);
      k.oval('lamp_head', [x - s * .081, 2.834, -2.721], [.035, .037, .016], 7);
      // Hang the flat upper lid low over the lamp, a whisker lower on the inside.
      k.rotate([x, 2.848, -2.59], [0, 0, s * .091], () => {
        k.loft(coat, [[-2.741, 2.883, 2.916, .168, .014, x], [-2.691, 2.884, 2.998, .222, .018, x],
          [-2.602, 2.89, 3.116, .241, .036, x], [-2.529, 2.897, 3.142, .269, .055, x]]);
        if (k.lod < 2) k.path(black, [[x - .217, 2.887, -2.66], [x - .158, 2.887, -2.74],
          [x + .158, 2.887, -2.74], [x + .217, 2.887, -2.66]], .013, 5);
      });
    });
  });
  crown(k);
  const bib = k.pick(15, 11, 7);
  for (let i = 0; i < bib; i++) {
    const u = (2 * i + 1) / bib - 1, x = .649 * u, d = .022 * Math.cos(i * 41);
    k.bundle(i % 4 ? sable : bassine, [x, 2.116, -2.421], [x * 1.097, 1.428 + .469 * u * u + d, -2.619],
      down, .482 / bib, .86 / bib, k.pick(6, 5, 4), k.pick(2, 0, 0));
  }
  k.tube(steel, [0, 2.203, -2.441], [0, 2.203, -2.729], .084);
  k.spring('whiskers', [0, 2.203, -2.559], { axis: [0, 0, 1], force: [.13, .096, -.063],
    hz: 3.49, damping: .017, limit: .198, move: m => m.horn ? .146 * Math.sin(16 * m.horn) : 0 }, () => {
    scrub(k, [0, 2.146, -2.845], true);
    if (!k.lod) k.sign('front', [0, 2.136, -3.166], [1.36, .137], beech, p => {
      for (let j = 0; j < 5; j++) {
        const y = 14 + 20 * j;
        p.line('#c87a39', 3.1, [0, y], [22, y - 5], [55, y], [76, y + j * 2], [100, y - 1]);
      }
      p.disc('#a86337', 27, 29, 6, 8);
      p.disc('#ffca72', 26, 28, 4, 5);
    });
    k.both(s => k.bolt([s * .593, 2.157, -3.169], [0, 0, -1], .041));
  });
  k.nap(ebony, [2.6, .193, 1.737], mat => k.loft(mat, [[-3.235, 2.234, 2.412, .329, .082],
    [-2.984, 2.221, 2.473, .453, .118], [-2.342, 2.267, 2.433, .585, .108]]));
  k.oval(rubber, [0, 2.331, -3.129], [.374, .181, .185], n);
  k.both(s => {
    k.oval(black, [s * .162, 2.351, -3.288], [.085, .047, .03], n);
    k.box(rubber, [s * 1.056, 2.235, 2.44], [.409, .244, .181], .044);
    k.box('lamp_brake', [s * 1.056, 2.286, 2.538], [.313, .082, .044], .012);
    k.box('lamp_tail', [s * 1.056, 2.184, 2.538], [.313, .082, .044], .012);
    k.box('lamp_reverse', [s * .782, 2.182, 2.542], [.136, .081, .036], .011);
    k.box('lamp_indicator', [s * .782, 2.286, 2.542], [.136, .081, .036], .011);
  });
}

function handle(k: BodyKit) {
  k.box('secondary', [0, 3.113, -.121], [1.22, .198, 1.142], .057);
  k.box('primary', [0, 3.222, -.1], [1.389, .113, 1.29], .04);
  if (!k.lod) k.both(s => {
    for (const z of [-.619, .408]) k.bolt([s * .583, 3.281, z], [0, 1, 0], .031);
  });
  const a: V = [0, 3.371, -.608], b: V = [0, 3.551, .869];
  k.tube(steel, [0, 3.284, -.498], [0, 3.392, -.498], .196, .17, k.pick(16, 10, 6));
  k.tube(beech, a, b, .121, .087, k.pick(16, 10, 6));
  k.hoop(beech, 'x', [0, 3.57, 1.027], .156, .073, k.pick(22, 14, 8));
  if (!k.lod) {
    k.hoop(steel, 'x', [0, 3.57, 1.027], .103, .028, 21);
    k.tube('secondary', [0, 3.409, -.285], [0, 3.418, -.214], .119, .118, 14);
  }
  k.tube('accent', a, [0, 3.395, -.391], .129, .114);
  gull(k, [0, 3.498, -.433], p => {
    const ball = add(p, [0, -.074, -.047]);
    k.oval('#b2ce25', ball, [.09, .09, .09], k.pick(12, 8, 6));
    if (!k.lod) k.hoop(straw, 'x', ball, .088, .009, 14);
  });
}

export default {
  id: 'paws', name: 'Brushweiler', frames: ['pogo'],
  line: 'He checks every boot at the gate.',
  paint: ['#9d1d23', '#2e2220', '#cf712c'],
  horn: [[0, .59, 814, 2923, .297, 'noise'], [.295, .387, 1110, 184, .46, 'noise'],
    [.581, .121, 149, 57, .335, 'thump'], [.754, .067, 305, 584, .471, 'horn'],
    [.807, .111, 569, 243, .399, 'horn'], [.789, .115, 1486, 786, .235, 'noise']],
  draw(k) {
    k.deck('primary', 1.97, false);
    k.box('primary', [0, 2.166, .03], [2.64, .196, 4.94], .068);
    k.both(s => {
      stock(k, [s * .997, 2.282, .047], 4.78, .766, .496);
      broom(k, s);
      k.box('primary', [s * 1.308, 2.057, .031], [.17, .044, 4.473], .011);
      sweep(k, s);
      if (k.lod < 2) for (const z of [-2.217, -1.552, 2.19]) {
        k.box(steel, [s * 1.384, 2.282, z], [.029, .459, .071], .012);
        for (const y of [2.134, 2.43]) k.bolt([s * 1.395, y, z], [s, 0, 0], .026);
      }
      k.number(face(s), [s * 1.414, 2.282, -1.886], .499);
      k.box(beech, [s * 1.371, 2.282, .319], [.043, .488, 3.631], .016);
      k.name(face(s), [s * 1.395, 2.282, .319], [3.587, .463], 'paws', beech);
    });
    k.box('secondary', [0, 2.19, 2.483], [2.459, .29, .115], .027);
    k.tube(steel, [-1.328, 2.089, 2.537], [1.328, 2.089, 2.537], .048);
    back(k); tail(k); muzzle(k); handle(k);
  },
} satisfies Body;
