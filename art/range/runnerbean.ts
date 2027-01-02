/** A very small boot. Everything that wouldn't go in has to go on top. */
import { Press, type UV, type V, X, Y, Z, plus, steps, sub } from './press.ts';
import { sides, body, chrome, black, dark } from './touring.ts';
import { plate, rail } from './open.ts';
import { small } from './small.ts';
import { crew } from './crew.ts';

const { sin, cos, PI } = Math;
const cloth: UV = ([x, y, z]) => [.5 + (x - .055) * 3.25 + z * 1.36, (2.31 - y) * 3.25 + z * 1.91];
function upholstery(p: Press) {
  const n = 'chair', x = .055, count = p.count(16, 10, 6), fine = !p.lod, far = p.lod === 2;
  p.node(n, [x, 1.37, .267]);
  const cushion = (a: V, b: V, r: number, lean = 0) => p.box(n, 'damask', a, b, fine ? r : 0, cloth, [X, [0, cos(lean), sin(lean)], [0, -sin(lean), cos(lean)]]);
  cushion([x, 1.544, .267], [.812, .198, .736], .054);
  cushion([x, 1.688, .182], [.596, .182, .598], .072);
  cushion([x, 1.923, .582], [.784, .925, .201], .097, .119);
  cushion([x, 2.341, .625], [.812, .172, .212], .083);
  for (const s of sides) {
    const a = x + .34 * s;
    cushion([a, 1.739, .258], [.172, .405, .683], .076);
    p.lathe(n, 'damask', [a, 1.936, .214], Z, [[-.381, .003], [-.376, .085], [-.341, .117], [.321, .117], [.369, .066], [.369, .003]], count,
      ([, , z], u) => [z * 3.25, 2 * u]);
    if (!far) {
      p.tube(n, 'brass', [a, 1.936, -.165], [a, 1.936, -.179], .023, count, true);
      rail(p, n, 'mustard', .006, steps(count, 0, PI * 2).map(t => [a + .097 * cos(t), 1.936 + .097 * sin(t), -.146]));
      // Piping runs down the wings and around the sprung cushion. Tack heads catch the sun.
      rail(p, n, 'mustard', .006, [[a, 1.619, -.071], [a, 1.737, -.089], [a, 1.814, -.073]]);
      rail(p, n, 'mustard', .005, [[x + s * .288, 1.69, -.05], [x + s * .255, 1.69, -.113], [x, 1.69, -.113]]);
      rail(p, n, 'mustard', .006, [[x + s * .369, 1.557, .581], [x + s * .369, 2.26, .669], [x + s * .336, 2.363, .727], [x, 2.363, .736]]);
      if (fine) for (const t of steps(10, 0, PI * 2).slice(1)) {
        const at: V = [a + .074 * cos(t), 1.936 + .074 * sin(t), -.16];
        p.lathe(n, 'brass', at, Z, [[-.009, .001], [-.007, .007], [.002, .007]], 6);
      }
      for (const f of sides) {
        p.lathe(n, 'hide', [a, 1.342, .259 + f * .289], Y, [[0, .044], [.036, .043], [.075, .025], [.12, .06]], count);
        p.tube(body, chrome, [.604 * s, 1.288, .262 + f * .426], [.604 * s, 1.358, .262 + f * .426], .014);
        p.tube(body, black, [-.611, 1.361, .262 + f * .426], [.611, 1.361, .262 + f * .426], .018);
      }
      p.tube(n, 'cord', [a, 1.887, -.166], [a, 2.064, -.039], .014);
      p.tube(n, 'cord', [a, 2.064, -.039], [a, 2.064, .424], .014);
      p.tube(n, 'cord', [a, 2.064, .424], [a, 1.888, .682], .014);
    }
    // The back of the chair gets the most screen time.
    if (!far) for (const h of [1.579, 2.154]) {
      p.tube(n, 'cord', [x, h, .704 + .127 * (h - 2)], [a, h, .704 + .127 * (h - 2)], .012);
      p.tube(n, 'cord', [a, h, .704 + .127 * (h - 2)], [a + .062 * s, h, .623 + .127 * (h - 2)], .012);
    }
    if (far) continue;
    for (const h of [1.58, 2.15]) p.tube(n, 'cord', [a, h, .703 + .127 * (h - 2)], [x - .34 * s, 3.73 - h, .703 + .127 * (1.73 - h)], .009);
  }
  if (fine) {
    for (const j of [0, 1, 2, 3]) for (let i = -2; i <= 2 - j % 2; i++) {
      const a = x + (i + .5 * (j % 2)) * .124, y = 1.69 + .18 * j, z = .68 + .118 * (y - 1.92);
      p.tube(n, 'brass', [a, y, z], [a, y, z + .012], .013, 8, true);
    }
    for (const s of sides) rail(p, n, 'cord', .009, steps(14, 0, PI * 2).map(t => [x + s * (.067 + .067 * cos(t)), 1.865 + .045 * sin(t) + .023 * cos(t), .71 + s * .012]));
    p.tube(n, 'cord', [x, 1.863, .719], [x + .054, 1.625, .697], .011);
    p.tube(n, 'cord', [x, 1.863, .719], [x - .093, 1.692, .685], .009);
    p.tube(n, 'cord', [x, 1.864, .669], [x, 1.864, .745], .036, 10, true);
  }
}

