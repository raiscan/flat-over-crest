/** What is on: the sprint of the week, the ice-cream round, tests and rallies; and the bank statement. */
import type { Test } from '../../shared/career.ts';
import { CLASSES, CONES, EXAM, NEED, PURIST, SIGNATURES, calm, checks, classOf, levelFor, needOf, passMark, wage, type Class } from '../../shared/privateer/events.ts';
import { mile, type Motor } from '../../shared/privateer/motor.ts';
import { purist } from '../../shared/privateer/tech.ts';
import type { Kind } from '../../game/privateer.ts';
import type { StageSpec } from '../../contracts.ts';
import type { PromptDef } from '../core.ts';
import { add, clear, h, type Child } from '../dom.ts';
import { distance, placeWord, speedValue, stageTime } from '../format.ts';
import { icon } from '../glyphs.ts';
import type { NavInput } from '../types.ts';
import { Split, finished, many, pounds, roadLine, say, signed, star, tick, title, type Page, type Press, type Row, type Shell } from './kit.ts';

export const WHY = { busy: 'One thing at a time', closed: 'Not open yet', licence: 'Needs all four tests', car: 'Needs a car', only: 'Not this kind of car', scrutineer: 'Not with this car', money: 'Not enough money' } as const;
/** what the scrutineer lets through and what not, and what he says about the first thing that is missing */
export function scrutineer(cls: Class, m: Motor | null | undefined): Child[] {
  if (!m || !cls.needs.length) return [say('No scrutineer. They look at the car, and then at the sky.', 'dim')]; const all = checks(cls, m), first = all.find(c => !c.ok && !c.unsure);
  return [h('ul', 'pv-checks', ...all.map(c => { const seen = c.id === 'sills' || c.id === 'exhaust', ok = c.ok || c.unsure; return h('li', ok ? '' : 'no', tick(ok), needOf(c.id, m.id).name, seen && ok && c.id === 'sills' ? h('small', '', 'as far as you know') : null); })), first ? h('p', 'quote', `\u201c${needOf(first.id, m.id).no}\u201d`) : null];
}
/** and the way from his "no" to where it can be put right */
export function remedy(sh: Shell, cls: Class): Press {
  const { part, fault } = NEED[checks(cls, sh.book.motor!).find(c => !c.ok && !c.unsure)!.id]; return part ? { label: 'Not with this car. To the parts', act: () => sh.go('parts', part) } : { label: 'Not with this car. To the job card', act: () => sh.go('garage', fault) };
}
/** what a test asks for */
export function wants(cls: Class, t: Test, units: 'mph' | 'kmh', fine = false): string {
  const mark = passMark(cls, t, fine); switch (t.goal) {
    case 'bumps': return mark ? `At most ${many(mark, 'bump')}` : 'Without a single bump'; case 'flicks': return `At least ${many(mark, 'flick')}`; case 'jump': return `${Math.ceil(mark)} metres through the air`;
    case 'speed': return `${speedValue(mark, units)} ${units === 'mph' ? 'mph' : 'km/h'} at some point`; case 'stop': return `Standing still between the flags after ${mark.toFixed(1)} s`; default: return `${mark.toFixed(1)} s or quicker`;
  }
}

