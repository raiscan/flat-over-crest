import type { Node } from '../glb.ts';
import { FIT, measurements, shirtsleeves, type Figures } from './pose.ts';
import { Wear } from './tailor.ts';

/**
 * How far everybody reaches in the clothes of the day, and where the right pocket opens: a hand has to know how thick a coat is, to lie on it.
 * Measured at the fitted models. Heights run from 0 at the hips to 1 at the neck.
 */
export function figures(models: ReadonlyMap<string, Node>): Figures {
  const out = shirtsleeves.slice();
  for (let style = 0; style < out.length / FIT; style++) {
    const node = models.get(`person${style}/0`); if (!node) continue;
    const body = measurements(style), hips = body[0], tall = body[2] - hips, fit = out.subarray(style * FIT, style * FIT + FIT), pocket = [0, 0, 0, 0, -9];
    let patch = false; fit.fill(0);
    for (const part of node.parts) for (let i = 0; i < part.position.length / 3; i++) {
      const wear = part.color![i * 4 + 3], joint = part.color![i * 4 + 1] >> 4;
      if (wear < Wear.Field || wear === Wear.Bare || joint > 0 && joint < 6 || joint > 11) continue;
      const x = part.position[i * 3], y = part.position[i * 3 + 1] - hips, z = part.position[i * 3 + 2], h = y / tall, wide = Math.abs(x);
      if (h > -.4 && h < 0) fit[0] = Math.max(fit[0], joint ? wide + .07 * y : wide); // they stand with their legs closer than they were modelled
      if (h > .08 && h < .32) fit[1] = Math.max(fit[1], wide);
      if (h > -.1 && h < .15) fit[2] = Math.max(fit[2], -z);
      if (h > .5 && h < .75) fit[3] = Math.max(fit[3], -z);
      if (x > 0 && (wear === Wear.Welt || wear === Wear.Pocket && h < .35)) { patch = wear === Wear.Pocket; pocket[0] += x; pocket[1] += y; pocket[2] += z; pocket[3]++; pocket[4] = Math.max(pocket[4], y); }
    }
    // Into a slanting pocket the hand goes from behind and to the middle, into a patch pocket from above.
    const n = pocket[3]; if (n) { fit[4] = pocket[0] / n - .012; fit[5] = hips + (patch ? pocket[4] + .012 : pocket[1] / n + .01); fit[6] = pocket[2] / n + .034; }
  }
  return out;
}
