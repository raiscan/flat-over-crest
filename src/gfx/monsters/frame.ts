/** The three frames, from the hubs inwards. All the distances used for moving parts come from the rig. */
import { Kit, tau, type V } from './kit.ts';
import { axleZ, corners, joints } from './rig.ts';
import { wheel } from './wheel.ts';
import { battery, engine, seat } from './cockpit.ts';

const iron = 'metal_dark', bright = 'metal_bright', black = 'trim';

function runningGear(k: Kit, rim?: string) {
  const { radius: r, track } = k.spec, axles = k.travel.beam ? 3 : 2, old = k.id === 'stilts';
  const near = !k.lod, far = k.lod === 2, paint = old ? 'rim' : 'accent';
  for (let i = 0; i < axles * 2; i++) {
    const side = i % 2 ? 1 : -1, at: V = [side * track * .5, r, axleZ(k.id, i >> 1)];
    k.part('wheel_' + corners[i], at, () => wheel(k, side, at, rim));
  }
  for (let j = 0; j < axles; j++) {
    const z = axleZ(k.id, j), f = Math.sign(z), n = k.pick(12, 7, 5), reach = Math.max(1, track / 2 - .25);
    k.part('axle_' + corners[j * 2][0], [0, r, z], () => {
      k.tube(iron, [-reach, r, z], [reach, r, z], old ? .124 : .101, old ? .124 : .101, n);
      if (far) { k.oval(iron, [0, r, z], [.31, .238, .258], 6, 3); return; }
      // Cast iron centre, inspection cover, filler and a bright ring of bolt heads.
      k.lathe(iron, [0, r, z], [[-.33, .11], [-.239, .142], [-.147, .226], [.13, .245], [.226, .141], [.325, .11]], n);
      const cover = (y: number, d: number, x = 0): V => [x, y + r, z + f * d];
      k.tube(paint, cover(0, .137), cover(0, .243), .185, .18, n);
      k.tube(iron, cover(0, .242), cover(0, .291), .155, .099, n);
      if (near) for (let j = 0; j < 12; j++) {
        const t = j * tau / 12, x = .16 * Math.cos(t), h = .16 * Math.sin(t);
        k.tube(bright, cover(h, .24, x), cover(h, .256, x), .013, .013, 5);
      }
      // The inspection plate is a casting. A row of short cooling fins stops just above the plug.
      if (near) for (let i = 0; i < 4; i++) {
        k.box(iron, cover(.014 + i * .026, .292), [.19 - .009 * i * i, .012, .022]);
      }
      k.tube(black, cover(-.044, .283), cover(-.044, .295), .041, .038, n);
      k.tube(bright, cover(-.044, .289), cover(-.044, .314), .029, .024, 6);
      k.both(s => {
        const a = (x: number, h = 0, d = 0): V => [s * x, r + h, z + f * d];
        k.tube(paint, a(.555), a(.706), .136, .149, n);
        k.tube(iron, a(.682), a(.91), .161, .127, n);
        k.box(iron, a(.386), [.119, .317, .16], near ? .015 : 0);
        k.tube(paint, a(.482, .051), a(.553, .051), .106, .106, n);
        if (!near) return;
        k.tube(bright, a(.694), a(.716), .166, .166, 12);
        k.tube(bright, a(.348, -.109), a(.434, -.109), .031, .031, 6);
        k.tube(iron, a(.26, .034, .16), a(.301, .013, 0), .038);
        // Brake line and its two ferrules, strapped to the axle so the whole run travels with it.
        k.path(black, [a(.05, .184), a(.33, .139), a(.57, .159), a(.69, .091, .138), a(.807, .043, .151)], .014, 6);
        k.tube(bright, a(.517, .155), a(.553, .158), .021, .021, 6);
        k.tube(bright, a(.783, .053, .148), a(.822, .035, .152), .022, .022, 6);
        k.tube(iron, a(.821, .034, .151), a(.821, .034, .094), .024, .029, 6);
        k.tube(bright, a(.418, .003, .073), a(.418, .003, .097), .026, .024, 6);
      });
    });
  }
  joints(k.id, k.spec).forEach(({ kind, pin, foot, length }, i) => {
    // In the drawing all links stand on end along Y. The rig puts each foot on the moving pin.
    const at = (t: number, x = 0, z = 0): V => [pin[0] + x, pin[1] + t * length, pin[2] + z];
    const rod = (m: string, a: number, b: number, r: number, n = k.pick(7, 5, 4)) => k.tube(m, at(a), at(b), r, r, n);
    const collar = (t: number, r: number, m = bright) => rod(m, t - .022 / length, t + .022 / length, r);
    if (kind === 'shock') k.part('case' + i, pin, () => {
      const end = k.id === 'pogo' ? .53 : .584;
      // The case stays the same length. On impact the chrome rod disappears into the seal.
      rod(old ? 'helmet' : paint, 0, end, .064); collar(end, .072, iron);
      if (far) return;
      collar(.07, .071); collar(end - .048, .068, black);
      const x = -.116 * Math.sign(pin[0]);
      if (!old) {
        k.tube('rim', at(.027, x), at(.37, x), .046); k.tube(iron, at(.255, x), at(.287, x), .051);
        k.path(black, [at(.071), at(-.045), at(-.055, x), at(.044, x)], .014, 5);
        k.tube(bright, at(.113), at(.113, x), .025);
      }
      if (near) {
        collar(.114, .067, iron);
        k.tube(bright, at(-.002, -.079), at(-.002, .079), .027, .027, 6);
        // Indexed adjuster, dust seal and a pair of inspection bands below the upper mount.
        rod(black, .243, .319, .065);
        rod(bright, .255, .301, .066);
        rod('harness', .256, .266, .067);
        for (let i = 0; i < 5; i++) rod(iron, .436 + i * .013, .441 + i * .013, .066);
        k.tube(black, at(end + .005), at(end + .046), .058, .047, 9);
        if (!old) {
          k.tube(bright, at(.364, x), at(.391, x), .05, .047, 8);
          k.tube(iron, at(.389, x), at(.416, x), .026, .019, 6);
        }
      }
    });
    k.part('link' + i, pin, () => {
      if (kind === 'shock') {
        rod(bright, .255, 1, .032); if (!far) { rod(iron, .92, 1.02, .049); collar(.909, .049, bright); }
      } else if (kind === 'shaft') {
        rod(iron, 0, 1, .068);
        if (far) return;
        rod('rim', .576, .921, .075);
        for (const t of [.06, .94]) {
          collar(t, .087, paint);
          if (near) k.tube(bright, at(t, -.108), at(t, .108), .031, .031, 6);
        }
        if (near) for (let i = 0; i < 6; i++) rod(black, .148 + .033 * i, .164 + .033 * i, .079);
      } else if (kind === 'beam') {
        k.box(paint, at(.5), [.131, length, .193], near ? .03 : 0);
        if (!far) {
          k.box(iron, at(.5), [.139, length * .87, .108]);
          for (const t of [0, .5, 1]) {
            k.tube('rim', at(t, -.108), at(t, .108), .102, .102, near ? 10 : 6);
            if (near) {
              const s = Math.sign(pin[0]);
              k.tube(iron, at(t, s * .107), at(t, s * .129), .083, .076, 10);
              k.tube(bright, at(t, s * .128), at(t, s * .155), .051, .051, 6);
            }
          }
        }
      } else if (kind === 'leaf') {
        const dir = Math.sign(foot[2] - pin[2]);
        if (far) { k.box('rim', at(.5), [.125, length, .115]); return; }
        // Successively shorter leaves, held between two U-bolts above the axle.
        const leaves = near ? 7 : 3;
        for (let j = 0; j < leaves; j++) {
          const z = .131 / leaves, t0 = j * .099, steps = near ? 6 : 4;
          const rows = Array.from({ length: steps + 1 }, (_, l) => {
            const t = t0 + l * (1 - t0) / steps, a = ((j - leaves * .5) * z + t * (1 - t) * .406) * dir;
            return [at(t, -.055, a - .41 * z), at(t, -.055, a + .41 * z), at(t, .055, a + .41 * z), at(t, .055, a - .41 * z)];
          });
          k.rail(j % 2 ? 'cage' : iron, rows);
        }
        if (near) {
          k.box(bright, at(.884, 0, .038 * dir), [.119, .043, .149]);
          for (const x of [-.069, .069]) {
            k.tube(iron, at(.884, x, -.061), at(.884, x, .124), .012, .012, 6);
            k.tube(bright, at(.884, x, -.062), at(.884, x, -.083), .018, .018, 6);
          }
        }
      } else if (kind === 'ram') {
        if (far) return;
        rod(bright, .147, 1, .027); rod(iron, 0, .41, .046);
        if (near) { collar(.417, .049, paint); rod(iron, .971, 1.041, .048); }
      } else {
        rod(old ? 'cage' : paint, 0, 1, .039);
        if (near) for (const t of [.053, .947]) {
          collar(t, .044, iron);
          rod(bright, t - .044, t + .044, .037);
          collar(t < .5 ? .007 : .993, .042);
        }
      }
    });
    if (near && kind !== 'ram' && kind !== 'beam') k.tube(iron, [pin[0] - .066, pin[1], pin[2]], [pin[0] + .066, pin[1], pin[2]], .051, .051, 6);
  });
}

