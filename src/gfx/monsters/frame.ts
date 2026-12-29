/** Running gear under every body. All the moving pieces, including those on the other side, share the same rest positions with the rig. */
import { Kit, tau, type V } from './kit.ts';

import { axleZ, corners, joints } from './rig.ts';

function wheel(k: Kit, side: number, at: V) {
  const [x, r, z] = at, w = k.spec.tyre, a = r - .054;
  k.lathe('tyre', at, [
    [-w * .78, .31], [-w * .94, .37], [-w, .51], [-w * .978, a - .09], [-w * .88, a - .025],
    [-w * .65, a - .006], [0, a], [w * .65, a - .006], [w * .88, a - .025],
    [w * .978, a - .09], [w, .51], [w * .94, .37], [w * .78, .31],
  ], k.pick(42, 26, 15));
  const bars = k.id === 'stilts' ? 19 : k.id === 'pogo' ? 15 : 17;
  if (k.lod !== 2) for (let i = 0; i < bars; i++) k.both(s => {
    // The stagger is deliberate. Cut away the heel so mud can leave between the two halves of the V.
    const theta = tau * (i + s * .15) / bars;
    k.rotate(at, [theta, 0, 0], () => {
      const centre: V = [x + s * w * .45, r + a + .012, z];
      k.rotate(centre, [0, -s * .48, -s * .055], () => {
        k.box('tyre', centre, [w, .064, .11]);
        if (!k.lod) k.box('tyre', [x + s * w * .904, r + a - .054, z], [.134, .13, .115]);
      });
    });
  });
  const rim = x + side * w * .86, n = k.pick(32, 16, 10);
  k.tube('metal_dark', [x - side * w * .8, r, z], [rim, r, z], .33, .33, n);
  k.tube('rim', [rim, r, z], [rim + side * .024, r, z], .295, .297, n);
  if (k.lod !== 2) {
    k.lathe('metal_bright', [rim + side * .021, r, z], [[-.028, .326], [-.022, .346], [.022, .346], [.028, .326], [.026, .295], [-.026, .295]], n);
    k.tube('metal_dark', [rim, r, z], [rim + side * .035, r, z], .178, .164, n);
  }
  k.tube('metal_bright', [rim, r, z], [rim + side * .077, r, z], .117, .091, n);
  if (!k.lod) {
    for (let i = 0; i < 10; i++) {
      const u = Math.cos(tau * i / 10), v = Math.sin(tau * i / 10);
      for (const [d, size] of [[.14, .019], [.316, .012]]) {
        const h = r + u * d, l = z + v * d;
        k.tube('metal_bright', [rim + side * .03, h, l], [rim + side * .057, h, l], size, size, 6);
      }
      const h = r + u * .233, l = z + v * .233;
      k.tube('trim', [rim, h, l], [rim + side * .025, h, l], .042, .04, 9);
    }
  }
}

export function frame(k: Kit) {
  const { radius: r, track } = k.spec, axles = k.travel.beam ? 3 : 2;
  for (let i = 0; i < axles * 2; i++) {
    const side = i % 2 ? 1 : -1, at: V = [side * track * .5, r, axleZ(k.id, i >> 1)];
    k.part('wheel_' + corners[i], at, () => wheel(k, side, at));
  }
  for (let j = 0; j < axles; j++) {
    const z = axleZ(k.id, j);
    k.part('axle_' + corners[j * 2][0], [0, r, z], () => {
      k.tube('metal_dark', [-1, r, z], [1, r, z], .113, .113, k.pick(14, 9, 6));
      k.oval('metal_dark', [0, r, z], [.31, .242, .258]);
    });
  }
  joints(k.id).forEach(({ kind, pin, length }, i) => k.part('link' + i, pin, () => {
    const at = (t: number): V => [pin[0], pin[1] + t * length, pin[2]];
    if (kind === 'shock') {
      k.tube('metal_bright', pin, at(1), .032);
      k.tube('cage', pin, at(.61), .068);
      k.tube('metal_dark', at(.55), at(.64), .073);
    } else k.tube(kind === 'shaft' ? 'metal_dark' : 'metal_bright', pin, at(1), kind === 'shaft' ? .072 : .035);
  }));
  const y = k.floor, c = k.cab;
  k.both(s => {
    const x = s * .44;
    k.box('cage', [x, y - .24, 0], [.12, .15, k.tail * 1.9], .016);
    k.path('metal_dark', [[x, y - .14, -1.36], [x, 1, -.5], [x, 1, .45], [x, y - .14, 1.46]], .061);
    k.path('cage', [[x, y - .18, c - .86], [x, y + 1.098, c - .41], [x, y + 1.098, c + .41], [x, y - .18, c + .5]], .053);
    k.tube('cage', [-.44, y + 1.098, c + s * .41], [.44, y + 1.098, c + s * .41], .048);
    k.tube('metal_dark', [x, 1, -.46], [x, y - .16, .51], .042);
    k.tube('metal_dark', [x, 1, .46], [x, y - .16, -.51], .042);
  });
  k.box('metal_dark', [0, 1.0, 0], [.99, .1, 1.08], .036);
  k.box('interior', [0, y - .08, c], [1.43, .17, 1.58], .035);
  k.box('interior', [0, y + .055, c + .05], [.51, .115, .55], .041);
  k.box('interior', [0, y + .396, c + .228], [.49, .79, .12], .04);
  k.part('crew_one_head', [0, y + .77, c], () => {
    k.oval('helmet', [0, y + .77, c], [.151, .168, .177]);
    k.oval('visor', [0, y + .78, c - .054], [.15, .081, .15]);
  });
  k.part('crew_one_body', [0, y + .42, c], () => {
    k.oval('suit', [0, y + .37, c + .023], [.212, .307, .171]);
    for (const s of [-1, 1]) {
      k.tube('suit', [s * .181, y + .54, c], [s * .162, y + .442, c - .37], .071, .049);
      k.tube('suit', [s * .11, y + .185, c + .05], [s * .13, y + .216, c - .427], .1, .087);
      k.tube('suit', [s * .13, y + .216, c - .427], [s * .13, y + .054, c - .61], .086, .06);
    }
  });
}
