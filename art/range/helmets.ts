/** The shed's motorbike helmets. Local to the head joint, looking along -Z. */
import { type Press, type V, type UV, O, X, Y, Z, mul, plus, steps } from './press.ts';
import { KNOT } from '../../src/gfx/shed/bikes.ts';

export type Helmet = 'basin' | 'jet' | 'ace' | 'scramble' | 'dune' | 'cross' | 'trail' | 'raid' | 'club' | 'race' | 'mirror' | 'sport' | 'tour' | 'flip' | 'colander' | 'bowl';
export const helmetMaterials = {
  brass: { base: [.81, .406, .082] as V, metallic: .74, roughness: .32 },
  worsted: { base: [.019, .137, .089] as V, roughness: .94 },
  calf: { base: [.144, .051, .021] as V, roughness: .56 },
  iridium: { base: [.029, .18, .25] as V, roughness: .14, metallic: .84, clearcoat: 1 },
};

const { sin, cos, PI, abs, max, min } = Math, sides = [-1, 1], front = mul(Z, -1);

// Follow the same gold threads up both turns of the scarf. Each band ends where the next one begins.
function checks(dye: string[], pieces: number[][], rows: number[][], course: (ink: string, us: number[], vs: number[]) => void) {
  const [base, hem, thread] = dye, us = pieces.flatMap((a, i) => i ? a.slice(1) : a);
  for (const [i, vs] of rows.entries()) {
    if (i % 2) course(hem, us, vs);
    else for (const [j, u] of pieces.entries()) course(j % 2 ? thread : base, u, vs);
  }
}
const warp = [[-1.22, -1.13], [-1.13, -.8, -.49], [-.49, -.4], [-.4, 0, .34], [.34, .43], [.43, .79, 1.06], [1.06, 1.15]];
const round = (a: number): V => [sin(a), 0, -cos(a)];
type Section = [height: number, width: number, depth: number, back?: number];

const cookware = (shape: Helmet) => shape === 'colander' || shape === 'bowl';
export const muffled = (shape: Helmet) => cookware(shape) || shape === 'basin' || shape === 'jet' || shape === 'ace' || shape === 'dune' || shape === 'raid';
function yarn(shape: Helmet, passenger: boolean) {
  if (shape === 'dune' || shape === 'raid') return passenger ? ['mustard', 'serge', 'wool'] : ['wool', 'wax', 'mustard'];
  if (shape === 'ace' || shape === 'bowl') return ['serge', 'wool', 'mustard'];
  if (shape === 'jet' && !passenger) return ['mustard', 'serge', 'wool'];
  return passenger ? ['wool', 'worsted', 'mustard'] : ['worsted', 'wool', 'mustard'];
}

