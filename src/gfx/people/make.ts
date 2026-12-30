import { folds } from './folds.ts';
import { Cut } from './cut.ts';
import { body } from './body.ts';
import { runners } from './runners.ts';
import { ends } from './boots.ts';
import { driving } from './steering.ts';
import { gear } from './gear.ts';
import { scarf } from './scarf.ts';
import { swatches } from './cloth.ts';

export function make() {
  const levels = [0, 1, 2].map(i => { const k = new Cut(i); body(k); ends(k); driving(k); scarf(k); gear(k); runners(k); return k.finish(); });
  return { levels, tiles: swatches(), relief: folds() };
}
export type Wardrobe = ReturnType<typeof make>;
