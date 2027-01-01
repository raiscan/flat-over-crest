/** A small van. The front wheel has the road to itself. */
import { type Press, type V, X, Y, Z, plus } from './press.ts';
import { sides, body, chrome, black, dark, tag } from './touring.ts';
import { small } from './small.ts';
import { crew } from './crew.ts';
import { plate } from './motorcycle.ts';

function cases(p: Press) {
  const n = 'cases', fine = !p.lod;
  p.node(n, [0, 1.522, .763]);
  for (const s of sides) {
    for (const z of [.244, 1.274]) p.tube(body, chrome, [.516 * s, 1.438, z], [.516 * s, 1.584, z], .016);
    p.tube(body, chrome, [.516 * s, 1.542, .208], [.516 * s, 1.542, 1.311], .017);
    p.tube(body, dark, [-.516, 1.512, .76 + s * .409], [.516, 1.512, .76 + s * .409], .018);
    if (fine) for (const z of [.244, 1.274]) {
      p.box(body, black, [s * .516, 1.459, z], [.073, .022, .115], .009);
      p.tube(body, chrome, [s * .516, 1.483, z], [s * .424, 1.512, z], .011);
      p.tube(body, 'brass', [s * .516, 1.57, z], [s * .516, 1.588, z], .024, 10, true);
    }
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
      // Souvenirs of three holidays. Keep the stamps flat against the case behind the straps.
      const tile = m === 'hide' ? 0 : m === 'wax' ? 1 : 2;
      for (const s of sides) {
        plate(p, n, plus(a, [s * (w / 2 + .005), .005, 0]), [0, .019, -.167 * s], [0, .092, .011 * s],
          (_, u, v) => [.015 + .5 * (tile % 2) + .47 * u, .015 + .5 * (tile >> 1) + .47 * v], 'souvenir');
        if (fine) {
          const at = plus(a, [s * w * .314, .1, 0]);
          p.box(n, 'kid', at, [.039, .01, .471], .004);
          p.box(n, 'brass', plus(at, Z, -.08), [.051, .015, .051], .005);
          p.box(n, 'hide', plus(at, [0, .009, -.08]), [.034, .004, .039]);
          for (const z of [.014, .041, .068]) p.tube(n, 'brass', plus(at, Z, z), plus(at, [0, .007, z]), .004, 6, true);
        }
      }
    }
  }
  for (const s of sides) {
    const x = s * .154;
    p.tube(n, 'cord', [x, 1.514, .197], [x, 1.927, .623], .009);
    p.tube(n, 'cord', [x, 1.927, .623], [x, 1.927, 1.08], .009);
    p.tube(n, 'cord', [x, 1.927, 1.08], [x, 1.528, 1.33], .009);
  }
}

// A long striped sock caught under a tie. The heel and toe hang down over the back window.
function washing(p: Press) {
  const peg: V = [.154, 1.467, 1.711], name = 'sock', fine = !p.lod;
  p.node(name, peg);
  for (let i = 0; i < 6; i++) {
    const cloth = i % 2 ? 'scarlet' : 'wool', t = i / 6;
    p.box(body, cloth, [.154, 1.497 - .023 * t, 1.304 + .074 * t * 6], [.106, .026, .075], 0, undefined, [X, [0, 1, .05], [0, -.05, 1]]);
    p.box(name, cloth, plus(peg, [0, -.022 - .041 * i, .019 * t]), [.108, .042, .042], fine ? .008 : 0);
  }
  p.box(name, 'scarlet', plus(peg, [-.027, -.257, .02]), [.17, .079, .059], fine ? .026 : 0);
  p.box(name, 'wool', plus(peg, [-.12, -.261, .022]), [.066, .074, .057], fine ? .027 : 0);
}

