/** The runners and the two extra exposures at speed. Ankle at the origin, sole 95 mm below it. */
import { SHIN, THIGH } from '../../src/gfx/shed/crew.ts';
import { type Press, type V, O, X, Y, Z, mul, plus, steps } from './press.ts';

const { PI, sin, cos } = Math, tau = 2 * PI, down = mul(Y, -1);
const bone = 'ivory';
const tag = (s: number) => s < 0 ? '_L' : '_R';
export const colour = (s: number) => s > 0 ? 'oat' : 'nut';

/** Each cross section is back, half width, top, sole and drift towards the big toe. */
function bare(p: Press, name: string, skin: string, side: number, echo = false) {
  const n = echo ? 6 : p.count(14, 10, 6), fine = !p.lod && !echo;
  const shape = [
    [-.218, .066, -.036, -.088, .006], [-.185, .089, -.023, -.095, .002], [-.143, .09, -.014, -.095, -.002],
    [-.091, .075, .011, -.084, -.006], [-.035, .067, .042, -.089, .003], [.02, .066, .049, -.095, .005],
    [.062, .058, .024, -.095, .003], [.085, .042, -.008, -.078, .0], [.09, .002, -.04, -.045, 0],
  ];
  p.skin(name, skin, steps(n, 0, tau), p.lod === 2 || echo ? [0, 2, 4, 6, 8] : shape.map((_, i) => i), (a, i) => {
    const [z, w, top, bottom, x] = shape[i];
    return [w * sin(a) - side * x, bottom + (top - bottom) * (.5 + .5 * cos(a)), z];
  }, (a, i) => [sin(a), cos(a), i >= 7 ? 1 : -.16], undefined, 1, true);
  // A raised heel shows the two pads of the sole.
  if (!p.lod) for (const z of [-.158, .025]) {
    const w = z > 0 ? .041 : .066;
    p.skin(name, 'sole', steps(echo ? 7 : 12, 0, tau), echo ? [.01, 1] : [.01, .77, 1], (a, r) => [w * r * sin(a), -.097 + .011 * r ** 3, z + .044 * r * cos(a)], down);
  }
  for (let j = 0; j < (echo || p.lod === 2 ? 3 : 5); j++) {
    const few = echo || p.lod === 2, r = few ? .033 - .003 * j : [.029, .022, .019, .016, .014][j];
    const x = side * (few ? -.055 + .054 * j : [-.061, -.016, .019, .049, .074][j]);
    const end = -.28 + .0036 * (few ? 2 * j : j) ** 2, y = -.09 + r;
    p.lathe(name, skin, [x, y, end], Z, fine ? [[0, .002], [.004, .68 * r], [.014, r], [.03, .99 * r], [.037, .92 * r], [-.17 - end, r * 1.16]] :
      [[0, .002], [.01, r], [-.17 - end, 1.18 * r]], fine ? 9 : 5);
    if (fine) p.skin(name, 'nail', steps(4, -.7, .7), [0, 1], (a, t) =>
      [x + r * sin(a), y + r * cos(a) * (.96 + .08 * t), end + .01 + t * .016], a => [sin(a), cos(a), -.12]);
  }
}

