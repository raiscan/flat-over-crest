/**
 * The other tyres of a motorbike. What the picture does to a car's tyre (`TREAD` in car.ts) needs one flat tread of one size on all wheels; a bike's is round, and it has a
 * large thin one in front and a small fat one behind. So each bike keeps the tyres it was drawn with, and the two other kinds are shapes made while it loads: knobs, a smooth
 * round one with slanted grooves, and small blocks with cuts and studs. Metres, in the wheel's own frame: x across, turning about it.
 */
import type { CarSpec } from '../contracts.ts';
import { Shape, type At, type V3 } from './farmtyres.ts';
import type { Node, Part } from './glb.ts';

const { PI, sin, cos, sqrt, hypot, round, min, sign } = Math;
interface Size { /** radius, half the width, the rim below it */ r: number; half: number; rim: number }
/** how far out the tread lies, from the middle (0) to the edge (1): round, so that it still stands on it in a bend */
const crown = ({ r, half }: Size, x: number) => r - 0.72 * half * (1 - sqrt(1 - 0.94 * x * x));
/** in the picture the lettering of the side wall lies between the bead and the shoulder, the tread in the middle: where that is for a place on the tread */
const across = (x: number) => (x > 0.86 ? 0.2 + (1 - x) / 0.14 * 0.1 : x > 0.56 ? 0.3 + (0.86 - x) / 0.3 * 0.1 : 0.4 + (0.56 - x) / 0.56 * 0.1);
/** a place, or a direction, at the angle a; the picture begins at the front of the wheel */
const at = (r: number, x: number, a: number): V3 => [x, r * sin(a), -r * cos(a)];
const STEPS = [52, 26, 14], unit = (v: V3): V3 => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, mix = (o: V3, ...to: [V3, number][]): V3 => [0, 1, 2].map(k => to.reduce((s, [v, f]) => s + v[k]! * f, o[k]!)) as V3;

