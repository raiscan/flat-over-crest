/** Wade Chaperone. bun art/range/chaperone.ts [--clay] */
import { lining, scuttle, surround, type Cabin, dye } from './cabin.ts';
import { mkdirSync } from 'node:fs';
import { Press, type V, type UV, X, Y, Z, mul, plus, mix, steps } from './press.ts';
import { running, cockpit } from './fittings.ts';
import { CAR_SPEC } from '../../src/contracts.ts';
import { badgeUV, reflector, wheelTrim } from './touring.ts';

const dir = 'assets/car/chaperone/', clay = process.argv.includes('--clay');
const front = -1.895, rear = 2.065, axle = 1.194, door = -.705, pillar = .436, base = .207;
const body = 'body', paint = 'paint', black = 'trim', chrome = 'metal_bright', dark = 'metal_dark';
const { PI, sin, cos, abs, max } = Math, sides = [-1, 1];
const side = (s: number): UV => ([, y, z]) => [.5 - s * .23 * (z - .08), (s > 0 ? .305 : .617) - (y - .16) * .218];
const top: UV = ([x, , z]) => [.5 + (z - .08) * .23, .814 - x * .21];
const end = (f: number): UV => ([x, y]) => [(f < 0 ? .15 : .849) + x * f * .17, (f < 0 ? .461 : .149) - (y - .16) * .17];
const waist = (z: number) => .84 + .008 * z - .034 * max(0, -z - .74) ** 2 - .018 * max(0, z - 1.48) ** 2;
const width = (z: number) => .784 - .009 * (z - .05) ** 2 - .036 * max(0, abs(z - .08) - 1.74) ** 2 * 18;
// A narrow swage under the belt line. Below it the skin turns in to meet the sill.
const shoulder = (h: number) => -.023 * Math.exp(-h * 50) + .012 * Math.exp(-((h - .076) ** 2) * 1720)
  - .007 * Math.exp(-((h - .117) ** 2) * 2180) - .23 * max(0, h - .224) ** 2 - .275 * max(0, h - .467);
// Tuck the lower valance under the car, with a crease above the exhaust.
const valance = (y: number) => .59 * max(0, .337 - y);
const flank = (s: number, z: number, y: number): V => [s * (width(z) + shoulder(waist(z) - y)), y, z === rear ? z - valance(y) : z];
const tag = (s: number) => s < 0 ? 'L' : 'R';

const cabin: Cabin = {
  colours: {
    pad: '#322c26', fascia: '#1a1a1b', edge: '#e9b53a', roof: '#aa8868', seat: '#bd7c3d', side: '#533528',
    rim: '#201d19', glove: '#6c351f', stitch: '#fbe5be', suit: '#172342', belt: '#e9a124',
  },
  wheel: { radius: .177, grip: .014, spokes: [-6, 186, 270], hub: .041, metal: true },
  clocks: { revs: [.392, .86, -.386, .051], speed: [.276, .86, -.386, .051], ink: '#ffecc5', ground: '#131313',
    needle: '#fa5c27', trip: 'drums', gauges: ['fuel', 'water', 'oil', 'amps'] },
  mirror: [.059, 1.234, -.379], roof: [.011, 1.317, -.251], width: .191, pull: true, card: [.742, .838], outlets: .37,
  board(c) {
    c.shelf([[-.727, .843, -.519], [-.21, .84, -.495], [-.065, .84, -.484],
      [-.026, .915, -.484], [.686, .915, -.484], [.733, .838, -.49]], .545, 'pad', 'side', .014);
    c.pad([.335, .86, -.449], [.712, .142, .091], 'fascia', .018, true);
    c.clock('rpm', 0); c.clock('speed', 0);
  },
  details(c) {
    const { d, p } = c;
    c.pad([.326, .921, -.466], [.729, .015, .14], 0, .004);
    for (const [i, x] of [.016, .091, .57, .644].entries()) c.dial([x, .864, -.389], .03, [768, i * 256, 256], 0);
    c.trip([-.1, .836, -.42], .118, 'side');
    for (let i = 0; i < 4; i++) c.knob([.028 + i * .046, .797, -.361], .012, i === 2 ? 1 : 0);
    // A whistle on the chaperone's lanyard.
    const name = 'wobble_whistle', knot = plus(d.mirror, [-.051, -.021, 0]), at = plus(knot, [.012, -.075, .005]);
    p.node(name, knot);
    for (const s of sides) p.tube(name, 'harness', plus(knot, [s * .017, 0, 0]), plus(at, Y, .014), .0018, 5);
    const axis: V = [.35, 0, 1];
    p.lathe(name, 'interior', at, axis, [[-.012, .001], [-.012, .018], [.012, .018], [.012, .001]], 18, dye(3));
    p.lathe(name, 'interior', at, axis, [[.012, .013], [.014, .012], [.014, .001]], 16, dye(2));
    p.box(name, 'interior', plus(at, [.024, .006, -.005]), [.042, .012, .021], .002, dye(3));
    p.box(name, 'interior', plus(at, [.045, .006, -.005]), [.002, .007, .015], 0, dye(0));
    p.box(name, 'interior', plus(at, [.018, .008, .006]), [.008, .008, .002], 0, dye(0));
  },
};