// For once the driver gets to see the frame, silencer and spare from underneath.
function floor(p: Press) {
  const n = 'underbody', fine = !p.lod;
  p.box(n, n, [0, .293, 1.521], [1.386, .181, .511]);
  p.box(n, n, [0, .608, -1.015], [1.157, .087, .822]);
  for (const s of sides) {
    p.box(n, dark, [.296 * s, .187, .453], [.063, .079, 2.109]);
    p.tube(n, dark, [.296 * s, .202, -.577], [.13 * s, .42, -.892], .035);
    if (!fine) continue;
    p.box(n, dark, [.362 * s, .188, .944], [.045, .057, .661]);
    for (const z of [.157, .344, .516]) p.tube(n, dark, [.314 * s, .193, z], [.647 * s, .193, z], .014);
    for (const z of [.671, 1.245]) p.tube(n, dark, [.37 * s, .166, z], [.427 * s, .23, .965], .026);
    for (const z of [-.47, .531, 1.281]) p.tube(n, chrome, [.296 * s, .166, z], [.296 * s, .14, z], .014, 6, true);
  }
  if (p.lod === 2) return;
  for (const z of [-.28, .395, 1.134]) p.box(n, dark, [0, .167, z], [.629, .038, .048]);
  p.box(n, dark, [0, .196, -.439], [.356, .122, .389], fine ? .044 : 0);
  p.box(n, dark, [.319, .182, 1.47], [.432, .075, .394], fine ? .036 : 0);
  p.tube(n, dark, [-.396, .186, .594], [-.396, .177, -.288], .022);
  p.tube(n, dark, [-.396, .177, -.288], [-.106, .18, -.579], .022);
  if (fine) {
    for (let i = -2; i <= 2; i++) p.box(n, dark, [.051 * i, .132, -.431], [.018, .015, .268]);
    for (const z of [1.133, 1.538]) p.tube(n, chrome, [-.4, .205, z], [-.4, .205, z + .022], .07, 12);
    p.lathe(n, black, [-.141, .202, 1.49], Y, [[-.091, .101], [-.09, .193], [-.068, .23], [.021, .237]], 24);
    p.lathe(n, dark, [-.141, .202, 1.49], Y, [[-.079, .001], [-.08, .092], [-.092, .128]], 16);
  }
}

await small({
  id: 'royal', head: [.433, .578, -1.476], brake: [.612, .584, 1.851], number: 'T H R E E', legend: '700   •   VAN',
  nose: -1.513, tail: 1.813, foot: -.687, brow: -.26, peak: 1.648, back: 1.712, jamb: .53, top: 1.48, belt: .82, crown: .601,
  finish(p) {
    p.box(body, chrome, [0, .571, -1.524], [.552, .188, .046], p.lod ? 0 : .022);
    p.box(body, black, [0, .571, -1.545], [.527, .162, .022], p.lod ? 0 : .01);
    if (p.lod < 2) {
      for (let i = -2; i <= 2; i++) p.box(body, dark, [0, .571 + .028 * i, -1.558], [.521, .008, .009]);
      for (let i = -8; i <= 8; i++) p.box(body, chrome, [.03 * i, .571, -1.559], [.005, .155, .011]);
      p.box(body, chrome, [0, .602, -1.568], [.094, .067, .023], .008);
      plate(p, body, [0, .602, -1.581], [-.083, 0, 0], [0, .055, 0], (_, u, v) => [.515 + .47 * u, .515 + .47 * v], 'souvenir');
      for (const s of sides) {
        p.box('bootlid', black, [s * .387, .447, 1.827], [.163, .08, .023], .011);
        p.box('bootlid', 'scarlet', [s * .387, .447, 1.838], [.141, .059, .01], .004);
      }
    }
    p.box(body, chrome, [0, .571, -1.56], [.042, .172, .011]);
    for (const s of sides) {
      p.box(body, black, [s * .285, .454, -.982], [.194, .204, .759]);
      if (p.lod < 2) {
        // One painted patch makes the last few turns of the wheel readable from a distance.
        const rear = 'wheel_R' + tag(s);
        p.box(rear, 'mustard', [s * .685, .414, .965], [.008, .072, .038]);
        if (!p.lod) {
          p.box(rear, 'mustard', [s * .684, .444, .965], [.005, .017, .047]);
          p.tube(rear, black, [s * .671, .422, 1.002], [s * .701, .422, 1.002], .006, 6, true);
          for (const y of [.482, .756]) {
            p.box('bootlid', chrome, [s * .624, y, 1.795], [.149, .046, .038], .009);
            p.tube('bootlid', dark, [s * .677, y - .033, 1.815], [s * .677, y + .033, 1.815], .009);
          }
        }
        for (const z of [.681, 1.592]) p.tube(body, chrome, [s * .703, .862, z], [s * .599, 1.402, z], .007);
      }
    }
    p.tube('bootlid', black, [0, .82, 1.719], [0, 1.439, 1.696], .019);
    p.box('bootlid', chrome, [.077, .829, 1.824], [.135, .032, .038], p.lod ? 0 : .014);
    floor(p); cases(p); washing(p);
    crew(p, 'wheel'); crew(p, 'mate', 'wax', { passenger: true });
  },
});
