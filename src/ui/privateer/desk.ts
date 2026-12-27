/** The desk: what there is, what is on, and what happened last. */
import { CAR_SPEC } from '../../contracts.ts';
import { lineOf } from '../../shared/privateer/cars.ts';
import { LEVELS } from '../../shared/career.ts';
import { CLASSES, SIGNATURES, checks, levelFor, wage, CONES } from '../../shared/privateer/events.ts';
import { TROUBLE } from '../../shared/privateer/faults.ts';
import { ill, nameOf, troubles, type Motor } from '../../shared/privateer/motor.ts';
import { colourOf } from '../../shared/privateer/paint.ts';
import { START } from '../../game/privateer.ts';
import type { PromptDef } from '../core.ts';
import { add, clear, h } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { Rows, capital, many, pounds, signed, type Page, type Row, type Shell } from './kit.ts';

/** how things stand, in one line */
function mood(money: number, cars: number, week: number, fuel: 'petrol' | 'diesel' | null = 'petrol'): string {
  if (!cars && money < 60) return 'The tin is empty. Mr Frost still needs somebody for his van.';
  if (!cars) return 'No car. Lots of room in the garage.';
  if (money < 40) return 'Enough for lunch, if somebody else pays.';
  if (money < 250) return week % 2 ? fuel ? `Enough for ${fuel} and a new exhaust, but not for both.` : 'Enough for a week at the socket, if the kettle stays off.' : 'The bank writes letters. They are quite short.';
  if (money < 1500) return week % 2 ? 'Nobody in the village has asked what all this is for. Yet.' : 'The neighbours have begun to park further away.';
  if (money < 8000) return 'The bank has started saying good morning.';
  if (money < 40000) return 'The bank manager knows the name of the car.';
  return 'The bank manager would like a photograph with the car.';
}
/** a car and its state, in a few words */
export const stateOf = (m: Motor): string => { const known = troubles(m).filter(f => m.known.includes(f)); return known.length ? `${capital(many(known.length, 'fault'))} on the job card` : 'Nothing on the job card'; };

