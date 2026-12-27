/** The crew of the open machines. Each piece drawn about its joint, the long bones down -Y. See src/gfx/shed/crew.ts. */
import { LOWER, SHIN, THIGH, UPPER } from '../../src/gfx/shed/crew.ts';
import { type Press, type V, O, Y, steps } from './press.ts';

export type Clothes = 'rally' | 'cross' | 'tweed' | 'gown' | 'wax' | 'chef';
interface Outfit { passenger?: boolean; headOnly?: boolean }

const dye = (base: V, roughness = .82, clearcoat = 0) => ({ base, roughness, clearcoat });
export const crewMaterials = {
  helmet: dye([.84, .81, .7], .27, .8), visor: dye([.012, .032, .048], .12, 1),
  kid: dye([.026, .021, .021], .57), serge: dye([.033, .06, .11]), wool: dye([.75, .71, .58]),
  scarlet: dye([.61, .035, .018], .56), sky: dye([.068, .295, .445]), mustard: dye([.73, .35, .038]),
  tweed: dye([.227, .132, .074]), wax: dye([.09, .122, .062], .57),
};
const { sin, cos, PI } = Math;

// Height, half width, half depth, offset to the rear.
function cut(p: Press, name: string, m: string, sides: number, rows: number[][]) {
  const ring = (u: number, i: number): V => {
    const [, w, d = w, z = 0] = rows[i]; return [sin(u) * w, rows[i][0], z - cos(u) * d];
  };
  p.skin(name, m, steps(sides, -PI, PI), rows.map((_, i) => i), ring, (u, i) => {
    const a = ring(u, Math.max(0, i - 1)), b = ring(u, Math.min(i + 1, rows.length - 1));
    const x = sin(u) * (rows[i][2] ?? rows[i][1]), z = -cos(u) * rows[i][1];
    return [x * (b[1] - a[1]), x * (a[0] - b[0]) + z * (a[2] - b[2]), z * (b[1] - a[1])];
  }, undefined, 1, true);
}

export function crew(p: Press, prefix: string, clothes: Clothes = 'rally', { passenger, headOnly }: Outfit = {}) {
  const root = 'crew_' + prefix + '_', head = root + 'head', chest = root + 'chest';
  const coat = clothes === 'tweed' ? 'tweed' : clothes === 'gown' ? passenger ? 'scarlet' : 'sky' : clothes === 'wax' ? passenger ? 'mustard' : 'wax' :
    clothes === 'chef' ? 'wool' : clothes === 'cross' ? 'sky' : 'serge', trousers = clothes === 'gown' ? 'wool' : 'serge';
  const n = p.count(12, 8, 5), h = p.count(24, 14, 8);
  cut(p, head, passenger ? 'scarlet' : 'helmet', h, [[-.133, .01], [-.123, .098, .121, -.022], [-.066, .131, .156, -.015],
    [.02, .139, .157], [.081, .129, .145], [.13, .088, .096], [.16, .004]]);
  p.skin(head, 'visor', steps(h, -1.48, 1.48), [-.042, .008, .063],
    (a, y) => [.142 * sin(a), y, -.168 * cos(a) - .015], a => [sin(a), 0, -cos(a)]);
  if (headOnly) return;
  cut(p, chest, coat, h, [[-.09, .02], [-.054, .156, .11], [.015, .185, .127], [.161, .157, .113],
    [.344, .19, .124], [.448, .213, .105], [.5, .137, .086], [.516, .08]]);
  p.lathe(chest, 'kid', O, Y, [[.468, .09], [.562, .077]], n);

  for (const s of ['_L', '_R']) {
    const arm = root + 'arm' + s, sleeve = root + 'sleeve' + s, thigh = root + 'thigh' + s, shin = root + 'shin' + s;
    const tube = (name: string, m: string, length: number, start: number, end: number) => p.lathe(name, m, O, Y,
      [[-length - end, .002], [-length - end * .62, end * .8], [-length, end], [-.032, start], [0, start], [start * .65, start * .76], [start, .002]], n);
    tube(arm, coat, UPPER, .074, .057); tube(sleeve, coat, LOWER - .077, .058, .044);
    p.lathe(sleeve, 'kid', [0, -LOWER, 0], Y, [[-.05, .01], [-.035, .045], [.014, .054], [.083, .039]], n);
    tube(thigh, trousers, THIGH, .098, .072); tube(shin, trousers, SHIN - .08, .071, .047);
    cut(p, shin, 'kid', n, [[-SHIN, .058, .137, -.053], [-.465, .062, .143, -.053], [-.41, .06, .095, -.014], [-.363, .055, .067]]);
  }
}
