import { type Press, type V, mix, mul, steps, Z } from '../press.ts';
import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

const { sin, cos, PI } = Math;
function wing(p: Press, s: number) {
  const name = s < 0 ? 'suit_0' : 'suit_1';
  // A felt bat wing with a scalloped hem. The short ribs do not go beyond the elbow.
  const ribs: V[] = [[.081 * s, .179, .014], [.292 * s, .234, -.031], [.274 * s, .104, 0], [.158 * s, .026, .012], [.039 * s, -.037, 0]];
  const arch = (i: number, t: number): V => {
    const v = mix(ribs[i], ribs[i + 1], t);
    if (i === 0) v[1] += .039 * sin(PI * t);
    return mul(v, 1 - (i ? .212 : .008) * sin(PI * t));
  };
  for (let i = 0; i < ribs.length - 1; i++) {
    const edge = steps(p.count(6, 4, 2));
    const at = (u: number, t: number) => {
      const v = mul(arch(i, u), t); v[2] += .022 * sin(PI * u) * t; return v;
    };
    for (const d of sides) p.skin(name, i === 0 ? 'chilli' : 'ember', edge, [.02, 1], at, mul(Z, d));
    if (i === 0 || p.lod < 2) taper(p, name, 'cinder', edge.map(t => [...arch(i, t), i ? .006 : .013]), p.count(6, 4, 3));
  }
  for (let i = 0; i < ribs.length; i++) p.tube(name, 'cinder', [0, 0, 0], ribs[i], i ? .008 : .016);
  if (!p.lod) pad(p, name, 'flame', ribs[0], .019);
}

export const dragon: Suit = {
  id: 'dai',
  cloth: { coat: 'chilli', limbs: 'chilli', belly: 'flame', mitts: 'cinder', boots: 'cinder', hood: 'chilli', trim: 'flame' },
  dyes: { chilli: dye([.801, .015, .021]), cinder: dye([.241, .003, .028]), flame: dye([1, .435, .033]), ember: dye([1, .089, .006]) },
  draw(p) {
    pad(p, coat, 'flame', [0, .208, -.061], .192, .225, .151, p.count(20, 10, 6));
    if (p.lod < 2) {
      for (const b of [-.56, -.24, .08, .4, .72]) p.skin(coat, 'ember', steps(12, -1.29, 1.29), [b, b + .037],
        (u, v) => [.194 * sin(u) * cos(v), .208 + .226 * sin(v), -.061 - .155 * cos(u) * cos(v)], u => [sin(u), 0, -cos(u)]);
      taper(p, coat, 'cinder', steps(9, -.703, 1.25).map(b => [0, .208 + .229 * sin(b), -.061 - .157 * cos(b), .006]), 5);
    }
    pad(p, hood, 'chilli', [0, .073, -.174], .127, .047, .093, p.count(14, 8, 6));
    for (const s of sides) {
      pad(p, hood, 'cinder', [s * .062, .089, -.24], .023, .016, .028);
      taper(p, hood, 'flame', [[s * .089, .104, .034, .056], [s * .159, .166, .075, .042],
        [s * .187, .198, .134, .031], [s * .17, .209, .226, .003]]);
      for (let i = 0; i < 3; i++) {
        const x = s * (.022 + .043 * i), z = -.224 + .019 * i;
        taper(p, hood, 'wool', [[x, .059, z, .023], [x, .015, z + .002, .014], [x * 1.025, -.004 - .017 * (i % 2), z + .009, .003]]);
        taper(p, hood, 'wool', [[x, -.069, z + .041, .023], [x * 1.09, -.022, z + .033, .003]]);
        if (p.lod < 2) {
          const shin = s < 0 ? 'crew_pig_shin_L' : 'crew_pig_shin_R';
          taper(p, shin, 'wool', [[(i - 1) * .04, -.451, -.152, .019], [(i - 1) * .05, -.483, -.213, .003]], 6);
        }
      }
      wing(p, s);
    }
    for (const [y, z] of [[.128, .071], [.079, .121], [-.011, .144], [-.101, .116]]) taper(p, hood, 'flame',
      [[0, y, z, .057], [0, y + .056, z + .069, .04], [0, y + .086, z + .131, .002]]);
    taper(p, coat, 'chilli', [[0, .024, .071, .092], [-.073, -.02, .208, .077], [-.203, -.081, .327, .059],
      [-.312, -.076, .389, .046], [-.389, -.025, .428, .035], [-.431, .061, .45, .022], [-.41, .163, .453, .002]]);
    for (const [x, y, z] of [[0, .084, .166], [-.107, .029, .254], [-.216, -.039, .33], [-.316, -.034, .394], [-.397, -.008, .446]])
      taper(p, coat, 'flame', [[x, y, z, .041], [x - .052, y + .077, z + .069, .002]]);
  },
};
