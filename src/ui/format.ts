/** Numbers into words the way a timing screen writes them. Pure functions, tested in test/ui. */

import { HELP_LEVELS, Surface, isTruck, type CarId, type AidId, type HelpLevel, type LookId, type PlaceId, type StageSpec, type SurfaceId } from '../contracts.ts';
import { motorbike } from '../shared/shed.ts';
import type { CupId } from '../shared/prizes.ts';
import type { Shown } from './glyphs.ts';
import { FACTS, everywhere, type WeatherIcon } from '../shared/places.ts';

const SPECIAL: Partial<Record<CarId, string>> = {
  secondwind: 'Push bike', sidekick: 'Sidecar', bull: 'Tractor', fishtank: 'Tank', potato: 'Sofa', piggyback: 'Board', errand: 'Van', dripper: 'Van',
  turnip: 'Truck', moonster: 'Truck', dafter: 'Truck', marketday: 'Truck', greatgrandad: 'Truck', centopiedi: 'Truck', soupkitchen: 'Truck',
  stilts: 'Truck', pogo: 'Truck', sixpence: 'Truck',
};
export const machineWord = (id: CarId): string => SPECIAL[id] ?? (motorbike(id) ? 'Bike' : isTruck(id) ? 'Truck' : 'Car');

function two(n: number): string { return n < 10 ? '0' + n : '' + n; }

/** 83.456 -> "1:23.45"   (hundredths are cut, not rounded, like a stage clock) */
export function stageTime(seconds: number): string {
  if (!(seconds >= 0)) return '-:--.--';
  const cs = Math.floor(seconds * 100 + 1e-6);
  const m = Math.floor(cs / 6000);
  const sec = Math.floor(cs / 100) % 60;
  return m + ':' + two(sec) + '.' + two(cs % 100);
}

/** minutes and seconds part only: "1:23" */
export function stageTimeWhole(seconds: number): string {
  if (!(seconds >= 0)) return '-:--';
  const t = Math.floor(seconds + 1e-6);
  return Math.floor(t / 60) + ':' + two(t % 60);
}

/** on the drag strip nobody waits for the minutes: 13.248 -> "13.24", 72.1 -> "1:12.10" */
export const secs = (t: number): string => stageTime(t).replace(/^0:0?/, '');

/** -1.234 -> "−1.23", 0.5 -> "+0.50", 75.2 -> "+1:15.20" */
export function delta(seconds: number): string {
  if (Number.isNaN(seconds)) return '';
  const neg = seconds < 0;
  const cs = Math.round(Math.abs(seconds) * 100);
  const sign = neg ? '\u2212' : '+';
  if (cs >= 6000) return sign + Math.floor(cs / 6000) + ':' + two(Math.floor(cs / 100) % 60) + '.' + two(cs % 100);
  return sign + Math.floor(cs / 100) + '.' + two(cs % 100);
}

/** 4.2 -> "4.20 s", 75.2 -> "1:15.20": how far apart two are, for the middle of a sentence */
export const apart = (seconds: number): string => delta(Math.abs(seconds)).slice(1) + (Math.abs(seconds) < 59.995 ? ' s' : '');

/** 1 -> "1st"; nobody here is ever eleventh */
export const placeWord = (n: number): string => n + (['st', 'nd', 'rd'][n - 1] ?? 'th');

/** 4830 -> "4.8 km" or "3.0 miles" */
export function distance(metres: number, units: 'mph' | 'kmh'): string {
  if (units === 'mph') return (metres / 1609.344).toFixed(1) + ' miles';
  return (metres / 1000).toFixed(1) + ' km';
}

/** where something happened: ", 1.3 miles in", and near the start ", 40 yards in" */
export function farIn(at: number, units: 'mph' | 'kmh'): string {
  if (at >= 400) return `, ${distance(at, units)} in`;
  return at > 0 ? `, ${Math.max(1, Math.round(at / (units === 'mph' ? 9.144 : 10))) * 10} ${units === 'mph' ? 'yards' : 'm'} in` : '';
}

export function speedValue(ms: number, units: 'mph' | 'kmh'): number {
  return Math.round(Math.abs(ms) * (units === 'mph' ? 2.236936 : 3.6));
}

/** how much the car helps, by level */
export const HELP_NAME: Record<HelpLevel, string> = { off: 'Off', light: 'Light', medium: 'Medium', strong: 'Strong', extra: 'Extra', full: 'Full', custom: 'Custom' };
export const HELP_LINE: Record<HelpLevel, string> = {
  off: 'No help at all. The car does exactly what you ask.',
  light: 'Like a modern car on the road: the wheels do not lock or spin so easily. The rest is up to you.',
  medium: 'The car helps you to turn and to catch a slide. It brakes only if you come in far too fast.',
  strong: 'The car catches most slides, and slows down if you are too fast for a bend. Best for most drivers.',
  extra: 'The car steers along a little, and slows down if you are too fast for a bend. Best for learning to drive.',
  full: 'The car slows for the corners and steers along. Just keep the power on. Best for young drivers.',
  custom: 'Every kind of help just as strong as you like it.',
};
/** one step more or less help; goes round */
export const helpStep = (now: HelpLevel, dir: number): HelpLevel => HELP_LEVELS[(HELP_LEVELS.indexOf(now) + dir + HELP_LEVELS.length) % HELP_LEVELS.length]!;
/** the kinds of help: a plain name, what the thing is called in a real car, and what it does */
export const AID: Record<AidId, { name: string; real: string; line: string }> = {
  brakes: { name: 'Brakes', real: 'ABS', line: 'The wheels keep turning when you brake hard, so you can still steer.' },
  spin: { name: 'Wheelspin', real: 'Traction control', line: 'When the wheels spin, the engine gives a little less until they grip.' },
  slides: { name: 'Slides', real: 'Stability control', line: 'It holds the tail when the car wants to turn round.' },
  counter: { name: 'Catching', real: 'Active steering', line: 'The front wheels turn into a slide by themselves.' },
  turning: { name: 'Turning', real: 'Torque vectoring', line: 'The car turns as much as you ask it to, and does not push straight on.' },
  bends: { name: 'Bends', real: 'Automatic braking', line: 'Too fast for the next bend? It slows down. Light is for emergencies, Full is for every bend.' },
  lane: { name: 'Road', real: 'Lane assistant', line: 'It steers along the road with you.' },
  jumps: { name: 'Jumps', real: 'No real car can do this', line: 'It stays level in the air and lands on its wheels.' },
};
export const STEP_NAME = ['Off', 'Light', 'Medium', 'Strong', 'Full'] as const;

