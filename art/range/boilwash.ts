/** A racer without pistons, 1990: two rotors and a very fast spin. It is a washing machine all the same. A round glass door on each side with the rotor tumbling behind it, a sock in the seal, a drawer for the powder, drain hoses for pipes, towels on the box and the programme dial at the back. */
import { bolt, brushed, headlight, shedPrint } from './shed_fittings.ts';
import { type V, X, Z, plus, mul, steps } from './press.ts';
import { all, arch, axes, block, c, flank, hull, line, racer, sheet, visor } from './bodywork.ts';
import { arm, blue, body, bright, clocks, crosser, cycle, dark, drive, fork, gold, hide, pipe, plate, board, rubber, sides, white, paint, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .93, .77), tail: V = c(.03, -.9, .965);
const make: Make = { ...crosser, helmets: ['race', 'sport'], band: 'secondary', rims: [.2159, .2159], wires: false, blocks: [0, 28, .004, .036], cast: [3, .03], discs: { front: .16, rear: .105, two: true }, legs: [.106, .5, .0205, .0275, 'gilt'], top: .86, lead: .02, bend: false, stand: .24, clothes: 'rally', mate: 'gown', block: [.6, .34], rim: { base: [.05, .05, .053], metallic: .6, roughness: .4 }, still: true,
  shade: [[.212, .439, .19], [.51, .788, .144], [-.145, .777, .102], [-.77, .946, .1]],
  own: { alloy: { base: [.157, .17, .19], roughness: .36, metallic: .76 }, gilt: { base: [.68, .44, .11], roughness: .3, metallic: .9 }, soot: { base: [.026, .026, .028], roughness: .45, metallic: .3 }, steel: { base: [.62, .62, .61], roughness: .3, metallic: .95 }, hose: { base: [.194, .213, .234], roughness: .48 }, towel: { base: [.83, .84, .82], roughness: .95 }, brass: { base: [.7, .45, .12], roughness: .3, metallic: .85 } } };
