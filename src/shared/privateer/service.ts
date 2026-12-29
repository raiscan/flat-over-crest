/** The service park: so many minutes, a trolley of tools, and never enough of either. What is not mended here is still broken on the next road. */
import { TYRES, type Fit } from '../../contracts.ts';
import { FAULT, FAULTS, TROUBLE, repairMinutes, type FaultId } from './faults.ts';
import { called, cost, ill, type Motor } from './motor.ts';

export type Job = { kind: 'mend' | 'bodge'; fault: FaultId } | { kind: 'tyres'; tyre: Fit['tyres'] } | { kind: 'tea' };
export interface Task { job: Job; name: string; line: string; minutes: number; price: number }

/** every minute late out of the park costs this many seconds */
export const LATE = 10, MOST_LATE = 15;
export const penalty = (spent: number, minutes: number): number => Math.max(0, spent - minutes) * LATE;
export const sameJob = (a: Job, b: Job): boolean => JSON.stringify(a) === JSON.stringify(b);

export const RACK: Record<Fit['tyres'], string> = { team: 'All-round tyres', gravel: 'Gravel tyres', road: 'Tarmac tyres', snow: 'Studded tyres' };
/** everything two hands could do to this car now, the worst first */
export function tasks(m: Motor): Task[] {
  const out: Task[] = [], bad = FAULTS.filter(f => f === 'tyres' ? ill(m, f) > 0 : ill(m, f) >= 0.15 && (m.known.includes(f) || ill(m, f) < TROUBLE)).sort((a, b) => ill(m, b) - ill(m, a));
  for (const fault of bad) {
    const { feel, bodge } = FAULT[fault], sev = ill(m, fault);
    out.push({ job: { kind: 'mend', fault }, name: called(m, fault), line: feel, minutes: repairMinutes(fault, sev), price: cost(m, fault) });
    if (bodge && sev >= TROUBLE) out.push({ job: { kind: 'bodge', fault }, name: bodge.how, line: `It leaves ${bodge.leaves < 0.35 ? 'about a third' : bodge.leaves < 0.45 ? 'less than half' : bodge.leaves < 0.55 ? 'half' : 'more than half'} of the trouble.`, minutes: bodge.minutes, price: bodge.price });
  }
  if ((m.parts.tyres ?? 0) > 1) for (const tyre of [...TYRES, 'team'] as const) if (tyre !== m.fit.tyres) out.push({ job: { kind: 'tyres', tyre }, name: RACK[tyre], line: 'Four wheels off, four wheels on.', minutes: 4, price: 0 });
  out.push({ job: { kind: 'tea' }, name: 'A cup of tea', line: 'Mends nothing. Never has.', minutes: 2, price: 0 });
  return out;
}
/** does it. Money and minutes are somebody else's business */
export function work(m: Motor, job: Job): void {
  if (job.kind === 'tyres') m.fit.tyres = job.tyre;
  else if (job.kind === 'mend') { delete m.ills[job.fault]; m.known = m.known.filter(f => f !== job.fault); }
  else if (job.kind === 'bodge') m.ills[job.fault] = Math.round(ill(m, job.fault) * (FAULT[job.fault].bodge?.leaves ?? 1) * 100) / 100;
}
