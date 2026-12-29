/** Running gear, controls and the two on the saddle. */
import { mkdirSync, readFileSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { QUADS, TANDEM, type Quad } from '../../src/shared/quads.ts';
import { helmetMaterials, type Helmet } from './helmets.ts';
import { crew, crewMaterials, notes, type Clothes } from './crew.ts';
import { bars, blue, body, bright, clocks, coil, dark, paint, pipe, rubber, sides } from './motorcycle.ts';
import { lamp } from './open.ts';
import { Press, X, Y, Z, mul, plus, steps, type V } from './press.ts';

const { sin, cos, PI } = Math;
function wheel(p: Press, hub: string, at: V, s: number, r: number, w: number, racing: boolean) {
  const n = p.count(40, 22, 12), face = mul(X, s), lip = r * (racing ? .657 : .515), tyre = [[-1, .5], [-1, .68], [-.94, .83], [-.78, .923], [-.4, .95], [.4, .95], [.78, .923], [.94, .83], [1, .68], [1, .5]];
  p.node(hub, at);
  p.lathe(hub, 'tyre', at, face, tyre.map(([x, y]) => [x * w, y * r]), n, (_, u, v) => [1 - u, v / 9]);
  if (p.lod < 2) for (let i = 0; i < 24; i++) for (const k of sides) {
    const a = (i + k * .14) * PI / 12, out: V = [0, cos(a), sin(a)], along: V = [0, -sin(a), cos(a)];
    const tread = plus(plus(at, out, .949 * r), X, k * w * .43);
    p.box(hub, 'tyre', tread, [.88 * w, .093 * r, .115 * r], 0, (_, u, v) => [u * .03, .5 + v * .04], [plus(mul(X, .94), along, k * .34), out, plus(mul(along, .94), X, -k * .34)]);
  }
  p.lathe(hub, 'rim', at, face, [[-w, .01], [-w, lip], [w, lip], [w, lip - .011], [.4 * w, lip - .016]], n);
  p.lathe(hub, bright, at, face, [[w, lip], [w + .004, lip], [w + .004, lip - .009]], n);
  p.tube(hub, dark, at, plus(at, face, w * .38), lip - .01, n, true);
  p.tube(hub, bright, at, plus(at, face, w), lip * .28, 10, true);
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3, spoke: V = [0, cos(a), sin(a)], centre = plus(at, face, .81 * w);
    p.box(hub, 'rim', plus(centre, spoke, lip * .54), [.026, lip * .92, lip * .21], p.lod ? 0 : .005, undefined, [X, spoke, [0, -sin(a), cos(a)]]);
    if (!p.lod) p.tube(hub, bright, plus(centre, spoke, .036), plus(plus(centre, spoke, .036), face, .021), .007, 6, true);
  }
}

const helmets: Record<Quad, Helmet> = { candles: 'cross', bog: 'ace', six: 'mirror', collie: 'basin', buspass: 'jet' };

