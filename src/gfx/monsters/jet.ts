/** The same pallet and turbine go in either pickup. Stations run aft, along Z. */
import type { BodyKit, Pair, Sign, V } from './body.ts';
import { add, normal, sub, tau } from './kit.ts';

const steel = 'metal_dark', alloy = 'metal_bright', grey = 'rim', soot = 'trim', brass = '#d89c31';
const hot = 'bulb_ff5420', fire = 'bulb_ffac38', rope = '#2482c4', web = '#f47319';
const height = 3.16, pivot = 1.04, jolt = 12;
const axis = (z: number): V => [0, height, z];
const rim = (z: number, r: number, a: number): V => [r * Math.cos(a), height + r * Math.sin(a), z];

function ring(k: BodyKit, mat: string, profile: Pair[], n = k.pick(36, 20, 10)) {
  k.rotate(axis(0), [0, -tau / 4, 0], () => k.lathe(mat, axis(0), profile, n));
}

function drum(k: BodyKit, mat: string, a: number, b: number, r: number, s = r, n = k.pick(32, 18, 10)) {
  k.tube(mat, axis(a), axis(b), r, s, n);
}

// An outer leaf overlaps the darker seal beneath the next leaf. Both turn about the same trunnion.
function nozzle(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16, pin = rim(2.781, .63, a);
    k.spring('petal' + i, pin, {
      parent: 'turbine', axis: [-Math.sin(a), Math.cos(a), 0], low: 0, limit: .352,
      move: m => .148 * m.throttle + .304 * m.burn, hz: 5.2, damping: .73,
    }, () => k.rotate(axis(0), [0, 0, a], () => {
      const p = (z: number, r: number, u: number): V => [r, height + u, z];
      const plate = (z: number, r: number, w: number, u = 0, t = .031) =>
        [p(z, r, u - w), p(z, r, u + w), p(z, r - t, u + w), p(z, r - t, u - w)];
      const gap = far && i % 2 ? .021 : 0;
      const heel = plate(2.757, .646 - gap, .127), toe = plate(3.357, .449 - gap, far ? .134 : .095);
      if (far) {
        k.rail(i % 2 ? steel : grey, [heel, toe]);
        return;
      }
      k.rail(soot, [plate(2.754, .604, .121, .119), plate(3.324, .416, .104, .096)]);
      k.dark(i % 2 ? .88 : 1, () => k.rail(steel, [heel, plate(2.923, .61, .118), plate(3.299, .47, .098), toe]));
      k.dark(.66 + .084 * (i % 3), () => k.rail(grey, [plate(2.796, .657, .095), plate(2.91, .632, .084), plate(3.261, .496, .069)]));
      k.rail(alloy, [plate(3.34, .461, .097), plate(3.374, .445, .093)]);
      if (!near) return;
      k.rail(steel, [plate(2.825, .697, .027, 0, .048), plate(2.94, .648, .026, 0, .044),
        plate(3.218, .516, .016, 0, .027)]);
      k.tube(soot, p(2.838, .675, -.058), p(2.838, .675, .058), .028, .028, 8);
      k.tube(alloy, p(2.838, .675, -.065), p(2.838, .675, .065), .017, .017, 7);
      for (const s of [-1, 1]) {
        k.tube(alloy, p(2.95, .596, s * .061), p(2.956, .621, s * .061), .011, .011, 6);
        k.rail('#4c4151', [plate(3.286, .478, .013, s * .064, .015), plate(3.34, .457, .009, s * .066, .014)]);
      }
    }));
  }
}

