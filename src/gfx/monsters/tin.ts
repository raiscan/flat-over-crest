/** Common coachwork. Set it down as drawn or take just the pieces you need. */
import { face, type BodyKit, type Sign, type V } from './body.ts';
import type { Section } from './kit.ts';

export interface Cab {
  paint?: string;
  roof?: string;
  /** distance from the eye to the rear wall, and to the top of the windscreen */ back?: number; brow?: number;
  /** Half width at the door. */ half?: number;
  mirrors?: boolean;
}
const trim = 'trim', alloy = 'metal_bright';
export function cabin(k: BodyKit, { paint = 'primary', roof = 'secondary', back = .7, brow = .483, half = .96, mirrors = true }: Cab = {}) {
  const y = k.belt, z = k.cab, top = k.roof, a = z - .924, b = z - brow, c = z + back, w = half - .127;
  const dz = b - a, dy = top - y - .085, slope = Math.atan2(dz, dy);
  const centre: V = [0, y + dy * .5, (a + b) / 2];
  k.rotate(centre, [slope, 0, 0], () => {
    k.box('glass', centre, [w * 2, Math.hypot(dy, dz), .018]);
    if (k.lod < 2) for (const s of [-1, 1]) {
      k.box(trim, [0, centre[1] + s * .486 * Math.hypot(dy, dz), centre[2]], [w * 2, .031, .028]);
      const foot = centre[1] - .478 * Math.hypot(dy, dz);
      k.box(trim, [s * .42, foot + .063, centre[2] - .023], [.571, .016, .017]);
      k.tube(trim, [s * .62, foot, centre[2] - .031], [s * .312, foot + .063, centre[2] - .031], .014);
      if (!k.lod) {
        k.box(trim, [s * (w - .016), centre[1], centre[2]], [.041, Math.hypot(dy, dz), .033]);
        k.tube(alloy, [s * .62, foot, centre[2] - .018], [s * .62, foot, centre[2] - .049], .023, .018, 7);
        k.box('metal_dark', [s * .42, foot + .076, centre[2] - .026], [.404, .009, .016]);
      }
    }
  });
  k.box('glass', [0, y + .35, c], [w * 1.9, .65, .015]);
  k.box(paint, [0, y + .012, c], [half * 2, .206, .072], .017);
  k.box(paint, [0, top - .116, c], [2 * w, .114, .067], .023);
  k.loft(roof, [
    [b - .126, top - .071, top - .037, w - .025, .012],
    [b - .035, top - .096, top - .002, w + .038, .039],
    [c - .02, top - .092, top, w + .044, .035],
    [c + .085, top - .078, top - .034, w + .012, .017],
  ]);
  k.both(s => {
    const x = s * half, u = s * w;
    k.tube(paint, [x - .062 * s, y - .025, a], [u, top - .049, b], .068, .055);
    k.tube(paint, [x - .061 * s, y - .025, c], [u, top - .05, c], .105, .085);
    k.tube(paint, [x, y - .012, a], [x, y - .012, c], .039);
    k.box(trim, [u, top - .086, .5 * (b + c)], [.037, .033, c - b + .074]);
    if (k.lod !== 2) {
      // A race cab has no side glass. The webbing stops a hand coming out in a roll.
      k.box(trim, [s * (w * .95 - .008), y + .35, c], [.035, .575, .031]);
      k.box(trim, [0, s < 0 ? y + .116 : top - .171, c], [w * 1.9, .032, .031]);
      if (!k.lod) {
        k.box(alloy, [s * (w + .04), top - .071, .5 * (b + c)], [.026, .022, c - b + .069]);
        k.tube(trim, [x * .947, y, c - .154], [u, top - .076, c - .13], .021, .021, 5);
        k.box(alloy, [s * (w + .027), top - .153, c - .13], [.04, .067, .089], .007);
        k.box('harness', [s * (w + .051), top - .218, c - .13], [.019, .11, .048]);
      }
      for (let i = 0; i < k.pick(8, 4, 0); i++) {
        const f = .11 + i / k.pick(9, 4.5, 1);
        k.tube(trim, [x * .95, y, a + .076 + f * (c - a - .16)], [u, top - .077, b + .03 + f * (c - b - .092)], .013, .013, 4);
      }
      if (!k.lod) for (let j = 1; j < 5; j++) {
        const f = j * .2, px = x * .95 + f * (u - x * .95), py = y + dy * f;
        k.tube(trim, [px, py, a + f * dz], [px, py, c], .012, .012, 4);
      }
      if (mirrors) {
        const p: V = [s * (half + .152), y + .166, a + .13];
        k.tube(trim, [x, y + .008, a + .167], p, .022);
        k.box(trim, p, [.221, .122, .09], .035);
        if (!k.lod) k.loft(paint, [
          [p[2] - .077, p[1] - .029, p[1] + .032, .053, .027, p[0] - .017 * s],
          [p[2] - .046, p[1] - .054, p[1] + .059, .101, .038, p[0]],
          [p[2] + .011, p[1] - .063, p[1] + .064, .113, .042, p[0]],
        ], 2);
        k.box('mirror', [p[0], p[1], p[2] + .046], [.184, .087, .012], .004);
      }
    }
  });
}

