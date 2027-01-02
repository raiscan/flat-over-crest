/** What art/tuck.ts corrects on each car. Left and right are treated alike: a place on the left is looked at as if it were on the right, where x counts from 0 upwards. */
export type V = [number, number, number];
/** new corners in rows, each with its place and where its surface looks; ring: every row closes on itself, loop: the last row joins the first */
export interface Net { rows: [V, V][][]; ring?: boolean; loop?: boolean }
type Out = (p: V, way: V, reach?: number) => number | undefined;
export interface Fix {
  /** which parts, as node/material */
  part: RegExp;
  /** x from, x to, y from, y to, z from, z to */
  box?: [number, number, number, number, number, number];
  /** only corners for which this is true: the place, and where its surface looks */
  if?: (p: V, normal: V) => boolean;
  /** take out the triangles that lie in the box with all three corners */
  cut?: true;
  /** the baked shade of these corners is at least this much: a part that no longer stands there has left a dark patch behind. Of something new: its own shade */
  light?: number;
  /** put something new into this part, of its material; `level` 0 to 2: for the full shape or a smaller one */
  add?: (out: Out, level: number) => Net[];
  /** do not fold the left over the right: this part is not the same on both sides */
  one?: true;
  /** the parts that `out` asks about */
  skin?: RegExp;
  /** where a corner goes, if need be with a new normal. `out(way)`: how far it is from here along `way` until one has left that skin for good; less than nothing if one is outside already */
  to?: (p: V, normal: V, out: (way: V, reach?: number) => number | undefined) => V | [V, V] | undefined;
}
const unit = ([x, y, z]: V): V => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const along = (p: V, way: V, by: number): V => [p[0] + way[0] * by, p[1] + way[1] * by, p[2] + way[2] * by];
/** at least so far behind the skin */
const behind = (way: V, by: number, reach?: number): Fix['to'] => { const w = unit(way); return (p, _, out) => { const t = out(w, reach); return t === undefined || t >= by ? undefined : along(p, w, t - by); }; };
/** at least so far in front of it */
const before = (way: V, by: number, reach?: number): Fix['to'] => { const w = unit(way); return (p, _, out) => { const t = out(w, reach); return t === undefined || t <= -by ? undefined : along(p, w, t + by); }; };
/** a bead along a line that lies in the plane `up` stands on: so thick, from its middle, along `up` and across */
const bead = (line: V[], up: V, high: number, wide: number, level: number, loop: boolean): Net => {
  const n = line.length, sides = [10, 6, 4][level]!, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return { ring: true, loop, rows: line.map((c, i) => { const p = line[loop ? (i + n - 1) % n : Math.max(i - 1, 0)]!, q = line[loop ? (i + 1) % n : Math.min(i + 1, n - 1)]!, side = unit(cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], up)); return Array.from({ length: sides }, (_, k): [V, V] => { const a = k / sides * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); return [along(along(c, side, x * wide), up, y * high), unit(along(along([0, 0, 0], side, x / wide), up, y / high))]; }); }) };
};
/** tip a lamp to the slope of the wing it sits in: about the level line through its middle (y, z), and so far out of the wing */
const tip = (y: number, z: number, by: number, out: number): Fix['to'] => { const c = Math.cos(by), s = Math.sin(by), turn = ([a, b, d]: V): V => [a, b * c - d * s, d * c + b * s]; return (p, n) => { const [X, Y, Z] = turn([p[0], p[1] - y, p[2] - z]); return [[X, Y + y, Z + z - out], turn(n)]; }; };
/** the hole that was cut into the wing for a lamp (x, y; r: its ring): the edge of it goes back, under the ring, so that it does not show in the bowl */
const under = (x: number, y: number, r: number, by: number): Fix['to'] => p => { const t = Math.min(1, Math.max(0, (r - Math.hypot(p[0] - x, p[1] - y)) / (r * .13))); return t ? [p[0], p[1], p[2] + by * t * t * (3 - 2 * t)] : undefined; };
const UP: V = [0, 1, 0], PAINT = /^body\/paint$/;