// The annular flame holders are ahead of a deep, corrugated liner, well inside the throat.
function burner(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  drum(k, steel, 1.714, 2.058, .515, .602);
  if (far) {
    ring(k, '#4c4151', [[2.023, .611], [2.79, .645], [2.792, .532], [2.023, .489]]);
    drum(k, hot, 2.06, 2.24, .421, .358);
    drum(k, soot, 2.235, 2.32, .216, .187);
    return;
  }
  ring(k, steel, [[2.018, .597], [2.689, .63], [2.793, .616], [2.78, .558], [2.046, .488]]);
  ring(k, grey, [[2.649, .641], [2.713, .667], [2.773, .668], [2.811, .636], [2.692, .594]]);
  drum(k, soot, 2.059, 2.087, .5);
  drum(k, hot, 2.087, 2.101, .466);
  drum(k, steel, 2.101, 2.231, .16, .081);
  for (const r of [.225, .391]) {
    ring(k, soot, [[2.136, r], [2.211, r + .04], [2.227, r + .023], [2.227, r - .024], [2.164, r - .028]]);
    if (near) k.hoop(fire, 'z', axis(2.237), r, .018, 26);
  }
  const count = near ? 18 : 12;
  for (let i = 0; i < count; i++) {
    const a = tau * i / count;
    k.tube(steel, rim(2.172, .074, a), rim(2.188, .513, a + .191), .019, .029, near ? 5 : 3);
    if (near && i % 3 === 0) {
      k.tube(grey, rim(2.245, .099, a), rim(2.255, .52, a), .016, .02, 6);
      k.tube(alloy, rim(2.25, .37, a), rim(2.274, .37, a), .024, .023, 7);
    }
  }
  for (let i = 0; i < (near ? 6 : 2); i++) {
    const z = 2.28 + i * (near ? .084 : .306), r = .499 + .111 * (z - 2.28);
    ring(k, i % 2 ? grey : soot, [[z, r + .029], [z + .05, r + .019], [z + .052, r - .014], [z, r]], near ? 32 : 16);
  }
  if (near) for (let i = 0; i < 32; i++) {
    const a = tau * i / 32;
    k.tube(soot, rim(2.501, .5, a), rim(2.762, .538, a + .012), .014, .01, 5);
  }
}

// A wound spiral on the conical spinner and swept, twisted compressor blades.
function fan(k: BodyKit) {
  k.spring('fan', axis(.828), { axis: [0, 0, 1], parent: 'turbine', motor: 3.88, spin: 3.71 }, () => {
    const n = k.pick(28, 16, 7);
    drum(k, soot, .683, .908, .042, .199, n);
    if (k.lod === 2) return;
    const spin = Array.from({ length: k.pick(48, 23, 0) }, (_, i) => {
      const t = i / (k.lod ? 22 : 47);
      return rim(.678 + t * .197, .041 + t * .139, t * tau * 1.78);
    });
    k.path('helmet', spin, .008, k.lod ? 4 : 6, .019);
    for (let i = 0; i < n; i++) {
      const base = tau * i / n;
      const blade = (r: number, turn: number, z: number, w: number) => {
        const a = base + turn, trail = z + .117 * r;
        return [rim(z, r, a - w), rim(trail, r, a + w), rim(trail + .012, r, a + w), rim(z + .012, r, a - w)];
      };
      const root = blade(.156, 0, .861, .149), tip = blade(.615, .202, .781, .079);
      k.dark(.754 + i % 3 * .121, () => k.rail(i % 2 ? steel : alloy,
        k.lod ? [root, tip] : [root, blade(.379, .056, .806, .118), tip]));
    }
  });
}

// Colours grow cooler down the tailpipe. A welded joint interrupts the oxide film.
function temper(p: Sign) {
  const colours = [0xa08d6d, 0xd3ae67, 0xc78048, 0x985547, 0x733957, 0x623e83, 0x434b8d, 0x266d9c, 0x48758c, 0x464751];
  for (let i = 0; i < 72; i++) {
    const t = i * (colours.length - 1) / 72, j = Math.floor(t);
    const hex = [16, 8, 0].map(shift => {
      const c = (v: number) => (v >> shift) & 255;
      return Math.round(c(colours[j]) * (1 + j - t) + c(colours[j + 1]) * (t - j)).toString(16).padStart(2, '0');
    });
    p.box('#' + hex.join(''), 0, 100 * i / 72, 100, 1.6);
  }
  for (const j of [17, 63, 88]) {
    p.box('#493940', 0, j, 100, 1.6);
    p.box('#cabca1', 0, j + 1, 100, .9);
  }
}

