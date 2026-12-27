/** A small van. The front wheel has the road to itself. */
import { type Press, type V, X, Y, Z, plus } from './press.ts';
import { sides, body, chrome, black, dark } from './touring.ts';
import { small } from './small.ts';
import { crew } from './crew.ts';

function cases(p: Press) {
  const n = 'cases', fine = !p.lod;
  p.node(n, [0, 1.522, .763]);
  for (const s of sides) {
    for (const z of [.244, 1.274]) p.tube(body, chrome, [.516 * s, 1.438, z], [.516 * s, 1.584, z], .016);
    p.tube(body, chrome, [.516 * s, 1.542, .208], [.516 * s, 1.542, 1.311], .017);
    p.tube(body, dark, [-.516, 1.512, .76 + s * .409], [.516, 1.512, .76 + s * .409], .018);
  }
  for (const [z, y, w, m] of [[.513, 1.635, .862, 'hide'], [1.031, 1.635, .91, 'wax'], [.851, 1.824, .716, 'mustard']] as const) {
    const a: V = [.004, y, z];
    p.box(n, m, a, [w, .194, .476], p.lod === 2 ? 0 : .039);
    if (p.lod < 2) {
      for (const f of sides) {
        p.box(n, 'kid', plus(a, Z, .237 * f), [w - .04, .012, .009]);
        p.box(n, 'kid', plus(a, X, w * f * .5), [.009, .012, .434]);
        for (const s of sides) {
          if (f < 0) p.box(n, 'hide', plus(a, X, s * w * .314), [.034, .198, .482], fine ? .009 : 0);
          p.box(n, 'brass', plus(a, [s * w * .314, -.014, f * .244]), [.039, .038, .009]);
          if (fine) for (const k of sides) p.box(n, 'kid', plus(a, [s * (w / 2 - .032), k * .071, .205 * f]), [.077, .062, .075], .02);
        }
      }
      for (const s of sides) p.tube(n, 'brass', plus(a, [.074 * s, 0, .237]), plus(a, [.074 * s, 0, .272]), .009);
      p.tube(n, 'kid', plus(a, [-.079, 0, .272]), plus(a, [.079, 0, .272]), .014);
    }
  }
  for (const s of sides) {
    const x = s * .154;
    p.tube(n, 'cord', [x, 1.514, .197], [x, 1.927, .623], .009);
    p.tube(n, 'cord', [x, 1.927, .623], [x, 1.927, 1.08], .009);
    p.tube(n, 'cord', [x, 1.927, 1.08], [x, 1.528, 1.33], .009);
  }
}

await small({
  id: 'royal', head: [.433, .578, -1.476], brake: [.612, .584, 1.851], number: 'T H R E E', legend: '700   •   VAN',
  nose: -1.513, tail: 1.813, foot: -.687, brow: -.26, peak: 1.648, back: 1.712, jamb: .53, top: 1.48, belt: .82, crown: .601,
  finish(p) {
    p.box(body, chrome, [0, .571, -1.524], [.552, .188, .046], p.lod ? 0 : .022);
    p.box(body, black, [0, .571, -1.545], [.527, .162, .022], p.lod ? 0 : .01);
    if (p.lod < 2) for (let i = -2; i <= 2; i++) p.box(body, dark, [0, .571 + .028 * i, -1.558], [.521, .008, .009]);
    p.box(body, chrome, [0, .571, -1.56], [.042, .172, .011]);
    for (const s of sides) {
      p.box(body, black, [s * .285, .454, -.982], [.194, .204, .759]);
      if (p.lod < 2) {
        for (let i = 0; i < 6; i++) p.box(body, black, [s * (.699 + .004 * i), .518, -1.03 + .041 * i], [.011, .116, .015]);
        for (const z of [.681, 1.592]) p.tube(body, chrome, [s * .703, .862, z], [s * .599, 1.402, z], .007);
      }
    }
    p.tube('bootlid', black, [0, .82, 1.719], [0, 1.439, 1.696], .019);
    p.box('bootlid', chrome, [.077, .829, 1.824], [.135, .032, .038], p.lod ? 0 : .014);
    cases(p);
    crew(p, 'wheel'); crew(p, 'mate', 'wax', { passenger: true });
  },
});