export interface Pickup extends Cab { stripe?: string; flanks?: boolean | ((p: Sign) => void); lights?: boolean; numbers?: boolean; bumpers?: boolean }
export function pickup(k: BodyKit, options: Pickup = {}) {
  const { paint = 'primary', stripe = 'secondary', back = .7, half = .96, flanks = true, lights = true, numbers = true, bumpers = true } = options;
  const { cab: c, floor: y, front: f, tail: t, belt: b } = k, start = c + back + .064, l = t - start, side = start + .5 * l;
  k.deck(paint, half * 2, false);
  skirts(k, paint, half, alloy, typeof flanks === 'function' ? flanks : undefined);
  k.loft(paint, [
    [f, y + .041, b - .046, half - .057, .052],
    [f + .102, y + .017, b - .02, half, .06],
    [c - 1, y + .026, b + .01, half, .059],
    [c - .91, y + .021, b, half, .044],
  ]);
  // The cab is hollow up to the belt. Leave the lap and the footwell clear.
  k.both(s => k.box(paint, [s * (half - .044), y + .211, (start + c - .956) * .5], [.088, .419, start - c + .91], .023));
  k.box(paint, [0, y + .19, start - .076], [2 * half - .044, .34, .084], .014);
  cabin(k, options);
  k.box(trim, [0, y + .105, side], [2 * half - .129, .056, l - .071], .023);
  if (k.lod < 2) for (let j = -6; j <= 6; j++) k.box('metal_dark', [j * .124, y + .137, side], [.041, .029, l - .095]);
  k.box(paint, [0, y + .238, t - .049], [2 * half, .406, .101], .029);
  k.box(paint, [0, y + .232, start - .023], [2 * half - .035, .316, .048], .018);
  k.both(s => {
    const x = s * half;
    k.box(paint, [x - s * .055, y + .235, side], [.11, .422, l], .026);
    k.box(alloy, [x - s * .055, b + .033, side], [.125, .031, l + .004], .011);
    if (flanks === true) {
      k.box(stripe, [x, y + .202, .5 * (f + t)], [.016, .104, t - f - .198]);
      if (k.lod < 2) k.box('accent', [x, y + .117, .5 * (f + t)], [.017, .03, t - f - .19]);
    }
    if (numbers) {
      const proud = typeof flanks === 'function' ? .024 : .014;
      if (!k.lod) k.box(trim, [x + (proud - .008) * s, y + .149, c - .14], [.015, .343, .491]);
      k.number(face(s), [x + proud * s, y + .149, c - .14], .484, paint);
    }
    if (k.lod !== 2) {
      // Below the belt the metal is pulled out over the wheels, and the lines of the door go with it.
      const gap = (z: number, h: number): V =>
        [x + (.012 + (.006 + hem(k, z)[1]) * Math.max(0, Math.min(1, (.34 - h) / .23))) * s, y + h, z];
      const a = c - .75, b0 = c + back - .061;
      k.path(trim, [gap(a, .385), gap(a, .34), gap(a, .11), gap(a, -.126), gap(a + .069, -.195),
        gap(b0 - .067, -.195), gap(b0, -.126), gap(b0, .11), gap(b0, .34), gap(b0, .385)], .008, 5);
      k.box(trim, gap(start - .032, .105), [.016, .547, .014]);
      k.box(trim, gap(b0 - .195, .344), [.031, .071, .242], .017);
      k.box(alloy, [x + .042 * s, b - .061, b0 - .194], [.031, .024, .193], .008);
      // Keep the shut lines and bonnet pins on the rise of the bonnet.
      const hood = (z: number) => b - .02 + .03 * (z - f - .102) / (c - 1.102 - f);
      for (const z of [f + .32, c - 1.25]) k.bolt([s * .759, hood(z), z], [0, 1, 0], .023);
      k.path(trim, [[s * .669, hood(f + .108), f + .108], [s * .669, hood(c - 1.028), c - 1.028]], .006, 5);
      if (!k.lod) {
        k.bolt(gap(b0 - .086, .282), [s, 0, 0], .012);
        for (const h of [-.081, .283]) k.box(alloy, gap(a, h), [.032, .057, .079], .009);
      }
    }
  });
  if (bumpers) for (const z of [f, t]) {
    const d = Math.sign(z);
    k.box(alloy, [0, y + .037, z + d * .037], [2 * half + .027, .097, .106], .026);
    if (k.lod !== 2) for (const s of [-1, 1]) k.box(trim, [s * .59, y + .048, z + d * .084], [.074, .125, .047], .013);
  }
  if (lights) {
    k.lights(f, t, y + .216, half - .217, k.id === 'stilts');
    k.grille([0, y + .213, f], [.993, .237], k.id === 'pogo' ? 5 : 8, k.id === 'pogo' ? 'metal_dark' : alloy);
  }
}

