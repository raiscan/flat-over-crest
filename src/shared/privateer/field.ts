/** The regulars' sheds, in order from Novice to World. Each has a choice of
 * their own in every class, so only one driver ever needs the spare. None of
 * them has saved up for one with a fan. */
import type { LevelId } from '../career.ts';
import { foeOf, type Foe } from '../foes.ts';
import { hash32, seedFromText } from '../rng.ts';
import { pack } from './calendar.ts';
import { solo } from '../climb.ts';
import { PRIVATE_CARS, lineOf, type PrivateCar } from './cars.ts';
import { CLASSES, NEED, RIVALS, type Class } from './events.ts';
import { fits, lookOf, type Parts } from './parts.ts';

type Shed = readonly [PrivateCar, PrivateCar, ...PrivateCar[]];
export const SHEDS: Record<Foe['name'], Record<LevelId, Shed>> = {
  'Gran Torque': { l: ['bull', 'dripper'], c: ['boxroom', 'foldaway'], n: ['bock', 'luggage'], i: ['soprabito', 'bock'], w: ['dorata', 'trophee'] },
  'Sid Ways':    { l: ['ladybird', 'flatpack'], c: ['flatpack', 'lama'], n: ['givre', 'sbuffo'], i: ['lama', 'givre'], w: ['sbuffo', 'lama'] },
  'Lotta Speed': { l: ['biscuit', 'halfstep'], c: ['highc', 'citizen'], n: ['teatime', 'knucklebone'], i: ['dressrehearsal', 'twostep'], w: ['pietrisco', 'quickmarch'] },
  'Hans Brake':  { l: ['pip', 'feedbag'], c: ['vesper', 'blur'], n: ['tarn', 'dado'], i: ['vesper', 'tarn'], w: ['tarn', 'teatime'] },
  Mudwina:       { l: ['turnip', 'cattlegrid', 'curvy'], c: ['curvy', 'treeline'], n: ['tentpeg', 'treeline'], i: ['luggage', 'fubuki'], w: ['moonster', 'luggage'] },
  'Axel Grease': { l: ['brolly', 'errand'], c: ['bogey', 'knucklebone'], n: ['bousculade', 'cricket'], i: ['hedgefund', 'rattlebag'], w: ['bock', 'rattlebag'] },
  'Dusty Road':  { l: ['snowbun', 'cabbage', 'passe'], c: ['shortcrust', 'chaperone'], n: ['fubuki', 'baram'], i: ['oni', 'dado'], w: ['baram', 'oni'] },
};

/** The usual parts of the class. Some of the little ones have had a busy winter. */
const EXTRA: Partial<Record<LevelId, Partial<Record<PrivateCar, Parts>>>> = {
  l: {
    dripper: { engine: 3, gearbox: 2, diffs: 1, tyres: 1 }, errand: { engine: 2, gearbox: 1 },
    halfstep: { engine: 3, gearbox: 2, diffs: 2, tyres: 1 }, cabbage: { engine: 2, gearbox: 1 },
    brolly: { engine: 2 }, ladybird: { engine: 1 }, turnip: { engine: 1 }, feedbag: { engine: 1 },
  },
  c: {
    boxroom: { engine: 2, gearbox: 1, diffs: 2 }, foldaway: { engine: 2, gearbox: 1, diffs: 2 }, flatpack: { engine: 2, gearbox: 1, diffs: 2 },
    curvy: { engine: 3, gearbox: 2 }, treeline: { engine: 2 }, shortcrust: { engine: 2 },
    chaperone: { engine: 2 }, bogey: { engine: 2, gearbox: 1 },
  },
  n: { tentpeg: { engine: 3 }, treeline: { engine: 3 }, knucklebone: { engine: 2 } },
};
export const trim = (cls: Class, id: PrivateCar): Parts => ({ ...cls.ref.parts, ...(cls.id === 'c' || cls.id === 'n' ? { tyres: 2 } : {}), ...EXTRA[cls.id]?.[id] });

/** The car that comes with a cup the first time it is won: one of the plainer ones that are driven in this class, and if possible one that is not in the garage yet */
export function prizeCar(cls: Class, cup: string, seed: number, mine: readonly PrivateCar[], may: (id: PrivateCar) => boolean): PrivateCar {
  const all = [...new Set(Object.values(SHEDS).flatMap(s => s[cls.id]))].filter(may).sort((a, b) => lineOf(a).price - lineOf(b).price || (a < b ? -1 : 1));
  const plain = all.slice(0, Math.ceil(all.length / 2)), other = plain.filter(id => !mine.includes(id)), from = other.length ? other : plain;
  return from[(hash32(seed, seedFromText(cup)) >>> 0) % from.length]!;
}
/** on the hill they all come on motorbikes */
const RIDES = PRIVATE_CARS.filter(id => solo(id)).sort((a, b) => lineOf(a).price - lineOf(b).price || (a < b ? -1 : 1));
export const riders = (seed: number): PrivateCar[] => RIVALS.map((_, i) => RIDES[((hash32(seed, 41) >>> 0) + i * 3) % RIDES.length]!);
/** and the Tall Ladder brings one of those, dearer from class to class */
export const prizeBike = (cls: Class, mine: readonly PrivateCar[]): PrivateCar => { const from = RIDES.slice(CLASSES.indexOf(cls)); return from.find(id => !mine.includes(id)) ?? from[0]!; };
/** and what the scrutineer wants to see is in it already */
export const prizeParts = (cls: Class, id: PrivateCar): Parts => Object.fromEntries(cls.needs.flatMap(n => { const { part } = NEED[n]; return part && fits(id, part) ? [[part, 1]] : []; }));

/** Two wall calendars make a season. The draw is independent of invitations,
 * the player's choice and the order in which the pages are visited. */
export const WEEKS = 8;
export function entries(cls: Class, seed: number, week: number, mine?: PrivateCar): PrivateCar[] {
  const season = Math.floor((week - 1) / WEEKS);
  return RIVALS.map((name, i) => {
    const cars = SHEDS[name][cls.id], first = hash32(seed, 7 * CLASSES.indexOf(cls) + i) >>> 0;
    const pick = (first + season) % cars.length;
    return cars[pick] === mine ? cars[(pick + 1) % cars.length]! : cars[pick]!;
  });
}

export function regulars(cls: Class, seed: number, week: number, mine?: PrivateCar, who: readonly number[] = pack(seed, week)) {
  const cars = entries(cls, seed, week, mine);
  return who.map(i => {
    const foe = foeOf(RIVALS[i])!, car = cars[i]!, { plain } = lookOf(car, trim(cls, car));
    return { ...foe, car, livery: plain ? { ...foe.livery, plain, wrap: 'none' as const } : foe.livery };
  });
}
