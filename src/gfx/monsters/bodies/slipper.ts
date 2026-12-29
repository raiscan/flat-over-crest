/** Slipper. A closed toe, a looped heel and a driving seat inside the fleece. */
import type { Body, BodyKit, Pair, Sign, V } from '../body.ts';
import { add, cross, normal, sub, tau, type Section } from '../kit.ts';
import { cloth, fold, stitch } from '../cloth.ts';
import { gull } from '../gull.ts';

const wine = '#7c2346', plum = '#4e172e', gold = '#e9ad35', cream = '#ffe4b3';
const name = 'SLIPPER', chrome = 'metal_bright', black = 'rubber', dark = '#321429';
const pi = Math.PI;
const step = (a: number) => Math.max(0, Math.min(1, a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const heelZ = .912;
const toeArc = (r: number) => r * (1.596 - .596 * r);
const smooth = (t: number) => step(t) ** 2 * (3 - 2 * step(t));
const width = (z: number) => 1.411 - .326 * smooth((z + 1.92) / 4.32);
const centre = (z: number) => .119 * step((-z - 2.702) / 1.362) - .124 * Math.exp(-((z - .432) ** 2));

// Start at the low point of the collar and trace one continuous piece round the toe.
function shape(u: number) {
  const toe = 1 / 3.12, t = 2 * u - 1;
  const a = pi * (step(.5 + .5 * t / toe) - .5), r = Math.sin(a);
  const f = Math.max(0, Math.cos(a)), b = step((Math.abs(t) - toe) / (1 - toe));
  const z = -2.702 - 1.32 * toeArc(f) + (heelZ + 2.702) * b;
  const h = 2.533 + .623 * r ** 4 - .632 * smooth(b) + .149 * smooth((b - .71) * 3.45);
  const outer: V = [centre(z) + (width(z) - .049) * r, 2.342 + .051 * f, z];
  const inner: V = [r * (.857 - .088 * b) + centre(z) * .66 * b, h, -1.091 - .644 * f + (heelZ + 1.091) * b];
  return { outer, inner };
}

function vamp(u: number, v: number): V {
  const { outer: a, inner: b } = shape(u);
  const s = (1 - Math.cos(pi * v / 2)) ** 1.363;
  const x = mix(a[0], b[0], s), z = mix(a[2], b[2], s);
  // Fill the shoulders of the toe either side of the driver's view over the dash.
  const side = smooth((Math.abs(x) - Math.max(.269, (-z - .65) * .165 + .019)) * 2.389);
  const rise = side * (.099 + .238 * smooth((-z - 2.925) * 1.388)) * smooth((-z - .978) * .76);
  const y = mix(a[1], b[1], Math.sin(pi * v / 2)) + rise * Math.sin(pi * v);
  return [x, y, z];
}

function rim(u: number, v: number): V {
  const t = 1 - Math.abs(2 * u - 1), sign = u < .5 ? -1 : 1;
  const a = pi * step((t - .472) / .528) / 2, r = Math.sin(pi * u);
  const z = mix(heelZ, 2.563, step(t / .472)) + 1.364 * Math.sin(a);
  const s = 1 - (1 - Math.sin(pi * v / 2)) ** 1.363;
  const tuck = smooth((v - .724) * 3.626);
  const outside = centre(z) + sign * (width(z) - .049 - .082 * tuck) * Math.cos(a);
  const x = mix(centre(heelZ) * .66 - .769 * Math.cos(pi * u), outside, s);
  return [x, 2.342 + (.331 + .149 * r) * Math.cos(pi * v / 2) + .463 * r * Math.sin(pi * v),
    mix(heelZ + .872 * r, z - .092 * tuck * Math.sin(a), s)];
}

// A little toe spring at the front. The mattress is cut away over the bogie.
const bottom = (z: number) => 1.693 + .147 * smooth((-z - 3.655) * 3.754)
  + .176 * smooth((z + 3.36) * 1.733) + .172 * smooth((z + 1.146) * .921);

function edge(t: number) {
  const u = Math.abs(2 * t - 1), side = t < .5 ? -1 : 1;
  const a = pi * step(1 - u / .237) / 2, b = pi * step((u - .789) / .211) / 2;
  const z = mix(-2.702, 2.563, step((u - .237) / .552)) - 1.207 * toeArc(Math.sin(a)) + 1.276 * Math.sin(b);
  const x = centre(z) + side * (width(z) - .149) * Math.cos(a + b);
  const n: V = [side * Math.cos(a + b), 0, Math.sin(b - a)];
  const high = 2.436 + .117 * smooth((z + .82) * .806);
  return (h: number, offset: number): V => add([x, mix(bottom(z), high, h), z], n, offset);
}

/** The same sett turns from the outer edge right round the toe. A throw of
 * mustard between two dark bands, with a single cream thread to one side. */
function tartan(p: Sign, cols: number, rows: number, fire = false) {
  const dx = 100 / cols, dy = 100 / rows;
  function stripe(offset: number, w: number, ink: string) {
    for (let i = 0; i < cols; i++) p.box(ink, (i + offset) * dx, 0, w * dx, 100);
    for (let j = 0; j < rows; j++) p.box(ink, 0, (j + offset) * dy, 100, w * dy);
  }
  stripe(0, .324, plum);
  stripe(.369, .098, '#a45752');
  stripe(.672, .205, '#592035');
  stripe(.913, .028, '#be6854');
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = dx * i, y = dy * j, w = dx * .324, h = dy * .324;
    p.box(dark, x, y, w, h);
    p.box('#692943', x + .357 * dx, y, .122 * dx, h);
    p.box('#692943', x, y + .357 * dy, w, .122 * dy);
    for (let t = 1; t < 6; t++) {
      p.line('#551932', .18, [x, y + h * t / 6], [x + w * t / 6, y]);
      p.line('#551932', .18, [x + w * t / 6, y + h], [x + w, y + h * t / 6]);
    }
  }
  stripe(.101, .091, gold);
  stripe(.231, .016, '#f5c777');
  stripe(.535, .024, cream);
  stripe(.759, .031, '#bf7432');
  if (!fire) return;
  for (let i = 3; i < cols - 2; i++) {
    const h = dy * (1.045 + .109 * Math.cos(i * 2.942));
    const point = (x: number, y: number): Pair => [(i + .146 + x + .227 * y * Math.sin(i + .625)) * dx, y * h];
    p.fill('#e28022', point(-.061, 0), point(.257, 0), point(.403, .623), point(.294, .487),
      point(.253, .913), point(.092, 1.322), point(.147, .673), point(.051, .48), point(0, .849), point(-.107, .482));
    p.fill(gold, point(-.033, 0), point(.176, 0), point(.322, .36), point(.218, .293),
      point(.207, .689), point(.133, .951), point(.11, .432), point(.036, .308), point(-.014, .617));
    p.fill(cream, point(-.01, 0), point(.117, 0), point(.147, .293));
  }
}

// Round the corners of the name tape and let it follow the instep.
function names(k: BodyKit) {
  k.both(s => {
    const rows = cloth(k.pick(20, 10, 5), k.pick(4, 3, 2), (a, b) => {
      const t = s > 0 ? 1 - a : a, rise = Math.sin(pi * t);
      const z = mix(-3.112, -.076, t) + .097 * (1 - 2 * t) ** 9 * (2 * b - 1) ** 4;
      const w = width(z) + .112 * b + .007 - (.033 + .134 * smooth(z + 1.314)) * (1 - b) ** 2;
      const y = mix(2.844 + .134 * rise - .025 * t, 2.314 + .063 * rise + .021 * t, b);
      return [centre(z) + w * s, y, z];
    });
    k.drape(rows, [3.036, .554], dark, p => {
      for (const y of [5, 95]) stitch(p, gold, y, 27, .846);
      for (const x of [1, 99]) for (let i = 0; i < 5; i++) {
        p.line(gold, .651, [x, i * 18 + 9], [x, i * 18 + 17]);
      }
      p.name('slipper', 3, 9, 94, 82);
    }, .044);
  });
}

function sole(k: BodyKit) {
  const join = -2.812, far = k.lod === 2;
  const tread = (z: number): Section => {
    const front = step((-z - 2.702) / 1.342), back = step((z - 2.563) / 1.435);
    const w = (width(z) - .096) * Math.sqrt(1 - front ** 2 - back ** 2);
    const h = mix(bottom(z), k.floor, smooth((z + 1.854) * 1.798));
    return [z, h, 2.31 - .103 * front + .066 * back, w, .091, centre(z)];
  };
  const grooves = (a: number, b: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const z = mix(a, b, (i + .5) / count), [, y, , w] = tread(z);
      k.both(s => {
        const at: V = [centre(z) + w * .501 * s, y + .005, z];
        k.rotate(at, [0, s * .123, 0], () => k.box('trim', at, [w * .797, .056, .098]));
      });
    }
  };
  k.loft(black, [join, -1.864, -1.294, .24, 1.684, 2.563, 3.21, 3.69, 3.906, 3.977].map(tread));
  grooves(join, 3.844, k.pick(22, 11, 0));
  k.spring('sole', [0, 2.034, join], { hz: 5.1, damping: .427, low: -.369, limit: .01, force: [0, .048, .05],
    move: m => -Math.min(.311, m.air * 1.53) - (m.horn && m.horn < .6 ? .23 * Math.sin(m.horn * tau / .6) ** 2 : 0),
    stop: [[0, .078, 366, 97, .51, 'clack'], [.019, .097, 97, 43, .29, 'thump']] }, () => {
    k.loft(black, [-4.013, -3.889, -3.721, -3.445, join].map(tread));
    grooves(-3.964, join, k.pick(5, 3, 0));
  });

  const n = k.pick(83, 51, 32), m = k.pick(12, 8, 6);
  const belt = Array.from({ length: n + 1 }, (_, i) => edge(i / n));
  k.skin('#f8d497', belt.map(at => Array.from({ length: m }, (_, j) => {
    const a = tau * j / m;
    return at(.5 + .5 * Math.sin(a), .218 * Math.cos(a));
  })));
  k.path(wine, belt.map(at => at(.904, .139)), .044, k.pick(6, 4, 4));
  if (!far) k.path(gold, belt.map(at => at(.146, .163)), .034, k.pick(5, 4, 4));
  // The stitches sink back into the middle of the padded edge.
  const stitches = far ? 39 : 78;
  for (let i = 0; i < stitches; i++) {
    const a = (i + .176) / stitches, b = (i + .802) / stitches;
    const x = edge(a)(.446, .215), y = edge(b)(.554, .214);
    k.path(plum, k.lod ? [x, y] : [x, edge((a + b) * .5)(.5, .242), y], far ? .029 : .022, k.pick(5, 4, 4));
  }
}

