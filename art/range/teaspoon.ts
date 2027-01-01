/** The smallest grand prix class of the sixties: fifty cubic centimetres in two cylinders, fourteen gears, and a body of beaten metal that lets the wind slip past. Seen from the side it has the shape of its name. */
import { type V, type UV, X, Z, plus, steps } from './press.ts';
import { all, arch, block, c, flank, hull, line, louvre, pot, sheet, visor, type Hull } from './bodywork.ts';
import { arm, bars, blue, board, body, bright, casing, clocks, crosser, cycle, dark, drive, filler, fork, headlight, hide, legs, paint, pipe, rubber, saddle, screw, sides, white, type Make } from './motorcycle.ts';

const { PI, abs } = Math, head: V = c(0, .988, .425), tail: V = c(0, -1.0, .722);
const make: Make = { ...crosser, helmets: ['ace', 'basin'], band: 'secondary', rims: [.2286, .2286], blocks: [0, 30, .003, .024], drums: [.078, .064], legs: [.06, .3, .0185, .0135, bright], top: .74, lead: .02, bend: false, stand: .24, clothes: 'rally', mate: 'rally', block: [.4, .3], rim: { base: [.7, .7, .69], metallic: .92, roughness: .26 }, still: true,
  shade: [[.008, .66, .111], [-.32, .611, .066], [.09, .336, .104], [.428, .485, .18]],
  own: { alloy: { base: [.55, .55, .54], roughness: .4, metallic: .85 }, soot: { base: [.026, .026, .028], roughness: .5, metallic: .3 } } };