function casing(k: BodyKit) {
  const n = k.pick(40, 20, 10);
  if (k.lod === 2) {
    drum(k, alloy, .703, .845, .741, .708, n);
    drum(k, steel, .845, 1.746, .708, .515, n);
    return;
  }
  ring(k, alloy, [[.693, .683], [.71, .72], [.757, .741], [.818, .737], [.917, .694],
    [.942, .604], [.767, .608], [.71, .631]], n);
  drum(k, soot, .895, 1.024, .697, .673, n);
  drum(k, steel, .918, 1.188, .703, .633, n);
  drum(k, grey, 1.188, 1.751, .631, .488, n);
  for (const [z, r] of [[.906, .723], [1.187, .674], [1.738, .53], [2.056, .634]]) {
    drum(k, steel, z - .032, z + .032, r, r, n);
    if (k.lod) continue;
    drum(k, alloy, z - .011, z + .006, r + .004, r + .004, n);
    for (let i = 0; i < 24; i++) {
      const a = i * tau / 24;
      k.tube(alloy, rim(z + .031, r - .018, a), rim(z + .053, r - .018, a), .015, .015, 6);
    }
  }
  const row = (z: number, r: number) => Array.from({ length: n + 1 }, (_, j) => rim(z, r, -tau * (.25 + j / n)));
  k.drape([row(2.068, .612), row(2.691, .649)], [.829, .344], '#85765c', temper);
}

// The gearbox drives a filter and a pump on either side. Feed lines go over the top,
// the short returns go back into the case. Clips follow the actual runs.
function accessories(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.both(s => {
    const p = (x: number, h: number, z: number): V => [s * x, height + h, z];
    const barrel = (mat: string, x: number, h: number, z: number, length: number, r: number, sides = k.pick(16, 9, 4)) =>
      k.tube(mat, p(x, h, z), p(x, h, z + length), r, r, sides);
    const run = (mat: string, r: number, path: V[], clips: number[] = []) => {
      k.path(mat, path, r, near ? 7 : 4);
      if (!near) return;
      for (const j of clips) {
        const a = path[j], b = path[j + 1], dir = normal(sub(b, a)), mid = add(a, sub(b, a), .46);
        k.tube(mat === alloy ? steel : alloy, add(mid, dir, -.019), add(mid, dir, .019), r * 1.27, r * 1.27, 7);
      }
    };
    const z = 1.236 + .059 * s;
    k.box(steel, p(.599, -.147, 1.515), [.29, .29, .73], near ? .069 : 0);
    barrel(grey, .673, .063, z, .436, .111);
    if (far) return;
    barrel(steel, .673, .063, z + .412, .086, .096);
    barrel(alloy, .673, .063, z + .484, .054, .063, 6);
    barrel(steel, .669, -.17, 1.623, .314, .119);
    for (const d of [.034, .317]) barrel(soot, .673, .063, z + d, .034, .116);
    // A pair of rising lines, one large rigid one, one looping behind it to the oil cooler.
    run(alloy, .042, [p(.68, .135, z + .186), p(.68, .229, z + .186), p(.631, .316, z + .202),
      p(.464, .455, z + .328), p(.237, .552, z + .373), p(.166, .559, z + .405), p(.116, .473, z + .426)], [1, 3]);
    run(steel, .036, [p(.66, -.14, 1.83), p(.703, -.097, 1.994), p(.696, .17, 1.994),
      p(.568, .344, 1.92), p(.344, .493, 1.863), p(.284, .411, 1.852)], [1, 3]);
    if (!near) return;
    // Gear cover, inspection plug, connector and the cylinder's band clamps.
    const cover = (mat: string, start: number, end: number, r: number, n: number) =>
      k.tube(mat, p(start, -.143, 1.394), p(end, -.143, 1.394), r, r, n);
    cover(soot, .723, .756, .133, 16);
    cover(grey, .745, .771, .114, 16);
    cover(steel, .771, .79, .071, 6);
    cover(brass, .79, .805, .044, 6);
    for (let i = 0; i < 8; i++) {
      const a = tau * i / 8;
      k.tube(alloy, p(.77, -.143 + .093 * Math.sin(a), 1.394 + .093 * Math.cos(a)),
        p(.783, -.143 + .093 * Math.sin(a), 1.394 + .093 * Math.cos(a)), .012, .012, 6);
    }
    barrel(alloy, .669, -.17, 1.874, .033, .124);
    barrel(brass, .669, -.17, 1.936, .076, .053, 6);
    for (let i = 0; i < 5; i++) barrel(grey, .669, -.17, 1.666 + .039 * i, .013, .127);
    // Punched stand-offs and a loom of three tied cables. They end at the nozzle control ring.
    for (let i = -1; i <= 1; i++) {
      const d = i * .023, h = .144 + d, y = -.19 + d;
      const loom = [p(.677, y, 1.944), p(.702, y, 2.076), p(.732, y + .078, 2.153),
        p(.731, h, 2.233), p(.686, .277 + d, 2.368), p(.621, .268 + d, 2.508),
        p(.59, .28 + d, 2.645)];
      run([soot, '#a03e25', soot][i + 1], .013, loom);
      if (!i) for (const j of [1, 3, 5]) {
        const a = loom[j], v = sub(loom[j + 1], a), m = add(a, v, .44);
        k.tube(grey, add(m, normal(v), -.013), add(m, normal(v), .013), .039, .039, 8);
        k.tube(steel, m, add(m, [-s * .147, -.041, 0]), .014, .014, 5);
      }
    }
    run(brass, .021, [p(.658, .059, z + .503), p(.66, .049, 1.943), p(.651, .104, 2.018),
      p(.597, .284, 2.067), p(.405, .508, 2.097), p(.296, .538, 2.119)], [1, 3]);
    run(soot, .024, [p(.705, -.182, 1.126), p(.781, -.212, 1.177), p(.794, -.232, 1.251),
      p(.796, -.14, 1.51), p(.745, -.094, 1.621)], [1, 2]);
    run(grey, .027, [p(.633, .279, 1.098), p(.67, .308, 1.196), p(.632, .365, 1.387),
      p(.481, .513, 1.428), p(.236, .633, 1.4), p(.142, .612, 1.384), p(.113, .538, 1.329)], [1, 3, 4]);
  });
  if (far) return;
  for (let i = 0; i < (near ? 4 : 2); i++) {
    const z = 1.294 + i * .135, d = .677 - i * .027;
    const crown = Array.from({ length: near ? 13 : 7 }, (_, j): V => {
      const a = .43 + j * 2.28 / (near ? 12 : 6), r = d + .026 * Math.sin(3 * a + i * 1.2);
      return rim(z + .069 * Math.sin(3 * a + i), r, a);
    });
    k.path(i % 2 ? steel : soot, crown, i === 1 ? .036 : .023, near ? 7 : 4);
  }
  if (near) for (let i = 0; i < 16; i++) {
    // Silver plungers run into the dark hinge blocks at the roots of the petals.
    const a = i * tau / 16;
    k.tube(steel, rim(2.462, .634, a), rim(2.61, .692, a), .052, .037, 8);
    k.tube(alloy, rim(2.589, .686, a), rim(2.795, .677, a), .021, .021, 8);
    k.tube(grey, rim(2.578, .686, a), rim(2.623, .694, a), .042, .042, 6);
  }
}