/** Follow the collar round the bend. The nap grows out from the seam underneath. */
function fleece(k: BodyKit, heel: boolean) {
  const n = heel ? 9 : 17;
  const at = (t: number) => heel ? rim(t, 0) : shape(t).inner;
  if (k.lod === 2) {
    k.path(cream, Array.from({ length: n + 1 }, (_, i) => at(i / n)), .156, 5);
    return;
  }
  const tuft = (t: number, v: number): V => {
    const f = fold(t, .5 - .5 * Math.cos(tau * v), n), u = f.along;
    const d = normal(sub(at(step(u + .002)), at(step(u - .002))));
    const b = normal(cross(d, [0, 1, 0])), up = cross(b, d);
    const r = .174 + .115 * f.lift - (heel ? 0 : .047 * Math.sin(pi * u) ** 12);
    return add(add(at(u), b, -r * Math.sin(tau * v)), up, -r * Math.cos(tau * v));
  };
  k.drape(cloth(n * k.pick(4, 2, 1), k.pick(8, 5, 4), tuft), [n * .056, .193], cream, p => {
    p.box('#bf7951', 0, 0, 100, 21);
    p.box('#d49051', 0, 89, 100, 11);
    stitch(p, plum, 16, 2 * n, .774);
    for (let i = 0; i < n; i++) {
      const x = 100 * i / n, y = 51 + 9 * Math.sin(i * 3.963);
      p.fill('#edc895', [x, 20], [x + 1.11, y - 7], [x + .22, y + 2], [x + .91, 89], [x - .34, 89], [x - .52, y + 8]);
      p.fill('#b97546', [x - .11, 73], [x + .14, y - 8], [x + .33, y + 4], [x + .38, 89]);
      p.fill('#fff4cf', [x + 1.41, y - 7], [x + 3.83, y - 11], [x + 2.38, y + 17], [x + 2.06, y + 3]);
    }
  }, .034);
  if (k.lod) return;
  for (let i = 0; i < 2 * n; i++) {
    const t = (i + .5) / (2 * n), v = .496 + .203 * Math.sin(i * 2.41);
    const r = .039 + .012 * Math.cos(i * 3.813);
    const curl = (s: number) => add(at(t), sub(tuft(t + s * .193 / n, v - s * .052), at(t)), .713);
    k.path(i % 4 ? cream : '#fff8dc', [curl(-1), tuft(t, v), curl(1)], r, 4, r * .62);
  }
}

