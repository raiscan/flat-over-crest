/** Fittings on the two Norrbo boxes. */
import { F, X, Z, at, black, body, bright, dark, marker, mul, paint, pipe, plus, sides, steps, stud, unit, type Press, type UV, type V } from './parts.ts';

/** Rubber seal and barrel hinges around a locker or a door. Keep the paint and lettering on its skin. */
export function sealDoor(p: Press, s: number, y: number, z: number, long: number, high: number, service = false) {
  for (const t of sides) {
    p.box(body, dark, at(s * 1.241, y, z + t * high / 2), [.007, .011, long + .01]);
    p.box(body, dark, at(s * 1.241, y + t * long / 2, z), [.007, high, .011]);
    if (service) continue;
    const hinge = at(s * 1.251, y + .17 * t, z - high / 2 + .022);
    p.tube(body, 'alu', plus(hinge, Z, -.048), plus(hinge, Z, .048), .013, 8, true);
    stud(p, body, plus(hinge, [s * .012, 0, -.026]), mul(X, s), .007, dark);
  }
}

/** Two handrails and the rungs between. On the workshop the lower run stands clear of both tyres. */
export function access(p: Press, top: number, soup = false) {
  const count = p.count(8, 5, 3)!;
  const rail = (x: number) => {
    const low = soup ? [at(x, -3.08, 2.72), at(x, -3.16, 2.77)]
      : [at(x, -3.08, 1.35), at(x, -3.45, 1.35), at(x, -3.54, 1.46), at(x, -3.54, 2.59),
        at(x, -3.46, 2.715), at(x, -3.20, 2.802)];
    const high = [at(x, -3.18, 2.93), at(x, -3.18, top + .075), at(x, -3.12, top + .163),
      at(x, -3.00, top + .148), at(x, -2.98, top)];
    const { way } = pipe(p, body, 'alu', [...low, ...high], .017, p.count(3, 2, 1)! * (low.length + high.length - 1), count);
    // Measure on the rail we actually draw so a rung on the bend seats at both ends, even at a distance.
    return (z: number): V => {
      const i = way.findIndex(q => q[1] >= z), a = way[i - 1]!, b = way[i]!;
      return [x, z, a[2] + (z - a[1]) * (b[2] - a[2]) / (b[1] - a[1])];
    };
  };
  const left = rail(-.2), right = rail(.2);
  for (const z of soup ? [2.85, 3.10, 3.35, 3.60] : steps(p.count(8, 6, 4)!, 1.505, 3.55)) {
    const a = left(z), b = right(z);
    p.tube(body, 'alu', a, b, .014, count);
    if (!p.lod) p.lathe(body, black, plus(a, X, .20), X, [[-.127, .013], [-.122, .018], [.122, .018], [.127, .013]], 8);
  }
  if (!p.lod) for (const point of [left, right]) for (const z of [2.913, top - .055]) {
    const a = point(z);
    p.box(body, dark, [a[0], z, (a[2] + 3.07) / 2], [.063, .057, a[2] - 3.07]);
    stud(p, body, plus(a, Z, .016), Z, .010);
  }
}

/** Clearance lamps and triangular keepers for the two spares. */
export function coach(p: Press, top: number, coloured: UV, soup = false) {
  if (p.lod) return;
  for (const s of sides) {
    marker(p, body, at(s * 1.095, 1.125, top - .109), F);
    marker(p, body, at(s * 1.095, -3.086, top - .109), Z, true);
    if (soup) {
      for (const y of [-3.07, 1.11]) p.box(body, 'alu', at(s * 1.233, y, 2.415), [.03, 2.16, .046]);
      p.box(body, 'alu', at(s * 1.234, -.98, top - .017), [.033, .036, 4.18]);
    }
    for (const y of [-3.07, 1.11]) for (const h of steps(6, 1.405, top - .055))
      stud(p, body, at(s * 1.249, y, h), mul(X, s), .009, dark);
    // Spindles pass through the dish. All three arms grip the rim, clear of the rubber.
    const q = at(s * (soup ? .64 : .66), -3.422, soup ? 2.03 : 2.06);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3, r: [number, number, number] = [Math.sin(a), Math.cos(a), 0];
      const end = plus(q, r, .280);
      p.box(body, paint, plus(q, r, .162), [.051, .276, .027], .008, coloured, [[r[1], -r[0], 0], r, Z]);
      p.tube(body, dark, plus(end, Z, -.130), plus(end, Z, .025), .022, 9, true);
      stud(p, body, plus(end, Z, .026), Z, .016);
    }
    p.lathe(body, dark, q, Z, [[-.021, .095], [.018, .096], [.027, .078], [.027, .001]], 20);
    p.lathe(body, bright, q, Z, [[.026, .083], [.034, .078], [.034, .064]], 18);
    stud(p, body, plus(q, Z, .028), Z, .046, soup ? 'brass' : bright);
    // The winch leaves space for one inlet. The other side carries the registration.
    if (!soup && s < 0) {
      for (const t of sides) stud(p, 'bumper_F', at(-.57 + t * .188, 3.150, 1.20), F, .007, dark);
      continue;
    }
    const x = soup ? .978 : .68, nose = at(s * x, soup ? 3.146 : 3.136, 1.20);
    p.box('bumper_F', black, nose, [.209, .132, .022], .008);
    for (const h of [-.03, 0, .03])
      p.box('bumper_F', 'alu', plus(nose, [0, h, -.017]), [.177, .010, .018], 0, undefined, [X, unit([0, 1, .3]), unit([0, -.3, 1])]);
    for (const d of sides) stud(p, 'bumper_F', plus(nose, X, d * .145), F, .014, dark);
  }
}