function cover(p: Press, name: string, id: Quad, passenger: boolean) {
  if (id === 'bog' && !p.lod) {
    // Dried clods from the front tyres, with a fine spray above them.
    for (const s of sides) for (let i = 0; i < 29; i++) {
      const a = s * (1.7 + 1.22 * sin(i * 7 + s + +passenger)), b = .13 + .74 * cos(i * 4.9) ** 4, r = .003 + .008 * sin(i * 2) ** 8;
      const at: V = [.138 * sin(a) * cos(b), .054 + .094 * sin(b), -.153 * cos(a) * cos(b)];
      p.lathe(name, i % 4 ? 'tweed' : 'calf', at, [sin(a) * cos(b), 1.4 * sin(b), -cos(a) * cos(b)], [[-.007, r], [.003, r * .97], [.004, .0001]], 5);
    }
  }
  if (id !== 'collie' && id !== 'buspass') return;
  // Both sit over the old leather rim. A low peak and eight panels of tweed, or a gathered waterproof with white spots.
  const cap = id === 'collie', cloth = cap ? passenger ? 'wax' : 'tweed' : passenger ? 'sky' : 'mustard';
  const around = steps(cap ? p.count(24, 16, 8) : p.count(48, 24, 12), -PI, PI);
  const crown = (a: number, b: number): V => {
    const r = cos(b), pleat = cap ? 0 : .009 * cos(12 * a) * r;
    return [(.166 + pleat) * r * sin(a), .06 + (cap ? .112 : .136) * sin(b) - (cap ? .039 * cos(a) * r : 0),
      (cap ? .032 * sin(b) - .015 : 0) - (.186 + pleat) * r * cos(a)];
  };
  const out = (a: number, b: number): V => [sin(a) * cos(b), 1.38 * sin(b), -cos(a) * cos(b) - (cap ? .28 : 0)];
  const rows = steps(p.count(5, 4, 3), 0, 1.56);
  p.skin(name, cloth, around, rows, crown, out, undefined, 1, true);
  if (cap) {
    const brim = (a: number, v: number): V => [.14 * sin(a), .055 - .009 * v - .026 * sin(a) ** 2, -.075 - (.071 + .085 * v) * cos(a)];
    p.skin(name, cloth, steps(p.count(10, 6, 4), -1.5, 1.5), 1, brim, Y);
    p.skin(name, cloth, around, 1, (a, v) => v ? crown(a, 0) : [.141 * sin(a), .05, -.159 * cos(a)], a => out(a, 0), undefined, .67);
    if (p.lod) return;
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4;
      p.skin(name, cloth, [a - .018, a + .018], rows, (u, b) => plus(crown(u, b), out(u, b), .001), out, undefined, .62);
    }
    p.tube(name, cloth, [0, .166, .017], [0, .18, .017], .013, 8, true);
  } else {
    p.skin(name, cloth, around, [0, .46, 1], (a, v) => {
      const r = 1 + .054 * cos(12 * a) - .062 * sin(PI * v);
      return [.166 * r * sin(a), .06 - v * (.022 + .009 * cos(12 * a)), -.186 * r * cos(a)];
    }, a => out(a, 0), undefined, .9, true);
    if (!p.lod) for (let i = 0; i < 24; i++) {
      const a = i * PI / 12, b = i % 2 ? .3 : .86;
      p.lathe(name, 'wool', crown(a, b), out(a, b), [[-.006, .01], [.003, .01], [.004, .0001]], 6);
    }
  }
}