// Pull the broken edge of the weave back behind the blower.
const worn = [.574, .293, .036, .251];

function upper(k: BodyKit) {
  const [x, y, w, h] = worn;
  const rows = cloth(k.pick(64, 42, 28), k.pick(10, 7, 4), (u, v) => {
    const dent = step(1 - ((u - x) / w) ** 2 - ((v - y) / h) ** 2);
    return add(vamp(u, v), [-.06, -.091, .08], dent * dent);
  });
  k.drape(rows, [1.083, .395], wine, p => {
    tartan(p, 10, 2, true);
    p.disc(dark, 100 * x, 100 * y, 97 * w, 97 * h);
  }, .066);
  fleece(k, false);
  const perch = shape(.286).inner;
  gull(k, add(perch, [.023, .158, .049]), b => {
    // One of the ducks is short of an oar.
    k.tube('wood', add(b, [-.172, .023, 0]), add(b, [.179, -.018, 0]), .011, .012, 5);
    k.oval(gold, add(b, [.166, -.019, 0]), [.063, .029, .018], k.pick(8, 6, 4), 3);
  }, { sleep: true, scale: 1.07 });
  const pad = (u: number, v: number): V => {
    const x = 2 * u - 1, z = .124 + 2.02 * v;
    const y = (.091 + .014 * Math.cos(9 * pi * x)) * (1 - x ** 4) * Math.sin(pi * v);
    return [centre(z) + .919 * x, 2.346 + y, z];
  };
  k.drape(cloth(k.pick(18, 10, 5), k.pick(6, 4, 3), pad), [.463, .466], '#e4af6b', p => {
    for (let i = 0; i < 9; i++) p.box(cream, i * 100 / 9 + 1, 0, 8.91, 100);
    for (const y of [4, 96]) stitch(p, plum, y, 16);
  }, .086);
}