/** How far down the corners the points lie, from the top to the sill. The side and the two ends share them, so the corners close. */
const drops = (p: Press) => p.lod === 2 ? [0, .03, .11, .39, 1] : [0, .009, .023, .046, .067, .078, .091, .126, .24, .385, .444, .484, 1];
const fall = (z: number, d: number, h = base) => {
  const y = waist(z), t = y - h;
  return d === 1 ? h : y - (d <= .046 ? d : .046 + (d - .046) * (t - .046) / .60);
};

function sidesOf(p: Press, s: number) {
  const out = mul(X, s), uv = side(s), doorName = 'door_F' + tag(s), n = p.count(28, 16, 10);
  const point = (z: number, d: number, h = base) => flank(s, z, fall(z, d, h));
  const sheet = (name: string, z0: number, z1: number, centre?: number) => {
    const rows: number[][] = [], at = (z: number, h = base) => rows.push([z, h]);
    if (centre === undefined) steps(p.count(9, 5, 3), z0, z1).forEach(z => at(z));
    else {
      steps(p.count(4, 2, 1), z0, centre - .377).forEach(z => at(z));
      for (const a of steps(n, 0, PI)) at(centre - .377 * cos(a), .3 + .377 * sin(a));
      steps(p.count(5, 3, 2), centre + .377, z1).forEach(z => at(z));
    }
    p.skin(name, paint, rows.map((_, i) => i), drops(p), (i, d) => {
      const [z, h] = rows[i];
      return point(z, d, h);
    }, out, uv);
    if (centre === undefined) return;
    // An arch has straight legs below the axle line, and a rolled lip that turns into the wheel well.
    const angles = [-1, ...steps(n, 0, PI), PI + 1];
    const curve = (a: number, r: number, x: number): V => {
      const b = Math.min(PI, max(0, a)), z = centre - r * cos(b), y = a === b ? .3 + r * sin(a) : base;
      const edge = flank(s, z, y)[0] * s;
      const flare = a === b ? .874 : .764;
      return [s * (x < 0 ? -x : edge + (flare - edge) * x), y, z];
    };
    const rings = p.lod === 2 ? [[.377, 1], [.41, .94], [.459, 0]] :
      [[.374, .91], [.377, 1], [.397, 1], [.41, .91], [.433, .4], [.45, .09], [.46, 0]];
    p.skin(body, paint, angles, rings.map((_, i) => i), (a, j) => curve(a, rings[j][0], rings[j][1]), out, uv);
    p.skin('underbody', 'underbody', angles, [0, 1], (a, j) => curve(a, .374, j ? .94 : -.49),
      a => [s * .1, -sin(Math.min(PI, max(0, a))), cos(Math.min(PI, max(0, a)))], undefined, .52);
    if (!p.lod) for (const a of steps(6, .07, PI - .07)) {
      const pos = curve(a, .391, 1); p.tube(body, dark, pos, plus(pos, out, .004), .0055, 6, true);
    }
  };
  sheet(body, front, door - .003, -axle); sheet(doorName, door + .003, pillar - .003); sheet(body, pillar + .003, rear, axle);
  for (const z of [door, pillar]) {
    p.skin(body, black, [z - .0035, z + .0035], drops(p),
      (q, d) => plus(point(q, d), out, -.0015), out);
  }
  p.box(body, black, [s * .72, .207, 0], [.082, .057, 1.53], p.lod ? 0 : .013);
  p.box(doorName, black, [s * .782, .717, .305], [.025, .049, .175], p.lod ? 0 : .01);
  p.box(doorName, chrome, [s * .801, .725, .305], [.023, .021, .155], p.lod ? 0 : .007);
  const mirror = 'mirror_' + tag(s);
  p.node(mirror, [s * .755, .825, -.53]);
  p.tube(mirror, black, [s * .755, .825, -.53], [s * .862, .902, -.559], .019);
  p.box(mirror, black, [s * .879, .922, -.558], [.172, .104, .083], .03);
  if (!p.lod) {
    p.box(mirror, chrome, [s * .879, .923, -.568], [.174, .106, .067], .031);
    p.lathe(doorName, chrome, [s * .803, .692, .348], out, [[-.023, .014], [.005, .013], [.006, .001]], 12);
    p.box(doorName, black, [s * .81, .692, .348], [.002, .013, .002]);
  }
  const face = (u: number, v: number): V => {
    const q = max(0, abs(u) - .051);
    return [s * .879 + u, .921 + v * (.017 + Math.sqrt(max(0, .019 ** 2 - q ** 2))), -.516];
  };
  p.skin(mirror, 'mirror', [-.07, -.066, -.061, -.051, .051, .061, .066, .07], [-1, 1], face, Z);
  if (!p.lod) {
    // The little ring on the rear quarter is the fuel filler.
    if (s > 0) {
      const at: V = [.751, .705, 1.607];
      p.lathe(body, black, at, out, [[-.009, .053], [.017, .052], [.019, .04]], 20);
      p.lathe(body, chrome, at, out, [[.019, .045], [.022, .044], [.022, .005]], 20);
      p.tube(body, dark, [.777, .706, 1.581], [.777, .706, 1.631], .006, 8, true);
    }
    // A folded seam along the sill.
    p.box(body, chrome, [s * .757, .216, .001], [.01, .009, 1.474]);
  }
}