/** Height of the bottom edge of a flank at z, and how far the metal is pulled out there.
 * Even on the tall chassis there is a pressed arch over the axle, with a rolled return. */
function hem(k: BodyKit, z: number, step = .05) {
  const low = k.floor - .333, gap = Math.abs(Math.abs(z) - k.spec.wheelbase * .5) - (z > 0 ? k.travel.beam : 0);
  const crown = low + .167 * Math.max(0, 1 - (gap / .846) ** 2) ** 1.43;
  const y = Math.max(k.arch(z, low), k.arch(z - step * .72, low), k.arch(z + step * .72, low), crown) + .018;
  return [y, Math.max(0, (y - low) / .36) * .048];
}

/** The bottom edge follows the tyres, even the front one on full lock. Section spacing leaves room for the chord between points. */
export function skirts(k: BodyKit, mat = 'primary', half = .96, lip = 'metal_bright', design?: (p: Sign) => void) {
  const n = k.pick(78, 52, 29), low = k.floor - .333, end = k.tail - .095;
  k.both(s => {
    const edge: V[] = [], row: Section[] = [];
    for (let j = 0; j <= n; j++) {
      const z = end * (2 * j / n - 1), step = end * 2 / n;
      const [y, flare] = hem(k, z, step), x = s * (half - .047 + flare);
      row.push([z, y, k.floor + .102, .052, .017, x]); edge.push([x + .047 * s, y + .019, z]);
    }
    k.loft(mat, row, 1);
    if (design) {
      // The tape crosses the door, the bed and the flares. Its stripes keep the same height over a wheel.
      const top = k.floor + .34, width = end * 2, height = top - low;
      const points = s > 0 ? edge.slice().reverse() : edge;
      k.project(([, y, z]) => [(z + end) / width, (top - y) / height], () => k.drape([
        points.map(([, , z]) => [s * (half + .009), top, z]),
        points.map(([x, , z]) => [x + .012 * s, k.floor + .11, z]),
        points.map(([x, y, z]) => [x + .012 * s, y + .037, z]),
      ], [width, height], mat, design, .012));
    }
    if (k.lod < 2) {
      if (!k.lod) {
        k.path(trim, edge, .032, 6);
        for (let i = 3; i < n; i += 4) {
          const [x, y, z] = edge[i];
          if (y > low + .064) k.tube('metal_dark', [x + s * .018, y + .017, z], [x + s * .036, y + .017, z], .009, .009, 6);
        }
      }
      k.path(lip, edge.map(([x, y, z]) => [x + s * .024, y, z]), .015, k.pick(6, 4, 4));
    }
    const a = -k.spec.wheelbase / 2 + 1.11, b = k.spec.wheelbase / 2 - k.travel.beam - 1.035;
    if (b > a) {
      k.box(alloy, [s * (half + .012), low + .007, (a + b) / 2], [.19, .042, b - a], .015);
      if (k.lod === 0) for (let i = 0; i < 9; i++) k.box(trim, [s * (half + .059), low + .031, a + (b - a) * (i + .5) / 9], [.079, .008, .042]);
    }
  });
}
