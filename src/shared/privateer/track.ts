/** The club's test track. The three clocks each start at their own line. The pits join all three roads 57 m behind it. */
import { Surface, type StageSpec } from '../../contracts.ts';

export const LOOPS = [
  { name: 'Gravel', surface: Surface.Gravel, x: 0, half: 5.9, base: 0, length: 1480, bend: 445, trap: 378 },
  { name: 'Tarmac', surface: Surface.Tarmac, x: -148, half: 5.9, base: 1480, length: 1660, bend: 515, trap: 0 },
  { name: 'Snow', surface: Surface.Snow, x: 219, half: 7, base: 3140, length: 1380, bend: 411, trap: 276 },
] as const;
export type Loop = typeof LOOPS[number];
export const SPARE_MILE: StageSpec = { id: 'spare-mile', name: 'The Spare Mile', place: 'moose', look: 'moose_sun', seed: 281220, length: LOOPS[2].base + LOOPS[2].length, difficulty: .3, practice: true };
export const LINE = 125, PITS = 57, RAMP = 220, ARCH = 128, CANNON = { x: 254, z: 120 };
export const loopAt = (s: number): Loop => LOOPS[s < LOOPS[1].base ? 0 : s < LOOPS[2].base ? 1 : 2];
export const pit = (loop: Loop) => loop.base + loop.length - PITS;