// Straight tangent runs keep the webbing flat. A folded steel ratchet takes up the slack.
function tie(k: BodyKit, z: number, radius: number, side: number) {
  const width = .053, n = k.pick(18, 10, 6);
  const section = (x: number, y: number, a: number) => {
    const dx = .018 * Math.cos(a), dy = .018 * Math.sin(a);
    return [[x, y, z - width], [x + dx, y + dy, z - width], [x + dx, y + dy, z + width], [x, y, z + width]] as V[];
  };
  const rows = [section(.966, 2.552, .427)];
  for (let j = 0; j <= n; j++) {
    const a = .427 + (Math.PI - .854) * j / n;
    rows.push(section(radius * Math.cos(a), height + radius * Math.sin(a), a));
  }
  rows.push(section(-.966, 2.552, Math.PI - .427));
  k.rail(web, rows.map(row => row.reverse()));
  if (k.lod === 2) return;
  const y = 2.944, x = side * (.966 - .392 * (.966 - radius * .91) / (.608 + radius * .414));
  const middle: V = [x, y, z];
  k.rotate(middle, [0, 0, side * .406], () => {
    k.box(steel, middle, [.076, .247, .149], .012);
    k.box(web, [x + side * .046, y, z], [.022, .189, .102]);
    k.box(alloy, [x + side * .07, y + .034, z], [.032, .111, .132], .012);
    if (!k.lod) {
      for (const d of [-.076, .076]) k.box(steel, [x + side * .055, y - .02, z + d], [.073, .235, .018]);
      k.tube(soot, [x + side * .074, y - .134, z - .1], [x + side * .074, y - .134, z + .1], .025);
      k.tube(grey, [x + side * .052, y + .081, z - .091], [x + side * .052, y + .081, z + .091], .038);
    }
  });
}