export class EventsPage extends Split {
  /** the half-minute tests and Mr Frost's van set off at once; everything else comes by the start line, where the car can still be looked at */
  private go(kind: Kind, id: string): void { const { sh } = this; if (kind === 'rally' || kind === 'sprint') sh.line(kind, id); else if (sh.book.enter(kind, id)) { sh.changed(); sh.ctx.host.privateer.drive(); } }
  private press(kind: Kind, id: string, label: string): Press[] { const { book } = this.sh, why = book.bar(kind, id); return [why === 'scrutineer' ? remedy(this.sh, kind === 'sprint' ? book.sprint.cls : classOf(id)) : why ? { label: why === 'money' ? `${pounds(book.fee(kind, id) - book.money)} short` : WHY[why], off: true, act: () => {} } : { label, act: () => this.go(kind, id) }]; }
  private roads(list: readonly StageSpec[]): Child { const { units } = this.sh.ctx.settings(); const { marks } = this.sh.book; return h('ol', 'pv-roads', ...list.map(r => h('li', '', h('b', '', r.name), h('span', '', roadLine(r, units)), marks[r.id] ? h('i', '', stageTime(marks[r.id]!.time)) : null))); }
  /** on the bench: this car, and what the class is reckoned with */
  private beside(cls: Class): Child {
    const { sh } = this, m = sh.book.motor; if (!m) return null; const s = (x: number) => (Number.isFinite(x) ? `${x.toFixed(1)} s` : 'never'), miles = sh.ctx.settings().units === 'mph', get = (x: typeof m) => { const b = sh.ctx.host.privateer.bench(x); return [miles ? b.sixty.sprint : b.sprint, mile(x.id, x.parts)[0]!]; }, mine = get(m), usual = get({ ...m, ...cls.ref });
    return h('div', 'pv-beside', h('span', '', ''), h('small', '', 'Your car'), h('small', '', `Usual in ${cls.name}`), ...[miles ? '0 to 60 mph, gravel' : '0 to 100 km/h, gravel', 'A mile of gravel, in good order'].flatMap((name, i) => [h('span', '', name), h('b', mine[i]! > usual[i]! * [1.06, 1.01][i]! ? 'worse' : mine[i]! < usual[i]! * [0.97, 0.995][i]! ? 'better' : '', s(mine[i]!)), h('b', '', s(usual[i]!))]));
  }
  private prizes(list: readonly number[]): Child { return h('div', 'pv-prizes', ...list.map((p, i) => h('span', '', h('small', '', placeWord(i + 1)), pounds(p)))); }
  /** the scrutineer first, when there is something he will not let through: under the prizes nobody would find it */
  private terms(cls: Class, rest: Child[]): Child[] { const m = this.sh.book.motor, look = scrutineer(cls, m); return m && checks(cls, m).some(c => !c.ok && !c.unsure) ? [...look, ...rest] : [...rest, ...look]; }
  protected lines(): Row[] {
    const { sh, sh: { book, ctx } } = this, units = ctx.settings().units, w = book.sprint, open = book.open, extra = book.motor && purist(book.motor) ? say(`Nothing on this car helps: ${Math.round(PURIST * 100)}% more prize money.`, 'dim') : null;
    const rows: Row[] = []; if (book.event) rows.push({ id: 'on', cls: 'big', k: book.nameOf(book.event), note: 'Under way', card: () => ({ body: [title(book.nameOf(book.event!), 'Under way'), say('The others are waiting, and drinking your tea.')], buttons: [{ label: 'Go on', act: () => sh.go('service') }] }) });
    const klass = (cls: Class, i: number): Row[] => {
      const level = levelFor(cls), n = level.tests.filter(t => book.has(t.id)).length, best = book.best[cls.id], signed = book.signatures(cls);
      return [{ head: `${cls.name} class`, right: n < 4 ? `Licence: ${n} of 4` : i + 1 < CLASSES.length && signed < SIGNATURES ? `Finished: ${signed} of ${SIGNATURES}` : 'Licensed' },
        ...level.tests.map((t): Row => { const got = book.has(t.id), fine = book.shines(t.id); return { id: t.id, k: EXAM[t.id]![0], note: fine ? 'Passed with distinction' : got ? 'Passed' : 'Licence test', v: got ? h('span', fine ? 'pv-star' : 'pv-tick', fine ? star() : icon('check')) : pounds(cls.test), cls: got ? 'mild' : '',
          card: () => ({ body: [title(EXAM[t.id]![0], `${cls.name} licence test`), h('p', 'quote', `\u201c${EXAM[t.id]![1]}\u201d`), h('p', 'want', wants(cls, t, units)), h('p', 'fine', star(), `${wants(cls, t, units, true)}: with distinction`), this.roads([t.road]), book.honoured(cls) ? null : say(`All four with distinction: a name on the board of honour, and ${pounds(cls.honours)}.`, 'dim')], buttons: this.press('test', t.id, `${got ? 'Once more' : 'Try it'}, ${pounds(cls.test)}`) }) }; }),
        { id: level.rally.id, k: level.rally.name, note: `${many(level.rally.roads.length, 'road')}${best ? `. Best so far: ${placeWord(best)}` : ''}`.replace(/^./, c => c.toUpperCase()), v: h('span', '', h('i', '', `first ${pounds(cls.prizes[0]!)}`), ` ${pounds(cls.entry)}`), cls: n < 4 ? 'mild' : '',
          card: () => ({ body: [title(level.rally.name, n < 4 ? `For drivers with a ${cls.name} licence` : `${cls.minutes} minutes of service between the roads`), say(cls.line), ...this.terms(cls, [this.roads(level.rally.roads), this.prizes(cls.prizes), (best ?? 9) > 3 ? say(`${cls.patron.who} adds ${pounds(cls.patron.sum)} the first time you are among the first three.`, 'dim') : null, this.beside(cls)]), extra], buttons: this.press('rally', level.rally.id, 'To the start line') }) }];
    };
    rows.push({ head: 'This week' },
      { id: 'sprint', k: `${w.road.name} sprint`, note: w.only ? `${w.only.name}. ${w.cls.name} class` : `${w.cls.name} class. One road, one morning`, v: h('span', '', h('i', '', `first ${pounds(w.prizes[0]!)}`), ` ${pounds(w.entry)}`), card: () => ({ body: [title(`${w.road.name} sprint`, `${w.only ? `${w.only.name}, ` : ''}${w.cls.name} class`), w.only ? h('p', 'want', w.only.line) : say('One road, seven others, home for lunch. Another road next week.'), ...this.terms(w.cls, [this.roads([w.road]), this.prizes(w.prizes), this.beside(w.cls)]), extra], buttons: this.press('sprint', 'l', 'To the start line') }) },
      { id: 'round', k: 'Ice-cream round', note: 'No car needed, no money needed', v: `to ${pounds(wage(CONES))}`, card: () => ({ body: [title('Ice-cream round', `Mr Frost\u2019s van, ${distance(book.round.length, units)}`), say(`${CONES} cones, ordered and paid for. Drive as if your grandmother held them. After ${calm(book.round)} seconds the first ones begin to drip.`), this.roads([book.round]), h('p', 'want', `${pounds(wage(0))}, and a bit for each cone that arrives`)], buttons: this.press('round', 'l', 'Take the van') }) });
    for (let i = open - 1; i >= 0; i--) rows.push(...klass(CLASSES[i]!, i));
    const next = CLASSES[open]; if (next) rows.push({ head: 'Later' }, { id: 'later', k: `${next.name} class`, cls: 'mild', note: `Opens with ${finished(CLASSES[open - 1]!)}`, card: () => ({ body: [title(`${next.name} class`, 'Not yet'), say(next.line), say(`The entry is ${pounds(next.entry)}, the winner gets ${pounds(next.prizes[0]!)}. They want to see ${many(SIGNATURES, 'finished rally', 'finished rallies')} of the class below, no matter in which place.`)] }) });
    return rows;
  }
}

