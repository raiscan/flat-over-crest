/** All the nap grows out of three sizes of the same stock. A tall patch in each outside row
 * stands up to a point. The driver sits between them, well down behind the brushes. */
import { face, type Body, type BodyKit, type V } from '../body.ts';
import { add, tau } from '../kit.ts';
import { gull } from '../gull.ts';

const beech = '#e7ac61', copper = '#bd511a', rust = '#803619', tip = '#ec852c', straw = '#ffcb75';
const mud = '#552b1a', blue = '#103986', steel = 'metal_bright', rubber = 'trim';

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

// A bundle tapers towards its saw cut. Reverse the winding for the three underneath.
function tuft(k: BodyKit, mat: string, root: V, end: V, w: number, d: number) {
  k.rail(mat, [root, end].map(([x, y, z], i) => {
    const a = w * (i ? .853 : 1), b = d * (i ? .737 : 1) * Math.sign(end[1] - root[1]);
    const ring: V[] = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]];
    if (!k.lod) {
      ring[0][2] -= b * .36; ring[2][2] += b * .36;
      ring.splice(3, 0, [x + a * .4, y, z - b]);
      ring.splice(1, 0, [x - a * .4, y, z + b]);
    }
    return ring;
  }));
}

function flank(k: BodyKit, s: number) {
  const n = k.pick(23, 16, 11), m = k.pick(8, 5, 4);
  const peak = Math.round(.18 * (n - 1)), crown = Math.round(.714 * (m - 1));
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), z = -2.164 + 4.408 * u;
    for (let j = 0; j < m; j++) {
      const v = 2 * j / (m - 1) - 1, edge = j === m - 1;
      const ear = Math.max(0, 1 - Math.abs(i - peak) * 6.9 / (n - 1) - Math.abs(j - crown) * 1.68 / (m - 1));
      const r = 1 + .306 * v, h = .712 - .27 * u + ear * .754 - .076 * v * v;
      const root: V = [s * r, 2.4, z], x = s * (r + .064 + .15 * v + .132 * ear);
      const end: V = [x, 2.407 + h + .023 * Math.sin(2 * i + j), z + .187 + u * .312 + ear * .171];
      const mat = ear > .19 && v < .32 ? rust : (i + j * 3) % 7 === 1 ? tip : copper;
      const w = .351 / (m - 1), d = 2.32 / (n - 1);
      k.dark(.798 + .053 * ((i * 7 + j * 11) % 5), () => tuft(k, mat, root, end, w, d));
      if (edge && k.lod < 2) {
        // Broad cuts of light and dark on the outboard face. Reuse the same two prints.
        const cut = ([x, y, z]: V, t: number): V[] => [1, -1].map(f =>
          [x + s * (w * (1 - .147 * t) + .002), y, z + (.18 + .76 * f) * s * d * (1 - .263 * t)]);
        k.drape([cut(end, 1), cut(root, 0)], [.159, .641], i % 3 ? copper : rust, p => {
          for (let j = 0; j < 14; j++) {
            const a = j * 7.2;
            p.box([tip, '#e89a51', '#fbb866', copper, rust][j % 5], a, 0, 6, 84 - (j % 4) * 6);
            p.box(rust, a, 82 - (j % 3) * 4.5, 7.7, 18);
          }
        });
      }
    }
  }
}