function lids(p: Press, f: number) {
  const lid = f < 0 ? 'bonnet' : 'bootlid', edge = f < 0 ? front : rear, back = f < 0 ? -.752 : 1.404;
  const at = (u: number, z: number): V => {
    const w = width(z) - .023, hump = f < 0 ? .012 * max(0, 1 - (u / .53) ** 10) * max(0, 1 - ((z + 1.31) / .56) ** 6) : 0;
    return [u * w, waist(z) + .035 * (1 - u ** 4) + hump, z];
  };
  const across = steps(p.count(18, 10, 6), -.836, .836), along = steps(p.count(11, 5, 3), edge, back);
  p.skin(lid, paint, across, along, at, Y, top);
  for (const s of sides) {
    // Two rows of pressed slots take fresh air into the heater at the foot of the windscreen.
    if (f < 0 && !p.lod) for (const z of steps(5, -.926, -.791)) {
      const row = steps(5, .238, .604), slot = (u: number, t: number) =>
        plus(at(s * u, z + .017 * t), Y, .002 + .009 * t * (1 - ((u - .421) / .183) ** 6));
      p.skin(lid, black, row, [0, 1], slot, Y);
      p.skin(lid, dark, row, [.81, 1], (u, t) => plus(slot(u, t), Y, .001), Y);
    }
    p.skin(body, paint, [.844 * s, .925 * s, .973 * s, s], along, at, Y, top);
    p.skin(body, black, [.836 * s, .844 * s], along, at, Y);
    p.skin(lid, black, [0, 1], along, (u, z) => plus(at(s * .836, z), Y, -.024 * u), mul(X, s));
  }
  p.skin(body, paint, steps(p.count(16, 8, 4), -1, 1), steps(3, back, f < 0 ? -.618 : 1.252), at, Y, top);
  const rim = [.844, .925, .973, 1], low = waist(edge) - base;
  p.skin(body, paint, [...rim.map(u => -u).reverse(), ...across, ...rim], drops(p).reverse(), (u, d) => {
    const a = at(u, edge), level = fall(edge, d), v = (level - base) / low, y = base + v * (a[1] - base);
    return [u * (width(edge) + shoulder(waist(edge) - level)), y, edge + f * .012 * (1 - u ** 4) * sin(v * PI) - (f > 0 ? valance(y) : 0)];
  }, mul(Z, f), end(f));
  p.box(body, 'underbody', [0, .61, (edge + back) / 2], [1.385, .294, abs(edge - back) - .055], 0, undefined, undefined, .52);
  if (f > 0) {
    p.node('wing', [0, .887, 2.017]);
    p.box('wing', black, [0, .905, 2.015], [1.462, .072, .128], p.lod ? 0 : .024, undefined, [X, [0, .97, -.24], [0, .24, .97]]);
    for (const s of sides) p.box('wing', black, [s * .624, .877, 2.007], [.17, .059, .082]);
  }
}

