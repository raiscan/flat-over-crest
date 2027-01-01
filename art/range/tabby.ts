/** A sporting road bike one can also travel on. Three cylinders side by side, and three pipes that sweep to the right and end in one. Two narrow lamps, a pale chin and a few stripes: a ginger cat, at the second look. */
import { type V, X, plus, steps } from './press.ts';
import { all, arch, axes, beam, block, c, cowl, flank, hull, inlay, line, louvre, pad, panel, peg, sheet, tablet, visor } from './bodywork.ts';
import { arm, blue, board, body, bright, casing, coil, crosser, cycle, dark, dialTilt, drive, filler, fork, gold, label, paint, pipe, plate, rotor, rubber, saddle, screw, sides, type Make } from './motorcycle.ts';

const { sin, max, min, hypot, sqrt, atan, PI } = Math, head: V = c(0, .77, .895), tail: V = c(0, -.93, .982);
const make: Make = { ...crosser, helmets: ['sport', 'tour'], rims: [.2159, .2159], wires: false, blocks: [0, 28, .005, .036], cast: [5, .02, .14, true], discs: { front: .155, rear: 0, two: true }, legs: [.104, .635, .0205, .0275, 'slate'], stand: .3, clothes: 'rally', mate: 'cross', block: [.55, .6], rim: { base: [.075, .075, .08], metallic: .7, roughness: .36 },
  still: true, bend: [[.03, 1.036, -.374], [.07, 1.038, -.374], [.165, 1.089, -.359]],
  shade: [[.122, .919, .167], [.399, .834, .142, .099], [-.349, .796, .131], [.026, .473, .148]],
  own: { alloy: { base: [.55, .55, .54], roughness: .4, metallic: .85 }, slate: { base: [.075, .077, .082], roughness: .44, metallic: .7 }, grain: { base: [.032, .03, .03], roughness: .74 }, soot: { base: [.024, .024, .026], roughness: .5, metallic: .2 }, copper_steel: { base: [.42, .13, .03], roughness: .3, metallic: .2, clearcoat: .7 } } };
