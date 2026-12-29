/**
 * Dust Run: one big journey instead of single roads. Eight stages from a frosty park to a city of mud, in one machine, with one time at the end (docs/DUST-RUN.md). Nothing but data and rules here;
 * how far somebody has come is kept by src/game/dust.ts, the page is src/ui/dust.ts.
 */
import { ALL_CARS, CAR_SPEC, DUST, TRUCKS, isTruck, type CarId, type Livery, type StageData, type StageSpec } from '../contracts.ts';
import * as back from './backdust.ts';
import * as there from './dustpace.ts';
import { foeOf, type Foe } from './foes.ts';
import type { Grade } from './prizes.ts';
import { hash01 } from './rng.ts';
import { forFun, motorbike } from './shed.ts';

/** who drives against whom. Each has a table, a trophy and medals of its own */
export const CLASSES = ['car', 'bike', 'truck'] as const;
export type DustClass = (typeof CLASSES)[number];
export const classOf = (id: CarId): DustClass => (motorbike(id) ? 'bike' : isTruck(id) ? 'truck' : 'car');
/** what goes there: everything one drives in earnest */
export const goes = (id: CarId): boolean => !!CAR_SPEC[id] && !CAR_SPEC[id].soon && !forFun(id);
/** the eight, in the order in which they are driven */
export const journey = (every: readonly StageSpec[]): StageSpec[] => DUST.flatMap(p => every.filter(s => s.place === p));

/** Gold on all eight with a truck brings this one; with a bike it is a secret, and nothing on any page may say so. As long as one of them is not built yet nobody gets it, and whoever has earned it gets it later */
export const PRIZES: Record<DustClass, string | null> = { car: null, bike: 'toaster', truck: 'daft' };
export const prizeOf = (c: DustClass): CarId | null => { const id = PRIZES[c]; return id && (ALL_CARS as readonly string[]).includes(id) && !CAR_SPEC[id as CarId].soon ? id as CarId : null; };
/** the trucks that make the class, for the others to drive as well: all but the prize. One of them comes with it, the rest can be bought (src/shared/prizes.ts) */
export const ordinary = (): CarId[] => (TRUCKS as readonly CarId[]).filter(id => id !== PRIZES.truck && !CAR_SPEC[id].soon);

/** The huge van that comes past in The Big Nothing and lies on its side before The Storm: the prize itself, which one can win later. Whoever drives it meets neither the van nor the wreck */
export const isLegend = (id: string): boolean => id === PRIZES.truck;
/** how it looks when it comes past or lies there: in its own colours, number 17 */
export function legend(): { id: CarId; livery: Livery; metal: 0 } | null { const id = prizeOf('truck'); return id && { id, livery: { ...CAR_SPEC[id].works, number: 17, wrap: 'none' }, metal: 0 }; }
/** the stage without the wreck, for the wheels: the picture leaves it out by itself (`unwrecked` in SceneFrame) */
export function withoutWreck(stage: StageData): StageData {
  const p = stage.props.find(p => p.type === 'tipped'); if (!p) return stage; const { circles: C, segments: S } = stage.colliders, far = (x: number, z: number) => Math.sqrt((x - p.x) ** 2 + (z - p.z) ** 2) > 5, circles: number[] = [], segments: number[] = [];
  for (let i = 0; i < C.length; i += 5) if (far(C[i]!, C[i + 1]!)) circles.push(...C.subarray(i, i + 5)); for (let i = 0; i < S.length; i += 7) if (far(S[i]!, S[i + 1]!) || far(S[i + 2]!, S[i + 3]!)) segments.push(...S.subarray(i, i + 7));
  return { ...stage, colliders: { circles: new Float32Array(circles), segments: new Float32Array(segments) } };
}

// ------------------------------------------------------------------------------------------------ medals