/** money and weeks, the newest at the top */
export class BankPage implements Page {
  readonly el: HTMLElement; private sheet = h('div', 'pv-bank');
  constructor(private sh: Shell) { this.el = h('div', 'pv-page pv-bankpage', this.sheet); }
  enter(): void {
    const { book } = this.sh, all = [...book.diary].reverse(); clear(this.sheet); add(this.sheet, [h('div', 'mast', h('b', '', 'Crest & District Penny Bank'), h('small', '', `Week ${book.week}. Balance ${pounds(book.money)}.`)),
      ...all.map((e, i) => h('div', 'line' + (all[i - 1]?.week === e.week ? '' : ' first'), h('span', 'w', all[i - 1]?.week === e.week ? '' : `Week ${e.week}`), h('span', 't', e.text), h('span', 'n' + (e.sum > 0 ? ' in' : ''), e.sum ? signed(e.sum) : ''), h('span', 'n', pounds(e.left)))), h('div', 'end', 'The Penny Bank wishes you a safe journey.')]); this.sheet.scrollTop = 0;
  }
  nav(input: NavInput): boolean { if (input !== 'up' && input !== 'down') return input !== 'back' && input !== 'start' && input !== 'tabL' && input !== 'tabR'; this.sheet.scrollBy({ top: (input === 'up' ? -1 : 1) * this.sheet.clientHeight * 0.4, behavior: 'smooth' }); return true; }
  prompts(): PromptDef[] { return [{ nav: 'up', label: 'Move' }]; }
}
