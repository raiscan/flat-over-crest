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

function wing(k: BodyKit, s: number) {
  function fold(mat: string, sections: number[][]) {
    const n = k.pick(28, 16, 6);
    if (k.lod === 2) sections = sections.filter((_, i) => !(i % 2) || i === sections.length - 1);
    k.rail(mat, sections.map(([z, lo, hi, at, w]) => Array.from({ length: n }, (_, i): V => {
      const a = Math.PI * 2 * i / n, t = Math.sin(a), cross = Math.max(0, z - 2.43);
      return [s * (at - .22 * t * w) + w * (mat === blue ? .643 : .908) * Math.cos(a), (lo + hi + t * (hi - lo)) / 2 + .125 * s * cross, z];
    })));
  }
  function cover() {
    fold(blue, [
      [-1.183, 2.119, 2.367, .981, .152], [-1.043, 1.961, 2.596, 1.034, .321],
      [-.794, 1.697, 2.811, 1.067, .427], [-.44, 1.419, 2.946, 1.07, .509],
      [.11, 1.336, 3.016, 1.098, .551], [.702, 1.473, 3.077, 1.127, .492],
      [1.057, 1.812, 3.081, 1.136, .457], [1.277, 1.976, 3.084, 1.127, .431],
      [1.536, 2.09, 3.086, 1.103, .393], [1.918, 2.124, 3.121, 1.07, .352],
      [2.278, 2.218, 3.192, .991, .276], [2.634, 2.477, 3.298, .677, .201],
      [2.732, 2.965, 3.209, .602, .117], [2.846, 3.113, 3.153, .512, .031],
    ]);
    fold(white, [
      [-1.143, 2.315, 2.572, 1.102, .097], [-1.039, 2.068, 2.878, 1.091, .282],
      [-.839, 2.19, 3.198, 1.115, .384], [-.558, 2.198, 3.411, 1.138, .483],
      [-.198, 2.196, 3.594, 1.11, .564], [.297, 2.206, 3.777, 1.088, .598],
      [.799, 2.363, 3.835, 1.086, .579], [1.307, 2.554, 3.797, 1.094, .501],
      [1.807, 2.726, 3.643, 1.065, .412], [2.259, 2.927, 3.581, .975, .307],
      [2.565, 3.174, 3.579, .818, .166], [2.857, 3.559, 3.591, .605, .035],
    ]);
  }
  // The short coverts have a round end. Longer vanes sweep back from
  // underneath them, and the two sets of primaries cross over the tail.
  function feather(row: number, i: number) {
    const long = row === 2, f = i / (long ? 4 : 5);
    const start = long ? .244 + f : -.979 + f * (row ? 1.99 : 2.38);
    const end = long ? 2.625 + f * .695 : row ? -.159 + f * 2.911 : -.557 + f * 2.914;
    const y = long ? 2.332 + .788 * f : row ? 2.327 + .592 * f : 2.702 + .65 * f;
    const tip = long ? 2.484 + 1.238 * f : row ? 1.616 + 1.065 * f ** 1.44 : 1.964 + .887 * f ** 1.46;
    const n = k.pick(11, 7, long ? 4 : 3), m = k.pick(9, 6, long ? 3 : 2);
    const quill: V[] = [];
    k.dark(long ? .831 + .036 * i : row ? .911 : 1, () => k.rail(row === 1 ? blue : white, Array.from({ length: m + 1 }, (_, j) => {
      const u = j / m, t = long ? u : Math.sin(u * Math.PI / 2), bow = 4 * t * (1 - t);
      const r = .047 + .953 * (long ? (1 - t ** 3) * Math.min(1, .16 + 3.61 * t) : Math.sqrt(1 - t ** 2));
      return Array.from({ length: n }, (_, l): V => {
        const a = 2 * Math.PI * l / n, v = r * Math.sin(a);
        const z = start + t * (end - start) + (long ? 0 : row ? .183 : .289) * v;
        const aft = Math.max(0, z - 2.48);
        const x = 1.552 - .089 * (z - .24) ** 2 - .386 * Math.max(0, -.36 - z) ** 2;
        const h = y + t * (tip - y) - bow * (long ? .11 + .17 * f : .079) + .165 * s * aft;
        const at = (long ? 1.337 + .153 * t - .049 * z * z - 1.856 * aft * aft : x - row * .088) - .18 * (1 - t) ** 3;
        if (long && !k.lod && !l && t < .929) {
          if (!j) quill.push([s * (at - .081), h + .018, z - .227]);
          quill.push([s * (at + r * .149), h, z]);
        }
        return [s * (at - v * .057) + r * .149 * Math.cos(a),
          h + v * (long ? .259 : row ? .306 : .269), z];
      });
    })));
    if (quill.length) k.path(blue, quill, .025, 5, .008);
  }
  // Tilt the hinge back from the shoulder so the trailing edge lifts as it
  // spreads. Take one slow stroke for every second in the air.
  const parent = 'wing' + s;
  k.spring(parent, [s * 1.042, 2.402, -1.107], {
    axis: [-.869, .485 * s, .064 * s], limit: .468, low: 0, horn: .234, hz: 5.37, damping: .66,
    move: m => m.air > 0 ? .327 + .141 * Math.cos((m.air - .14) * 6.283) : 0,
  }, () => {
    cover();
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) feather(row, i);
    if (s < 0) for (let i = 0; i < 5; i++) feather(2, i);
    shoulder(k, s);
  });
  if (s < 0) return;
  for (let i = 0; i < 5; i++) {
    k.spring('flight' + i, [1.238 - .072 * i, 2.339 + .196 * i, 1.429 + .214 * i], {
      parent, limit: .001, lose: 10, float: true, lay: 2.648 * Math.sin(i * 2.13),
      toss: [4.233 + 2.4 * Math.cos(2.739 * i), 2.693 + 1.735 * Math.sin(1.68 * i), -3.12 + i * 1.872],
    }, () => feather(2, i));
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

function shoulder(k: BodyKit, s: number) {
  const cols = k.pick(14, 9, 5), rows = k.pick(4, 3, 2);
  k.drape(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i): V => {
    const z = .571 + s * (1.405 - 2.81 * i / cols), t = 1 - 2 * j / rows;
    const x = 1.715 - .101 * (z - .341) ** 2 - .279 * Math.max(0, -.364 - z) ** 2;
    return [s * (x - .035 * t * (t + .41)), 2.744 + .252 * z - .019 * z * z + .318 * t, z];
  })), [2.81, .636], white, pen => {
    pen.text('#fff9ef', name, 4.5, 16, 91, 68, .064, 3.26);
    pen.text(black, name, 4.5, 16, 91, 68, .064, 2.07);
  }, .058);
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
  const cuts = k.pick(5, 3, 1);
  k.loft(orange, [[-3.29, 2.865, 2.936, .117, .033, x], [-3.236, 2.858, 3.007, .23, .071, x],
    [-3.114, 2.903, 3.039, .294, .066, x], [-2.891, 2.938, 3.068, .277, .064, x],
    [-2.68, 2.965, 3.142, .271, .087, x], [-2.484, 2.917, 3.179, .319, .119, x]], cuts);
  k.loft(orange, [[-3.179, 2.484, 2.549, .138, .032, x], [-3.1, 2.486, 2.593, .258, .053, x],
    [-2.863, 2.589, 2.686, .272, .046, x], [-2.531, 2.73, 2.884, .294, .074, x], [-2.394, 2.849, 3, .259, .074, x]], cuts);
  k.oval(black, p(0, -.208, -1.125), [.13, .056, .048], k.pick(14, 8, 5));
  k.loft('#531d2e', [[-2.802, 2.633, 2.967, .199, .053, x], [-2.481, 2.781, 2.998, .299, .077, x]], 1);
  k.loft('#ff7383', [[-3.321, 2.593, 2.608, .028, .006, x + .136], [-3.301, 2.56, 2.635, .079, .036, x + .133], [-3.217, 2.552, 2.681, .131, .063, x + .104],
    [-3.076, 2.6, 2.718, .154, .057, x + .063], [-2.896, 2.668, 2.744, .172, .037, x + .012],
    [-2.663, 2.729, 2.81, .159, .039, x]], cuts);
  k.both(s => {
    // Fine pale combs just inside the orange rims of the bill.
    if (!k.lod) for (let i = 0; i < 16; i++) {
      const f = i / 15, u = x + s * .196, z = -2.747 - .357 * f;
      const top = 2.956 - .052 * f, low = 2.751 - .159 * f;
      k.tube('#fff0ce', [u, top + .016, z], [u, top - .014, z], .008, .006, 5);
      k.tube('#fff0ce', [u, low - .016, z], [u, low + .014, z], .008, .006, 5);
    }
    k.oval(black, p(s * .239, -.076, -.777), [.03, .029, .079], k.pick(11, 7, 4));
  });
}