/** Seconds for gold, silver and bronze with this machine, and `pace`: what the computer makes of it on the track, by which the others drive. One that has not been measured gets a little more time than the slowest of its class */
export function dustTimes(stage: string, id: CarId, real: boolean): { gold: number; silver: number; bronze: number; pace: number } | null {
  const { DUST_MEDALS, DUST_LINE, DUST_PACE } = stage.endsWith('-back') ? back : there;
  const track = DUST_MEDALS[stage], at = Object.keys(DUST_MEDALS).indexOf(stage); if (!track) return null;
  const longer = (all: typeof DUST_PACE) => { const set = all[real ? 'on' : 'off']; return 1 + (set[id]?.[at] ?? Math.max(0, ...(Object.keys(set) as CarId[]).filter(q => classOf(q) === classOf(id)).map(q => set[q]![at]!)) + 60) / 1000; }, k = longer(DUST_PACE);
  return { gold: track[0] * longer(DUST_LINE), silver: track[1] * k, bronze: track[2] * k, pace: track[3] * k };
}
/** the best medals of one class, stage by stage */
export type Marks = readonly Grade[];
export const all = (marks: Marks, least: Grade): boolean => marks.length === DUST.length && marks.every(g => g >= least);

// ------------------------------------------------------------------------------------------------ the others

/** seven who are always there, quickest first; the first is the one to beat */
export const OTHERS: Record<DustClass, readonly string[]> = {
  car: ['Gran Torque', 'Sid Ways', 'Lotta Speed', 'Hans Brake', 'Mudwina', 'Axel Grease', 'Dusty Road'],
  bike: ['Hugo First', 'Penny Farthing', 'Rhoda Bike', 'Phil Tank', 'Wanda Off', 'Stan Upright', 'Sandy Boots'],
  truck: ['Max Load', 'Lorry Ann', 'Otto Haul', 'Tilly Tipper', 'Earl E. Stop', 'Hattie Heavy', 'Walter Wide'],
};
/** What can go wrong for them, by stage. Short, and nobody is ever hurt */
const MISHAPS: readonly (readonly string[])[] = [
  ['waved too long', 'drove into the pond', 'lost a hat'], ['stopped to build a snowman', 'took the wrong bend', 'met a cow'], ['got lost in the harbour', 'had no lights', 'drove onto the wrong ship'], ['got stuck in the river', 'has a flat tyre', 'took the stony way'],
  ['is stuck in the sand', 'jumped too far', 'ran out of petrol'], ['drove in a circle', 'fell asleep', 'has a flat tyre'], ['could not see a thing', 'stopped for a cup of tea', 'has sand in the engine'], ['met a donkey', 'got stuck in an alley', 'stopped for an orange'],
];
export interface Mishap { who: number; what: string; cost: number }
/** at most one of them has bad luck on a stage; the same one for everybody who is on journey number `no` */
export function mishap(no: number, stage: number): Mishap | null {
  const luck = hash01(no * 53 + stage, 771); if (luck > 0.62) return null; const who = Math.floor(hash01(no * 53 + stage, 90) * 7), list = MISHAPS[stage]!; return { who, what: list[Math.floor(hash01(no * 53 + stage, 17) * list.length)]!, cost: Math.round(20 + 50 * hash01(no * 53 + stage, 5)) };
}
/** What a time is measured against: gold, and the pace of the computer on the track */
export interface Mark { gold: number; pace: number }
/**
 * How the seven drive: the first a little slower than gold, so that a good drive wins, but not by minutes; the third as somebody who has all the help there is and keeps to the track, so that this is enough for the box; the rest behind.
 * `share`: from gold to the computer's pace; `more`: and so much slower than that. RELAX: how much they let up each time somebody has been all the way without a trophy
 */