/** The Ladybird's smile, cut along this line (SMILE in rx_clay/ladybird.py): a rubber lip on its rim, and a back to it that reaches into the walls, both in place of edges that came out ragged */
const smile = (out: Out, level: number): Net[] => {
  const top = (x: number) => .415 + .8 * x * x, low = (x: number) => .352 + 1.6 * x * x, xs = Array.from({ length: 15 }, (_, i) => .25 * (i / 7 - 1)), cut = [...xs.map(x => [x, top(x)]), ...xs.reverse().map(x => [x, low(x)])] as [number, number][], rim: V[] = [];
  const skin = (x: number, y: number) => -1.8 - (out([x, y, -1.8], [0, 0, -1], .2) ?? NaN);
  cut.forEach(([x, y], i) => {
    const way = (j: number) => { const p = cut[j % cut.length]!, q = cut[(j + 1) % cut.length]!; return Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2; }, from = way(i + cut.length - 1); let by = way(i) - from; by -= Math.round(by / (2 * Math.PI)) * 2 * Math.PI;
    const corner = by < -.3, steps = corner ? [5, 3, 2][level]! : 1, off = corner ? .009 : .0045; if (!corner && level === 2 && i % 2) return;
    for (let k = 0; k < steps; k++) { const t = from + by * (corner ? k / (steps - 1) : .5), c = Math.cos(t), s = Math.sin(t), near = skin(x + c * .012, y + s * .012), slope = (near - skin(x + c * .024, y + s * .024)) / .012; rim.push([x + c * off, y + s * off, near + slope * (.012 - off) + .001]); }
  });
  const line = rim.map(([x, y], i): V => [x, y, [-2, -1, 0, 1, 2].reduce((sum, k) => sum + rim[(i + k + rim.length) % rim.length]![2], 0) / 5]);
  return [bead(line, [0, 0, 1], .008, .008, level, true), { rows: Array.from({ length: 15 }, (_, i) => (i / 7 - 1) * .262).map(x => [top(x) + .006, low(x) - .006].map((y): [V, V] => [[x, y, -1.65], [0, 0, -1]])) }];
};
/** The bright strip round a bumper of the flat-pack estate, on its rubber (rx_clay/flatpack.py): `z` the middle of its two bends, `way` -1 in front, 1 behind */
const strip = (z: number, way: 1 | -1): Fix['add'] => (out, level) => {
  const Y = .495, X = .777, on = (p: V, w: V, sunk = .0015): V => along(p, w, (out(p, w, .16) ?? NaN) - sunk), half: V[] = [.03, .086, .3, .54, X].map(x => on([x, Y, z], [0, 0, way])), steps = [9, 5, 3][level]!;
  for (let i = 1; i <= steps; i++) { const a = i / steps * Math.PI / 2; half.push(on([X, Y, z], [Math.sin(a), 0, way * Math.cos(a)])); }
  half.push(on([X, Y, z - way * .02], [1, 0, 0]), on([X, Y, z - way * .026], [1, 0, 0], .012)); const line = [...half.map(([x, y, z]) => [-x, y, z] as V).reverse(), on([0, Y, z], [0, 0, way]), ...half]; return [bead(way < 0 ? line : line.reverse(), UP, .008, .004, level, false)];
};

