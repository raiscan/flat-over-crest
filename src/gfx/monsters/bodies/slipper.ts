/** Slipper. The front opening in the zip is also the view out. */
import type { Body, BodyKit, Pair, Sign, V } from '../body.ts';
import { add, cross, normal, sub, tau, type Section } from '../kit.ts';
import { cloth, fold, stitch } from '../cloth.ts';
import { gull } from '../gull.ts';

const wine = '#7c2346', plum = '#4e172e', gold = '#e9ad35', cream = '#ffe4b3', rust = '#b54a28';
const name = 'SLIPPER', chrome = 'metal_bright', black = 'rubber', dark = '#321429';
const pi = Math.PI;
const step = (a: number) => Math.max(0, Math.min(1, a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Narrow the inner arch. Leave a little more room on the right of the toe.
function last(z: number) {
  const end = Math.max(0, -z - 2.734) / 1.302, back = Math.max(0, z - 2.744) / 1.277;
  const turn = Math.sqrt(Math.max(.014, 1 - end * end - back * back));
  const w = 1.433 - .368 * step((z + 1.36) / 3.53);
  const x = .187 * end - .124 * Math.exp(-((z - .579) ** 2));
  return { x, w: w * turn, lift: .261 * end * end + .044 * back * back };
}

function vamp(u: number, v: number): V {
  const a = pi * u, x = -Math.cos(a), q = Math.sin(a);
  const z = mix(-2.764 - 1.199 * q, 2.184 - 1.97 * q, v);
  const { x: center, lift } = last(z);
  const w = 1.351 - .356 * step((z + 1.322) / 3.51);
  const edge = step((u - .168) / .111) * step((.97 - u) / .115);
  const arch = .977 + .18 * v - .203 * Math.exp(-(((z + 2.29) / .843) ** 2)) - .119 * Math.exp(-11 * v) * edge;
  const y = 2.307 + .591 * lift + q ** .586 * arch * (1 - (1 - edge) * Math.exp(-19 * v));
  return [w * x + center, y, z];
}

/** The same sett turns from the outer edge right round the toe. A throw of
 * mustard between two dark bands, with a single cream thread to one side. */
function tartan(p: Sign, n: number, fire: boolean) {
  const pitch = 100 / n;
  const band = (a: number, w: number, ink: string) => {
    p.box(ink, a, 0, w, 100);
    p.box(ink, 0, a, 100, w);
  };
  for (let i = 0; i < n; i++) {
    const a = i * pitch;
    band(a, .324 * pitch, plum);
    band(a + .369 * pitch, .098 * pitch, '#a45752');
    band(a + .672 * pitch, .205 * pitch, '#592035');
    band(a + .913 * pitch, .028 * pitch, '#be6854');
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = pitch * i, y = pitch * j, d = pitch * .324;
    p.box(dark, x, y, d, d);
    p.box('#692943', x + .357 * pitch, y, .122 * pitch, d);
    p.box('#692943', x, y + .357 * pitch, d, .122 * pitch);
    for (let t = 1; t < 6; t++) {
      const f = d * t / 6;
      p.line('#551932', .18, [x, y + f], [x + f, y]);
      p.line('#551932', .18, [x + f, y + d], [x + d, y + f]);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = pitch * i;
    band(a + .101 * pitch, .091 * pitch, gold);
    band(a + .231 * pitch, .013 * pitch, '#f5c777');
    band(a + .535 * pitch, .024 * pitch, cream);
    band(a + .759 * pitch, .031 * pitch, '#bf7432');
    if (!fire) continue;
    const lick = .881 + .241 * Math.cos(i * 2.942);
    const point = (x: number, y: number): Pair => [a + (.146 + x + .103 * y * Math.sin(i + 1.5)) * pitch, y * pitch * lick];
    p.fill('#e28022', point(-.061, 0), point(.257, 0), point(.403, .623), point(.294, .487),
      point(.253, .913), point(.092, 1.322), point(.147, .673), point(.051, .48), point(0, .849), point(-.107, .482));
    p.fill(gold, point(-.033, 0), point(.176, 0), point(.322, .36), point(.218, .293),
      point(.207, .689), point(.133, .951), point(.11, .432), point(.036, .308), point(-.014, .617));
    p.fill(cream, point(-.01, 0), point(.117, 0), point(.147, .293));
  }
}

function names(k: BodyKit) {
  // A sewn-on band cut from the same curved pattern as the upper.
  k.both(s => {
    const rows = cloth(k.pick(21, 10, 5), k.pick(5, 3, 2), (a, b) => {
      const t = s > 0 ? 1 - a : a, z = mix(-2.428, .88, t);
      const u = .006 + .184 * (1 - b) ** 1.53, rise = Math.sin(u * pi);
      const v = (z + 2.764 + 1.199 * rise) / (4.948 - .771 * rise);
      return add(vamp(s > 0 ? 1 - u : u, v), [s * (.046 + .009 * Math.sin(a * pi)), .023 * (1 - b), 0]);
    });
    k.drape(rows, [3.006, .641], dark, p => {
      for (const y of [4, 96]) stitch(p, gold, y, 39, .58);
      p.text(cream, name, 4, 15, 92, 71, .056, 2.08);
    }, .036);
    const at: V = [last(1.361).x + 1.176 * s, 2.431, 1.361];
    k.rotate(at, [0, s < 0 ? .194 : 0, 0], () => {
      k.number(s < 0 ? 'left' : 'right', at, .511, wine);
      k.box(gold, add(at, [-.076 * s, 0, 0]), [.143, .397, .562], k.lod ? 0 : .027);
    });
  });
}

function sole(k: BodyKit) {
  const far = k.lod === 2, join = -2.75;
  const front = far ? [-4.027, -3.74, -3.262, join] : [-4.027, -3.967, -3.831, -3.611, -3.269, join];
  const rest = far ? [join, -1.33, 1.958, 3.023, 3.711, 4.012] : [join, -1.57, -.314, .74, 1.91, 2.734, 3.247, 3.591, 3.859, 3.976, 4.012];
  const stations = front.concat(rest.slice(1));
  const tread = (z: number): Section => {
    const { x, w, lift } = last(z);
    return [z, 2.1 + .594 * lift, 2.265 + .643 * lift, w, .062, x];
  };
  const grooves = (a: number, b: number, count: number) => {
    if (far) return;
    for (let j = 0; j < count; j++) {
      const z = mix(a, b, (j + .5) / count), { x, w, lift } = last(z);
      k.both(s => {
        const at: V = [x + w * .521 * s, 2.083 + .594 * lift, z];
        k.rotate(at, [z < join ? .09 : 0, s * .138, 0], () => k.box('trim', at, [w * .779, .059, .085]));
      });
    }
  };
  k.loft(black, rest.map(tread));
  grooves(join, 3.914, k.pick(24, 13, 0));
  k.spring('sole', [0, 2.214, join], { hz: 5.1, damping: .427, low: -.369, limit: .01, force: [0, .048, .05],
    move: m => -Math.min(.311, m.air * 1.53) - (m.horn && m.horn < .6 ? .23 * Math.sin(m.horn * tau / .6) ** 2 : 0),
    stop: [[0, .078, 366, 97, .51, 'clack'], [.019, .097, 97, 43, .29, 'thump']] }, () => {
    k.loft(black, front.map(tread));
    grooves(-3.921, join, k.pick(5, 3, 0));
  });
  k.loft('primary', stations.map((z): Section => {
    const { x, w, lift } = last(z);
    return [z, 2.244 + .593 * lift, 2.323 + .62 * lift, .992 * w, .047, x];
  }), k.pick(2, 1, 1));
  if (!far) k.both(s => {
    const edge = (z: number): V => {
      const { x, w, lift } = last(z);
      return [x + s * w, 2.29 + lift * .617, z];
    };
    k.path(cream, stations.map(edge), .032, k.pick(7, 4, 4));
    if (!k.lod) for (let j = 0; j < 57; j++) {
      const z = -3.936 + j * .137;
      k.tube(plum, add(edge(z), [s * .027, .013, 0]), add(edge(z + .073), [s * .028, -.011, 0]), .009, .008, 4);
    }
  });
}

/** From the seam under the roll, over the nap, back to the same seam. */
function fleece(k: BodyKit) {
  const centre = (t: number): V => {
    const u = .5 - .5 * Math.cos(pi * t);
    return add(vamp(u, 1), [0, .023 + .153 * Math.cos(pi * u) ** 8, .038]);
  };
  const tuft = (t: number, v: number): V => {
    const f = fold(t, .5 - .5 * Math.cos(tau * v), 19), a = pi * f.along;
    const c = centre(f.along), d = normal(sub(centre(step(f.along + .002)), centre(step(f.along - .002))));
    const b = normal(cross(d, [-Math.cos(a), Math.sin(a), 0])), n = cross(b, d);
    const r = .183 + .068 * Math.sin(a) + .152 * f.lift;
    return add(add(c, b, -r * Math.sin(tau * v)), n, -r * Math.cos(tau * v));
  };
  if (k.lod === 2) {
    k.path(cream, Array.from({ length: 13 }, (_, i) => centre(i / 12)), .218, 5);
  } else {
    k.drape(cloth(k.pick(76, 38, 12), k.pick(9, 6, 4), tuft), [.981, .267], cream, p => {
      p.box('#bf7951', 0, 0, 100, 21);
      p.box('#d49051', 0, 89, 100, 11);
      stitch(p, plum, 16, 47, .774);
      for (let i = 0; i < 19; i++) {
        const x = 100 * i / 19, y = 51 + 9 * Math.sin(i * 3.963);
        p.fill('#edc895', [x, 20], [x + 1.11, y - 7], [x + .22, y + 2], [x + .91, 89], [x - .34, 89], [x - .52, y + 8]);
        p.fill('#b97546', [x - .11, 73], [x + .14, y - 8], [x + .33, y + 4], [x + .38, 89]);
        p.fill('#fff4cf', [x + 1.41, y - 7], [x + 3.83, y - 11], [x + 2.38, y + 17], [x + 2.06, y + 3]);
      }
    }, .041);
    const bunches = k.pick(46, 21, 0);
    for (let i = 0; i < bunches; i++) {
      const t = (i + .5) / bunches, v = .496 + .203 * Math.sin(i * 2.41);
      const r = .05 + .021 * Math.cos(i * 3.813), at = tuft(t, v);
      const curl = (s: number) => add(centre(t), sub(tuft(t + s * .009, v - s * .052), centre(t)), .713);
      k.path(i % 4 ? cream : '#fff8dc', [curl(-1), at, curl(1)], r, k.pick(5, 4, 4), r * .62);
    }
  }
  const perch = centre(.641);
  gull(k, add(perch, [.041, .259, -.021]), b => {
    // One of the ducks is short of an oar.
    k.tube('wood', add(b, [-.172, .023, 0]), add(b, [.179, -.018, 0]), .011, .012, 5);
    k.oval(gold, add(b, [.166, -.019, 0]), [.063, .029, .018], k.pick(8, 6, 4), 3);
  }, { sleep: true, scale: 1.07 });
}

function upper(k: BodyKit) {
  k.drape(cloth(k.pick(32, 20, 12), k.pick(22, 12, 7), vamp), [1.065, 1.082], wine, p => tartan(p, 4, true), .052);
  // The lining returns over the sole, right round the worn hollow at the heel.
  const pad = (u: number, v: number): V => {
    const z = .211 + 3.663 * v, t = 2 * u - 1, { x, w, lift } = last(z);
    const thick = (.064 + .014 * Math.cos(11 * pi * t)) * (1 - t ** 4) * (1 - v ** 11);
    return [x + .947 * w * t, 2.324 + .616 * lift + thick, z];
  };
  k.drape(cloth(k.pick(19, 12, 7), k.pick(8, 6, 4), pad), [.561, .982], '#e4af6b', p => {
    for (let i = 0; i < 11; i++) {
      const a = 100 * i / 11;
      p.box(cream, a + .72, 0, 7.22, 100);
      for (let j = 0; j < 19; j++) {
        const y = (j + .16) * 100 / 19;
        p.line('#cf9861', .36, [a + .41, y], [a + .41, y + 3.01]);
      }
    }
  }, .073);
  // The backing takes the strain as the bobble swings over it.
  k.drape(cloth(k.pick(16, 11, 8), k.pick(7, 6, 4), (u, v) => {
    const [x, y, z] = vamp(.191 + .618 * u, .109 + .648 * v);
    return [x * .922, Math.min(3.086 + .112 * step((-z - 2.69) * 1.74), y - .077) - .046 * x * x, z];
  }), [.532, .563], plum, p => {
    for (const y of [4, 9, 92, 97]) stitch(p, gold, y, 23, .8);
  }, .021);
  // The inner face of the zip lies over a darker lining.
  k.loft(dark, [-3.935, -3.79, -3.511, -3.141, -1.385].map((z): Section => {
    const { x, w, lift } = last(z);
    return [z, 2.311 + .617 * lift, 2.34 + .617 * lift, .913 * w, .012, x];
  }), 1);
  fleece(k);
}

function zip(k: BodyKit) {
  const n = k.pick(41, 28, 16), far = k.lod === 2;
  // The deep half of the zip is open. Beyond the slider, the two rows interlock.
  const teeth = (u: number, high: boolean, pad = 0): V => {
    const [x, y, z] = vamp(u, 0);
    const h = 2.35 + .556 * last(z).lift;
    return [x - pad * Math.cos(pi * u), high ? Math.max(h + .013, y) : h, z - pad * Math.sin(pi * u)];
  };
  for (const high of [true, false]) {
    const spine = Array.from({ length: n + 1 }, (_, i) => teeth(i / n, high, .036));
    k.path(far ? chrome : dark, spine, .042, k.pick(6, 5, 4));
    if (far) continue;
    for (let j = high ? .25 : .75; j < n; j++) {
      const u = j / n, p = teeth(u, high, .079);
      k.rotate(p, [0, pi * (.5 - u), 0], () => {
        k.box(chrome, add(p, [0, high ? -.021 : .021, 0]), [.057, .077, .054]);
        if (!k.lod) k.box(chrome, add(p, [0, high ? .025 : -.025, .004]), [.077, .031, .061]);
      });
    }
  }

  const clasp = teeth(.19, false, .113);
  k.rotate(clasp, [0, .829, 0], () => {
    k.box(chrome, add(clasp, [0, .104, 0]), [.227, .199, .102], .031);
    k.tube('metal_dark', add(clasp, [-.092, .093, -.068]), add(clasp, [.092, .093, -.068]), .037);
    k.spring('pull', add(clasp, [0, .093, -.064]), {
      axis: [1, 0, 0], force: [.147, -.188, -.386], flutter: .185, horn: .593, low: -.039, limit: .883, hz: 3.31, damping: .237,
    }, () => {
      k.box(chrome, add(clasp, [0, -.021, -.075]), [.073, .23, .053]);
      k.hoop(chrome, 'z', add(clasp, [0, -.219, -.075]), .116, .031, k.pick(17, 10, 7));
    });
  });

  // One bright rounded toe in the opening. The slots in the nail feed the blower.
  const toe: V = [.945, 2.753, -3.545];
  k.rotate(toe, [.08, -.257, 0], () => {
    const at = (x: number, y: number, z: number) => add(toe, [x, y, z]);
    k.oval(chrome, toe, [.339, .367, .553], k.pick(19, 13, 8));
    k.tube('metal_dark', at(0, 0, -.371), at(0, 0, -.56), .236, .23, k.pick(17, 11, 7));
    if (!far) k.hoop(chrome, 'z', at(0, 0, -.528), .247, .037, k.pick(23, 12, 7));
    for (let j = -2; j <= 2; j++) {
      const y = j * .079;
      k.box(chrome, at(0, y, -.567), [.448 * Math.sqrt(1 - (y / .239) ** 2), .032, .037]);
    }
    // Follow the air pipe down through the insole. The ribs face the driver.
    const bend = at(.146, -.092, .631);
    k.path('metal_dark', [toe, bend, at(.182, -.274, .968), at(.182, -.552, 1.024)], .173, k.pick(11, 7, 5));
    if (!far) {
      for (let j = 0; j < k.pick(6, 3, 0); j++) {
        const d = j * k.pick(.078, .161, 0);
        k.tube(j === 5 ? gold : chrome, at(.139 + d * .083, -.038 - d * .534, .542 + d),
          at(.139 + d * .083, -.055 - d * .534, .574 + d), .186, .186, k.pick(11, 7, 5));
      }
    }
  });
}

/** A ball of cut yarn and loops. On landing it turns on edge, onto the two equal radii. */
function bobble(k: BodyKit) {
  const c: V = [-.078, 3.489, -2.249], n = k.pick(24, 16, 9);
  // A sliding tie stretches under the pompom when it hops. The knot is in the biscuit.
  const knot = add(c, [0, -.096, 0]);
  k.tube(plum, add(c, [0, -.381, 0]), knot, .273, .143, n);
  if (k.lod < 2) for (let j = 1; j <= 3; j++) {
    const y = -.18 - j * .054;
    k.tube(gold, add(c, [0, y, 0]), add(c, [0, y + .017, 0]), .18 + .026 * j, .173 + .026 * j, n);
  }
  k.spring('pompom', c, {
    axis: [.22, .12, 1], hz: 2.72, damping: .21, limit: .193, force: [-.231, .095, -.118], flutter: .133,
    hop: [-.18, .269, .025], rear: -.068, move: m => -.19 * Math.sin(2 * tau * m.horn),
    lose: 13, toss: [-3.81, 2.96, -4.737], roll: .963, lay: pi / 2,
    off: [[0, .082, 481, 72, .45, 'thump'], [.027, .29, 339, 113, .28, 'noise']],
  }, () => {
    k.tube(rust, add(c, [.079, -.372, 0]), c, .104, .092, k.pick(10, 7, 5));
    k.oval(rust, add(c, [0, .036, 0]), [.811, .206, .811], n, k.pick(8, 6, 4));
    const count = k.pick(204, 95, 43);
    for (let j = 0; j < count; j++) {
      // Start each tuft in the darker fleece. Long ends bend over the short ones.
      const t = 1 - 2 * (j + .5) / count, h = t * (1.218 - .218 * t * t), a = j * 2.39996;
      const r = Math.sqrt(1 - h * h) * k.pick(.926, 1.014, 1.077);
      const d: V = [Math.sin(a) * r, h * (h > 0 ? .352 : .224), Math.cos(a) * r];
      const p: V = [Math.cos(a), 0, -Math.sin(a)];
      const reach = .964 + .107 * Math.sin(j * 7.11) * r, w = k.pick(.09, .133, .181);
      const curl = Math.cos(j * 1.254), slant = (j % 2 ? 1 : -1) * (.13 + .059 * Math.sin(j * 3.691));
      const at = (s: number, t: number, y = 0) => add(add(add(c, d, s), p, t * slant), [0, y * r, 0]);
      const ink = j % 5 === 0 ? '#ffda74' : j % 3 ? gold : '#c97a21';
      if (k.lod === 2) k.tube(ink, at(.54, 0), at(reach, .32), w, w * .55, 5);
      else if (!k.lod && j % 5 === 3) {
        k.path(ink, [at(.58, 0), at(reach - .12, -.21, .047 * curl), at(reach, .57, .056 * curl),
          at(reach - .109, 1.36, -.005), at(.681, 1.51, -.05)], w, 4, w * .75);
      } else {
        k.path(ink, [at(.556, 0), at(.785, .331, .048), at(reach, 1.04, .071 * curl)],
          w, k.pick(5, 4, 4), w * (.592 + .151 * curl));
      }
    }
  });
  k.reveal('pompom', () => {
    const a: V = [c[0], 3.248, c[2]], b = add(a, [0, .133, 0]);
    k.tube('#ae5826', a, b, .609, .622, n);
    k.tube('#e99a44', b, add(b, [0, .058, 0]), .622, .588, n);
    if (k.lod !== 2) k.hoop('#ffda74', 'y', add(b, [0, .055, 0]), .519, .019, n);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      if (i * i + j * j > 5 || (k.lod === 2 && (i % 2 || j % 2))) continue;
      const dot = add(b, [i * .188, .059, j * .188]);
      k.tube('#ae5826', dot, add(dot, [0, .01, 0]), .042, .031, 5);
    }
  });
}

function heel(k: BodyKit) {
  const root: V = [0, 2.385, 2.182];
  k.spring('turn', root, { axis: [0, 1, 0], rear: .283, limit: .327, hz: 3.6, damping: .47 }, () => {
    k.both(s => k.oval(gold, add(root, [s * .985, .011, 0]), [.083, .068, .086], k.pick(8, 6, 4), 3));
  });
  k.spring('heel', root, { parent: 'turn', throttle: .171, low: -.296, limit: .093, force: [0, .036, .047], hz: 5.26, damping: .173,
    move: m => -.251 * Math.sin(tau * m.horn) ** 2, stop: [[0, .078, 497, 63, .43, 'clack']] }, () => {
    const rim = (u: number, v: number): V => {
      const f = fold(u, 1 - v, 9), a = f.along * pi, r = Math.sin(a);
      return [-Math.cos(a) * (.702 + .317 * v + .081 * f.lift),
        2.537 - .159 * v + .152 * Math.sin(v * pi) - (.038 - .149 * v) * r + .191 * f.lift,
        2.168 + (1.038 + .737 * v + .152 * f.lift) * r];
    };
    const n = k.pick(36, 21, 12);
    k.drape(cloth(n, k.pick(6, 4, 2), rim), [.716, .205], wine, p => tartan(p, 2, false), .061);
    k.path(cream, Array.from({ length: n + 1 }, (_, j) => rim(j / n, 0)), .112, k.pick(8, 6, 4));
    if (!k.lod) k.path(plum, Array.from({ length: n + 1 }, (_, j) => rim(j / n, 1)), .021, 4);
  });
}

function lights(k: BodyKit) {
  k.both(s => {
    const front: V = [.146 + s * .849, 2.329, -3.795], tail: V = [s * .644, 2.236, 3.807];
    k.rotate(front, [0, -.613 * s, 0], () => {
      k.box(black, front, [.41, .154, .104]);
      k.box('lamp_head', add(front, [0, .004, -.053]), [.331, .08, .037], k.lod ? 0 : .013);
      if (k.lod < 2) k.box('lamp_indicator', add(front, [s * .169, 0, -.062]), [.058, .1, .038]);
    });
    k.rotate(tail, [0, .628 * s, 0], () => {
      k.box(black, tail, [.521, .189, .115]);
      k.box('lamp_brake', add(tail, [0, .044, .061]), [.341, .058, .029]);
      k.box('lamp_tail', add(tail, [0, -.041, .061]), [.341, .064, .029]);
      if (k.lod < 2) {
        k.box('lamp_reverse', add(tail, [-.205 * s, -.022, .063]), [.05, .111, .021]);
        k.box('lamp_indicator', add(tail, [.205 * s, 0, .063]), [.051, .126, .021]);
      }
    });
  });
  if (k.lod < 2) {
    const count = k.lod ? 4 : 8;
    for (let i = 0; i < count; i++) {
      const x = .854 * ((i + .5) / count - .5);
      k.pipe([[x, 2.179, 3.871], [x, 2.137, 4.057], [x, 2.091, 4.107]], .049);
    }
  }
}

export default {
  id: 'slipper', name, frames: ['sixpence'],
  line: 'Reward offered for the right one.',
  paint: ['#7d2446', '#f1be45', '#f8d497'],
  horn: [[0, .26, 1150, 319, .548, 'noise'], [.008, .18, 161, 104, .25, 'clack'],
    [.452, .293, 1378, 284, .566, 'noise'], [.454, .245, 163, 123, .324, 'clack'],
    [.93, .712, 146, 48, .64, 'horn'], [1.043, .583, 84, 36, .394, 'thump'], [1.561, .176, 470, 129, .218, 'noise']],
  draw(k) {
    sole(k);
    upper(k);
    names(k);
    bobble(k);
    heel(k);
    lights(k);
    zip(k);
  },
} satisfies Body;
