/** A pressed steel step-through with two small wheels and a large lunch. */
import { type V, X, Y, Z, plus, mul, steps } from './press.ts';
import { lamp, rail, front } from './open.ts';
import { arm, axes, bars, blue, board, body, bright, clocks, cycle, dark, fork, gold, hide, label, paint, plate, rubber, scooter, shell, sides, white } from './motorcycle.ts';
import { PIZZAS } from '../../src/shared/bikes.ts';

const head: V = [0, 1.079, -.555], brake: V = [0, .593, .867];
const { sin, cos, PI } = Math;
await cycle('margherita', { ...scooter, helmets: ['club', 'sport'] }, head, brake, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(28, 12, 6);
  // Footboard, legshield and rolled rim are one pressing. The section cups inwards at the edges.
  const stations = [[.13, .204, .185, .008], [-.176, .211, .21, 0], [-.325, .21, .231, .004], [-.408, .233, .292, .011],
    [-.446, .289, .315, .032], [-.467, .396, .318, .061], [-.477, .537, .314, .083], [-.468, .714, .307, .077], [-.448, .821, .279, .06],
    [-.435, .863, .244, .051], [-.422, .891, .191, .046], [-.417, .902, .013, .006]];
  const lip = (u: number, j: number, inside = false): V => {
    const [z, y, w, curl] = stations[j];
    return [u * w, y + (inside ? .007 : 0) + .014 * (1 - u * u), z + curl * u * u + (inside ? .009 : 0)];
  };
  const across = steps(p.count(20, 10, 4), -1, 1), along = stations.map((_, i) => i);
  p.skin(body, paint, across, along, lip, [0, -1, -1], blue);
  p.skin(body, paint, across, along, (u, j) => lip(u, j, true), [0, 1, 1], white);
  for (const s of sides) {
    if (!far) rail(p, body, bright, .009, along.map(j => lip(s, j)));
    if (!far) rail(p, body, rubber, .01, [[.194*s, .22, .142], [.214*s, .228, -.153], [.247*s, .239, -.321]]);
    p.box(body, rubber, [s * .143, .224, -.087], [.145, .012, .413], fine ? .005 : 0, undefined, axes(.035));
    if (fine) for (let i = 0; i < 5; i++) p.tube(body, 'disc', [s * (.089 + i * .027), .226, .119], [s * (.089 + i * .027), .24, -.286], .005);
  }
  p.box(body, paint, [0, .214, -.096], [.175, .106, .574], far ? 0 : .042, blue);
  p.tube(body, dark, [0, .37, -.604], [0, 1.059, -.435], .048, n);
  p.lathe(body, paint, [0, .465, -.575], [0, .971, .239], [[-.015, .042], [.026, .081], [.352, .067], [.52, .049]], n, blue);
  p.box(body, paint, [0, .668, -.56], [.155, .266, .124], far ? 0 : .056, blue, axes(.241));
  for (let i = 0; i < 4; i++) p.box(body, dark, [0, .565 + .026 * i, -.643 + .006 * i], [.116, .012, .01], 0, undefined, axes(.24));
  p.box(body, paint, [0, .779, -.598], [.132, .118, .032], far ? 0 : .013, white, axes(.241));
  plate(p, body, [0, .783, -.615], [-.13, 0, 0], [0, .112, .027], board);
  // The mudguard steers with the single headlight. Polished bead all the way round.
  const arch = (a: number, u: number): V => {
    const r = .289 - .062 * u ** 4;
    return [.123 * u, .22 + cos(a) * r, -.64 + sin(a) * r];
  };
  const arc = steps(p.count(30, 15, 8), -1.21, 1.48);
  p.skin(fork, paint, arc, [-1, -.965, -.84, -.6, 0, .6, .84, .965, 1], arch, a => [0, cos(a), sin(a)], blue);
  for (const s of sides) {
    if (!far) rail(p, fork, bright, .006, arc.map(a => arch(a, s)));
    p.skin(fork, paint, arc, [0, 1], (a, k) => plus(arch(a, s), [0, cos(a), sin(a)], -.053 * k), mul(X, s), blue);
    if (p.lod < 2) p.tube(fork, bright, [s * .091, .205, -.641], [s * .119, .376, -.545], .009);
  }
  p.tube(fork, bright, [0, .516, -.736], [0, .508, -.571], .012, 8, true);
  shell(p, bars, paint, [[-.547, .079, 1.023, 1.146], [-.509, .108, .998, 1.163], [-.432, .137, .99, 1.143],
    [-.354, .117, 1.009, 1.107], [-.319, .05, 1.024, 1.054]], blue);
  lamp(p, bars, head, .081, 'lamp_head');
  clocks(p, [0, 1.125, -.375], .042);
  for (const s of sides) {
    p.tube(bars, bright, [.074 * s, 1.051, -.462], [.193 * s, 1.052, -.382], .044, n);
    if (!far) lamp(p, bars, [.202 * s, 1.055, -.424], .033, 'lamp_indicator');
    if (p.lod < 2) {
      rail(p, bars, bright, .008, [[s * .206, 1.078, -.369], [s * .234, 1.179, -.393], [s * .312, 1.203, -.421]]);
      p.lathe(bars, bright, [s * .316, 1.215, -.424], Z, [[-.024, .006], [-.01, .052], [.004, .057], [.006, .051]], n);
      p.lathe(bars, 'mirror', [s * .316, 1.215, -.424], Z, [[.006, .052], [.007, .001]], n);
    }
  }
  // Centre tunnel and two detachable engine cowls. Their swelling flanks disappear under the seam round the seat.
  shell(p, body, paint, [[-.08, .075, .18, .264], [-.005, .11, .174, .365], [.068, .134, .16, .559], [.168, .162, .161, .664],
    [.366, .174, .29, .693], [.505, .178, .465, .698], [.737, .149, .479, .653], [.866, .093, .527, .607], [.88, .031, .569, .58]], blue);
  shell(p, body, 'interior', [[.008, .03, .682, .697], [.034, .105, .649, .746], [.084, .154, .631, .763], [.2, .179, .633, .76],
    [.344, .184, .646, .777], [.41, .162, .681, .78], [.452, .018, .722, .744]], hide);
  for (const s of sides) {
    const rows = [[.09, .026, .348, .378, .139], [.167, .07, .276, .491, .149], [.255, .105, .253, .578, .161],
      [.372, .118, .242, .62, .17], [.522, .134, .244, .641, .168], [.674, .119, .26, .622, .155], [.779, .092, .309, .574, .126],
      [.84, .042, .387, .503, .107], [.855, .002, .426, .46, .11]];
    shell(p, body, paint, rows.map(([z, w, low, top, x]) => [z, w, low, top, s * x]),
      ([, y, z]) => [.25 - s * (z - .47) * .61, .021 + (.66 - y) * 1.06], .84);
    if (!far) rail(p, body, bright, .009, rows.map(([z, w, low, top, x]) => [s * (x + w), low + .49 * (top - low), z]));
    if (!far) rail(p, body, bright, .006, [[.04*s,.748,.025],[.152*s,.72,.071],[.18*s,.715,.205],[.186*s,.728,.344],[.14*s,.733,.42]]);
    if (p.lod < 2) {
      for (let i = 0; i < 6; i++) {
        const z = .339 + .045 * i;
        p.tube(body, dark, [(.262 + .012 * sin(i * .62)) * s, .297, z], [(.282 + .013 * sin(i * .62)) * s, .386, z + .027], .008);
      }
      lamp(p, body, [.157*s, .455, .836], .037, 'lamp_indicator', 1);
    }
    p.tube(arm, dark, [.107*s, .272, .163], [.092*s, .22, .64], .044);
    p.tube(arm, bright, [.059*s, .22, .64], [.113*s, .22, .64], .04, n, true);
  }
  p.lathe(arm, dark, [.17, .195, .231], [0, .031, 1], [[0, .014], [.073, .058], [.419, .057], [.462, .025], [.569, .021]], n);
  p.lathe(arm, bright, [.17, .195, .231], [0, .031, 1], [[.078, .059], [.391, .059]], n);
  p.box(body, 'lamp_tail', brake, [.191, .09, .049], far ? 0 : .021);
  p.box(body, 'lamp_brake', plus(brake, Z, .025), [.132, .054, .012]);
  p.box(body, rubber, [0, .409, .875], [.16, .258, .028], 0, undefined, axes(-.137));
  plate(p, body, [0, .441, .891], [.157, 0, 0], [0, .047, -.0065], (_, u, v) => [.5 + .5*u, .5 + .5*v], 'pie');
  // Chrome parcel rack with two stays down to the tail. The lid pivots at the front.
  for (const s of sides) {
    rail(p, body, bright, .016, [[s * .125, .609, .412], [s * .217, .724, .447], [s * .217, .724, .88], [s * .16, .724, .917], [0, .724, .917]]);
    p.tube(body, bright, [s * .17, .526, .714], [s * .217, .724, .859], .013);
  }
  for (const z of [.491, .664, .852]) p.tube(body, bright, [-.22, .724, z], [.22, .724, z], .011);
  p.box(body, paint, [0, .767, .685], [.567, .059, .47], .02, gold);
  p.box(body, 'interior', [0, .917, .685], [.531, .253, .443], far ? 0 : .02, hide);
  for (const s of sides) {
    p.box(body, paint, [.269*s, .914, .685], [.034, .274, .46], far ? 0 : .015, white);
    p.box(body, paint, [0, .914, .685 + .219*s], [.542, .274, .034], far ? 0 : .014, white);
    plate(p, body, [.287*s, .916, .685], [0, 0, -.453*s], [0, .198, 0], label);
  }
  plate(p, body, [0, .916, .922], [.539, 0, 0], [0, .198, 0], label);
  if (!far) for (let i = 0; i < 4; i++) {
    const z = .685 + .007 * cos(i * 2.8), x = .011 * sin(i * 4);
    p.box(body, 'card', [x, 1.045 + .017 * i, z], [.419, .015, .406], 0);
    if (fine) plate(p, body, [x, 1.045 + .017 * i, z + .204], [.415, 0, 0], [0, .014, 0], (_, u, v) => [.05 + .9 * u, .531 + .052 * v]);
  }
  if (fine) {
    plate(p, body, [0, 1.104, .696], [.321, 0, 0], [0, 0, -.137], label);
    for (const x of [-.162, .162]) {
      p.box(body, rubber, [x, 1.105, .692], [.011, .004, .412]);
      p.box(body, rubber, [x, 1.071, .899], [.011, .071, .004]);
      p.tube(body, bright, [x, 1.068, .921], [x, 1.104, .921], .005, 6);
    }
  }
  const lid = 'topbox';
  p.node(lid, [0, 1.086, .436]);
  p.box(lid, paint, [0, 1.083, .685], [.598, .077, .502], far ? 0 : .029, blue);
  p.box(lid, paint, [0, 1.047, .685], [.569, .019, .498], far ? 0 : .008, gold);
  p.tube(lid, bright, [-.217, 1.072, .436], [.217, 1.072, .436], .014);
  p.box(lid, dark, [0, 1.048, .94], [.087, .069, .014]);
  if (fine) {
    p.box(lid, bright, [0, 1.047, .949], [.062, .05, .008], .003);
    p.box(lid, rubber, [0, 1.041, .954], [.043, .009, .003]);
    for (const s of sides) {
      p.tube(lid, bright, [.198 * s, 1.071, .436], [.25 * s, 1.071, .436], .02, 9, true);
      for (const x of [.127, .241]) p.tube(body, bright, [x * s, .79, .92], [x * s, .79, .926], .006, 8, true);
    }
  }
  plate(p, lid, [0, 1.123, .685], [.529, 0, 0], [0, 0, -.231], label);
  for (let i = 0; i < PIZZAS; i++) {
    const dish = 'pizza' + i, centre: V = [0, 1.109, .685], sides = p.count(23, 13, 8);
    p.node(dish, centre);
    p.lathe(dish, 'crust', centre, Y, far ? [[0, .001], [.034, .171]] : [[0, .001], [0, .169], [.013, .182], [.034, .171]], sides);
    p.lathe(dish, 'pie', centre, Y, [[.034, .171], [.027, .001]], sides, ([x, , z]) => [.25 + x * 1.43, .75 + (z - .685) * 1.43]);
  }
});
