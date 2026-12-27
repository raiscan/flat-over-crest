/** A car somebody owns: what it is, what is wrong with it, what has been bolted on, and what it is worth. */
import { CAR_SPEC, type AidStep, type Fit, type Paint, type WrapId } from '../../contracts.ts';
import { lineOf, type PrivateCar } from './cars.ts';
import { FAULT, FAULTS, TROUBLE, allRepairs, repairPrice, type FaultId, type Ills } from './faults.ts';
import { GAINS } from './gains.ts';
import { GROUPS, allParts, cures, type GroupId, type Parts } from './parts.ts';
import { extraWorth, type Extras } from './specials.ts';
import type { SystemId } from './tech.ts';

export interface Motor extends Extras {
  id: PrivateCar; year: number; miles: number; paint: Paint; /** stickers, once it has been to the paint shop */ wrap?: WrapId;
  /** Metres beyond the last whole mile, and working seconds since the hour clock was fitted. */
  partMile?: number; running?: number;
  /** what was paid for it */ paid: number; /** and in which week; missing: long ago */ since?: number; /** last week under cover, when bought at the works */ guarantee?: number;
  /** Price printed in the paper plus the net workshop bills. Absent on older cars and dealer purchases. */
  outlay?: number;
  ills: Ills;
  /** the faults its owner knows about */ known: FaultId[];
  /** the side it pulls to when the steering is bent: -1 left, 1 right */ side: -1 | 1;
  /** one door comes from another car. Costs nothing but looks */ door?: true;
  parts: Parts; /** what has come off for them: which fault, for which step, and how bad it was. It lies in the shed, and goes back on when the part comes off */ old?: [FaultId | 'door', number, number][];
  /** systems it did not leave the works with */ fitted: SystemId[];
  /** how strong each system is set; what is not in here is as the works set it */ set: Partial<Record<SystemId, AidStep>>;
  /** tyres, springs and gears as the driver likes them, as far as the parts allow it */ fit: Fit;
}
export const MILE = 1609.344;
export const travelled = (m: Motor) => m.miles * MILE + (m.partMile ?? 0);
/** Keep the original whole miles for prices, callers and old log books. Never round a short drive away. */
export function recordDrive(m: Motor, metres: number, seconds = 0): void {
  const distance = (m.partMile ?? 0) + metres, whole = Math.floor(distance / MILE);
  m.miles += whole; m.partMile = distance - whole * MILE;
  if (m.id === 'bull') m.running = (m.running ?? 0) + seconds;
}
/** The ledger has room for all the figures, even if the car has only five. */
export function mileage(m: Motor, units: 'mph' | 'kmh' = 'mph'): string {
  const miles = units === 'mph', n = Math.floor(travelled(m) * 10 / (miles ? MILE : 1000) + 1e-7) / 10;
  return n.toLocaleString('en-GB') + (miles ? n === 1 ? ' mile' : ' miles' : ' km');
}

export const newFit = (): Fit => ({ tyres: 'team', springs: 0, gears: 0, engine: 0 });

/** the year it is */
export const NOW = 2026;
/** how many miles a car of that age usually has */
export const usual = (year: number): number => Math.min(130000, 9000 + (NOW - year) * 4200);

/** The set-up that is really on the car: springs with knobs, gears one can choose and a rack of tyres have to be bought first */
export const fitOf = ({ parts, fit }: Pick<Motor, 'parts' | 'fit'>): Fit => ({
  tyres: (parts.tyres ?? 0) > 1 ? fit.tyres : (parts.tyres ?? 0) > 0 ? 'gravel' : 'team', springs: (parts.suspension ?? 0) > 1 ? fit.springs : 0, gears: (parts.gearbox ?? 0) > 0 ? fit.gears : 0, engine: 0,
});

const tidy = (x: number) => (x < 1000 ? Math.round(x / 5) * 5 : x < 10000 ? Math.round(x / 50) * 50 : Math.round(x / 250) * 250);
/** what the metal is worth when nobody wants the car */
export const scrap = (id: PrivateCar): number => tidy(35 + lineOf(id).kg * 0.03);
/** pounds, to somebody who has looked at it properly */
export function worth(m: Motor): number {
  const { price } = lineOf(m.id), tired = Math.min(1.25, Math.max(0.55, 1.3 - 0.35 * m.miles / usual(m.year))), whole = price * tired * (m.door ? 0.92 : 1) + allParts(m.id, m.parts) * 0.9 + extraWorth(m.id, m.kit);
  // what is broken takes off nearly its price from a good car, and never the whole of a poor one
  return Math.max(scrap(m.id), tidy(whole * Math.exp(-1.05 * allRepairs(m.id, m.ills) / whole)));
}

