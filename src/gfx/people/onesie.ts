import type { CoDriverId } from '../../contracts.ts';
import { Cloth } from './cloth.ts';
import { Panel } from './cut.ts';

/** Four swatches from the actual costume. The ears, tails and mitts use the very same pots. */
const animals: Record<CoDriverId, [string, string, string, string]> = {
  rory: ['rose', 'rose', 'petal', 'rouge'],
  declan: ['leaf', 'leaf', 'lime', 'moss'],
  veikko: ['caribou', 'caribou', 'wool', 'harness'],
  gran: ['russet', 'russet', 'cream', 'claret'],
  arthur: ['hound', 'hound', 'wool', 'fawn'],
  dai: ['chilli', 'chilli', 'flame', 'flame'],
  fabian: ['coral', 'shrimp', 'blush', 'berry'],
  ravi: ['honey', 'honey', 'wool', 'bark'],
  gravel: ['dove', 'dove', 'pearl', 'bottle'],
  monty: ['grass', 'grass', 'custard', 'adder'],
  hamish: ['bracken', 'ginger', 'copper', 'chestnut'],
  isla: ['russet', 'russet', 'milk', 'nut'],
  penny: ['ink', 'ink', 'snow', 'snow'],
  nigel: ['seal', 'seal', 'malt', 'serge'],
};
export type Paints = Record<string, { base?: number[] }>;
export function onesie(dyes: Float32Array, who: CoDriverId, paint: Paints) {
  const [coat, limbs, bib, trim] = animals[who];
  const pile = who === 'gran' ? Cloth.Knit : who === 'nigel' || who === 'dai' ? Cloth.Hide : who === 'fabian' ? Cloth.Silk : Cloth.HidePile;
  const swatch = (name: string, panel: Panel, cloth: Cloth = pile) => {
    const c = paint[name]?.base;
    if (c) dyes.set([c[0], c[1], c[2], cloth], panel * 4);
  };
  for (const panel of [Panel.Back, Panel.Seat, Panel.Edge, Panel.Belt]) swatch(coat, panel);
  for (const panel of [Panel.Trouser, Panel.Sleeve, Panel.Sock]) swatch(limbs, panel);
  for (const panel of [Panel.Neck, Panel.Tape, Panel.Facing]) swatch(trim, panel, Cloth.Knit);
  swatch(bib, Panel.Bib, Cloth.Towelling);
  dyes.set([.57, .57, .54, Cloth.Metal], 4 * Panel.Buckle);
}
