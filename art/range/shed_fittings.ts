/** Small fittings on the Shed bikes and quads. Metres, with the lip of the lamp at the point given. */
import { type Press, type V, type UV, Z, plus, mul, steps } from './press.ts';
import { body, bright, dark, rubber, sides, shell, paint, blue } from './motorcycle.ts';

const { sin, cos, PI } = Math;

/** The slats of the deckchair and the lagging on the steam cylinders come from the same plank. */
export const oak = { base: [1, 1, 1] as V, roughness: .52, textures: { color: 'oak.webp' } };

export function shedPrint(id: 'longweekend' | 'kettle' | 'boilwash' | 'fullenglish' | 'puddle') {
  if (Bun.spawnSync(['python3', 'art/range/shed_print.py', id], { stderr: 'inherit' }).exitCode) throw Error('shed print');
}

/** Cut a face from the strip of brushed aluminium in the cabin kit. */
export const brushed: UV = ([x, y, z]) => [.48 + .203 * (x + z), .523 + .129 * y];

/** Hex head with a dark washer. */
export function bolt(p: Press, node: string, at: V, axis: V, r = .006, m = bright) {
  if (p.lod) return;
  if (r < .0075) {
    p.lathe(node, m, at, axis, [[-r * .25, r], [r * .58, r], [r * .63, .0001]], 6);
    return;
  }
  p.lathe(node, dark, at, axis, [[-r * .15, r * 1.38], [0, r * .7]], 8);
  p.lathe(node, m, at, axis, [[-r * .2, r], [r * .54, r], [r * .74, r * .78], [r * .74, .0001]], 6);
}

/** A scalloped silver bowl behind a clear lens. The light comes from the bulb, inside the rolled rim. */
export function headlight(p: Press, node: string, at: V, r: number, rim = bright, bulb = 'lamp_head', axis = mul(Z, -1)) {
  const n = r > .075 ? p.count(28, 16, 8) : r > .05 ? p.count(20, 12, 8) : p.count(16, 10, 7);
  const turn = (m: string, rows: number[][], shade = 1) =>
    p.lathe(node, m, at, axis, rows.map(([z, y]) => [r * z, r * y]), n, undefined, shade);
  turn(rubber, p.lod ? [[-1.09, .02], [-.59, .91], [.01, 1]] : [[-1.14, .025], [-.98, .62], [-.62, .96], [-.16, 1.04], [.02, 1.01]]);
  if (p.lod === 2) {
    turn(rim, [[-.1, 1], [.12, .98], [.15, .84]]);
    return turn(bulb, [[.11, .86], [.17, .01]]);
  }
  turn(rim, [[-.14, 1.01], [.055, 1.02], [.12, .97], [.125, .9], [.065, .873]]);
  if (!p.lod) turn(dark, [[.089, .905], [.08, .86], [-.075, .86], [-.28, .22]], .54);
  // Fold the outer edge into facets. Each half catches a different part of the surroundings.
  const radial = (a: number): V => [cos(a) * -axis[2], sin(a), cos(a) * axis[0]];
  const edge = (a: number, t: number): V => plus(plus(at, axis, r * (.057 - .18 * t + .014 * cos(n * a / 2))), radial(a), r * (.88 - .54 * t));
  p.skin(node, 'lamp_reflector', steps(n, 0, 2 * PI), [0, .42, 1], edge,
    (a, t) => plus(axis, radial(a + .33 * cos(n * a / 2)), -.75 + .56 * t), undefined, .93, true);
  turn(rubber, [[-.18, .41], [-.02, .42], [.03, .37], [.02, .31]]);
  turn(bulb, [[-.013, .355], [.067, .34], [.125, .22], [.14, .004]]);
  turn('lamp_glass', [[.11, .885], [.206, .62], [.24, .005]]);
  if (!p.lod && r > .05) for (const s of sides) {
    const screw = plus(plus(at, axis, .127 * r), radial(PI * .5 * s), .945 * r);
    p.lathe(node, dark, screw, axis, [[0, r * .042], [.002, .0001]], 7);
  }
}

/** Pressed red lens round a brighter central stop. */
export function stoplight(p: Press, node: string, at: V, r: number) {
  const n = p.count(16, 10, 7);
  const turn = (m: string, rows: number[][]) => p.lathe(node, m, at, Z, rows.map(([z, y]) => [r * z, r * y]), n);
  if (p.lod) {
    turn(rubber, [[-1.13, .27], [-.17, 1.09], [.1, 1]]);
    turn('lamp_tail', [[.08, 1], [.29, .95], [.4, .59]]);
    return turn('lamp_brake', [[.4, .59], [.49, .01]]);
  }
  turn(rubber, [[-1.2, .26], [-.79, .96], [-.18, 1.15], [.12, 1.09], [.14, .89]]);
  turn(bright, [[0, 1.125], [.13, 1.12], [.17, .965]]);
  turn('lamp_tail', [[.09, 1], [.32, .95], [.39, .81], [.366, .72], [.407, .58]]);
  turn('lamp_brake', [[.4, .59], [.44, .45], [.49, .01]]);
  turn('lamp_glass', [[.18, 1], [.41, .89], [.53, .01]]);
}

/** A saddle cut from the black part of the hide, with edge welting on the upper seam. */
export function saddle(p: Press, rows: number[][], seam = dark) {
  pressing(p, rows, ([x, y, z]) => [.48 + 1.4 * x, .096 + .184 * z + .079 * (y - .7)], .53, 'interior');
  if (!p.lod) for (const s of sides) {
    const edge = rows.map(([z, w, b, t]) => [s * w * .949, t * .825 + b * .175, z] as V);
    for (let i = 1; i < edge.length; i++) p.tube(body, seam, edge[i - 1], edge[i], .004, 5);
  }
}

/** Close both ends of the pressing with the same rolled section used by shell(). */
export function pressing(p: Press, rows: number[][], uv = blue, power = .38, m = paint) {
  shell(p, body, m, rows, uv, power);
  const round = (x: number) => Math.sign(x) * Math.abs(x) ** power;
  for (const s of sides) {
    const [z, w, b, t, x = 0] = rows[s < 0 ? 0 : rows.length - 1];
    p.skin(body, m, steps(p.count(24, 14, 6), -PI, PI), [.001, 1], (a, k) =>
      [x + w * round(sin(a)) * k, (t + b + (t - b) * round(cos(a)) * k) / 2, z], mul(Z, s), uv, .84, true);
  }
}