export const FIXES: Record<string, Fix[]> = {
  vesper: [
    // the parcel shelf and the cards beside the back seat stood out of the shoulders
    { part: /^interior\/interior$/, box: [.72, .76, .95, .96, 1.55, 1.75], to: ([x, y, z]) => [x, y - .03, z] },
    { part: /^interior\/interior$/, box: [.6, .8, .93, .97, .75, 1.65], skin: PAINT, to: behind(UP, .008) },
    { part: /^interior\/interior$/, box: [.7, .76, .93, 1, 1.38, 1.66], to: ([x, y, z]) => [x, Math.min(y, .932), z] },
    { part: /^interior\/interior$/, box: [.7, .78, .88, .95, -.7, -.5], skin: PAINT, to: behind(UP, .007) },
    // a corner of the sump guard stood out of the front bumper
    { part: /^underbody\/metal_bright$/, box: [.5, .6, .25, .27, -2.07, -2.05], to: ([x, y, z]) => [x, y, z + .035] },
    { part: /^bumper_F\/paint$/, box: [.54, .57, .255, .27, -2.05, -2.02], light: .58 },
  ],
  fubuki: [
    { part: /^underbody\/metal_bright$/, box: [.5, .6, .25, .27, -2.07, -2.05], to: ([x, y, z]) => [x, y, z + .05] },
    { part: /^bumper_F\/paint$/, box: [.54, .57, .255, .27, -2.05, -2.02], light: .55 },
  ],
  // the headlights and the small lamps under them sat so deep that the wing came over their rims
  biscuit: [
    { part: /^lamps(_glass)?\//, box: [.37, .59, .53, .74, -1.51, -1.4], to: tip(.636, -1.476, .12, .006) },
    { part: PAINT, box: [.38, .58, .54, .73, -1.53, -1.43], to: under(.478, .636, .092, .019) },
    { part: /^lamps(_glass)?\//, box: [.43, .53, .42, .515, -1.5, -1.41], to: tip(.468, -1.476, -.13, .005) },
    { part: /^lamps\/metal_bright$/, box: [.37, .59, .42, .74, -1.53, -1.38], light: .6 },
  ],
  cabbage: [
    { part: /^lamps(_glass)?\//, box: [.49, .75, .57, .81, -2.13, -1.97], to: tip(.69, -2.092, .14, .008) },
    { part: /^lamps\/metal_bright$/, box: [.49, .75, .56, .82, -2.15, -1.95], light: .6 },
    { part: PAINT, box: [.5, .74, .57, .81, -2.15, -2], to: under(.622, .69, .112, .02) },
  ],
  ladybird: [{ part: /^underbody\/underbody$/, skin: PAINT, add: smile }],
  citizen: [{ part: /^mirror_[LR]\/trim$/, box: [.7, .8, .87, .98, -.78, -.62], to: p => along(p, unit([.89, .44, -.03]), .0045) }],
  // the tub stood a millimetre out of the haunch
  gale: [{ part: /^interior\/interior$/, box: [.3, .65, .74, .87, -.1, .96], skin: /^(body|door_F[LR])\/paint$/, to: behind(UP, .008) }],
  midge: [{ part: /^interior\/interior$/, box: [.15, .36, .6, .82, .4, .96], skin: /^(body|canopy)\/paint$/, to: behind([.94, .19, .27], .008, .09) }],
  dado: [
    // the floor was wider than both bumpers
    { part: /^underbody\/underbody$/, box: [.6, .9, .19, .3, 1.645, 1.9], skin: /^bumper_R\/paint$/, to: behind([.66, 0, .75], .03, .12) },
    { part: /^underbody\/underbody$/, box: [.6, .9, .19, .3, -2, -1.645], skin: /^bumper_F\/paint$/, to: behind([.69, 0, -.72], .03, .12) },
  ],
  // the bright strip on both bumpers dived into the rubber
  flatpack: ([['F', -2.084, -1], ['R', 2.434, 1]] as const).flatMap(([end, z, way]): Fix[] => [
    { part: RegExp(`^bumper_${end}/metal_bright$`), box: [0, .95, .48, .51, -3, 3], cut: true },
    { part: RegExp(`^bumper_${end}/metal_bright$`), skin: RegExp(`^bumper_${end}/trim$`), light: .9, add: strip(z, way) },
  ]),
  // the lining of the front wheel arch was wider than the hollow side of the car behind it
  baram: [{ part: /^underbody\/underbody$/, box: [.74, .78, .14, .7, -1.08, -.89], skin: PAINT, to: behind([1, 0, 0], .005, .07) }],
  dorata: [
    { part: /^interior\/interior$/, box: [.2, .6, 1, 1.2, .69, .72], skin: PAINT, to: behind(UP, .014) },
    { part: /^wing\/trim$/, box: [.38, .42, 1.2, 1.3, 1.9, 2.2], skin: /^wing\/paint$/, to: behind(UP, .01) },
    { part: /^wing\/paint$/, box: [.38, .42, 1.2, 1.3, 1.9, 2.2], if: (_, n) => n[1] > .3, light: .95 },
    { part: /^body\/paint$/, box: [.46, .53, 1.12, 1.14, .69, .73], light: .9 },
    { part: /^underbody\/underbody$/, box: [.4995, .5005, .1, .8, .85, 1.8], to: ([x, y, z]) => [x + .004, y, z] },
    { part: /^underbody\/metal_bright$/, box: [0, .6, .2, .21, -2.16, -2.14], to: ([x, y, z]) => [x, y, z + .15] },
    { part: /^door_F[LR]\/interior$/, box: [.74, .84, .8, .87, -.84, .7], skin: /^door_F[LR]\/paint$/, to: behind([.43, .9, 0], .004) },
  ],
  turnip: [{ part: /^interior\/interior$/, box: [.6395, .6405, .3, .72, -1.4, -.28], if: (_, n) => n[0] > .5, to: ([x, y, z]) => [x - .004, y, z] }],
  pip: [{ part: /^underbody\/metal_bright$/, box: [0, .34, .2, .28, -1.73, -1.6], skin: PAINT, to: (p, n, out) => { const [x, y, z] = (before([0, -.35, -.94], .007)!(p, n, out) ?? p) as V; return [x, y - .006, z - .012]; } }],
};
