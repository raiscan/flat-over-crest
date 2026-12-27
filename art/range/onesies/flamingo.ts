import type { Suit } from './suit.ts';
import { X, Z } from '../press.ts';
import { chest, curl, dye, head, puff } from './plush.ts';

export const flamingo: Suit = {
  id: 'fabian',
  cloth: { coat: 'coral', limbs: 'shrimp', belly: 'blush', mitts: 'blush', boots: 'berry', hood: 'coral', trim: 'berry' },
  dyes: {
    coral: dye([1, .055, .11]), shrimp: dye([.91, .103, .114]), blush: dye([1, .39, .27]),
    berry: dye([.51, .012, .068]), glint: dye([1, .72, .39], .13, .63),
  },
  draw(p) {
    curl(p, head, 'coral', [[0, .1, .024, .077], [-.069, .176, .042, .061], [-.106, .244, .07, .052],
      [-.097, .3, .084, .047], [-.043, .341, .092, .044], [.064, .391, .096, .043], [.084, .448, .098, .044],
      [.055, .49, .105, .052], [-.011, .507, .11, .067]]);
    puff(p, head, 'coral', [-.064, .513, .11], [.123, .092, .089]);
    curl(p, head, 'blush', [[-.114, .5, .11, .069], [-.216, .488, .099, .062], [-.246, .461, .096, .057]]);
    curl(p, head, 'kid', [[-.246, .461, .096, .057], [-.265, .426, .092, .05], [-.269, .364, .087, .019], [-.26, .349, .084, .004]]);
    for (const s of [-1, 1]) {
      puff(p, head, 'wool', [-.127, .53, .11 + .063 * s], [.034, .034, .024]);
      puff(p, head, 'kid', [-.136, .532, .11 + .081 * s], [.016, .018, .011]);
      for (let i = 0; i < 7; i++) {
        const x = s * (.035 + i * .029);
        puff(p, chest, i % 3 === 0 ? 'blush' : 'shrimp', [x, .469 + .013 * i, -.136 + .004 * i * i], [.061, .057, .059], p.count(8, 6, 4));
      }
    }
    curl(p, chest, 'shrimp', [[.17, .49, .055, .068], [.296, .489, .186, .08], [.382, .392, .303, .084],
      [.383, .208, .477, .079], [.426, .139, .593, .053], [.51, .131, .655, .009]], X);
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * i * .61, v = .05 * i;
      curl(p, chest, i % 2 ? 'coral' : 'blush', [[.212 + .48 * v, .504 - .73 * v, .153 + v, .046],
        [.278 + .48 * v + .091 * Math.cos(a), .5 - .73 * v + .083 * Math.sin(a), .239 + v, .012]], Z, 5);
    }
  },
};