export function legs(p: Press, s: number) {
  const prefix = s > 0 ? 'crew_pilot_' : 'crew_scribe_', skin = colour(s), n = p.count(14, 9, 6);
  for (const side of [-1, 1]) {
    const end = tag(side), thigh = prefix + 'thigh' + end, shin = prefix + 'shin' + end;
    p.lathe(thigh, s > 0 ? 'ink' : 'plum', O, down, [[-.064, .01], [-.013, .095], [.17, .101], [.221, .093], [.22, .08]], n);
    if (p.lod < 2) p.lathe(thigh, 'honey', O, down, [[.18, .102], [.193, .1]], n);
    p.lathe(thigh, skin, O, down, [[.17, .079], [.286, .086], [THIGH - .047, .068], [THIGH, .069], [THIGH + .056, .041], [THIGH + .068, .002]], n);
    p.lathe(shin, skin, O, down, [[-.055, .008], [-.014, .063], [.072, .068], [.143, .078], [.22, .069], [.368, .044], [SHIN - .028, .045], [SHIN + .014, .048], [SHIN + .043, .001]], n);
    // Narrow anklets make the beat legible against the ground.
    p.lathe(shin, 'ink', O, down, [[.367, .048], [.373, .054], [.408, .051], [.41, .043]], n);
    if (p.lod < 2) p.lathe(shin, 'honey', O, down, [[.38, .055], [.396, .055]], n);
    bare(p, prefix + 'boot' + end, skin, side);
  }
  // One more heel passing each sill, then six in a circle. The gaps between strokes stay open.
  const echo = 'rush_echo' + tag(s), fan = 'rush_fan' + tag(s);
  bare(p, echo, skin, s, true);
  p.lathe(echo, skin, O, Y, [[-.01, .042], [.083, .049], [.21, .002]], 6);
  // As the toes come round behind the heel above them they turn in two files, one below each knee.
  // Draw fewer, larger toes here. A flash of gold reaches across the tread, visible from directly behind.
  for (let j = 0; j < 6; j++) {
    const at = p.node(fan).parts.length, a = -j * tau / 6, c = cos(a), d = sin(a), side = j % 2 ? -s : s;
    bare(p, fan, skin, side, true);
    for (const part of p.node(fan).parts.slice(at)) {
      for (const v of [part.position, part.normal]) for (let i = 0; i < v.length; i += 3) {
        const point = v === part.position, z = v[i + 2] + (point ? .092 : 0), y = v[i + 1] + (point ? -.319 + 1.02 * z * z : 0);
        if (point) v[i] += side * .092;
        v[i + 1] = c * y - d * z; v[i + 2] = d * y + c * z;
      }
    }
    // A crescent of calf runs from the knee cap out through the band round the ankle.
    const arc = (t: number, v: number): V => {
      const r = .34 * t, b = a - .27 - .91 * (1 - t), w = .049 + .026 * sin(PI * t) ** 2;
      return [side * .092 + w * sin(v), -r * cos(b) + w * cos(v) * sin(b), -r * sin(b) - w * cos(v) * cos(b)];
    };
    const sweep = (m: string, from: number, to: number, n: number) =>
      p.skin(fan, m, steps(n, from, to), steps(p.count(7, 5, 4), 0, tau), arc, (t, v) => {
        const b = a - .27 - .91 * (1 - t);
        return [sin(v), cos(v) * sin(b), -cos(v) * cos(b)];
      });
    sweep(skin, 0, .69, p.count(6, 4, 3)); sweep('ink', .69, .8, 1); sweep(skin, .8, 1, 2);
    const across = (m: string, r: number, x: number, width: number, b: number, length: number) => {
      p.skin(fan, m, p.count(10, 7, 4), [-1, 1], (u, v) => {
        const t = a + b + length * u;
        return [side * (x + v * Math.max(.001, width * sin(PI * u))), -r * cos(t), -r * sin(t)];
      }, u => [0, -cos(a + b + length * u), -sin(a + b + length * u)]);
    };
    across('honey', .423, .066, .025, .49, 1.04);
    across(bone, .432, .167, .012, .22, 1.39);
    across('sole', .368, .10, .052, .39, 1.18);
    for (let i = 0; i < 3; i++) {
      const r = [.432, .401, .269][i], width = [.006, .013, .031][i];
      p.skin(fan, i === 0 ? bone : i === 1 ? 'honey' : 'sole', p.count(12, 7, 4), [-1, 1], (t, v) => {
        const b = a + .17 + t * (1.62 - .13 * i) + i * .32, k = r + v * Math.max(.001, width * sin(PI * t));
        return [side * (.177 + .006 * i), -k * cos(b), -k * sin(b)];
      }, () => mul(X, side));
    }
  }
}