export function helmet(p: Press, name: string, shape: Helmet, passenger: boolean, stripe?: [number, number]) {
  const near = !p.lod, n = p.count(16, 12, 6);
  const pan = cookware(shape), colander = shape === 'colander';
  const basin = pan || shape === 'basin' || shape === 'ace', open = basin || shape === 'jet', clip = shape === 'scramble' || shape === 'dune';
  const sand = shape === 'raid' || shape === 'dune', dirt = clip || shape === 'cross' || shape === 'trail' || sand;
  const club = shape === 'club', touring = shape === 'tour' || shape === 'flip', race = shape === 'race' || shape === 'mirror';
  const shell = 'helmet', ink = 'kid', leather = 'calf', brass = 'brass', sport = shape === 'sport';
  const yarns = yarn(shape, passenger), [scarf, piping] = yarns;
  const w = club ? .146 : touring ? .143 : open || dirt ? .139 : .134, d = open || dirt ? .154 : sport ? .141 : .163;
  const h = club ? .17 : open ? .148 : dirt || touring ? .163 : sport ? .142 : .156;
  // The three plain patches at the foot of the livery. A drawing without a paint chart gets plain enamel.
  const colour = stripe ? 'paint' : 'scarlet', flash = stripe ? 'paint' : 'mustard';
  const paint: UV | undefined = stripe && (() => stripe), edge: UV | undefined = stripe && (() => [.84, .94]);
  // The enamel and the stripe meet on the same meridians. The racing stripe widens at the back.
  const arc = steps(near ? 8 : 6, 0, PI), quarter = n / 4;
  function hoop(a: number, b: number) {
    const t = club || shape === 'ace' ? .39 : open || clip ? .257 : .34 - .16 * cos(a);
    return Math.sign(b) * (abs(b) < 1 ? t * abs(b) : t + (PI / 2 - t) * (abs(b) - 1) / (quarter - 1));
  }
  const around = p.lod === 2 ? steps(n, -PI / 2, 1.5 * PI) : steps(n, -n / 2, n / 2).map(u =>
    abs(u) <= quarter ? hoop(0, u) : Math.sign(u) * (PI - hoop(PI, n / 2 - abs(u))));
  function rings(m: string, rows: Section[], uv?: UV, us = around) {
    const ring = (a: number, j: number): V => {
      const [y, x, r, z = 0] = rows[j]; return [x * sin(a), y, z - r * cos(a)];
    };
    p.skin(name, m, us, rows.map((_, j) => j), ring, (a, j) => {
      const u = ring(a, max(0, j - 1)), v = ring(a, min(rows.length - 1, j + 1));
      const x = rows[j][2] * sin(a), z = -rows[j][1] * cos(a);
      return [x * (v[1] - u[1]), x * (u[0] - v[0]) + z * (u[2] - v[2]), z * (v[1] - u[1])];
    }, uv, 1, us === around);
  }
  // From far away the opening is a row of the shell. No separate fittings.
  if (p.lod === 2) {
    const low: Section = [-.106, .111, .14, -.022], sill: Section = [-.024, w, .158, -.015], brow: Section = pan ? [.051, .165, .165] : [.051, w, d];
    rings(open ? scarf : shell, [low, sill]); rings(shape === 'mirror' ? 'iridium' : 'visor', [sill, brow], undefined, around.slice(0, 4));
    rings(colour, [sill, brow], paint, around.slice(3));
    if (pan) {
      rings('metal_bright', [brow, [.162, .093, .093], [.173, .002, .002]]);
      if (colander) for (const s of sides) p.skin(name, 'metal_bright', [-1, 1], 1, (a, t) => [s * (.145 + .075 * t), .082 + .014 * t + .011 * a, 0], front);
      return;
    }
    rings(passenger ? colour : shell, [brow, [.121, .1, .115], [h, .002, .002]], passenger ? paint : undefined);
    if (dirt) p.skin(name, colour, [-1, 0, 1], 1, (s, v) => [s * .14, .098 - .053 * s * s, -.045 - v * .192 + .046 * s * s], Y, paint);
    return;
  }

  function crown(m: string, across: number[], uv?: UV) {
    p.skin(name, m, across, arc, (u, a) => {
      const b = hoop(a, u); return [w * sin(b), .054 + (h - .054) * cos(b) * sin(a), -d * cos(b) * cos(a)];
    }, (u, a) => {
      const b = hoop(a, u); return [sin(b), w / (h - .054) * cos(b) * sin(a), -w / d * cos(b) * cos(a)];
    }, uv);
    // The last meridian closes in a fan at the ear. All its points are one vertex.
    const last = across.length - 1;
    if (abs(across[last]) === quarter) {
      const part = p.node(name).parts.at(-1)!, row = last * 6;
      part.index = part.index.filter((_, i) => i % row < row - 3).map(i => i % across.length === last ? last : i);
    }
  }
  if (pan) kitchen();
  else {
    for (const s of sides) crown(passenger ? colour : shell, steps(quarter - 1, s, s * quarter), passenger ? paint : undefined);
    if (club || shape === 'ace') {
      // Three ribbons over the crown, with a sliver of enamel between each pair.
      for (const side of sides) {
        crown(passenger ? shell : colour, [.72 * side, side], passenger ? undefined : paint);
        crown(passenger ? colour : shell, [.49 * side, .72 * side], passenger ? paint : undefined);
      }
      crown(flash, [-.49, 0, .49], edge);
    } else crown(passenger ? shell : colour, [-1, 0, 1], passenger ? undefined : paint);
  }

  // Second Wind raided the kitchen. Turn the lip and the foot first, then press out the bowl between them.
  function kitchen() {
    const steel = 'metal_bright', count = near ? 16 : 12, top = PI / 3, high = .068 + .111 * sin(top);
    p.lathe(name, colour, O, Y, [[.051, .134], [.054, .174], [.068, .16]], count, paint);
    p.lathe(name, steel, O, Y, near ? [[high, .08], [.181, .084], [.181, .068], [.166, .059], [.166, .001]] : [[high, .08], [.17, .001]], count);
    if (!colander) {
      // A knock on one side. The crease stops short of the rolled edge and the flat bottom.
      p.skin(name, steel, steps(count, -PI, PI), steps(near ? 4 : 3, 0, top), (a, b) => {
        const dent = max(0, 1 - 4.6 * (1 - cos(a - .72)) - 4.9 * (b - .565) ** 2);
        const r = .16 * cos(b) - .046 * dent;
        return [r * sin(a), .068 + .111 * sin(b) - .017 * dent, -r * cos(a)];
      }, Y, undefined, 1, true);
      return;
    }

    // Each little square of tin has a round hole. Stagger the punches. The cap shows through.
    rings('serge', [[.048, .138, .143], [.12, .132, .132], [.152, .056, .056]], undefined, steps(8, -PI, PI));
    const holes = count / 2, rows = near ? 2 : 1, pitch = PI / holes;
    for (let row = 0; row < rows; row++) for (let i = 0; i < holes; i++) {
      const centre = (2 * i + row) * pitch, b = (row + .5) * top / rows;
      const punch = (t: number, outside: number, normal: boolean): V => {
        const u = cos(t), v = sin(t), k = max(abs(u), abs(v));
        const a = centre + u * (outside ? pitch / k : .022 / (.16 * cos(b)));
        const h = b + v * (outside ? .5 * top / rows / k : .176);
        return normal ? [sin(a) * cos(h), 1.4 * sin(h), -cos(a) * cos(h)] : [.16 * cos(h) * sin(a), .068 + .111 * sin(h), -.16 * cos(h) * cos(a)];
      };
      p.skin(name, steel, steps(8, 0, 2 * PI), 1, (t, v) => punch(t, v, false), (t, v) => punch(t, v, true), undefined, 1, true);
    }
    for (const s of sides) {
      // Wire ears. The back of each loop stands higher than the front.
      const wire = (u: number, a: number): V => [s * cos(a) * sin(u), .89 * sin(a) - .46 * cos(a) * cos(u), -.46 * sin(a) - .89 * cos(a) * cos(u)];
      p.skin(name, steel, steps(4, 0, 2 * PI), steps(near ? 6 : 4, 0, PI), (a, u) =>
        plus([s * (.127 + .095 * sin(u)), .091 - .026 * cos(u) + .017 * sin(u), -.051 * cos(u)], wire(u, a), .01),
      (a, u) => wire(u, a), undefined, 1, true);
    }
  }

  // A press stud with a turned lip. The spindle points out of the shell.
  function stud(m: string, at: V, axis: V, r: number) {
    const large = r > .013;
    p.lathe(name, m, at, axis, large ? [[0, r], [.004, r * .88], [.005, .0002]] : [[0, r], [.004, .0002]], large ? 8 : 5);
  }

  // The old helmets have leather over the ears. The goggles have their own strap, outside the shell.
  function strap() {
    const back = steps(near ? 10 : 8, -2.1, 2.1), band = dirt ? .026 : .017;
    const elastic = (a: number, v: number): V => [.146 * sin(a), .012 + band * v, .163 * cos(a)];
    p.skin(name, dirt ? colour : leather, back, [-1, 1], elastic, a => [sin(a), 0, cos(a)], dirt ? paint : undefined);
    if (!near) return;
    for (const s of sides) {
      p.skin(name, dirt ? shell : ink, back, [.68 * s, .89 * s], (a, v) => {
        const [x, y, z] = elastic(a, v); return [x * 1.009, y, z * 1.009];
      }, a => [sin(a), 0, cos(a)]);
      const at: V = [.143 * s, .014, pan ? -.039 : -.046];
      if (!pan) p.box(name, ink, at, [.011, band * 2.35, .023]);
      stud(dirt ? shell : brass, plus(at, X, .005 * s), mul(X, s), .007);
    }
    p.box(name, ink, [0, .011, .163], [.035, .069, .011]);
    p.skin(name, dirt ? shell : leather, [-1, 1], [-1, 1], (x, y) => [.012 * x, .012 + .032 * y, .17], Z);
    if (shape !== 'ace') stud(dirt ? ink : brass, [0, .035, .172], Z, .0075);
  }

  function goggles() {
    // Two cupped lenses, soft leather against the cheek and a rolled brass edge.
    const a = steps(near ? 12 : 8, -PI, PI), padded = near || pan;
    for (const s of sides) {
      const rim = (m: string, ...profile: [radius: number, out: number][]) => {
        const at = (u: number, j: number): V => {
          const [r, t] = profile[j], x = r * cos(u), y = .69 * r * sin(u);
          if (pan) return [s * (.059 + .77 * x + .375 * t), .002 + .83 * r * sin(u), -.149 + .311 * x - .927 * t];
          return [s * (.058 + .927 * x + .375 * t), .014 + y + .109 * x, -.149 + .375 * x - .927 * t + .058 * y];
        };
        p.skin(name, m, a, profile.map((_, j) => j), at, (u, j) => {
          const k = m === 'visor' ? profile[j][0] * 6 : j === 0 ? 1.3 : .31;
          return [s * (.375 + k * cos(u)), k * sin(u), -.927 + .375 * k * cos(u)];
        }, undefined, 1, true);
      };
      if (padded) rim(ink, [.067, -.042], [.061, .012]);
      rim(shape === 'ace' ? 'metal_bright' : brass, [padded ? .061 : .065, padded ? .011 : -.027], [.057, .019], [.05, .019]);
      rim('visor', [.05, .019], [.0001, .025]);
      if (near) {
        // The chin strap goes under the ear, through the little brass buckle.
        if (pan) {
          const path = [[.145, .049, -.035], [.148, .001, -.04], [.141, -.056, -.05], [.111, -.084, -.064], [.062, -.106, -.079], [0, -.108, -.083]];
          p.skin(name, ink, [-1, 1], path.map((_, i) => i), (u, i) => [s * path[i][0], path[i][1], path[i][2] + .014 * u], (_, i) => [s * (5 - i), -max(0, i - 2), 0]);
          p.skin(name, brass, [-1, 1], [-1, 1], (u, v) => [s * .149, -.046 + .013 * v, -.049 + .018 * u], mul(X, s));
          p.skin(name, leather, [-1, 1], [-1, 1], (u, v) => [s * .151, -.046 + .008 * v, -.049 + .012 * u], mul(X, s));
          continue;
        }
        p.skin(name, ink, [-1, 1], [0, .55, 1], (u, v) => [s * (.145 - .028 * v * v), .014 - .117 * v, -.036 + .026 * v + .015 * u], mul(X, s));
        p.box(name, brass, [s * .138, -.054, -.019], [.007, .023, .039]);
        p.skin(name, leather, [-1, 1], [-1, 1], (u, v) => [s * .143, -.054 + .007 * v, -.019 + .014 * u], mul(X, s));
      }
    }
    p.box(name, leather, [0, .017, -.184], [pan ? .057 : .038, .017, .012]);
  }

  function wrap() {
    // Cut on the bias. The checks turn with the cloth, even where it is tucked in under the goggles.
    const fold = (u: number, v: number): V => {
      const a = u + .26 * (v - 1), nose = max(0, cos(a)), side = sin(a), ridge = sin(PI * v);
      const bias = sin(1.48 * a);
      const hem = -.099 + .012 * bias - .008 * nose, high = -.027 + .026 * nose ** 2 + .025 * nose ** 12 + .006 * side;
      const lap = -.06 + .035 * bias + .003 * nose;
      const y = v <= 1 ? hem + v * (lap - hem) : lap + (v - 1) * (high - lap);
      const r = .1 + .015 * nose + .011 * ridge * ridge - .035 * max(0, 1 - v);
      return [r * sin(a), y, -(r + nose * (.027 + .017 * v)) * cos(a) - .003 * sin(2 * PI * v)];
    };
    const course = (m: string, us: number[], vs: number[]) => p.skin(name, m, us, vs, fold,
      (u, v) => [sin(u + .26 * (v - 1)) + .14 * cos(u), -.46 * sin(2 * PI * v) + .19 * (v - 1), -cos(u + .26 * (v - 1))], undefined, .98);
    if (near) {
      // Only the upper turn can be seen above a desert chin guard.
      const panels = [[-1.73, -1.22], ...warp, [1.15, 1.72]];
      const rows = [[0, .28, .55], [.55, .73], [.73, 1, 1.25], [1.25, 1.36], [1.36, 1.67, 2]];
      checks(yarns, panels, sand ? rows.slice(2) : rows, course);
    } else {
      const arcs = steps(8, -1.75, 1.75);
      course(scarf, arcs, [0, .62]); course(piping, arcs, [.62, .94]); course(scarf, arcs, [.94, 1.5, 2]);
    }
  }

  if (open || dirt) {
    const face: Section = [.054, .13, .149];
    const inside = steps(8, -PI, PI);
    rings(muffled(shape) ? scarf : ink, [[-.114, .082, .094], [.012, .118, .132]], undefined, inside);
    rings(ink, [[.012, .118, .132], face], undefined, inside);
    const cheek = (a: number, v: number): V => {
      const u = a * (1.88 + .42 * v ** 4), k = 1 - .18 * (1 - v) ** 3;
      return [.141 * k * sin(u), -.099 + .152 * v + .028 * (1 - v) * cos(u), .156 * k * cos(u)];
    };
    p.skin(name, basin ? leather : passenger ? colour : shell, steps(near ? 12 : 8, -1, 1), near ? [0, .25, .72, 1] : [0, .53, 1], cheek,
      (a, v) => { const [x, , z] = cheek(a, v); return [x, -.1 * (1 - v) ** 2, z]; }, !basin && passenger ? paint : undefined);
    if (dirt) {
      const rim: Section = [.054, w, d];
      rings(passenger ? colour : shell, [[.028, .141, .156], rim], passenger ? paint : undefined);
    }
    if (open) {
      if (!pan) {
        rings(leather, [[.043, .14, .161], [.054, .143, .162], [.061, w, d]]);
        if (near) for (let i = 0; i < 32; i++) {
          const a = i * PI / 16;
          p.skin(name, 'wool', [a, a + .098], [.051, .053], (u, y) => [.144 * sin(u), y, -.163 * cos(u)], round);
        }
      }
      wrap(); goggles();
    } else cross();
    strap();
  } else road();
  if (passenger || touring) radio();
  if (passenger && (dirt || touring)) {
    // The reader leans down over the page. Shorten the mouthpiece or the outer screen, keeping the back and the knots put.
    const k = dirt ? .75 : .84;
    for (const { position: v, normal: n } of p.node(name).parts) for (let i = 2; i < v.length; i += 3) if (v[i] < -.125) {
      v[i] = -.125 + (v[i] + .125) * k; n[i] /= k;
      const length = Math.hypot(n[i - 2], n[i - 1], n[i]) || 1;
      n[i - 2] /= length; n[i - 1] /= length; n[i] /= length;
    }
  }

  // A long peak for the rider. The short one behind must clear the rider when the reader looks down.
  function cross() {
    const top = (u: number, v: number): V => {
      const t = abs(u), end = passenger ? .196 : clip ? .221 : .267;
      return [u * (.142 + .013 * v - .028 * v ** 3), .098 + (clip ? .014 : .029) * sin(v * 2.38) - .046 * t ** 2 - .013 * v ** 4,
        -.081 - (end - .081) * v + t * t * .056];
    };
    const across = steps(near ? 8 : 4, -1, 1);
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
        p.skin(name, m, vs, js, (v, j) => lens(s, v, ...rim[j]), (v, j) => [s * (j || m === ink ? 1 : .12), .21 * v, m === ink ? 0 : -1], uv);
      }
    };
    rail(flash, near ? [[0, 0], [.003, .005], [.012, .004], [.015, -.012]] : [[0, 0], [.015, -.005]]);
    if (near) rail(ink, [[.015, -.012], [.015, -.039]]);
    p.skin(name, ink, [-1, 0, 1], [0, 1], (u, v) => [.042 * u * (1 - .72 * v), -.054 + .066 * v - .011 * abs(u), -.201 + .029 * abs(u) + .015 * v], front);
    if (sand) wrap();
    if (clip) { guard(); return; }
    // Air behind the chin bar. The cheeks turn into a flat at the mouthpiece.
    const chin = (u: number, v: number): V => {
      const t = abs(u), f = min(1, t * 1.4);
      return [u * (.198 - .062 * t ** 2) * (.91 + .105 * v), -.127 + .066 * v + (.021 + .022 * v) * t * t + .025 * max(0, 1 - 3 * t) * v,
        -.225 + .215 * t * t + .025 * (1 - v) ** 2 + .007 * f];
    };
    const path = steps(near ? 8 : 6, -1, 1);
    const band = (m: string, v: number[], uv?: UV) => p.skin(name, m, path, v, (a, t) =>
      chin(a, t === 1 ? .09 + .22 * abs(a) : t === 2 ? .23 + .6 * abs(a) : t === 3 ? 1 : 0),
    (a, t) => [2.8 * a, .28 * t - .78, -1], uv);
    band(shell, [0, 1]); band(colour, [1, 2], paint); band(shell, [2, 3]);
    for (const s of sides) {
      const lip = s < 0 ? 0 : 1;
      p.skin(name, ink, path, [0, 1], (a, v) => plus(chin(a, lip), Z, v * (.068 - .06 * a * a)), mul(Y, s));
      if (near) for (let i = 0; i < 3; i++) {
        const a = .51 + .078 * i;
        p.skin(name, ink, [0, 1], [0, 1], (u, v) =>
          plus(chin(s * (a + .045 * u + .076 * v), .35 + v * .245), [s, 0, -1], .004), mul(X, s));
      }
    }
    grille(-.081, -.231, .047, .033);
  }

  // A moulding snapped to an open helmet. Daylight between the ribs, and a snap at either ear.
  function guard() {
    const slots = near ? [-1.37, -1, -.67, -.5, -.38, -.26, -.14, -.055, .055, .14, .26, .38, .5, .67, 1, 1.37] : steps(10, -1.37, 1.37);
    const guard = (a: number, v: number, inset = 0): V => {
      const c = cos(a), r = 1 - .044 * v * v - inset;
      return [.151 * sin(a) * r, -.05 - .029 * c + (.027 + .016 * c) * v, -.01 - .2 * c * r];
    };
    const panel = (u: number[], v: number[]) => p.skin(name, shell, u, v, guard, (a, t) => [sin(a), t * .5, -cos(a)]);
    if (!near) { panel(slots, [-1, 0, 1]); grille(-.078, -.214, .063, .022); return; }
    panel(slots, [-1, -.52]); panel(slots, [.52, 1]);
    for (let i = 0; i < slots.length - 1; i++) {
      const l = slots[i], r = slots[i + 1];
      if (i < 2 || i > 12 || i % 2) panel([l, r], [-.52, .52]);
      else {
        p.skin(name, ink, [l, r], [-.52, .52], (a, v) => guard(a, v, .054), round);
        for (const a of [l, r]) p.skin(name, shell, [0, .054], [-.52, .52], (k, v) => guard(a, v, k), X, undefined, .67);
      }
    }
    for (const s of sides) {
      const at = guard(1.23 * s, 0);
      stud(ink, at, mul(X, s), .015); stud('metal_bright', plus(at, X, s * .005), mul(X, s), .008);
      p.skin(name, colour, slots, [.75 * s, .95 * s], (a, t) => guard(a, t, -.012), round, paint);
    }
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
      const rise = club ? .017 * back : touring ? .041 * back : .056 * back ** 2 + .009 * sin(a) ** 2 - .007 * sin(2 * a) ** 2;
      const row: Section[] = [[-.121, .002, .002], [-.12 + .036 * back, .114, .14, -.035], [-.096 + rise, w - .004, .168, -.024],
        [-.071 + rise, w + .002, .174, -.018], [-.065 + rise, w + .002, .175, -.018],
        [.019, w + .003, d + .013, -.009], [.054, w, d]];
      const [y, x, r, z = 0] = row[j];
      return [x * s, y, -r * c + z];
    };
    const course = (m: string, js: number[], uv?: UV) => p.skin(name, m, around, js, cheek,
      (a, j) => [sin(a), [-8, -1, -.37, -.14, -.09, .06, .1][j], -cos(a)], uv, 1, true);
    course(ink, [0, 1]); course(shell, [1, 2]);
    course(club ? shell : passenger ? flash : colour, [2, 3], club ? undefined : passenger ? edge : paint);
    if (near) course(club ? colour : ink, [3, 4], club ? paint : undefined);
    course(passenger && touring ? colour : shell, [near ? 4 : 3, 5, 6], passenger && touring ? paint : undefined);
    if (club) return bubble();
    if (touring) {
      if (near) for (const s of sides) {
        // Follow the sides of the moulding down from the hinge to the trim below the jaw.
        const seam = (a: number, j: number): V => {
          const [x, y, z] = cheek(s * around[3 * quarter - 1], j), [u, , v] = cheek(s * PI / 2, j);
          const r = .24 + .15 * (j - 1) + .075 * a;
          return [x + r * (u - x) + .003 * s, y, z + r * (v - z)];
        };
        p.skin(name, ink, [0, 1], [1, 2, 3, 4, 5], seam, mul(X, s));
        if (shape === 'flip') p.box(name, ink, seam(.5, 3), [.01, .015, .029]);
      }
      return tour();
    }

    const spoiler = (a: number, v: number): V => {
      const k = cos(a), wing = max(0, 1 - (a / 1.23) ** 2);
      return [(w + .004 * v) * sin(a), .032 + .016 * k + (sport ? .011 : .024) * v * wing, (d - .009 + (sport ? .022 : .039) * v) * k];
    };
    const lip = steps(near ? 8 : 6, -1.2, 1.2);
    p.skin(name, colour, lip, [0, 1], spoiler, Y, paint);
    p.skin(name, ink, lip, [0, 1], (a, v) => plus(spoiler(a, v), Y, -.013), mul(Y, -1));
    p.skin(name, flash, lip, [0, 1], (a, v) => plus(spoiler(a, 1), Y, -.013 * v), Z, edge);
    for (const s of sides) p.skin(name, ink, [0, 1], [0, 1], (u, v) => plus(spoiler(s * 1.2, u), Y, -.013 * v), mul(X, s));

    const lens = (a: number, v: number): V => {
      const k = cos(a), bulge = 1 - .026 * v * v;
      return [(w + .011) * sin(a) * bulge, .013 + v * ((race ? .026 : .033) + .014 * k), -.184 * k * bulge - .018 + .011 * v];
    };
    const u = steps(near ? 10 : 6, -1.45, 1.45);
    p.skin(name, shape === 'mirror' ? 'iridium' : 'visor', u, near ? [-1, 0, 1] : [-1, 1], lens, (a, v) => [sin(a), .23 * v + .19, -cos(a)]);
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

  // The first full faces had a large, almost square window and press studs all round.
  function bubble() {
    const u = steps(near ? 10 : 6, -1, 1), v = near ? [-1, 0, 1] : [-1, 1];
    const lens = (a: number, t: number, rim = 0): V => {
      const q = a * (1.18 + .1 * rim), r = 1 - .038 * t * t;
      return [(.161 + .002 * rim) * sin(q) * r, .012 + t * (.058 + .008 * rim - .006 * a ** 6), -.201 * cos(q) * r - .008 + .007 * t];
    };
    p.skin(name, 'visor', u, v, lens, (a, t) => [sin(1.18 * a), .29 * t + .15, -cos(1.18 * a)]);
    for (const s of sides) {
      p.skin(name, ink, u, [0, 1], (a, t) => lens(a, s, t), a => round(1.18 * a));
      p.skin(name, ink, v, [0, 1], (a, t) => lens(s, a, t), mul(X, s));
      if (!near) continue;
      for (const t of sides) stud('metal_bright', lens(s, .81 * t), mul(X, s), .009);
      stud('metal_bright', [s * .037, .086, -.155], front, .008);
    }
    if (near) for (let i = -2; i <= 2; i++) {
      const a = i * .151, at: V = [.128 * sin(a), -.085, -.192 + .028 * abs(a)];
      p.lathe(name, ink, at, round(a), [[0, .007], [.001, .0002]], 6);
    }
  }

  // A short tinted screen behind a clear one. The moving jaw of the flip-up meets the temple hinge.
  function tour() {
    const flip = shape === 'flip', u = steps(near ? 10 : 6, -1.45, 1.45), v = near ? [-1, 0, 1] : [-1, 1];
    const lens = (a: number, t: number, lift = 0): V => {
      const c = cos(a), k = 1 - .036 * t * t, r = .153 + lift;
      return [r * k * sin(a), .01 + t * (.038 + (flip ? .025 : .017) * c), -(.191 + lift) * k * c - .018 + .01 * t];
    };
    p.skin(name, 'wool', u, [-1, .25], lens, round, undefined, .5);
    const tint = (a: number, t: number) => lens(a, t < 0 ? t * (.55 - .33 * max(0, 1 - abs(a) * 2.7)) : t, .003);
    p.skin(name, 'visor', u, v, tint, (a, t) => [sin(a), .21 * t + .12, -cos(a)]);
    if (near) p.skin(name, 'lamp_glass', u, v, (a, t) => lens(a, t, .007), (a, t) => [sin(a), .41 * t + .17, -cos(a)]);
    for (const s of sides) {
      p.skin(name, ink, u, [0, 1], (a, k) => lens(a, s * (1 + .14 * k), .007 - .012 * k), a => [sin(a), .37 * s, -cos(a)]);
      if (!near) continue;
      const at: V = [s * .15, .007, -.032];
      stud(ink, at, mul(X, s), flip ? .03 : .024);
      stud('metal_bright', plus(at, X, s * .005), mul(X, s), .017);
      stud(ink, plus(at, X, s * .01), mul(X, s), .009);
      p.skin(name, ink, [0, .5, 1], [0, 1], (t, j) => {
        const x = .033 + .049 * t, y = .095 + .009 * j - .014 * t;
        return [s * x, y, -d * Math.sqrt(1 - (x / w) ** 2 - ((y - .054) / (h - .054)) ** 2) - .002];
      }, front);
      // A pair of vents just below the broad end of the stripe.
      const back = [s * .045, s * .22, s * .39, s * .54];
      const cowl = (a: number, t: number): V => {
        const r = t === 0 || t === 3 ? .155 : .171, y = [.028, .033, .047, .057][t] + .01 * abs(a);
        return [.86 * r * sin(a), y, r * cos(a)];
      };
      p.skin(name, ink, back, [0, 1, 2], cowl, Z);
      p.skin(name, flash, back, [2, 3], cowl, Y, edge);
      for (const a of [back[0], back[3]]) p.skin(name, ink, [1, 2], [0, 1], (i, k) => plus(cowl(a, i), Z, -.02 * k), mul(X, s));
    }
    grille(-.081, -.201, .037, .017);
  }

  function radio() {
    const z = open ? -.19 : dirt ? -.235 : -.213;
    const lead: V[] = [[-.148, -.035, -.007], [-.149, -.062, -.083], [-.114, -.072, z * .76], [passenger ? -.06 : -.086, -.074, passenger ? z : z + .034]];
    const hub: V = [-.135, -.031, .007];
    if (near) {
      const rim = [[.73, 1], [1, .46], [1, -.55], [.7, -1], [-.68, -1], [-1, -.48], [-1, .48], [-.68, 1], [.73, 1]];
      p.skin(name, ink, rim.map((_, j) => j), [0, 1, 2], (i, j) => {
        const r = j === 2 ? .001 : j ? .91 : 1;
        return [hub[0] - (j ? .024 : 0), hub[1] + rim[i][1] * .023 * r, hub[2] + rim[i][0] * .042 * r];
      }, (i, j) => [j ? -1 : -.2, j ? 0 : rim[i][1], j ? 0 : rim[i][0]], undefined, 1, true);
      stud('metal_bright', [-.159, -.032, -.01], mul(X, -1), .01);
      p.skin(name, 'metal_bright', [-1, 1], [-1, 1], (a, v) => [-.16, -.03 + .003 * a, .019 + .011 * v], mul(X, -1));
    } else p.box(name, ink, [-.144, -.032, .004], [.029, .044, .081]);
    // Bend a single arm round the jaw, from the ear to the sponge on the microphone.
    const boom = (a: number, i: number): V => [cos(.43 * i) * cos(a), sin(a), sin(.43 * i) * cos(a)];
    p.skin(name, ink, steps(4, 0, 2 * PI), [0, 1, 2, 3], (a, i) => plus(lead[i], boom(a, i), .006), boom, undefined, 1, true);
    p.lathe(name, ink, lead[3], X, [[-.017, .007], [-.009, .018], [.018, .018], [.027, .002]], near ? 6 : 4);
    if (near && passenger) {
      // The last turn goes into the collar before it reaches the upper arm.
      const cord = (t: number): V => [-.148 + .009 * cos(t * PI * 6) + .05 * t ** 3, -.049 - t * .078, .023 + .011 * sin(t * PI * 6) - .046 * t ** 2];
      p.skin(name, ink, steps(16), [-1, 1], (t, u) => plus(cord(t), Y, u * .003), a => [.44 * a - cos(a * PI * 6), 0, .88 * a * a - sin(a * PI * 6)]);
    }
  }
}

