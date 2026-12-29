import type { Node } from '../glb.ts';
import { take } from '../arms.ts';

type Clothes = 'wax' | 'rally' | 'gown';
export const clothes: Partial<Record<string, [Clothes, Clothes]>> = {
  conker: ['wax', 'rally'],
  settee: ['gown', 'gown'],
};

/** The names and pivots stay with the machine. They feed the same pose table as the head, bars and pegs. */
export const joint = (name: string) => /^crew_(rider|mate)_(chest|(arm|sleeve|thigh|shin|boot)_[LR])$/.test(name);

export function undress(nodes: Node[], id: string) {
  if (!clothes[id]) return nodes;
  for (const n of nodes) {
    if (!joint(n.name)) continue;
    // The muffler belongs to the helmet. The knot and the turn round the neck are sewn into the old coat.
    if (id === 'conker' && n.name.endsWith('_chest')) {
      const yarn = n.name.startsWith('crew_mate_') ? ['wool', 'mustard', 'worsted'] : ['mustard', 'serge', 'wool'];
      n.parts = n.parts.filter(p => yarn.includes(p.material)).map(p => {
        const y = (a: number) => p.position[3 * a + 1];
        return take(p, (a, b, c) => Math.min(y(a), y(b), y(c)) > .45);
      }).filter(p => p.index.length);
    } else n.parts = [];
  }
  return nodes;
}
