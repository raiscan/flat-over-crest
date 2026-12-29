/** What driving brings: coins for every run, a cup for every place, a car with every cup, and what the coins buy. Who has what is kept by src/game/purse.ts. */
import { BIKES, CARS, CAR_SPEC, FIRST, HORN_KINDS, HOUSE_CARS, METAL_PAINT, OPEN, TRUCKS, WRAPS, isTruck, type CarId, type GarageBike, type HornKind, type PlaceId, type WrapId } from '../contracts.ts';
import type { Medal } from '../ui/types.ts';
import { CAR_PACE } from './carpace.ts';
import { CROSS_PRIZE } from './rwc.ts';

/** With "Real cars" on, silver on a road takes so many times the gold time at the most; otherwise the slow cars would all have it. Gold and bronze stay */
export const REAL_SILVER = 1.12;
export const roadMedals = <M extends { gold: number; silver: number }>(m: M, real: boolean): M => (real ? { ...m, silver: Math.min(m.silver, m.gold * REAL_SILVER) } : m);

/** 0 nothing, 1 bronze, 2 silver, 3 gold */
export type Grade = 0 | 1 | 2 | 3;
export const gradeOf = (medal: Medal | null | undefined): Grade => (medal === 'gold' ? 3 : medal === 'silver' ? 2 : medal ? 1 : 0);

/** One cup for each place: a medal on every one of its stages, and the weakest medal gives the cup its colour. The big one stands for the first five. */
export type CupId = PlaceId | 'all';
export const CUPS: readonly CupId[] = [...OPEN, 'all'];
/** the car that comes with a cup, whatever its colour; the later places have only coins to give */
export const PRIZE: Partial<Record<CupId, CarId>> = { glen: 'fubuki', jarvi: 'oni', fjell: 'bock', col: 'lama', terra: 'dado', all: 'baram' };
export const cupOf = (car: CarId): CupId | null => CUPS.find(id => PRIZE[id] === car) ?? null;

/** the car that comes with the first won final on a circuit. Everybody has the one for the first circuit already */
export const CIRCUIT_PRIZE: Readonly<Record<string, CarId>> = { moose: 'flatpack', croc: 'cricket', turnip: 'turnip', globe: 'ladybird', kettle: 'cabbage' };
export const circuitPrizes = (tracks: readonly { id: string; place: string }[], medal: (stage: string) => Medal | null | undefined): CarId[] => tracks.flatMap(t => (medal(t.id) === 'gold' && CIRCUIT_PRIZE[t.place] ? [CIRCUIT_PRIZE[t.place]!] : []));

/** coins for a finish, by medal, and for a new best time on top */
export const PAY = [1, 2, 3, 5] as const, BEST = 1;
/** coins for a car's own medal, by colour, once for every car and stage; a better one later brings the difference. A motorbike pays like a car. All of them in gold, on the cars and on the motorbikes of the garage, come to about what everything in the shop costs, or a little more; those of the shed come on top. The cars with the fans pay nothing: they are prizes themselves */
export const CAR_PAY = [0, 1, 2, 3] as const;
/** and for platinum, once on every stage: a little something, for nobody is told that it exists */
export const PLATINUM_PAY = 5;
/** and for being quicker than the other car in a race */
export const BEATEN = 2;
/** coins that come with a cup, by colour; a better one later brings the difference */
export const CUP_PAY = [0, 5, 10, 20] as const;
/** what everybody starts with: enough for a horn */
export const START = 5;
/** what lies in the box under the tree, once a year */
export const GIFT = 25;
/** from Christmas Eve to Twelfth Night: the year that Christmas belongs to; 0 on every other day */
export const christmas = (d: Date): number => (d.getMonth() === 11 && d.getDate() >= 24 ? d.getFullYear() : d.getMonth() === 0 && d.getDate() <= 6 ? d.getFullYear() - 1 : 0);

