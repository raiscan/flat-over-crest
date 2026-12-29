/** Plinth Sole Trader. Metres, right, up, back. Run with bun art/range/soletrader.ts. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { UPPER, LOWER } from '../../src/gfx/shed/crew.ts';
import { Press, type V, O, X, Y, Z, mul, plus } from './press.ts';
import { legs } from './soles.ts';
import { sides, tag, body } from './touring.ts';

const spec = CAR_SPEC.soletrader, dir = 'assets/car/soletrader/', tex = dir + 'tex/';
const head: V = [.54, .948, -1.526], brake: V = [.523, .888, 1.45];
const base = 'clay', dark = 'basalt', chalk = 'ivory';
const finish = (base: V, roughness = .83) => ({ base, roughness, metallic: 0 });
const materials = {
  clay: finish([.27, .294, .315]), basalt: finish([.119, .131, .143]), ink: finish([.032, .041, .072]),
  oat: finish([.986, .524, .247]), nut: finish([.59, .227, .105]), nail: finish([.984, .655, .466]),
  plum: finish([.17, .039, .064]), sole: finish([.93, .298, .161]), honey: finish([1, .54, .076]), ivory: finish([.944, .873, .717]),
  lamp_head: finish([1, .76, .37]), lamp_brake: finish([.72, .016, .01]),
  paint: { ...finish([.4, .1, .05]), textures: { mask: 'livery_mask.png', decals: 'livery_decals.webp' } },
};

function frame(p: Press) {
  for (const s of sides) {
    p.tube(body, base, [s * .689, .868, -1.53], [s * .689, .868, 1.54], .103, 12, true);
    p.tube(body, base, [-.74, .878, 1.325 * s], [.74, .878, 1.325 * s], .1, 10, true);
    p.box(body, 'lamp_head', [s * head[0], head[1], head[2]], [.23, .19, .19], .054);
    p.box(body, 'lamp_brake', [s * brake[0], brake[1], brake[2]], [.145, .098, .075], .023);
    for (const f of sides) p.tube(body, base, [s * .602, .37, f * 1.266], [s * .66, .876, f * 1.266], .072);
  }
  p.box(body, dark, [0, .723, .12], [1.43, .113, .31], .04);
  p.box(body, 'paint', [0, .912, 1.426], [.37, .218, .066], .026, ([x, y]) => [.5 + x * 2.7, .5 - (y - .912) * 4.55]);
  p.tube(body, base, [.36, .859, -1.13], [.36, 1.193, -.408], .04);
  p.tube('yoke', dark, [-.227, .046, 0], [.227, .046, 0], .023, 8, true);
  p.box('notes', dark, O, [.352, .247, .03], .013);
  p.tube('chisel', chalk, [0, -.077, 0], [0, .096, 0], .013, 6, true);
}

function roller(p: Press, f: number, s: number) {
  const name = 'wheel_' + (f < 0 ? 'F' : 'R') + tag(s);
  const at: V = [s * spec.track / 2, spec.radius, f * spec.wheelbase / 2];
  p.node(name, at);
  p.lathe(name, dark, at, mul(X, s), [[-.158, .001], [-.158, .338], [-.124, .387], [.124, .387], [.158, .338], [.158, .001]], p.count(32, 22, 14));
  p.lathe(name, base, at, mul(X, s), [[.137, .107], [.19, .092], [.199, .001]], p.count(10, 8, 6));
  p.box(name, base, plus(at, [s * .16, .24, .025]), [.021, .095, .04]);
}

function runner(p: Press, s: number) {
  const who = s > 0 ? 'crew_pilot_' : 'crew_scribe_';
  const down = mul(Y, -1), n = p.count(12, 8, 5);
  p.lathe(who + 'chest', base, O, Y, [[-.065,.01],[.016,.165],[.393,.19],[.435,.21],[.5,.105],[.584,.09]], n);
  p.lathe(who + 'head', base, O, Y, [[-.126,.015],[-.103,.105],[.043,.151],[.114,.119],[.159,.06],[.164,.001]], n);
  for (const k of sides) {
    const t = '_' + tag(k);
    p.lathe(who + 'arm' + t, base, O, down, [[-.053,.002],[.003,.073],[UPPER,.059],[UPPER + .052,.019]], n);
    p.lathe(who + 'sleeve' + t, base, O, down, [[-.036,.004],[.009,.066],[LOWER - .063,.045],[LOWER,.06],[LOWER + .058,.006]], n);
    p.tube(who + 'head', 'ink', [.061 * k, .029, -.115], [.061 * k, .029, -.144], .021, 8, true);
  }
  legs(p, s);
}

mkdirSync(tex, { recursive: true });
for (const lod of [0, 1, 2]) {
  const p = new Press(lod);
  frame(p);
  for (const f of sides) for (const s of sides) roller(p, f, s);
  for (const s of sides) runner(p, s);
  const used = new Set<string>();
  let count = 0;
  for (const node of p.nodes.values()) for (const part of node.parts) { used.add(part.material); count += part.index.length / 3; }
  console.log(lod, count, 'triangles', p.nodes.size, 'parts', used.size, 'materials');
  if (p.nodes.size > 57 || used.size > 40) throw new Error('Too many parts or materials');
  for (const key of used) if (!(key in materials)) throw new Error(key);
  p.write(dir + (lod ? 'car_lod' + lod : 'car') + '.glb');
}
const proxy = new Press(2);
proxy.box(body, base, [0, .85, 0], [1.51, .204, 2.98]);
for (const s of sides) for (const f of sides)
  proxy.tube(body, dark, [s * .672, .387, f * 1.265], [s * .988, .387, f * 1.265], .387, 10, true);
proxy.write(dir + 'car_proxy.glb');
await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: [head], drive: [] }, exhaust: [], brake: sides.map(s => [s * brake[0], brake[1], brake[2]]) }, null, 1));
copyFileSync('assets/car/flatpack/tex/digits.png', tex + 'digits.png');
await Bun.write(tex + 'materials.json', JSON.stringify(materials, null, 1));
if (Bun.spawnSync(['python3', 'art/range/soletrader.py'], { stderr: 'inherit' }).exitCode) throw new Error('paint');
