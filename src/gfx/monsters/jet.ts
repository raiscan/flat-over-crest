/** A pallet, a pair of straps and a jet too long for the bed. */
import type { BodyKit, Pair, V } from './body.ts';
import { tau } from './kit.ts';

const steel = 'metal_dark', alloy = 'metal_bright', soot = 'trim';
const height = 3.16;
const axis = (z: number): V => [0, height, z];
const rim = (z: number, r: number, a: number): V => [r * Math.cos(a), height + r * Math.sin(a), z];

function load(k: BodyKit) {
  const n = k.pick(36, 24, 10);
  const ring = (mat: string, profile: Pair[]) =>
    k.rotate(axis(0), [0, -tau / 4, 0], () => k.lathe(mat, axis(0), profile, n));
  const casework = (mat: string, a: number, b: number, r: number, s = r) =>
    k.tube(mat, axis(a), axis(b), r, s, n);

  if (k.lod === 2) {
    casework(alloy, .703, .845, .741, .708);
    casework(steel, .845, 1.748, .708, .515);
    casework('#71675a', 1.748, 2.754, .515, .634);
    casework(soot, 2.754, 2.788, .594);
    ring(steel, [[2.716, .64], [2.954, .655], [3.425, .531], [3.425, .457], [2.742, .415]]);
    return;
  }
  // The intake rises behind the roof. The waist of the compressor leaves room for the ancillaries.
  ring(alloy, [[.693, .683], [.71, .72], [.757, .741], [.818, .737], [.956, .67],
    [.951, .605], [.753, .608], [.706, .639]]);
  casework(steel, .822, 1.188, .708, .633);
  casework('#878982', 1.188, 1.751, .631, .488);
  casework(steel, 1.75, 2.031, .499, .587);
  casework('#71675a', 2.027, 2.785, .587, .629);
  for (const [z, r] of [[.901, .716], [1.197, .673], [1.748, .531], [2.047, .622], [2.679, .658]])
    casework(steel, z - .028, z + .028, r);

  // The accessory box and the two manifolds sit proud of the waist.
  k.both(s => {
    k.box(steel, [s * .566, 3.047, 1.597], [.283, .332, .715], .075);
    k.tube('#676d6e', [s * .615, 3.244, 1.415], [s * .615, 3.244, 1.959], .116, .097, k.pick(16, 9, 5));
    for (const z of [1.347, 1.681]) {
      const path: V[] = [];
      for (let j = 0; j <= 8; j++) {
        const a = .199 + j * .143;
        path.push([s * .704 * Math.cos(a), height + .672 * Math.sin(a), z + .142 * Math.sin(2 * a)]);
      }
      path.push([s * .123, height + .477, z + .067]);
      k.path(steel, path, .045);
    }
  });

  // The open end must read from the chase camera, even with the burner out.
  casework(soot, 2.779, 2.789, .603);
  ring(steel, [[2.719, .638], [2.814, .668], [2.888, .652], [2.884, .544], [2.728, .482]]);
  ring('#312c2c', [[2.775, .581], [3.061, .587], [3.366, .5], [3.366, .474], [2.821, .431]]);
  // Dark radial webs in the throat, set behind the petals.
  casework('#554b42', 2.784, 2.893, .157, .113);
  k.hoop('#5f5852', 'z', axis(2.844), .328, .021, n);
  for (let j = 0; j < 12; j++)
    k.tube(steel, rim(2.828, .096, tau * j / 12), rim(2.85, .46, tau * (j + .28) / 12), .023, .029, 5);
  const blades = 16;
  for (let i = 0; i < blades; i++) {
    const a = tau * i / blades, half = tau * .505 / blades;
    const band = (z: number, r: number) => {
      const u = r + .014 * (i % 2);
      return [rim(z, u, a - half), rim(z, u, a + half), rim(z, u - .041, a + half), rim(z, u - .041, a - half)];
    };
    k.rail(i % 2 ? '#787876' : '#50535b',
      [band(2.831, .648), band(2.972, .657), band(3.425 - .053 * (i % 2), .527)]);
  }
}

function tie(k: BodyKit, z: number, radius: number) {
  // A flat sling, with straight runs from the load to the eyes on the bed.
  const width = .052, n = k.pick(18, 10, 6);
  const section = (x: number, y: number, a: number) => {
    const dx = .018 * Math.cos(a), dy = .018 * Math.sin(a);
    return [[x, y, z - width], [x + dx, y + dy, z - width], [x + dx, y + dy, z + width], [x, y, z + width]] as V[];
  };
  const rows = [section(.953, 2.659, .437)];
  for (let j = 0; j <= n; j++) {
    const a = .437 + (Math.PI - .874) * j / n;
    rows.push(section(radius * Math.cos(a), height + radius * Math.sin(a), a));
  }
  rows.push(section(-.953, 2.659, Math.PI - .437));
  k.rail('#f47319', rows.map(row => row.reverse()));
}

export function jet(k: BodyKit) {
  if (k.lod === 2) k.box('wood', [0, 2.449, 1.849], [1.521, .119, 1.94]);
  else {
    for (const x of [-.574, 0, .574]) k.box('wood', [x, 2.427, 1.849], [.123, .071, 1.871]);
    for (let i = 0; i < 8; i++) k.box('wood', [0, 2.484, .958 + i * .25], [1.521, .048, .197]);
  }
  k.box(soot, [0, 2.472, 2.706], [1.233, .415, .073], .025);
  k.box(steel, [0, 2.279, 2.74], [1.965, .134, .132], .021);
  load(k);
  tie(k, 1.041, .674);
  tie(k, 2.364, .616);
}