function bed(k: BodyKit) {
  if (k.lod === 2) k.box('wood', [0, 2.449, 1.849], [1.521, .119, 1.94]);
  else {
    for (const x of [-.574, 0, .574]) k.box('wood', [x, 2.427, 1.849], [.123, .071, 1.871]);
    for (let i = 0; i < 8; i++) k.dark(1 - i ** 2 * .017, () =>
      k.box('wood', [0, 2.484, .958 + i * .25], [1.521, .048, .197]));
    // A single blue rope crosses the cowl and turns twice round the eye.
    const loop: V[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = .363 + (Math.PI - .726) * i / 12;
      loop.push(rim(1.209 + .789 * i / 12, .721, a));
    }
    k.path(rope, [[.937, 2.585, 1.119], ...loop, [-.936, 2.584, 2.233]], .024, k.lod ? 4 : 7);
    if (!k.lod) {
      k.hoop(steel, 'x', [.918, 2.738, 1.155], .081, .016, 12);
      for (const d of [0, .036]) k.hoop(rope, 'y', [.914, 2.7 + d, 1.139], .038, .021, 9);
      k.path(rope, [[.909, 2.731, 1.132], [.964, 2.787, 1.155], [.984, 2.753, 1.243],
        [.958, 2.647, 1.312], [.957, 2.572, 1.314]], .023, 6, .012);
    }
  }
  // The centre of the old tailgate has burnt through. The top lip sags into the gap.
  const n = k.pick(16, 8, 3), scraps: V[][] = [];
  for (let i = 0; i <= n; i++) {
    const u = 2 * i / n - 1, x = .754 * u, z = 2.754 + .061 * Math.sin(7 * u);
    const y = 2.397 + .267 * u * u + .045 * Math.sin(16 * u);
    scraps.push([[x, 2.287, z - .061], [x, y, z - .061], [x, y, z], [x, 2.287, z]]);
  }
  k.rail(soot, scraps);
  k.box(steel, [0, 2.279, 2.74], [1.965, .134, .132], .021);
  if (k.lod === 2) return;
  k.drape([2.324, 2.23].map(y => [[-.952, y, 2.811], [.952, y, 2.811]]), [.538, .081], '#272529', p => {
    for (let i = 0; i < 45; i++) {
      const u = 2 * i / 45 - 1;
      p.box(Math.abs(u) < .32 ? '#100f12' : Math.abs(u) < .6 ? '#443633' : '#757372', i * 100 / 45, 0, 2.4, 100);
      p.fill('#211e1d', [50 + 32 * u, 0], [50 + 40 * u, 0], [50 + 39 * u, 53 + 47 * Math.sin(131 * u)]);
    }
  });
}

export function jet(k: BodyKit) {
  bed(k);
  k.spring('turbine', axis(pivot), {
    axis: [0, 1, 0], hang: jolt, limit: .121, hz: 3.5, damping: .51,
    move: m => .005 * m.burn * Math.sin(43 * m.time),
  }, () => {
    casing(k);
    burner(k);
    accessories(k);
  });
  fan(k);
  nozzle(k);
  tie(k, pivot, .7, -1);
  k.spring('strap', axis(2.364), { lose: jolt, toss: [3, 4, 2], float: true }, () => tie(k, 2.364, .643, 1));
}


// A short, low bark. The frame carries the sustained roar and the sigh at cut-out.
export const ignition = [
  [0, .166, 188, 581, .14, 'whine'], [.055, .112, 1050, 527, .107, 'noise'],
  [.087, .274, 163, 49, .52, 'thump'], [.101, .347, 326, 79, .259, 'noise'],
  [.137, .27, 84, 41, .17, 'sine'],
] as const;

/** Four diminishing shock diamonds in the core, with ragged tongues round them.
 * All the light is on the truck's own geometry, including the hot edges of the leaves. */
