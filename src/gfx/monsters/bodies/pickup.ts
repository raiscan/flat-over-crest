import type { Body, BodyKit, Sign, V } from '../body.ts';
import { pickup } from '../tin.ts';

// The same paint goes on a coachline, a racing flash and a long dropside. No lettering on the tape.
function tape(p: Sign, old: boolean, long: boolean) {
  if (old) {
    p.fill('accent', [0, 9], [63, 9], [70, 2], [100, 2], [100, 47], [70, 47], [63, 38], [0, 38]);
    p.fill('primary', [0, 12], [63, 12], [70, 5], [100, 5], [100, 43], [70, 43], [63, 34], [0, 34]);
    p.fill('secondary', [0, 15], [63, 15], [70, 8], [100, 8], [100, 39], [70, 39], [63, 31], [0, 31]);
    for (let i = 0; i < 3; i++) {
      const x = 91 + i * 2.6;
      p.fill('primary', [x, 8], [x + 1.4, 8], [x - 1.6, 39], [x - 3, 39]);
    }
  } else if (long) {
    p.fill('secondary', [0, 3], [100, 3], [100, 36], [53, 36], [47, 24], [0, 24]);
    p.fill('accent', [0, 28], [47, 28], [53, 40], [100, 40], [100, 45], [53, 45], [47, 33], [0, 33]);
    for (let i = 0; i < 6; i++) {
      const x = 77 + i * 3.3;
      p.fill('accent', [x, 9], [x + 2, 9], [x + 3.3, 30], [x + 1.3, 30]);
    }
  } else {
    p.fill('secondary', [0, 3], [18, 3], [35, 40], [58, 40], [77, 0], [100, 0], [100, 24], [84, 24], [63, 78], [33, 78], [16, 17], [0, 17]);
    p.fill('accent', [0, 22], [15, 22], [32, 84], [64, 84], [85, 30], [100, 30], [100, 38], [86, 38], [66, 98], [30, 98], [13, 30], [0, 30]);
    for (let i = 0; i < 3; i++) {
      const x = 60 + i * 3.8;
      p.fill('accent', [x, 4], [x + 2.2, 4], [x - 12, 34], [x - 14.2, 34]);
    }
  }
}

const black = 'trim', chrome = 'metal_bright', steel = 'metal_dark';

function bonnet(k: BodyKit) {
  const { id, front: f, cab: c, belt: b } = k, old = id === 'stilts', racer = id === 'pogo';
  const start = f + .102, end = c - 1, z = (start + end) * .5, length = end - start;
  const centre: V = [0, b - .005, z];
  // Work in the plane of the bonnet. The pressings, tape and bonnet clips all follow its slope.
  k.rotate(centre, [-Math.atan2(.03, length), 0, 0], () => {
    const y = centre[1];
    k.both(s => {
      const x = s * .498;
      k.loft('primary', [
        [start + .073, y - .016, y + .007, .081, .009, x],
        [start + .326, y - .022, y + .057, .106, .033, x],
        [end - .152, y - .012, y + .043, .103, .024, x],
        [end - .031, y - .021, y + .006, .093, .013, x],
      ], k.pick(3, 2, 1));
      if (racer) {
        k.box('secondary', [s * .129, y, z], [.197, .009, length]);
        k.box('accent', [s * .264, y, z], [.031, .009, length]);
      }
      if (k.lod === 2) return;
      const vents = old ? 4 : racer ? 3 : 6;
      for (let j = 0; j < vents; j++) {
        const v = end - .251 - j * .077;
        k.box(black, [x, y + .047, v], [.144, .018, .043]);
        if (!k.lod) k.rotate([x, y + .057, v], [.26, 0, 0], () =>
          k.box(old ? chrome : 'primary', [x, y + .057, v - .009], [.151, .012, .051]));
      }
      if (!k.lod) for (const v of [f + .32, c - 1.25]) {
        const pin = s * .759;
        k.path(chrome, [[pin, y + .019, v], [pin + s * .04, y + .019, v + .039],
          [pin + s * .008, y + .016, v + .054], [pin, y + .018, v - .023]], .004, 5);
      }
    });
    if (racer) {
      // Low, wide ram air intake. The striping continues on the brow above the slot.
      k.loft('primary', [[z - .364, y - .009, y + .052, .29, .023], [z - .296, y - .009, y + .109, .312, .049],
        [end - .237, y - .003, y + .073, .276, .031], [end - .078, y - .012, y + .007, .23, .007]], 2);
      k.box(black, [0, y + .047, z - .347], [.526, .066, .068], .027);
      if (k.lod !== 2) for (let i = -3; i <= 3; i++) k.box(steel, [i * .059, y + .047, z - .381], [.008, .057, .014]);
      k.both(s => k.loft('secondary', [
        [z - .364, y + .046, y + .055, .098, .002, s * .129],
        [z - .296, y + .103, y + .112, .098, .002, s * .129],
        [end - .237, y + .067, y + .076, .098, .002, s * .129],
        [end - .078, y + .001, y + .01, .098, .002, s * .129],
      ], 1));
    } else if (old) {
      k.path(chrome, [[0, y + .005, start], [0, y + .021, start + .326], [0, y + .014, end - .026]], .012, 6);
    } else if (k.lod !== 2) {
      k.box(black, [0, y + .006, end - .174], [.668, .024, .228], .011);
      for (let j = 0; j < 4; j++) k.box(steel, [0, y + .021, end - .258 + .057 * j], [.641, .012, .023]);
    }
  });
}