function eyes(k: BodyKit, part: 'mask' | 'pupils' | 'lid') {
  const n = k.pick(20, 10, 6);
  k.both(s => {
    const wide = s > 0, h = wide ? .154 : .068;
    const eye = p(s * .394, h, -.396);
    k.rotate(eye, [0, -s * .556, 0], () => {
      const at = (u: number, v: number, w: number): V => [eye[0] + s * u, eye[1] + v, eye[2] + w];
      if (part === 'mask') {
        k.oval(black, at(-.056, -.009, .043), [.341, .277, .204], n);
        k.oval('#ffffff', eye, [.232, .238, .197], n);
        if (!wide) return;
      }
      if (part === 'pupils') {
        const pupil = at(wide ? -.016 : -.06, wide ? -.064 : -.108, wide ? -.188 : -.169);
        k.oval(black, pupil, [.045, .047, .028], k.pick(14, 9, 6));
        if (k.lod < 2) k.oval('#ffffff', [pupil[0] - .013, pupil[1] + .019, pupil[2] - .023], [.012, .012, .01], 6, 3);
        return;
      }
      if (wide && part === 'lid') return;
      k.rotate(eye, [0, 0, (wide ? .519 : .338) * s], () => {
        const steps = k.pick(7, 4, 2), start = wide ? 1.09 : -.048;
        k.rail(black, Array.from({ length: steps + 1 }, (_, i) => {
          const a = start + (1.525 - start) * i / steps;
          return Array.from({ length: n }, (_, j): V => {
            const t = Math.PI * 2 * j / n;
            return [eye[0] + .252 * Math.cos(a) * Math.cos(t), eye[1] + .262 * Math.sin(a),
              eye[2] - .228 * Math.cos(a) * Math.sin(t)];
          });
        }));
        k.oval(black, at(-.077, wide ? .228 : .061, -.106), [.246, .072, .114], n);
        k.oval(white, at(-.033, wide ? .302 : .167, -.032), [.321, wide ? .085 : .158, .17], n);
      });
    });
  });
}

function face(k: BodyKit) {
  const n = k.pick(17, 10, 6);
  k.oval(white, p(0, .031, .036), [.571, .562, .625], k.pick(27, 16, 9));
  k.oval(white, p(0, -.133, -.181), [.531, .333, .459], n);
  k.oval(black, p(0, .014, -.547), [.312, .186, .171], n);
  k.oval(black, p(0, .14, -.641), [.153, .17, .161], n);
  eyes(k, 'mask');
  // Combed once, and only on the wrong side.
  for (let i = -1; i <= 1; i++) {
    const h = .783 - .054 * i * i + .013 * i, cuts = k.pick(10, 6, 4);
    k.rail(white, [[.441, .068, .061], [.572, .121, .101], [h - .077, .204, .086],
      [h - .018, .279, .043], [h, .345, .008]].map(([v, u, r]) => Array.from({ length: cuts }, (_, j) => {
      const a = j * Math.PI * 2 / cuts;
      return p(i * u + u * u + r * Math.cos(a), v, -.115 + u * (1.314 - .535 * i) - r * .57 * Math.sin(a));
    })));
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