function shopping(p: Press) {
  const fine = !p.lod, far = p.lod === 2, k = p.count(20, 10, 6);
  const a: V = [-.486, 1.367, .313], n = 'bucket';
  p.node(n, a);
  p.lathe(n, 'sky', a, Y, [[0, .004], [0, .108], [.272, .148], [.272, .136], [.016, .099], [.016, .004]], k);
  p.lathe(n, chrome, a, Y, [[.249, .147], [.26, .154], [.28, .153], [.281, .135]], k);
  if (!far) {
    rail(p, n, chrome, .008, steps(k / 2, 0, PI).map(t => plus(a, [.019 * sin(t), .23 + .164 * sin(t), .152 * cos(t)])));
    p.tube(n, 'scarlet', plus(a, [.019, .391, -.054]), plus(a, [.019, .391, .054]), .016);
    for (const s of sides) p.tube(n, 'brass', plus(a, [0, .23, s * .14]), plus(a, [0, .23, s * .161]), .018, 8, true);
  }
  // A roll of carpet with a fringe and a spiral of underlay at each end.
  const roll: V = [-.072, 1.511, .836];
  p.lathe(body, far ? 'wax' : 'carpet', roll, X, [[-.597, .002], [-.597, .144], [.597, .144], [.597, .002]], k,
    far ? undefined : ([x], u) => [(x - roll[0]) / 1.2 + .5, 2 * u]);
  for (const s of sides) {
    for (const x of [.227, .498]) p.lathe(body, x > .4 ? 'mustard' : 'cord', roll, X, [[x * s - .013, .146], [x * s + .013, .146]], k);
    if (!fine) continue;
    rail(p, body, 'wool', .006, steps(52, 0, PI * 6).map(t => plus(roll, [.599 * s, (.015 + .0065 * t) * sin(t), (.015 + .0065 * t) * cos(t)])));
    for (let i = 0; i < 25; i++) {
      const t = i * .245;
      p.tube(body, 'wool', plus(roll, [.58 * s, .142 * sin(t), .142 * cos(t)]), plus(roll, [s * (.63 + .01 * sin(5 * t)), .149 * sin(t) - .009, .149 * cos(t)]), .005, 4);
    }
  }
  // Bear rides facing back, on the very last bit of luggage.
  const toy = 'bear', lap: V = [.332, 1.647, .874];
  p.node(toy, lap);
  const ball = (m: string, x: number, y: number, z: number, w: number, h = w, d = w) => {
    const c = plus(lap, [x, y, z]);
    const at = (u: number, v: number): V => plus(c, [w * cos(v) * sin(u), h * sin(v), d * cos(v) * cos(u)]);
    p.skin(toy, m, steps(p.count(11, 6, 4), 0, PI * 2), steps(p.count(6, 3, 3), -1.56, 1.56), at, (u, v) => [cos(v) * sin(u), sin(v), cos(v) * cos(u)], undefined, 1, true);
  };
  ball('hide', 0, .116, 0, .114, .164, .098); ball('hide', 0, .337, .002, .154, .141, .133);
  ball('cord', 0, .306, .113, .087, .053, .037); ball(black, 0, .333, .151, .022, .015, .012);
  for (const s of sides) {
    ball('hide', s * .127, .445, 0, .055);
    ball('hide', s * .093, .018, .067, .067, .076, .107);
    if (!far) {
      ball('cord', s * .13, .447, .038, .036, .036, .026);
      ball(black, s * .06, .366, .121, .015);
      if (fine) {
        ball('wool', s * .06 - .004, .372, .132, .004);
        rail(p, toy, black, .003, [[lap[0], 1.974, 1.023], [lap[0], 1.942, 1.026], [lap[0] + s * .023, 1.95, 1.025]]);
      }
      ball('hide', s * .126, .139 + .032 * s, .023, .056, .085, .057);
      ball('cord', s * .093, .018, .163, .043, .046, .019);
    }
    p.box(toy, 'scarlet', plus(lap, [.034 * s, .22, .098]), [.058, .04, .021], fine ? .009 : 0);
  }
  p.tube(toy, 'scarlet', plus(lap, [0, .203, 0]), plus(lap, [0, .238, 0]), .086, k);
}

