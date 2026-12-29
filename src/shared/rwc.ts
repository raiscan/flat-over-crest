/**
 * The RWC, the Rally World Cup: every road of the game in one season, with one car. A road is done once it was driven in the time for gold; whoever is slower
 * tries that road again, as often as they like. Nothing but the rules here; how far somebody is, is kept by src/game/rwc.ts, its page is src/ui/rwc.ts.
 */
import { CARS, CAR_SPEC, CIRCUITS, CROSS_CARS, RALLY_CARS, isTruck, type CarId, type RaceKind, type RallyCar, type StageSpec } from '../contracts.ts';
import { CAR_PACE } from './carpace.ts';
import { factsOf } from './places.ts';

/** First the gentle road of every place, then in the same order the hard one, so that tar, snow, gravel and sand take turns; the island comes last */
const ORDER = ['glen', 'coast', 'jarvi', 'noel', 'terra', 'sakura', 'savanna', 'fjell', 'lava', 'col', 'outback'];
/** the season's roads. A place that is not in the list yet comes in front of the laps, so that no road is ever forgotten */
export function season(stages: readonly StageSpec[]): StageSpec[] {
  const of = new Map<string, number>(), rank = (s: StageSpec) => { const at = ORDER.indexOf(s.place), n = of.get(s.id)!; return (factsOf(s.place)?.lap ? 1e4 : 0) + n * 100 + (at < 0 ? ORDER.length : at); };
  for (const s of stages) of.set(s.id, stages.filter(q => q.place === s.place).indexOf(s)); return [...stages].sort((a, b) => rank(a) - rank(b));
}

/** The car that comes with the trophy. As long as it is still being built nobody says which one it is, and whoever has won gets it later */
export const PRIZE_CAR: CarId = 'gale';
/** cars that suck themselves to the road with a fan would make a joke of it */
export const mayEnter = (car: CarId): car is RallyCar => (RALLY_CARS as readonly CarId[]).includes(car);

/** the car everybody has for the circuits, and what comes with the trophy of the RXWC. It used to be the Moonster: whoever won that keeps it and gets this one too */
export const FIRST_CROSS: CarId = 'biscuit', CROSS_PRIZE: CarId = 'six';
export const isCircuit = (spec: Pick<StageSpec, 'place'>): boolean => (CIRCUITS as readonly string[]).includes(spec.place);
/** Gold opens the door both ways: whoever has finished the RXWC may bring the rally cars to the circuits, and whoever has finished the RWC the rallycross cars to the roads. The cars with the fans stay off the circuits for ever */
export interface Doors { rwc: boolean; rxwc: boolean }
/** as long as no car for the circuits is finished, everything goes there that goes to rallies */
export const ready = (): boolean => CROSS_CARS.some(id => !CAR_SPEC[id].soon);
export const kindOf = (spec: Pick<StageSpec, 'place'>): RaceKind => (isCircuit(spec) ? 'cross' : 'rally');
export const mayGo = (car: CarId, kind: RaceKind, { rwc, rxwc }: Doors): boolean => !!CAR_SPEC[car].shed || !!CAR_SPEC[car].bike || isTruck(car) && kind === 'rally' /* no lap for twelve tons */ || CARS.includes(car) && (CAR_SPEC[car].cross ? rwc || kind === 'cross' : kind === 'rally' || mayEnter(car) && (rxwc || !ready()));
export const mayRace = (car: CarId, spec: Pick<StageSpec, 'place'>, doors: Doors): boolean => mayGo(car, kindOf(spec), doors);

/** the car for this road when the chosen one may not go there: the one driven last on roads of this kind, if it may */
export const instead = (last: CarId | undefined, spec: Pick<StageSpec, 'place'>, doors: Doors): CarId => (last && mayRace(last, spec, doors) ? last : isCircuit(spec) && ready() ? FIRST_CROSS : 'vesper');

/** What sets the two championships apart: where the season is kept, which car comes with the trophy, who may enter (`won`: it was finished before), and in which order the roads come */
export interface Championship { key: string; prize: CarId; may(car: CarId, won?: boolean): boolean; order(roads: readonly StageSpec[]): StageSpec[] }
export const RWC: Championship = { key: 'foc.v1.rwc', prize: PRIZE_CAR, may: mayEnter, order: season };
/** The Rallycross World Cup: every circuit with one car. One is done once its final is won, so the winner's time is what gold is on a road */
export const RXWC: Championship = { key: 'foc.v1.rxwc', prize: CROSS_PRIZE, may: (car, won = false) => (CAR_SPEC[car].cross ? car !== 'moonster' : mayEnter(car) && (won || !ready())), order: roads => [...roads] };

/** how much longer than the gold time each car needs for the lap when it is driven as well as it can be, in thousandths, without and with "Real cars" */
const LAP: Record<'off' | 'on', Record<RallyCar, number>> = {
  off: { vesper: -25, tarn: -26, trophee: -86, dorata: -93, lama: -54, dado: -22, bock: -70, fubuki: -33, oni: -26, baram: -57, pip: 162, bull: -13, bogey: 34, citizen: 9, errand: 87, dripper: 95, teatime: -41, twostep: -36 },
  on: { vesper: -29, tarn: -36, trophee: -86, dorata: -89, lama: -58, dado: -36, bock: -72, fubuki: -31, oni: -29, baram: -69, pip: 209, bull: -4, bogey: 41, citizen: 24, errand: 196, dripper: 273, teatime: 8, twostep: -12 },
};
/** seconds for the island at best */
export const lapTime = (car: RallyCar, real: boolean, gold: number): number => gold * (1 + LAP[real ? 'on' : 'off'][car] / 1000);
/** so many thousandths over the gold time and more, and not even a perfect drive is enough: gold is 1.055 times the best there is */
const NEVER = 55;
/** on how many of the season's roads this car is too slow for gold, as well as anybody may drive it. `roads`: in the order of MEASURED, laps apart */
export function tooSlow(car: CarId, real: boolean): number {
  if (!mayEnter(car)) return 0; const set = real ? 'on' : 'off'; return (CAR_PACE[set][car] ?? []).filter(n => n > NEVER).length + (LAP[set][car] > 25 ? 1 : 0);
}

/** what a run was worth, for the page after it */
export interface RwcResults {
  /** the road's number, from 1, and how many there are */ road: number; of: number;
  /** quick enough: the road is done */ gold: boolean;
  /** seconds too slow; 0 with gold */ short: number;
  /** the road that comes now; null: that was the last one, and the season is won */ next: StageSpec | null;
}
