/** Everything that stays in the truck when the four body pins come out. */
import { Kit, tau, type V } from './kit.ts';
import { crank, prizeDrawing } from './rig.ts';

const iron = 'metal_dark', bright = 'metal_bright', black = 'trim', steel = 'rim';

/** Four lead boxes, three copper bridges and a pair of heavy cables. Each box contributes twelve volts. */
export function battery(k: Kit) {
  const [, y, z] = crank(k.id), near = !k.lod, n = k.pick(14, 9, 5);
  const p = (x: number, h: number, l: number): V => [x, y + h, z + l];
  k.tube(iron, p(0, -.08, -.332), p(0, -.08, .332), .198, .198, n);
  k.box(steel, p(0, .148, 0), [.81, .072, .697], near ? .024 : 0);
  if (near) for (let j = -4; j <= 4; j++) k.tube(steel, p(0, -.08, j * .06), p(0, -.08, j * .06 + .011), .211, .211, n);
  k.both(s => {
    const x = s * .192;
    for (const l of [-.163, .163]) {
      k.box('secondary', p(x, .28, l), [.356, .202, .301], near ? .015 : 0);
      k.box(black, p(x, .396, l), [.372, .05, .313]);
      if (!k.lod) for (const t of [-1, 1]) k.tube(t < 0 ? bright : 'harness', p(x + .083 * s * t, .409, l), p(x + .083 * s * t, .452, l), .022, .018, 6);
    }
    if (k.lod < 2) {
      k.box(bright, p(.275 * s, .45, 0), [.031, .013, .356]);
      k.path(s < 0 ? black : 'harness', [p(.109 * s, .45, -.163), p(.1 * s, .456, -.33), p(.152 * s, .01, -.394), p(.118 * s, -.07, -.298)], .017, 5);
    }
  });
  if (k.lod < 2) k.box(bright, p(0, .45, .163), [.234, .013, .031]);
}

