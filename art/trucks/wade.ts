/** The two Wades have the same hinge down the bonnet, sprung catches, folded louvres and enamel badge. */
import type { Solid } from './shape.ts';
import { F, X, Y, at, black, body, bright, dark, mul, outward, pipe, plus, sides, spot, steps, stud, type Press } from './parts.ts';

export function bonnet(p: Press, nose: Solid, dressed: boolean) {
  const badge = plus(at(...spot(nose, 'F', 0, 1.60)), F, .024);
  p.lathe(body, 'brass', badge, F, [[-.016, .050], [.004, .052], [.010, .044], [.007, .037]], 18);
  p.lathe(body, black, badge, F, [[.006, .042], [.007, .0001]], 18);
  const top = (y: number) => plus(at(...spot(nose, 'T', 0, y)), Y, .006);
  if (!dressed) for (const y of steps(8, 1.24, 2.61))
    p.tube(body, 'brass', top(y - .042), top(y + .042), .014, 8, true);

  for (const s of sides) {
    const point = (y: number, z: number, d = .005) => {
      const w = spot(nose, s > 0 ? 'R' : 'L', y, z);
      return plus(at(...w), outward(nose, w), d);
    };
    // Half a W on the radiator, a pair of bright bars reaching out from it.
    const letter = (x: number, y: number) => plus(badge, [s * x, y, -.011]);
    for (const [a, b] of [[letter(.029, .019), letter(.014, -.020)], [letter(.014, -.020), letter(0, .012)]] as const)
      p.tube(body, 'brass', a, b, .005, 6);
    for (const h of [-.013, .013]) p.tube(body, bright, letter(.047, h), letter(.120, h), .006, 6);
    // The black mouth tapers out at either end, with a rolled edge on the forward side.
    for (const y of dressed ? steps(8, 1.35, 2.10) : steps(10, 1.30, 2.20)) {
      const rows = [-1, -.84, -.5, 0, .5, .84, 1], h = dressed ? .155 : .128;
      const vent = (u: number, t: number) => {
        const end = 1 - .85 * Math.abs(t) ** 5;
        return point(y - h * .26 * t + u * end * .017, (dressed ? 1.50 : 1.52) + t * h, u < -1 ? -.003 : .005 + .013 * end * (.5 + u * .5));
      };
      p.skin(body, black, [-1.3, -1, 1], rows, vent, mul(X, s));
      pipe(p, body, 'alu', rows.map(t => vent(1, t)), .005, 7, 5);
    }
    pipe(p, body, dark, steps(12, 1.21, 2.54).map(y => point(y, 1.365)), .005, 14, 5);
    for (const y of [1.21, 2.315]) {
      const grip = point(y, 1.475, .032);
      for (const h of [1.386, 1.555]) {
        const q = point(y, h, .008);
        p.box(body, dark, q, [.023, .049, .060]);
        stud(p, body, plus(q, X, .013 * s), mul(X, s), .010, 'brass');
      }
      pipe(p, body, bright, [point(y, 1.39, .019), grip, point(y, 1.545, .024)], .010, 5, 7);
      p.tube(body, 'brass', plus(grip, [0, .015, -.038]), plus(grip, [0, .015, .038]), .012, 8, true);
    }
    // On the step, a bright bead under the black rubber treads.
    p.box(body, bright, at(s * 1.18, .43, .604), [.008, .021, 1.54]);
    for (const y of [-.225, .174, .554, .965]) stud(p, body, at(s * 1.184, y, .604), mul(X, s), .007, dark);
  }
}