function chassis(k: Kit) {
  const old = k.id === 'stilts', long = k.id === 'sixpence', near = !k.lod, far = k.lod === 2;
  const y = k.floor, c = k.cab, top = y - .176, half = k.tail - .12;
  const m = old ? 'rim' : 'secondary', tube = (a: V, b: V, r = .048, mat = m) => k.tube(mat, a, b, r, r, k.pick(7, 5, 4));
  k.both(s => {
    const p = (h: number, z: number, w = .4): V => [w * s, h, z];
    if (old) {
      k.box(iron, p(top, 0), [.092, .174, 2 * half], near ? .009 : 0);
      if (!far) for (const h of [top - .096, top + .096]) k.box('rim', p(h, 0), [.143, .028, 2 * half]);
      for (let j = 0; j < 2; j++) for (const end of [-1, 1]) {
        const z = axleZ(k.id, j) + end * .664;
        k.box('rim', p((1.45 + top) / 2, z, .365), [.088, top - 1.42, .102]);
        if (!far) tube(p(1.45, z, .365), p(top, z - end * .366, .398), .033, iron);
      }
    } else {
      tube(p(top, -half), p(top, half), .056);
      // The straight truck has square bays, the short one a lower rail that kicks up at either axle.
      if (long) {
        k.box(iron, p(top, 0), [.106, .171, 2 * half]);
        if (!far) {
          tube(p(top - .276, -half), p(top - .276, half));
          for (let j = 0; j < 16; j++) tube(p(top - j % 2 * .276, (j / 8 - 1) * half), p(top - (1 - j % 2) * .276, ((j + 1) / 8 - 1) * half), .026);
        }
      }
    }
    k.path(m, [p(top, -1.448), p(1, -.434), p(1, .437), p(top, 1.481)], .055);
    for (const f of [-1, 1]) {
      const a = (long ? .29 : .42) * f;
      tube(p(1, f * .425), p(top, -f * .414), .039, iron);
      tube(p(1, a), p(top, a), .046, iron);
      tube(p(1.37, a), p(top, f * .97), .032);
      if (!far) {
        tube(p(top, f * 1.335), p(top - .21, f * (half - .36)), .033, iron);
        tube(p(top - .21, f * (half - .36)), p(top, f * half), .033);
        tube(p(y - .04, c + f * .52, .52), p(top, c + f * .52), .041, iron);
        k.box('rim', p(y - .017, c + f * .52, .52), [.127, .037, .122]);
        k.box(iron, p(top + .038, axleZ(k.id, f < 0 ? 0 : 1) - f * .241), [.187, .125, .097], near ? .018 : 0);
      }
    }
    if (near && old) {
      // Ladder to the footboard. A hinged bottom tread on two flat straps.
      for (const dir of [-1, 1]) {
        const b = dir * .227;
        k.path(iron, [p(1.77, b), p(1.685, b, .817), p(1.22, b, .891)], .023, 6);
        tube(p(1.243, b, .848), p(1.243, b, .921), .026, bright);
      }
      for (let i = 0; i < 3; i++) {
        const h = 1.209 + .217 * i, w = .899 - .035 * i;
        k.box('rim', p(h, 0, w), [.128, .041, .482], .009);
        for (let j = -4; j <= 4; j++) k.box(iron, p(h + .02, j * .047, w), [.093, .009, .018]);
      }
    }
    if (!far && !old) {
      // A U-shaped side hoop beside the oil pan, with a small skid on the show truck.
      const w = long ? .591 : .722;
      k.path(m, [p(top, -.595), p(1.14, -.369, w), p(1.14, .353, w), p(top, .617)], .036, k.pick(8, 5, 4));
      tube(p(1.14, -.369, w), p(1, -.356), .032, iron);
      tube(p(1.14, .353, w), p(1, .356), .032, iron);
      if (!long) k.box(iron, p(1.133, 0, w), [.067, .092, .646], near ? .018 : 0);
    }
    tube([-.4, top, s * half], [.4, top, s * half], .061, iron);
    tube([-.4, top, s * 1.405], [.4, top, s * 1.405], .051, m);
    // A tow loop, and on the high one a chain hanging slightly slack from the back.
    if (!far) {
      const d = s * (half + .168);
      // Cap the frame rails with a pressed crossmember and bolt the tow eyes through its web.
      const bar = (x: number, h: number, z: number): V => [x, top + h, s * (half + z)];
      k.box(iron, bar(0, 0, .012), [.942, .163, .119], near ? .031 : 0);
      k.box(m, bar(0, -.063, .064), [.884, .031, .048]);
      k.both(a => {
        k.box(black, bar(a * .286, .003, .073), [.163, .066, .015], near ? .007 : 0);
        if (!near) return;
        k.box('rim', bar(a * .127, .001, .072), [.116, .132, .031], .013);
        for (const h of [-.041, .041]) k.tube(bright, bar(a * .127, h, .084), bar(a * .127, h, .102), .014, .014, 6);
        k.tube(bright, bar(a * .42, 0, .056), bar(a * .42, 0, .091), .026, .026, 6);
        k.box(iron, bar(a * .287, -.003, .082), [.011, .067, .009]);
      });
      k.path('harness', [[-.134, top, s * half], [-.081, top - .048, d], [.081, top - .048, d], [.134, top, s * half]], .021, 6);
      if (near && old) {
        for (let i = 0; i < 17; i++) {
          const t = i / 16, x = t * .728 - .364, y = top - .728 * t * (1 - t), a = [x, y, s * half] as V;
          k.rotate(a, [i % 2 * Math.PI / 2, 0, Math.atan(2 * t - 1)], () => k.path(i % 2 ? iron : 'rim', [
            [x - .032, y, a[2]], [x - .023, y + .017, a[2]], [x + .023, y + .017, a[2]], [x + .031, y, a[2]],
            [x + .023, y - .017, a[2]], [x - .023, y - .017, a[2]], [x - .032, y, a[2]],
          ], .007, 4));
        }
      }
    }
  });
  if (!far) {
    // A radiator with two electric fans, at the end furthest from the engine.
    const f = old ? 1 : -1, z = f * (old ? .955 : 1.112);
    k.box(iron, [0, top - .13, z], [.771, .407, .114], near ? .033 : 0);
    k.both(s => {
      const a: V = [s * .189, top - .123, z + f * .069];
      k.tube(black, a, [a[0], a[1], z], .155, .155, near ? 14 : 8);
      k.tube('rim', a, [a[0], a[1], z + f * .116], .061, .05, 7);
      if (!near) return;
      for (let j = 0; j < 6; j++) k.rotate(a, [0, 0, j * tau / 6], () => {
        k.box('cage', [a[0] - .022, a[1] + .088, a[2] + f * .013], [.051, .107, .017]);
      });
      k.path(black, [[s * .347, top - .197, z], [s * .312, top - .347, z * .68],
        [s * .306, top - .23, -.489 * f], [s * .218, top - .264, f * -.678]], .024, 6);
      if (s > 0) for (let i = -6; i <= 6; i++) k.box('rim', [i * .056, top - .136, z - f * .061], [.011, .312, .017]);
    });
  }
  k.box(iron, [0, 1.005, 0], [.914, .073, 1.012], near ? .024 : 0);
  k.box('rim', [0, 1.132, 0], [.433, .217, .81], near ? .052 : 0);
  if (near) {
    for (let i = -3; i <= 3; i++) k.box('cage', [i * .11, .966, 0], [.037, .025, .93]);
    k.both(s => { for (let i = -3; i <= 3; i++) k.tube(bright, [s * .409, .955, i * .14], [s * .409, .976, i * .14], .021, .021, 6); });
  }
}

export function frame(k: Kit, electric = false, rim?: string) {
  runningGear(k, rim); chassis(k); if (electric) battery(k); else engine(k);
  k.part('cab', [0, 0, 0], () => seat(k));
}