/** from bead to bead, the tread lying `deep` below the crown; `edge`: how far it goes across, 1 all the way */
function carcass(s: Shape, z: Size, level: number, deep: number, light: number) {
  const wall = min(0.033, 0.45 * (z.r - z.rim)), top = level > 1 ? [0.8, 0.4, 0] : [0.92, 0.78, 0.6, 0.4, 0.2, 0], half: [r: number, x: number, v: number, light: number][] = [[z.rim - 0.005, 0.68, 0, 90], ...(level > 1 ? [] : [[z.rim + 0.36 * wall, 0.9, 0.1, 200] as [number, number, number, number]]), [z.rim + wall, 1, 0.2, 235], ...top.map(x => [crown(z, x) - deep, x, across(x), x > 0.85 ? 215 : light] as [number, number, number, number])];
  const line = [...half.map(([r, x, v, l]) => [r, -x, v, l]), ...half.slice(0, -1).reverse().map(([r, x, v, l]) => [r, x, 1 - v, l])] as [number, number, number, number][], n = STEPS[level]!;
  const look = line.map((_, i): At => { const a = line[Math.max(0, i - 1)]!, b = line[min(line.length - 1, i + 1)]!, dr = b[0] - a[0], dx = (b[1] - a[1]) * z.half, l = hypot(dr, dx) || 1; return [dx / l, -dr / l]; });
  const rows = line.map(([r, x, v, l], i) => Array.from({ length: n + 1 }, (_, j) => { const a = j / n * 2 * PI; return s.add(at(r, x * z.half, a), at(look[i]![0], look[i]![1], a), j / n, v, l, r > z.rim + wall ? 90 : 60); }));
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < n; j++) s.quad(rows[i - 1]![j]!, rows[i]![j]!, rows[i]![j + 1]!, rows[i - 1]![j + 1]!);
}
/** where something stands on the tread: the place, outwards, across and along the road there */
function stand(z: Size, x: number, a: number, off = 0): [V3, V3, V3, V3] {
  const e = 0.01, b = min(1, Math.abs(x)), slope = (crown(z, min(1, b + e)) - crown(z, Math.max(0, b - e))) / (2 * e * z.half) * sign(x || 1), l = hypot(1, slope), out = at(1 / l, -slope / l, a), side = at(slope / l, 1 / l, a), on: V3 = [0, cos(a), sin(a)];
  return [mix(at(crown(z, b), x * z.half, a), [out, off]), out, side, on];
}
/** a block of rubber, turned a little about its foot, a bit wider there than on top; from further away without its flanks */
function block(s: Shape, z: Size, x: number, a: number, wide: number, long: number, high: number, turn: number, bare = false) {
  const [o, out, side, on] = stand(z, x, a), u = mix([0, 0, 0], [side, cos(turn)], [on, sin(turn)]), v = mix([0, 0, 0], [side, -sin(turn)], [on, cos(turn)]);
  const top = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => mix(o, [u, i! * wide], [v, j! * long])), foot = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => mix(o, [u, i! * wide * 1.12], [v, j! * long * 1.12], [out, -high]));
  const [p, q, r, t] = top.map(c => s.add(c, out, 0.5, 0.55, 240, 50)) as [number, number, number, number]; s.quad(p, q, r, t);
  for (const [i, n] of [[0, mix([0, 0, 0], [v, -1])], [2, v], ...(bare ? [] : [[1, u], [3, mix([0, 0, 0], [u, -1])]])] as [number, V3][]) { const k = (i + 1) % 4, d = unit(mix(n, [out, 0.15])); s.quad(s.add(top[i]!, d, 0.5, 0.55, 190, 90), s.add(top[k]!, d, 0.5, 0.55, 190, 90), s.add(foot[k]!, d, 0.5, 0.55, 110, 200), s.add(foot[i]!, d, 0.5, 0.55, 110, 200)); }
}
/** knobs with a lot of air between them: a pair in the middle, one beside it, one on the shoulder */
function knobs(z: Size, level: number): Part[] {
  const s = new Shape('tyre'), high = min(0.013, 0.26 * z.half + 0.004); carcass(s, z, level, high, 120);
  const n = level > 1 ? 14 : round(z.r * 2 * PI / 0.084), step = 2 * PI / n, long = 0.0155;
  for (let j = 0; j < n; j++) { const a = j * step;
    if (level > 1) { block(s, z, 0, a, z.half * 0.62, 0.026, high, 0, true); continue; }
    for (const o of [-1, 1]) { block(s, z, 0.25 * o, a + (o > 0 ? 0 : step / 2), z.half * 0.2, long, high, 0.2 * o, level > 0); block(s, z, 0.6 * o, a + (o > 0 ? step / 2 : 0), z.half * 0.13, long * 0.9, high, -0.3 * o, level > 0); block(s, z, 0.9 * o, a + (o > 0 ? 0.12 : 0.62) * step, z.half * 0.13, long, high * 0.9, 0.1 * o, level > 0); } }
  return [s.part];
}
/** smooth and round; the grooves run from beside the middle to the shoulder and point the way the water has to go */
function smooth(z: Size, level: number): Part[] {
  const s = new Shape('tyre'), cut = new Shape('slick'); carcass(s, z, level, 0, 240); if (level > 1) return [s.part];
  const n = round(z.r * 2 * PI / 0.115), off = [0.0006, 0.0014][level]!, slant = 1.5 * z.half / z.r;
  for (const o of [-1, 1]) for (let j = 0; j < n; j++) { const a0 = (j + (o > 0 ? 0 : 0.5)) / n * 2 * PI, parts = level ? 3 : 6; let last: number[] | null = null;
    for (let i = 0; i <= parts; i++) { const f = i / parts, x = 0.16 + 0.7 * f, wide = 0.0042 * (0.35 + 0.65 * sqrt(sin(PI * min(0.93, Math.max(0.07, f))))), [p, out, , on] = stand(z, x * o, a0 + slant * (x - 0.16), off), row = [-1, 1].map(k => s2(cut, mix(p, [on, k * wide]), out)); if (last) cut.quad(last[0]!, last[1]!, row[1]!, row[0]!); last = row; } }
  return [s.part, cut.part];
}
const s2 = (s: Shape, p: V3, n: V3) => s.add(p, n, 0, 0, 40, 30);
/** many small blocks, two cuts through each, and a steel stud in every other one */
function studs(z: Size, level: number): Part[] {
  const s = new Shape('tyre'), cut = new Shape('slick'), pin = new Shape('steel_worn'), high = min(0.0085, 0.16 * z.half + 0.003); carcass(s, z, level, high, 130);
  const n = level > 1 ? 18 : round(z.r * 2 * PI / 0.056), step = 2 * PI / n, rows = z.half > 0.075 ? [-0.86, -0.52, -0.175, 0.175, 0.52, 0.86] : [-0.8, -0.28, 0.28, 0.8], wide = z.half * (rows.length > 4 ? 0.125 : 0.2), long = 0.0185;
  for (let j = 0; j < n; j++) { if (level > 1) { block(s, z, 0, j * step, z.half * 0.7, 0.028, high, 0, true); continue; }
    rows.forEach((x, k) => { const a = (j + (k % 2) * 0.5) * step, turn = 0.16 * sign(x); block(s, z, x, a, wide, long, high, turn, level > 0); const [o, out, side, on] = stand(z, x, a, 0.0005);
      if (!level) for (const c of [-0.42, 0.42]) { const m = mix(o, [on, c * long]), [p, q, r, t] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, h]) => s2(cut, mix(m, [side, i! * wide * 0.94], [on, h! * 0.0011 + i! * wide * 0.94 * turn]), out)) as [number, number, number, number]; cut.quad(p, q, r, t); }
      if ((j + k) % 2) return; const big = level ? 0.0046 : 0.0034, ring = Array.from({ length: level ? 4 : 6 }, (_, i) => { const b = i / (level ? 4 : 6) * 2 * PI; return mix(o, [out, 0.0014], [side, big * cos(b)], [on, big * sin(b)]); }), mid = pin.add(mix(o, [out, 0.0022]), out, 0, 0, 255, 0), rim = ring.map(q => pin.add(q, out, 0, 0, 235, 10)); rim.forEach((q, i) => pin.tri(mid, q, rim[(i + 1) % rim.length]!)); }); }
  return [s, cut, pin].map(q => q.part).filter(p => p.index.length);
}
/** the ring on both side walls that says which tyres somebody has picked */
function ring(material: string, z: Size, level: number): Part {
  const s = new Shape(material), n = STEPS[level]!, wall = min(0.033, 0.45 * (z.r - z.rim)), low = z.rim + wall * 0.62, off = [0.0016, 0.004, 0.008][level]!, wide = level > 1 ? 0.013 : 0.0085;
  for (const o of [-1, 1]) { const rows = [low, low + wide].map(r => Array.from({ length: n + 1 }, (_, j) => { const a = j / n * 2 * PI, k = min(1, (r - z.rim - 0.36 * wall) / (0.64 * wall)); return s.add(at(r, o * (z.half * (0.9 + 0.1 * k) + off), a), at(-0.12, o, a), 0, 0, 245, 60); })); for (let j = 0; j < n; j++) s.quad(rows[0]![j]!, rows[1]![j]!, rows[1]![j + 1]!, rows[0]![j + 1]!); }
  return s.part;
}