export class DeskPage implements Page {
  readonly el: HTMLElement; private rows: Rows; private left = h('div', 'pv-desk'); private wall = h('div', 'pv-wall');
  constructor(private sh: Shell) { this.rows = new Rows(sh.ctx, { ok: l => l.ok?.() }, true); this.el = h('div', 'pv-page pv-deskpage', this.left, this.rows.el, this.wall); }
  private shelf(): string { const { book } = this.sh, cups = CLASSES.filter(c => (book.best[c.id] ?? 9) < 4).length, cars = Object.keys(book.album).length; return cups ? `${capital(many(cups, 'cup'))}, ${many(cars, 'car')} in the album` : cars ? `No cups. ${capital(many(cars, 'photograph'))} of ${cars === 1 ? 'a car' : 'cars'}` : 'A clock, and dust'; }
  /** the next thing worth doing */
  private next(): Row {
    const { sh, sh: { book } } = this, e = book.event, m = book.motor;
    if (e) { const n = e.times.length, all = book.roads(e).length; return { id: 'next', cls: 'big', k: e.service ? 'Back to the service park' : 'The starter is waiting', note: `${book.nameOf(e)}${all > 1 ? `, road ${n + 1} of ${all}` : ''}`, ok: () => sh.go('service') }; }
    const frost = (why: string): Row => ({ id: 'next', cls: 'big', k: 'Drive for Mr Frost', note: `${why}. He pays up to ${pounds(wage(CONES))}`, ok: () => sh.go('events', 'round') });
    if (book.broke) return frost(`No car in the paper for ${pounds(book.money)}`);
    if (!m) return { id: 'next', cls: 'big', k: 'Buy a car', note: `${capital(many(book.ads.filter(a => !a.gone && a.ask <= book.money).length, 'car'))} in the paper for ${pounds(book.money)} or less`, ok: () => sh.go('paper') };
    const cls = CLASSES[book.open - 1]!, test = levelFor(cls).tests.find(t => !book.has(t.id)), rally = levelFor(cls).rally;
    const short = (test ? cls.test : cls.entry) - book.money;
    if (short > 0) { // then a smaller one, if there is one that can be paid, and only then the van
      const why = `${pounds(short)} short for the ${test ? 'next test' : rally.name}`, can = CLASSES.slice(0, book.open).reverse().find(c => !book.bar('rally', levelFor(c).rally.id)), small = can && levelFor(can).rally;
      return small ? { id: 'next', cls: 'big', k: small.name, note: `${why}. First prize here ${pounds(can.prizes[0]!)}`, ok: () => sh.go('calendar', small.id) } : this.meanwhile(why) ?? frost(why);
    }
    if (test) return { id: 'next', cls: 'big', k: `${cls.name} licence`, note: `${many(levelFor(cls).tests.filter(t => !book.has(t.id)).length, 'test')} to pass, ${pounds(cls.test)} each`.replace(/^./, c => c.toUpperCase()), ok: () => sh.go('events', test.id) };
    const weeks = book.until(cls), then = `${rally.name} ${weeks === 1 ? 'next weekend' : `in ${many(weeks, 'week')}`}`; if (weeks) return this.meanwhile(then) ?? frost(then);
    const missing = checks(cls, m).filter(c => !c.ok && !c.unsure).length;
    return { id: 'next', cls: 'big', k: rally.name, note: missing ? `The scrutineer will miss ${many(missing, 'thing')}` : `Entry ${pounds(cls.entry)}, first prize ${pounds(book.prizes('rally', rally.id)[0]!)}`, ok: () => sh.go('calendar', rally.id) };
  }
  /** what can be driven this weekend while the rally one would like is not on, or too dear */
  private meanwhile(why: string): Row | null {
    const { sh, sh: { book } } = this, kind = (['cross', 'sprint'] as const).find(k => !book.bar(k, 'l')); return kind ? { id: 'next', cls: 'big', k: book.nameOf({ kind, id: 'l' }).replace(/^./, c => c.toUpperCase()), note: `${why}. First prize here ${pounds(book.prizes(kind, 'l')[0]!)}`, ok: () => sh.go('calendar', kind) } : null;
  }
  enter(): void {
    const { sh, sh: { book } } = this, m = book.motor, cls = CLASSES[book.open - 1]!, free = book.ads.filter(a => !a.gone), calls = book.motors.filter(x => book.callerFor(x)).length, known = m ? troubles(m).filter(f => m.known.includes(f)) : [];
    clear(this.left); add(this.left, [h('div', 'sum foc-shadow', pounds(book.money)), h('p', 'foc-shadow', mood(book.money, book.motors.length, book.week, !book.motor ? 'petrol' : CAR_SPEC[book.motor.id].electric ? null : lineOf(book.motor.id).diesel ? 'diesel' : 'petrol'))]);
    this.rows.set([this.next(),
      { id: 'paper', k: 'The paper', note: `${capital(many(free.length, 'car'))} for sale${calls ? `, and ${many(calls, 'caller')} about yours` : ''}`, v: free.length ? `from ${pounds(Math.min(...free.map(a => a.ask)))}` : '', ok: () => (calls ? sh.go('garage', 'sell') : sh.go('paper')) },
      { id: 'garage', k: 'The garage', note: m ? `${nameOf(m.id)}, ${colourOf(m.paint)}. ${stateOf(m)}.` : 'Empty, apart from a bicycle', v: known.length ? pounds(known.reduce((s, f) => s + (ill(m!, f) >= TROUBLE ? book.price(m!, f) : 0), 0)) : '', ok: () => sh.go('garage') },
      { id: 'events', k: 'What is on', note: `${cls.name}: ${levelFor(cls).tests.filter(t => book.has(t.id)).length} of 4 tests, ${Math.min(SIGNATURES, book.signatures(cls))} of ${SIGNATURES} rallies`, v: book.open < LEVELS.length ? '' : 'World class', ok: () => sh.go('calendar') },
      { id: 'round', k: 'Ice-cream round', note: 'Mr Frost has a van and a bad back', v: `up to ${pounds(wage(CONES))}`, ok: () => sh.go('events', 'round') },
      { id: 'shelf', k: 'The mantelpiece', note: this.shelf(), ok: () => sh.go('shelf') },
      { id: 'bank', k: 'Bank statement', note: 'Reads like a diary', ok: () => sh.go('bank') },
      { id: 'over', k: 'Start over', cls: 'mild', ...(book.broke ? { note: `Or sweep up, and find another tin with ${pounds(START)} in it` } : {}), ok: () => sh.go('over') }]);
    clear(this.wall); add(this.wall, [h('div', 'foc-label', 'Lately'), ...book.diary.slice(-4).reverse().map(e => h('div', 'pv-note', h('small', '', `Week ${e.week}`), h('span', '', e.text), e.sum ? h('b', e.sum > 0 ? 'in' : '', signed(e.sum)) : null))]);
  }
  nav(input: NavInput): boolean { return this.rows.nav(input); }
  prompts(): PromptDef[] { return [{ nav: 'ok', label: 'Go', only: 'keys' }]; }
}
