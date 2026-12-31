/** The drag strip on an old airfield. Our lane is the road, its middle is x = 0. The rival's runs beside it on the right.
 * Metres past the line are -z everywhere, so whoever paints or builds there needs no map. */
import type { StageSpec } from '../contracts.ts';

const QUARTER = 402.336;
/** From the middle of our lane to the middle of theirs. The centre line lies halfway. */
export const APART = 6.4, MID = APART / 2;
/** The walls stand so far from the centre line, and are so high. */
export const WALL = 8.1, WALL_TOP = .94;
/** The runway begins so many metres before the line. Behind the mile there is room to stop. */
export const RUN_UP = 150, RUN_OFF = 1090;
/** the walls begin here, and between them the wet patch in which the tyres are warmed */
export const GATE = -46, BOX = [-25, -15] as const;
/** the lights between the lanes */
export const TREE = 11.4;

const strip = (n: 1 | 2 | 4, name: string): StageSpec => ({ id: 'strip-' + n, name, place: 'strip', look: 'strip_dusk', seed: 1320, length: Math.round(n * QUARTER), difficulty: 0 });
/** One runway, three lines to race to. The number is how many quarters of a mile. */
export const STRIPS = [strip(1, 'Quarter mile'), strip(2, 'Half mile'), strip(4, 'One mile')];
export const isStrip = (s: StageSpec | undefined): boolean => s?.place === 'strip';
/** to the millimetre, in metres */
export const distanceOf = (s: StageSpec): number => Number(s.id.slice(6)) * QUARTER;
export const LINES = STRIPS.map(distanceOf);
/** Everybody can say how far that is. */
export const wordFor = (s: StageSpec, miles: boolean): string => miles ? s.name : s.length.toLocaleString('en-GB') + ' metres';

/** The old concrete: runway, the apron before the hangars, the paddock behind the line, the taxiway, the yard round the tower and the one round the tea bar. Left, right, from, to. */
export const SLABS = [
  [MID - 23, MID + 23, -RUN_UP - 130, LINES[2] + RUN_OFF + 60], [MID + 22, 132, 214, 384], [-74, MID - 22, -148, -36], [116, 132, -260, 1500], [-48, MID - 22, 194, 240], [-42, MID - 22, 1628, 1668],
] as const;
/** where the counter of the tea bar is */
export const TEA = { x: -18.6, s: 1646 } as const;
/** metres from the edge of the concrete, below zero on the grass */
export const hard = (x: number, s: number): number => { let most = -1e9; for (const [a, b, c, d] of SLABS) most = Math.max(most, Math.min(x - a, b - x, s - c, d - s)); return most; };