// Wind each ring of tufts a little further round the wire.
function tail(k: BodyKit) {
  const pin: V = [.136, 2.35, 2.503], wire = [pin], n = k.pick(31, 21, 12);
  k.spring('tail', pin, { axis: [0, .253, 1], rear: -.635, force: [-.41, .218, 0], flutter: .086,
    hz: 2.77, damping: .26, limit: .91, move: m => .71 * Math.sin(m.horn * 22) }, () => {
    k.rotate(pin, [0, .696, 0], () => {
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = tau * (.947 * t - .236), r = .592 - .441 * t;
        const p: V = [pin[0], 3.184 + r * Math.sin(a), 2.723 + r * Math.cos(a)];
        wire.push(p);
        const m = k.pick(7, 5, 0), length = .18 - t * .068;
        for (let j = 0; j < m; j++) {
          const b = tau * (j + .3 * i) / m, d = length * Math.sin(b);
          const end: V = add(p, [length * Math.cos(b), d * Math.sin(a), d * Math.cos(a)]);
          k.tube(i > n * .82 ? straw : j % 3 ? copper : tip, p, end, .063, .028, k.pick(5, 4, 4));
        }
      }
      k.path(k.lod < 2 ? rust : copper, wire, k.pick(.085, .101, .154), k.pick(8, 6, 4), .066);
    });
  });
}

function scrub(k: BodyKit, [x, y, z]: V, big: boolean) {
  const length = big ? 1.652 : .8, half = big ? .318 : .174, h = big ? .251 : .182;
  stock(k, [x, y, z], length, half * 2, h, true);
  const n = big ? k.pick(15, 13, 8) : k.pick(8, 7, 5), m = k.pick(5, 3, 1);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const u = 2 * i / (n - 1) - 1, v = (2 * j + 1) / m - 1;
    const a = x + u * length * (big ? .422 : .49 - .53 / n), b = y - h * .366, c = z + v * half * .86;
    const w = .464 * length / (n - 1), d = .87 * half / m;
    const root: V = [a, b, c], end: V = big
      ? [a + u * .083 + .029 * Math.sign(u), b - .568 + .135 * Math.abs(u), c - .136 + v * .049]
      : [x + u * (.467 - w * .92), b - .286 - k.pick(.078, .073, .056) * u * u, c + v * .042];
    const mat = big ? ((j + i * 4) % 5 ? tip : straw) : ((i + j) % 3 ? rust : copper);
    tuft(k, mat, root, end, w, d);
    if (big && !j && k.lod < 2) {
      const cut = ([px, py, pz]: V, t: number): V[] => [1, -1].map(f =>
        [px + (f * .648 + .3) * w * (1 - t * .147), py, pz - d * (1 - t * .263) - .002]);
      k.drape([cut(root, 0), cut(end, 1)], [.096, .548], i % 4 ? tip : straw, p => {
        for (let l = 0; l < 6; l++) {
          p.box(copper, l * 17, 0, 16, 15 + 5 * (l % 4));
          p.box(l % 2 ? straw : '#f3923f', l * 17 + 6, 15 + 6 * l, 6, 84 - 6 * l);
        }
      });
    }
  }
}

