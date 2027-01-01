/** Thirty seasons on the hill. The hay goes in front. The back is spoken for. */
import { quad } from './quad.ts';
import { utility, rack } from './utility.ts';
import { body, bright, dark, pipe, sides } from './motorcycle.ts';
import { type V, plus } from './press.ts';

await quad('collie', [.333, .735, -1.02], [.41, .766, 1.063], p => {
  utility(p, true);
  rack(p, [0, .977, .918], .521, .224);
  p.box(body, 'straw', [0, 1.089, -.814], [.714, .249, .364], .044);
  for (const s of sides) {
    const x = .212 * s;
    pipe(p, body, 'twine', [[x, .975, -.638], [x, 1.189, -.62], [x, 1.225, -.7], [x, 1.225, -.942], [x, 1.184, -1.014], [x, .975, -1.004]], .006, 16, 5);
  }
  if (p.lod < 2) for (let i = 0; i < 97; i++) {
    const x = .284 * Math.sin(i * 1.71), d = .049 + .036 * Math.sin(i * 9);
    const y = .987 + (i * 23 % 99) * .00219, z = -.974 + (i * 7 % 93) * .00343, straw = i % 3 ? 'hay' : 'straw';
    p.tube(body, straw, [x-d, 1.214, z], [x + d, 1.215, z + .023 * Math.sin(i)], .003, 3);
    p.tube(body, straw, [x-d, y, -.998], [x + d, y + .015 * Math.cos(i), -.997], .003, 3);
  }
  for (let i = 0; i < 4; i++) {
    const z = .75 + i * .049;
    pipe(p, body, 'twine', [[-.274, .991, z], [-.47, .978, z], [-.68, .869, z + .01], [-.704, .767, z + .017], [-.6, .744, z + .05]], .006, 12, 5);
  }
  pipe(p, body, 'twine', [[-.675, .834, .82], [-.731, .719, .72], [-.677, .622, .62]], .005, 10, 5);
  p.box(body, dark, [0, .986, -.513], [.193, .053, .139], .018);
  for (const s of sides) p.tube(body, bright, [s * .22, .677, .612], [s * .452, .958, .94], .017);
  const ball = (node: string, m: string, c: V, w: number, h: number, l: number) => {
    const at = (u: number, v: number): V => [Math.sin(2 * Math.PI * u)*Math.sin(v * Math.PI), Math.cos(v * Math.PI), Math.cos(2 * Math.PI * u)*Math.sin(v * Math.PI)];
    p.skin(node, m, p.count(16, 10, 6), p.count(10, 6, 4), (u, v) => {
      const [x, y, z] = at(u, v); return plus(c, [x * w, y * h, z * l]);
    }, at, undefined, 1, true);
  };
  // The dog stands across the rack, facing to the left. Keep four white socks clear of the mud.
  const dog = 'dog', head = 'dog_head', tail = 'dog_tail';
  p.node(dog, [0, 1, .956]); p.node(head, [-.247, 1.373, .956]); p.node(tail, [.203, 1.324, .956]);
  ball(dog, 'coal', [.01, 1.302, .956], .287, .127, .109);
  ball(dog, 'wool', [-.17, 1.332, .956], .126, .157, .122);
  ball(dog, 'coal', [.183, 1.262, .956], .104, .136, .104);
  for (const s of sides) {
    const z = .956 + s * .074;
    for (const a of sides) {
      const x = a * .184, legs = a < 0 ? 'dog_front' : 'dog_back';
      p.node(legs, [x, 1.31, .956]);
      p.tube(legs, 'coal', [x, 1.31, z], [x-.016, 1.126, z], .034);
      p.tube(legs, 'wool', [x-.016, 1.138, z], [x, 1.021, z], .023);
      ball(legs, 'wool', [x-.017, 1.013, z], .052, .025, .029);
    }
  }
  const stick = 'dog_stick';
  p.node(stick);
  p.tube(stick, 'straw', [0, 0, -.293], [0, 0, .256], .019, 7, true);
  p.tube(stick, 'straw', [0, 0, .119], [-.016, .081, .21], .012, 5, true);
  p.tube(stick, 'hay', [0, 0, -.298], [0, 0, -.29], .017, 6, true);
  ball(head, 'scarlet', [-.23, 1.397, .956], .099, .05, .093);
  ball(head, 'coal', [-.253, 1.477, .956], .127, .128, .117);
  ball(head, 'wool', [-.345, 1.49, .956], .039, .106, .037);
  ball(head, 'wool', [-.389, 1.443, .956], .104, .058, .063);
  ball(head, 'coal', [-.471, 1.462, .956], .034, .027, .046);
  ball(head, 'scarlet', [-.433, 1.392, .956], .043, .025, .029);
  for (const s of sides) {
    const z = .956 + s * .077;
    p.lathe(head, 'coal', [-.219, 1.519, z], [.21, 1, s * .39], [[0, .061], [.065, .054], [.159, .002]], 10);
    ball(head, 'hay', [-.343, 1.511, z], .025, .02, .015);
    ball(head, 'visor', [-.357, 1.512, z], .015, .017, .015);
    ball(head, 'helmet', [-.367, 1.519, z + s * .009], .005, .005, .005);
  }
  pipe(p, tail, 'coal', [[.19, 1.317, .956], [.326, 1.278, .956], [.423, 1.212, .956], [.487, 1.206, .956]], .043, 12, 8);
  ball(tail, 'wool', [.502, 1.217, .956], .074, .04, .043);
  // A black-faced lamb in the crook of the reader's right arm. Draw it about the reader's hips.
  const lamb = 'lamb';
  p.node(lamb);
  ball(lamb, 'wool', [.215, .204, -.172], .157, .121, .108);
  for (const s of sides) {
    ball(lamb, 'coal', [.341, .299, -.194 + s * .09], .048, .025, .063);
    p.tube(lamb, 'coal', [.22 + s * .068, .177, -.216], [.246 + s * .068, .067, -.243], .024, 7, true);
  }
  ball(lamb, 'coal', [.357, .261, -.194], .085, .079, .079);
  ball(lamb, 'wool', [.339, .319, -.194], .07, .044, .074);
  for (const s of sides) ball(lamb, 'helmet', [.412, .286, -.194 + s * .045], .01, .01, .01);
}, 'wax', { coal: { base: [.012, .013, .018], roughness: .81 }, straw: { base: [.54, .294, .077], roughness: .89 }, hay: { base: [.849, .616, .233], roughness: .88 }, twine: { base: [.017, .305, .991], roughness: .62 } });