/** A single ball of red wool. The short ends stand straight out on every side. */
function bobble(k: BodyKit) {
  const c: V = [.91, 3.298, -1.947], n = k.pick(24, 16, 10);
  const seat: V = [c[0], 2.948, c[2]];
  const tilt: V = [-.08, 0, .434];
  k.outside(() => k.rotate(seat, tilt, () => {
    k.tube(plum, add(seat, [0, -.309, 0]), add(seat, [0, -.01, 0]), .213, .413, n);
    if (k.lod < 2) k.tube(gold, add(seat, [0, -.039, 0]), add(seat, [0, .006, 0]), .412, .422, n);
  }));
  k.spring('pompom', c, {
    seatOffset: [.379, -.484, .239],
    axis: [.22, .12, 1], hz: 2.72, damping: .21, limit: .193, force: [-.231, .095, -.118], flutter: .133,
    hop: [.098, .262, -.116], rear: -.068, move: m => -.19 * Math.sin(2 * tau * m.horn),
    lose: 13, toss: [3.81, 2.96, -4.737], roll: .598,
    off: [[0, .082, 481, 72, .45, 'thump'], [.027, .29, 339, 113, .28, 'noise']],
  }, () => {
    if (k.lod === 2) {
      k.oval('wool', c, [.604, .583, .604], 14, 8);
      return;
    }
    k.dark(.635, () => k.oval('wool', add(c, [0, .018, 0]), [.544, .508, .544], n, k.pick(12, 8, 6)));
    // The golden angle spreads the tufts over the ball. Only the ones on the seat flatten.
    const count = k.pick(739, 217, 0);
    for (let i = 0; i < count; i++) {
      const t = Math.acos(1 - 2 * (i + .5) / count) + .029 * Math.cos(i * 1.172);
      const a = i * 2.39996 + .038 * Math.sin(7.345 * i), r = Math.sin(t);
      const out: V = [r * Math.sin(a), Math.max(Math.cos(t), -.765), r * Math.cos(a)];
      const tip = add(c, out, .523 + .016 * Math.sin(i * 3.257));
      const w = k.pick(.078, .122, .13) + .012 * Math.cos(i * 1.7343);
      k.dark(.864 + .132 * Math.cos(i * 3.791), () => {
        k.rotate(tip, [t + .421 * Math.sin(i * 8.143), a, .383 * Math.sin(i * 1.792)],
          () => k.oval('wool', tip, [w, .068 + .011 * Math.sin(i * 2.364), w * .794], i % 7 < 3 ? 4 : 3, 2));
      });
    }
  });
  k.outside(() => k.reveal('pompom', () => {
    k.rotate(seat, tilt, () => {
      const b = add(seat, [0, .156, 0]);
      k.tube('#ae5826', seat, b, .447, .461, n);
      k.tube('#e99a44', b, add(b, [0, .045, 0]), .461, .44, n);
      if (k.lod !== 2) k.hoop('#ffda74', 'y', add(b, [0, .046, 0]), .392, .017, n);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        if (i * i + j * j > 5 || (k.lod === 2 && (i % 2 || j % 2))) continue;
        const dot = add(b, [i * .144, .044, j * .144]);
        k.tube('#ae5826', dot, add(dot, [0, .007, 0]), .032, .024, 5);
      }
    });
  }));
}

