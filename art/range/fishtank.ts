/** Surplus, resprayed at home. The plates are folded up from the keel, the turret turns about the white race. */
import { mkdirSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { runs } from '../../src/gfx/shed/fishtank.ts';
import { Press, type V, type UV, X, Y, Z, mul, plus, mix, sub, steps } from './press.ts';
import { lamp, rail, front } from './open.ts';
import { sides, tag, body, lamps, paint, black, chrome, dark } from './touring.ts';

const { PI, sin, cos } = Math, spec = CAR_SPEC.fishtank, dir = 'assets/car/fishtank/';
const olive: UV = () => [.04, .965], chalk: UV = () => [.12, .965], ginger: UV = () => [.2, .965];
const side = (s: number): UV => ([, y, z]) => [.5 - s * z * .19, (s > 0 ? .37 : .18) - (y - .91) * .17];
const deck: UV = ([x, , z]) => [.5 + z * .19, .59 - x * .165];
const head: V = [.886, 1.098, -2.223], brake: V = [.914, 1.142, 2.295];
const turret = 'turret', gun = 'barrel', ring: V = [0, 1.38, .38], bowl: V = [.433, 2.365, .38];
const rubber = 'rubber', steel = 'steel', field = 'field', shade = 'shade', ivory = 'ivory';
const across = (s: number, [x, y, z]: V): V => [s * x, y, z];
function oval(p: Press, name: string, m: string, at: V, [x, y, z]: V, n = p.count(12, 8, 5)) {
  p.skin(name, m, steps(n, 0, 2 * PI), steps(Math.ceil(n / 2), -1.565, 1.565), (a, b) => plus(at, [x * sin(a) * cos(b), y * sin(b), z * cos(a) * cos(b)]),
    (a, b) => [sin(a) * cos(b) / x, sin(b) / y, cos(a) * cos(b) / z], undefined, 1, true);
}

// Each end wheel takes six links round its outside. On the long runs a fresh link takes the place of the last one every fourteen centimetres.
function tracks(p: Press, s: number) {
  const far = p.lod === 2, fine = !p.lod, x = s * spec.track / 2, axis = mul(X, s), suffix = tag(s);
  for (let i = -3; i <= 3; i++) {
    const end = Math.abs(i) === 3, at: V = [x, end ? .63 : .348, end ? Math.sign(i) * 2.02 : i * .675];
    const name = 'roller' + suffix + (i + 3), n = p.count(28, 16, 10);
    p.node(name, at);
    p.tube(body, shade, plus(at, axis, -.22), plus(at, axis, -.05), .072, 8);
    if (!end) {
      p.lathe(name, rubber, at, axis, [[-.129, .21], [-.128, .295], [.128, .295], [.13, .227]], n);
      p.lathe(name, field, at, axis, far ? [[.13, .233], [.13, .001]] :
        [[.13, .234], [.139, .23], [.14, .21], [.095, .195], [.085, .126], [.113, .093], [.117, .001]], n);
      if (fine) p.lathe(name, steel, at, axis, [[.141, .225], [.143, .22]], n);
    } else {
      p.lathe(name, dark, at, axis, [[-.12, .001], [-.12, .24], [.123, .24], [.123, .001]], n);
      p.lathe(name, field, at, axis, [[.125, .23], [.135, .213], [.135, .001]], n);
      if (!far) for (let j = 0; j < 12; j++) {
        const a = j * PI / 6, r: V = [0, cos(a), sin(a)];
        if (i < 0) p.box(name, steel, plus(at, r, .245), [.304, .036, .048], 0, undefined, [X, r, [0, -sin(a), cos(a)]]);
        if (!(j % 2)) p.lathe(name, shade, plus(at, r, .161), axis, [[.137, .038], [.137, .001]], 8);
      }
    }
    p.lathe(name, end ? steel : shade, at, axis, [[.112, .082], [.164, .07], [.166, .001]], p.count(16, 10, 6));
    if (fine) for (let j = 0; j < 8; j++) {
      const a = j * PI / 4, pt = plus(at, [0, cos(a) * .095, sin(a) * .095]);
      p.lathe(name, steel, pt, axis, [[.1, .012], [.13, .012], [.131, .001]], 6);
    }
  }
  function link(name: string, y: number, z: number, a: number) {
    const at: V = [x, y, z], norm: V = [0, cos(a), sin(a)], along: V = [0, -sin(a), cos(a)], axes = [X, norm, along];
    p.box(name, steel, at, [.402, .044, .134], 0, undefined, axes);
    p.box(name, rubber, plus(at, norm, .028), [.303, .022, .092], 0, undefined, axes);
    if (fine) {
      p.box(name, dark, plus(at, norm, -.04), [.036, .052, .052], 0, undefined, axes);
      p.box(name, shade, plus(at, axis, .19), [.038, .074, .092], 0, undefined, axes);
      p.tube(name, steel, plus(at, axis, .204), plus(at, axis, .215), .023, 6, true);
    }
  }
  function line(part: string, y: number, z: number, y1: number, z1: number, links: number, lower: boolean) {
    const name = part + suffix, at: V = [x, (y + y1) / 2, (z + z1) / 2], a = Math.atan2(y - y1, z1 - z);
    p.node(name, at);
    if (far) p.box(name, rubber, at, [.4, .073, .14 * links + .036], 0, undefined, [X, [0, cos(a), sin(a)], [0, -sin(a), cos(a)]]);
    else for (let i = 0; i < links; i++) {
      const k = (i + .5) / links, sag = part === 'return' ? .02 * sin(PI * k) : 0;
      link(name, y + k * (y1 - y) - sag, z + k * (z1 - z), a + (lower ? PI : 0));
    }
  }
  for (const [name, y, z, h, end, count, way] of runs) line(name, y, z, h, end, count, way > 0);
  for (const f of sides) {
    const name = (f < 0 ? 'drive' : 'idler') + suffix;
    p.node(name, [x, .63, f * 2.02]);
    for (let i = 0; i < 6; i++) {
      const a = f * (-.226 + (i + .5) * .14 / .287);
      if (!far) link(name, .63 + cos(a) * .287, f * 2.02 + sin(a) * .287, a);
      else p.box(name, rubber, [x, .63 + .287 * cos(a), f * 2.02 + .287 * sin(a)], [.4, .074, .15], 0, undefined, [X, [0, cos(a), sin(a)], [0, -sin(a), cos(a)]]);
    }
  }
}

// A horizontal slice of armour. The arrises are sharp, even after the corners have been cut off.
type Section = [y: number, half: number, nose: number, back: number, bevel: number];
function armour(p: Press, name: string, rows: Section[], roof: UV, proxy = false) {
  const point = (i: number, [y, w, a, b, d]: Section): V => {
    const j = i < 4 ? i : 7 - i;
    return [(i < 4 ? 1 : -1) * (j === 0 || j === 3 ? w - d : w), y, [a, a + d, b - d, b][j]];
  };
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < 8; i++) {
    const a = rows[j - 1], b = rows[j], s = i < 3 ? 1 : -1, face = i === 3 ? Z : i === 7 ? front : mul(X, s);
    const uv = proxy ? olive : i === 7 && b[2] > a[2] && name === body ? deck : i === 3 || i === 7 ? olive : a[0] >= .91 && (name === turret || i === 1 || i === 5) ? side(s) : olive;
    p.skin(name, paint, [i, (i + 1) % 8], 1, (k, t) => point(k, t ? b : a), face, uv);
  }
  for (const top of [false, true]) p.skin(name, paint, [0, 1, 2, 3], 1, (i, t) => point(t ? 7 - i : i, rows[top ? rows.length - 1 : 0]), mul(Y, top ? 1 : -1), top ? roof : olive);
}
function shell(p: Press) {
  const far = p.lod === 2, fine = !p.lod;
  armour(p, body, [[.35, .672, -1.59, 1.81, .091], [.789, .692, -2.365, 2.19, .06], [.92, .707, -2.358, 2.211, .07], [1.32, .772, -1.095, 2.07, .105]], deck);
  for (const s of sides) {
    tracks(p, s);
    p.box(body, shade, [s * .875, .975, .035], [.49, .061, 4.53]);
    p.box(body, paint, [s * .882, 1.018, .015], [.475, .038, 4.535], 0, olive);
    for (let j = -1; j <= 1; j++) {
      const z = j * 1.18;
      p.box(body, paint, [s * .908, 1.175, z], [.38, .277, 1.163], fine ? .015 : 0, side(s));
      p.box(body, field, [s * .911, 1.317, z], [.392, .039, 1.168], fine ? .009 : 0);
      if (!far) for (const d of [-.444, .444]) {
        p.box(body, shade, [s * 1.11, 1.244, z + d], [.028, .13, .04]);
        p.box(body, steel, [s * 1.128, 1.24, z + d], [.014, .049, .052]);
      }
    }
    p.box(lamps, field, [s * .894, 1.113, -2.03], [.337, .23, .32], fine ? .027 : 0);
    lamp(p, lamps, across(s, head), .111, 'lamp_head');
    p.box(lamps, shade, [s * .894, 1.122, 2.118], [.386, .21, .292]);
    lamp(p, lamps, across(s, brake), .079, 'lamp_brake', 1);
    if (!far) {
      lamp(p, lamps, across(s, [1.039, 1.126, 2.293]), .041, 'lamp_tail', 1);
      lamp(p, lamps, across(s, [.79, 1.126, 2.293]), .041, 'lamp_reverse', 1);
    }
  }
  const hat: V = [-.409, 1.314, -.93], n = p.count(24, 12, 8);
  p.lathe(body, field, hat, Y, [[-.11, .292], [.04, .29], [.065, .263], [.066, .236]], n);
  p.lathe(body, shade, hat, Y, [[.05, .244], [.05, .001]], n);
  const headAt = plus(hat, Y, .206), driver = 'crew_track';
  p.node(driver, headAt);
  oval(p, driver, ivory, headAt, [.152, .163, .164], p.count(20, 12, 7));
  oval(p, driver, 'visor', plus(headAt, [0, 0, -.071]), [.15, .092, .133]);
  for (const s of sides) p.lathe(driver, rubber, headAt, mul(X, s), [[.127, .073], [.165, .079], [.177, .052], [.178, .001]], p.count(12, 8, 5));
  p.box(body, shade, [.325, 1.325, -.83], [.664, .024, .58]);
  if (!far) for (let i = 0; i < 11; i++) p.box(body, field, [.325, 1.35, -.566 - i * .052], [.631, .028, .035]);
  p.lathe(body, shade, ring, Y, [[-.068, .802], [.049, .802], [.05, .001]], n);
  p.node(turret, ring);
  armour(p, turret, [[1.408, .808, -.427, 1.302, .289], [1.547, .921, -.554, 1.376, .337], [1.93, .706, -.305, 1.213, .255]],
    ([x, , z]) => [.51 + .192 * z, .875 - x * .13]);
  p.box(turret, field, [0, 1.665, -.493], [.553, .379, .357], fine ? .074 : 0);
  p.lathe(turret, rubber, [0, 1.708, -.57], front, [[0, .195], [.223, .172], [.265, .146]], n);
  p.node(gun, ring);
  const barrel: V = [0, 1.705, -.536], axis: V = [0, .069, -1];
  p.lathe(gun, paint, barrel, axis, [[0, .135], [.562, .132], [.65, .096], [1.75, .083], [1.78, .107], [1.964, .108]], n, olive);
  p.lathe(gun, steel, barrel, axis, [[1.955, .11], [1.974, .11], [1.975, .078]], n);
  p.lathe(gun, shade, barrel, axis, [[1.975, .078], [1.732, .078], [1.731, .001]], n);
  p.lathe(gun, paint, barrel, axis, [[1.787, .11], [1.902, .11]], n, ginger);
  p.lathe(gun, paint, barrel, axis, [[1.63, .087], [1.712, .087]], n, chalk);
  for (const s of sides) if (!far) for (let i = 0; i < 3; i++)
    p.lathe(turret, dark, [s * (.608 + i * .105), 1.567, -.443 + i * .095], [.25 * s, .866, -.435], [[0, .051], [.215, .051], [.216, .04], [.091, .04]], p.count(10, 6, 4));
  p.lathe(turret, field, [-.33, 1.93, .39], Y, [[0, .313], [.05, .309], [.064, .28], [.064, .001]], n);
}

