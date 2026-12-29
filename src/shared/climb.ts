/** Short events of their own. None belongs to a rally, a season or a journey. */
import { clamp, lerp, smoothstep } from './mathx.ts';
import { FRAME, type Bike } from './bikes.ts';
import { BIKES, type GarageBike, type StageSpec } from '../contracts.ts';

export interface Hill extends StageSpec {
  hill: NonNullable<StageSpec['hill']>;
  /** vertical metres from the gate to the top */
  rise: number;
  /** room either side of the middle */
  width: number;
  going: string;
  hint: string;
  /** metres for bronze and silver, seconds for an extra challenge after gold */
  bronze: number; silver: number; beat: Record<GarageBike & Bike, number>;
}

/** A little slower than a good line in tools/climb.ts. Even the bike on loan can beat the clock. */
export const HILLS: readonly Hill[] = [
  { id: 'climb-sand', hill: 'sand', name: 'Mount Sandwich', place: 'dunes', look: 'dunes_low', seed: 804, length: 146, rise: 76, width: 50, difficulty: .5, bronze: 16, silver: 46,
    beat: { billycan: 18, conker: 24, mousetrap: 15, lighthouse: 15, elbows: 17, carryon: 15, organetto: 15, teaspoon: 19, toaster: 15, settee: 15, tembo: 15, tabby: 15, carousel: 14 },
    going: 'Sand', hint: 'Follow the dark sand through the blue flags. Ease off at the yellow boards.' },
  { id: 'climb-grass', hill: 'grass', name: 'Ben Slippy', place: 'glen', look: 'glen_rain', seed: 807, length: 112, rise: 72, width: 22, difficulty: .68, bronze: 18, silver: 44,
    beat: { billycan: 19, conker: 27, mousetrap: 16, lighthouse: 15, elbows: 17, carryon: 15, organetto: 15, teaspoon: 19, toaster: 16, settee: 15, tembo: 16, tabby: 15, carousel: 15 },
    going: 'Grass, mud and boulders', hint: 'Left, right, left through the rocks. Ease off at the yellow boards.' },
  { id: 'climb-rock', hill: 'rock', name: 'The Cheese Grater', place: 'col', look: 'col_clear', seed: 818, length: 104, rise: 79, width: 4, difficulty: .85, bronze: 14, silver: 47,
    beat: { billycan: 18, conker: 27, mousetrap: 15, lighthouse: 15, elbows: 16, carryon: 15, organetto: 15, teaspoon: 19, toaster: 15, settee: 15, tembo: 15, tabby: 15, carousel: 14 },
    going: 'Rock', hint: 'Hug the wall at first. Ease off at the step and bend right, then left.' },
  { id: 'climb-cheese', hill: 'cheese', name: 'Hard Cheese', place: 'island', look: 'island_day', seed: 862, length: 108, rise: 64, width: 16, difficulty: .74, bronze: 12, silver: 38,
    beat: { billycan: 17, conker: 23, mousetrap: 15, lighthouse: 15, elbows: 19, carryon: 15, organetto: 15, teaspoon: 18, toaster: 16, settee: 15, tembo: 15, tabby: 15, carousel: 14 },
    going: 'Grass and cheese', hint: 'The first cheese takes your line. Dodge it. Ease off at yellow.' },
];

export const solo = (id: string): id is Bike => Object.hasOwn(FRAME, id);
/** What a garage can send up a hill. Four wheels stay at home. */
export const CLIMBERS = BIKES.filter((id): id is GarageBike & Bike => solo(id));
export const hillById = (id: string) => HILLS.find(h => h.id === id);

/** Keep the fraction on a fixed mark. At 52 whole feet the back tyre may still be inches short of bronze. */
export const hillTarget = (metres: number, feet: boolean) => feet ? (metres / .3048).toFixed(1) + ' ft' : metres + ' m';

/** The leftmost line gains the same height in an extra thirty-eight metres. */
export function summit(hill: Hill, x: number) {
  return hill.hill === 'sand' ? hill.length - 38 * (1 - smoothstep(3, 43, -x)) + 18 * smoothstep(4, 26, x) - 9 * smoothstep(30, 48, x) : hill.length;
}

/** On wet grass three ruts part, meet between the stones, then fan out again across the crown. */
export function rut(s: number, side: number) {
  const spread = 10.8 * smoothstep(5, 60, s) - 6 * smoothstep(59, 84, s) + 2.8 * smoothstep(85, 108, s);
  return -.8 * smoothstep(8, 53, s) + 1.2 * smoothstep(57, 86, s) + side * (side < 0 ? spread * 1.12 : spread);
}

export function shelf(s: number) {
  return -2.16 * smoothstep(42, 63, s) + 4.4 * smoothstep(63, 84, s) - 4.22 * smoothstep(84, 99, s);
}

export function room(s: number) {
  return 4 - 2.18 * smoothstep(42, 63, s) - .85 * smoothstep(79, 95, s) + 3 * smoothstep(99, 106, s);
}

/** Where the rider lands, in world coordinates. Keep a boot on the ledge even if the front wheel has gone over. */
export function landing(hill: StageSpec['hill'], x: number, z: number, t = 2) {
  let to = x - 1.14;
  if (hill === 'rock') {
    const centre = shelf(-z), width = room(-z) - .46;
    to = clamp(x + (x > centre ? -1.03 : 1.03), centre - width, centre + width);
  }
  return lerp(x, to, smoothstep(0, hill === 'rock' ? 1 : hill === 'sand' ? .54 : .75, t));
}

export const slide = (z: number, t = 2) => z + 1.36 * smoothstep(.16, 1.54, t);