function greenhouse(p: Press) {
  const n = p.count(16, 8, 4), m = p.count(8, 4, 2);
  const a = (t: number) => -.677 + .426 * t, c = (t: number) => 1.38 - .587 * t;
  const h = (t: number, z: number) => .854 + .465 * t + .009 * z;
  const w = (t: number) => .744 - .13 * t - .011 * t ** 2;
  const glass = 'glass';
  for (const f of sides) {
    const edge = f < 0 ? a : c, normal: V = [0, .92, f];
    const screen = (u: number, t: number): V => {
      const z = edge(t) + f * (.067 - .027 * t) * (1 - u ** 2);
      return [u * w(t), h(t, z) + .024 * (1 - u ** 2), z];
    };
    p.skin(glass, glass, steps(n, -.94, .94), steps(m, .045, .958), screen, normal);
    for (const s of sides) {
      p.skin(body, paint, steps(2, s * .96, s), m, screen, normal, side(s));
      surround(p, cabin, body, black, [s * .938, s * .96], m, screen, normal);
    }
    for (const t of [0, 1]) {
      surround(p, cabin, body, black, steps(n, -.96, .96), t ? [.958, .985] : [.019, .045], screen, normal);
      p.skin(body, paint, steps(n, -1, 1), t ? [.985, 1] : [-.035, .019], screen, normal, top);
    }
  }
  const roof = (u: number, v: number): V => {
    const z = a(1) + (c(1) - a(1)) * v + (.08 * v - .04) * (1 - u * u);
    return [u * (w(1) + .009 * sin(PI * v)), h(1, z) + .024 * (1 - u * u) + .047 * (1 - u ** 6) * (1 - (v * 2 - 1) ** 6) + .004 * sin(PI * v), z];
  };
  p.skin(body, paint, steps(n, -1, 1), steps(p.count(12, 6, 4)), roof, Y, top);
  lining(p, cabin, steps(6, -1, 1), (u, v) => plus(roof(u, v), [-.009 * u * sin(PI * v), -.018, 0]));
  // The painted ledge runs well under the screen. Finish it from the seal to the driver.
  scuttle(p, cabin, 12, (u, v) => mix([u * .741, .85 + .027 * (1 - u ** 4), -.678 - .066 * (1 - u * u)],
    [u * .732, .836, -.56], v));
  for (const s of sides) {
    const out = mul(X, s), D = 'door_F' + tag(s);
    const at = (z: number, t: number): V => [s * w(t), h(t, z), z];
    const strip = (name: string, material: string, l: (t: number) => number, r: (t: number) => number, y0 = 0, y1 = 1) =>
      surround(p, cabin, name, material, material === glass ? m : 2, steps(m, y0, y1), (u, t) => at((1 - u) * l(t) + u * r(t), t), out, side(s));
    const mid = (t: number) => pillar - .068 * t, end = (t: number) => c(t) - .324 + .066 * t;
    strip(body, paint, a, t => a(t) + .055);
    strip(D, black, t => a(t) + .055, t => a(t) + .079);
    strip(D, black, t => mid(t) - .034, mid);
    strip(body, paint, mid, t => mid(t) + .068);
    strip(body, black, t => mid(t) + .068, t => mid(t) + .092);
    strip(body, black, end, t => end(t) + .021);
    strip(body, paint, t => end(t) + .021, c);
    for (const [name, left, right] of [[D, (t: number) => a(t) + .079, (t: number) => mid(t) - .034], [body, (t: number) => mid(t) + .092, end]] as const) {
      strip(name, black, left, right, 0, .043); strip(glass, glass, left, right, .043, .949); strip(name, black, left, right, .949, 1);
    }
    p.skin(body, paint, steps(n, a(0), c(0)), [0, 1], (z, u) => mix(flank(s, z, waist(z)), at(z, 0), u), out, side(s));
    p.tube(body, chrome, at(a(0), .013), at(c(0), .013), .008);
    p.tube(body, chrome, at(a(1), .993), at(c(1), .993), .009);
    if (!p.lod) {
      const join = (t: number) => at(end(t) + .012, t);
      p.tube(body, chrome, join(.018), join(.98), .005);
      p.tube(D, black, at(-.421, .021), at(-.19, .964), .01);
      p.tube(D, chrome, at(-.421, .024), at(-.19, .962), .006);
    }
  }
}