const DRIVES: readonly (readonly [share: number, more: number])[] = [[0, 0.04], [0.25, 0.04], [1, 0.10], [1, 0.17], [1, 0.26], [1, 0.37], [1, 0.50]], RELAX = 0.07;
export function otherTime(no: number, ease: number, who: number, stage: number, { gold, pace }: Mark): number {
  const luck = hash01(no * 31 + who, stage * 7 + 3) - 0.5, bad = mishap(no, stage), [share, more] = DRIVES[who]!; return (gold + (pace - gold) * share) * (1 + more + RELAX * ease + 0.06 * luck) + (bad?.who === who ? bad.cost : 0);
}
/** On these stages one meets one of them, from any class: they have started a little earlier, and drive the same road. Not where it is too narrow for two, and not on the salt, where somebody else comes past */
const MEET: Readonly<Record<number, number>> = { 1: 120, 3: 190, 4: 220, 6: 90 };
const BIKES: readonly CarId[] = ['conker', 'billycan', 'mousetrap'], COLOURS: readonly [string, string, string][] = [['#c23b2a', '#f1efe6', '#23242a'], ['#2f6fb0', '#f2b51d', '#f1efe6'], ['#3f8a4a', '#23242a', '#f1efe6'], ['#f2b51d', '#23242a', '#c23b2a'], ['#e9e4d6', '#c23b2a', '#1c2f66'], ['#7a3f8f', '#f1efe6', '#f2b51d'], ['#d9702a', '#1c2f66', '#f1efe6']];
export function companion(no: number, stage: number): Foe | null {
  const ahead = MEET[stage]; if (!ahead) return null; const luck = (k: number) => hash01(no * 41 + stage, k), trucks = ordinary(), kinds: DustClass[] = ['car', 'car', 'bike', ...(trucks.length ? ['truck' as const] : [])], c = kinds[Math.floor(luck(1) * kinds.length)]!; let who = Math.floor(luck(2) * 7); if (mishap(no, stage)?.who === who) who = (who + 1) % 7; // that one is stuck somewhere
  const name = OTHERS[c][who]!; if (c === 'car') { const foe = foeOf(name)!; return { ...foe, ahead }; }
  const list = c === 'bike' ? BIKES.filter(goes) : trucks, colours = COLOURS[(who + (c === 'bike' ? 0 : 3)) % 7]!; return { name, car: list[who % list.length]!, livery: { primary: colours[0], secondary: colours[1], accent: colours[2], number: 11 + who * 13 + (c === 'bike' ? 100 : 200), wrap: 'none' }, metal: 0, horn: 'own', cheek: 0.3 + 0.1 * (who % 4), ahead };
}
export interface DustRow { name: string; /** number among the others; -1: you */ who: number; time: number }
/** Who is where after these stages, quickest first. Everybody drives a machine like yours: `marks` are its times for gold and the computer's, stage by stage */
export function standings(c: DustClass, no: number, ease: number, times: readonly number[], marks: readonly Mark[]): DustRow[] {
  const rows: DustRow[] = OTHERS[c].map((name, who) => ({ name, who, time: times.reduce((sum, _, i) => sum + otherTime(no, ease, who, i, marks[i]!), 0) })); rows.push({ name: 'YOU', who: -1, time: times.reduce((a, b) => a + b, 0) });
  return rows.sort((a, b) => a.time - b.time || a.who - b.who);
}
export const placeOf = (rows: readonly DustRow[]): number => 1 + rows.findIndex(r => r.who < 0);
/** how far the others let up for the next journey: enough for the same drive to come two places further up, so that nobody is ever stuck */
export function letUp(c: DustClass, no: number, ease: number, times: readonly number[], marks: readonly Mark[]): number {
  const place = placeOf(standings(c, no, ease, times, marks)); if (place <= 3) return ease; const goal = Math.max(3, place - 2); let next = ease + 1; while (next < 400 && placeOf(standings(c, no, next, times, marks)) > goal) next += 0.5; return next;
}

/** coins for the first trophy of each colour in a class, on top of what a medal is worth */
export const TROPHY_PAY: readonly number[] = [0, 10, 15, 25];

/** what a stage of the journey has brought, for the page after it */
export interface DustResults {
  /** its number, from 1 */ stage: number; class: DustClass;
  /** the medal of this drive, and the best of the class */ medal: Grade; best: Grade; medals: { gold: number; silver: number; bronze: number };
  /** quicker than the time that counted before */ better: boolean;
  rows: DustRow[]; place: number; mishap: string | null;
  /** that was the last one: the trophy of this journey (0: no place among the first three) */ over: Grade | null;
  /** for the first time in this class */ sticker: boolean;
  /** the class of trucks has just been opened */ trucks: boolean;
  /** the roads have just been added to those of the rallies */ roads: boolean;
  next: StageSpec | null;
}
