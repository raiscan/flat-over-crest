/** The Parlour Couch Potato. Metres, right, up, back. Run from the root with bun art/range/potato.ts. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { crew, crewMaterials } from './crew.ts';
import { BULB as head, KERNELS, STANDARD as lamp, TEAR as tear } from '../../src/shared/potato.ts';
import { CAR_SPEC } from '../../src/contracts.ts';
import { Press, type V, type UV, X, Y, Z, plus, mul, steps } from './press.ts';
import { rail, front } from './open.ts';
import { sides, tag, body, paint, black, chrome, dark } from './touring.ts';

const { sin, cos, PI, abs, sign } = Math, tau = 2 * PI, spec = CAR_SPEC.potato;
const brass = 'brass', wood = 'walnut', gold = 'braid', ivory = 'china', red = 'enamel', ginger = 'ginger';
const brake: V = [.789, .571, .584];
const hub: V = [.52, 1.10, -.44], face: V = [0, .445, .896], up: V = [0, .896, -.445];
const panel: UV = ([x, y]) => [.5 + x * .43, .031 + (1.32 - y) * .417];
const seat: UV = ([x, , z]) => [.5 + x * .43, .49 + (z + .42) * .153];
const side = (s: number): UV => ([, y, z]) => [.25 * (2 + s) - s * (z - .07) * .407, .663 + (1.255 - y) * .346];
const shade: UV = ([x, y, z]) => [.5 + .43 * x, .437 + .032 * (y - .72) + .026 * z];
const veneer: UV = ([x, y, z]) => [1.9 * x + 1.24 * z, y * 3.4 - z * .65];
const coat: UV = ([x, y, z]) => [x * 4.1 + .94 * z, y * 6.4 - z * 3.35];
const pow = (x: number, k: number) => sign(x) * abs(x) ** k;
const turn = (a: number): V => [cos(a), 0, sin(a)];

// A cushion has a broad flat middle and a round edge. Keep the normal continuous even under the piping.
function plump(p: Press, name: string, m: string, at: V, r: V, n: number, k = 1, uv?: UV, tilt = 0) {
  const point = (u: number, v: number, normal = false): V => {
    const b = normal ? 2 - k : k, scale = (i: number) => normal ? 1 / r[i] : r[i];
    const x = scale(0) * pow(cos(u) * cos(v), b), y = scale(1) * pow(sin(v), b), z = scale(2) * pow(sin(u) * cos(v), b);
    const q: V = [x, y * cos(tilt) - z * sin(tilt), z * cos(tilt) + y * sin(tilt)];
    return normal ? q : plus(at, q);
  };
  p.skin(name, m, steps(n, 0, tau), steps(Math.max(3, Math.ceil(n / 2)), -1.570796, 1.570796), point, (u, v) => point(u, v, true), uv, 1, true);
}

function sofa(p: Press) {
  const fine = !p.lod, near = p.lod < 2;
  p.box(body, paint, [0, .438, .061], [2.025, .182, .924], near ? .045 : 0, shade);
  p.box(body, wood, [0, .351, .061], [2.03, .046, .92], near ? .012 : 0, veneer);
  // Split the face of the roll into diamonds. Each button pulls the fabric back along four seams.
  const top = (x: number) => 1.278 - .085 * x * x, back = (y: number) => .206 + .165 * (y - .65);
  const at = (u: number, v: number): V => {
    const x = 1.938 * (u - .5), y = .514 + v * (top(x) - .514);
    const a = (u * 9 + v * 2.5) * PI, b = (u * 9 - v * 2.5) * PI;
    const tuft = near ? (.015 * (cos(a) ** 8 + cos(b) ** 8) + .022 * (cos(a) * cos(b)) ** 4) * Math.min(1, 10 * (1 - v), 18 * u, 18 * (1 - u)) : 0;
    return [x, y, back(y) + tuft - .042 * sin(PI * v)];
  };
  p.skin(body, paint, p.count(72, 36, 10), p.count(20, 10, 3), at, front, ([x, y]) => [.5 - .43 * x, .479 - .095 * (y - .5)]);
  p.skin(body, paint, p.count(18, 10, 6), [.0, .28, .6, .97, 1], (u, v) => {
    const x = (u - .5) * 1.938;
    return [x, .43 + v * (top(x) - .43), .541 + .017 * sin(v * PI)];
  }, Z, panel);
  const lip = (u: number, a: number): V => { const x = (u - .5) * 1.938; return [x, top(x) + .065 * sin(a), back(top(x)) + (.541 - back(top(x))) * (.5 - .5 * cos(a))]; };
  p.skin(body, paint, p.count(36, 18, 8), steps(p.count(8, 5, 3), 0, PI), lip, (_, a) => [0, 2 * sin(a), -cos(a)], shade);
  for (const s of sides) {
    const end = s > 0 ? 1 : 0;
    p.skin(body, paint, 1, p.count(9, 5, 2), (u, v) => [s * .969, at(end,v)[1], at(end,v)[2] * (1 - u) + (.541 + .017 * sin(v * PI)) * u], mul(X, s), shade);
    p.skin(body, paint, steps(p.count(8, 5, 3), 0, PI), 1, (a, v) => [s * .969, top(.969) + .065 * sin(a) * v, lip(end, a)[2]], mul(X, s), shade);
    if (near) {
      rail(p, body, gold, .008, steps(p.count(20, 9, 4), .5, end).map(u => lip(u, 2.73)));
      rail(p, body, gold, .007, steps(p.count(20, 9, 4), .5, end).map(u => lip(u, .39)));
      rail(p, body, gold, .008, steps(8, 0, PI).map(a => lip(end, a)));
      const welt = (y: number): V => [s * .943, y, .543 + .017 * sin((y - .43) / .77 * PI)];
      rail(p, body, gold, .006, steps(8, .48, 1.184).map(welt));
      if (fine) for (const y of steps(10, .51, 1.157)) {
        p.lathe(body, brass, plus(welt(y), X, -.029 * s), Z, [[-.004, .009], [.006, .008], [.009, .001]], 6);
      }
    }
  }
  if (fine) for (let j = 1; j < 5; j++) for (let i = j % 2; i <= 18; i += 2) {
    const here = at(i / 18, j / 5);
    if (abs(here[0]) < .85) p.lathe(body, brass, here, front, [[-.006, .012], [.013, .017], [.017, .001]], 7);
  }
  for (const s of sides) {
    const x = .919 * s;
    p.box(body, paint, [x, .661, .045], [.198, .535, .902], near ? .074 : 0, side(s));
    const roll: V = [x, .905, -.401], n = p.count(28, 16, 8);
    p.lathe(body, paint, roll, Z, [[-.042, .002], [-.039, .079], [-.031, .11], [.0, .132], [.074, .134], [.802, .134], [.915, .12], [.931, .002]], n, ([, , z], u) => [.5 + z * .5, .418 + .059 * u]);
    if (near) {
      p.lathe(body, gold, roll, Z, [[-.04, .11], [-.034, .12], [-.028, .12]], n);
      if (fine) for (let i = 0; i < 13; i++) {
        const a = tau * i / 13;
        p.lathe(body, brass, plus(roll, [.092 * cos(a), .092 * sin(a), -.038]), front, [[0, .009], [.007, .006], [.009, .001]], 5);
      }
      p.lathe(body, brass, roll, front, [[.041, .026], [.048, .018], [.052, .001]], n / 2);
      // A rolled edge with studs and a second row of braid below the arm.
      for (const y of [.49, .773]) p.tube(body, gold, [1.016 * s, y, -.358], [1.016 * s, y, .448], .008);
      if (fine) for (const z of steps(17, -.326, .416)) {
        p.lathe(body, brass, [1.017 * s, .75, z], mul(X, s), [[0, .009], [.006, .008], [.009, .001]], 6);
      }
    }
  }
  for (let i = -1; i <= 1; i++) {
    const name = i < 0 ? 'left' : i > 0 ? 'right' : 'middle', x = .532 * i, centre: V = [x, .595, -.044];
    p.node(name, centre);
    plump(p, name, paint, centre, [.265, .105, .353], p.count(24, 12, 8), .38, seat);
    if (fine) for (const h of sides) {
      const cord = (a: number): V => [x + .257 * pow(cos(a), .375), .595 + .058 * h, -.044 + .344 * pow(sin(a), .375)];
      const seam = steps(24, 0, tau).map(cord);
      for (let i = 1; i < seam.length; i++) p.tube(name, gold, seam[i - 1], seam[i], .0041, 4);
    }
  }
  // The fringe hangs from two separate hems.
  for (const s of sides) {
    const name = s < 0 ? 'skirt' : 'hem', z = s * .465 + .061;
    p.node(name, [0, .415, z]);
    p.box(body, gold, [0, .418, z], [2.025, .028, .018]);
    const count = p.count(90, 48, 20);
    for (let i = 0; i < count; i++) {
      const x = (i + .5) * 2 / count - 1;
      p.skin(name, i % 3 ? gold : brass, 1, 1, (u, v) => [x + (u - .5) * (1.95 - .41 * v) / count, .415 - (.12 + .012 * cos(i * 1.51)) * v, z + s * (.011 + v * .016)], mul(Z, s));
    }
  }
}

function running(p: Press) {
  const axle = spec.wheelbase / 2, track = spec.track / 2, n = p.count(32, 14, 8);
  for (const s of sides) {
    const x = s * .622;
    p.tube(body, dark, [x, .23, -.8], [x, .23, .88], .032);
    for (const f of sides) {
      const z = axle * f, centre: V = [s * track, spec.radius, z], axis = mul(X, s);
      const name = 'wheel_' + (f < 0 ? 'F' : 'R') + tag(s);
      p.node(name, centre);
      const tyre = p.lod ? [[-.08, .099], [-.09, .17], [-.066, .2], [.066, .2], [.09, .17], [.08, .099]] :
        [[-.076, .098], [-.091, .12], [-.094, .157], [-.088, .181], [-.067, .195], [0, .2], [.067, .195], [.088, .181], [.094, .157], [.091, .12], [.076, .098]];
      p.lathe(name, 'tyre', centre, axis, tyre, n, (_, u, v) => [u, v / (tyre.length - 1)]);
      if (!p.lod) for (let i = 0; i < n; i++) {
        // Two staggered rows of raised blocks. The rubber underneath closes each block.
        for (const d of sides) {
          const a = (i + .18 * d) * tau / n, r: V = [0, cos(a), sin(a)], tangent: V = [0, -sin(a), cos(a)];
          p.skin(name, 'tyre', 1, [-1, -.85, .85, 1], (u, v) => {
            const tread = plus(plus(centre, axis, (.007 + .06 * u) * d), r, abs(v) < 1 ? .204 - .005 * u : .194);
            return plus(tread, tangent, .012 * v - .006 * u);
          }, r, () => [.51, .51]);
        }
      }
      p.lathe(name, 'rim', centre, axis, p.lod ? [[-.081, .001], [-.083, .1], [.092, .1], [.089, .001]] : [[-.081, .001], [-.083, .1], [.09, .1], [.093, .084], [.06, .075], [.07, .001]], n);
      p.lathe(name, brass, centre, axis, [[.089, .04], [.089, .036], [.101, .001]], n / 2);
      if (!p.lod) {
        p.lathe(name, brass, centre, axis, [[.092, .098], [.096, .096], [.096, .089], [.091, .086]], n);
        p.lathe(name, dark, centre, axis, [[.098, .017], [.107, .017], [.107, .001]], 6);
        for (let i = 0; i < 6; i++) {
          const hole = plus(centre, [0, .056 * sin(i * PI / 3), .056 * cos(i * PI / 3)]);
          p.lathe(name, black, hole, axis, [[.068, .013], [.072, .001]], 8);
          p.lathe(name, brass, hole, axis, [[.071, .007], [.079, .007], [.08, .001]], 6);
        }
      }
      const foot: V = [s * .817, .223, f * .309 + .056];
      p.lathe(body, wood, foot, Y, p.lod ? [[0, .052], [.082, .045], [.155, .081]] : [[0, .054], [.025, .059], [.042, .04], [.08, .046], [.1, .071], [.155, .081]], p.count(12, 8, 5), veneer);
      if (!p.lod) p.tube(body, brass, plus(foot, Y, .013), plus(foot, Y, .03), .061);
      p.tube(body, dark, plus(foot, X, -.236 * s), plus(foot, X, .039 * s), .029);
    }
    p.tube(body, dark, [-track, .203, s * axle], [track, .203, s * axle], .028);
  }
  p.tube(body, dark, [-.74, .204, -.79], [.74, .204, -.79], .028, 10, true);
  p.tube(body, dark, [0, .234, -.763], [0, .39, -.413], .024);
  if (p.lod < 2) for (const s of sides) {
    // A short spring either end of the steering rack, under the footboards.
    const a: V = [.519 * s, .198, -.787], b: V = [.671 * s, .349, -.39];
    p.tube(body, brass, a, b, .016);
    rail(p, body, red, .007, steps(p.lod ? 20 : 48).map(t =>
      [.519 * s + .152 * s * t + .033 * sin(tau * t * 6), .198 + .151 * t + .033 * cos(tau * t * 6), -.787 + t * .397]));
    p.tube(body, brass, plus(a, X, -.038), plus(a, X, .038), .037, 10, true);
    p.tube(body, dark, plus(a, X, -.042), plus(a, X, .042), .017, 6, true);
  }
  p.node('footrest', [0, .764, -.381]);
  for (const s of sides) {
    const x = .52 * s;
    p.box('footrest', wood, [x, .242, -.557], [.458, .042, .127], p.lod ? 0 : .014, veneer);
    if (!p.lod) p.tube('footrest', brass, [x - .229, .262, -.615], [x + .229, .262, -.615], .011);
    if (!p.lod) p.tube('footrest', brass, [x - .229, .262, -.50], [x + .229, .262, -.50], .011);
    const pivot: V = [.294 * s, .764, -.381];
    p.tube('footrest', dark, pivot, [pivot[0], .262, -.557], .018);
    if (!p.lod) p.tube('footrest', brass, plus(pivot, X, -.031), plus(pivot, X, .031), .028, 8, true);
    p.tube(body, dark, [.294 * s, .409, -.375], pivot, .017);
  }
}


// A turned brass column with a silk shade. Each pleat reaches from a wire hoop to a scallop.
function standard(p: Press) {
  const name = 'standard', n = p.count(60, 30, 12);
  p.tube(body, dark, [-.616, .223, lamp[2]], [-1.115, .223, lamp[2]], .032);
  p.lathe(body, brass, lamp, Y, [[-.1, .106], [-.035, .11], [-.01, .066], [0, .035]], n / 2);
  p.node(name, lamp);
  p.lathe(name, brass, lamp, Y, [[-.02, .039], [.08, .033], [.09, .047], [.112, .035], [.168, .024], [1.19, .02], [1.28, .043], [1.322, .039], [1.38, .025], [1.66, .014]], p.count(14, 8, 5));
  const cone = (u: number, v: number, extra = 0): V => {
    const a = u * tau, scallop = .5 - .5 * cos(10 * a);
    const radius = .142 + .122 * v ** 1.78 + extra + (p.lod === 2 ? 0 : .005 * cos(30 * a));
    return plus(plus(lamp, Y, 1.645 - v * (.301 + .034 * scallop)), turn(a), radius);
  };
  // A lamp seen from behind is normally dark. Light the back of the silk like an instrument.
  for (const s of sides) p.skin(name, s < 0 ? 'lamp_head' : 'ping', steps(n / 2, s < 0 ? .5 : 0, s < 0 ? 1 : .5), p.count(5, 3, 2), cone,
    u => plus(turn(u * tau), Y, .34), (_, u, v) => [10 * u, .01 + v * .98]);
  p.lathe(name, 'lamp_head', lamp, Y, [[1.315, .005], [1.33, .06], [1.405, .084], [1.464, .01]], p.count(14, 8, 4), () => [.5, .15]);
  p.lathe(name, brass, lamp, Y, [[1.617, .15], [1.645, .15], [1.651, .139]], n / 2);
  plump(p, name, brass, plus(lamp, Y, 1.672), [.031, .042, .031], p.count(10, 6, 4));
  if (p.lod === 2) return;
  for (const y of [.17, .428, 1.148]) p.lathe(name, brass, lamp, Y,
    [[y, .021], [y + .012, .035], [y + .026, .035], [y + .038, .021]], p.count(16, 8, 4));
  // Pull-chain with a china acorn. All of it goes with the swaying shade.
  const chain = plus(lamp, [.131, 1.354, .06]);
  p.tube(name, brass, chain, plus(chain, Y, -.266), .0035, 5);
  if (!p.lod) for (let i = 0; i < 13; i++) plump(p, name, brass, plus(chain, Y, -.021 * i), [.007, .008, .007], 5);
  p.lathe(name, ivory, chain, Y, [[-.315, .002], [-.3, .019], [-.272, .02], [-.26, .008]], 10);
  p.skin(name, brass, n, [.945, 1.007], (u, v) => cone(u, v, .006), u => turn(u * tau), undefined, 1, true);
  for (let j = 0; j < 10; j++) {
    const u = j * .1;
    if (!p.lod) rail(p, name, gold, .004, steps(5).map(v => cone(u, v, .004)));
    const at = cone(u + .05, 1);
    p.lathe(name, gold, at, Y, [[-.088, .016], [-.041, .007], [-.028, .012], [-.012, .006], [.009, .005]], p.lod ? 4 : 6);
  }
  if (!p.lod) for (let i = 0; i < 70; i++) {
    const a = cone(i / 70, 1);
    p.tube(name, gold, a, plus(a, Y, -.048), .004, 3);
  }
}

function kitchen(p: Press) {
  const n = p.count(40, 18, 10), pan = 'pan';
  const elbow = plus(hub, face, -.366);
  rail(p, body, chrome, .025, [[.52, .207, -.79], elbow, hub]);
  p.lathe(body, brass, elbow, face, [[-.012, .038], [.061, .038], [.073, .024]], 8);
  p.node(pan, hub);
  if (p.lod === 2) {
    p.lathe(pan, black, hub, face, [[-.036, .001], [-.023, .132], [.02, .166], [0, .001]], n);
    p.lathe(pan, wood, hub, mul(up, -1), [[.135, .024], [.35, .024]], 5, veneer);
    return;
  }
  p.lathe(pan, black, hub, face, [[-.035, .002], [-.035, .111], [-.025, .137], [.013, .166], [.025, .167], [.026, .154], [-.012, .127], [-.019, .01]], n);
  p.lathe(pan, chrome, hub, face, [[.016, .169], [.026, .169], [.027, .154]], n);
  p.tube(pan, chrome, plus(plus(hub, up, -.149), face, -.012), plus(hub, up, -.205), .016);
  p.lathe(pan, wood, hub, mul(up, -1), [[.183, .021], [.197, .025], [.33, .026], [.352, .012], [.352, .001]], 9, veneer);
  // Breakfast is still in it.
  p.skin(pan, ivory, steps(n, 0, tau), [0, .84, 1], (a, v) => {
    const r = v * (.104 + .014 * cos(a * 3) - .009 * sin(5 * a) + .003 * cos(11 * a));
    return plus(plus(plus(hub, X, r * cos(a)), up, r * sin(a)), face, .002 - .013 * v ** 6);
  }, face);
  p.lathe(pan, ginger, plus(hub, X, .014), face, [[0, .048], [.021, .037], [.031, .001]], n / 2);
}


function motor(p: Press) {
  const name = 'motor', show = p.lod < 2, n = p.count(24, 10, 6);
  const spindle: V = [.052, .432, .785];
  p.node(name, spindle);
  p.tube(body, dark, [-.637, .237, .833], [.637, .237, .833], .034);
  p.box(body, dark, [.032, .264, .757], [.525, .042, .397]);
  p.box(name, dark, [.021, .397, .756], [.397, .247, .32], p.lod ? 0 : .041);
  // One finned barrel under a red petrol tank and a pull cord on a drum.
  p.lathe(name, dark, spindle, Y, [[.021, .135], [.226, .104]], n);
  if (show) for (let j = 0; j < 5; j++) {
    const a = .056 + .034 * j;
    p.lathe(name, chrome, spindle, Y, [[a, .103], [a, .15], [a + .011, .15], [a + .014, .103]], n / 2);
  }
  p.box(name, red, [.012, .698, .758], [.427, .145, .318], show ? .052 : 0);
  p.lathe(name, black, [-.075, .77, .734], Y, [[-.01, .043], [.027, .047], [.032, .001]], n);
  p.lathe(name, red, spindle, Z, [[.11, .15], [.15, .154], [.179, .131], [.193, .104], [.193, .001]], n);
  p.lathe(name, ivory, spindle, Z, [[.192, .05], [.2, .05], [.201, .001]], n / 2);
  if (show) {
    for (const a of steps(p.lod ? 8 : 18, 0, tau).slice(1)) {
      const r: V = [sin(a), cos(a), 0];
      p.box(name, black, plus(plus(spindle, r, .091), Z, .19), [.014, .066, .013], 0, undefined, [[cos(a), -sin(a), 0], r, Z]);
    }
    p.tube(name, brass, [-.047, .518, .923], [-.162, .63, .95], .012);
    p.tube(name, black, [-.209, .58, .95], [-.113, .68, .95], .022, 8, true);
  }
  // The final drive, two straight runs of chain over the axle and the little sprocket.
  p.tube(name, brass, spindle, [.322, .432, .785], .032);
  for (const small of [false, true]) {
    const at: V = small ? [.302, .432, .785] : [.302, .204, .656], r = small ? .067 : .107;
    p.lathe(name, brass, at, X, [[-.013, .025], [-.012, r], [.012, r], [.013, .025]], n);
    if (show) p.lathe(name, black, at, X, [[-.015, r], [.015, r]], n);
  }
  for (const s of sides) {
    const a: V = [.302, .204 + .051 * s, .656 - .094 * s], d: V = [0, .228 - .02 * s, .129 + .037 * s];
    p.tube(name, black, a, plus(a, d), .016, 5);
    if (!p.lod) for (let i = 0; i < 10; i++) p.tube(name, chrome, plus(a, d, i / 10), plus(a, d, (i + .52) / 10), .017, 5);
  }
  // Corrugations, a tomato-red paper label and both ends knocked out.
  const tin: V = [-.411, .441, .716];
  rail(p, name, chrome, .027, [[-.071, .562, .756], [-.305, .56, .712], [-.411, .514, .667], [-.411, .441, .667], tin]);
  p.lathe(name, chrome, tin, Z, [[-.032, .029], [0, .081], [.248, .081], [.257, .028], [.304, .027], [.304, .022]], n);
  p.lathe(name, black, tin, Z, [[.302, .023], [.301, .001]], n / 2);
  if (show) {
    p.lathe(name, red, tin, Z, [[.056, .084], [.192, .084]], n);
    p.lathe(name, ivory, tin, Z, [[.082, .085], [.139, .085]], n);
    if (!p.lod) for (const z of [.003, .028, .22, .245]) p.lathe(name, chrome, tin, Z, [[z - .006, .081], [z, .087], [z + .006, .081]], n / 2);
  }
  for (const s of sides) {
    const a: V = [s * brake[0], brake[1], brake[2]];
    p.lathe(body, brass, a, Z, [[-.054, .076], [.008, .073], [.009, .05]], n);
    p.lathe(body, 'lamp_brake', a, Z, [[.007, .066], [.021, .047]], n);
    p.lathe(body, 'lamp_tail', a, Z, [[.018, .05], [.027, .002]], n);
  }
}


// Three ten-sided drums, one for each figure of the speed. Only the face in the slot can be seen.
function telly(p: Press) {
  const t: V = [.002, 1.075, -.845], r = .096, x = -.026;
  p.tube(body, dark, [0, .216, -.79], [0, .963, -.78], .018);
  p.box(body, wood, [0, .943, -.805], [.446, .027, .329], p.lod ? 0 : .011, veneer);
  p.box(body, wood, plus(t, Z, -.016), [.369, .249, .209], p.lod ? 0 : .03, veneer);
  p.box(body, black, plus(t, Z, .083), [.332, .207, .026], p.lod ? 0 : .012);
  if (p.lod === 2) return;
  p.box(body, dark, plus(t, Z, -.123), [.311, .182, .022], p.lod ? 0 : .011);
  if (!p.lod) {
    for (let i = -5; i <= 5; i++) p.box(body, black, plus(t, [i * .022, -.036, -.135]), [.009, .064, .006]);
    p.box(body, brass, plus(t, [0, .041, -.139]), [.227, .059, .008], .003);
    p.skin(body, 'label', 1, 1, (u, v) => plus(t, [.215 * (.5 - u), .065 - .047 * v, -.145]), front,
      (_, u, v) => [.48 + .5 * u, .525 + .132 * v]);
    for (const x of [-.128, .128]) for (const y of [-.07, .07]) p.tube(body, brass, plus(t, [x, y, -.13]), plus(t, [x, y, -.137]), .005, 6, true);
    rail(p, body, black, .007, [plus(t, [.131, -.045, -.133]), [.164, .916, -1.022], [.089, .747, -.986], [.02, .687, -.791], [.02, .226, -.79]]);
    for (const s of sides) {
      p.box(body, brass, plus(t, [x, s * .037, .097]), [.205, .008, .005]);
      p.box(body, brass, plus(t, [x + s * .099, 0, .097]), [.008, .076, .005]);
    }
  }
  for (const s of sides) {
    p.tube(body, chrome, plus(t, Y, .111), plus(t, [s * .127, .248 + s * .022, -.013]), .004, 5);
    p.tube(body, ivory, plus(t, [s * .118, .239 + s * .022, -.013]), plus(t, [s * .135, .256 + s * .022, -.013]), .007, 5);
    p.lathe(body, brass, plus(t, [.124, .042 * s, .094]), Z, [[0, .027], [.016, .026], [.02, .001]], 10);
    p.box(body, ivory, plus(t, [.124, .042 * s + .004, .113]), [.004, .022, .005]);
  }
  for (let i = 0; i < 3; i++) {
    const name = 'channel' + i, o: V = [x + (i - 1) * .062, t[1], t[2] + .003];
    p.node(name, o);
    for (let j = 0; j < 10; j++) {
      const a = j * tau / 10, out: V = [0, sin(a), cos(a)], vertical: V = [0, cos(a), -sin(a)];
      p.skin(name, 'dash', 1, 1, (u, v) => plus(plus(plus(o, out, r), X, (u - .5) * .062), vertical, (.5 - v) * .062), out,
        (_, u, v) => [(j % 5 + u) * .1875, (Math.floor(j / 5) + v) * .1875]);
    }
  }
  if (!p.lod) {
    p.skin(body, 'dash', 1, 1, (u, v) => [x + .111 * (u - .5), 1.03 - .027 * v, -.747], Z,
      (_, u, v) => [u * .422, .375 + v * .106]);
    const remote: V = [-.058, .967, -.664];
    p.box(body, black, remote, [.173, .023, .056], .008);
    for (let j = 0; j < 6; j++) for (const s of sides) p.box(body, j ? ivory : red, plus(remote, [j * .022 - .063, .013, .011 * s]), [.012, .006, .012]);
  }
}

function comforts(p: Press) {
  const fine = !p.lod, n = p.count(20, 10, 5);
  const book: V = [-.316, 1.09, -.345], bucket: V = [-.73, 1.07, -.304], tea: V = [.929, 1.041, -.175];
  p.node('book', book); p.node('bucket', bucket);
  p.box('book', ivory, plus(book, [-.054, .067, -.036]), [.197, .23, .014], 0, undefined, [X, up, face]);
  if (p.lod < 2) {
    for (const s of sides) p.skin('book', 'dash', 1, 1,
      (u, v) => plus(plus(plus(plus(book, [-.054, .067, -.036]), X, (u - .5) * .187 * s), up, (.5 - v) * .218), face, .008 * s),
      mul(face, s), (_, u, v) => [u * .401, .501 + .486 * v]);
    if (fine) for (let i = 0; i < 8; i++) {
      const at = plus(book, [i * .023 - .133, .169, -.085]);
      p.tube('book', dark, plus(at, face, -.015), plus(at, face, .015), .004, 4);
    }
  }
  const centre = plus(bucket, X, .057);
  p.lathe('bucket', ivory, centre, Y, [[-.067, .001], [-.067, .063], [.098, .088], [.108, .088], [.109, .001]], n);
  if (p.lod < 2) {
    for (const a of steps(10, 0, tau).slice(1))
      p.skin('bucket', red, 1, 1, (u,v) => plus(plus(centre,Y, -.065 + .16 * v), turn(a + u * .32), .066 + v * .025), turn(a));
    p.lathe('bucket', red, centre, Y, [[.092, .092], [.102, .092]], n);
  }
  for (let i = 0; i < p.count(25, 9, 2); i++) {
    const r = .07 * Math.sqrt(i / p.count(25, 9, 2));
    plump(p, 'bucket', i % 3 ? ivory : gold, plus(plus(centre, turn(2.4 * i), r), Y, .143 - .44 * r), [ .023, .024, .021 ], fine ? 5 : 4);
  }
  p.node('cup', tea);
  p.lathe(body, brass, tea, Y, [[-.023, .053], [-.008, .086], [.005, .078], [.011, .064], [0, .039]], n);
  p.lathe('cup', ivory, tea, Y, [[0, .033], [.017, .047], [.09, .061], [.096, .057], [.077, .052]], n);
  p.lathe('cup', 'tea', tea, Y, [[.081, .056], [.081, .001]], n);
  rail(p, 'cup', ivory, .009, steps(fine ? 9 : 4, 0, PI).map(a => plus(tea, [.046 + .043 * sin(a), .055 + .032 * cos(a), 0])));
  if (fine) {
    p.lathe('cup', brass, tea, Y, [[.048, .06], [.054, .06]], n);
    p.lathe('cup', red, tea, Y, [[.028, .051], [.041, .054]], n);
  }
}


// He sleeps facing the car behind. His paws stay put when the rest of him lifts off.
function marmalade(p: Press) {
  const fur = 'tabby', stripe = 'marmalade', face = 'cat', n = p.count(16, 8, 5), head: V = [-.138, 1.428, .474];
  p.node(face, [-.054, 1.344, .454]);
  plump(p, face, fur, [.076, 1.41, .406], [.232, .123, .125], n, .86, coat);
  plump(p, face, fur, head, [.118, .094, .1], n, .86, coat, .13);
  if (!p.lod) {
    const collar: V = [-.052, 1.402, .432];
    p.lathe(face, red, collar, X, [[-.012, .113], [-.009, .123], [.014, .123], [.017, .113]], 24);
    plump(p, face, brass, plus(collar, [0, -.043, .126]), [.02, .023, .02], 10);
  }
  for (const s of sides) {
    const ear = plus(head, [.074 * s, .063, .007]);
    p.lathe(face, fur, ear, [s * .33, 1, -.09], [[-.017, .056], [.018, .046], [.085, .002]], p.lod ? 4 : 7, coat);
    if (!p.lod) p.skin(face, 'rose', 1, 1, (u,v) => plus(ear, [s * (.002 + v * .024) + .058 * (u - .5) * (1 - v), .008 + .057 * v, .055 - .049 * v]), Z);
    plump(p, face, ivory, plus(head, [s * .025, -.029, .086]), [.036, .026, .021], p.count(10, 6, 4));
    const paw: V = [-.137 + s * .085, 1.358 - .007 * s, .536];
    plump(p, face, ivory, paw, [.041, .036, .063], p.count(10, 6, 4), .82, undefined, .57);
    if (p.lod === 2) continue;
    const eye = plus(head, [.056 * s, .011, .09]);
    rail(p, face, black, .005, steps(p.lod ? 2 : 5, -1, 1).map(t => plus(eye, [.026 * t * s, .011 * t * t - .006, -.011 * t])));
    if (p.lod) continue;
    for (let j = -1; j <= 1; j++) {
      const tip = plus(paw, [.016 * j, -.017, .048]);
      p.lathe('claws', ivory, tip, [0, -1, -.4], [[0, .005], [.023, .001]], 5);
      const start = plus(head, [.04 * s, -.029 + .005 * j, .101]);
      p.tube(face, ivory, start, plus(start, [.088 * s, .019 * j, .007]), .00165, 3);
    }
  }
  plump(p, face, 'rose', plus(head, [0, -.014, .111]), [.015, .01, .007], p.count(8, 5, 4));
  if (p.lod === 2) return;
  const root: V = [.253, 1.414, .438];
  p.node('tail', root);
  const curve = (t: number) => plus(root, [.147 * sin(t * 3.8) + .043 * t, -.276 * t * t, .178 * sin(t * 2)]);
  const tip = p.lod ? 6 : 13;
  for (let i = 0; i < tip; i++) {
    const a = curve(i / tip), direction = plus(curve((i + 1) / tip), a, -1);
    const band = i < tip - 2 ? i % 2 ? stripe : fur : ivory;
    p.lathe('tail', band, a, direction, [[0, .028], [Math.hypot(...direction), .028]], p.lod ? 5 : 9, band === fur ? coat : undefined);
  }
  plump(p, 'tail', ivory, curve(1), [.028, .031, .028], p.lod ? 5 : 9);
  if (!p.lod) {
    for (let i = -1; i <= 1; i++)
      p.skin(face, stripe, 1, 6, (u,v) => plus(head, [.033 * i + (u - .5) * .019 * (1 - v), .098 - v * (.048 - .012 * abs(i)), .037 + .061 * Math.sqrt(v) - .005 * abs(i)]), Z);
    for (let i = -1; i <= 2; i++)
      p.skin(face, stripe, 1, 12, (u,v) => {
        const x = .069 * i + .032 * (u - .5) * sin(PI * v), a = (v - .5) * 2.9;
        const r = .132 * (1 - abs(x / .232) ** 2.32) ** .43;
        return [.076 + x, 1.41 + r * pow(cos(a), .86), .406 + r * pow(sin(a), .86)];
      }, Y);
  }
}

function pillow(p: Press) {
  const centre: V = [0, .891, .046], name = 'pillow', n = p.count(20, 12, 6);
  p.node(name, centre);
  plump(p, name, paint, centre, [.202, .195, .096], n, .64, ([x,y,z]) => [.196 + .44 * x, .638 - .079 * (y - .89)], .27);
  if (p.lod === 2) return;
  rail(p, name, gold, .005, steps(n, 0, tau).map(a => plus(centre, [.202 * pow(cos(a), .64), .19 * pow(sin(a), .64), .052 * pow(sin(a), .64)])));
  for (const s of sides) p.lathe(name, gold, plus(centre, Z, s * .097), mul(Z, s), [[-.009, .018], [.005, .016], [.008, .001]], p.lod ? 5 : 10);
}


// These live at the rim of the tub, inside the cup and up the back of the sofa until shaken loose.
function spills(p: Press) {
  if (p.lod === 2) return;
  const tea: V = [.929, 1.125, -.175], tub: V = [-.673, 1.201, -.304];
  p.node('spill', tea);
  for (let i = 0; i < (p.lod ? 2 : 6); i++) {
    const d = i ? .5 : 1;
    plump(p, 'spill', 'tea', plus(tea, [.026 * i, .06 * sin(4 * i), .04 * cos(3 * i)]), [.017 * d, .036 * d, .019 * d], p.lod ? 4 : 6);
  }
  for (let i = 0; i < KERNELS / 2; i++) {
    const name = 'pop' + i;
    p.node(name, tub);
    plump(p, name, ivory, tub, [.031, .026, .025], 5);
    if (!p.lod) plump(p, name, i % 2 ? gold : ivory, plus(tub, [.046, .003, -.037]), [.022, .021, .022], 4);
  }
  p.node('spring', tear);
  const loop = steps(p.lod ? 28 : 56, 0, 1).map(t => plus(tear, [.072 * sin(10 * PI * t), .072 * cos(10 * PI * t), .393 * t]));
  for (let i = 1; i < loop.length; i++) p.tube('spring', chrome, loop[i - 1], loop[i], .008, p.lod ? 4 : 6);
  if (p.lod) return;
  // Three little eddies of down.
  for (let j = 0; j < 3; j++) {
    const name = 'fluff' + j;
    p.node(name, tear);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + 1.9 * j, b = i * 3.2 - j * 4.3, pos = plus(tear, [.246 * cos(a), .21 * sin(a), .132 * sin(b)]);
      p.skin(name, ivory, [-1, 0, 1], 5, (u, v) => {
        const x = .018 * u * sin(PI * v) + .008 * v * v, y = .103 * (v - .5);
        return plus(pos, [x * cos(b) - y * sin(b), x * sin(b) + y * cos(b), .013 * u * u - .027 * cos(PI * v)]);
      }, Z);
    }
  }
}

const dir = 'assets/car/potato/', tex = dir + 'tex/', kit = 'assets/car/flatpack/tex/';
mkdirSync(tex, { recursive: true });
const materials = await Bun.file(kit + 'materials.json').json();
const finish = (base: V, roughness = .72, metallic = 0) => ({ base, roughness, metallic });
const used = new Set<string>();
for (const lod of [0, 1, 2]) {
  const p = new Press(lod);
  sofa(p); running(p); standard(p); kitchen(p);
  motor(p); telly(p); comforts(p);
  crew(p, 'cook', 'gown'); crew(p, 'guest', 'gown', { passenger: true });
  marmalade(p); pillow(p); spills(p);
  let count = 0, nodes = 0;
  for (const node of p.nodes.values()) {
    if (node.parts.length) nodes++;
    for (const part of node.parts) { used.add(part.material); count += part.index.length / 3; }
  }
  console.log(lod, count, 'triangles', nodes, 'parts', used.size, 'materials');
  if (nodes > 57 || used.size > 40) throw new Error('Too many parts or materials');
  p.write(dir + (lod ? 'car_lod' + lod : 'car') + '.glb');
}
const proxy = new Press(2);
proxy.box(body, paint, [0, .504, .06], [2.058, .362, .894], .07);
proxy.box(body, paint, [0, .95, .397], [1.91, .75, .256], .045);
for (const s of sides) {
  proxy.box(body, paint, [s * .918, .78, .016], [.247, .5, .851]);
  for (const f of sides) proxy.tube(body, black, [s * .78, .2, f * .656], [s * .947, .2, f * .656], .198, 8, true);
}
proxy.tube(body, brass, lamp, plus(lamp, Y, 1.35), .029, 4);
proxy.lathe(body, 'lamp_head', lamp, Y, [[1.31, .001], [1.31, .245], [1.647, .143], [1.647, .001]], 7);
proxy.write(dir + 'car_proxy.glb');
await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: [head], drive: [] }, exhaust: spec.pipes, brake: sides.map(s => [s * brake[0], brake[1], brake[2]]) }, null, 1));
Object.assign(materials, {
  ...crewMaterials,
  dash: { ...finish([1, 1, 1]), textures: { color: 'dash_col.webp' } },
  paint: { ...finish([.4, .05, .06], .91), textures: { mask: 'livery_mask.png', normal: 'nap.webp', decals: 'livery_decals.webp' } },
  walnut: { ...finish([1, 1, 1], .44), textures: { color: 'walnut.webp', normal: 'walnut_nrm.jpg' }, clearcoat: .36 },
  brass: finish([.78, .419, .126], .32, .82),
  braid: finish([.78, .447, .153]), rim: finish([.55, .08, .045], .34, .56),
  china: finish([.964, .864, .698], .35), enamel: finish([.65, .042, .024], .33), ginger: finish([1, .398, .042]),
  tea: finish([.491, .126, .02], .24), rose: finish([.68, .135, .1]),
  tabby: { ...finish([1, 1, 1], .92), textures: { color: 'tabby.webp' } },
  marmalade: finish([.193, .049, .012], .9),
  ping: { ...finish([1, 1, 1], .83), textures: { color: 'silk.webp' } },
  lamp_head: { ...finish([1, 1, 1], .83), textures: { color: 'silk.webp' } },
  label: { ...finish([1, 1, 1], .5), textures: { color: 'dash_col.webp' } },
});
for (const key of Object.keys(materials)) if (!used.has(key)) delete materials[key];
for (const key of used) {
  if (!materials[key]) throw new Error(key);
  for (const name of Object.values(materials[key].textures ?? {}) as string[])
    if (key === 'tyre' || key === chrome) copyFileSync(kit + name, tex + name);
}
copyFileSync(kit + 'digits.png', tex + 'digits.png');
await Bun.write(tex + 'materials.json', JSON.stringify(materials, null, 1));
if (Bun.spawnSync(['python3', 'art/range/potato.py'], { stderr: 'inherit' }).exitCode) throw new Error('print');