/** Rock the banks together. The exhaust tips stop where the backfire starts. */
export function engine(k: Kit) {
  const at = crank(k.id), [, y, z] = at, near = !k.lod, far = k.lod === 2, old = k.id === 'stilts';
  const block = old ? 'harness' : 'primary', n = k.pick(9, 6, 4);
  const p = (x: number, h: number, l: number): V => [x, y + h, z + l];
  const ring = (m: string, h: number, l: number, r: number, d: number, count = n) => k.tube(m, p(0, h, l), p(0, h, l - d), r, r, count);
  k.part('motor', at, () => {
    k.box(block, at, [.439, .359, .635], near ? .056 : 0);
    k.box(iron, p(0, -.203, .063), [.284, .141, .451], near ? .031 : 0);
    k.box(bright, p(0, .268, 0), [.276, .154, .447], near ? .047 : 0);
    k.box(steel, p(0, .44, 0), [.39, .159, .421], near ? .024 : 0);
    if (near) {
      for (let i = 0; i < 9; i++) k.box(iron, p(0, .244, i * .044 - .188), [.298, .127, .013]);
      ring(iron, -.012, -.294, .096, .047, 14);
      ring(bright, -.012, -.339, .061, .016, 12);
    }
    k.both(s => {
      const b = p(.218 * s, .132, -.012);
      k.rotate(b, [0, 0, -.598 * s], () => {
        k.box(block, b, [.199, .26, .607], near ? .04 : 0);
        k.box(near ? bright : steel, p(.218 * s, .26, -.012), [.209, .093, .641], near ? .028 : 0);
        if (near) for (let j = -1; j <= 1; j++) k.box(iron, p(.218 * s + .031 * j, .306, -.012), [.014, .017, .53]);
      });
      if (far) return;
      k.tube(black, p(.091 * s, -.015, -.329), p(.081 * s, .254, -.329), .014, .014, 5);
      if (!near) return;
      for (let j = 0; j < 4; j++) {
        const l = -.226 + j * .15;
        k.path(black, [p(s * .132, .124, .268), p(s * .236, .336, l), p(s * .313, .21, l)], .011, 5);
        k.tube(bright, p(s * .306, .181, l), p(s * .376, .192, l), .019, .019, 6);
      }
    });
    if (!far) for (let j = -1; j <= 1; j++) k.tube(black, p(j * .119, .457, -.197), p(j * .119, .457, -.222), .057, .053, n);
  });
  const mouth = p(0, .457, -.223);
  k.part('mouth', mouth, () => {
    if (far) return;
    for (let j = -1; j <= 1; j++) k.tube('accent', p(j * .119, .457, -.222), p(j * .119, .457, -.226), .047, .047, n);
    k.tube(bright, p(-.199, .457, -.227), p(.199, .457, -.227), .007, .007, 5);
  });
  k.part('belt', p(0, .252, -.334), () => {
    if (far) return;
    ring(iron, .252, -.208, .082, .131, 12); ring(bright, .252, -.336, .071, .012, 12);
    if (near) for (let j = 0; j < 5; j++) {
      const t = j * tau / 5, x = .044 * Math.sin(t), h = .252 + .044 * Math.cos(t);
      k.tube(black, p(x, h, -.343), p(x, h, -.352), .017, .017, 6);
    }
  });
  k.both(s => {
    const [x, h, l] = k.spec.pipes[s > 0 ? 1 : 0];
    // Four equal pipes meet just below the bent outlet.
    const end: V = [x, h - .14, l];
    if (near) for (let j = 0; j < 4; j++) {
      const a = -.216 + j * .145;
      k.path(old ? steel : bright, [p(s * .25, .123, a), p(s * (.417 + j * .025), .104, a),
        p(s * (.464 + j * .028), -.089, a + .017), [x * .908, h - .214, l + (a > 0 ? .035 : -.035)], end], .039, 7);
    } else k.tube(steel, at, end, .095, .071, 5);
    k.path(iron, [[x * .878, h - .203, l], end, [x, h, l]], .081, n);
    k.tube(bright, [x, h - .112, l], [x, h + .007, l], .086, .086, n);
    k.tube(black, [x, h, l], [x, h + .008, l], .067, .07, n);
    if (near) k.tube(iron, [x, h - .075, l], [s * .409, k.floor - .19, l], .022, .022, 5);
  });
}

