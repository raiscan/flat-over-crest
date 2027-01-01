import { type Press, type V, Z, plus, steps } from '../press.ts';
import { front, rail } from '../open.ts';
import { sides } from '../motorcycle.ts';
import { cord, light, type Suit } from './suit.ts';

const { sin, cos, PI } = Math;
export const pig: Suit = {
  id: 'rory',
  cloth: { coat: 'rose', limbs: 'rose', belly: 'petal', hood: 'rose', trim: 'rouge', mitts: 'hoof', boots: 'hoof', split: true },
  dyes: {
    rose: { base: [1, .272, .425], roughness: .84 }, rouge: { base: [.81, .068, .187], roughness: .6 },
    petal: { base: [1, .519, .603], roughness: .92 }, hoof: { base: [.188, .028, .059], roughness: .5 },
  },
  draw,
};

function draw(p: Press) {
  const hat = 'crew_pig_head', jacket = 'crew_pig_chest', far = p.lod === 2;
  // The snout is the air intake in the chin bar.
  p.box(hat, 'rouge', [0, -.075, -.195], [.185, .092, .087], .041);
  for (const side of sides) {
    const nostril: V = [side * .036, -.075, -.24];
    p.tube(hat, 'hoof', plus(nostril, Z, .007), nostril, .018, p.count(12, 8, 5), true);
    const ear = side < 0 ? 'ear_L' : 'ear_R', flap = side < 0 ? 'wing_L' : 'wing_R';
    const ridge = (u: number, v: number): V => [side * v * .031 + u * (.067 - .017 * v - .049 * v ** 4), .157 * v, .036 * u * u - .042 * v ** 3];
    const across = steps(p.count(10, 5, 2), -1, 1), along = steps(p.count(8, 4, 2));
    p.skin(ear, 'rose', across, along, ridge, front);
    p.skin(ear, 'rose', across, along, (u, v) => plus(ridge(u, v), Z, .004), Z);
    p.skin(ear, 'rouge', across, along, (u, v) => plus(ridge(.72 * u, .09 + v * .74), Z, -.003), front);
    // Five overlapping pleats open from the armpit. The lowest stays sewn to the side of the suit.
    for (let i = 0; i < 5; i++) {
      const leaf = flap + i, a = steps(p.count(6, 4, 2)), b = steps(p.count(6, 3, 2));
      const cloth = (u: number, v: number): V => {
        const t = .55 * u, r = (.41 + .034 * (i + u) - .031 * sin(PI * u)) * v;
        return [side * sin(t) * r, -cos(t) * r, .024 - i * .021 - .013 * u + .009 * sin(PI * u) * v];
      };
      for (const d of [Z, front]) p.skin(leaf, i % 2 ? 'rose' : 'petal', a, b, cloth, d);
      if (!far) rail(p, leaf, 'rouge', .008, a.map(t => cloth(t, 1)));
    }
    cord(p, side);
  }
  light(p);
  const tail = steps(p.count(37, 17, 10), 0, 13.4).map(t => [.058 * sin(t), .02 + .049 * cos(t), .119 + t * .012] as V);
  rail(p, jacket, 'rouge', .016, tail);
}
