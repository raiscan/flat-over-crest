/**
 * The calendar on the wall: which rally is held on which weekend, and where the rallycross people meet. All of it comes from the seed of the career and the number of the
 * week, so it is the same every time somebody looks, nothing of it has to be saved, and a career that began before there was a calendar goes on in the week it is in.
 */
import type { StageSpec } from '../../contracts.ts';
import { clamp } from '../mathx.ts';
import { hash01, hash32 } from '../rng.ts';
import { HILLS, type Hill } from '../climb.ts';
import { NOSE } from '../nose.ts';
import { REF } from './pace.ts';
import { raidOf, type Raid } from './raid.ts';
import { openDay } from './strip.ts';
import { CLASSES, RIVALS, nextRound, type Season, type Region, paceFor, small, sprintOf, type Class, type Row, type Sprint } from './events.ts';

/** weeks from one rally of a class to its next, the smallest class first */
export const EVERY = [2, 2, 3, 3, 3] as const;
/** weekends that hang on the wall */
export const AHEAD = 4;
/** a rally and a rallycross meeting that want the same drivers have both put more money up */
const CLASH = 1.25;
export const richer = (prizes: readonly number[]): number[] => prizes.map(p => small(p * CLASH));
/** laps are short and there are five of them on the grid: what it costs to be one of them, and what the places bring, as a share of the rally of that class */
const ENTRY = 0.2, PURSE = 0.5;

/** seconds for a lap in the car that is usual in the class: where it takes longer (the banger of the novices on snow, on the tyres it was sold with) nobody holds a meeting for them */
const SLOW = 90;
export const hosts = (cls: Class, t: StageSpec): boolean => (REF[t.id]?.[CLASSES.indexOf(cls)] ?? 0) < SLOW;

export interface Meeting { cls: Class; road: StageSpec; entry: number; prizes: number[] }
/** the motorbikes on a hill: three tries, and the highest counts */
export interface Ascent { /** the other way: down the cheese hill, against the cheese */ down?: true; cls: Class; hill: Hill; entry: number; prizes: number[] }
export const climbName = (c: Pick<Ascent, 'hill' | 'down'>): string => `${c.hill.name} ${c.down ? 'downhill' : 'hill climb'}`;
/** Every other weekend, on the four hills in turn, and then once down again behind the cheese. Now and then one class lower, as on the circuits */
export function climbOf(seed: number, week: number, open: number): Ascent | null {
  if ((week + (seed & 1)) & 1) return null;
  const cls = CLASSES[open - 1 - Number(open > 1 && hash01(seed, week, 29) < 0.4)]!, turn = ((hash32(seed, 19) >>> 0) + (week >> 1)) % (HILLS.length + 1), hill = HILLS[turn] ?? HILLS.find(h => h.hill === 'cheese')!;
  const down = turn === HILLS.length; // the cheese is no slower for a better class, so there is less to be had for it
  return { ...(down && { down }), cls, hill, entry: small(cls.entry * (down ? 0.1 : 0.3)), prizes: cls.prizes.map(p => small(p * (down ? 0.15 : 0.4))) };
}
export interface Weekend { week: number; climb: Ascent | null; /** the drag strip is open, and this is how far they race */ strip: StageSpec | null; /** the best class last */ rallies: Class[]; cross: Meeting | null; sprint: Sprint; clash: boolean; /** Dust Run, every ten weeks */ raid: Raid | null }

const holds = (seed: number, week: number, i: number): boolean => (week + (hash32(seed, 101 + i) >>> 0)) % EVERY[i]! === 0;
/** Even when the paper has no room for the middle class, the club can put it back on the programme at its usual date. */
export function due(seed: number, week: number, cls: Class): number {
  const i = CLASSES.indexOf(cls); let n = 0; while (!holds(seed, week + n, i)) n++; return n;
}
/** The rallycross people meet at least once in every two weekends: on the one without a rally, and now and then on the other one as well. When both have a rally, on either */
function meets(seed: number, week: number, open: number): boolean {
  const rally = (w: number) => CLASSES.slice(0, open).some((_, i) => holds(seed, w, i)), luck = hash01(seed, week >> 1, 77);
  return !rally(week) || (rally(week ^ 1) ? (luck < 0.5 ? 0 : 1) === (week & 1) : luck < 0.33);
}