/** The knot belongs to the collar so turning to look round a bend can't drag the tails through a shoulder. */
export function muffler(p: Press, root: string, shape: Helmet, passenger: boolean, loose: boolean) {
  if (p.lod === 2 || !muffled(shape)) return;
  const name = root + 'chest', yarns = yarn(shape, passenger), [m, trim] = yarns;
  const tie: V = loose ? KNOT : [0, .508, .112];
  const roll = (u: number, v: number): V => {
    const a = u - .33 * (v - .5), front = max(0, cos(a));
    const r = .097 + (.035 + .013 * front * front) * sin(v * PI);
    return [r * sin(a), .478 + .105 * v - .018 * sin(2 * a) + .022 * front * v, -.009 - (r + .017 * front) * cos(a)];
  };
  const course = (ink: string, us: number[], vs: number[]) => p.skin(name, ink, us, vs, roll,
    (u, v) => [sin(u - .33 * (v - .5)), 2 * v - 1.1 - .22 * sin(v * PI * 4), -cos(u - .33 * (v - .5))], undefined, .94);
  if (p.lod) course(m, steps(10, -PI, PI), [0, .5, 1]);
  else {
    const panels = [[-PI, -2.5, -1.86, -1.22], ...warp, [1.15, 1.84, 2.5, PI]];
    checks(yarns, panels, [[0, .23], [.23, .34], [.34, .56], [.56, .64], [.64, .83, 1]], course);
  }
  p.lathe(name, m, tie, [.31, .87, -.41], [[-.036, .011], [-.013, .037], [.014, .033], [.036, .012]], p.lod ? 5 : 6);
  if (!loose) return; // The Sidekick's long silk and woollen ends have their own pivots.
  const ends = root + 'scarf';
  for (const s of sides) {
    const tail = (u: number, v: number): V => {
      const x = .032 * u * (.55 + .45 * v) + (.099 + s * .026) * v, z = (.155 + .035 * s) * v;
      const twist = .34 + v * (s * .87 - .53);
      const end: V = [x + .02 * v - .022 * u * (1 - cos(twist)), (.011 + s * .018) * v + .013 * sin(v * 7 + s) * v + .034 * u * sin(twist) - .006 * u * u, z];
      // Shorter on the push bike. One has to clear the pumping shoulder and the other the rider behind the basket.
      return cookware(shape) ? [.9 * end[0], end[1] + .23 * z, .68 * z] : end;
    };
    const ribbon = (m: string, values: number[]) => p.skin(ends, m, [-1, 1], values, tail, Y);
    if (p.lod) ribbon(m, [0, .42, .71, 1]);
    else {
      ribbon(m, [0, .3, .55, .8]); ribbon(trim, [.8, .86]); ribbon(m, [.86, .91]); ribbon(trim, [.91, .94]); ribbon(m, [.94, 1]);
    }
  }
}
