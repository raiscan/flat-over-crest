import type { Body } from '../body.ts';
import { pickup } from '../tin.ts';

/** Three dropsides. A workhorse with a load to collect, a racer with nothing to carry and a long one with nowhere to park. */
export default {
  id: 'pickup', name: 'Pickup', frames: ['stilts', 'pogo', 'sixpence'],
  draw(k) {
    const { id, floor: y, front: f, tail: t, cab: c } = k, old = id === 'stilts', long = id === 'sixpence';
    pickup(k, { brow: old ? .72 : long ? .59 : .454, back: long ? .94 : .69 });
    k.sign('back', [0, y + .224, t + .016], [1.097, .197], 'primary', p => {
      p.text('secondary', k.spec.maker, 8, 20, 84, 60, .071, 1.92);
    });
    if (k.lod !== 2) {
      k.box('trim', [0, y + .214, f - .074], [.208, .106, .035], .014);
      k.sign('front', [0, y + .214, f - .094], [.185, .082], '#141920', p => p.text('#f0e7c4', id === 'pogo' ? '8' : long ? '6' : '4', 35, 14, 30, 72));
    }
    if (old) {
      // A home-made ladder. Extending it is the only way to get in.
      k.both(s => {
        const x = .3 * s, z = c + 1.1;
        k.box('metal_bright', [x, y + .203, .5 * (z + t)], [.05, .083, t - z - .1]);
        k.box('trim', [x, y + .202, t - .115], [.054, .091, .035]);
        k.strap([.77 * s, y + .422, c + .795], [.79 * s, y + .418, c + 1.268]);
      });
      if (k.lod < 2) for (let j = 0; j < 5; j++) k.tube('metal_bright', [-.3, y + .206, c + 1.23 + j * .259], [.3, y + .206, c + 1.23 + j * .259], .019);
    } else if (long) {
      // Polished boards over the long bed and tie-downs along both sides.
      k.both(s => {
        for (const h of [.51, .714]) k.box('wood', [s * .86, y + h, t - 1.52], [.052, .155, 2.96], .015);
        for (let i = 0; i < 4; i++) {
          const z = t - .16 - i * .892;
          k.box('metal_dark', [.9 * s, y + .586, z], [.039, .437, .071]);
          if (!k.lod) for (const h of [.51, .714]) k.bolt([.92 * s, y + h, z], [s, 0, 0]);
        }
      });
    } else {
      // Foil air dam, two tape stripes and a folded tonneau behind the cab.
      k.both(s => {
        const z = .5 * (f + c - 1.026);
        k.rotate([0, k.belt, z], [-.032, 0, 0], () => {
          k.box('secondary', [s * .129, k.belt - .004, z], [.197, .016, c - 1.195 - f]);
          k.box('accent', [s * .264, k.belt - .004, z], [.031, .016, c - 1.195 - f]);
        });
        for (let j = 0; j < 3; j++) k.box('trim', [s * .443, y + .389, c + 1.015 + .124 * j], [.86, .068, .12], .026);
      });
      k.aerial([.844, y + .366, c + 1.18], .74);
    }
  },
} satisfies Body;
