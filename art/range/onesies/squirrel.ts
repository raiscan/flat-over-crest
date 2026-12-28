import type { Suit } from './suit.ts';
import { type V, Z, plus, steps } from '../press.ts';
import { rail } from '../open.ts';
import { curl, dye, head, puff, type Row } from './plush.ts';

export const squirrel: Suit = {
  id: 'isla',
  cloth: { coat: 'russet', limbs: 'russet', belly: 'milk', mitts: 'nut', boots: 'nut', hood: 'russet', trim: 'nut' },
  dyes: { russet: dye([.609, .116, .022]), milk: dye([.97, .858, .655]), nut: dye([.184, .032, .012]), fox: dye([.925, .224, .024]) },
  draw(p) {
    for (const s of [-1, 1]) {
      curl(p, head, 'russet', [[s * .088, .089, .01, .061, .042], [s * .125, .166, .01, .067, .033], [s * .144, .239, .031, .042, .029], [s * .167, .293, .05, .004]]);
      curl(p, head, 'milk', [[s * .099, .114, -.021, .031, .011], [s * .121, .169, -.021, .046, .009], [s * .146, .243, .003, .003]]);
      for (let i = -1; i <= 1; i++) curl(p, head, 'nut', [[s * (.146 + .023 * i), .212, .029, .026], [s * (.182 + .029 * i), .287, .049, .016], [s * (.204 + .033 * i), .36 - .041 * i * i, .077, .002]], Z, 5);
      puff(p, head, 'fox', [s * .127, -.054, -.085], [.069, .074, .08]);
      puff(p, head, 'milk', [s * .044, -.077, -.165], [.065, .045, .058]);
      p.box(head, 'milk', [s * .015, -.121, -.213], [.026, .046, .02], .005);
      if (!p.lod) for (let i = -1; i <= 1; i++) rail(p, head, 'nut', .002, [[s * .073, -.084, -.206], [s * .169, -.066 - .027 * i, -.213], [s * .233, -.078 - .037 * i, -.206]]);
      // The flying suit zips from the wrist all the way to the ankle.
      const wing = s < 0 ? 'wing_L0' : 'wing_R0', u = steps(p.count(8, 5, 3)), v = steps(p.count(16, 10, 6));
      const membrane = (a: number, b: number): V => {
        const edge = .814 - .295 * b - .132 * Math.sin(Math.PI * b), seam = .171 + .311 * b * b;
        return [s * (a * edge + (1 - a) * seam), .451 - 1.194 * b, .095 * Math.sin(Math.PI * a) * Math.sin(Math.PI * b) + .016 * Math.sin(6 * Math.PI * b) * a];
      };
      for (const z of [1, -1]) p.skin(wing, z === 1 ? 'fox' : 'milk', u, v, (a, b) => plus(membrane(a, b), Z, z * .002), [0, 0, z]);
      rail(p, wing, 'nut', .013, v.map(t => membrane(1, t)));
    }
    puff(p, head, 'nut', [0, -.048, -.212], [.041, .025, .024]);
    const tail = 'suit_0';
    const rows: Row[] = [[0, .004, .006, .067], [.135, -.011, .105, .105], [.258, .053, .178, .125],
      [.343, .181, .207, .161], [.368, .352, .228, .178], [.339, .509, .219, .182],
      [.264, .682, .165, .163], [.238, .806, .069, .132], [.263, .909, .008, .079], [.36, .973, -.025, .002]];
    curl(p, tail, ['russet', 'russet', 'russet', 'fox', 'fox', 'fox', 'milk', 'milk', 'milk'], rows, Z, p.count(16, 10, 7));
    // Combed up the outside of the brush. A few white tips turn over at the top.
    for (let i = 2; i < 9; i++) for (let j = 0; j < p.count(5, 4, 2); j++) {
      const [x, y, z, w] = rows[i], a = j * 2.4 + .32 * i, u = Math.sin(a) * w, v = Math.cos(a) * w;
      curl(p, tail, i >= 7 || i === 6 && j % 2 ? 'milk' : i > 4 || j % 3 ? 'fox' : 'russet', [[x + u * .33, y - .083, z + v * .33, w * .31],
        [x + u * .58, y + .004, z + v * .58, .512 * w], [x + u * .784, y + .079, z + v * .76, w * .401],
        [x + u * .831, y + .137, z + v * .845, w * .22], [x + u * .874, y + .177, z + v * .816, .003]], [u, 0, v], p.count(7, 5, 4));
    }
  },
};
