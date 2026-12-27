/** The Parlour Couch Potato. Metres, right, up, back. Run from the root with bun art/range/potato.ts. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { Press, type V, type UV, X, Y, Z, plus, mul, steps } from './press.ts';
import { rail, front } from './open.ts';
import { sides, tag, body, paint, black, chrome, dark } from './touring.ts';

const { sin, cos, PI, abs, sign } = Math, tau = 2 * PI, spec = CAR_SPEC.potato;
const brass = 'brass', wood = 'walnut', gold = 'braid', ivory = 'china', red = 'enamel', ginger = 'ginger';
const lamp: V = [-1.077, .31, -.254], brake: V = [.789, .571, .584];
const hub: V = [.52, 1.10, -.44], face: V = [0, .445, .896], up: V = [0, .896, -.445];
const head: V = [lamp[0], 1.765, lamp[2] - .218];
const panel: UV = ([x, y]) => [.5 + x * .43, .031 + (1.32 - y) * .417];
const seat: UV = ([x, , z]) => [.5 + x * .43, .49 + (z + .42) * .245];
const side = (s: number): UV => ([, y, z]) => [.25 * (2 + s) - s * (z - .07) * .407, .663 + (1.255 - y) * .346];
const shade: UV = () => [.02, .5], trim: UV = () => [.02, .615];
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
  p.skin(name, m, steps(n, 0, tau), steps(Math.max(3, Math.ceil(n / 2)), -1.57, 1.57), point, (u, v) => point(u, v, true), uv, 1, true);
}

function sofa(p: Press) {
  const fine = !p.lod, near = p.lod < 2;
  p.box(body, paint, [0, .438, .061], [2.025, .182, .924], near ? .045 : 0, shade);
  p.box(body, wood, [0, .351, .061], [2.03, .046, .92], near ? .012 : 0);
  // Split the face of the roll into diamonds. Each button pulls the fabric back along four seams.
  const top = (x: number) => 1.278 - .085 * x * x, back = (y: number) => .206 + .165 * (y - .65);
  const at = (u: number, v: number): V => {
    const x = 1.938 * (u - .5), y = .514 + v * (top(x) - .514);
    const a = (u * 9 + v * 2.5) * PI, b = (u * 9 - v * 2.5) * PI;
    const tuft = near ? .015 * (cos(a) ** 8 + cos(b) ** 8) + .022 * (cos(a) * cos(b)) ** 4 : 0;
    return [x, y, back(y) + tuft - .042 * sin(PI * v)];
  };
  p.skin(body, paint, p.count(72, 36, 10), p.count(20, 10, 3), at, front, ([x, y]) => [.5 - .43 * x, .46 + .02 * y]);
  p.skin(body, paint, p.count(18, 10, 6), [.0, .28, .6, .97, 1], (u, v) => {
    const x = (u - .5) * 1.938;
    return [x, .43 + v * (top(x) - .43), .541 + .017 * sin(v * PI)];
  }, Z, panel);
  const lip = (u: number, a: number): V => { const x = (u - .5) * 1.938; return [x, top(x) + .065 * sin(a), .41 - .132 * cos(a)]; };
  p.skin(body, paint, p.count(36, 18, 8), steps(p.count(8, 5, 3), 0, PI), lip, (_, a) => [0, 2 * sin(a), -cos(a)], shade);
  for (const s of sides) {
    const end = s > 0 ? 1 : 0;
    p.skin(body, paint, 1, p.count(9, 5, 2), (u, v) => [s * .967, .484 + v * (top(.97) - .484), back(.484 + v * .716) + u * (.541 - back(.484 + v * .716))], mul(X,s), side(s));
    p.skin(body, paint, steps(p.count(8, 5, 3), 0, PI), 1, (a, v) => [s * .969, top(.969) + .065 * sin(a) * v, lip(end,a)[2]], mul(X,s), side(s));
  }
  if (near) for (let j = 1; j < 5; j++) for (let i = j % 2; i <= 18; i += 2) {
    const here = at(i / 18, j / 5);
    if (abs(here[0]) < .85) p.lathe(body, brass, here, front, [[-.006, .012], [.013, .017], [.017, .001]], fine ? 7 : 4);
  }
  for (const s of sides) {
    const x = .919 * s;
    p.box(body, paint, [x, .661, .045], [.198, .535, .902], near ? .074 : 0, side(s));
    const roll: V = [x, .905, -.401], n = p.count(28, 16, 8);
    p.lathe(body, paint, roll, Z, [[-.042, .002], [-.039, .079], [-.031, .11], [.0, .132], [.074, .134], [.802, .134], [.915, .12], [.931, .002]], n, side(s));
    if (near) {
      p.lathe(body, gold, roll, Z, [[-.04, .11], [-.034, .12], [-.028, .12]], n);
      for (let i = 0; i < (fine ? 13 : 5); i++) {
        const a = tau * i / (fine ? 13 : 5);
        p.lathe(body, brass, plus(roll, [.092 * cos(a), .092 * sin(a), -.038]), front, [[0, .009], [.007, .006], [.009, .001]], 5);
      }
      p.lathe(body, brass, roll, front, [[.041, .026], [.048, .018], [.052, .001]], n / 2);
    }
  }
  for (let i = -1; i <= 1; i++) {
    const name = i < 0 ? 'left' : i > 0 ? 'right' : 'middle', x = .532 * i, centre: V = [x, .595, -.044];
    p.node(name, centre);
    plump(p, name, paint, centre, [.265, .105, .353], p.count(24, 12, 8), .38, seat);
    if (near) for (const h of sides) {
      const cord = (a: number): V => [x + .257 * pow(cos(a), .375), .595 + .058 * h, -.044 + .344 * pow(sin(a), .375)];
      rail(p, name, gold, .0041, steps(fine ? 24 : 12, 0, tau).map(cord));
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
  const axle = spec.wheelbase / 2, track = spec.track / 2, n = p.count(32, 16, 10);
  for (const s of sides) {
    const x = s * .622;
    p.tube(body, dark, [x, .23, -.75], [x, .23, .88], .032);
    for (const f of sides) {
      const z = axle * f, centre: V = [s * track, spec.radius, z], axis = mul(X, s);
      const name = 'wheel_' + (f < 0 ? 'F' : 'R') + tag(s);
      p.node(name, centre);
      const tyre = p.lod === 2 ? [[-.08, .099], [-.09, .17], [-.066, .2], [.066, .2], [.09, .17], [.08, .099]] :
        [[-.076, .098], [-.091, .12], [-.094, .157], [-.088, .181], [-.067, .195], [0, .2], [.067, .195], [.088, .181], [.094, .157], [.091, .12], [.076, .098]];
      p.lathe(name, 'tyre', centre, axis, tyre, n, (_, u, v) => [u, v / (tyre.length - 1)]);
      if (!p.lod) for (let i = 0; i < n; i++) {
        const a = i * tau / n, r: V = [0, cos(a), sin(a)];
        for (const d of sides) p.box(name, 'tyre', plus(plus(centre, axis, .039 * d), r, .195), [.06, .009, .023], 0, () => [.51, .51], [X, r, [0, -sin(a), cos(a)]]);
      }
      p.lathe(name, 'rim', centre, axis, [[-.081, .001], [-.083, .1], [.09, .1], [.093, .084], [.06, .075], [.07, .001]], n);
      p.lathe(name, brass, centre, axis, [[.069, .04], [.089, .036], [.101, .001]], n / 2);
      if (!p.lod) for (let i = 0; i < 6; i++) p.lathe(name, black, plus(centre, [0, .056 * sin(i * PI / 3), .056 * cos(i * PI / 3)]), axis, [[.068, .013], [.072, .001]], 8);
      const foot: V = [s * .817, .223, f * .309 + .056];
      p.lathe(body, wood, foot, Y, [[0, .054], [.025, .059], [.042, .04], [.08, .046], [.1, .071], [.155, .081]], p.count(12, 8, 5));
      p.tube(body, brass, plus(foot, Y, .013), plus(foot, Y, .03), .061);
      p.tube(body, dark, plus(foot, X, -.236 * s), plus(foot, X, .039 * s), .029);
    }
    p.tube(body, dark, [-track, .203, s * axle], [track, .203, s * axle], .028);
  }
  p.tube(body, dark, [-.74, .204, -.79], [.74, .204, -.79], .028, 10, true);
  p.tube(body, dark, [0, .234, -.763], [0, .39, -.413], .024);
  p.node('footrest', [0, .27, -.71]);
  for (const s of sides) {
    const x = .52 * s;
    p.box('footrest', wood, [x, .248, -.711], [.452, .042, .277], p.lod ? 0 : .014);
    p.tube('footrest', brass, [x - .222, .274, -.831], [x + .222, .274, -.831], .012);
    p.tube('footrest', dark, [.356 * s, .232, -.716], [0, .21, -.716], .019);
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
  p.skin(name, 'lamp_head', n, p.count(5, 3, 2), cone, u => plus(turn(u * tau), Y, .34), undefined, 1, true);
  p.lathe(name, 'lamp_head', lamp, Y, [[1.315, .005], [1.33, .06], [1.405, .084], [1.464, .01]], p.count(14, 8, 4));
  p.lathe(name, brass, lamp, Y, [[1.617, .15], [1.645, .15], [1.651, .139]], n / 2);
  plump(p, name, brass, plus(lamp, Y, 1.672), [.031, .042, .031], p.count(10, 6, 4));
  if (p.lod === 2) return;
  p.skin(name, brass, n, [.945, 1.007], (u, v) => cone(u, v, .006), u => turn(u * tau), undefined, 1, true);
  for (let j = 0; j < 10; j++) {
    const u = j * .1;
    rail(p, name, gold, .004, steps(p.lod ? 2 : 5).map(v => cone(u, v, .004)));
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
  const elbow = plus(hub, face, -.292);
  rail(p, body, chrome, .025, [[.52, .234, -.73], elbow, hub]);
  p.lathe(body, brass, elbow, face, [[-.012, .038], [.061, .038], [.073, .024]], 8);
  p.node(pan, hub);
  p.lathe(pan, black, hub, face, [[-.035, .002], [-.035, .111], [-.025, .137], [.013, .166], [.025, .167], [.026, .154], [-.012, .127], [-.019, .01]], n);
  p.lathe(pan, chrome, hub, face, [[.016, .169], [.026, .169], [.027, .154]], n);
  p.tube(pan, chrome, plus(hub, up, -.138), plus(hub, up, -.205), .016);
  p.lathe(pan, wood, hub, mul(up, -1), [[.183, .021], [.197, .025], [.33, .026], [.352, .012], [.352, .001]], 9);
  // Breakfast is still in it.
  p.lathe(pan, ivory, hub, face, [[-.017, .111], [-.004, .085], [.001, .025]], n);
  p.lathe(pan, ginger, plus(hub, X, .014), face, [[0, .048], [.021, .037], [.031, .001]], n / 2);
}

const dir = 'assets/car/potato/', tex = dir + 'tex/', kit = 'assets/car/flatpack/tex/';
mkdirSync(tex, { recursive: true });
const materials = await Bun.file(kit + 'materials.json').json();
const finish = (base: V, roughness = .72, metallic = 0) => ({ base, roughness, metallic });
const used = new Set<string>();
for (const lod of [0, 1, 2]) {
  const p = new Press(lod);
  sofa(p); running(p); standard(p); kitchen(p);
  // MORE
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
proxy.write(dir + 'car_proxy.glb');
await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: [head], drive: [] }, exhaust: spec.pipes, brake: sides.map(s => [s * brake[0], brake[1], brake[2]]) }, null, 1));
Object.assign(materials, {
  paint: { ...finish([.4, .05, .06], .91), textures: { mask: 'livery_mask.png', decals: 'livery_decals.webp' } },
  walnut: finish([.158, .043, .014], .41), brass: finish([.78, .419, .126], .32, .82),
  braid: finish([.78, .447, .153]), rim: finish([.55, .08, .045], .34, .56),
  china: finish([.964, .864, .698], .35), enamel: finish([.65, .042, .024], .33), ginger: finish([1, .398, .042]),
  lamp_head: finish([1, .679, .292], .8),
});
for (const key of Object.keys(materials)) if (!used.has(key)) delete materials[key];
for (const key of used) {
  if (!materials[key]) throw new Error(key);
  for (const name of Object.values(materials[key].textures ?? {}) as string[])
    if (key !== paint) copyFileSync(kit + name, tex + name);
}
copyFileSync(kit + 'digits.png', tex + 'digits.png');
await Bun.write(tex + 'materials.json', JSON.stringify(materials, null, 1));
if (Bun.spawnSync(['python3', 'art/range/potato.py'], { stderr: 'inherit' }).exitCode) throw new Error('print');