function sweep(k: BodyKit, s: number) {
  const x = s * 1.25, pin: V = [x, 1.19, -1.79], frontHub = s < 0 ? -1 : 1;
  // The curved runner fits inside the rim at either lock. It stays with the axle
  // when the tyre drops. Only the slider and the brush take the stroke.
  const parent = 'runner' + s;
  k.spring(parent, pin, { frontHub }, () => {
    const a = s * .501;
    k.path('secondary', [[a, 1.19, -1.79], [a, 1.854, -1.79], [a, 1.921, -1.94], [a, 1.91, -2.191],
      [a, 1.687, -2.503], [a, 1.439, -2.621], [a, 1.19, -2.654]], .043);
    k.tube(steel, [a, 1.19, -1.79], [a, 1.351, -1.79], .046);
    if (!k.lod) k.path(steel, [[a, 1.691, -2.541], [a, 1.441, -2.659], [a, 1.19, -2.691]], .018);
  });
  k.spring('paw' + s, pin, { parent, hz: 4.54, damping: .528, limit: .374, low: -.246,
    move: m => .64 * (s < 0 ? m.frontLeft : m.frontRight) + .197 * Math.sin(m.spin * .68) * Math.min(1, Math.abs(m.speed) * .4)
      + (m.horn ? .411 * Math.sin(14 * m.horn) : 0) }, () => {
    k.rotate(pin, [-1.247, 0, 0], () => {
      scrub(k, [x, 2.545, -1.79], false);
      k.path('accent', [[s * .531, 1.961, -1.79], [s * .531, 2.336, -1.79],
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
      const m = k.pick(14, 10, 5);
      for (let i = 0; i < m; i++) {
        const z = .597 + i * 1.856 / (m - 1);
        k.rail(i % 3 ? copper : tip, [0, 1].map(t => {
          const y = 2.677 + t * (.285 + .103 * i / m), a = z + .287 * t, w = .65 + .05 * t, d = (.95 - .312 * t) / m;
          return [[-w, y, a + d], [w, y, a + d], [w, y, a - d], [-w, y, a - d]];
        }));
      }
    });
    k.reveal('back', () => k.sign('top', centre, [1.362, 1.885], '#60bcff', p => {
      for (const [x, y] of [[25, 19], [72, 32], [31, 61], [76, 79]]) {
        p.disc('#a15b2c', x - 1, y + 5, 15, 8);
        p.disc(mud, x, y + 4, 14, 7);
        p.disc(mud, x, y, 8, 5);
        for (const u of [-1.5, -.5, .5, 1.5]) p.disc(mud, x + u * 9, y - 10 + u * u * 2, 4, 3.64);
      }
    }));
  });
}

function muzzle(k: BodyKit) {
  // The pad below the nose holds the swivel. The wood can rock without losing its button.
  k.loft('primary', [[-3.169, 2.304, 2.397, .124, .041], [-2.684, 2.225, 2.431, .449, .081],
    [-2.414, 2.124, 2.455, .827, .105], [-1.829, 2.131, 2.416, .735, .077], [-.914, 2.152, 2.388, .614, .106]]);
  // A comb let into the top of the bonnet.
  if (k.lod < 2) for (let j = 0; j < 7; j++) {
    const z = -2.213 + .143 * j;
    k.box('secondary', [0, 2.446 - .0069 * j, z], [.588 + .044 * j, .021, .077]);
    k.box(rubber, [0, 2.452 - .0069 * j, z - .011], [.51 + .044 * j, .019, .035]);
  }
  // The number plate under his chin faces the crowd when he sits up.
  const chin: V = [0, 1.637, -2.413];
  k.box('primary', [0, 1.856, -2.366], [.511, .411, .138], .036);
  if (!k.lod) for (let j = 0; j < 4; j++) k.box(steel, [0, 1.77 + j * .071, -2.436], [.421, .027, .018]);
  k.rotate(chin, [-.668, 0, 0], () => {
    k.box('secondary', chin, [.754, .224, .127], .029);
    k.plate('front', add(chin, [0, 0, -.067]), 'ST4Y', .726);
  });
  k.tube(steel, [0, 2.243, -2.441], [0, 2.243, -2.729], .081);
  k.spring('whiskers', [0, 2.243, -2.559], { axis: [0, 0, 1], force: [.13, .096, -.063],
    hz: 3.49, damping: .017, limit: .198, move: m => m.horn ? .146 * Math.sin(16 * m.horn) : 0 }, () => {
    scrub(k, [0, 2.226, -2.845], true);
    k.both(s => {
      k.bolt([s * .593, 2.237, -3.164], [0, 0, -1], .041);
      if (!k.lod) k.tube(rust, [s * .38, 2.186, -3.163], [s * .686, 2.186, -3.163], .005);
    });
  });
  k.oval(rubber, [0, 2.363, -3.087], [.294, .153, .207], k.pick(16, 10, 6));
  k.both(s => {
    const x = s * .88, n = k.pick(16, 12, 6);
    if (k.lod < 2) {
      k.oval('#171313', [s * .142, 2.374, -3.254], [.071, .046, .031], n);
      k.tube('accent', [s * .437, 2.422, -2.39], [s * .557, 2.411, -1.006], .039, .023);
    }
    k.oval(rust, [x, 2.711, -2.127], [.311, .306, .261], n);
    k.tube(steel, [x, 2.711, -2.172], [x, 2.711, -2.347], .223, .21, n);
    k.tube('lamp_head', [x, 2.711, -2.345], [x, 2.711, -2.387], .179, .16, n);
    k.oval(rubber, [x - s * .033, 2.704, -2.387], [.129, .133, .061], n);
    if (k.lod < 2) k.oval('lamp_head', [x - s * .074, 2.746, -2.44], [.035, .037, .016], 7);
    for (let i = -2; i <= 2; i++) {
      const u = .107 * i;
      tuft(k, i % 2 ? straw : tip, [x + s * u, 2.861 + u * .073, -2.258],
        [x + s * u * 1.27, 3.012 + u * .213 + .028 * (i % 2), -2.385], .066, .07);
    }
    k.box(rubber, [s * 1.056, 2.235, 2.44], [.409, .244, .181], .044);
    k.box('lamp_brake', [s * 1.056, 2.286, 2.538], [.313, .082, .044], .012);
    k.box('lamp_tail', [s * 1.056, 2.184, 2.538], [.313, .082, .044], .012);
    if (k.lod < 2) {
      k.box('lamp_indicator', [s * 1.211, 2.234, 2.55], [.043, .172, .042], .009);
      k.box('lamp_reverse', [s * .913, 2.184, 2.55], [.056, .073, .04], .01);
    }
  });
}

function handle(k: BodyKit) {
  k.box('secondary', [0, 3.166, -.121], [1.22, .128, 1.142], .057);
  k.box('primary', [0, 3.222, -.1], [1.389, .113, 1.29], .04);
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
  id: 'paws', name: 'Wipe Your Paws', frames: ['pogo'],
  line: "They had the yard done on Tuesday. He's done it again.",
  paint: ['#0f4aab', '#1565cd', '#ffca4e'],
  horn: [[0, .59, 814, 2923, .297, 'noise'], [.295, .387, 1110, 184, .46, 'noise'],
    [.581, .121, 149, 57, .335, 'thump'], [.754, .067, 305, 584, .471, 'horn'],
    [.807, .111, 569, 243, .399, 'horn'], [.789, .115, 1486, 786, .235, 'noise']],
  draw(k) {
    k.deck('primary', 1.97, false);
    k.box('primary', [0, 2.166, .03], [2.64, .196, 4.94], .068);
    k.both(s => {
      stock(k, [s * .997, 2.311, .047], 4.78, .766, .29);
      flank(k, s);
      sweep(k, s);
      k.box('secondary', [s * 1.317, 2.124, .024], [.121, .09, 4.593], .028);
      k.box('accent', [s * 1.369, 2.141, .024], [.043, .023, 4.448]);
      if (k.lod < 2) for (const z of [-2.181, 1.633, 2.194]) {
        k.bolt([s * 1.376, 2.311, z], [s, 0, 0], .037);
        k.box(steel, [s * 1.385, 2.242, z], [.016, .218, .107], .006);
      }
      k.number(face(s), [s * 1.386, 2.314, -1.886], .373);
      k.words(face(s), [s * 1.386, 2.314, -.053], [s < 0 ? 2.732 : 1.726, .26],
        s < 0 ? 'WIPES ITS FEET' : 'ALL FOUR', blue, '#fff3ca');
    });
    k.box('secondary', [0, 2.19, 2.483], [2.459, .29, .115], .027);
    k.tube(steel, [-1.328, 2.089, 2.537], [1.328, 2.089, 2.537], .048);
    k.box(rubber, [0, 1.982, 2.528], [.763, .284, .074], .022);
    k.plate('back', [0, 1.951, 2.568], 'ST4Y', .726);
    back(k); tail(k); muzzle(k); handle(k);
  },
} satisfies Body;