function faces(p: Press) {
  const fine = !p.lod, radius = fine ? .015 : 0;
  for (const f of sides) {
    const name = f < 0 ? 'bumper_F' : 'bumper_R', z = f < 0 ? front : rear;
    p.node(name, [0, .406, z]);
    p.box(name, black, [0, .406, z + .036 * f], [1.548, .111, .103], .029);
    p.box(name, chrome, [0, .43, z + .085 * f], [1.48, .023, .012], radius);
    for (const s of sides) p.box(name, black, [s * .741, .405, z - f * .078], [.071, .11, .245], .024);
  }
  p.box(body, black, [0, .63, -1.905], [1.435, .278, .047], .021);
  p.skin(body, 'mesh', 1, 1, (u, v) => [.852 * (u - .5), .513 + .234 * v, -1.932], mul(Z, -1), ([x, y]) => [x * 6, -y * 8]);
  if (!p.lod) for (const x of [-.394, -.227, -.061, .061, .227, .394])
    p.box(body, dark, [x, .626, -1.941], [.009, .219, .014]);
  for (const y of steps(p.count(8, 5, 2), .53, .727)) p.box(body, dark, [0, y, -1.95], [.851, .009, .026]);
  for (const y of [.505, .753]) p.box(body, chrome, [0, y, -1.933], [1.382, .011, .024]);
  p.box(body, black, [0, .63, -1.959], [.069, .236, .019]);
  p.box(body, black, [0, .284, -1.91], [.95, .115, .018], radius);
  for (const s of sides) {
    p.skin(body, 'mesh', 1, 1, (u, v) => [s * (.253 + .21 * u), .236 + .09 * v, -1.92], mul(Z, -1), ([x, y]) => [x * 6, -y * 8]);
    if (!p.lod) for (const y of [.385, .439])
      p.lathe('bumper_F', chrome, [s * .512, y, -1.982], mul(Z, -1), [[-.004, .008], [.005, .008], [.007, .001]], 6);
  }
  p.skin(body, paint, steps(p.count(14, 8, 4), -1, 1), [0, .16, .7, 1], (u, v) => {
    const k = .74 * u, y = .24 - .044 * v;
    return [k, y, -1.894 - .035 * v + .015 * u ** 6];
  }, [0, .9, -1], end(-1));
  // The bird on the dealer's wall, on a small square of enamel between the two grilles.
  p.box(body, chrome, [0, .636, -1.972], [.119, .119, .016], .007);
  p.skin(body, 'plate', 1, 1, (u, v) => [.106 * (.5 - u), .636 + .106 * (.5 - v), -1.981], mul(Z, -1),
    (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
  for (const s of sides) p.tube(body, chrome, [s * .058, .64, -1.974], [s * .16, .65, -1.974], .0055);
  for (const f of sides) {
    const z = f < 0 ? -1.93 : 2.111, y = f < 0 ? .297 : .6;
    p.skin(body, 'plate', 1, 1, (u, v) => [f * .478 * (u - .5), y + .102 * (.5 - v), z], mul(Z, f),
      (_, u, v) => [(10 + 456 * u) / 1024, ((f < 0 ? 394 : 519) + v * 100) / 1024]);
  }
  for (const s of sides) {
    const lamp = (pod: boolean, x: number, y: number, z: number, r: number) => {
      const name = pod ? 'lamp_pod' : 'lamps', at: V = [s * x, y, z], axis = mul(Z, -1), n = p.count(32, 16, 10);
      p.lathe(name, black, at, axis, [[-.084, r * .52], [-.042, r * 1.05], [0, r * 1.08]], n);
      p.lathe(name, chrome, at, axis, [[-.01, r * 1.05], [.003, r * 1.065], [.012, r], [.01, r * .9], [0, r * .888]], n);
      reflector(p, name, plus(at, axis, .008), axis, r * .9, pod ? 'lamp_drive' : 'lamp_head', pod ? name : 'lamps_glass');
      if (!p.lod) for (const j of [-2, -1, 1, 2]) {
        const w = j * .29, a = r * Math.sqrt(.69 - w * w);
        p.tube(name, 'lamp_glass', plus(at, [r * w, -a, -.018]), plus(at, [r * w, a, -.018]), .002, 4);
      }
    };
    lamp(false, .563, .631, -1.951, .113);
    lamp(true, .111, .689, -2.034, .096); lamp(true, .327, .625, -2.025, .094);
    p.tube('lamp_pod', black, [s * .29, .464, -1.958], [s * .29, .616, -1.995], .017);
    if (s > 0) p.box('lamp_pod', black, [0, .615, -1.969], [.697, .036, .059]);
    p.box('lamps', 'lamp_indicator', [s * .593, .3, -1.912], [.164, .056, .032], radius);
    p.box('lamps', black, [s * .535, .632, 2.078], [.4, .193, .055], .022);
    for (const [x, y, w, h, mat] of [[.63, .649, .169, .131, 'lamp_brake'], [.444, .611, .185, .106, 'lamp_tail'], [.444, .696, .185, .047, 'lamp_indicator'], [.628, .562, .16, .03, 'lamp_reverse']] as const) {
      p.box('lamps', mat, [s * x, y, 2.108], [w, h, .028], radius);
      if (!p.lod) p.skin('lamps', 'lamp_glass', steps(18, -.452, .452), [-.397, 0, .397], (u, v) =>
        [s * (x + u * w), y + v * h, 2.126 + .002 * cos(20 * PI * u) - .012 * v * v], Z);
    }
    p.box('lamps', black, [s * .729, .632, 2.016], [.056, .192, .178], .016);
    p.box('lamps', 'lamp_indicator', [s * .754, .694, 2.012], [.028, .046, .145], radius);
    p.box('lamps', 'lamp_tail', [s * .754, .609, 2.012], [.028, .108, .145], radius);
    if (!p.lod) {
      p.box('lamps', black, [s * .594, .298, -1.904], [.182, .068, .026], .009);
      p.tube('lamps', chrome, [s * .608, .334, -1.919], [s * .664, .334, -1.919], .003);
      for (const z of [1.965, 2.059]) p.tube('lamps', dark, [s * .768, .645, z], [s * .771, .645, z], .005, 6, true);
    }
  }
  // The shut line follows the bottom of the boot lid. Two screw-on enamel plates flank its lock.
  for (const s of sides) {
    p.tube(body, black, [s * .562, .84, 2.065], [s * .562, .745, 2.07], .0035);
    p.tube(body, black, [s * .562, .745, 2.07], [0, .743, 2.072], .0035);
    const x = s * .399, w = s < 0 ? .252 : .159;
    p.box(body, chrome, [x, .79, 2.075], [w + .009, .046, .021], .005);
    p.skin(body, 'plate', 1, 1, (u, v) => [x + w * (u - .5), .79 + .037 * (.5 - v), 2.087], Z,
      badgeUV(s < 0 ? 0 : 1));
    if (!p.lod) {
      p.box(body, black, [s * .278, .615, 2.08], [.037, .106, .055], .009);
      for (const x of [.363, .513, .555, .697]) p.tube('lamps', chrome, [s * x, .644, 2.121], [s * x, .644, 2.125], .0045, 6, true);
      for (const z of [1.977, 2.017, 2.057]) p.box('lamps', 'lamp_glass', [s * .77, .61, z], [.003, .094, .009]);
    }
  }
  p.box(body, chrome, [0, .702, 2.086], [.239, .026, .047], radius);
  p.tube(body, black, [0, .753, 2.068], [0, .753, 2.095], .016, 10, true);
  p.box(body, black, [0, .6, 2.089], [.511, .138, .037], radius);
  if (!p.lod) {
    for (const s of sides) {
      for (const y of [.25, .28, .31]) p.box(body, chrome, [s * .357, y, -1.921], [.212, .004, .009]);
      const x = s * .405;
      p.tube(body, 'caliper', [x, .174, -1.968], [x, .243, -1.968], .01);
      p.tube(body, 'caliper', [x, .241, -1.968], [x, .25, -1.887], .01);
      p.tube(body, 'caliper', [x, .173, -1.968], [x, .177, -1.887], .01);
    }
    p.box('underbody', dark, [-.496, .207, 1.745], [.185, .112, .355], .051);
  }
  p.box(body, black, [0, .325, 2.065], [1.258, .012, .009]);
  p.tube('underbody', dark, [-.5, .205, 1.962], [-.5, .205, 2.03], .071, 16, true);
  p.tube('underbody', chrome, [-.5, .205, 2.117], [-.5, .205, 2.145], .044, 16);
  p.tube('underbody', dark, [.445, .274, 1.944], [.445, .274, 2.084], .019, 8, true);
  const loop = steps(p.count(12, 8, 6), 0, 2 * PI).map((a): V => [.445 + .042 * cos(a), .233 + .042 * sin(a), 2.078]);
  p.run('underbody', 'caliper', .009, loop, 6);
  p.tube('underbody', chrome, [-.5, .205, 1.706], [-.5, .205, 2.145], .039, 16);
  p.tube('underbody', black, [-.5, .205, 2.142], [-.5, .205, 2.146], .034, 16, true);
}

function finish(p: Press) {
  for (const s of sides) {
    const name = 'wiper_' + tag(s);
    const pt = (x: number, h: number): V => [x, .884 + h - .024 * (x / .735) ** 2, -.754 + .065 * (x / .735) ** 2 + h * .906];
    const x = s < 0 ? .004 : .61, foot = pt(x, 0);
    p.node(name, foot); p.tube(name, black, plus(foot, Y, -.023), plus(foot, Y, .011), .015, 10, true);
    p.tube(name, dark, foot, pt(x - .362, .04), .006); p.tube(name, black, pt(x - .18, .03), pt(x - .535, .047), .006);
    if (p.lod === 2) continue;
    const pin: V = [s * .492, .827, -1.724];
    p.tube('pins', chrome, plus(pin, Y, -.022), plus(pin, Y, .001), .025, 12, true);
    p.tube('pins', dark, pin, plus(pin, Y, .014), .006, 6, true);
    p.tube('pins', chrome, plus(pin, [-.02, .007, 0]), plus(pin, [.02, .007, 0]), .0035);
    if (p.lod) continue;
    p.tube('door_F' + tag(s), chrome, [s * .779, .664, .35], [s * .795, .664, .35], .014, 12, true);
    p.box('door_F' + tag(s), black, [s * .795, .664, .35], [.004, .014, .003]);
    for (const y of [.573, .607, .641, .675]) p.box('lamps', 'lamp_glass', [s * .54, y, 2.124], [.357, .009, .006], .002);
    if (s > 0) for (const z of [-.52, -.27, 0, .31, .575]) p.box('underbody', dark, [0, .176, z], [1.272, .035, .057]);
  }
}

// One closed hull for reflections. The middle of the floor stays up between the tyres.
function shadow() {
  const p = new Press(2), z = [-1.967, -1.5, -1.405, -1.294, -axle, -1.055, -.915, -.723, -.26, .247, .775, .905, 1.053, axle, 1.34, 1.49, 2.11];
  const ring = (x: number, d: number, a: number): V => {
    const r = abs(abs(d) - axle), tyre = Math.min(.19, .3 - Math.sqrt(max(0, .09 - r * r)));
    const w = .737 + .118 * Math.min(1, max(0, (.444 - r) * 9));
    const cabin = Math.min(1, max(0, Math.min((d + .723) / .463, (1.39 - d) / .615)));
    const low: V = [x * w, abs(x) < .75 ? .177 : tyre, d], turn: V = [x * (w + .012), .565, d];
    const high: V = [x * (.731 - cabin * .121), waist(d) + .506 * cabin + .03 * (1 - x * x), d];
    return a === 0 ? low : a === 1 ? turn : high;
  };
  const span = [-1, -.81, -.7, 0, .7, .81, 1], rows = [0, 1, 2];
  for (const s of sides) {
    p.skin(body, paint, z, rows, (d, a) => ring(s, d, a), mul(X, s));
    p.skin(body, paint, span, z, (x, d) => ring(x, d, 1 + s), mul(Y, s));
    p.skin(body, paint, span, rows, (x, a) => ring(x, s < 0 ? z[0] : z[z.length - 1], a), mul(Z, s));
  }
  p.write(dir + 'car_proxy.glb');
}

mkdirSync(dir + 'tex', { recursive: true });
for (const lod of [0, 1, 2]) {
  const p = new Press(lod), suffix = lod ? '_lod' + lod : '';
  for (const s of sides) { sidesOf(p, s); lids(p, s); }
  greenhouse(p); faces(p); finish(p);
  const wheels = { spokes: 8, dish: .023, vane: .036 };
  const { track, radius, tyre } = CAR_SPEC.chaperone;
  running(p, axle, track / 2, radius, tyre, wheels.spokes, 0, wheels);
  wheelTrim(p, CAR_SPEC.chaperone, wheels);
  await cockpit(p, suffix, 0, cabin);
  p.write(dir + 'car' + suffix + '.glb');
}
shadow();
const json = { eye: [.335, 1.075, .13], lamps: { head: sides.map(s => [s * .563, .631, -1.951]), drive: sides.flatMap(s => [[s * .111, .689, -2.034], [s * .327, .625, -2.025]]) }, exhaust: [[-.5, .205, 2.145]], brake: sides.map(s => [s * .63, .649, 2.11]) };
await Bun.write(dir + 'car.json', JSON.stringify(json, null, 1));
const pictures = Bun.spawnSync(['python3', 'art/range/paint.py', JSON.stringify({ id: 'chaperone', cabin }), ...clay ? ['--clay'] : []], { stderr: 'inherit' });
if (pictures.exitCode) throw new Error('paint');
