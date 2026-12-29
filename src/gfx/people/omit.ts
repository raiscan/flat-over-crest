import type { Node } from '../glb.ts';

type Clothes = 'wax' | 'rally' | 'gown';
export const clothes: Partial<Record<string, [Clothes, Clothes]>> = {
  conker: ['wax', 'rally'],
  settee: ['gown', 'gown'],
};

/** The names and pivots stay with the machine. They feed the same pose table as the head, bars and pegs. */
export const joint = (name: string) => /^crew_(rider|mate)_(chest|scarf|(arm|sleeve|thigh|shin|boot)_[LR])$/.test(name);

export function undress(nodes: Node[], id: string) {
  if (!clothes[id]) return nodes;
  for (const n of nodes) if (joint(n.name)) n.parts = [];
  return nodes;
}