/** a car that has to be won or bought, a horn, a metal to paint with (0 gold, 1 silver, 2 bronze), a stronger engine for one car, a set of stickers for all of them */
export type Thing = `car:${CarId}` | `horn:${HornKind}` | `paint:${0 | 1 | 2}` | `engine:${CarId}:${1 | 2 | 3}` | `wrap:${WrapId}`;
const HORN_PRICE: Record<HornKind, number> = { own: 0, duck: 5, cow: 5, train: 5, bells: 10, whoopee: 10 };
/** four belong to everybody: whoever has no coins yet can cover a car in bananas all the same */
const WRAP_PRICE: Record<WrapId, number> = { none: 0, stripes: 0, stars: 0, bananas: 0, bands: 5, flag: 5, tartan: 5, flames: 5, dinos: 5, zebra: 5, football: 5, eyes: 5, gold: 0, dust: 0, poo: 10, shark: 10, rainbow: 10 };
/** Lent to nobody, and there are no stronger engines for them: the cars with the fans, the prize for the RXWC, the big truck from the shed, the lorries and one motorbike. They have to be won; only some of the trucks can be bought, and not by everybody (TRUCK_PRICE) */
const never = (id: CarId): boolean => !!CAR_SPEC[id].fan || id === CROSS_PRIZE || id === 'moonster' || id === 'toaster' || isTruck(id);
export const WON: ReadonlySet<string> = new Set<Thing>(HOUSE_CARS.filter(never).flatMap(car => [`car:${car}`, ...([1, 2, 3] as const).map(n => `engine:${car}:${n}` as const)] as const));
/** Two of the three nobody speaks of: one for platinum once round the island in a car without fans, one for platinum on every road there is, in any car. The third is what the Rally World Cup gives */
export const secrets = (stages: readonly { id: string }[], real: (stage: string) => { platinum?: number; fair?: boolean } | null): CarId[] => { const lap = real('island-1'); return [...(lap?.platinum && lap.fair !== false ? ['midge' as const] : []), ...(stages.every(s => real(s.id)?.platinum) ? ['peregrine' as const] : [])]; };
/** what such a prize is called where it is handed out */
export const SECRET = 'A secret prize', CROSS = 'Rallycross';
/** A motorbike costs what it can do, as a car does. The Conker is everybody's: the slowest, the most forgiving, the first bike for anybody */
const BIKE_PRICE: Partial<Record<GarageBike, number>> = { billycan: 15, mousetrap: 15, lighthouse: 20, elbows: 20, carryon: 30, organetto: 30, teaspoon: 15, settee: 20, tembo: 30, tabby: 35, carousel: 35, candles: 10, bog: 25 };
/** The truck that comes with its class, and what the others cost from then on, by what they can do (`offers` in src/game/purse.ts). Whoever has not got this one sees none of them. The last one has no price: it is a prize */
export const FIRST_TRUCK = 'grandad' satisfies CarId;
const TRUCK_PRICE: Partial<Record<CarId, number>> = { leek: 20, millepiedi: 30, kitchensink: 35 };
/** their order in the garage. In TRUCKS they stand as their ghosts are numbered */
export const TRUCK_ROW: readonly CarId[] = [...TRUCKS].sort((a, b) => (a === FIRST_TRUCK ? 0 : TRUCK_PRICE[a] ?? 99) - (b === FIRST_TRUCK ? 0 : TRUCK_PRICE[b] ?? 99));
/** Everything there is to have, and what it costs. Whatever is neither in here nor in WON belongs to everybody */
export const PRICE: ReadonlyMap<string, number> = new Map<Thing, number>([
  ...CUPS.flatMap(id => (PRIZE[id] ? [[`car:${PRIZE[id]}`, id === 'all' ? 40 : 20] as const] : [])), ['car:bull', 40], // the tractor is won in the career (src/shared/career.ts)
  ['car:bogey', 20], ['car:citizen', 20], ['car:errand', 20], ['car:dripper', 20], ['car:teatime', 20], ['car:twostep', 20], ...Object.values(CIRCUIT_PRIZE).map(car => [`car:${car}`, 20] as const),
  ...BIKES.flatMap(id => (BIKE_PRICE[id] ? [[`car:${id}`, BIKE_PRICE[id]] as const] : [])),
  ...TRUCKS.flatMap(id => (TRUCK_PRICE[id] ? [[`car:${id}`, TRUCK_PRICE[id]] as const] : [])),
  ...HORN_KINDS.filter(k => k !== 'own').map(k => [`horn:${k}`, HORN_PRICE[k]] as const),
  ...METAL_PAINT.map((_, i) => [`paint:${i as 0 | 1 | 2}`, i ? 10 : 20] as const),
  ...WRAPS.filter(w => WRAP_PRICE[w]).map(w => [`wrap:${w}`, WRAP_PRICE[w]] as const),
  ...[...CARS, ...BIKES].filter(car => !never(car)).flatMap(car => ([1, 2, 3] as const).map(n => [`engine:${car}:${n}`, [5, 10, 20][n - 1]!] as const)),
]);

/** Shown to everybody in the garage with a padlock and a price: a car that no cup and no circuit gives away. One that comes with a cup stays out of sight until it is won */
export const sold = (car: CarId): boolean => PRICE.has(`car:${car}`) && !WON.has(`car:${car}`) && !cupOf(car) && !Object.values(CIRCUIT_PRIZE).includes(car);
/** how much longer a car needs than the first one, on average over all measured roads, as it is and as a real one: 1 is the same, less is quicker */
export const slowness = (car: CarId): number => { const all = (['off', 'on'] as const).flatMap(set => { const first = CAR_PACE[set].vesper!; return (CAR_PACE[set][car] ?? first).map((t, i) => (1000 + t) / (1000 + first[i]!)); }); return all.reduce((a, b) => a + b, 0) / all.length; };
/** The garage from left to right: what everybody has, what can be bought, the motorbikes, what comes with a cup, what can only be won, and at the far end the golden ones. In each of these the slowest first */
const shelf = (car: CarId): number => (CAR_SPEC[car].bike ? 1.5 : CAR_SPEC[car].paint !== 'colours' ? 4 : WON.has(`car:${car}`) ? 3 : sold(car) ? 1 : PRICE.has(`car:${car}`) ? 2 : 0);
export const ROW: readonly CarId[] = [...CARS, ...BIKES].sort((a, b) => shelf(a) - shelf(b) || slowness(b) - slowness(a));

/** what one run has brought, for the page after it */
export interface Reward {
  /** for the finish and the medal; for a new best time; for the rival beaten; for the car's own medal and for platinum */ run: number; best: number; beaten?: number; car?: number;
  /** cups won or improved just now (those of the career by name), and the coins and the car that came with each; no car: it was there already, or is still being built */
  cups: { id: CupId | string; grade: Grade; coins: number; car: CarId | null }[];
}