export function afterburner(k: BodyKit) {
  const far = k.lod === 2, bright = 'bulb_fffacc', blue = 'bulb_7276ff', gold = 'bulb_ffdc65';
  const n = k.pick(20, 10, 5);
  const core = (mat: string, profile: Pair[], phase = 0) => {
    k.skin(mat, profile.map(([z, r]) => Array.from({ length: n }, (_, j) => {
      const a = j * tau / n;
      return rim(z, r * (1 + .061 * Math.sin(3 * a + 7 * z + phase)), a);
    })));
  };
  k.spring('plume', axis(3.332), {
    parent: 'turbine', axis: [0, 0, 1], motor: 2.46, exhaust: m => m.burn, hop: [0, 0, .185],
  }, () => {
    core(fire, [[3.011, .296], [3.254, .426], [3.829, .194], [4.67, .136], [5.703, .089], [6.834, .009]]);
    for (let i = 0; i < 4; i++) {
      const z = 3.766 + .931 * i - .045 * i * i, r = .382 - i * .067;
      core(i > 2 ? gold : bright, [[z - .48, .026], [z, r], [z + .49, .013]], i);
    }
    if (far) return;
    core(blue, [[3.01, .328], [3.228, .553], [3.597, .291]]);
  });
  k.spring('streaks', axis(3.332), {
    parent: 'turbine', axis: [0, 0, 1], motor: -1.58, exhaust: m => m.burn, hop: [0, 0, .097],
  }, () => {
    const count = k.pick(18, 10, 4);
    for (let i = 0; i < count; i++) {
      const a = tau * i / count, t = Math.cos(i * 4.21);
      const strip = (z: number, r: number, w: number, d: number, v: number) =>
        [rim(z, r, a + d - w), rim(z, r, a + d + w), rim(z, r - v, a + d)];
      const edge = i % 3 === 0;
      const start = strip(3.246, .481, .12, 0, .113);
      const belly = strip(3.56 + .09 * t, .479 + t * .065, .112, .027, .174);
      const tail = strip(edge ? 5.837 + .618 * t : 4.74 + .735 * t, .167 + .085 * t, .018, .194, .009);
      k.rail(edge ? hot : i % 2 ? fire : gold, far ? [start, tail] :
        [start, belly, strip(3.97, .334 + .113 * t, .051, .087, .086), tail]);
      if (!k.lod) {
        const z = 4.492 + .714 * Math.sin(i * 1.48);
        k.rail(i % 3 ? gold : fire, [strip(z, .169, .078, 0, .129),
          strip(z + .42, .296 + t * .037, .085, .126, .132),
          strip(z + .836, .221 + .056 * t, .049, .25, .112),
          strip(z + 1.567 + .284 * t, .111 + .109 * t, .018, .36, .007)]);
      }
    }
  });
  // The smoke ring drifts clear as the heat falls. It is gone well before the restart.
  k.spring('smoke', axis(3.391), {
    parent: 'turbine', axis: [0, 0, 1], motor: .84, hop: [0, .21, 2.841],
    exhaust: m => !m.burn && m.heat > .821 ? .04 + 5.32 * (1 - m.heat) : 0,
  }, () => {
    const count = k.pick(30, 16, 7);
    k.path('cage', Array.from({ length: count + 1 }, (_, j) => {
      const a = j * tau / count;
      return rim(3.514 + .048 * Math.sin(5 * a), .567 + .034 * Math.cos(4 * a), a);
    }), .065, far ? 3 : 6, .034);
    if (!k.lod) for (let j = 0; j < count; j++) {
      const a = j * tau / count, r = .082 + .036 * Math.sin(13 * a) + .024 * Math.sin(3 * a);
      k.dark(.83 + .14 * Math.sin(11 * a), () =>
        k.oval(grey, rim(3.529 + .073 * Math.sin(5 * a), .564 + .045 * Math.sin(4 * a), a), [r, r * .97, r * 1.08], 7, 4));
    }
  });
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16;
    k.spring('heat' + i, rim(3.339, .44, a), { parent: 'petal' + i, exhaust: m => m.heat > .74 ? m.heat : 0 }, () => {
      const line = (z: number, r: number) => [rim(z, r, a - .19), rim(z, r, a + .19), rim(z, r - .036, a)];
      k.rail(hot, [line(3.277, .492), line(3.385, .453)]);
    });
  }
}
