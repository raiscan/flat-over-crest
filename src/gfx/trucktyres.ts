/** The lorries. A section is in metres, from the bead on the left over the crown to the other bead. */
import { Shape, link, type V3 } from './farmtyres.ts';
import type { Node, Part } from './glb.ts';

const turn = Math.PI * 2, { cos, sin, hypot } = Math;
const round = (x: number, r: number, a: number): V3 => [x, r * cos(a), r * sin(a)];
type Point = [x: number, r: number, light: number];
/** Close the section under the rim. On a road tyre the two extra stations either side of each cut keep it narrow. */
function revolve(s: Shape, line: Point[], n: number, cuts = false) {
  const slopes = line.map(([x, r], i) => { const [u, v] = line[(i + 1) % line.length], l = hypot(x - u, r - v); return [(r - v) / l, (u - x) / l]; });
  let last: number[] = [];
  // Two prints around the wheel. Take the maker and motto from the shared picture, leaving out the small car's tyre size.
  for (const half of [0, 1]) for (let i = 0; i <= line.length; i++) {
    const k = i % line.length, [x, r, light] = line[k], [a, b] = slopes.at(k - 1)!, [c, d] = slopes[k], sharp = a * c + b * d < .74;
    // The lettering occupies .09 to .22 of the picture. Finish it on the bevel, before the flat band for the ring.
    const rowIndex = Math.min(k, line.length - 1 - k), tex = Math.min(.5, rowIndex / 15 + (rowIndex >= 2 ? .1 : 0));
    function row(u: number, v: number) {
      const l = hypot(u, v), shoulder = cuts && (rowIndex === 5 || rowIndex === 6);
      return Array.from({ length: n / 2 + 1 }, (_, j) => {
        const cut = shoulder && j % 3 === 1, f = (j + (cuts ? (1 - j % 3) * .88 : 0)) / n, angle = (f + half * .5) * turn;
        return s.add(round(x, r - (cut ? .004 : 0), angle), round(u / l, v / l, angle), (k === rowIndex ? .994 : .438) - .864 * f, k === rowIndex ? tex : 1 - tex, cut ? 50 : light, light < 150 ? 205 : 125);
      });
    }
    const before = sharp ? row(a, b) : row(a + c, b + d);
    if (i) for (let j = 0; j < n / 2; j++) s.quad(last[j], before[j], before[j + 1], last[j + 1]);
    if (i < line.length) last = sharp ? row(c, d) : before;
  }
}
const both = (line: Point[]): Point[] => [...line.map(([x, r, l]): Point => [-x, r, l]), ...line.reverse()];

/** Four staggered rows. Each bar changes rake halfway across and the outside pair turn down the shoulders. */
function bars(s: Shape, r: number, w: number, count: number, deep: number, fine: boolean, snow: boolean) {
  const pitch = turn / count;
  for (let j = 0; j < count; j++) for (const side of [-1, 1]) for (const edge of [false, true]) {
    // The cross chains sit in every second gap, flush with the bars on either side.
    const at = snow ? j + .5 : j + (edge ? .5 : 0) + side * .12;
    const stations = (edge ? [[.48, .12, 0], [.79, -.09, .16], [.97, -.07, 1.65]] : [[.024, -.12, 0], [.24, .06, 0], [.425, .10, 0]]).filter((_, i) => fine || i !== 1);
    if (side < 0) stations.reverse();
    const rows = stations.map(([x, shift, fall]) => [-1, 1].flatMap(h => {
      const a = (at + shift * (snow ? .36 : 1) + h * .35) * pitch, top = r - fall * deep;
      return [round(side * w * x, top, a), round(side * w * x * .96, top - deep * 1.38, a)];
    }));
    const face = (p: V3, q: V3, t: V3, u: V3, lights: number[]) => {
      const [a, b, c] = q.map((v, i) => v - p[i]), [d, e, f] = u.map((v, i) => v - p[i]), x = b * f - c * e, y = c * d - a * f, z = a * e - b * d, l = hypot(x, y, z);
      const ids = [p, q, t, u].map((v, i) => s.add(v, [x / l, y / l, z / l], .5, .5, lights[i], lights[i] < 140 ? 185 : 105));
      s.quad(ids[0], ids[1], ids[2], ids[3]);
    };
    for (let i = 1; i < rows.length; i++) {
      const [a, b, c, d] = rows[i - 1], [e, f, g, h] = rows[i];
      face(a, c, g, e, [245, 245, 245, 245]); face(b, f, h, d, [65, 65, 65, 65]);
      face(a, e, f, b, [195, 195, 65, 65]); face(c, d, h, g, [195, 65, 65, 195]);
    }
    const [a, b, c, d] = rows[0], [e, f, g, h] = rows.at(-1)!;
    face(a, b, d, c, [190, 65, 65, 190]); face(e, g, h, f, [190, 190, 65, 65]);
  }
}