await cycle('teaspoon', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(24, 13, 7), print = flank(-.13, 1.0, .84, .34);
  // The bowl. Cut out at the sides for the knees and on top for hands and chin.
  const bowl: Hull = { wide: line([-.13, .17], [.08, .212], [.32, .224], [.55, .204], [.78, .158], [.985, .095]), top: line([-.13, .7], [.08, .782], [.3, .818], [.52, .79], [.75, .706], [.985, .575]), belt: line([-.13, .42], [.985, .415]), low: line([-.13, .15], [.15, .112], [.45, .114], [.72, .172], [.985, .275]), nt: 2.1, nb: 2.2, cap: [0, .24] };
  // Follow the bottom edge of the screen. The return must pass ahead of both clock faces.
  const edge = line([0, .411], [.18, .394], [.34, .355], [.52, .25], [.72, -.06], [.84, -.1], [1.02, -.06], [1.2, .11], [1.5, .186], [1.72, .165], [1.98, .02], [2.2, -.09], [PI, -.1]);
  const surface = hull(p, body, paint, [-.1, .99], bowl, { sided: print, starts: edge, n: [40, 56], lining: 'soot' });
  // The number lies on the curve of it.
  for (const s of sides) {
    const a0 = 1.106, a1 = 1.64, t0 = .39, t1 = .61;
    const on: UV = (q, a, t) => board(q, s > 0 ? (t - t0) / (t1 - t0) : (t1 - t) / (t1 - t0), (a - a0) / (a1 - a0));
    p.skin(body, paint, steps(p.count(10, 6, 2), a0, a1), steps(p.count(8, 5, 2), t0, t1),
      (a, t) => surface(a * s, t, .003), a => [s * Math.sin(a), Math.cos(a), 0], on);
    if (!far) {
      // The opening is rolled back on itself, then picked out with a little dark rubber trim.
      const rim = steps(p.count(28, 14, 5), 0, PI).map(v => v - .1 * Math.sin(4 * v));
      pipe(p, body, dark, rim.map(a => surface(s * a, edge(a), .001)), .0045, p.count(42, 21, 6), 6);
      for (const a of [.42, .88, 1.49, 1.75, 2.14]) {
        const q = surface(s * a, edge(a) + .022, .002);
        screw(p, body, q, [s * Math.sin(a), Math.cos(a), 0], .005);
      }
      const side = (a: number, z: number) => {
        const b = bowl.belt(a), n = z > b ? 2.1 : 2.2;
        return bowl.wide(a) * (1 - (abs(z - b) / (z > b ? bowl.top(a) - b : b - bowl.low(a))) ** n) ** (1 / n);
      };
      for (const a of [.25, .285, .32]) louvre(p, s, side, [a, .375], [a + .028, .507], .02);
    }
  }
  hull(p, body, 'soot', [.93, .996], { wide: line([.93, .085], [.996, .062]), top: line([0, .452]), belt: line([0, .425]), low: line([0, .4]), nt: 2, nb: 2, cap: [0, .02] }, { n: [5, 22] }); headlight(p, body, head, .024);
  visor(p, 'glass', 'glass', [[.427, .797, .115, .15, -.05], [.36, .866, .118, .14, -.06], [.28, .905, .1, .11, -.05], [.21, .915, .07, .06, -.03]], undefined, { twice: false }); clocks(p, c(0, .37, .812), .027, body); if (!far) p.box(body, 'soot', c(0, .385, .79), [.1, .02, .03], .004);
  // The handle: tank, cushion and tail in one piece. It grows wide again at its end, and there is a small pad on it.
  const top = line([-1, .742], [-.88, .738], [-.7, .712], [-.56, .694], [-.42, .64], [-.27, .632], [-.13, .69], [.02, .752], [.14, .762], [.235, .74]), belt = line([-1, .722], [-.6, .665], [-.3, .605], [0, .66], [.235, .68]), wide = line([-1, .07], [-.9, .082], [-.76, .064], [-.58, .05], [-.4, .062], [-.2, .072], [-.04, .098], [.12, .112], [.235, .09]);
  hull(p, body, paint, [-1, .235], { wide, top, belt, low: line([-1, .706], [-.8, .682], [-.6, .64], [-.42, .588], [-.22, .572], [0, .575], [.235, .62]), nt: 2.4, nb: 2.6, cap: [.075, .05] }, { uv: blue, n: [46, 30] });
  hull(p, body, 'saddle', [-.585, -.225], { wide: line([-.585, .046], [-.4, .058], [-.225, .062]), top: a => top(a) + .009, belt: a => top(a) - .012, low: a => top(a) - .02, nt: 3.4, nb: 3, cap: [.03, .03] }, { uv: saddle(.225, .585), n: [18, 22] });
  p.lathe(body, 'interior', c(0, -.885, .728), [0, 1, .06], [[0, .068], [.014, .066], [.021, .056], [.024, .001]], n, hide); if (!far) for (const s of sides) pipe(p, body, paint, steps(10, -.96, .2).map(a => c(s * wide(a) * .995, a, belt(a))), .0034, p.count(30, 14, 5), 5, white);
  filler(p, c(0, .06, .753), 0, .025);
  // Two thimbles side by side. The gearbox behind them has a rib for every gear and is larger than the engine.
  block(p, body, 'alloy', [[.14, .3], [.145, .2], [.1, .148], [-.19, .15], [-.215, .22], [-.2, .325], [-.03, .345], [.03, .325]], .078, { r: .016 }); for (const s of sides) {
    casing(p, c(s * .074, .075, .232), .058, .024, 6, 'plug');
    casing(p, c(s * .074, -.115, .24), .066, .02, 6, 'fins');
  }
  if (!far) for (let i = 0; i < 14; i++) p.box(body, 'alloy', c(0, -.028 - .0118 * i, .34 - .11 * abs(-.028 - .0118 * i + .1) ** 1.2), [.148, .046, .0034], 0);
  const up: V = [0, .922, -.387]; for (const x of [-.045, .045]) { const q = pot(p, 'alloy', c(x, .085, .315), up, X, { a: .042, b: .05, n: 8, pitch: .0092, head: 3, lid: .014, thick: .0018 }); if (!far) { p.tube(body, rubber, q.at(q.top), q.at(q.top + .03), .008, 7, true); p.lathe(body, 'alloy', c(x, .0, .36), [0, .2, 1], [[-.01, .012], [.03, .013], [.04, .02], [.043, .021], [.036, .012]], 12); } }
  for (const s of sides) {
    pipe(p, body, 'soot', all([s * .045, .15, .325], [s * .052, .195, .275], [s * .078, .165, .18], [s * .094, .04, .165], [s * .1, -.16, .185], [s * .104, -.38, .215], [s * .104, -.58, .23], [s * .104, -.8, .25]), [[0, .0105], [.2, .012], [.5, .031], [.62, .032], [.84, .0078], [1, .0078]], p.count(46, 22, 11), p.count(13, 8, 5));
    // Thin tubes, thin arm, thin everything.
    pipe(p, body, dark, all([s * .014, .372, .69], [s * .07, .1, .61], [s * .064, -.2, .56], [s * .055, -.55, .605]), .0095, p.count(16, 8, 4), 7); pipe(p, body, dark, all([s * .012, .398, .61], [s * .095, .22, .33], [s * .09, .12, .14], [s * .08, -.16, .145], [s * .07, -.225, .28], [s * .062, -.24, .555]), .0095, p.count(22, 11, 5), 7); p.tube(body, dark, c(s * .07, -.225, .33), c(s * .056, -.45, .575), .0095, 7);
    pipe(p, arm, dark, all([s * .06, -.225, .282], [s * .062, -.4, .285], [s * .062, -.58, .288]), .0115, p.count(8, 4, 2), 8); if (!far) { const nut = (x: number): V => c(s * x, -.595, .288); p.tube(arm, dark, nut(.054), nut(.1), .0135, 10, true); p.tube(arm, rubber, nut(.1), nut(.196), .012, 10, true); } // a passenger stands on the axle
    pipe(p, bars, bright, all([s * .06, .379, .706], [s * .069, .329, .698], [s * .063, .274, .663], [s * .043, .243, .655]), .011, p.count(10, 5, 3), p.count(8, 6, 4));
    // Pegs behind the knees, outside the springs, on two struts from the foot of the frame. The pedal ends under the toes.
    const at = (x: number): V => c(s * x, -.5, .3275); p.tube(body, dark, at(.108), at(.142), .0145, n >> 1, true); p.tube(body, rubber, at(.142), at(.234), .0125, n >> 1, true);
    pipe(p, body, dark, all([s * .07, -.225, .282], [s * .1, -.35, .298], [s * .12, -.5, .3275]), .008, p.count(7, 4, 2), p.count(8, 6, 4)); if (far) continue;
    pipe(p, body, dark, all([s * .064, -.237, .43], [s * .102, -.37, .372], [s * .12, -.5, .3275]), .0065, p.count(7, 4, 2), p.count(7, 5, 4));
    if (fine) { pipe(p, body, 'alloy', all([s * .13, -.482, .316], [s * .142, -.39, .266], [s * .15, -.33, .236]), .0048, 8, 6); p.tube(body, rubber, c(s * .144, -.33, .236), c(s * .205, -.33, .236), .0068, 8, true); }
  }
  legs(p, [.082, .56, .365], [.082, .318, .525], .019); drive(p, [.24, .15], [.288, .595], .026, .068, -.062);
  sheet(p, fork, bright, arch(.595, .285, .312, 60, 160), .033, .012, undefined, { thick: .002 }); sheet(p, body, bright, arch(-.595, .288, .315, 62, 128), .036, .012, undefined, { thick: .002 });
  p.box(body, 'lamp_tail', tail, [.05, .014, .014], fine ? .005 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .006), [.036, .008, .006]);
});