/** from and to in the groups of `bikeTyres`, for gravel, road and snow; the second pair with the ring */
export const BIKE_PIECE_OF: readonly (readonly [plain: readonly [number, number], ringed: readonly [number, number]])[] = [[[1, 2], [0, 2]], [[2, 3], [2, 4]], [[4, 5], [4, 6]]];
/** Six groups of wheels: ring, gravel, road, ring, snow, ring. `own`: which of the three it was drawn with (0 gravel, 1 road); that one stays as it is */
export function bikeTyres(wheels: Node[], spec: CarSpec, own: number, level: number): Node[][] {
  const groups: Node[][] = [[], [], [], [], [], []];
  for (const w of wheels) { const drawn = w.parts.filter(p => p.material === 'tyre'); if (!drawn.length) continue;
    let rim = Infinity; for (const { position: p } of drawn) for (let i = 0; i < p.length; i += 3) rim = min(rim, hypot(p[i + 1]!, p[i + 2]!)); const [r, half] = w.name[6] === 'R' && spec.rear || [spec.radius, spec.tyre], z: Size = { r, half, rim: rim + 0.005 };
    [[ring('ring_gravel', z, level)], own === 0 ? drawn : knobs(z, level), own === 1 ? drawn : smooth(z, level), [ring('ring_road', z, level)], studs(z, level), [ring('ring_snow', z, level)]].forEach((parts, i) => groups[i]!.push({ ...w, parts })); }
  return groups;
}
