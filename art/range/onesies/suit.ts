/** Draw the decoration in the local axes of its joint. The lamp, bib, notes and cord are common. */
import type { CoDriverId } from '../../../src/contracts.ts';
import { lamp, rail } from '../open.ts';
import { dark } from '../motorcycle.ts';
import type { Press } from '../press.ts';

export interface Cloth {
  coat: string; limbs: string; belly: string; hood: string; trim: string;
  /** false leaves a cuff for a glove or shoe of your own. */
  mitts: string | false; boots: string | false; split?: boolean;
}
export interface Suit {
  id: CoDriverId;
  cloth: Cloth;
  dyes: Record<string, { base: number[]; roughness?: number; metallic?: number; clearcoat?: number }>;
  draw(p: Press): void;
}

export function cord(p: Press, side: number) {
  rail(p, 'cord', 'serge', .006, [[side * .15, .098, 0], [side * .118, .299, .04], [side * .071, .365, .185]]);
}
export function light(p: Press) {
  const hat = 'crew_pig_head';
  p.box(hat, dark, [0, .103, -.132], [.115, .059, .067], .014);
  lamp(p, hat, [0, .104, -.165], .027, 'lamp_head');
}
