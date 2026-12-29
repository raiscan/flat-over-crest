/** The shed's motorbike helmets. Local to the head joint, looking along -Z. */
import { type Press, type V, type UV, X, Y, Z, mul, plus, steps } from './press.ts';
import { KNOT } from '../../src/gfx/shed/bikes.ts';

export type Helmet = 'basin' | 'jet' | 'trail' | 'cross' | 'raid' | 'race' | 'sport';
export const helmetMaterials = {
  worsted: { base: [.46, .021, .016] as V, roughness: .94 },
  calf: { base: [.144, .051, .021] as V, roughness: .56 },
  iridium: { base: [.029, .18, .25] as V, roughness: .14, metallic: .84, clearcoat: 1 },
};

const { sin, cos, PI, abs, max, min } = Math, sides = [-1, 1], front = mul(Z, -1);
const round = (a: number): V => [sin(a), 0, -cos(a)];
type Section = [height: number, width: number, depth: number, back?: number];

export function helmet(p: Press, name: string, shape: Helmet, passenger: boolean, stripe?: [number, number]) {
  const near = !p.lod, n = p.count(16, 12, 6);
  const basin = shape === 'basin', open = basin || shape === 'jet', dirt = shape === 'cross' || shape === 'trail' || shape === 'raid', sand = shape === 'raid', race = shape === 'race';
  const shell = 'helmet', ink = 'kid', leather = 'calf', brass = 'brass', scarf = passenger ? 'wool' : 'worsted';
  const w = open || dirt ? .139 : .134, d = open || dirt ? .154 : .163, h = open ? .148 : dirt ? .163 : .156;
  // The three plain patches at the foot of the livery. A drawing without a paint chart gets plain enamel.
  const colour = stripe ? 'paint' : 'scarlet', flash = stripe ? 'paint' : 'mustard';
  const paint: UV | undefined = stripe && (() => stripe), edge: UV | undefined = stripe && (() => [.84, .94]);
  // The enamel and the stripe meet on the same meridians. The racing stripe widens at the back.
  const arc = steps(near ? 10 : 6, 0, PI), quarter = n / 4;
  function hoop(a: number, b: number) {
    const t = open ? .257 : .34 - .16 * cos(a);
    return Math.sign(b) * (abs(b) < 1 ? t * abs(b) : t + (PI / 2 - t) * (abs(b) - 1) / (quarter - 1));
  }
  const around = p.lod === 2 ? steps(n, -PI, PI) : steps(n, -n / 2, n / 2).map(u =>
    abs(u) <= quarter ? hoop(0, u) : Math.sign(u) * (PI - hoop(PI, n / 2 - abs(u))));
  function rings(m: string, rows: Section[], uv?: UV, shade = 1) {
    const ring = (a: number, j: number): V => {
      const [y, x, r, z = 0] = rows[j]; return [x * sin(a), y, z - r * cos(a)];
    };
    p.skin(name, m, around, rows.map((_, j) => j), ring, (a, j) => {
      const u = ring(a, max(0, j - 1)), v = ring(a, min(rows.length - 1, j + 1));
      const x = rows[j][2] * sin(a), z = -rows[j][1] * cos(a);
      return [x * (v[1] - u[1]), x * (u[0] - v[0]) + z * (u[2] - v[2]), z * (v[1] - u[1])];
    }, uv, shade, true);
  }
  // From far away the opening is a row of the shell. No separate fittings.
  if (p.lod === 2) {
    const low: Section = [-.106, .111, .14, -.022], sill: Section = [-.024, w, .158, -.015], brow: Section = [.051, w, d];
    rings(open ? scarf : shell, [low, sill]); rings('visor', [sill, brow]); rings(shell, [brow, [.121, .1, .115], [h, .002, .002]]);
    if (dirt) p.skin(name, colour, [-1, 0, 1], 1, (s, v) => [s * .14, .098 - .053 * s * s, -.045 - v * .192 + .046 * s * s], Y, paint);
    return;
  }

  function crown(m: string, across: number[], uv?: UV) {
    p.skin(name, m, across, arc, (u, a) => {
      const b = hoop(a, u); return [w * sin(b), .054 + (h - .054) * cos(b) * sin(a), -d * cos(b) * cos(a)];
    }, (u, a) => {
      const b = hoop(a, u); return [sin(b), w / (h - .054) * cos(b) * sin(a), -w / d * cos(b) * cos(a)];
    }, uv);
  }
  for (const s of sides) crown(passenger ? colour : shell, steps(quarter - 1, s, s * quarter), passenger ? paint : undefined);
  crown(passenger ? shell : colour, [-1, 0, 1], passenger ? undefined : paint);

  // A press stud with a turned lip. The spindle points out of the shell.
  function stud(m: string, at: V, axis: V, r: number) {
    p.lathe(name, m, at, axis, [[0, r], [.004, r * .88], [.005, .0002]], r > .013 ? 8 : 6);
  }

  // The old helmets have leather over the ears. The goggles have their own strap, outside the shell.
  function strap() {
    const back = steps(near ? 12 : 8, -2.1, 2.1), band = dirt ? .026 : .017;
    const elastic = (a: number, v: number): V => [.146 * sin(a), .012 + band * v, .163 * cos(a)];
    p.skin(name, dirt ? colour : leather, back, [-1, 1], elastic, a => [sin(a), 0, cos(a)], dirt ? paint : undefined);
    if (!near) return;
    for (const s of sides) {
      p.skin(name, dirt ? shell : ink, back, [.68 * s, .89 * s], (a, v) => {
        const [x, y, z] = elastic(a, v); return [x * 1.009, y, z * 1.009];
      }, a => [sin(a), 0, cos(a)]);
      const at: V = [.143 * s, .014, -.046];
      p.box(name, ink, at, [.011, band * 2.35, .023]);
      stud(dirt ? shell : brass, plus(at, X, .005 * s), mul(X, s), .007);
    }
    p.box(name, ink, [0, .011, .163], [.035, .069, .011]);
    p.box(name, dirt ? shell : leather, [0, .012, .17], [.024, .064, .005]);
    stud(dirt ? ink : brass, [0, .035, .172], Z, .0075);
  }

  function goggles() {
    // Two cupped lenses, soft leather against the cheek and a rolled brass edge.
    const a = steps(near ? 12 : 8, -PI, PI);
    for (const s of sides) {
      const rim = (m: string, ...profile: [radius: number, out: number][]) => {
        const at = (u: number, j: number): V => {
          const [r, t] = profile[j], x = r * cos(u), y = .69 * r * sin(u);
          return [s * (.058 + .927 * x + .375 * t), .014 + y + .109 * x, -.149 + .375 * x - .927 * t + .002 * sin(u)];
        };
        p.skin(name, m, a, profile.map((_, j) => j), at, (u, j) => {
          const k = m === 'visor' ? profile[j][0] * 6 : j === 0 ? 1.3 : .31;
          return [s * (.375 + k * cos(u)), k * sin(u), -.927 + .375 * k * cos(u)];
        }, undefined, 1, true);
      };
      if (near) rim(ink, [.067, -.042], [.067, .004], [.061, .012]);
      rim(brass, [near ? .061 : .065, near ? .011 : -.027], [.057, .019], [.05, .019]);
      if (near) rim('visor', [.05, .018], [.034, .023], [.0001, .025]);
      else rim('visor', [.05, .019], [.0001, .025]);
      if (near) {
        // The chin strap goes under the ear, through the little brass buckle.
        p.skin(name, ink, [-1, 1], [0, .55, 1], (u, v) => [s * (.145 - .028 * v * v), .014 - .117 * v, -.036 + .026 * v + .015 * u], mul(X, s));
        p.box(name, brass, [s * .138, -.054, -.019], [.007, .023, .039]);
        p.box(name, leather, [s * .143, -.054, -.019], [.005, .013, .028]);
      }
    }
    p.box(name, leather, [0, .017, -.184], [.038, .017, .012]);
  }

  function wrap() {
    // Two turns, pulled up under the bridge of the goggles. Each turn casts a narrow shadow on the next one.
    const fold = (a: number, v: number): V => {
      const nose = max(0, cos(a)), ridge = sin(PI * v);
      const hem = -.143 + .011 * sin(a), lap = -.089 + .019 * nose + .039 * sin(a * 1.6) * nose;
      const high = -.036 + .027 * nose ** 2 + .029 * nose ** 16;
      const y = v <= 1 ? hem + v * (lap - hem) : lap + (v - 1) * (high - lap);
      const r = .119 - .016 * (1 - nose) + .009 * ridge ** 2 - .008 * (v - 1) ** 2;
      return [r * sin(a), y, -(r + nose * (.021 + v * .022)) * cos(a) - .003 * sin(2 * PI * v)];
    };
    const row = (m: string, us: number[], vs: number[], shade: number) => p.skin(name, m, us, vs, (u, v) =>
      fold(u + .18 * (v - 1), v), (u, v) => [sin(u), -.59 * sin(2 * PI * v) + .28 * (v - 1), -cos(u)], undefined, shade);
    if (!near) row(scarf, around, [0, .5, 1, 1.5, 2], 1);
    else {
      // The threads run across the width of the scarf and disappear under the second turn.
      const piping = passenger ? 'worsted' : 'wool', left = steps(6, -PI, .22), right = steps(5, .48, PI);
      const sets: [string, number[]][] = [[scarf, left], [piping, [.22, .35]], [scarf, [.35, .42]], [piping, [.42, .48]], [scarf, right]];
      for (const [m, us] of sets) row(m, us, [0, .4, .73, 1], .93);
      row(scarf, [...left, .35, .42, ...right], [1, 1.25, 1.58, 2], 1);
    }
  }

  if (open || dirt) {
    const face: Section = [.054, .13, .149];
    rings(ink, near ? [[-.118, .072, .083], [-.063, .096, .102], [.011, .118, .132], face] : [[-.11, .084, .11], face]);
    const cheek = (a: number, v: number): V => {
      const u = a * (1.88 + .42 * v ** 4), k = 1 - .18 * (1 - v) ** 3;
      return [.141 * k * sin(u), -.099 + .152 * v + .028 * (1 - v) * cos(u), .156 * k * cos(u)];
    };
    p.skin(name, basin ? leather : passenger ? colour : shell, steps(near ? 14 : 8, -1, 1), near ? [0, .25, .72, 1] : [0, .53, 1], cheek,
      (a, v) => { const [x, , z] = cheek(a, v); return [x, -.1 * (1 - v) ** 2, z]; }, !basin && passenger ? paint : undefined);
    if (dirt) {
      const rim: Section = [.054, w, d];
      rings(passenger ? colour : shell, [[.028, .141, .156], rim], passenger ? paint : undefined);
    }
    if (open) {
      rings(leather, [[.043, .14, .161], [.054, .143, .162], [.061, w, d]]);
      if (near) for (let i = 0; i < 32; i++) {
        const a = i * PI / 16;
        p.skin(name, 'wool', [a, a + .098], [.051, .053], (u, y) => [.144 * sin(u), y, -.163 * cos(u)], round);
      }
      wrap(); goggles();
    } else cross();
    strap();
  } else road();
  if (passenger) {
    radio();
    // A short peak and mouthpiece for the passenger looking down at the page.
    if (dirt) for (const { position: v, normal: n } of p.node(name).parts) for (let i = 2; i < v.length; i += 3) if (v[i] < -.125) {
      v[i] = -.125 + (v[i] + .125) * .75; n[i] /= .75;
      const k = Math.hypot(n[i - 2], n[i - 1], n[i]) || 1;
      n[i - 2] /= k; n[i - 1] /= k; n[i] /= k;
    }
  }

  // A long peak for the rider. The short one behind must clear the rider when the reader looks down.
  function cross() {
    const top = (u: number, v: number): V => {
      const t = abs(u), end = passenger ? .196 : .267;
      return [u * (.142 + .013 * v - .028 * v ** 3), .098 + .029 * sin(v * 2.38) - .046 * t ** 2 - .013 * v ** 4,
        -.081 - (end - .081) * v + t * t * .056];
    };
    const across = steps(near ? 10 : 6, -1, 1);
    p.skin(name, shell, across, near ? [0, .28, .62, .86, 1] : [0, .64, 1], top, Y);
    p.skin(name, flash, across, [0, 1], (u, v) => plus(top(u, 1), Y, -.011 * v), front, edge);
    for (const s of sides) {
      p.skin(name, colour, [0, 1], near ? [0, .28, .62, .86, 1] : [0, .64, 1], (u, v) =>
        plus(top(s, v), Y, -u * (.021 + .023 * (1 - v) ** 2 - .01 * v)), mul(X, s), paint);
      if (near) {
        stud(ink, [s * .142, .049, -.031], mul(X, s), .013);
        stud('metal_bright', [s * .147, .049, -.031], mul(X, s), .006);
        p.skin(name, colour, [0, 1], [.31, .62, .86, 1], (u, v) => plus(top(s * (.67 - .23 * v + .13 * u * v), v), Y, .002), Y, paint);
      }
    }
    // One bent lens with a notch for the nose. Black foam, raised frame, lens set down in it.
    const lens = (a: number, v: number, r = 0, lift = 0): V => {
      const t = abs(a), notch = max(0, 1 - t * 3.4), end = max(0, (t - .79) * 4.76);
      return [(.121 + r) * a * (1 - .046 * v * v), .015 + v * (.033 + r - .012 * end) + .015 * notch * (1 - v) - .004 * t,
        -.181 + .091 * t * t - lift + .004 * v * v];
    };
    const us = near ? [-1, -.78, -.55, -.28, 0, .28, .55, .78, 1] : [-1, -.72, -.3, 0, .3, .72, 1];
    const vs = near ? [-1, 0, 1] : [-1, 1];
    p.skin(name, sand || shape === 'trail' ? 'iridium' : 'visor', us, vs, (a, v) => lens(a, v), (a, v) => [1.46 * a, v * .3, -1]);
    const rail = (m: string, rim: number[][]) => {
      const js = rim.map((_, j) => j), uv = m === flash ? edge : undefined;
      for (const s of sides) {
        p.skin(name, m, us, js, (u, j) => lens(u, s, ...rim[j]), u => [u, s * .48, -1], uv);
        p.skin(name, m, vs, js, (v, j) => lens(s, v, ...rim[j]), mul(X, s), uv);
      }
    };
    rail(flash, near ? [[0, 0], [.003, .005], [.012, .004], [.015, -.012]] : [[0, 0], [.015, -.005]]);
    if (near) rail(ink, [[.015, -.012], [.015, -.039]]);
    p.skin(name, ink, [-1, 0, 1], [0, 1], (u, v) => [.042 * u * (1 - .72 * v), -.054 + .066 * v - .011 * abs(u), -.201 + .029 * abs(u) + .015 * v], front);
    // Air behind the chin bar. The cheeks turn into a flat at the mouthpiece.
    const chin = (u: number, v: number): V => {
      const t = abs(u), f = min(1, t * 1.4);
      return [u * (.198 - .062 * t ** 2) * (.91 + .105 * v), -.127 + .066 * v + (.021 + .022 * v) * t * t + .025 * max(0, 1 - 3 * t) * v,
        -.225 + .215 * t * t + .025 * (1 - v) ** 2 + .007 * f];
    };
    const path = steps(near ? 10 : 8, -1, 1);
    const band = (m: string, v: number[], uv?: UV) => p.skin(name, m, path, v, (a, t) =>
      chin(a, t === 1 ? .09 + .22 * abs(a) : t === 2 ? .23 + .6 * abs(a) : t === 3 ? 1 : 0),
    (a, t) => [2.8 * a, .28 * t - .78, -1], uv);
    band(shell, [0, 1]); band(colour, [1, 2], paint); band(shell, [2, 3]);
    for (const s of sides) {
      const lip = s < 0 ? 0 : 1;
      p.skin(name, ink, path, [0, 1], (a, v) => plus(chin(a, lip), Z, v * .068 * (1 - a * a)), mul(Y, s));
      if (near) for (let i = 0; i < 3; i++) {
        const a = .51 + .078 * i;
        p.skin(name, ink, [0, 1], [0, 1], (u, v) =>
          plus(chin(s * (a + .045 * u + .076 * v), .35 + v * .245), [s, 0, -1], .004), mul(X, s));
      }
    }
    grille(-.081, -.231, .047, .033);
    if (sand) wrap();
  }

  function grille(y: number, z: number, w: number, h: number) {
    const panel = (u: number, v: number, inset = 0): V => [u * w * (.9 + .1 * v), y + h * v, z + .007 * u * u - .004 * v + inset];
    const path = [-1, 0, 1];
    p.skin(name, ink, path, [-1, 1], (u, v) => panel(u, v), front);
    if (!near) return;
    for (const s of sides) {
      p.skin(name, ink, path, [0, 1], (u, t) => panel(u, s, t * .019), mul(Y, s));
      p.skin(name, ink, [-1, 1], [0, 1], (v, t) => panel(s, v, t * .021), mul(X, s));
    }
    for (const v of [-.57, 0, .57]) p.skin(name, dirt ? flash : 'metal_bright', [-.72, 0, .72], [v - .065, v + .082],
      (u, a) => panel(u, a, -.0035), front, dirt ? edge : undefined);
  }

  function road() {
    // All the paint shares vertices with the chin piece. On a tucked rider the underside is in full view.
    const cheek = (a: number, j: number): V => {
      const s = sin(a), c = cos(a), back = (1 - c) * .5;
      const rise = .056 * back ** 2 + .009 * sin(a) ** 2 - .007 * sin(2 * a) ** 2;
      const row: Section[] = [[-.117, .002, .002], [-.129 + .035 * back, .092, .112, -.03],
        [-.12 + .036 * back, .114, .14, -.035], [-.096 + rise, w - .004, .168, -.024],
        [-.071 + rise, w + .002, .174, -.018], [-.065 + rise, w + .002, .175, -.018],
        [.019, w + .003, d + .013, -.009], [.054, w, d]];
      const [y, x, r, z = 0] = row[j];
      return [x * s, y, -r * c + z];
    };
    const course = (m: string, js: number[], uv?: UV) => p.skin(name, m, around, js, cheek,
      (a, j) => [sin(a), [-8, -2, -1, -.37, -.14, -.09, .06, .1][j], -cos(a)], uv, 1, true);
    course(ink, [0, 1, 2]); course(shell, [2, 3]); course(passenger ? flash : colour, [3, 4], passenger ? edge : paint);
    if (near) course(ink, [4, 5]);
    course(shell, [near ? 5 : 4, 6, 7]);

    const spoiler = (a: number, v: number): V => {
      const k = cos(a), wing = max(0, 1 - (a / 1.23) ** 2);
      return [(w + .004 * v) * sin(a), .032 + .016 * k + .024 * v * wing, (d - .009 + .039 * v) * k];
    };
    const lip = steps(near ? 10 : 6, -1.2, 1.2);
    p.skin(name, colour, lip, [0, 1], spoiler, Y, paint);
    p.skin(name, ink, lip, [0, 1], (a, v) => plus(spoiler(a, v), Y, -.013), mul(Y, -1));
    p.skin(name, flash, lip, [0, 1], (a, v) => plus(spoiler(a, 1), Y, -.013 * v), Z, edge);
    for (const s of sides) p.skin(name, ink, [0, 1], [0, 1], (u, v) => plus(spoiler(s * 1.2, u), Y, -.013 * v), mul(X, s));

    const lens = (a: number, v: number): V => {
      const k = cos(a), bulge = 1 - .026 * v * v;
      return [(w + .011) * sin(a) * bulge, .013 + v * ((race ? .026 : .033) + .014 * k), -.184 * k * bulge - .018 + .011 * v];
    };
    const u = steps(near ? 12 : 8, -1.45, 1.45);
    p.skin(name, 'visor', u, near ? [-1, -.33, .53, 1] : [-1, 1], lens, (a, v) => [sin(a), .23 * v + .19, -cos(a)]);
    p.skin(name, passenger ? ink : flash, u, [.74, 1], (a, v) => plus(lens(a, v), Z, -.002), round, passenger ? undefined : edge);
    for (const s of sides) {
      p.skin(name, ink, u, [s, s * 1.21], lens, round);
      p.skin(name, ink, [0, 1], [-1, 1], (a, v) => plus(lens(s * 1.45, v), Z, .049 * a), mul(X, s));
      if (!near) continue;
      const at: V = [s * (w + .009), .013, -.026];
      stud(ink, at, mul(X, s), .023);
      stud('metal_bright', plus(at, X, .005 * s), mul(X, s), .012);
      p.skin(name, shell, [.95, 1.24, 1.53], [-1, 1], (a, v) => plus(lens(a * s, -.37 + .135 * v), X, s * (.003 + .034 * max(0, a - 1.24))), mul(X, s));
      stud(ink, plus(lens(s, -.37), X, .004 * s), mul(X, s), .006);
    }
    if (near) for (const s of sides) {
      const slot = (u: number, v: number): V => {
        const a = .41 + .32 * u + .074 * v, y = .067 + .007 * v + .007 * u;
        return [s * w * sin(a), y, -d * cos(a) - .002];
      };
      p.skin(name, ink, [0, .5, 1], [0, 1], slot, front);
    }
    grille(-.075, -.205, .041, .021);
  }

  function radio() {
    const z = open ? -.19 : dirt ? -.235 : -.213;
    const lead: V[] = [[-.148, -.035, -.007], [-.149, -.062, -.083], [-.114, -.072, z * .76], [-.06, -.074, z]];
    const hub: V = [-.135, -.031, .007];
    if (near) {
      const rim = [[0, 1], [.76, 1], [1, .57], [1, -.54], [.68, -1], [-.55, -1], [-1, -.41], [-1, .45], [-.64, 1], [0, 1]];
      const side = [[0, .88], [.016, 1], [.024, .85], [.024, .001]];
      p.skin(name, ink, rim.map((_, j) => j), [0, 1, 2, 3], (i, j) =>
        [hub[0] - side[j][0], hub[1] + rim[i][1] * .023 * side[j][1], hub[2] + rim[i][0] * .042 * side[j][1]], mul(X, -1), undefined, 1, true);
      stud('metal_bright', [-.159, -.032, -.01], mul(X, -1), .01);
      p.box(name, 'metal_bright', [-.16, -.03, .019], [.004, .005, .022]);
    } else p.box(name, ink, [-.144, -.032, .004], [.029, .044, .081]);
    for (let i = 1; i < lead.length; i++) p.tube(name, ink, lead[i - 1], lead[i], .005, near ? 5 : 3);
    p.lathe(name, ink, lead[3], X, [[-.017, .007], [-.009, .018], [.018, .018], [.027, .002]], near ? 8 : 4);
    if (near) {
      const cord = (t: number): V => [-.143 + .01 * cos(t * PI * 8) + .042 * t ** 3, -.049 - t * .098, .029 + .01 * sin(t * PI * 8) - .055 * t ** 2];
      p.skin(name, ink, steps(22), [-1, 1], (t, u) => plus(cord(t), Y, u * .003), a => [-1, 0, sin(a * PI * 8)]);
    }
  }
}