// A bellied jar, a rolled lip, a little water and a very senior officer.
function commander(p: Press) {
  const n = p.count(32, 16, 9), name = 'admiral', water = 'water';
  p.node(name, bowl); p.node(water, bowl);
  p.lathe(turret, rubber, bowl, Y, [[-.45, .253], [-.373, .24], [-.351, .205], [-.35, .001]], n);
  p.lathe(turret, chrome, bowl, Y, [[-.402, .252], [-.386, .251]], n);
  p.lathe(turret, 'glass', bowl, Y, steps(p.count(14, 9, 6), -1.116, .916).map(a => [.39 * sin(a), .39 * cos(a)]), n);
  p.lathe(turret, 'lamp_glass', bowl, Y, [[.303, .239], [.325, .245], [.34, .264], [.35, .25], [.347, .23], [.3, .228]], n);
  p.lathe(turret, 'aqua', bowl, Y, [[.335, .256], [.342, .261], [.35, .249]], n);
  p.lathe(turret, 'lagoon', bowl, Y, [[-.354, .163], [-.31, .229], [-.292, .24], [-.287, .001]], n);
  p.lathe(water, 'lamp_glass', bowl, Y, [[-.295, .241], [-.2, .328], [-.1, .368], [.05, .38], [.05, .001]], n);
  p.lathe(water, 'aqua', bowl, Y, [[ .044, .382], [.053, .384], [.062, .378], [.054, .37]], n);
  const at = (x: number, y: number, z: number) => plus(bowl, [x, y, z]);
  oval(p, name, 'goldfish', at(0, -.036, -.043), [.134, .139, .182], p.count(22, 14, 8));
  oval(p, name, 'lemon', at(0, -.102, -.07), [.097, .084, .136]);
  for (const s of sides) {
    oval(p, name, 'tangerine', at(.102 * s, -.076, .057), [.067, .03, .087]);
    oval(p, name, ivory, at(.089 * s, .004, -.169), [.058, .061, .06]);
    oval(p, name, 'ink', at(.109 * s, .012, -.207), [.031, .037, .032]);
    if (!p.lod) oval(p, name, ivory, at(.12 * s, .03, -.231), [.01, .011, .009], 8);
    p.skin(name, 'tangerine', 3, 3, (u, v) => at(s * u * (.012 + .034 * v), -.035 + u * (.13 * (2 * v - 1)), .063 + u * (.127 + .087 * (2 * v - 1) ** 2)), mul(X, s));
  }
  p.lathe(name, 'tangerine', at(0, -.041, -.222), front, [[-.012, .032], [.016, .037], [.019, .023], [.001, .022]], 12);
  p.lathe(name, 'ink', at(0, -.041, -.224), front, [[.004, .024], [.004, .001]], 10);
  const cap = at(0, .085, -.065);
  p.lathe(name, 'navy', cap, Y, [[-.015, .095], [.035, .105], [.068, .127], [.079, .094], [.079, .001]], n);
  p.lathe(name, 'lemon', cap, Y, [[.019, .104], [.032, .106]], n);
  oval(p, name, 'ink', plus(cap, [0, .005, -.059]), [.102, .013, .102]);
  oval(p, name, 'lemon', plus(cap, [0, .048, -.121]), [.022, .022, .01], 8);
}