function fittings(k: BodyKit) {
  const { id, floor: y, front: f, tail: t, cab: c } = k, racer = id === 'pogo', old = id === 'stilts';
  // Folded valance, a bright upper bead and a towing loop visible in the shadow of the bumper.
  k.loft(racer ? 'secondary' : 'primary', [[f - .021, y - .076, y + .024, .764, .036],
    [f + .038, y - .098, y + .038, .846, .041], [f + .134, y - .038, y + .046, .78, .019]], 2);
  k.box(racer ? 'accent' : chrome, [0, y - .077, f - .012], [1.481, .027, .071], .01);
  k.box(black, [0, y + .225, t + .01], [1.169, .248, .027], .013);
  k.box(old ? chrome : 'accent', [0, y + .225, t + .021], [1.133, .219, .017]);
  k.sign('back', [0, y + .225, t + .032], [1.098, .197], 'primary', p => {
    p.text('secondary', k.spec.maker, 8, 21, 84, 58, .071, 1.92);
  });
  if (k.lod === 2) return;
  k.box(black, [0, y + .214, f - .074], [.219, .122, .035], .014);
  k.sign('front', [0, y + .214, f - .094], [.191, .093], '#141920', p => {
    p.line('accent', 4, [4, 7], [96, 7], [96, 93], [4, 93], [4, 7]);
    p.text('#fff7e3', k.spec.maker[0] + (racer ? '8' : old ? '4' : '6'), 24, 24, 53, 52, racer ? .17 : .03, 1.92);
    for (const x of [9, 80]) for (const h of [42, 56]) p.box('accent', x, h, 11, 5);
  });
  k.box(black, [0, y + .392, t + .008], [.272, .071, .03], .013);
  k.box(chrome, [0, y + .403, t + .031], [.223, .027, .025], .009);
  k.box(steel, [0, y + .453, t - .046], [1.664, .022, .093]);
  k.both(s => {
    const x = .921 * s;
    k.box(black, [x, y + .216, f - .031], [.056, .184, .044], .021);
    k.box('lamp_indicator', [x, y + .216, f - .053], [.039, .161, .024], .011);
    k.box(black, [s * .964, y + .365, f + .252], [.031, .062, .144], .013);
    k.box('lamp_indicator', [s * .981, y + .365, f + .252], [.016, .043, .117], .006);
    k.box(black, [s * .596, y + .25, t + .01], [.017, .333, .019]);
    k.tube(chrome, [s * .351, y + .1, t + .041], [s * .504, y + .1, t + .041], .021, .021, 8);
    if (k.lod) return;
    // Latches at each end, a hinge below and sockets for the load straps.
    k.box(steel, [s * .686, y + .379, t + .009], [.103, .098, .026], .01);
    k.box(chrome, [s * .686, y + .389, t + .026], [.076, .048, .024], .009);
    for (const h of [.365, .399]) k.bolt([s * .649, y + h, t + .019], [0, 0, 1], .007);
    for (const u of [.37, .485]) k.box(steel, [s * u, y + .093, t + .023], [.028, .049, .054]);
    const bed = c + .912;
    const eyes = id === 'sixpence' ? [t - .606, t - 1.498, t - 2.39] : [bed, (bed + t) / 2, t - .21];
    for (const z of eyes) {
      k.box(steel, [s * .908, y + .471, z], [.092, .024, .158], .009);
      k.path(chrome, [[s * .908, y + .471, z - .047], [s * .908, y + .514, z - .041],
        [s * .908, y + .514, z + .041], [s * .908, y + .471, z + .047]], .011, 6);
    }
    for (const z of [f, t]) for (const a of [.159, .841]) k.bolt([s * a, y + .039, z + Math.sign(z) * .088], [0, 0, Math.sign(z)], .016);
  });
}

