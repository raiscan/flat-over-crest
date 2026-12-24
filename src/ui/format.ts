/** Numbers into words the way a timing screen writes them. Pure functions, tested in test/ui. */

import { Surface, type AssistLevel, type LookId, type PlaceId, type StageSpec, type SurfaceId } from '../contracts.ts';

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

/** -1.234 -> "−1.23", 0.5 -> "+0.50", 75.2 -> "+1:15.20" */
export function delta(seconds: number): string {
  if (Number.isNaN(seconds)) return '';
  const neg = seconds < 0;
  const cs = Math.round(Math.abs(seconds) * 100);
  const sign = neg ? '\u2212' : '+';
  if (cs >= 6000) return sign + Math.floor(cs / 6000) + ':' + two(Math.floor(cs / 100) % 60) + '.' + two(cs % 100);
  return sign + Math.floor(cs / 100) + '.' + two(cs % 100);
}

/** 4830 -> "4.8 km" or "3.0 miles" */
export function distance(metres: number, units: 'mph' | 'kmh'): string {
  if (units === 'mph') return (metres / 1609.344).toFixed(1) + ' miles';
  return (metres / 1000).toFixed(1) + ' km';
}

export function speedValue(ms: number, units: 'mph' | 'kmh'): number {
  return Math.round(Math.abs(ms) * (units === 'mph' ? 2.236936 : 3.6));
}

/** how much the car helps, by level */
export const HELP_NAME: Record<AssistLevel, string> = { 0: 'Off', 1: 'A little', 2: 'Normal', 3: 'A lot' };
export const HELP_LINE: Record<AssistLevel, string> = {
  0: 'No help at all. The car does exactly what you ask.',
  1: 'The car is steadied a little under braking and power. The rest is up to you.',
  2: 'The car catches most slides, and brakes if you come in far too fast. Best for most drivers.',
  3: 'The car slows for the corners and steers along. Just keep the power on. Best for young drivers.',
};
/** one step more or less help; goes round */
export const helpStep = (now: AssistLevel, dir: number): AssistLevel => ((now + dir + 4) % 4) as AssistLevel;

export const PLACE_NAME: Record<PlaceId, string> = {
  glen: 'Glen Corrie', jarvi: 'Järvilinna', fjell: 'Norrfjäll', col: 'Col des Aigles', terra: 'Terra Rossa',
};

export const PLACE_COUNTRY: Record<PlaceId, string> = {
  glen: 'Scottish forest', jarvi: 'Finnish lakeland', fjell: 'Northern snow', col: 'Alpine pass', terra: 'Red earth',
};

/** the place a stage lies in, to go with its name: the first stage of a place is called like the place itself */
export const whereabouts = (spec: StageSpec): string => (spec.name === PLACE_NAME[spec.place] ? PLACE_COUNTRY : PLACE_NAME)[spec.place];

export const PLACE_LINE: Record<PlaceId, string> = {
  glen: 'Wet forestry gravel, and the morning sun just breaking through the mist.',
  jarvi: 'Very fast gravel, crests and jumps in evening sun.',
  fjell: 'Snow and ice between the banks, at dusk and at night.',
  col: 'Mountain tarmac in the rain. Hairpins and stone walls.',
  terra: 'Dry red dirt under a low, hard sun. Big dust.',
};

export const LOOK_NAME: Record<LookId, string> = {
  glen_mist: 'Mist', glen_rain: 'Rain', glen_break: 'Sun through cloud',
  jarvi_evening: 'Evening sun', jarvi_day: 'Clear day',
  fjell_dusk: 'Blue dusk', fjell_night: 'Night, snowing',
  col_storm: 'Heavy rain', col_clear: 'Clearing',
  terra_low: 'Low sun', terra_noon: 'Midday heat',
};

/** which weather symbol a look gets */
export type WeatherIcon = 'mist' | 'rain' | 'sun' | 'lowsun' | 'cloudsun' | 'snow' | 'night';
export const LOOK_ICON: Record<LookId, WeatherIcon> = {
  glen_mist: 'mist', glen_rain: 'rain', glen_break: 'cloudsun',
  jarvi_evening: 'lowsun', jarvi_day: 'sun',
  fjell_dusk: 'snow', fjell_night: 'night',
  col_storm: 'rain', col_clear: 'cloudsun',
  terra_low: 'lowsun', terra_noon: 'sun',
};

const SURFACE_NAME: Record<number, string> = {
  [Surface.Gravel]: 'Gravel', [Surface.LooseGravel]: 'Loose gravel', [Surface.Mud]: 'Mud', [Surface.Dirt]: 'Dirt',
  [Surface.Sand]: 'Sand', [Surface.Tarmac]: 'Tarmac', [Surface.WetTarmac]: 'Wet tarmac', [Surface.Snow]: 'Snow',
  [Surface.DeepSnow]: 'Deep snow', [Surface.Ice]: 'Ice', [Surface.Grass]: 'Grass', [Surface.Forest]: 'Forest floor',
  [Surface.Rock]: 'Rock', [Surface.Water]: 'Water', [Surface.Wood]: 'Wood', [Surface.DeepWater]: 'Deep water',
};
export function surfaceName(id: SurfaceId): string { return SURFACE_NAME[id] ?? 'Gravel'; }

/** the surface a place is mostly made of, for when no preview has arrived yet */
export const PLACE_SURFACE: Record<PlaceId, SurfaceId> = {
  glen: Surface.Gravel, jarvi: Surface.Gravel, fjell: Surface.Snow, col: Surface.WetTarmac, terra: Surface.Dirt,
};

export function difficultyWord(d: number): string {
  return d < 0.2 ? 'Flowing' : d < 0.4 ? 'Quick' : d < 0.6 ? 'Mixed' : d < 0.8 ? 'Twisty' : 'Narrow and twisty';
}

export function medalWord(m: 'gold' | 'silver' | 'bronze' | null): string {
  return m === 'gold' ? 'Gold' : m === 'silver' ? 'Silver' : m === 'bronze' ? 'Bronze' : 'No medal';
}