export async function quad(id: Quad, head: V, tail: V, draw: (p: Press) => void, suit: Clothes = 'cross', own = {}) {
  const spec = CAR_SPEC[id], dir = 'assets/car/' + id + '/', { grip: [x, y, z], peg, rest, dials } = QUADS[id];
  const { wheelbase, radius: r, tyre: w, track } = spec, h = track / 2;
  mkdirSync(dir + 'tex', { recursive: true });
  const axles = [-wheelbase / 2, wheelbase / 2 + (id === 'six' ? TANDEM : 0)];
  if (id === 'six') axles.push(wheelbase / 2 - TANDEM);
  const used = new Set<string>(), proxy = new Press(2);
  for (const lod of [0, 1, 2]) {
    const p = new Press(lod);
    p.node(body);
    for (const [i, f] of axles.entries()) for (const s of sides) {
      const a = 'FRM'[i], at: V = [s * h, r, f];
      wheel(p, 'wheel_' + a + (s < 0 ? 'L' : 'R'), at, s, r, i && spec.rear ? spec.rear[1] : w, id === 'six');
      if (!lod) proxy.tube(body, rubber, plus(at, X, -w), plus(at, X, w), r, 10, true);
    }
    p.node(bars, [0, y, z - .085]);
    p.tube(body, dark, [0, y - .32, z - .085], [0, y, z - .085], .028);
    p.box(body, dark, [0, y - .059, z - .185], [.241, .101, .132], .024);
    p.tube(body, bright, [0, y - .106, z - .085], [0, y - .049, z - .194], .022);
    clocks(p, [0, y + .016, z - .188], .057, body);
    for (const s of sides) {
      for (const [i, f] of axles.entries()) {
        const name = 'axle_' + 'FRM'[i], end: V = [s * (h - w), r, f];
        p.node(name, [0, r, f]);
        p.tube(name, dark, [0, r, f], [s * h, r, f], .026);
        for (const d of [-.127, .127]) p.tube(name, bright, [0, r + .042, f + d], end, .014);
        const top: V = [s * .154, r + .34, f], foot: V = [s * (h - w - .046), r, f];
        p.tube(body, bright, foot, top, .021); coil(p, body, 'caliper', top, foot, .032, .0065, 8);
      }
      pipe(p, bars, bright, [[0, y - .045, z - .085], [s * .12, y - .04, z - .085], [s * .23, y, z - .018], [s * x, y, z]], .014, p.count(12, 7, 4), 8);
      p.tube(bars, rubber, [s * (x - .08), y, z], [s * (x + .07), y, z], .022, 10, true);
      p.box(bars, dark, [s * (x - .083), y, z], [.055, .068, .064], .007);
      p.box(bars, 'caliper', [s * (x - .07), y, z + .039], [.036, .014, .019]);
      p.tube(bars, bright, [s * (x - .086), y, z - .04], [s * (x + .04), y, z - .068], .008);
      for (const [dx, dy, dz] of [peg, rest]) p.tube(body, dark, [0, dy - .034, dz], [s * (dx + .065), dy - .034, dz], .019, 8, true);
      for (const [dx, dy, dz] of [head, tail]) lamp(p, body, [s * dx, dy, dz], dz < 0 ? .064 : .039, dz < 0 ? 'lamp_head' : 'lamp_brake', Math.sign(dz));
    }
    draw(p);
    for (const who of ['rider', 'mate'] as const) {
      const passenger = who === 'mate';
      cover(p, 'crew_' + who + '_head', id, passenger);
      crew(p, who, passenger ? 'rally' : suit, { helmet: helmets[id], stripe: [.16, .94], passenger });
    }
    notes(p, 'notes');
    for (const node of p.nodes.values()) for (const part of node.parts) used.add(part.material);
    p.write(dir + 'car' + (lod ? '_lod' + lod : '') + '.glb');
    console.log(id, lod, p.nodes.size, 'parts', [...p.nodes.values()].reduce((n, node) => n + node.parts.reduce((m, a) => m + a.index.length / 3, 0), 0), 'triangles');
  }
  proxy.box(body, paint, [0, .58, .01], [track * .69, .64, wheelbase + .28], .085, blue); proxy.write(dir + 'car_proxy.glb');
  const table = JSON.parse(readFileSync('assets/car/knucklebone/tex/materials.json', 'utf8'));
  Object.assign(table, crewMaterials, helmetMaterials, { dash: { base: [1, 1, 1], textures: { color: 'dash_col.webp' }, roughness: .58 }, rim: { base: [.26, .258, .247], roughness: .31, metallic: .83 } }, own);
  for (const k of Object.keys(table)) if (!used.has(k)) delete table[k];
  for (const k of used) if (!table[k]) throw Error(k);
  table.needles = { rpm: { zero: 2.27, full_scale: -2.27, maximum: dials[0] }, speed: { zero: 2.27, full_scale: -2.27, maximum: dials[1] } };
  if (Bun.spawnSync(['python3', 'art/range/bike_print.py', id], { stderr: 'inherit' }).exitCode) throw Error('paint');
  const pair = ([x, y, z]: V) => sides.map(s => [x * s, y, z]);
  await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: pair(head), drive: [] }, exhaust: spec.pipes, brake: pair(tail) }));
  await Bun.write(dir + 'tex/materials.json', JSON.stringify(table, null, 1));
}