/** Three dropsides. A workhorse with a load to collect, a racer with nothing to carry and a long one with nowhere to park. */
export default {
  id: 'pickup', name: 'Pickup', frames: ['stilts', 'pogo', 'sixpence'],
  draw(k) {
    const { id, floor: y, tail: t, cab: c } = k, old = id === 'stilts', long = id === 'sixpence';
    pickup(k, { brow: old ? .72 : long ? .59 : .454, back: long ? .94 : .69, flanks: p => tape(p, old, long) });
    bonnet(k);
    fittings(k);
    if (old) {
      // A home-made ladder. Extending it is the only way to get in.
      k.both(s => {
        const x = .3 * s, z = c + 1.1;
        k.box('metal_bright', [x, y + .203, .5 * (z + t)], [.05, .083, t - z - .1]);
        k.box('trim', [x, y + .202, t - .115], [.054, .091, .035]);
        k.strap([.77 * s, y + .422, c + .795], [.79 * s, y + .418, c + 1.268]);
        if (k.lod < 2) for (const v of [c + .795, c + 1.268])
          k.tube(steel, [s * .774, y + .421, v], [s * .892, y + .378, v], .023, .023, 6);
        if (!k.lod) for (const v of [c + 1.245, t - .33]) {
          k.path('harness', [[s * .149, y + .152, v], [s * .266, y + .257, v],
            [s * .335, y + .257, v], [s * .451, y + .149, v]], .019, 5);
          k.box(steel, [s * .304, y + .265, v], [.057, .026, .048], .007);
        }
      });
      if (k.lod < 2) for (let j = 0; j < 5; j++) k.tube('metal_bright', [-.3, y + .206, c + 1.23 + j * .259], [.3, y + .206, c + 1.23 + j * .259], .019);
    } else if (long) {
      // Five amber clearance lamps along the brow and polished boards over the long bed.
      if (k.lod !== 2) for (const x of [-.676, -.179, 0, .179, .676]) {
        k.box(steel, [x, k.roof + .007, c - .533], [.102, .043, .178], .021);
        k.box('#ef8126', [x, k.roof + .031, c - .586], [.081, .047, .102], .022);
      }
      k.both(s => {
        for (const h of [.51, .714]) k.box('wood', [s * .86, y + h, t - 1.52], [.052, .155, 2.96], .015);
        for (let i = 0; i < 4; i++) {
          const z = t - .16 - i * .892;
          k.box('metal_dark', [.9 * s, y + .586, z], [.039, .437, .071]);
          if (!k.lod) {
            for (const h of [.51, .714]) k.bolt([.92 * s, y + h, z], [s, 0, 0]);
            k.box(chrome, [s * .879, y + .796, z], [.092, .021, .083]);
            k.box(black, [s * .967, y + .368, z], [.03, .058, .112], .014);
            k.box('#ef8126', [s * .986, y + .368, z], [.015, .043, .095], .007);
          }
        }
      });
    } else {
      // Foil air dam, two tape stripes and a folded tonneau behind the cab.
      k.both(s => {
        const z = c + .09;
        k.box('primary', [s * .129, k.roof + .001, z], [.197, .007, 1.131]);
        k.box('accent', [s * .264, k.roof + .001, z], [.031, .007, 1.131]);
        if (!k.lod) {
          k.path('harness', [[s * .552, y + .133, c + .932], [s * .552, y + .432, c + .964],
            [s * .552, y + .432, c + 1.301], [s * .552, y + .133, c + 1.344]], .018, 6);
          k.box(chrome, [s * .552, y + .439, c + 1.087], [.063, .014, .055]);
        }
        for (let j = 0; j < 3; j++) k.box('trim', [s * .443, y + .389, c + 1.015 + .124 * j], [.86, .068, .12], .026);
      });
      k.aerial([.844, y + .366, c + 1.18], .74);
    }
  },
} satisfies Body;
