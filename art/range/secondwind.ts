/** A lugged steel roadster with a pump on the seat tube. */
import { FOLDS, PEDAL, seam, width } from '../../src/shared/secondwind.ts';
import { type UV, type V, X, Y, Z, mix, plus, steps } from './press.ts';
import { lamp, rail } from './open.ts';
import { arm, bars, blue, body, board, bright, coil, crosser, cycle, dark, fork, gold, guard, hide, pipe, plate, shell, sides, paint, white, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = [0, .93, -.958], tail: V = [0, .578, .907];
const gum = { base: [1, 1, 1] as V, roughness: .44, clearcoat: .23, textures: { color: 'cushion.webp', normal: 'cushion_nrm.jpg' } };
// Only the dial lights up at night. The rest of its sheet belongs to the basket.
const picnic = { base: [1, 1, 1] as V, roughness: .83, textures: { color: 'dash_col.webp', normal: 'picnic_nrm.jpg' } };
const lining: UV = ([x]) => [.25 + x * 6, .451];
const tubeRadius = .0195;
const make: Make = { ...crosser, rims: [.298, .298], drums: [.043, .044], blocks: [0, 0, 0, 0], legs: [.056, .63, .011, .013, bright], top: .78, stand: .33,
  clothes: 'tweed', mate: 'wax', helmets: ['colander', 'bowl'], band: 'accent', flatBoots: true, bend: [[0, 1.145, -.31], [.165, 1.15, -.315], [.211, 1.172, -.24]], block: [.25, .47],
  rim: { base: [.45, .44, .43], metallic: .84, roughness: .36 },
  own: { cane: { base: [.52, .263, .079], roughness: .69 }, willow: { base: [.209, .073, .014], roughness: .82 }, gum, picnic,
    welt: { base: [.58, .033, .089], roughness: .55 }, peg: { base: [.99, .57, .043] }, drop: { base: [.37, .81, .98], roughness: .15, clearcoat: 1 } } };
await cycle('secondwind', make, head, tail, p => {
  const n = p.count(14, 8, 5), fine = !p.lod, far = p.lod === 2, frame: V[] = [[0, .32, .09], [0, .77, -.441], [0, .91, -.392], [0, .91, .184], [0, .32, .09]];
  for (let i = 0; i < 4; i++) {
    const a = frame[i], b = frame[i + 1], r = i === 1 ? .029 : i === 2 ? tubeRadius : .018;
    pipe(p, body, paint, [a, b], r, 2, n, blue);
    if (!far) for (const end of [a, b]) {
      const other = end === a ? b : a, along = other.map((v, j) => v - end[j]) as V;
      p.lathe(body, paint, end, along, [[0, r + .004], [.036, r + .004], [.043, r]], n, blue);
      if (fine) {
        p.lathe(body, paint, end, along, [[.044, r + .001], [.048, r + .001]], n, white);
        p.lathe(body, paint, end, along, [[.054, r + .001], [.058, r + .001]], n, gold);
      }
    }
  }
  if (!far) for (const s of sides) {
    // Water-slide lettering wraps the top tube and reads left to right on both flanks.
    const r = tubeRadius + .0004;
    p.skin(body, paint, 1, steps(8, -.94, .94), (u, a) => [s * r * cos(a), .91 - r * sin(a), -.104 + s * (.5 - u) * .392],
      (_, a) => [s * cos(a), -sin(a), 0], (_, u, a) => [.022 + .956 * u, .686 + .155 * a]);
  }
  p.tube(bars, bright, [0, .71, -.46], [0, 1.145, -.31], .015, n);
  p.tube(bars, bright, [-.067, .756, -.446], [.067, .756, -.446], .021, n, true);
  // Sprung hide saddle, side rails and rivets.
  p.tube(body, bright, [0, .885, .18], [0, .978, .198], .014, n);
  shell(p, body, 'interior', [[.041, .004, .948, .959], [.053, .032, .93, .973], [.15, .041, .932, .972], [.25, .1, .913, .98], [.296, .103, .913, .991], [.315, .076, .927, .992], [.323, .001, .939, .971]], hide, .57);
  for (const s of sides) {
    coil(p, body, bright, [s * .065, .934, .275], [s * .065, .855, .275], .023, .004, 5);
    rail(p, body, bright, .006, [[s * .018, .946, .068], [s * .024, .91, .182], [s * .065, .855, .275]]);
    if (fine) for (let j = 0; j < 3; j++) p.tube(body, 'brass', [s * .097, .943, .257 + .017 * j], [s * .104, .943, .257 + .017 * j], .006, 8, true);
    p.tube(arm, dark, [s * .023, .32, .09], [s * .06, .35, .59], .011, n);
    p.tube(arm, dark, [s * .06, .35, .59], [s * .015, .91, .184], .009, n);
    for (const z of [.455, .822]) p.tube(body, bright, [s * .055, .35, .59], [s * .117, .797, z], .006, n);
    for (const end of sides) {
      const name = end < 0 ? fork : arm, z = .59 * end;
      for (const angle of [.2, 2.86]) p.tube(name, bright, [s * .052, .35, z], [s * .021, .35 + .38 * sin(angle), z - .38 * cos(angle)], .0038, 5);
      // Rod brakes pull up on the insides of the rims.
      rail(p, name, bright, .004, [[s * .035, .621, z], [s * .046, .754, z], [0, .761, z]]);
      p.box(name, 'trim', [s * .019, .624, z], [.036, .022, .057]);
    }
  }
  for (const end of sides) {
    const on = end < 0 ? fork : arm, z = end * .59, hub = end < 0 ? 'wheel_FR' : 'wheel_RR';
    guard(p, on, paint, [0, .35, z], .39, end < 0 ? .76 : -.08, end < 0 ? 3.19 : 3.34, .035, lining, .01);
    if (far) continue;
    for (const s of sides) {
      const spindle: V = [s, 0, 0], at: V = [0, .35, z];
      p.lathe(hub, 'brass', at, spindle, [[.043, .031], [.052, .031], [.053, .019]], n);
      p.lathe(hub, bright, at, spindle, [[.054, .017], [.074, .017], [.075, .001]], 6);
    }
    if (fine) {
      for (const a of [.46, PI + .46]) {
        const radial: V = [0, sin(a), cos(a)], at: V = [0, .35, z];
        p.box(hub, 'peg', plus(at, radial, .232), [.017, .023, .067], .004, undefined, [X, radial, [0, -cos(a), sin(a)]]);
      }
    }
  }
  rail(p, bars, bright, .004, [[-.249, 1.171, -.291], [-.05, 1.103, -.329], [0, .76, -.59]]);
  rail(p, body, bright, .004, [[.24, 1.175, -.294], [.045, 1.087, -.321], [.029, .84, -.403], [.027, .831, .17], [0, .76, .59]]);
  // Bell and thumb piece. A dynamo driven off the front tyre.
  p.lathe(bars, 'brass', [.146, 1.154, -.31], Y, [[0, .009], [.035, .009], [.036, .047], [.049, .045], [.064, .028], [.069, .005]], n);
  p.box(bars, bright, [.181, 1.184, -.27], [.018, .012, .08], .004);
  if (fine) {
    p.lathe(bars, bright, [.146, 1.221, -.31], Y, [[0, .009], [.006, .008], [.007, .001]], 6);
    p.lathe(bars, dark, [.146, 1.154, -.31], Y, [[.03, .046], [.035, .046]], n);
    p.box(bars, 'trim', [.181, 1.185, -.229], [.028, .015, .022], .005);
  }
  p.lathe(fork, bright, [-.048, .578, -.389], [-.23, -.7, -.7], [[0, .011], [.02, .011], [.025, .025], [.09, .025], [.097, .012]], n);
  // The basket is carried on the head tube so the weight of the reader never turns the bars.
  const wicker = (a: number, t: number, shift = 0): V => {
    const u = sin(a), v = cos(a);
    return [(.229 + t * .054 + shift) * u * (1.46 - .46 * u * u), .816 + t * .287, -.66 + (.204 + t * .049 + shift) * v * (1.46 - .46 * v * v)];
  };
  p.box(body, 'willow', [0, .817, -.66], [.445, .014, .388], .006);
  const weave = steps(p.count(64, 32, 16), 0, 2 * PI);
  for (const s of sides) p.skin(body, 'willow', weave, [0, 1], wicker, a => [s * sin(a), 0, s * cos(a)]);
  const rows = p.count(18, 10, 4);
  for (let i = 0; i <= rows; i++) {
    const edge = !i || i === rows;
    p.skin(body, edge || i % 3 ? 'cane' : 'willow', weave, steps(fine ? 4 : 2, -1.56, 1.56),
      (a, b) => wicker(a, (i + .48 * sin(b)) / rows, .004 + .003 * cos(16 * a + i * PI) + (edge ? .013 : .006) * cos(b)),
      (a, b) => [cos(b) * sin(a), sin(b), cos(b) * cos(a)]);
  }
  if (!far) for (let i = 0; i < 32; i++) {
    const a = i * PI / 16; p.tube(body, 'cane', wicker(a, 0, .009), wicker(a, 1, .009), .006, 5);
  }
  // A gingham lining folds over the rolled lip. Two saddle-leather straps keep it there.
  if (!far) {
    const hem = (a: number, t: number) => wicker(a, 1.027 - (.202 + .022 * sin(17 * a)) * t, .023 + .003 * cos(21 * a));
    p.skin(body, 'picnic', weave, [0, 1], hem, a => [sin(a), .15, cos(a)], (_, a, t) => [4 * a / PI, .598 + .38 * t]);
    p.skin(body, 'picnic', weave, [0, 1], (a, t) => t ? hem(a, 0) : wicker(a, 1.027, -.014),
      Y, (_, a, t) => [4 * a / PI, .366 + .232 * t]);
    // Turn the lining down inside the basket and tuck the bottom under a padded square.
    p.skin(body, 'picnic', weave, [0, 1], (a, t) => wicker(a, 1.027 - t, -.014),
      a => [-sin(a), .19, -cos(a)], (_, a, t) => [4 * a / PI, .366 + .614 * t]);
    p.box(body, 'picnic', [0, .829, -.66], [.418, .028, .367], fine ? .012 : 0, ([x, , z]) => [x * 2.39 + .5, .658 + 1.64 * (z + .66)]);
    for (const s of sides) {
      const angle = PI + .392 * s;
      const strap = (u: number, t: number, more = 0) => wicker(angle + u * .058, t, .016 + .013 * Math.min(1, Math.max(0, (t - .73) / .07)) + more);
      p.skin(body, 'picnic', [-1, 0, 1], [0, .73, .8, 1.034], (u, t) => strap(u, t), [0, .12, -1],
        (_, u, t) => [.366 + .59 * t, .151 + .143 * u]);
      p.tube(body, 'brass', strap(0, .154), strap(0, .154, .008), .009, 7, true);
      p.tube(body, 'brass', strap(0, .915), strap(0, .915, .008), .009, 7, true);
      if (fine) {
        rail(p, body, 'brass', .004, [[-1.08,.55],[1.08,.55],[1.08,.69],[-1.08,.69],[-1.08,.55]].map(([u,t]) => strap(u,t,.005)));
        p.tube(body, 'brass', strap(0,.55,.008), strap(0,.719,.008), .003, 6);
      }
    }
  }
  for (const s of sides) {
    rail(p, body, dark, .009, [[0, .83, -.426], [s * .125, .805, -.595], [s * .125, .805, -.842]]);
    if (!far) p.box(body, dark, [s * .276, .96, -.654], [.009, .149, .19], .004, undefined,
      [[.983, -.181 * s, 0], [s * .181, .983, 0], Z]);
    plate(p, body, [s * .281, .96, -.654], [0, 0, -.19 * s], [.026 * s, .141, 0], board);
    if (!far) for (const k of sides) {
      const rivet: V = [s * .29, 1.009, -.654 + k * .082];
      p.tube(body, 'brass', rivet, plus(rivet, X, .006 * s), .006, 6, true);
    }
  }
  lamp(p, body, head, .065, 'lamp_head'); p.tube(body, dark, [0, .926, -.871], head, .022, 8);
  p.box(body, 'lamp_tail', tail, [.052, .069, .037], .01); p.box(body, 'lamp_brake', [0, .58, .926], [.035, .046, .01], .004);
  if (!far) {
    p.lathe(body, 'brass', head, [0, 0, -1], [[-.052, .053], [-.03, .072], [-.005, .072], [-.003, .064]], n * 2);
    p.box(body, bright, [0, .578, .89], [.068, .086, .024], fine ? .011 : 0);
    p.tube(body, dark, [0, .578, .888], [0, .58, .815], .013, 8);
    rail(p, body, dark, .004, [[0,.909,-.953],[-.067,.803,-.876],[-.092,.792,-.539],[-.043,.606,-.401]]);
  }
  // Cottered cranks, an open chainwheel, two rubber blocks on each pedal.
  const { x, y, z, radius } = PEDAL, axle: V = [0, y, z];
  p.node('cranks', axle); p.tube(body, dark, [-.067, y, z], [.067, y, z], .034, n, true);
  p.lathe('cranks', bright, axle, X, [[.077, .083], [.077, .105], [.083, .105], [.083, .083], [.077, .083]], n * 2);
  for (let i = 0; i < 6; i++) p.tube('cranks', bright, [.08, y, z], [.08, y + .087 * cos(i * PI / 3), z + .087 * sin(i * PI / 3)], .007, 6);
  p.tube('wheel_RR', dark, [.066, .35, .59], [.081, .35, .59], .054, n, true);
  if (!far) {
    p.lathe('cranks', 'brass', axle, X, [[.083, .099], [.084, .091]], n * 2);
    for (const a of steps(6, 0, 2 * PI).slice(1)) {
      const at: V = [.082, y + .094 * cos(a), z + .094 * sin(a)];
      p.tube('cranks', dark, at, plus(at, X, .006), .0055, 6, true);
    }
    if (fine) for (const a of steps(32, 0, 2 * PI).slice(1)) {
      const radial: V = [0, cos(a), sin(a)];
      p.box('cranks', dark, plus([.08, y, z], radial, .106), [.008, .009, .009], 0, undefined, [X, radial, [0, -sin(a), cos(a)]]);
    }
  }
  for (const s of sides) {
    p.tube(arm, dark, [.079, y + s * .101, z], [.079, .35 + s * .052, .59], .006, 6);
    if (fine) for (const t of steps(26).slice(1)) {
      const pin = mix([.083, y + s * .101, z], [.083, .35 + s * .052, .59], t);
      p.tube(arm, bright, pin, plus(pin, X, .003), .0034, 5, true);
    }
    const h = y - s * radius, pedal = s < 0 ? 'pedal_L' : 'pedal_R';
    p.node(pedal, [s * x, h, z]);
    p.tube('cranks', bright, [s * .092, y, z], [s * .1, h, z], .013, n, true);
    p.tube(pedal, bright, [s * .093, h, z], [s * .211, h, z], .0085, n, true);
    for (const end of sides) {
      p.box(pedal, 'trim', [s * x, h, z + end * .027], [.096, .024, .023], fine ? .005 : 0);
      p.box(pedal, 'brass', [s * (x + end * .049), h, z], [.005, .017, .078]);
      if (fine) p.box(pedal, 'peg', [s * x, h, z + end * .039], [.058, .012, .003]);
    }
  }
  const pump: V = [0, .4, .045], rod: V = [0, .374, .06];
  p.tube(body, 'brass', pump, plus(pump, rod), .021, n, true);
  if (!far) {
    for (const h of [.056, .301]) {
      p.lathe(body, dark, pump, rod, [[h, .022], [h + .022, .022]], n);
      p.lathe(body, bright, pump, rod, [[h + .004, .023], [h + .018, .023]], n);
      const at = plus(pump, rod, h / .379);
      p.box(body, dark, plus(at, Z, .034), [.024, .014, .058]);
    }
    p.lathe(body, 'trim', pump, rod, [[.328, .023], [.371, .024], [.379, .017]], n);
    const dial: V = [.045, .709, .108];
    p.lathe(body, 'brass', dial, X, [[-.039, .013], [-.014, .034], [.006, .034], [.008, .029]], n);
    p.lathe(body, 'dash', dial, X, [[.006, .03], [.006, .0001]], n, ([, y, z]) => [.15625 - (z - dial[2]) * 4.71, .15625 - (y - dial[1]) * 4.71]);
  }
  pipe(p, body, 'trim', [[0, .774, .105], [.04, .814, .09], [.1, .833, .155], [.105, .847, .414], [.09, .885, .57]], .008, n, 6);
  // Trussed rack. A small number of drawn profiles keep the rubber round as it fills and the crease flat when empty.
  p.box(body, dark, [0, .798, .65], [.25, .03, .55], .01);
  for (const s of sides) rail(p, body, bright, .009, [[0, .872, .211], [s * .122, .814, .41], [s * .122, .814, .93]]);
  const centre: V = [0, .818, .71];
  for (let i = 0; i <= FOLDS; i++) {
    const f = i / FOLDS, part = 'bag' + i, h = seam(f) - centre[1], r = width(f);
    p.node(part, centre);
    const rings = far ? 6 : 12;
    p.lathe(part, 'gum', centre, Y, steps(rings, -PI / 2, PI / 2).map(a => [h * (1 + sin(a)), .001 + r * cos(a)]),
      p.count(30, 17, 10), (_, u, v) => [2 * u, 1 - v / rings]);
    p.lathe(part, 'welt', centre, Y, [[h - .009, r - .004], [h - .004, r + .013], [h + .004, r + .013], [h + .009, r - .004]], p.count(30, 17, 10));
  }
  for (const lip of ['upper', 'lower']) {
    p.node(lip); p.box(lip, 'gum', [0, 0, .094], [.158, .026, .216], far ? 0 : .012, () => [.02, .68]);
    p.box(lip, 'welt', [0, 0, .203], [.16, .031, .016], far ? 0 : .006);
  }
  // A stout cover with a chevron on the back of the book.
  p.box('notes', 'scarlet', [0, .315, .158], [.186, .248, .005]);
  rail(p, 'notes', 'wool', .009, [[-.043, .278, .151], [.044, .312, .151], [-.043, .356, .151]]);
  // A wooden peg on the nose below the goggles, a brass spring round its waist.
  const nose = 'crew_mate_head';
  for (const s of sides) p.box(nose, 'peg', [s * .015, -.043, -.205], [.022, .037, .125], far ? 0 : .005, undefined, [[1, 0, .1 * s], Y, [-.1 * s, 0, 1]]);
  p.tube(nose, bright, [-.03, -.04, -.191], [.03, -.04, -.191], .011, 8, true);
  p.lathe('watering', 'drop', [0, 0, 0], Y, [[0, .002], [.012, .014], [.026, .011], [.057, .001]], 7);
});
if (Bun.spawnSync(['python3', 'art/range/secondwind.py'], { stderr: 'inherit' }).exitCode) throw Error('Second Wind print');