// A silver flank, a dark back, the thumb print behind the gill and the long pointed first dorsal fin.
function haddock(p: Press, name: string) {
  const n = p.count(12, 7, 4), fine = !p.lod, far = p.lod === 2;
  const outline = far ? [[-.356, .03], [.11, .154], [.398, .018]] : [[-.372, .026], [-.241, .072], [-.091, .129], [.095, .161], [.236, .134], [.343, .081], [.41, .015]];
  const at = (i: number, a: number): V => [outline[i][0], cos(a) * outline[i][1], .62 * sin(a) * outline[i][1]];
  const rows = outline.map((_, i) => i);
  for (const s of sides) {
    for (const [from, to, mat] of [[0, .95, 'blueback'], [.95, 2.23, 'silver'], [2.23, PI, ivory]] as const)
      p.skin(name, mat, rows, steps(Math.ceil(n / 3), from * s, to * s), at, (i, a) => [i === 0 ? -.24 : i === rows.length - 1 ? .9 : 0, .62 * cos(a), sin(a)]);
    const fin = (x: number, y: number, dx: number, dy: number, reach: number) =>
      p.skin(name, 'fin', 1, 1, (u, v) => [x + u * dx - reach * v, y + u * dy - .019 * v, s * .008], mul(Z, s));
    fin(-.29, 0, -.19, .146, .05); fin(-.29, 0, -.19, -.146, .05);
    fin(.115, .144, -.091, .12, .082); fin(-.069, .106, -.076, .057, .102); fin(-.105, -.087, -.077, -.059, .104);
    if (far) continue;
    oval(p, name, 'lemon', [.268, .037, s * .067], [.057, .059, .033], fine ? 9 : 6);
    oval(p, name, 'ink', [.28, .039, s * .085], [.037, .04, .023], fine ? 8 : 5);
    if (fine) {
      oval(p, name, ivory, [.291, .055, s * .107], [.009, .009, .006], 5);
      oval(p, name, 'blueback', [.064, .016, s * .097], [.035, .044, .005], 6);
      rail(p, name, 'fin', .005, [[.21, .092, s * .071], [.159, .015, s * .098], [.187, -.092, s * .07]]);
      p.skin(name, 'fin', 2, 1, (u, v) => [.145 - u * .147 - v * .042, -.018 - u * .06 + v * .025, s * (.09 + u * .051)], mul(Z, s));
    }
    p.tube(name, 'ink', [.405, .003, s * .009], [.332, -.033, .047 * s], .009, 4);
  }
}