await cycle('boilwash', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(40, 20, 9);
  // White goods: flat sides, round corners.
  const cut = line([0, .46], [.5, .44], [.72, .2], [.95, -.2], [1.1, -.46], [PI, -.47]);
  hull(p, body, paint, [-.48, .95], { wide: line([-.48, .175], [-.2, .206], [.15, .212], [.45, .212], [.7, .176], [.95, .082]), top: line([-.48, .33], [-.1, .64], [.12, .84], [.34, .975], [.56, 1.015], [.76, .96], [.95, .835]), belt: line([-.48, .24], [.1, .47], [.5, .8], [.95, .79]), low: line([-.48, .15], [0, .128], [.32, .15], [.44, .42], [.5, .56], [.66, .69], [.95, .735]), nt: 3.4, nb: 3.2, cap: [.02, .15] }, { sided: flank(-.5, .97, 1.03, .27), starts: cut, n: [46, 52], lining: 'soot' });
  visor(p, 'glass', 'glass', [[.7, .985, .15, .15, -.05], [.62, 1.045, .155, .15, -.05], [.52, 1.095, .14, .13, -.05], [.46, 1.112, .1, .09, -.05]], undefined, { twice: false }); clocks(p, c(0, .44, 1.045), .038, body); if (!far) p.box(body, 'soot', c(0, .46, 1.01), [.16, .02, .05], .006, undefined, axes(-.7));
  plate(p, body, c(0, .868, .9115), [-.146, 0, 0], [0, .052, .083], board);
  p.box(body, 'soot', c(0, .914, .781), [.212, .094, .073], far ? 0 : .031);
  for (const s of sides) {
    headlight(p, body, c(s * .064, .962, .778), .039, bright, 'lamp_head', [s * .16, 0, -.987]);
    if (!far) {
      // The inlet follows the cheek of the fairing behind the bezel.
      const path: V[] = [c(s * .067, .924, .798), c(s * .09, .899, .796), c(s * .117, .872, .795), c(s * .141, .831, .796), c(s * .151, .797, .802)];
      pipe(p, body, 'soot', path, [[0, .019], [.6, .025], [1, .012]], 9, 7);
      for (const h of [-.007, .007]) pipe(p, body, bright, path.map((q, i) => plus(q, [s * .019, h, -.011 + i * .001])), .003, 10, 5);
      p.box(body, dark, c(s * .143, .758, .833), [.034, .03, .075], .009);
      p.box(body, 'lamp_indicator', c(s * .159, .754, .833), [.011, .021, .064], fine ? .005 : 0);
    }
  }
  // The door on each side, and what goes round behind it.
  const at = (s: number, x: number, r = 0, t = 0): V => c(s * x, .03 + r * cos(t), .42 + r * sin(t)), turn = (s: number, m: string, name: string, rows: number[][], k = n) => p.lathe(name, m, at(s, 0), mul(X, s), rows.map(([r, x]) => [x, r]), k);
  for (const s of sides) {
    const side = s < 0 ? '_L' : '_R', rotor = 'rotor' + side; p.node(rotor, at(s, .214));
    // A dark well so the drilled drum and polished rotor read through the door glass.
    const axis = mul(X, s);
    turn(s, 'soot', body, [[.158, .191], [.155, .213], [.001, .2131]]);
    if (!far) {
      turn(s, 'alloy', body, [[.136, .2131], [.128, .214], [.086, .2141]]);
      if (fine) for (const [r, k] of [[.118, 32], [.103, 27], [.089, 24]]) for (const t of steps(k, 0, 2 * PI).slice(1))
        p.lathe(body, 'soot', at(s, .215, r, t), axis, [[0, .0045], [0, .0001]], 6);
    }
    const eps = (t: number, k: number) => [k * (.0145 * cos(3 * t) + .094 * cos(t)), k * (.0145 * sin(3 * t) + .094 * sin(t))]; const ring = steps(p.count(60, 30, 14), 0, 2 * PI), wall = (k0: number, x0: number, k1: number, x1: number, f: number) => p.skin(body, 'alloy', ring, [0, 1], (t, u) => { const [a, b] = eps(t, k0 + (k1 - k0) * u); return c(s * (x0 + (x1 - x0) * u), .03 + a, .42 + b); }, t => x0 === x1 ? [s, 0, 0] : c(0, f * cos(t), f * sin(t)), undefined, 1, true);
    wall(1.15, .213, 1.15, .232, 1); wall(1.15, .232, 1.0, .232, 1); wall(1.0, .232, 1.0, .213, -1);
    const R = (t: number) => .0705 * (1 + .15 * cos(3 * t) + .03 * cos(6 * t)), round = (k0: number, x0: number, k1: number, x1: number) => p.skin(rotor, 'steel', ring, [0, 1], (t, u) => c(s * (x0 + (x1 - x0) * u), .03 + R(t) * (k0 + (k1 - k0) * u) * cos(t), .42 + R(t) * (k0 + (k1 - k0) * u) * sin(t)), t => x0 === x1 ? [s, 0, 0] : c(s * .2, cos(t), sin(t)), undefined, 1, true);
    round(1, .2145, 1, .236); round(1, .236, .45, .236); turn(s, 'brass', rotor, [[.034, .236], [.034, .241], [.028, .244], [.001, .2445]], p.count(24, 12, 7));
    turn(s, rubber, body, [[.158, .206], [.151, .222], [.13, .222], [.126, .216], [.128, .212]]); turn(s, bright, body, [[.151, .2], [.153, .236], [.164, .248], [.176, .246], [.181, .234], [.179, .2]]); turn(s, 'lamp_glass', body, [[.15, .24], [.12, .253], [.075, .262], [.001, .266]]);
    p.box(body, dark, plus(at(s, .242), [0, 0, -.165]), [.023, .094, .037], far ? 0 : .009);
    p.box(body, bright, plus(at(s, .253), [0, 0, -.165]), [.018, .078, .024], far ? 0 : .006, brushed);
    if (!far) {
      turn(s, 'soot', body, [[.175, .21], [.187, .217], [.188, .224], [.181, .231]]);
      turn(s, 'steel', body, [[.159, .247], [.167, .252], [.172, .249]]);
      turn(s, rubber, body, [[.15, .225], [.147, .239], [.141, .24], [.134, .22]]);
      turn(s, bright, rotor, [[.021, .244], [.02, .248], [.013, .249]], 12);
      p.box(body, 'soot', plus(at(s, .244), [0, 0, .165]), [.03, .076, .032], .01);
      p.tube(body, bright, plus(at(s, .258), [0, -.051, .163]), plus(at(s, .258), [0, .05, .163]), .011, 10, true);
      if (fine) {
        bolt(p, rotor, at(s, .251), axis, .009);
        for (const t of steps(3, 0, 2 * PI).slice(1)) {
          const q = at(s, .237, .054, t);
          p.lathe(rotor, 'alloy', q, axis, [[0, .014], [.002, .011], [.002, .001]], 12);
          bolt(p, rotor, plus(q, axis, .003), axis, .005);
        }
        for (const t of steps(8, PI / 8, PI * 2.125).slice(1)) bolt(p, body, at(s, .248, .17, t), axis, .004);
        for (const h of [-.033, .033]) bolt(p, body, plus(at(s, .263), [0, h, -.166]), axis, .004);
      }
    }
    // The drawer for the powder.
    p.box(body, 'soot', c(s * .2, .49, .855), [.04, .088, .194], far ? 0 : .012);
    p.box(body, paint, c(s * .214, .49, .855), [.028, .079, .186], far ? 0 : .009, blue);
    p.box(body, dark, c(s * .229, .49, .837), [.009, .015, .118], fine ? .003 : 0);
    p.box(body, bright, c(s * .233, .49, .842), [.012, .008, .129], fine ? .003 : 0, brushed);
    plate(p, body, c(s * .23, .49, .871), [0, 0, -s * .162], [0, .035, 0], (_, u, v) => [.52 + .47 * u, .394 + .11 * v]);
    for (const h of [.829, .884]) bolt(p, body, c(s * .221, .584, h), axis, .004);
    // A sock got caught in the seal. It flaps in the wind.
    const sock = 'sock' + side, o = at(s, .236, .154, PI + .62); p.node(sock, o); const way = [plus(o, c(-s * .02, .03, .022)), o, plus(o, c(s * .03, -.06, -.018)), plus(o, c(s * .03, -.13, .004)), plus(o, c(s * .022, -.19, -.022)), plus(o, c(s * .022, -.222, -.055)), plus(o, c(s * .024, -.225, -.107))];
    const fat = (t: number) => line([0, .015], [.12, .021], [.5, .024], [.78, .028], [.92, .025], [1, .01])(t), bits = 10;
    const spine = (t: number): V => { const i = Math.min(way.length - 2, Math.floor(t * (way.length - 1))), u = t * (way.length - 1) - i, [a, b, e, d] = [way[Math.max(0, i - 1)], way[i], way[i + 1], way[Math.min(way.length - 1, i + 2)]]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (e[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * e[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * e[k] + d[k]) * u ** 3)) as V; };
    for (let k = 0; k < bits; k++) pipe(p, sock, k % 2 ? paint : 'towel', steps(4, k / bits, (k + 1) / bits).map(spine), [[0, fat(k / bits)], [1, fat((k + 1) / bits)]], p.count(6, 3, 1), p.count(12, 7, 4), k % 2 ? gold : undefined);
  }
  p.box(body, 'soot', c(0, .37, .42), [.3, .3, .05], far ? 0 : .01, undefined, axes(.1)); block(p, body, 'alloy', [[.255, .54], [.285, .4], [.24, .215], [0, .17], [-.25, .19], [-.3, .36], [-.2, .52], [.05, .585]], .11, { r: .02 });
  // Drain hoses: ribbed, up the back and over in a hook, as behind any machine.
  for (const s of sides) {
    const N = p.count(150, 36, 12), route = all([s * .08, .235, .24], [s * .13, .15, .16], [s * .15, -.06, .15], [s * .158, -.26, .205], [s * .158, -.4, .42], [s * .15, -.52, .68], [s * .142, -.68, .85], [s * .14, -.83, .985], [s * .14, -.92, 1.02], [s * .14, -.985, .985], [s * .14, -1.01, .915]);
    pipe(p, body, 'hose', route, Array.from({ length: N + 1 }, (_, i) => [i / N, fine ? .0285 + .0055 * (i % 2) : .031]), N, p.count(14, 9, 5)); p.lathe(body, 'soot', c(s * .14, -1.012, .908), [0, -1, .3], [[0, .029], [0, .0001]], p.count(14, 9, 5));
    if (!far) {
      p.box(body, bright, c(s * .14, -.845, .99), [.09, .012, .02], .004, brushed, axes(.5));
      p.lathe(body, bright, c(s * .14, -1.01, .915), [0, -1, .286], [[-.024, .035], [-.004, .035], [.006, .031], [.006, .027]], 16);
      p.lathe(body, rubber, c(s * .14, -1.01, .915), [0, -1, .286], [[-.04, .033], [-.024, .035]], 16);
      p.lathe(body, bright, c(s * .15, -.52, .68), [0, .784, .621], [[-.009, .036], [.009, .036]], 16);
      bolt(p, body, c(s * .188, -.52, .68), mul(X, s), .006);
    }
  }
  // Tank, a thin seat, and the box at the back with folded towels on it.
  hull(p, body, paint, [-.17, .33], { wide: line([-.17, .09], [0, .15], [.18, .16], [.33, .12]), top: line([-.17, .86], [-.02, .93], [.14, .975], [.33, .945]), belt: line([-.17, .81], [.33, .84]), low: line([-.17, .77], [.05, .735], [.33, .76]), nt: 3, nb: 4, cap: [.04, .06] }, { uv: blue, n: [22, 34] }); p.lathe(body, bright, c(0, .11, .963), [0, 1, .2], [[0, .035], [.01, .034], [.014, .026], [.015, .001]], n);
  for (const s of sides) pipe(p, body, paint, steps(6, -.13, .3).map(a => c(s * (line([-.17, .09], [0, .15], [.18, .16], [.33, .12])(a) + .001), a, .868 + .1 * a)), .006, p.count(14, 7, 3), 5, white);
  hull(p, body, 'interior', [-.52, -.13], { wide: line([-.52, .13], [-.36, .15], [-.13, .09]), top: line([-.52, .905], [-.44, .85], [-.32, .835], [-.13, .868]), belt: line([-.52, .82], [-.13, .81]), low: line([-.52, .8], [-.13, .79]), nt: 4, nb: 5, cap: [.02, .03] }, { uv: hide, n: [20, 28] });
  const tilt = axes(.0997); p.box(body, paint, c(0, -.69, .925), [.256, .14, .39], far ? 0 : .034, blue, tilt); p.box(body, paint, c(0, -.69, .897), [.2585, .026, .33], far ? 0 : .004, white, tilt);
  const pile = c(0, -.672, .999); for (let i = 0; i < 3; i++) p.box(body, 'towel', plus(pile, tilt[1], .012 + .0275 * i), [.216 - .006 * i, .026, .224 - .004 * i], far ? 0 : .011, undefined, tilt); if (!far) for (const z of [-.078, -.056, .056, .078]) p.box(body, paint, plus(plus(pile, tilt[1], .0805), tilt[2], z), [.204, .003, .012], 0, white, tilt);
  if (fine) for (const s of sides) for (let i=0; i<3; i++) {
    const x = s * (.108 - .003 * i), a = plus(plus(pile, tilt[1], .013 + .0275 * i), X, x);
    p.lathe(body, paint, plus(a, tilt[2], -.081), tilt[2], [[0, .004], [.162, .004]], 5, white);
    for (const dz of [.052, .077]) p.box(body, paint, plus(a, tilt[2], dz), [.005, .021, .009], 0, white, tilt);
  }
  p.box(body, 'hose', c(0, -.888, .945), [.224, .104, .012], far ? 0 : .005); const knob = c(-.052, -.896, .945); p.node('dial', knob); p.lathe('dial', paint, knob, Z, [[0, .04], [.01, .038], [.014, .03], [.03, .028], [.034, .024], [.035, .001]], p.count(28, 14, 7), blue); p.box('dial', paint, plus(knob, [0, .012, .035]), [.008, .026, .004], 0, white);
  plate(p, body, plus(knob, Z, -.001), [.102, 0, 0], [0, .102, 0], (_, u, v) => [.423 + .081 * u, .012 + .083 * v]);
  if (fine) p.lathe('dial', bright, knob, Z, [[.007, .039], [.011, .039], [.014, .034]], 24);
  for (const [i, m] of [[0, 'lamp_tail'], [1, 'lamp_tail'], [2, 'lamp_indicator']] as const) p.lathe(body, m, c(.02 + .032 * i, -.894, .968), Z, [[0, .0135], [.007, .012], [.01, .001]], p.count(16, 9, 5)); p.box(body, 'lamp_brake', c(.052, -.896, .928), [.09, .022, .006]);
  racer(p, .7, .318, .41, .3, [-.21, .4], [.232, .821, -.285]);
  drive(p, [.39, .11], [.318, .7], .036, .098, -.108);
  for (const [name, z, y, r, to] of [[fork, .7, .3, .318, 165], [arm, -.7, .318, .338, 118]] as const) {
    sheet(p, name, paint, arch(z, y, r, 44, to), .068, .036, blue);
    if (!far) for (const s of sides) pipe(p, name, paint, arch(z, y, r - .01, 51, to - 9).map(q => plus(q, X, s * .039)), .004, p.count(21, 11, 0), 5, white);
  }
});

shedPrint('boilwash');
