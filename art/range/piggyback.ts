/** One hub motor between the rider's boots. The number goes on the navigator. */
import { mkdirSync, readFileSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { crew, crewMaterials } from './crew.ts';
import { Press, type V, type UV, X, Y, Z, mul, plus, steps } from './press.ts';
import { lamp, rail, front } from './open.ts';
import { axes, blue, body, bright, dark, gold, paint, plate, rubber, sides, white } from './motorcycle.ts';

const { sin, cos, PI } = Math;
const here = 'assets/car/piggyback/', r = .1525, axle: V = [0, r, 0], rear: V = [0, .139, .368];
const typ: UV = (_, u, v) => [.995 * u, .505 + .23 * v], flag: UV = (_, u, v) => [u, .746 + .109 * v];
const bib: UV = (_, u, v) => [.585 * u, .498 * v], note: UV = (_, u, v) => [.595 + .405 * u, .497 * v];
const used = new Set<string>();
mkdirSync(here + 'tex', { recursive: true });

function board(p: Press) {
  const tire = 'hub', fine = p.lod === 0, far = p.lod === 2, n = p.count(48, 24, 12);
  p.node(body, axle); p.node(tire, axle);
  p.lathe(tire, 'tyre', axle, X, far ? [[-.089, .079], [-.079, r], [.079, r], [.089, .079]] :
    [[-.088, .077], [-.089, .113], [-.084, .134], [-.061, .144], [0, .146], [.061, .144], [.084, .134], [.089, .113], [.088, .077]], n, ([x], a) => [x * 2.6 + .5, a]);
  if (!far) for (let i = 0; i < n / 2; i++) for (const s of sides) {
    const a = (i + s * .15) * 4 * PI / n, d = axes(a);
    p.box(tire, rubber, plus([s * .041, r, 0], d[1], .145), [.074, .014, fine ? .034 : .066], 0, undefined, d);
  }
  for (const s of sides) {
    const ax = mul(X, s), x = s * .103;
    p.lathe(tire, dark, axle, ax, [[.061, .08], [.085, .082], [.087, .066], [.084, .05], [.085, .001]], n);
    if (!far) {
      p.lathe(tire, paint, axle, ax, [[.086, .079], [.088, .076], [.088, .071]], n, gold);
      for (let i = 0; i < 12; i++) {
        const a = i * PI / 6, pt: V = [.085 * s, r + .059 * cos(a), .059 * sin(a)];
        p.tube(tire, bright, pt, plus(pt, ax, .003), .004, 6, true);
      }
    }
    // The extrusions take the hits. Neither bumper projects beyond their ends.
    p.box(body, paint, [x, .147, 0], [.027, .057, .514], far ? 0 : .006, blue);
    p.box(body, dark, [.095 * s, .149, 0], [.026, .063, .063], far ? 0 : .009);
    for (const end of sides) {
      p.box(body, paint, [x, .158, .298 * end], [.027, .056, .135], far ? 0 : .007, blue, axes(-end * .164));
      if (!far) plate(p, body, [.117 * s, .146, .172 * end], [0, 0, -.134 * s], [0, .034, 0], end * s > 0 ? typ : flag);
      if (fine) for (const z of [.04, .079, .25, .335]) {
        const pt: V = [s * .116, .147 + Math.max(0, z - .234) * .16, z * end];
        p.tube(body, bright, pt, plus(pt, ax, .003), .006, 10, true);
        p.tube(body, rubber, plus(pt, ax, .003), plus(pt, ax, .004), .003, 6, true);
      }
    }
    const face = axes(-s * .079);
    p.box(body, rubber, [0, .14, s * .266], [.198, .054, .197], far ? 0 : .014, undefined, face);
    p.box(body, paint, [0, .172, s * .27], [.236, .024, .193], far ? 0 : .009, white, face);
    p.box(body, rubber, [0, .185, s * .27], [.216, .009, .176], .004, undefined, face);
    for (const end of sides) p.box(body, paint, [end * .108, .192, s * .27], [.012, .013, .168], .004, gold, face);
    p.box(body, dark, [0, .145, s * .357], [.229, .061, .026], far ? 0 : .009);
    p.box(body, s < 0 ? 'lamp_head' : 'lamp_tail', [0, .149, s * .37], [.178, .014, .003], 0);
    if (s > 0) p.box(body, 'lamp_brake', rear, [.184, .008, .006]);
  }
}

function reader(p: Press) {
  const hat = 'crew_pig_head', jacket = 'crew_pig_chest', fine = !p.lod, far = p.lod === 2;
  // The snout is the air intake in the chin bar.
  p.box(hat, 'rouge', [0, -.075, -.195], [.185, .092, .087], .041);
  for (const side of sides) {
    const nostril: V = [side * .036, -.075, -.24];
    p.tube(hat, 'hoof', plus(nostril, Z, .007), nostril, .018, p.count(12, 8, 5), true);
    const ear = side < 0 ? 'ear_L' : 'ear_R', flap = side < 0 ? 'wing_L' : 'wing_R';
    const ridge = (u: number, v: number): V => [side * v * .031 + u * (.067 - .017 * v - .049 * v ** 4), .157 * v, .036 * u * u - .042 * v ** 3];
    const across = steps(p.count(10, 5, 2), -1, 1), along = steps(p.count(8, 4, 2));
    p.skin(ear, 'rose', across, along, ridge, front);
    p.skin(ear, 'rose', across, along, (u, v) => plus(ridge(u, v), Z, .004), Z);
    p.skin(ear, 'rouge', across, along, (u, v) => plus(ridge(.72 * u, .09 + v * .74), Z, -.003), front);
    // Five overlapping pleats open from the armpit. The lowest stays sewn to the side of the suit.
    for (let i = 0; i < 5; i++) {
      const leaf = flap + i, a = steps(p.count(6, 4, 2)), b = steps(p.count(6, 3, 2));
      const cloth = (u: number, v: number): V => {
        const t = .55 * u, r = (.41 + .034 * (i + u) - .031 * sin(PI * u)) * v;
        return [side * sin(t) * r, -cos(t) * r, .024 - i * .021 - .013 * u + .009 * sin(PI * u) * v];
      };
      for (const d of [Z, front]) p.skin(leaf, i % 2 ? 'rose' : 'petal', a, b, cloth, d);
      if (!far) rail(p, leaf, 'rouge', .008, a.map(t => cloth(t, 1)));
    }
    rail(p, 'cord', 'serge', .006, [[side * .15, .098, 0], [side * .118, .299, .04], [side * .071, .365, .185]]);
  }
  p.box(hat, dark, [0, .103, -.132], [.115, .059, .067], .014);
  lamp(p, hat, [0, .104, -.165], .027, 'lamp_head');
  const tail = steps(p.count(37, 17, 10), 0, 13.4).map(t => [.058 * sin(t), .02 + .049 * cos(t), .119 + t * .012] as V);
  rail(p, jacket, 'rouge', .016, tail);
  p.box(jacket, 'wool', [0, .292, .129], [.312, .269, .012], .005);
  plate(p, jacket, [0, .292, .136], [.313, 0, 0], [0, .271, 0], bib);
  p.box('notes', 'serge', [0, 0, 0], [.357, .221, .021], .005);
  for (const s of sides) {
    p.box('notes', 'paper', [.088 * s, 0, .015], [.164, .211, .014], .004);
    plate(p, 'notes', [.088 * s, 0, .023], [.16, 0, 0], [0, .204, 0], note);
  }
  if (fine) for (let i = 0; i < 13; i++) p.tube('notes', bright, [-.016, .091 - .015 * i, .026], [.016, .091 - .015 * i, .026], .003);
}

for (const lod of [0, 1, 2]) {
  const p = new Press(lod);
  board(p); crew(p, 'driver', 'rally', { stripe: [.15, .94], flatBoots: true }); reader(p); crew(p, 'pig', 'pig');
  for (const node of p.nodes.values()) for (const part of node.parts) used.add(part.material);
  p.write(here + 'car' + (lod ? '_lod' + lod : '') + '.glb');
  console.log(lod, p.nodes.size, 'parts', [...p.nodes.values()].reduce((n, node) => n + node.parts.reduce((m, a) => m + a.index.length / 3, 0), 0), 'triangles');
}
const proxy = new Press(2);
proxy.box(body, rubber, [0, .141, 0], [.24, .07, .74]);
proxy.tube(body, rubber, [-.089, r, 0], [.089, r, 0], r, 12, true);
proxy.write(here + 'car_proxy.glb');
const table = JSON.parse(readFileSync('assets/car/knucklebone/tex/materials.json', 'utf8'));
Object.assign(table, crewMaterials, {
  rose: { base: [1, .272, .425], roughness: .84 }, rouge: { base: [.81, .068, .187], roughness: .6 },
  petal: { base: [1, .519, .603], roughness: .92 }, hoof: { base: [.188, .028, .059], roughness: .5 }, paper: { base: [.96, .88, .68], roughness: .78 },
});
for (const key of Object.keys(table)) if (!used.has(key)) delete table[key];
for (const key of used) if (!table[key]) throw Error(key);
if (Bun.spawnSync(['python3', 'art/range/piggyback_print.py'], { stderr: 'inherit' }).exitCode) throw Error('paint');
await Bun.write(here + 'car.json', JSON.stringify({ eye: CAR_SPEC.piggyback.eye, lamps: { head: [[0, 2.269, -.115]], drive: [] }, exhaust: [], brake: [rear] }, null, 1));
await Bun.write(here + 'tex/materials.json', JSON.stringify(table, null, 1));