function heel(k: BodyKit) {
  // Rock over the middle of the heel. The cloth tucks down inside the welt.
  const root: V = [0, 2.424, 2.246];
  k.spring('turn', root, { axis: [0, 1, 0], rear: .078, limit: .086, hz: 3.6, damping: .47 }, () => {
    k.both(s => {
      const base: V = [centre(root[2]) + s * 1.122, 2.731, root[2]];
      k.number(s < 0 ? 'left' : 'right', base, .527, wine);
      k.box(gold, add(base, [-.071 * s, 0, 0]), [.137, .404, .575], k.lod ? 0 : .023);
    });
  });
  k.spring('heel', root, { parent: 'turn', throttle: .171, low: -.128, limit: .093, force: [0, .036, .047], hz: 5.26, damping: .173,
    move: m => -.107 * Math.sin(tau * m.horn) ** 2, stop: [[0, .078, 497, 63, .43, 'clack']] }, () => {
    k.drape(cloth(k.pick(42, 28, 16), k.pick(9, 6, 4), rim), [.874, .375], wine, p => tartan(p, 6, 2), .083);
    fleece(k, true);
  });
  const loop: V = [0, 3.105, 3.303];
  k.spring('pull', loop, { parent: 'heel', force: [.147, -.188, -.386], flutter: .185,
    horn: .593, low: -.193, limit: .693, hz: 3.31, damping: .237 }, () => {
    const rows: V[][] = [[3.018, 2.924], [3.416, 3.169], [3.532, 3.316], [3.538, 3.422],
      [3.436, 3.566], [3.028, 3.538]].map(([y, z]) => [[-.201, y, z], [.201, y, z]]);
    k.drape(rows, [.26, .619], dark, p => {
      for (const x of [9, 77]) p.box(gold, x, 0, 14, 100);
      p.box(wine, 31, 0, 38, 100);
    }, .082);
  });
}

/** Only the right-hand toe has worn through. Unravel the cloth around it. */
function hole(k: BodyKit) {
  const n = k.pick(36, 19, 12), [u, v, du, dv] = worn;
  const fray = (i: number, r = 1): V => {
    const a = tau * i / n;
    const w = r * (1 + .043 * Math.sin(7 * a) + .066 * Math.cos(13 * a));
    const edge = vamp(Math.max(.537, u + du * w * Math.cos(a)), Math.max(.01, v + dv * w * Math.sin(a)));
    return add(edge, [.021, .038, -.026]);
  };
  k.path(dark, Array.from({ length: n + 1 }, (_, i) => fray(i)), .047, k.pick(6, 4, 4));
  if (k.lod < 2) {
    for (let i = 0; i < n; i++) {
      const end = 1.131 + .138 * Math.sin(i * 4.89);
      const mid = add(fray(i, .989), [.033, .054, -.057]);
      const point = add(fray(i + .62 + .702 * Math.cos(3.171 * i), end), [.011, .033, -.021]);
      k.path(i % 3 ? cream : gold, [fray(i - .18, .839), mid, point], .021, 4, .009);
    }
  }
  const toe: V = [1.006, 2.699, -3.647];
  k.rotate(toe, [.298, -.421, 0], () => {
    const at = (x: number, y: number, z: number) => add(toe, [x, y, z]);
    k.oval(chrome, toe, [.287, .291, .431], k.pick(18, 12, 8));
    k.tube('metal_dark', at(0, 0, -.297), at(0, 0, -.448), .191, .184, k.pick(17, 11, 7));
    if (k.lod < 2) k.hoop(chrome, 'z', at(0, 0, -.436), .192, .031, k.pick(20, 12, 7));
    for (let j = -2; j <= 2; j++) {
      const y = j * .065;
      k.box(chrome, at(0, y, -.453), [.36 * Math.sqrt(1 - (y / .189) ** 2), .027, .029]);
    }
  });
}

function lights(k: BodyKit) {
  k.both(s => {
    const front: V = [.107 + s * .882, 2.124, -3.976], tail: V = [s * .664, 2.303, 3.763];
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
    k.outside(() => { upper(k); names(k); });
    bobble(k);
    heel(k);
    lights(k);
    k.outside(() => hole(k));
  },
} satisfies Body;
