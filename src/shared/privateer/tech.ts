/** Driving help as cars really have it: which car came with what, what can be fitted later, and how far each can be adjusted. It ends in the eight aids of src/contracts.ts. */
import type { AidId, AidStep, Aids } from '../../contracts.ts';
import { lineOf, type PrivateCar } from './cars.ts';

export const SYSTEMS = ['abs', 'ebd', 'tc', 'esc', 'vector', 'steer', 'aeb', 'lane'] as const;
export type SystemId = (typeof SYSTEMS)[number];

export interface System {
  name: string; short: string;
  /** which of the game's helps it is; the force distributor only makes the ABS one step better */ aid: AidId;
  /** the first cars with it, anywhere */ born: number;
  /** when a small, a good and a dear car had it as a matter of course */ since: readonly [number, number, number];
  /** pounds to have it fitted, and what it cannot work without */ price: number; needs?: readonly SystemId[];
  /** the most it can be turned up to */ most: 2 | 3;
  /** two sentences: what it does, since when */ line: string;
}
const NEVER = 9999;
export const SYSTEM: Record<SystemId, System> = {
  abs: { name: 'Anti-lock brakes', short: 'ABS', aid: 'brakes', born: 1978, since: [2003, 1993, 1987], price: 850, most: 3,
    line: 'It lets go of a wheel that is about to lock, many times a second, so the car can still be steered while braking hard. The first cars had it in 1978, every new one in Europe since 2004.' },
  ebd: { name: 'Brake-force distribution', short: 'EBD', aid: 'brakes', born: 1994, since: [2005, 1999, 1997], price: 260, needs: ['abs'], most: 3,
    line: 'It shares the braking between front and back as the weight moves, and lets the ABS wait a little longer. It came in the middle of the nineties and has hardly been mentioned since.' },
  tc: { name: 'Traction control', short: 'TC', aid: 'spin', born: 1985, since: [2009, 1999, 1996], price: 620, needs: ['abs'], most: 3,
    line: 'When a driven wheel spins, it is sent a little less power until it grips. Known since the middle of the eighties, and argued about ever since.' },
  esc: { name: 'Stability control', short: 'ESC', aid: 'slides', born: 1995, since: [2012, 2004, 1998], price: 1450, needs: ['abs', 'tc'], most: 3,
    line: 'It brakes single wheels to hold the tail when the car begins to turn round. In cars since 1995, and in every new one in Europe since 2014.' },
  vector: { name: 'Active differential', short: 'Torque vectoring', aid: 'turning', born: 1996, since: [NEVER, 2016, 2005], price: 3800, most: 3,
    line: 'It sends more drive to the outer wheels, so the car turns in instead of pushing straight on. A few rally-bred saloons had it from 1996.' },
  steer: { name: 'Active steering', short: 'Active steering', aid: 'counter', born: 2003, since: [NEVER, 2019, 2004], price: 2200, most: 3,
    line: 'It turns the front wheels a little further than the driver does, into a slide for example. Since 2003, mostly in cars that cost as much as a small house.' },
  aeb: { name: 'Emergency braking', short: 'AEB', aid: 'bends', born: 2003, since: [2021, 2016, 2011], price: 1100, needs: ['abs'], most: 2,
    line: 'It brakes by itself when the car arrives far too fast. Since 2003, and in every new car in Europe since 2024.' },
  lane: { name: 'Lane assistant', short: 'Lane assist', aid: 'lane', born: 2001, since: [2021, 2016, 2009], price: 700, most: 2,
    line: 'A camera watches the edge of the road and lends a hand at the wheel. Since 2001; it has never seen a forest track before.' },
};

/** what the tech rules want to know about a car: src/shared/privateer/motor.ts has the whole of it */
export interface Wired { kit?: import('./specials.ts').Kit; id: PrivateCar; year: number; fitted: readonly SystemId[]; set: Partial<Record<SystemId, AidStep>> }

export const standard = (id: PrivateCar, year: number): SystemId[] => { const { grade, also, unassisted } = lineOf(id); if (unassisted) return []; return SYSTEMS.filter(s => year >= SYSTEM[s].since[grade] || also?.includes(s)); };
export const has = (m: Wired, s: SystemId): boolean => m.fitted.includes(s) || standard(m.id, m.year).includes(s);
export const missing = (m: Wired, s: SystemId): SystemId[] => (SYSTEM[s].needs ?? []).filter(n => !has(m, n));

/** The strengths it can be set to. For its first twenty years a system was either on or off; later ones, and those that are fitted for rallying, have a knob */
export function range(m: Wired, s: SystemId): AidStep[] {
  if (!has(m, s)) return [0]; const { born, most } = SYSTEM[s];
  return m.fitted.includes(s) || m.year - born >= 20 ? ([0, 1, 2, 3] as AidStep[]).slice(0, most + 1) : [0, 2];
}
export const setting = (m: Wired, s: SystemId): AidStep => { const all = range(m, s), now = m.set[s]; return now !== undefined && all.includes(now) ? now : all.includes(2) ? 2 : 0; };

/** what the car does for its driver: nothing but what it has, whatever the options say */
export function aidsFor(m: Wired): Aids {
  const aids: Aids = { brakes: 0, spin: 0, slides: 0, counter: 0, turning: 0, bends: 0, lane: 0, jumps: 0 };
  for (const s of SYSTEMS) if (s !== 'ebd') aids[SYSTEM[s].aid] = setting(m, s);
  if (aids.brakes && setting(m, 'ebd')) aids.brakes = Math.min(4, aids.brakes + 1) as AidStep;
  return aids;
}
/** nothing helps: the car has none of it, or it is switched off */
export const purist = (m: Wired): boolean => !m.kit?.launch && !m.kit?.flat && SYSTEMS.every(s => !setting(m, s));
export const STRENGTH = ['Off', 'Light', 'Medium', 'Strong'] as const;