export const PLACE_NAME = everywhere<string>({
  glen: 'Glen Corrie', jarvi: 'Järvilinna', fjell: 'Norrfjäll', col: 'Col des Aigles', terra: 'Terra Rossa',
}, f => f.name);

export const PLACE_COUNTRY = everywhere<string>({
  glen: 'Scottish forest', jarvi: 'Finnish lakeland', fjell: 'Northern snow', col: 'Alpine pass', terra: 'Red earth',
}, f => f.country);

/** what a heat calls itself, on the way in and on the page after it */
export const QUALIFYING = 'Qualifying: one lap';
/** the place a stage lies in, to go with its name: the first stage of a place is called like the place itself */
export const whereabouts = (spec: StageSpec): string => (spec.name === PLACE_NAME[spec.place] ? PLACE_COUNTRY : PLACE_NAME)[spec.place];

/** short words, for somebody who is just learning to read */
export const CUP_NAME: Record<CupId, string> = { ...everywhere({ glen: 'Forest Cup', jarvi: 'Lake Cup', fjell: 'Snow Cup', col: 'Mountain Cup', terra: 'Sun Cup' }, f => f.cup), all: 'Big Cup' };
export const coins = (n: number): string => (n === 1 ? '1 coin' : n + ' coins');

export const PLACE_LINE = everywhere<string>({
  glen: 'Wet forestry gravel, and the morning sun just breaking through the mist.',
  jarvi: 'Very fast gravel, crests and jumps in evening sun.',
  fjell: 'Snow and ice between the banks, at dusk and at night.',
  col: 'Mountain tarmac in the rain. Hairpins and stone walls.',
  terra: 'Dry red dirt under a low, hard sun. Big dust.',
}, f => f.line);

const LOOKS = Object.entries(FACTS).flatMap(([, f]) => Object.entries(f.looks));
export const LOOK_NAME = {
  glen_mist: 'Mist', glen_rain: 'Rain', glen_break: 'Sun through cloud',
  jarvi_evening: 'Evening sun', jarvi_day: 'Clear day',
  fjell_dusk: 'Blue dusk', fjell_night: 'Night, snowing',
  col_storm: 'Heavy rain', col_clear: 'Clearing',
  terra_low: 'Low sun', terra_noon: 'Midday heat',
  ...Object.fromEntries(LOOKS.map(([id, [name]]) => [id, name])),
} as Record<LookId, string>;

export type { WeatherIcon } from '../shared/places.ts';
export const LOOK_ICON = {
  glen_mist: 'mist', glen_rain: 'rain', glen_break: 'cloudsun',
  jarvi_evening: 'lowsun', jarvi_day: 'sun',
  fjell_dusk: 'snow', fjell_night: 'night',
  col_storm: 'rain', col_clear: 'cloudsun',
  terra_low: 'lowsun', terra_noon: 'sun',
  ...Object.fromEntries(LOOKS.map(([id, [, icon]]) => [id, icon])),
} as Record<LookId, WeatherIcon>;

const SURFACE_NAME: Record<number, string> = {
  [Surface.Gravel]: 'Gravel', [Surface.LooseGravel]: 'Loose gravel', [Surface.Mud]: 'Mud', [Surface.Dirt]: 'Dirt',
  [Surface.Sand]: 'Sand', [Surface.Tarmac]: 'Tarmac', [Surface.WetTarmac]: 'Wet tarmac', [Surface.Snow]: 'Snow',
  [Surface.DeepSnow]: 'Deep snow', [Surface.Ice]: 'Ice', [Surface.Grass]: 'Grass', [Surface.Forest]: 'Forest floor',
  [Surface.Rock]: 'Rock', [Surface.Water]: 'Water', [Surface.Wood]: 'Wood', [Surface.DeepWater]: 'Deep water',
  [Surface.FirmSand]: 'Sand', [Surface.SoftSand]: 'Soft sand',
};
export function surfaceName(id: SurfaceId): string { return SURFACE_NAME[id] ?? 'Gravel'; }

/** the surface a place is mostly made of, for when no preview has arrived yet */
export const PLACE_SURFACE = everywhere<SurfaceId>({
  glen: Surface.Gravel, jarvi: Surface.Gravel, fjell: Surface.Snow, col: Surface.WetTarmac, terra: Surface.Dirt,
}, f => f.surface);

export function difficultyWord(d: number): string {
  return d < 0.2 ? 'Flowing' : d < 0.4 ? 'Quick' : d < 0.6 ? 'Mixed' : d < 0.8 ? 'Twisty' : 'Narrow and twisty';
}

export function medalWord(m: Shown | null): string {
  return m === 'platinum' ? 'Platinum' : m === 'gold' ? 'Gold' : m === 'silver' ? 'Silver' : m === 'bronze' ? 'Bronze' : 'No medal';
}