const soft = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
await cycle('tabby', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(28, 14, 8), r = (x: number) => far ? 0 : x;
  /** A stripe on a side: from its wide end to its point, a little bent. */
  const stripe = (skin: (y: number, z: number) => number, [y0, z0]: number[], [y1, z1]: number[], w: number, bend: number) => { const l = hypot(y1 - y0, z1 - z0), u = (y1 - y0) / l, v = (z1 - z0) / l; if (!far) for (const s of sides) p.skin(body, paint, [-1, 1], steps(p.count(14, 7, 2)).map(t => 1 - (1 - t) ** 1.6), (k, t) => { const q = -bend * sin(PI * t) + k * w * sqrt(1 - t), y = y0 + l * t * u - q * v, z = z0 + l * t * v + q * u; return c(s * (skin(y, z) + .0014), y, z); }, [s, 0, 0], gold); };
  // Half a fairing: a sharp nose with a pale chin and two narrow lamps, and a panel on either side that ends where the knees begin.
  const nose = cowl(p, body, paint, { from: .3, to: .834, top: line([.28, 1.045], [.42, 1.078], [.54, 1.062], [.66, 1], [.76, .93], [.84, .866]), low: line([.28, .77], [.45, .742], [.62, .752], [.76, .792], [.84, .836]), wide: line([.28, .205], [.42, .218], [.56, .2], [.68, .15], [.78, .08], [.835, .03]), edges: [.86, .6, .95, .62], split: y => .826 - .1 * (y - .6), crown: .02, round: .016, open: [.585, .5, .31] }, { n: 34, lining: 'soot' });
  inlay(p, body, 'soot', nose, [[.026, .858], [.08, .866], [.14, .892], [.19, .944]], [[.028, .888], [.08, .912], [.146, .942], [.192, .95]], { off: .0035, n: 18 }); inlay(p, body, 'lamp_head', nose, [[.04, .868], [.082, .876], [.136, .902], [.166, .93]], [[.042, .882], [.082, .902], [.138, .928], [.168, .934]], { off: .0075, n: 16 }); inlay(p, body, 'soot', nose, [[-.056, .77], [.056, .77]], [[-.098, .808], [.098, .808]], { both: false, off: .003, n: 8 });
  if (fine) {
    inlay(p, body, bright, nose, [[.042, .884], [.083, .906], [.137, .93], [.168, .935]], [[.046, .89], [.084, .911], [.137, .935], [.17, .938]], { off: .009, n: 14 });
    for (const x of [.075, .113]) {
      const h = .89 + (x - .075) * .42;
      inlay(p, body, dark, nose, [[x, h - .015], [x + .004, h - .013]], [[x + .006, h + .014], [x + .01, h + .016]], { off: .0095, n: 2 });
    }
  }
  const aside = (y: number, z: number) => .196 + .05 * soft(.08, .38, y) - .16 * max(0, y - .42) - .3 * max(0, z - .9) - .26 * max(0, .76 - z);
  panel(p, body, paint, [[.64, .8], [.56, .905], [.38, .962], [.2, .962], [.112, .912], [.134, .815], [.175, .7], [.215, .59], [.262, .52], [.33, .56], [.42, .64], [.56, .73]], aside, .018, flank(.08, .67, .995, .47), { inside: 'soot', corner: .22 });
  stripe(aside, [.12, .882], [.335, .866], .0135, .026); stripe(aside, [.148, .786], [.365, .782], .013, .026); stripe(aside, [.182, .694], [.35, .704], .011, .022);
  for (const s of sides) if (!far) {
    louvre(p, s, aside, [.255, .62], [.375, .674], .028, 'slate');
    for (const [a, h] of [[.173, .917], [.319, .919], [.531, .815], [.268, .58]]) screw(p, body, c(s * aside(a, h), a, h), [s, 0, 0], .005);
  }
  panel(p, body, 'soot', [[.33, .62], [.56, .78], [.52, .9], [.24, .93], [.22, .66]], () => .17, .008);
  visor(p, 'glass', 'glass', [[.64, 1.012, .14, .13, -.03], [.56, 1.11, .165, .14, -.036], [.47, 1.215, .16, .12, -.04], [.415, 1.275, .125, .085, -.044], [.402, 1.29, .085, .05, -.044]], undefined, { twice: false, power: 2.4 }); visor(p, body, 'soot', [[.655, .998, .13, .125, -.028], [.612, 1.052, .146, .13, -.032]], undefined, { power: 2.4 });
  tablet(p, c(0, .486, 1.1), dialTilt, .176);
  for (const s of sides) { const pod: V = c(s * .335, .458, 1.155), yaw = s * .28, roll = s * .2, ear: V[] = [[Math.cos(yaw) * Math.cos(roll), sin(roll), sin(yaw)], [-sin(roll) * Math.cos(yaw), Math.cos(roll), 0], [-sin(yaw), 0, Math.cos(yaw)]]; pipe(p, body, 'soot', all([s * .185, .5, 1.0], [s * .24, .49, 1.075], [s * .315, .466, 1.14]), .0075, p.count(10, 5, 2), 7); p.box(body, paint, pod, [.136, .068, .044], r(.02), blue, ear); if (!far) p.box(body, 'mirror', plus(pod, ear[2]!, .0222), [.112, .05, .002], 0, undefined, ear); }
  // Tank, two seats, and a tail that points upwards.
  const tank = { wide: line([-.17, .076], [-.06, .108], [.06, .158], [.18, .194], [.3, .186]), top: line([-.17, .862], [-.08, .912], [.04, .985], [.16, 1.03], [.315, 1.02]), belt: line([-.17, .845], [.05, .915], [.315, .95]), low: line([-.17, .815], [0, .785], [.12, .77], [.315, .83]), nt: 2.8, nb: 3, cap: [.04, .05] as [number, number] };
  hull(p, body, paint, [-.17, .315], tank, { uv: blue, n: [26, 34] }); pad(p, body, 'grain', tank, 0, .29, line([0, .044], [.29, .08])); filler(p, c(0, .115, 1.021), .345, .037, 'slate');
  panel(p, body, 'soot', [[-.2, .81], [.02, .77], [-.01, .7], [-.13, .65], [-.215, .69]], () => .134, .012);
  hull(p, body, 'saddle', [-.5, -.12], { wide: line([-.5, .118], [-.38, .136], [-.24, .114], [-.12, .07]), top: line([-.5, .862], [-.42, .838], [-.32, .832], [-.2, .85], [-.12, .882]), belt: line([-.5, .815], [-.12, .84]), low: line([-.5, .785], [-.12, .81]), nt: 3.8, nb: 5, cap: [.012, .02] }, { uv: saddle(.12, .5), n: [20, 30] });
  hull(p, body, 'saddle', [-.83, -.49], { wide: line([-.83, .085], [-.66, .122], [-.49, .138]), top: line([-.83, .992], [-.66, .968], [-.54, .94], [-.49, .915]), belt: line([-.83, .96], [-.49, .86]), low: line([-.83, .945], [-.49, .83]), nt: 3.8, nb: 6, cap: [.025, .02] }, { uv: saddle(.49, .83), n: [18, 28] });
  const wide = line([-.945, .036], [-.86, .086], [-.7, .134], [-.5, .167], [-.3, .165], [-.24, .15]), side = (y: number, z: number) => wide(y) - .2 * max(0, .93 - z); cowl(p, body, paint, { from: -.945, to: -.242, top: line([-.945, .998], [-.8, .974], [-.62, .91], [-.46, .858], [-.24, .82]), low: line([-.945, .965], [-.78, .888], [-.6, .802], [-.42, .738], [-.24, .775]), wide, edges: [.93, .2, 1.05, 0], split: () => 0, crown: .004, round: .01 }, { n: 28, foot: blue });
  stripe(side, [-.42, .752], [-.48, .85], .011, -.01); stripe(side, [-.52, .784], [-.588, .884], .011, -.01); stripe(side, [-.62, .824], [-.688, .92], .01, -.01); stripe(side, [-.715, .868], [-.772, .948], .0085, -.008);
  p.box(body, 'lamp_tail', c(0, -.944, .982), [.064, .015, .01], r(.004)); p.box(body, 'lamp_brake', c(0, -.948, .982), [.04, .009, .008], r(.003));
  for (const s of sides) p.skin(body, 'lamp_tail', steps(p.count(8, 4, 1), -.94, -.868), [-.0065, .0065], (y, d) => { const z = .972 + .06 * side(y, .97) + d; return c(s * (side(y, z) * (1 - .4 * soft(-.91, -.945, y)) + .0016), y, z); }, [s, .1, .1]);
  block(p, body, 'soot', [[-.9, .94], [-.7, .85], [-.42, .745], [-.44, .72], [-.72, .8], [-.9, .905]], .088, { r: .008 }); for (const s of sides) pipe(p, body, 'soot', all([s * .128, -.56, .902], [s * .15, -.64, .95], [s * .14, -.78, .99], [s * .105, -.85, 1.0]), .0095, p.count(18, 9, 4), p.count(9, 6, 4));
  // Three cylinders side by side. One can count them by their barrels, by their caps and by their pipes.
  block(p, body, 'slate', [[.175, .545], [.215, .46], [.19, .345], [.08, .298], [-.11, .302], [-.2, .372], [-.205, .48], [-.12, .575], [.02, .59]], .142, { r: .02 });
  for (const s of sides) {
    casing(p, c(s * .13, .045, .44), .09, .056, 9, 'plain', 'slate');
    casing(p, c(s * .13, -.118, .425), .062, .037, 6, 'plug', 'slate');
    if (fine) for (const k of [-1, 0, 1]) p.box(body, 'alloy', c(s * .19, .045 + .02 * k, .44), [.006, .06 - .024 * Math.abs(k), .0064]);
  }
  const tilt = axes(-atan(.34)), q = (x: number, h: number, ahead = 0): V => plus(plus(c(x, .072, .545), tilt[1]!, h), tilt[2]!, -ahead);
  for (const x of [-.09, 0, .09]) {
    p.box(body, 'slate', q(x, .052), [.084, .105, .108], r(.018), undefined, tilt); if (!far) for (const h of [.022, .042, .062, .082]) p.box(body, 'alloy', q(x, h), [.087, .003, .113], fine ? .001 : 0, undefined, tilt);
    p.tube(body, 'soot', q(x, .225), q(x, .252), .019, p.count(16, 9, 5), true); if (!far) { p.tube(body, 'soot', q(x, .25), q(x, .274), .011, 9, true); pipe(p, body, rubber, [q(x, .15, -.068), q(x, .162, -.115), q(x, .18, -.15)], .023, 8, p.count(14, 8, 4)); p.box(body, 'alloy', q(x, .142, .075), [.06, .052, .012], .003, undefined, tilt); }
  }
  p.box(body, 'alloy', q(0, .142), [.284, .062, .144], r(.012), undefined, tilt); p.box(body, 'slate', q(0, .206), [.28, .06, .144], r(.022), undefined, tilt); if (!far) { p.box(body, 'alloy', q(0, .176), [.29, .006, .152], .002, undefined, tilt); for (const x of [-.125, -.045, .045, .125]) for (const y of [-.05, .05]) p.tube(body, dark, q(x, .224, y), q(x, .238, y), .006, 6, true); }
  [[.09, .16, .318, .3], [0, .15, .27, .335], [-.09, .128, .224, .362]].forEach(([x, lx, lz, ly]) => { const f = lx! - x!; pipe(p, body, bright, [q(x!, .142, .078), ...all([x! + f * .02, ly! - .055, .628], [x! + f * .16, ly! - .012, .545], [x! + f * .52, ly! + .006, .43], [x! + f * .86, ly! - .03, lz! + .062], [lx!, ly! - .105, lz! + .008], [lx!, .06, lz!], [lx!, -.06, lz!], [lx! * .6 + .08 * .6, -.15, lz! * .4 + .165], [.142, -.21, .278])], .0194, p.count(54, 26, 10), p.count(14, 8, 5)); });
  pipe(p, body, bright, all([.14, -.15, .272], [.142, -.205, .276], [.15, -.262, .294]), [[0, .036], [.35, .042], [1, .03]], p.count(14, 7, 3), p.count(16, 9, 5));
  const d: V = [.0918, .3855, .9179], can = (h: number) => plus(c(.15, -.25, .29), d, h); beam(p, body, 'slate', [can(-.01), can(.04), can(.09), can(.15), can(.22), can(.3)], line([0, .03], [.2, .053], [.4, .066], [.75, .07], [1, .062]), line([0, .03], [.2, .043], [.4, .049], [.75, .05], [1, .041]), { n: 14, power: .6 }); beam(p, body, 'alloy', [can(.27), can(.3), can(.322), can(.334)], line([0, .0705], [.45, .069], [.85, .06], [1, .052]), line([0, .0505], [.45, .049], [.85, .041], [1, .033]), { n: 6, power: .6 });
  p.tube(body, dark, can(.33), can(.352), .017, p.count(16, 9, 5)); p.lathe(body, 'soot', can(.348), d, [[0, .0165], [0, .0001]], p.count(16, 9, 5)); if (!far) p.box(body, 'alloy', plus(can(.185), X, .051), [.008, .058, .13], .003, undefined, [X, [0, .922, -.387], [0, .387, .922]]);
  p.box(body, 'soot', c(0, .378, .69), [.3, .23, .038], r(.006), undefined, axes(.22)); if (fine) for (const z of steps(13, -.098, .098)) p.box(body, 'slate', c(0, .398 + .22 * z, .69 + z), [.28, .0028, .006], 0, undefined, axes(.22));
  // Two spars round the engine. The back wheel is held on the left only, so that from the right one sees all of it.
  for (const s of sides) {
    beam(p, body, 'alloy', all([s * .05, .375, .915], [s * .142, .235, .8], [s * .15, -.06, .625], [s * .136, -.205, .52]), line([0, .05], [.25, .04], [.8, .038], [1, .044]), .015, { n: 18 }); panel(p, body, 'alloy', [[-.165, .56], [-.23, .575], [-.262, .48], [-.255, .37], [-.205, .33], [-.165, .38]], () => .146, .024, undefined, { only: [s] });
    for (const w of [[[.12, -.12, .69], [.112, -.36, .77], [.092, -.7, .87]], [[.128, -.215, .56], [.11, -.48, .72], [.098, -.6, .83]]]) pipe(p, body, dark, all(...w.map(([x, y, z]) => [s * x!, y!, z!])), .0125, p.count(12, 6, 3), p.count(8, 6, 4));
    panel(p, body, 'alloy', [[-.545, .54], [-.5, .545], [-.44, .745], [-.5, .765]], () => .141, .01, undefined, { only: [s] }); if (!far) panel(p, body, 'alloy', [[-.295, .355], [-.2, .377], [-.145, .455], [-.18, .485], [-.27, .435]], () => .156, .01, undefined, { only: [s] });
    if (fine) pipe(p, body, 'alloy', all([s * .166, -.245, .38], [s * .176, -.15, .362], [s * .178, -.085, .378]), .005, 8, 6);
  }
  beam(p, arm, 'alloy', all([-.126, -.205, .425], [-.146, -.33, .432], [-.152, -.56, .372], [-.152, -.705, .32]), line([0, .05], [.35, .056], [.8, .046], [1, .052]), .021, { n: 16, power: .5 }); p.lathe(arm, 'alloy', c(-.142, -.735, .316), [-1, 0, 0], [[-.03, .076], [-.024, .08], [.018, .08], [.026, .072], [.028, .046], [.012, .044]], p.count(40, 20, 9)); p.lathe(arm, dark, c(-.142, -.735, .316), [-1, 0, 0], [[.012, .045], [.012, .03], [.022, .03], [.026, .024], [.026, .001]], p.count(12, 8, 6));
  p.tube(arm, 'alloy', c(-.13, -.205, .425), c(.118, -.205, .425), .034, p.count(20, 10, 5), true); p.box(arm, 'alloy', c(-.038, -.3, .436), [.195, .06, .08], r(.012)); p.tube(arm, 'alloy', c(-.13, -.735, .316), c(-.05, -.735, .316), .026, p.count(16, 9, 5));
  if (far) p.lathe('wheel_RR', 'disc', c(0, -.735, .316), [-1, 0, 0], [[.0815, .043], [.0815, .11], [.0865, .11], [.0865, .044]], 10);
  else rotor(p, 'wheel_RR', arm, c(0, -.735, .316), .11, -1, .084);
  p.lathe('wheel_RR', dark, c(.05, -.735, .316), X, [[-.02, .05], [0, .05], [.008, .044], [.009, .036]], p.count(26, 14, 7)); p.lathe('wheel_RR', bright, c(.05, -.735, .316), X, [[.006, .036], [.014, .036], [.022, .03], [.022, .018], [.01, .016], [.01, .001]], 8);
  p.tube(body, bright, c(.03, -.255, .735), c(.03, -.276, .62), .028, p.count(16, 9, 5), true); coil(p, arm, 'copper_steel', c(.03, -.257, .705), c(.03, -.297, .49), .046, .009, 7); if (!far) p.tube(arm, dark, c(.03, -.275, .63), c(.03, -.302, .455), .013, 8);
  drive(p, [.425, .15], [.316, .735], .036, .092, -.112); peg(p, .158, -.25, .407, .075); peg(p, .15, -.522, .572, .07);
  // Guards, number plate, winkers.
  sheet(p, fork, paint, arch(.735, .3, .324, 46, 158), .067, .034, blue, { power: 2.7 }); if (!far) for (const s of sides) p.box(fork, 'soot', c(s * .078, .728, .535), [.006, .12, .08], .002);
  sheet(p, arm, 'soot', arch(-.735, .316, .345, 66, 128), .096, .026, undefined, { power: 3 }); if (!far) pipe(p, arm, 'soot', all([-.15, -.635, .376], [-.118, -.635, .516], [-.088, -.675, .646]), .008, 8, 6);
  for (const s of sides) if (!far) { pipe(p, body, 'soot', all([s * .03, -.88, .915], [s * .032, -.95, .81], [s * .034, -.984, .745]), .008, 8, 6); p.tube(body, 'soot', c(s * .05, -.985, .76), c(s * .11, -.985, .765), .005, 6); p.lathe(body, 'lamp_indicator', c(s * .12, -.99, .765), [0, 0, 1], [[-.02, .004], [-.012, .011], [.004, .0135], [.012, .009], [.014, .001]], 12); }
  plate(p, body, c(0, -1.018, .68), [.18, 0, 0], [0, .125, .04], board); if (!far) { p.box(body, 'soot', c(0, -.992, .755), [.15, .048, .01], .003, undefined, axes(.31)); plate(p, body, c(-.1445, -.34, .8), [0, 0, .13], [-.006, .03, 0], label); }
});
