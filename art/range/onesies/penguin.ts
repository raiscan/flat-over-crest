import type { Suit } from './suit.ts';
import { X, Y, Z } from '../press.ts';
import { chest, curl, dye, head, puff } from './plush.ts';

export const penguin: Suit = {
  id: 'penny',
  cloth: { coat: 'ink', limbs: 'ink', belly: 'snow', mitts: 'ink', boots: 'pumpkin', hood: 'ink', trim: 'snow' },
  dyes: { ink: dye([.011, .018, .037]), snow: dye([.96, .94, .85]), pumpkin: dye([1, .208, .01]), crest: dye([1, .68, .007]) },
  draw(p) {
    curl(p, head, 'pumpkin', [[0, -.057, -.122, .082, .042], [0, -.049, -.199, .07, .038], [0, -.054, -.26, .043, .023], [0, -.071, -.29, .003]], Y);
    curl(p, head, 'ink', [[0, -.068, -.184, .071, .007], [0, -.073, -.249, .05, .006], [0, -.07, -.289, .002]], Y, 6);
    for (let i = -2; i <= 2; i++) curl(p, head, 'ink', [[i * .031, .114, .019, .038], [i * .044, .176, .04, .031], [i * .065, .254 - i * i * .012, .099, .002]]);
    for (const s of [-1, 1]) {
      puff(p, head, 'snow', [s * .113, -.07, -.05], [.04, .053, .089]);
      // The eyebrows go on past the ears, and curl down at the ends.
      for (let i = 0; i < 5; i++) {
        const h = .079 + i * .031, d = .351 - .018 * i - .005 * i * i;
        curl(p, head, 'crest', [[s * .041, .081, -.114, .019], [s * .108, .093 + .018 * i, -.068, .023],
          [s * (.156 + (d - .23) * .37), h + i * .012, -.021, .025], [s * (d - .063), h + i * .018, .014, .023],
          [s * (d - .024), h + i * .018 - .014, .066, .015], [s * d, h + i * .014 - .061, .107, .001]], Z, p.count(8, 6, 4));
      }
      const part = s === 1 ? 'crew_pig_arm_R' : 'crew_pig_arm_L';
      curl(p, part, 'ink', [[.02 * s, .035, 0, .042], [.04 * s, -.081, .009, .108, .067],
        [.062 * s, -.286, .049, .133, .055], [.093 * s, -.462, .091, .089, .038], [.117 * s, -.586, .126, .004]], X);
      curl(p, part, 'snow', [[.022 * s, -.064, -.083, .015], [.055 * s, -.251, -.081, .022], [.087 * s, -.467, .009, .005]], X, 6);
      const foot = s < 0 ? 'crew_pig_shin_L' : 'crew_pig_shin_R';
      for (let i = -1; i <= 1; i++) curl(p, foot, 'pumpkin', [[i * .033, -.456, -.084, .044],
        [i * .054 + s * .018, -.461, -.163, .041, .033],
        [i * .061 + s * .026, -.476, -.238 + i * i * .025 - s * i * .019, .033, .02],
        [i * .061 + s * .026, -.478, -.248 + i * i * .025 - s * i * .019, .002]], Y, 6);
    }
    curl(p, chest, 'ink', [[0, .031, .069, .105, .067], [0, -.036, .199, .149, .055], [0, -.15, .301, .009]], Y);
  },
};
