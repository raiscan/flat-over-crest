import { quad } from './quad.ts';
import { utility, rack } from './utility.ts';
import { Y, Z, mul, steps } from './press.ts';
import { bolt } from './shed_fittings.ts';
import { body, bright, dark, rubber, pipe } from './motorcycle.ts';

await quad('bog', [.346, .812, -1.183], [.391, .853, 1.133], p => {
  utility(p, false);
  rack(p,[0,1.055,.919],.49,.179);
  pipe(p, body, rubber, [[.188,.72,-.537],[.251,.957,-.585],[.282,1.099,-.586],[.282,1.34,-.626],[.282,1.362,-.727]],.044,p.count(18,9,6),10);
  p.box(body, dark, [.282,1.36,-.714], [.145,.092,.167],.029);
  if (!p.lod) {
    // Flexible hose with a hose clip at each end.
    for (const y of steps(8, 1.126, 1.264)) {
      const z = -.579 - (y - 1.044) * .131;
      p.lathe(body, rubber, [.282, y, z], [0, 1, -.131], [[0, .047], [.004, .053], [.012, .053], [.016, .048]], 14);
    }
    for (const y of [1.113, 1.283]) {
      const z = -.579 - (y - 1.044) * .131;
      p.lathe(body, bright, [.282, y, z], [0, 1, -.131], [[0, .05], [.013, .05]], 14);
      bolt(p, body, [.318, y + .008, z - .038], mul(Z, -1), .006);
    }
    p.box(body, dark, [.282, 1.1, -.592], [.119, .033, .062], .012);
    bolt(p, body, [.332, 1.118, -.592], Y);
  }
  for (let i = 0; i < 4; i++) p.box(body, bright, [.282,1.337+.016*i,-.798],[.113,.006,.005]);
}, 'wax');