/** the meeting there would be in this week; whether there is one, `weekendOf` knows */
export function meetingOf(seed: number, week: number, open: number, tracks: readonly StageSpec[]): Meeting {
  const below = open > 1 && hash01(seed, week, 23) < 0.4, at = open - 1 - Number(below), cls = CLASSES[at]!, near = tracks.filter(t => hosts(cls, t)), n = near.length, /* now and then one class lower: for whoever finds the best one hard going */ turn = hash32(seed, 7) >>> 0, road = near[(turn + (week >> 1) + (week & 1) * (n >> 1)) % n]!; // round the country: never the same one twice running, and all of them also for somebody who has time in every other week only
  return meetingIn(cls, road);
}
export const meetingIn = (cls: Class, road: StageSpec): Meeting => ({ cls, road, entry: small(cls.entry * ENTRY), prizes: cls.prizes.slice(0, 5).map(p => small(p * PURSE)) });
/** The sprint, a hill climb or the drag strip, and what is big. Of three rallies on the same day the paper names the best one and the smallest: one to aim for, and one that pays for the aiming */
export function weekendOf(seed: number, week: number, open: number, tracks: readonly StageSpec[], request?: Class): Weekend {
  const all = CLASSES.slice(0, open).filter((_, i) => holds(seed, week, i)), cross = tracks.length && meets(seed, week, open) ? meetingOf(seed, week, open, tracks) : null, rallies = all.length > 2 ? [request && all.includes(request) && request !== all.at(-1) ? request : all[0]!, all.at(-1)!] : all;
  return { week, climb: climbOf(seed, week, open), strip: openDay(seed, week), rallies, cross, raid: raidOf(seed, week, open), sprint: sprintOf(seed, week, open), clash: !!cross && rallies.at(-1) === cross.cls };
}
/** weeks until this class has its next rally; 0: this weekend */
export function untilRally(seed: number, week: number, open: number, cls: Class, tracks: readonly StageSpec[]): number { for (let n = 0; n < 24; n++) if (weekendOf(seed, week + n, open, tracks).rallies.includes(cls)) return n; return 24; }

/** how far behind the best the four are; nobody here waits for anybody */
const BEHIND = [0.5, 0.95, 1.5, 2.2];
/** who has come: other people every time */
export const pack = (seed: number, week: number): number[] => { const from = hash32(seed, week * 13 + 5) >>> 0; return BEHIND.map((_, i) => (from + i * 2) % RIVALS.length); };
/** their share of the speed there is in a car of this class. A tenth less haste makes a lap a ninth longer */
export const crossPace = (cls: Class, i: number): number => clamp(1 - (1 - 1 / (1 + cls.ease * BEHIND[i]!)) / 0.9, 0.45, 1);
/** What comes out when nobody drives it: for tests, and for careers that are only worked out. In the game the four really drive */
export function crossTable(cls: Class, seed: number, week: number, spec: StageSpec, laps: number, time: number, you = 'YOU'): Row[] {
  const rows: Row[] = pack(seed, week).map((who, i) => ({ name: RIVALS[who]!, who, time: paceFor(cls, spec) * laps * (1 + cls.ease * (BEHIND[i]! + 0.5 * (hash01(week * 31 + who, laps, seed) - 0.5))) }));
  rows.push({ name: you, who: -1, time }); return rows.sort((a, b) => a.time - b.time || a.who - b.who);
}

/** A club can host the sprint instead. Same slot, class, entry, restrictions and purse. There is only one road on Tarrick. */
/** the same road from its far end */
export const reverse = (road: StageSpec): StageSpec => ({ ...road, id: road.id + '-back', name: 'Reverse ' + road.name, back: true });
/** Two rounds one way, the third the other way round. The mountain only goes up */
export function course(roads: readonly StageSpec[], club: Region, season?: Season): StageSpec {
  if (club === 'nose') return NOSE;
  const choices = roads.filter(s => s.place === club), round = nextRound(season), road = choices[round % choices.length]!;
  if (round === 2) return reverse(choices[(season?.won ?? 0) % choices.length]!); // whoever has won it gets the other road next time
  return club === 'island' && round === 1 ? { ...road, look: 'island_gold' } : road;
}