export const ill = (m: Pick<Motor, 'ills'>, f: FaultId): number => m.ills[f] ?? 0;
export const troubles = (m: Pick<Motor, 'ills'>): FaultId[] => FAULTS.filter(f => ill(m, f) >= TROUBLE).sort((a, b) => ill(m, b) - ill(m, a));
/** what can be read on the job card: every fault its owner knows of, and plain wear */
export const card = (m: Motor): FaultId[] => FAULTS.filter(f => ill(m, f) >= 0.08 && (ill(m, f) < TROUBLE || m.known.includes(f))).sort((a, b) => ill(m, b) - ill(m, a));
/** something is wrong that nobody has found yet */
export const secret = (m: Motor): FaultId[] => troubles(m).filter(f => !m.known.includes(f));
export const learn = (m: Motor, ...found: FaultId[]): void => { for (const f of found) if (!m.known.includes(f)) m.known.push(f); };
/** what the driver has noticed on the way: everything that can be felt */
export const felt = (m: Motor): FaultId[] => secret(m).filter(f => !FAULT[f].quiet);
export function mend(m: Motor, f: FaultId): void { delete m.ills[f]; m.known = m.known.filter(k => k !== f); }
export const cost = (m: Motor, f: FaultId): number => repairPrice(m.id, f, ill(m, f));
/** what it is called on the job card: a fault by its own name, and wear by the name of what is wearing */
export const called = (m: Motor, f: FaultId): string => (ill(m, f) >= TROUBLE ? FAULT[f].name : FAULT[f].thing);
/** the same car with the next step of this group on it, and without what that has replaced */
export function withPart(m: Motor, g: GroupId): Motor {
  const step = (m.parts[g] ?? 0) + 1, gone = cures(g, step), ills = { ...m.ills }, { door, ...rest } = m, panels = g === 'body' && step === 2, old = [...m.old ?? []];
  for (const f of gone) { if (ills[f]) old.push([f, step, ills[f]]); delete ills[f]; } if (door && panels) old.push(['door', step, 1]);
  return { ...rest, ...(door && !panels && { door }), ...(old.length && { old }), parts: { ...m.parts, [g]: step }, ills, known: m.known.filter(f => !gone.includes(f)) };
}
/** and without its last step. What had come off for it is as worn as it was: otherwise a second-hand part, sold on the same day, would be a repair at a tenth of its price */
export function withoutPart(m: Motor, g: GroupId): Motor {
  const step = m.parts[g] ?? 0, gone: readonly string[] = cures(g, step), mine = ([f, s]: [string, number, number]) => s === step && (f === 'door' ? g === 'body' : gone.includes(f)), parts = { ...m.parts }, ills = { ...m.ills }, known = [...m.known], { old: all = [], ...rest } = m, old = all.filter(o => !mine(o));
  if (step > 1) parts[g] = step - 1; else delete parts[g]; const out: Motor = { ...rest, ...(old.length && { old }), parts, ills, known };
  for (const [f, , worn] of all.filter(mine)) if (f === 'door') out.door = true; else { ills[f] = Math.max(ills[f] ?? 0, worn); if (ills[f] >= TROUBLE && !known.includes(f)) known.push(f); }
  return out;
}

/** gravel, tarmac, snow */
export const GROUNDS = ['gravel', 'tarmac', 'snow'] as const;
/** seconds that a mile of each takes, in the hands of our best driver, with these parts and nothing broken */
export const mile = (id: PrivateCar, parts: Parts): number[] => { const g = GAINS[id]; return g ? g.mile.map((t, i) => GROUPS.reduce((x, p) => (g.by[p] ?? []).slice(0, parts[p] ?? 0).reduce((y, step) => y * (1 - step[i]! / 1000), x), t)) : [0, 0, 0]; };
/** what the next step in this group takes off a mile: seconds, more is better. Nothing for what cannot be seen on the clock */
export function gain(id: PrivateCar, parts: Parts, p: GroupId): number[] | null { const n = parts[p] ?? 0; if (!GAINS[id]?.by[p]?.[n]) return null; const a = mile(id, parts), b = mile(id, { ...parts, [p]: n + 1 }); return a.map((t, i) => t - b[i]!); }

export const nameOf = (id: PrivateCar): string => `${CAR_SPEC[id].maker} ${CAR_SPEC[id].name}`;
/** the steering knows a side */
export const feelOf = (m: Pick<Motor, 'side'>, f: FaultId): string => (f === 'steering' ? `It pulls to the ${m.side < 0 ? 'left' : 'right'}.` : FAULT[f].feel);
