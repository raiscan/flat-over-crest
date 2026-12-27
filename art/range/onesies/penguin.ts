import type { Suit } from './suit.ts';
import { X, Y, Z } from '../press.ts';
import { chest, curl, dye, head, puff } from './plush.ts';

export const penguin: Suit = {
  id: 'penny',
  cloth: { coat: 'ink', limbs: 'ink', belly: 'snow', mitts: 'ink', boots: 'pumpkin', hood: 'ink', trim: 'snow' },
  dyes: { ink: dye([.011, .018, .037]), snow: dye([.96, .94, .85]), pumpkin: dye([1, .208, .01]), crest: dye([1, .68, .007]) },
  draw(p) {
    curl(p, head, 'pumpkin', [[0, -.057, -.122, .082, .042], [0, -.049, -.199, .07, .038], [0, -.054, -.26, .043, .023], [0, -.071, -.29, .003]], Y);
    for (const s of [-1, 1]) {
      puff(p, head, 'snow', [s * .113, -.07, -.05], [.04, .053, .089]);
      for (let i = 0; i < 4; i++) {
        const h = .082 + i * .036, d = .312 - .028 * i;
        curl(p, head, 'crest', [[s * .041, .081, -.114, .019], [s * .13, h, -.066, .026],
          [s * (d - .054), h + i * .022, .013, .021], [s * d, h + i * .034 - .043, .065, .003]], Z, p.count(7, 5, 4));
      }
      for (let i = -1; i <= 1; i++) curl(p, head, 'ink', [[i * .035, .114, .019, .041], [i * .049, .176, .04, .027], [i * .072, .235 - i * i * .03, .098, .002]]);
      const part = s === 1 ? 'crew_pig_arm_R' : 'crew_pig_arm_L';
      curl(p, part, 'ink', [[.02 * s, .035, 0, .042], [.061 * s, -.081, .009, .108, .067],
        [.109 * s, -.286, .049, .136, .05], [.127 * s, -.462, .139, .085, .033], [.143 * s, -.599, .243, .004]], X);
    }
    curl(p, chest, 'ink', [[0, .031, .069, .105, .067], [0, -.036, .199, .149, .055], [0, -.15, .301, .009]], Y);
  },
};