/** The knot belongs to the collar so turning to look round a bend can't drag the tails through a shoulder. */
export function muffler(p: Press, root: string, passenger: boolean, loose: boolean) {
  if (p.lod === 2) return;
  const name = root + 'chest', m = passenger ? 'wool' : 'worsted', trim = passenger ? 'worsted' : 'wool', n = p.count(12, 10, 6);
  const tie: V = loose ? KNOT : [0, .514, .111];
  p.skin(name, m, steps(n, -PI, PI), p.lod ? [0, .47, 1] : [0, .28, .63, 1], (a, v) => {
    const r = .096 + .032 * sin(v * PI);
    return [r * sin(a), .477 + .08 * v - .009 * sin(2 * a), -.006 - r * cos(a)];
  }, (a, v) => [sin(a), 2 * v - 1, -cos(a)], undefined, .88, true);
  p.lathe(name, m, tie, [.31, .87, -.41], [[-.036, .011], [-.013, .037], [.014, .033], [.036, .012]], p.lod ? 5 : 6);
  if (!loose) return; // The Sidekick's long silk and woollen ends have their own pivots.
  const ends = root + 'scarf';
  for (const s of sides) {
    const tail = (u: number, v: number): V => {
      const x = .032 * u * (.55 + .45 * v) + (.09 + s * .033) * v, z = (.202 + .042 * s) * v;
      const twist = .34 + v * (s * .87 - .53);
      return [x + .02 * v - .022 * u * (1 - cos(twist)), (.011 + s * .018) * v + .013 * sin(v * 7 + s) * v + .034 * u * sin(twist) - .006 * u * u, z];
    };
    const ribbon = (m: string, values: number[]) => p.skin(ends, m, [-1, 1], values, tail, Y);
    if (p.lod) ribbon(m, [0, .42, .71, 1]);
    else {
      ribbon(m, [0, .3, .55, .8]); ribbon(trim, [.8, .86]); ribbon(m, [.86, .91]); ribbon(trim, [.91, .94]); ribbon(m, [.94, 1]);
    }
  }
}