/** A ladder over each driven axle, including the steering wheels. Leave a little belly in the two side chains between ladders. */
function ladder(r: number, w: number, level: number): Part {
  const s = new Shape('steel_worn'), wire = r * .011, wide = wire * 2.65, side = w + wire * 1.8, low = r * .85, high = r - wire * 2.1;
  const add = (a: number, x: number, h: number, dx: number, dr: number, i: number, across: boolean) => {
    const length = hypot(dx, dr), tilt = i % 2 ? .58 : -.58, along: V3 = [0, -sin(a), cos(a)], out = round(-dr / length, dx / length, a);
    const other = across ? along : [1, 0, 0], lean = out.map((v, k) => v * sin(tilt) + other[k] * cos(tilt)) as V3;
    link(s, round(x, h, a), across ? round(dx / length, dr / length, a) : along, lean, [length, wide, wire], across ? 245 : 170, across ? 30 : 85, level > 0);
  };
  const across = level === 2 ? 1 : w > .37 * r ? 7 : 5, count = level === 2 ? 16 : 32;
  for (let i = 0; i < count; i++) {
    const a = turn * i / count;
    for (const o of [-1, 1]) add(a, o * side, low - .014 * r * (1 - cos(i * 8 * turn / count)), low * turn / count, 0, i, false);
    if (i % (count / 8)) continue;
    const step = 1.6 * w / across;
    for (let j = 0; j < across; j++) add(a, (j + .5 - across / 2) * step, high, step, 0, j, true);
    for (const o of [-1, 1]) {
      const x = w * .8, mid = r * .925;
      add(a, o * (x + side) / 2, (high + mid) / 2, side - x, o * (mid - high), 1, true);
      add(a, side * o, (mid + low) / 2, 0, o * (low - mid), 0, true);
    }
  }
  // Measure the outside of a link, including its tilt. Steel takes the last few millimetres of rolling radius.
  const part = s.part, p = part.position; let far = 0;
  for (let i = 1; i < p.length; i += 3) far = Math.max(far, hypot(p[i], p[i + 1]));
  for (let i = 1; i < p.length; i += 3) { p[i] *= r / far; p[i + 1] *= r / far; }
  return part;
}

/** One pattern per size. The wheel nodes supply the number of axles, and all can share the same mould. */
export function truckTyres(wheels: Node[], { radius: r, tyre: w }: { radius: number; tyre: number }, rim: number, level: number): Node[][] {
  return truckPatterns(r, w, rim, level).map(parts => wheels.map(wheel => ({ ...wheel, parts })));
}

/** One wheel, in metres. Gravel, its ring, the road ring, road, snow and its ring. */
export function truckPatterns(r: number, w: number, rim: number, level: number, gravel?: Part[]): Part[][] {
  const n = [56, 32, 16][level], deep = .042 * r, wall: Point[] = [[.68 * w, rim - .006, 80], [.85 * w, rim + .025, 200], [w, rim + (r - rim) * .43, 235], [w, .82 * r, 235]];
  function rough(snow: boolean) {
    const s = new Shape('tyre'), h = level === 2 ? 0 : deep;
    revolve(s, both([...wall, [.93 * w, .91 * r, 200], [.8 * w, r - h, h ? 95 : 210]]), snow ? n * .75 : n);
    if (level < 2) bars(s, r, w, snow || level ? 16 : 24, deep, !snow && !level, snow);
    return s.part;
  }
  const road = new Shape('tyre'), profile: Point[] = [...wall, [.965 * w, r * .956, 225], [.88 * w, r * .996, 230], [.68 * w, r, 235]];
  if (level < 2) for (const x of [.62, .21]) profile.push([(x + .04) * w, r, 215], [(x + .024) * w, r * .974, 55], [(x - .024) * w, r * .974, 55], [(x - .04) * w, r, 215]);
  revolve(road, both(profile), level ? n : 90, !level);
  const ring = (kind: string) => {
    const s = new Shape('ring_' + kind);
    for (const o of [-1, 1]) {
      const line: Point[] = [[(w - .002) * o, r * .754, 220], [(w + .002) * o, r * .759, 245], [(w + .002) * o, r * .785, 245], [(w - .002) * o, r * .79, 220]];
      revolve(s, o > 0 ? line.reverse() : line, kind === 'snow' ? n * .75 : n);
    }
    return s.part;
  };
  return [gravel ?? [rough(false)], [ring('gravel')], [ring('road')], [road.part], [rough(true), ladder(r, w, level)], [ring('snow')]];
}