mkdirSync(dir + 'tex', { recursive: true });
for (const lod of [0, 1, 2]) {
  const p = new Press(lod);
  shell(p); commander(p);
  for (const name of ['haddockA', 'haddockB', 'haddockC']) haddock(p, name);
  const parts = [...p.nodes.values()].flatMap(n => n.parts);
  console.log(lod, p.nodes.size, 'parts', new Set(parts.map(p => p.material)).size, 'materials', parts.reduce((s, p) => s + p.index.length / 3, 0), 'triangles');
  p.write(dir + (lod ? 'car_lod' + lod : 'car') + '.glb');
}
const proxy = new Press(2);
armour(proxy, body, [[.02, 1.07, -1.415, 1.415, .07], [.5, 1.097, -2.32, 2.32, .09], [1.01, 1.098, -2.292, 2.264, .11],
  [1.324, 1.098, -1.72, 1.92, .22], [1.34, .812, -.514, 1.3, .24], [1.93, .68, -.32, 1.24, .22]], olive, true);
proxy.write(dir + 'car_proxy.glb');
const both = (at: V) => sides.map(s => across(s, at));
await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: both(head), drive: [] }, exhaust: spec.pipes, brake: both(brake) }, null, 1));
if (Bun.spawnSync(['python3', 'art/range/fish_print.py'], { stderr: 'inherit' }).exitCode) throw new Error('paint');