function errands(p: Press) {
  const fine = !p.lod, far = p.lod === 2;
  for (const s of sides) {
    const mop = s > 0, n = mop ? 'mop' : 'broom', k = mop ? 'R' : 'L';
    const a: V = [s * .698, 1.256, -.198], b: V = [s * .503, 2.19, -.41];
    p.node(n, a);
    p.tube(n, 'mustard', a, b, .021);
    p.tube(n, 'hide', plus(b, sub(a, b), .165), b, .026, undefined, true);
    p.tube(n, 'mustard', a, [.529 * s, .851, -.208], .022);
    p.tube(n, 'mustard', [.529 * s, .851, -.208], [.288 + s * .102, .399, -.372], .022);
    p.box(n, black, [.288 + s * .102, .398, -.372], [.071, .022, .088]);
    if (mop) {
      p.tube(n, 'scarlet', b, plus(b, [-.029, .093, -.021]), .046, 10, true);
      for (let i = 0; i < p.count(20, 7, 3); i++) {
        const t = i * 2.4, c = cos(t), d = sin(t), h = .142 + .031 * cos(5 * t);
        const bend = plus(b, [-.03 + .081 * c, h, .083 * d]);
        p.tube(n, 'wool', plus(b, [-.022 + .024 * c, .066, .025 * d]), bend, .017, 5);
        p.tube(n, 'wool', bend, plus(b, [-.038 + .128 * c, .017 + .057 * d, .131 * d]), .017, 5, true);
      }
    } else {
      p.box(n, 'hide', b, [.262, .063, .092], fine ? .018 : 0);
      p.box(n, 'mustard', plus(b, Y, .083), [.248, .113, .078]);
      if (fine) for (let i = -9; i <= 9; i++) for (const f of sides)
        p.tube(n, i % 3 ? 'mustard' : 'cord', plus(b, [.012 * i, .021, f * .034]), plus(b, [.015 * i, .143 + sin(i) * .008, f * .05]), .007, 4);
    }
    // The reins come through eyes at the gutter. Each is two lengths of string with a sliding knot.
    const eye: V = [s * .676, 1.265, -.055];
    p.tube(body, chrome, [.6 * s, 1.277, -.055], eye, .015);
    p.tube(body, 'cord', eye, [.3 + .138 * s, .739, -.271], .009);
    for (const upper of [true, false]) {
      const part = (upper ? 'rein' : 'loop') + k;
      p.node(part);
      p.tube(part, 'cord', [0, 0, 0], [0, upper ? -.677 : -.695, 0], .012);
      if (upper && !far) {
        p.tube(part, 'hide', [0, -.073, 0], [0, .066, 0], .022, 8, true);
        p.tube(part, 'cord', [0, .046, 0], [0, .078, 0], .028, 8, true);
        if (fine) rail(p, part, 'cord', .008, steps(10, 0, 2 * PI).map(t => [.022 * sin(t), .104 - .038 * cos(t), .011 * sin(t)]));
      }
    }
    for (const f of sides) {
      const part = (f < 0 ? 'front' : 'back') + k;
      p.node(part);
      p.tube(part, 'cord', [0, 0, 0], [0, .793, 0], .013);
      if (fine) p.tube(part, 'hide', [0, .035, 0], [0, .091, 0], .022);
    }
    if (far) continue;
    // The passenger's notes, open on the same page since the start.
    const book: V = [-.305 + s * .081, .72, -.178], page: V[] = [[.977, s * .14, -s * .16], [-s * .21, .743, -.635], [.03, .638, .769]];
    p.box('interior', 'sky', book, [.17, .015, .215], 0, undefined, page);
    p.box('interior', 'wool', plus(book, page[1], .014), [.166, .018, .205], 0, undefined, page);
    if (fine) for (let i = -2; i <= 2; i++) p.box('interior', dark, plus(plus(book, page[1], .024), page[2], i * .037), [.119, .001, .006], 0, undefined, page);
  }
  const hinge: V = [.771, .577, .389];
  p.node('padlock', hinge);
  p.box('door_FR', dark, [.714, .599, .354], [.038, .078, .252]);
  p.tube('door_FR', chrome, [.744, .604, .239], [.744, .604, .478], .016, 8, true);
  p.tube('door_FR', chrome, [.739, .61, .389], hinge, .018);
  if (!far) rail(p, 'padlock', chrome, .009, steps(10, 0, PI).map(t => plus(hinge, [0, .045 * sin(t) - .04, .036 * cos(t)])));
  p.box('padlock', 'brass', plus(hinge, Y, -.08), [.054, .086, .106], fine ? .015 : 0);
  if (!far) p.tube('padlock', black, plus(hinge, [.026, -.074, 0]), plus(hinge, [.03, -.074, 0]), .012, 6, true);
  const base: V = [-.49, 1.301, .934];
  p.node('aerial', base);
  p.tube('aerial', black, base, [-.652, 1.89, 1.055], .009);
  p.tube('aerial', black, [-.652, 1.89, 1.055], [-.58, 2.307, 1.283], .007);
  p.tube('aerial', 'scarlet', [-.58, 2.307, 1.283], [-.579, 2.339, 1.294], .021, 8, true);
}

