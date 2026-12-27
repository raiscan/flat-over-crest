import type { Land, Work } from '../work.ts';
import { lamp } from './lamp.ts';
import { north } from './north.ts';
import { south } from './south.ts';

/** Several works in one place share its bench and draw call. */
export function programme(only?: Land) {
  const byLand = new Map<Land, Work[]>();
  for (const work of [lamp(), ...north(), ...south()]) {
    if (only && work.land !== only) continue;
    const group = byLand.get(work.land) ?? [];
    group.push(work); byLand.set(work.land, group);
  }
  return byLand;
}
