/** Running gear, controls and the two on the saddle. */
import { mkdirSync, readFileSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { makerOf } from '../../src/shared/privateer/makers.ts';
import { QUADS, TANDEM, type Quad } from '../../src/shared/quads.ts';
import { helmetMaterials, type Helmet } from './helmets.ts';
import { crew, crewMaterials, notes, type Clothes } from './crew.ts';
import { bars, blue, body, bright, clocks, coil, dark, gold, paint, pipe, plate, rubber, sides } from './motorcycle.ts';
import { bolt, brushed, headlight, stoplight } from './shed_fittings.ts';
import { Press, X, Y, Z, mul, plus, steps, type V, type UV } from './press.ts';

const { sin, cos, PI } = Math;
/** A mudguard uses the strip above the engine insignia in quad_print.py. */
export const guard = (start: number, end: number, inner: number, outer: number): UV => {
  const part = (k: number) => Math.min(1, Math.max(0, k));
  return ([x, , z]) => [.009 + .48 * part((z - start) / (end - start)), .009 + .192 * part((Math.abs(x) - inner) / (outer - inner))];
};
export const tank: UV = ([x, , z]) => [.25 + x * .5, .223 + .272 * Math.min(1, Math.max(0, (z + .916) / .841))];
export const badge: UV = (_, u, v) => [.519 + .475 * u, .396 + .107 * v];

const rims: Record<Quad, { base: V; roughness: number; metallic: number; road?: number[] }> = {
  candles: { base: [.042, .084, .142], roughness: .27, metallic: .52, road: [.33, .34, .35, .32, .74] },
  bog: { base: [.12, .13, .135], roughness: .33, metallic: .68, road: [.088, .093, .089, .38, .65] },
  six: { base: [.675, .367, .105], roughness: .26, metallic: .83, road: [.29, .258, .197, .28, .86] },
  collie: { base: [.58, .52, .386], roughness: .43, metallic: .21 },
  buspass: { base: [.815, .715, .509], roughness: .3, metallic: .18 },
};

/** The pressed centres have windows between broad webs. On the castings, each arm sinks
 * into the well at the hub and forks towards the tyre. All dimensions follow the tyre. */
function centre(p: Press, id: Quad, hub: string, at: V, face: V, lip: number, w: number) {
  const six = id === 'six', farm = id === 'collie', small = id === 'buspass', pressed = farm || small;
  const far = p.lod === 2, count = six ? 6 : farm ? 8 : id === 'candles' ? 4 : 5;
  const ring = (m: string, rows: number[][], shade = 1, bits = p.count(24, 16, 9)) =>
    p.lathe(hub, m, at, face, rows.map(([x, r]) => [w * x, lip * r]), bits, undefined, shade);
  const polar = (x: number, a: number, r: number): V => plus(plus(at, face, x * w), [0, cos(a), sin(a)], lip * r);

  // An open barrel, with a rolled lip inboard as well. The back of a wheel shows in the opposite arch.
  ring('rim', far ? [[1, 1], [.98, .87], [-.99, .87], [-.99, 1]]
                   : [[1, .98], [.91, .89], [-.75, .87], [-.94, .91], [-1, .97], [-.97, 1.01]], .65);
  ring(farm ? 'rim' : bright, far ? [[.97, 1.029], [1.023, .974], [1, .916]] : [[.965, 1.022], [1.024, .995], [1.028, .953], [.966, .929]]);
  if (!p.lod) ring(six ? 'rim' : dark, [[.98, .929], [.951, .894], [.89, .891]]);
  if (pressed) {
    ring(dark, [[-.58, .05], [-.51, .67], [.34, .69], [.38, .58], [.39, .01]], .67);
    ring('rim', [[.75, .643], [.64, .62], [.56, .55], [.57, .001]]);
  } else {
    ring(dark, [[-.83, .01], [-.72, .28], [.55, .27]], .7, p.count(16, 10, 6));
    ring('disc', [[.105, .39], [.105, .754], [.18, .754], [.18, .39]], .7);
    ring(dark, [[.11, .23], [.2, .48], [.205, .22]], 1, p.count(16, 10, 6));
    if (!p.lod) {
      ring(bright, [[.183, .74], [.183, .708]], .8);
      for (const a of steps(18, 0, 2 * PI).slice(1))
        p.lathe(hub, rubber, polar(.185, a, .638), face, [[0, .005], [0, .0001]], 5);
    }
    ring('rim', [[.32, .255], [.68, .367], [.755, .347], [.748, .001]], 1, p.count(18, 12, 6));
  }

  const split = !pressed && id !== 'bog', spokes = split && !far ? sides : [0];
  const width = id === 'bog' ? .43 : six ? .111 : .186;
  for (let i = 0; i < count; i++) for (const branch of spokes) {
    const a = 2 * PI * i / count;
    const spoke = (u: number, t: number, back = false): V => {
      const twist = six ? .19 * t : id === 'bog' ? -.12 * t : 0;
      const spread = branch * (six ? .124 : .22) * (.46 + .54 * t);
      const half = pressed ? (1 - .58 * sin(t * PI)) * PI / count : width * (1.05 - .59 * t) * (branch ? .55 + .59 * t : far && split ? 1.57 : 1);
      const r = pressed ? .606 + .283 * t : .287 + .619 * t;
      const x = pressed ? .719 + .091 * t : .725 + .196 * t - .095 * sin(PI * t);
      return polar(x - (back ? .163 : Math.abs(u) > .8 ? .038 : 0), a + twist + spread + half * u, r);
    };
    const rows = far ? [0, 1] : pressed ? [0, .18, .5, .82, 1] : [0, .31, 1];
    p.skin(hub, 'rim', far ? [-1, 1] : [-1, -.7, .7, 1], rows, spoke, face);
    if (!p.lod) for (const s of sides) {
      p.skin(hub, 'rim', [0, 1], rows, (u, t) => spoke(s, t, !!u), [0, -s * sin(a), s * cos(a)], undefined, .64);
    }
    if (!p.lod && !pressed && !six) {
      p.skin(hub, bright, [-.48, .48], [.31, .94], (u, t) => plus(spoke(u, t), face, .0018), face, brushed);
    }
  }
  if (pressed) ring('rim', [[.61, .89], [.8, .84], [.88, .879], [.86, .935]]);
  const hubSize = small ? .47 : farm ? .235 : .17;
  ring(dark, [[pressed ? .524 : .638, hubSize * 1.23], [.826, hubSize * 1.23], [.84, hubSize]], .74, p.count(20, 10, 6));
  ring(small ? bright : six ? dark : 'rim', [[.75, hubSize], [.965, hubSize], [1.021, hubSize * .76], [1.05, .001]], 1, p.count(18, 10, 6));
  if (p.lod) return;
  if (small || farm) {
    // Painted grease cap on the tractor wheels, a thin coach line around the polished hub on Gran's.
    const stripe = small ? [[.878, .917], [.889, .885]] : [[1.017, .192], [1.052, .143], [1.065, .001]];
    p.lathe(hub, paint, at, face, stripe.map(([x, r]) => [x * w, r * lip]), small ? 28 : 16, small ? gold : blue);
  }
  if (six) {
    ring('red', [[.958, .184], [1.016, .176], [1.04, .11]], 1, 12);
    ring(bright, [[1.038, .104], [1.067, .098], [1.068, .054]], 1, 6);
  } else if (!small) {
    if (!farm) ring(bright, [[1.008, .12], [1.058, .117], [1.063, .04]], 1, 10);
    for (const a of steps(4, PI / 4, PI * 2.25).slice(1)) bolt(p, hub, polar(farm ? .588 : .771, a, farm ? .43 : .274), face, .009);
    if (!farm) for (const a of steps(12, 0, PI * 2).slice(1))
      p.lathe(hub, dark, polar(1.03, a, .973), face, [[0, .0046], [.002, .0001]], 6);
  }
}

function wheel(p: Press, hub: string, at: V, s: number, r: number, w: number, id: Quad) {
  const n = p.count(40, 22, 12), face = mul(X, s), lip = r * .535, tyre = [[-1, .5], [-1, .68], [-.94, .83], [-.78, .923], [-.4, .95], [.4, .95], [.78, .923], [.94, .83], [1, .68], [1, .5]];
  p.node(hub, at);
  p.lathe(hub, 'tyre', at, face, tyre.map(([x, y]) => [x * w, y * r]), n, (_, u, v) => [1 - u, v / 9]);
  if (p.lod < 2) for (let i = 0; i < 24; i++) for (const k of sides) {
    const a = (i + k * .14) * PI / 12, out: V = [0, cos(a), sin(a)], along: V = [0, -sin(a), cos(a)];
    const tread = plus(plus(at, out, .949 * r), X, k * w * .43);
    p.box(hub, 'tyre', tread, [.88 * w, .093 * r, .115 * r], 0, (_, u, v) => [u * .03, .5 + v * .04], [plus(mul(X, .94), along, k * .34), out, plus(mul(along, .94), X, -k * .34)]);
  }
  centre(p, id, hub, at, face, lip, w);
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
      wheel(p, 'wheel_' + a + (s < 0 ? 'L' : 'R'), at, s, r, i && spec.rear ? spec.rear[1] : w, id);
      if (!lod) proxy.tube(body, rubber, plus(at, X, -w), plus(at, X, w), r, 10, true);
    }
    p.node(bars, [0, y, z - .085]);
    p.tube(body, dark, [0, y - .32, z - .085], [0, y - .048, z - .085], .028);
    p.box(body, dark, [0, y - .059, z - .185], [.241, .101, .132], lod ? 0 : .024);
    p.tube(body, bright, [0, y - .106, z - .085], [0, y - .049, z - .194], .022);
    clocks(p, [0, y + .016, z - .188], .057, body);
    const pad = id === 'candles' || id === 'six' || id === 'bog';
    if (pad && lod < 2) {
      // The protective crossbar pad faces up and back, held just inside the two risers.
      p.box(bars, rubber, [0, y - .04, z - .085], [.207, .067, .072], .014, undefined,
        [X, [0, .707, -.707], [0, .707, .707]]);
      plate(p, bars, [0, y - .013, z - .058], [.185, 0, 0], [0, .03, -.03], badge);
    } else if (!lod) {
      p.box(bars, dark, [0, y - .054, z - .085], [.075, .045, .067], .007);
      bolt(p, bars, [0, y - .031, z - .085], Y, .012);
    }
    for (const s of sides) {
      for (const [i, f] of axles.entries()) {
        const name = 'axle_' + 'FRM'[i], inboard = h - (i && spec.rear ? spec.rear[1] : w), end: V = [s * inboard, r, f];
        p.node(name, [0, r, f]);
        p.tube(name, dark, [0, r, f], [s * h, r, f], .026);
        for (const d of [-.127, .127]) p.tube(name, bright, [0, r + .042, f + d], end, .014);
        const top: V = [s * .154, r + .34, f], foot: V = [s * (inboard - .046), r, f];
        p.tube(body, bright, foot, top, .021); coil(p, body, 'caliper', top, foot, .032, .0065, 8);
        if (i === 0 && id !== 'buspass' && id !== 'collie') {
          // The caliper steers and rises with the disc. It never spins.
          const caliper = 'caliper_F' + (s < 0 ? 'L' : 'R');
          p.node(caliper, [s * h, r, f]);
          p.box(caliper, 'caliper', [s * (h + w * .15), r * 1.085, f + r * .352], [.056, .094, .048], lod ? 0 : .011);
          if (!lod) p.tube(caliper, dark, [s * h, r, f], [s * h, r + .034, f + r * .355], .015);
        }
        if (!lod) {
          const axis = mul(X, s);
          p.lathe(name, rubber, end, axis, [[-.137, .024], ...steps(5, -.13, -.05).flatMap(x => [[x, .033], [x + .007, .044]]), [-.02, .039]], 10);
          p.lathe(name, dark, end, axis, [[-.044, .04], [-.029, .057], [.009, .058], [.027, .03]], 12);
          p.tube(name, dark, plus(foot, Z, -.041), plus(foot, Z, .041), .03);
          bolt(p, name, plus(foot, Z, -.043), mul(Z, -1), .014);
        }
      }
      pipe(p, bars, bright, [[0, y - .045, z - .085], [s * .12, y - .04, z - .085], [s * .23, y, z - .018], [s * x, y, z]], .014, p.count(12, 7, 4), 8);
      p.tube(bars, rubber, [s * (x - .08), y, z], [s * (x + .07), y, z], .022, 10, true);
      p.box(bars, dark, [s * (x - .083), y, z], [.055, .068, .064], lod ? 0 : .007);
      p.box(bars, 'caliper', [s * (x - .07), y, z + .039], [.036, .014, .019]);
      const lever: V = [s * (x - .076), y, z - .042];
      p.tube(bars, bright, lever, [s * (x + .045), y, z - .068], .008);
      if (!lod) {
        const axis = mul(X, s);
        p.lathe(bars, bright, [s * (x + .067), y, z], axis, [[0, .024], [.011, .023], [.013, .014], [.014, .001]], 12);
        for (const t of steps(6, -.049, .045)) p.lathe(bars, rubber, [s * (x + t), y, z], axis, [[0, .022], [.003, .024], [.005, .022]], 10);
        p.tube(bars, bright, plus(lever, Y, -.012), plus(lever, Y, .013), .012, 9, true);
        bolt(p, bars, plus(lever, Y, .014), Y);
        const riser = (pad ? .119 : .064) * s;
        p.box(bars, dark, [riser, y - .037, z - .085], [.038, .054, .061], .006);
        for (const d of [-.017, .017]) bolt(p, bars, [riser, y - .009, z - .085 + d], Y);
        if (s > 0) {
          const thumb: V = [x - .046, y - .036, z + .042];
          p.tube(bars, bright, [x - .099, y - .021, z + .022], thumb, .006);
          p.box(bars, rubber, thumb, [.034, .015, .036], .005);
          for (const d of [-.008, 0, .008]) p.box(bars, dark, [thumb[0] + d, thumb[1], thumb[2] + .018], [.003, .014, .003]);
        }
        pipe(p, bars, rubber, [lever, [s * (x - .146), y + .002, z - .134], [s * .114, y - .009, z - .081], [s * .028, y - .129, z - .086]], .005, 12, 5);
      }
      for (const [dx, dy, dz] of [peg, rest]) p.tube(body, dark, [0, dy - .034, dz], [s * (dx + .065), dy - .034, dz], .019, 8, true);
      headlight(p, body, [s * head[0], head[1], head[2]], id === 'buspass' ? .058 : .064);
      stoplight(p, body, [s * tail[0], tail[1], tail[2]], .041);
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
  Object.assign(table, crewMaterials, helmetMaterials, { dash: { base: [1, 1, 1], textures: { color: 'dash_col.webp' }, roughness: .58 }, rim: rims[id] }, own);
  for (const k of Object.keys(table)) if (!used.has(k)) delete table[k];
  for (const k of used) if (!table[k]) throw Error(k);
  table.needles = { rpm: { zero: 2.27, full_scale: -2.27, maximum: dials[0] }, speed: { zero: 2.27, full_scale: -2.27, maximum: dials[1] } };
  for (const [sheet, ...args] of [['bike_print'], ['quad_print', makerOf(id)!.sign]]) {
    if (Bun.spawnSync(['python3', 'art/range/' + sheet + '.py', id, ...args], { stderr: 'inherit' }).exitCode) throw Error(sheet);
  }
  const pair = ([x, y, z]: V) => sides.map(s => [x * s, y, z]);
  await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: pair(head), drive: [] }, exhaust: spec.pipes, brake: pair(tail) }));
  await Bun.write(dir + 'tex/materials.json', JSON.stringify(table, null, 1));
}
