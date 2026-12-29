/** The service park: so many minutes, a trolley of tools, and never enough of either. What is not mended here is still broken on the next road. */
import { TYRES, type Fit } from '../../contracts.ts';
import { FAULT, FAULTS, TROUBLE, repairMinutes, type FaultId } from './faults.ts';
import { DIALS, adjustable, type Dial, type Setting } from './specials.ts';
import { called, cost, ill, type Motor } from './motor.ts';

type Knob = Dial | 'springs' | 'gears';
type Change = { kind: 'tyres'; tyre: Fit['tyres'] } | { kind: 'adjust'; key: Knob; value: -1 | 0 | 1 } | { kind: 'page'; page: 'A' | 'B' };
export type Job = { kind: 'mend' | 'bodge'; fault: FaultId } | Change | { kind: 'tea' };
export interface Task { job: Job; name: string; line: string; minutes: number; price: number }

/** every minute late out of the park costs this many seconds */
export const LATE = 10, MOST_LATE = 15;
export const penalty = (spent: number, minutes: number): number => Math.max(0, spent - minutes) * LATE;
export function sameJob(a: Job, b: Job): boolean {
  switch (a.kind) {
    case 'adjust': return b.kind === a.kind && a.key === b.key && a.value === b.value;
    case 'page': return b.kind === a.kind && a.page === b.page;
    case 'tyres': return b.kind === a.kind && a.tyre === b.tyre;
    case 'tea': return b.kind === a.kind;
    default: return b.kind === a.kind && a.fault === b.fault;
  }
}

export const RACK: Record<Fit['tyres'], string> = { team: 'All-round tyres', gravel: 'Gravel tyres', road: 'Tarmac tyres', snow: 'Studded tyres' };
export const SPRINGS = ['Soft', 'In between', 'Stiff'] as const, GEARS = ['Short', 'In between', 'Long'] as const;
const minutes: Record<Knob, number> = { springs: 5, gears: 8, steps: 1, split: 1, boost: 1, map: 1, damping: 2, bars: 4, height: 5, bias: 1, wing: 3 };
const keys = Object.keys(minutes) as Knob[];
const available = (m: Motor, k: Knob) => k === 'gears' ? !!m.parts.gearbox : k === 'springs' ? (m.parts.suspension ?? 0) > 1 : adjustable(m,k);
const value = (s: Setting, k: Knob) => k === 'springs' || k === 'gears' ? s.fit[k] : s.knobs[k] ?? 0;
const put = (s: Setting, k: Knob, n: -1 | 0 | 1) => {
  if (k === 'gears' || k === 'springs') s.fit[k] = n;
  else if (n) s.knobs[k] = n; else delete s.knobs[k];
};
export const asIs = (m: Motor): Setting => ({ fit: { ...m.fit }, knobs: { ...m.knobs } });
function after(m: Motor, job: Change): Setting {
  const s = asIs(m);
  if (job.kind === 'tyres') s.fit.tyres = job.tyre;
  else if (job.kind === 'adjust') put(s,job.key,job.value);
  else {
    const page = m.notes![job.page]!;
    if ((m.parts.tyres ?? 0) > 1) s.fit.tyres = page.fit.tyres;
    for (const k of keys) if (available(m,k)) put(s,k,value(page,k));
  }
  return s;
}
/** Count each job once, however many times somebody changes their mind. */
export type Arrival = Setting & { fresh?: true };
export function setupMinutes(a: Arrival, b: Setting): number {
  let n = a.fresh || a.fit.tyres === b.fit.tyres ? 0 : FAULT.tyres.minutes;
  for (const k of keys) if (value(a,k) !== value(b,k)) n += minutes[k];
  return n;
}
/** everything two hands could do to this car now, the worst first */
export function tasks(m: Motor, arrival?: Arrival): Task[] {
  const out: Task[] = [], bad = FAULTS.filter(f => f === 'tyres' ? ill(m, f) > 0 : ill(m, f) >= 0.15 && (m.known.includes(f) || ill(m, f) < TROUBLE)).sort((a, b) => ill(m, b) - ill(m, a));
  for (const fault of bad) {
    const { feel, bodge } = FAULT[fault], sev = ill(m, fault);
    out.push({ job: { kind: 'mend', fault }, name: called(m, fault), line: feel, minutes: fault === 'tyres' && arrival && arrival.fit.tyres !== m.fit.tyres ? 0 : repairMinutes(fault, sev), price: cost(m, fault) });
    if (bodge && sev >= TROUBLE) out.push({ job: { kind: 'bodge', fault }, name: bodge.how, line: `It leaves ${bodge.leaves < 0.35 ? 'about a third' : bodge.leaves < 0.45 ? 'less than half' : bodge.leaves < 0.55 ? 'half' : 'more than half'} of the trouble.`, minutes: bodge.minutes, price: bodge.price });
  }
  const now = asIs(m), start = arrival ?? now, spent = setupMinutes(start,now);
  const offer = (job: Change, name: string) => {
    const then = after(m,job);
    if (setupMinutes(now,then)) out.push({ job, name, line: '', minutes: setupMinutes(start,then)-spent, price: 0 });
  };
  if ((m.parts.tyres ?? 0) > 1) for (const tyre of [...TYRES,'team'] as const) offer({ kind:'tyres', tyre }, RACK[tyre].replace(' tyres',''));
  for (const key of keys) if (available(m,key)) for (const value of [-1,0,1] as const)
    offer({ kind:'adjust', key, value }, key === 'springs' ? SPRINGS[value+1] : key === 'gears' ? GEARS[value+1] : DIALS[key][value+2]);
  for (const page of ['A','B'] as const) if (m.notes?.[page]) offer({ kind:'page', page }, 'Use '+page);
  out.push({ job: { kind: 'tea' }, name: 'A cup of tea', line: 'Mends nothing. Never has.', minutes: 2, price: 0 });
  return out;
}
/** does it. Money and minutes are somebody else's business */
export function work(m: Motor, job: Job): void {
  if (job.kind === 'tyres' || job.kind === 'adjust' || job.kind === 'page') {
    const s = after(m,job); m.fit = s.fit;
    if (Object.keys(s.knobs).length) m.knobs = s.knobs; else delete m.knobs;
  }
  else if (job.kind === 'mend') { delete m.ills[job.fault]; m.known = m.known.filter(f => f !== job.fault); }
  else if (job.kind === 'bodge') m.ills[job.fault] = Math.round(ill(m, job.fault) * (FAULT[job.fault].bodge?.leaves ?? 1) * 100) / 100;
}