await small({
  id: 'runnerbean', head: [.504, .582, -1.477], brake: [.583, .527, 1.514], number: 'S T R I N G', legend: 'DE LUXE',
  nose: -1.456, tail: 1.49, foot: -.695, brow: -.425, peak: .966, back: 1.163, jamb: .41, top: 1.35, belt: .774, crown: .606,
  finish(p) {
    p.box(body, chrome, [0, .538, -1.481], [.743, .252, .038], p.lod ? 0 : .018);
    p.box(body, black, [0, .538, -1.497], [.703, .213, .019], p.lod ? 0 : .009);
    for (let i = -3; i <= 3; i++) p.box(body, chrome, [0, .538 + .028 * i, -1.509], [.702, .009, .014], 0, undefined, [X, [0, .94, .342], [0, -.342, .94]]);
    if (p.lod < 2) {
      for (let i = -5; i <= 5; i++) p.box(body, dark, [i * .059, .538, -1.507], [.008, .204, .007]);
      plate(p, body, [0, .558, -1.523], .088, -1, true);
      for (const s of sides) {
        const latch: V = [s * .282, .363, 1.509];
        p.box('bootlid', chrome, latch, [.08, .021, .046], .008);
        p.tube('bootlid', chrome, plus(latch, X, -.027), plus(latch, X, .027), .014, 8, true);
      }
    }
    p.box('bootlid', chrome, [0, .727, 1.508], [.202, .032, .046], p.lod ? 0 : .014);
    upholstery(p); shopping(p); errands(p);
    crew(p, 'roof', 'tweed');
    // Through glass and in shade, one grade coarser than the one on the roof.
    const reader = new Press(Math.min(p.lod + 1, 2));
    crew(reader, 'reader', 'rally', { passenger: true, headOnly: p.lod === 2 });
    for (const [name, node] of reader.nodes) p.nodes.set(name, node);
  },
});