export function seat(k: Kit) {
  const y = k.floor, c = k.cab, near = !k.lod, far = k.lod === 2;
  const pair = k.spec === prizeDrawing, width = pair ? .58 : .427;
  let offset = 0;
  const p = (x: number, h: number, l: number): V => [x + offset, y + h, c + l];
  const n = k.pick(8, 5, 4), tube = (a: V, b: V, r: number, m = 'secondary') => k.tube(m, a, b, r, r, n);
  // Four big tubes clear a helmet. The straps pass through the seat back and meet below the wheel.
  k.both(s => {
    const a = width * s;
    k.path('secondary', [p(a, -.172, -.843), p(a, 1.098, -.424), p(a, 1.098, .405), p(a, -.176, .473)], .041, n);
    tube(p(-width, 1.098, s * .411), p(width, 1.098, s * .411), .04);
    if (far) return;
    tube(p(a, .048, .455), p(a, .406, -.657), .032);
    tube(p(a, .412, .431), p(-a, .08, .45), .028);
    tube(p(a, .11, -.746), p(a, .11, .458), .032);
    k.box('interior', p(s * (pair ? .5 : .223), .261, .13), [.091, .278, .348], near ? .032 : 0);
    if (near) {
      tube(p(a, .663, -.568), p(a, .903, -.49), .048, black);
      tube(p(a, .636, -.58), p(a, .664, -.57), .048, 'accent');
      k.box(iron, p(a, .188, -.213), [.058, .109, .041]);
    }
  });
  k.box('interior', p(0, -.082, 0), [1.197, .164, 1.427], near ? .029 : 0);
  const cushion = () => {
    k.box('interior', p(0, .055, .05), [.49, .115, .55], near ? .041 : 0);
    k.box('interior', p(0, .463, .228), [.49, .883, .12], near ? .041 : 0);
  };
  if (pair) {
    k.box(black, p(-.28, .474, -.724), [.572, .224, .197], near ? .029 : 0);
    if (!far) {
      k.box('interior', p(-.282, .454, -.62), [.434, .141, .024], .012);
      k.box(steel, p(-.282, .489, -.607), [.096, .016, .018]);
    }
    k.box('interior', p(-.282, .202, -.747), [.611, .411, .068]);
    offset = .278;
  }
  cushion();
  k.box('interior', p(0, .199, -.747), [.822, .411, .068]);
  if (!far) {
    k.box('interior', p(-offset, .379, .469), [pair ? 1.133 : .843, .768, .062]);
    k.both(s => {
      k.box(iron, p(s * .382, .228, -.654), [.059, .443, .092]);
      tube(p(s * .293, .163, .428), p(s * .293, .731, .423), .049, 'harness');
      for (const h of [.216, .65]) tube(p(s * .293, h, .398), p(s * .293, h + .027, .398), .055, steel);
      k.box(steel, p(s * .131, .116, -.697), [.119, .132, .027]);
    });
    tube(p(.313, .097, -.196), p(.314, .354, -.245), .018, steel);
    k.oval(black, p(.314, .358, -.246), [.039, .063, .039], 8, 4);
    if (near) {
      for (let i = -4; i <= 4; i++) k.box(black, p(.103 * i, .082, -.453), [.046, .019, .46]);
      k.box(iron, p(-.321, .143, -.244), [.137, .167, .417], .012);
      for (let j = -2; j <= 2; j++) tube(p(-.32, .228, -.24 + .05 * j), p(-.32, .26, -.251 + .05 * j), .009, 'accent');
    }
  }
  k.box(black, p(0, .474, -.724), [pair ? .581 : .847, .224, .197], near ? .029 : 0);
  k.both(s => {
    const x = .113 * s, at = p(x, .476, -.618);
    if (!far) {
      k.tube(steel, p(x, .476, -.648), at, .094, .094, near ? 24 : 9);
      k.tube(black, at, p(x, .476, -.61), .086, .086, near ? 22 : 8);
      if (near) for (let i = -6; i <= 6; i++) {
        const a = i * .385, u = Math.sin(a), v = Math.cos(a);
        tube(p(x + .067 * u, .476 + .067 * v, -.608), p(x + .08 * u, .476 + .08 * v, -.608), .0037, i > 4 ? 'harness' : 'dash');
      }
    }
    k.part(s < 0 ? 'needle_rpm' : 'needle_speed', at, () => {
      if (!far) tube(p(x, .466, -.604), p(x, .545, -.604), .004, 'dash');
    });
    if (near) for (const a of [-1, 1]) {
      const x = s * (pair ? .226 : .32) + a * .031;
      k.tube(steel, p(x, .466, -.643), p(x, .466, -.61), .022);
      tube(p(x, .466, -.61), p(x, .484, -.585), .008, a > 0 ? 'accent' : 'harness');
    }
  });
  const boss = p(0, .405, -.387);
  tube(p(0, .349, -.713), boss, .046, iron);
  k.part('steering_wheel', boss, () => {
    if (far) return;
    const count = near ? 24 : 13;
    k.path(black, Array.from({ length: count + 1 }, (_, j) => p(.166 * Math.sin(j * tau / count), .405 + .166 * Math.cos(j * tau / count), -.387)), .019, near ? 7 : 4);
    for (const a of [1.63, Math.PI, -1.63]) tube(boss, p(.166 * Math.sin(a), .405 + .166 * Math.cos(a), -.387), .016, steel);
    tube(p(0, .405, -.387), p(0, .405, -.358), .054, iron);
    if (near) {
      tube(p(0, .405, -.357), p(0, .405, -.351), .031, 'accent');
      for (let j = 0; j < 8; j++) {
        const x = .043 * Math.cos(j * tau / 8), h = .405 + .043 * Math.sin(j * tau / 8);
        tube(p(x, h, -.361), p(x, h, -.351), .004, bright);
      }
    }
    tube(p(-.015, .571, -.387), p(.015, .571, -.387), .02, 'accent');
  });
  const helmet = () => {
    k.oval('helmet', p(0, .77, 0), [.151, .168, .177], k.pick(18, 10, 6));
    k.oval('visor', p(0, .786, -.049), [.151, .082, .15]);
    if (!far) {
      k.oval('helmet', p(0, .69, -.115), [.113, .066, .077], 9, 5);
      tube(p(-.154, .781, -.02), p(.154, .781, -.02), .029, iron);
      if (near) {
        tube(p(-.059, .692, -.183), p(.059, .692, -.183), .012, black);
        k.path('accent', [p(0, .791, .178), p(0, .907, .1), p(0, .934, .011), p(0, .912, -.094), p(0, .854, -.145)], .018, 5);
      }
    }
  };
  if (pair) {
    // On a circuit both the reader and that seat come out. On a stage the book lies open on their lap.
    offset = -.278;
    k.part('seat_codriver', p(0, .42, 0), cushion);
    k.part('crew_codriver', p(0, .744, 0), () => {
      helmet();
      k.oval('suit', p(0, .37, .023), [.212, .307, .171]);
      if (far) return;
      k.both(s => {
        k.tube('suit', p(s * .16, .51, .025), p(s * .184, .293, -.249), .078, .055, n);
        k.tube('suit', p(s * .11, .185, .05), p(s * .13, .19, -.395), .095, .072, n);
        k.tube('harness', p(s * .139, .58, -.064), p(s * .033, .33, -.156), .024, .024, n);
        const page = p(.073 * s, .311, -.286);
        k.rotate(page, [.41, 0, .134 * s], () => {
          k.box('dash', page, [.146, .018, .214], .005);
          if (near) for (let i = -2; i <= 2; i++) k.box(black, [page[0], page[1] + .01, page[2] + i * .032], [.096, .003, .006]);
        });
      });
    });
    offset = .278;
  }
  k.part(pair ? 'crew_driver' : 'crew_one_head', p(0, .744, 0), helmet);
  k.part('crew_one_body', p(0, .42, 0), () => {
    k.oval('suit', p(0, .37, .023), [.212, .307, .171]);
    if (far) return;
    k.both(s => {
      k.tube('suit', p(s * .18, .53, .025), p(s * .238, .328, -.109), .086, .061, n);
      k.tube('suit', p(s * .11, .185, .05), p(s * .13, .216, -.427), .1, .087, n);
      k.tube('suit', p(s * .13, .216, -.427), p(s * .13, .054, -.61), .086, .06, n);
      k.path('harness', [p(s * .135, .631, .21), p(s * .139, .628, -.016), p(s * .107, .497, -.127), p(s * .03, .317, -.155)], .027, 5);
      if (near) {
        k.box(bright, p(s * .089, .455, -.135), [.076, .032, .047]);
        k.box(black, p(s * .128, .056, -.646), [.127, .135, .17], .03);
      }
    });
    k.box(bright, p(0, .319, -.161), [.09, .068, .044]);
  });
  k.both(s => {
    const elbow = p(s * .238, .328, -.109);
    k.part(s < 0 ? 'crew_one_L' : 'crew_one_R', elbow, () => {
      if (far) return;
      const hand: V = [elbow[0], elbow[1] + .295, elbow[2]];
      k.tube('suit', elbow, hand, .062, .042, n);
      k.oval('helmet', hand, [.052, .053, .05], 8, 4);
    });
  });
}
