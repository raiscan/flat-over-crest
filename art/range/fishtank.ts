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
const turret = 'turret', gun = 'barrel', ring: V = [0, 1.38, .38], bowl: V = [.557, 2.365, .38];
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
    const name = 'roller' + suffix + (i + 3), n = p.count(24, 12, 7);
    p.node(name, at);
    if (!far) p.tube(body, shade, plus(at, axis, -.22), plus(at, axis, -.05), .072, 8);
    if (!end) {
      p.lathe(name, rubber, at, axis, [[-.129, .21], [-.128, .295], [.128, .295], [.13, .227]], n);
      p.lathe(name, field, at, axis, far ? [[.13, .233], [.13, .001]] : !fine ? [[.13, .234], [.14, .21], [.108, .15], [.113, .001]] :
        [[.13, .234], [.139, .23], [.14, .21], [.095, .195], [.085, .126], [.113, .093], [.117, .001]], n);
      if (fine) p.lathe(name, steel, at, axis, [[.141, .225], [.143, .22]], n);
    } else {
      p.lathe(name, dark, at, axis, [[-.12, .001], [-.12, .24], [.123, .24], [.123, .001]], n);
      p.lathe(name, field, at, axis, [[.125, .23], [.135, .213], [.135, .001]], n);
      if (fine) for (let j = 0; j < 12; j++) {
        const a = j * PI / 6, r: V = [0, cos(a), sin(a)];
        if (i < 0) p.box(name, steel, plus(at, r, .245), [.304, .036, .048], 0, undefined, [X, r, [0, -sin(a), cos(a)]]);
        if (!(j % 2)) p.lathe(name, shade, plus(at, r, .161), axis, [[.137, .038], [.137, .001]], 8);
      }
    }
    p.lathe(name, end ? steel : shade, at, axis, [[.112, .082], [.164, .07], [.166, .001]], p.count(14, 8, 4));
    if (fine) for (let j = 0; j < 8; j++) {
      const a = j * PI / 4, pt = plus(at, [0, cos(a) * .095, sin(a) * .095]);
      p.lathe(name, steel, pt, axis, [[.1, .012], [.13, .012], [.131, .001]], 6);
    }
  }
  function link(name: string, y: number, z: number, a: number) {
    const at: V = [x, y, z], norm: V = [0, cos(a), sin(a)], along: V = [0, -sin(a), cos(a)], axes = [X, norm, along];
    p.box(name, fine ? steel : dark, at, [.402, fine ? .044 : .069, .134], 0, undefined, axes);
    if (fine) p.box(name, rubber, plus(at, norm, .028), [.303, .022, .092], 0, undefined, axes);
    if (fine) {
      p.box(name, dark, plus(at, norm, -.04), [.036, .052, .052], 0, undefined, axes);
      p.box(name, shade, plus(at, axis, .19), [.038, .074, .092], 0, undefined, axes);
      p.lathe(name, steel, plus(at, axis, .211), axis, [[0, .023], [.001, .001]], 6);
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
    if (!p.lod) lamp(p, lamps, across(s, head), .111, 'lamp_head');
    else p.lathe(lamps, 'lamp_head', across(s, head), front, [[-.04, .096], [.006, .102], [.008, .001]], 8);
    p.box(lamps, shade, [s * .894, 1.122, 2.118], [.386, .21, .292]);
    if (p.lod) p.lathe(lamps, 'lamp_brake', across(s, brake), Z, [[-.042, .071], [.008, .069], [.009, .001]], 7);
    else {
      lamp(p, lamps, across(s, brake), .079, 'lamp_brake', 1);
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
  oval(p, driver, 'navy', plus(headAt, [0, 0, -.071]), [.15, .092, .133]);
  for (const s of sides) p.lathe(driver, rubber, headAt, mul(X, s), [[.127, .073], [.165, .079], [.177, .052], [.178, .001]], p.count(12, 8, 5));
  p.box(body, shade, [.325, 1.325, -.83], [.664, .024, .58]);
  if (!far) for (let i = 0; i < 11; i++) p.box(body, field, [.325, 1.35, -.566 - i * .052], [.631, .028, .035]);
  p.lathe(body, shade, ring, Y, [[-.068, .802], [.049, .802], [.05, .001]], n);
  p.node(turret, ring);
  armour(p, turret, [[1.408, .808, -.427, 1.302, .289], [1.547, .921, -.554, 1.376, .337], [1.93, .706, -.305, 1.213, .255]],
    ([x, , z]) => [.51 + .192 * z, .875 - x * .13]);
  p.box(turret, field, [0, 1.768, -.493], [.553, .379, .357], fine ? .074 : 0);
  p.lathe(turret, rubber, [0, 1.82, -.57], front, [[0, .195], [.223, .172], [.265, .146]], n);
  p.node(gun, ring);
  const barrel: V = [0, 1.82, -.536], axis: V = [0, .116, -1];
  p.lathe(gun, paint, barrel, axis, [[0, .135], [.562, .132], [.65, .096], [1.75, .083], [1.78, .107], [1.964, .108]], n, olive);
  p.lathe(gun, steel, barrel, axis, [[1.955, .11], [1.974, .11], [1.975, .078]], n);
  p.lathe(gun, shade, barrel, axis, [[1.975, .078], [1.732, .078], [1.731, .001]], n);
  p.lathe(gun, paint, barrel, axis, [[1.787, .11], [1.902, .11]], n, ginger);
  p.lathe(gun, paint, barrel, axis, [[1.63, .087], [1.712, .087]], n, chalk);
  for (const s of sides) if (!far) for (let i = 0; i < 3; i++)
    p.lathe(turret, dark, [s * (.608 + i * .105), 1.567, -.443 + i * .095], [.25 * s, .866, -.435], [[0, .051], [.215, .051], [.216, .04], [.091, .04]], p.count(10, 6, 4));
  p.lathe(turret, field, [-.33, 1.93, .39], Y, [[0, .313], [.05, .309], [.064, .28], [.064, .001]], n);
}


// What was still bolted on when they bought it.
function fittings(p: Press) {
  const fine = !p.lod, far = p.lod === 2, n = p.count(14, 8, 5);
  const bow = (x: number, z: number, h = 0): V => [x, .92 + .317 * (2.358 + z) + h, z];
  const slope = [X, [0, .953, -.302] as V, [0, .302, .953] as V];
  // Folding splash board. The two rubber flaps clear the lower hull.
  p.box(body, shade, bow(0, -1.702, .013), [1.26, .035, .392], 0, undefined, slope);
  p.box(body, paint, bow(0, -1.705, .039), [1.234, .035, .357], 0, deck, slope);
  p.box(body, field, bow(0, -1.505, .074), [1.27, .085, .032], 0, undefined, slope);
  for (const s of sides) {
    const x = s * .894;
    p.box(body, rubber, [x, .68, 2.347], [.415, .682, .027]);
    p.box(body, dark, [x, .94, 2.36], [.423, .065, .018]);
    p.box(body, shade, [s * .527, .839, -2.382], [.144, .125, .088], fine ? .017 : 0);
    // Brackets carry three tubes either side of the mantlet.
    p.box(turret, field, [s * .693, 1.555, -.315], [.416, .134, .156], 0, undefined, [[.741, 0, .671 * s], Y, [-.671 * s, 0, .741]]);
    if (far) continue;
    for (const z of [-2.445, 2.27]) {
      const sign = Math.sign(z), h = sign < 0 ? .841 : .758;
      if (sign > 0) p.box(body, field, [.526 * s, h, 2.19], [.159, .12, .131]);
      // Towing eyes and the pin.
      rail(p, body, steel, .021, [[s * .471, h, z - sign * .075], [s * .471, h, z], [s * .498, h, z + sign * .03],
        [s * .555, h, z + sign * .03], [s * .58, h, z], [s * .58, h, z - sign * .075]]);
      p.tube(body, dark, [s * .454, h, z - sign * .049], [s * .597, h, z - sign * .049], .024, 7, true);
    }
    for (const f of sides) {
      const z = f < 0 ? -2.25 : 2.321;
      rail(p, lamps, field, .015, [[x - .16, 1.014, z], [x - .16, 1.223, z], [x - .12, 1.254, z], [x + .12, 1.254, z], [x + .16, 1.223, z], [x + .16, 1.014, z]]);
      if (fine) for (const t of sides) {
        p.tube(lamps, field, [x - .16, 1.126 + t * .055, z], [x + .16, 1.126 + t * .055, z], .007, 5);
        p.tube(lamps, field, [x + t * .12, 1.254, z], [x + t * .12, 1.217, z - f * .209], .011, 6);
      }
    }
    p.box(body, field, bow(s * .504, -1.722, .071), [.049, .031, .469], 0, undefined, slope);
    p.tube(body, steel, bow(s * .427, -1.947, .048), bow(s * .574, -1.947, .048), .034, 8, true);
    if (fine) {
      for (let i = 0; i < 4; i++) {
        const a: V = [s * (.742 + i * .101), .94, 2.375];
        p.tube(body, steel, a, plus(a, Z, .014), .015, 6, true);
      }
      for (let i = 0; i < 6; i++) {
        const a = bow(s * .617, -2.289 + i * .21, .008);
        p.tube(body, steel, a, plus(a, Y, .013), .014, 6, true);
      }
      for (const z of [-1.18, 0, 1.18]) {
        rail(p, body, field, .012, [[x, 1.333, z - .117], [x, 1.372, z - .117], [x, 1.372, z + .117], [x, 1.333, z + .117]]);
        for (const k of sides) p.box(body, steel, [x, 1.341, z + .481 * k], [.36, .016, .046]);
      }
    }
    // Slab-sided jerrycans with stamped ribs and a strap.
    const a = s * .466;
    p.box(body, field, [a, 1.105, 2.256], [.309, .446, .213], fine ? .031 : 0);
    p.box(body, shade, [a, .891, 2.238], [.34, .052, .292]);
    p.box(body, shade, [a, 1.199, 2.261], [.317, .047, .221]);
    if (fine) {
      rail(p, body, field, .022, [[a - .084, 1.314, 2.266], [a - .061, 1.378, 2.266], [a + .098, 1.378, 2.266], [a + .111, 1.316, 2.266]]);
      p.tube(body, dark, [a - .114, 1.315, 2.331], [a - .114, 1.35, 2.331], .037, 8, true);
      for (const k of sides) p.tube(body, field, [a - k * .12, .943, 2.362], [a + k * .12, 1.269, 2.362], .012, 6);
      p.box(body, steel, [a, 1.199, 2.372], [.058, .038, .011]);
    }
  }
  p.box(body, shade, [0, 1.094, 2.219], [.557, .377, .114]);
  p.box(body, shade, [0, 1.327, 1.765], [1.342, .026, .535]);
  p.lathe(body, dark, [.89, 1.251, 1.86], Z, [[-.121, .091], [.108, .091], [.112, .076], [-.088, .076]], n);
  if (!far) {
    for (let k = 0; k < 8; k++) p.box(body, field, [0, .944 + .043 * k, 2.281], [.526, .021, .038], 0, undefined, slope);
    for (let k = 0; k < 10; k++) p.box(body, field, [0, 1.354, 1.531 + .052 * k], [1.32, .038, .028], 0, undefined, slope);
    // Sufficient steel cable to tow it out of a ditch.
    for (const z of [-2.39, 2.265]) rail(p, body, steel, .024, steps(14, -1, 1).map(u => [.53 * u, (z < 0 ? .851 : .748) - .177 * (1 - u * u), z + .068 * (1 - u * u)]));
    // Spade clipped to the near bin.
    p.tube(body, 'ash', [-.963, 1.413, -1.439], [-.963, 1.413, -.402], .022);
    rail(p, body, dark, .019, [[-.963, 1.413, -.416], [-1.037, 1.413, -.303], [-.889, 1.413, -.303], [-.963, 1.413, -.416]]);
    p.box(body, steel, [-.963, 1.409, -1.557], [.212, .029, .286], .013);
    for (const z of [-.527, -1.312]) p.box(body, shade, [-.963, 1.388, z], [.066, .104, .049]);
    const lid: V = [-.33, 1.991, .39];
    p.lathe(turret, shade, lid, Y, [[.004, .253], [.004, .239]], n);
    rail(p, turret, steel, .013, [[-.427, 1.985, .506], [-.427, 2.038, .506], [-.255, 2.038, .506], [-.255, 1.985, .506]]);
    for (const s of sides) {
      p.box(turret, field, [s * .473, 1.954, .89], [.249, .092, .135]);
      p.box(turret, 'visor', [s * .473, 1.96, .961], [.206, .052, .018]);
      rail(p, turret, field, .016, [[s * .655, 1.721, 1.155], [s * .729, 1.729, 1.222], [s * .91, 1.729, 1.018], [s * .808, 1.721, .953]]);
      if (fine) for (const k of [-1, 0, 1]) {
        const x = s * (.612 + k * .096), z = 1.263 - k * .093;
        p.tube(turret, steel, [x, 1.536, z], [x, 1.536, z + .047], .018, 6, true);
      }
    }
    if (fine) for (let k = 0; k < 5; k++) {
      const d = .263 + k * .058;
      p.lathe(gun, dark, [0, 1.82, -.536], [0, .116, -1], [[d, .13], [d + .009, .143], [d + .029, .143], [d + .036, .13]], n);
    }
  }
}

// The last things tied on in the garden. The line of flags hangs from the turret basket.
function garden(p: Press) {
  const fine = !p.lod, far = p.lod === 2, n = p.count(12, 7, 5);
  const mast: V = [1, 1.296, 1.792], end = plus(mast, [0, 1.62, .062]);
  p.node('whip', mast);
  p.lathe(body, shade, mast, Y, [[-.049, .069], [.086, .069], [.14, .024]], n);
  p.tube('whip', dark, mast, end, far ? .016 : .009, 5);
  p.tube('whip', 'lemon', plus(end, Y, -.027), end, .02, 6, true);
  for (const s of sides) p.skin('whip', paint, fine ? 7 : 3, 1, (u, v) => plus(end, [.056 * sin(u * 7), -.031 - .303 * v * (1 - u) - .18 * u, .553 * u - .01 * v]),
    mul(X, s), ginger);
  const cord = (u: number): V => [.918 * u, 1.892 - .154 * (1 - u * u), 1.433 - .227 * u ** 4];
  if (!far) {
    rail(p, turret, 'ash', .01, steps(12, -1, 1).map(cord));
    for (const s of sides) rail(p, turret, field, .019, [cord(s), [.859 * s, 1.529, 1.152], [.678 * s, 1.51, 1.112]]);
  }
  for (let i = -4; i <= 4; i++) {
    const a = cord((i - .458) / 4.5), b = cord((i + .458) / 4.5);
    const mats = ['lemon', 'aqua', 'red', ivory], at: V = plus(cord(i / 4.5), [.034 * sin(i * 4), -.229, .029]);
    for (const s of sides) p.skin(turret, mats[(i + 6) % 4], 1, 1, (u, v) => mix(mix(a, b, u), at, v), mul(Z, s));
  }
  // A terracotta gnome in a blue coat on a very short spring.
  const g = 'wobble_gnome', foot: V = [-.678, 1.333, 1.937], at = (x: number, y: number, z: number) => plus(foot, [x, y, z]);
  p.node(g, foot);
  p.lathe(g, 'navy', foot, Y, [[-.006, .106], [.043, .143], [.051, .131], [.221, .107], [.242, .074]], n);
  p.lathe(g, 'red', foot, Y, [[.303, .132], [.346, .137], [.491, .063], [.541, .001]], n);
  if (!far) {
    p.lathe(g, 'peach', foot, Y, [[.199, .089], [.26, .119], [.31, .124], [.338, .071]], n);
    oval(p, g, ivory, at(0, .201, .086), [.103, .097, .063], n);
    oval(p, g, 'peach', at(0, .25, .144), [.053, .048, .054], n);
    for (const s of sides) {
      oval(p, g, 'ink', at(.048 * s, .286, .116), [.012, .019, .009], 5);
      oval(p, g, rubber, at(.061 * s, .046, .094), [.062, .043, .091], fine ? 8 : 5);
      p.tube(g, 'navy', at(.083 * s, .204, .033), at(.131 * s, .129, .096), .034, n);
      oval(p, g, 'peach', at(.131 * s, .129, .096), [.039, .04, .04], fine ? 8 : 5);
    }
    p.lathe(g, shade, foot, Y, [[.083, .129], [.109, .127]], n);
    p.box(g, 'lemon', at(0, .094, .128), [.044, .036, .012]);
  }
}


// The slit under the commander's eyepiece. The third gauge is the fish supply.
function instruments(p: Press) {
  if (p.lod) return;
  const box = 'eyepiece', studs = [-.241, -.086, .086, .241], n = 30;
  p.box(box, shade, [0, 1.884, .768], [.581, .176, .089], .021);
  for (const s of sides) rail(p, box, rubber, .016, [[s * .314, 1.801, .77], [s * .366, 1.936, .797], [s * .364, 2.002, .787], [s * .289, 2.002, .784]]);
  p.box(box, dark, [0, 1.99, .779], [.615, .164, .078], .021);
  p.box(box, shade, [0, 1.992, .808], [.59, .144, .028], .012);
  for (const x of studs) for (const y of [1.947, 2.043]) p.tube(box, steel, [x, y, .819], [x, y, .828], .006, 6, true);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * .161, r = i === 1 ? .052 : .068, centre: V = [x, 1.996, .826];
    p.lathe(box, rubber, centre, Z, [[-.02, r * 1.11], [.006, r * 1.11], [.006, r]], n);
    p.lathe(box, chrome, centre, Z, [[.006, 1.07 * r], [.009, 1.026 * r], [.008, r * .98]], n);
    p.lathe(box, 'dash', centre, Z, [[.003, r], [.003, .0001]], n, ([u, v]) => [(i + .5 + .5 * (u - x) / r) / 3, .5 - .5 * (v - centre[1]) / r]);
    const hand = ['needle_rpm', 'load_fish', 'needle_speed'][i], peg = plus(centre, Z, .006);
    p.node(hand, peg);
    p.tube(hand, 'tangerine', peg, plus(peg, [-.61 * r, -.61 * r, 0]), .0024, 5);
    p.tube(box, steel, peg, plus(peg, Z, .006), .007, 10, true);
  }
  for (const x of [-.275, .275]) {
    p.tube(box, black, [x, 2.004, .821], [x, 2.004, .833], .013, 10, true);
    p.tube(box, chrome, [x, 2.004, .83], [x, 2.02, .846], .005, 8, true);
    p.tube(box, 'red', [x, 1.955, .822], [x, 1.955, .832], .012, 10, true);
  }
  // Clear the lip of the hatch as it goes by on its way round.
  for (const name of [box, 'needle_rpm', 'needle_speed', 'load_fish']) {
    const node = p.nodes.get(name)!;
    node.translation = plus(node.translation, [0, .064, .086]);
  }
}

// A bellied jar, a rolled lip, a little water and a very senior officer.
function commander(p: Press) {
  const n = p.count(32, 14, 8), name = 'admiral', water = 'water';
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
  oval(p, name, 'goldfish', at(0, -.036, -.043), [.134, .139, .182], p.count(22, 10, 6));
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
  if (!p.lod) {
    // A bright seam, bubbles, little fan fins and the ribs of the tail.
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        const z = i * .036;
        rail(p, name, 'lemon', .0035, [at(s * (.13 - i * .008), -.012, -.067 + z), at(s * (.134 - i * .008), -.037, -.048 + z), at(s * (.131 - i * .01), -.063, -.061 + z)]);
      }
      for (const v of [.14, .37, .63, .86]) p.tube(name, 'goldfish', at(0, -.035, .078), at(s * (.012 + .034 * v), -.035 + .13 * (2 * v - 1), .19 + .087 * (2 * v - 1) ** 2), .0026, 4);
      for (let k = 0; k < 3; k++) {
        const bubble = .011 + k * .004;
        oval(p, water, 'aqua', at(s * (.212 + .038 * sin(14 * k)), -.18 + .079 * k, -.114), [bubble, bubble, bubble], 6);
      }
    }
  }
  const cap = at(0, .085, -.065);
  p.node('cap', bowl);
  p.lathe('cap', 'navy', cap, Y, [[-.015, .095], [.035, .105], [.068, .127], [.079, .094], [.079, .001]], n);
  p.lathe('cap', 'lemon', cap, Y, [[.019, .104], [.032, .106]], n);
  oval(p, 'cap', 'ink', plus(cap, [0, .005, -.059]), [.102, .013, .102]);
  oval(p, 'cap', 'lemon', plus(cap, [0, .048, -.121]), [.022, .022, .01], 8);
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
    const tail = (u: number, v: number): V => [-.291 - u * (.153 + .096 * v * v), v * (.038 + .105 * u), s * (.012 - .004 * u)];
    p.skin(name, 'fin', 1, steps(fine ? 10 : 4, -1, 1), tail, mul(Z, s));
    const fin = (x: number, y: number, width: number, height: number) =>
      p.skin(name, 'fin', 1, fine ? 4 : 1, (u, v) => [x - width * (u * (1 - v * .84) + v * .55), y + v * height - u * .031 * Math.sign(y), s * .008], mul(Z, s));
    fin(.125, .127, .182, .115); fin(-.067, .087, .131, .073); fin(-.105, -.075, .134, -.064);
    if (far) continue;
    oval(p, name, 'lemon', [.268, .037, s * .067], [.057, .059, .033], fine ? 9 : 6);
    oval(p, name, 'ink', [.28, .039, s * .085], [.037, .04, .023], fine ? 8 : 5);
    if (fine) {
      for (let i = -3; i <= 3; i++) {
        const v = i / 3.2;
        p.tube(name, 'silver', tail(.12, v), tail(.91, v), .0023, 4);
      }
      rail(p, name, 'blueback', .004, [[-.315, .002, s * .03], [-.241, .018, s * .044], [-.09, .039, s * .077], [.054, .046, s * .09], [.175, .074, s * .08]]);
      oval(p, name, ivory, [.291, .055, s * .107], [.009, .009, .006], 5);
      oval(p, name, 'blueback', [.064, .016, s * .097], [.035, .044, .005], 6);
      rail(p, name, 'fin', .005, [[.21, .092, s * .071], [.159, .015, s * .098], [.187, -.092, s * .07]]);
      p.skin(name, 'fin', 4, 1, (u, v) => [.145 - u * .165, -.055 - u * .031 + v * (.011 + .048 * (1 - u)), s * (.09 + u * .054)], mul(Z, s));
    }
    p.tube(name, 'ink', [.405, .003, s * .009], [.332, -.033, .047 * s], .009, 4);
  }
}

mkdirSync(dir + 'tex', { recursive: true });
for (const lod of [0, 1, 2]) {
  const p = new Press(lod);
  shell(p); fittings(p); garden(p); commander(p); instruments(p);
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
