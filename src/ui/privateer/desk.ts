/** The desk: what there is, what is on, and what happened last. */
import { CAR_SPEC } from '../../contracts.ts';
import { lineOf } from '../../shared/privateer/cars.ts';
import { CLASSES, CUPS, SIGNATURES, checks, levelFor, wage, CONES } from '../../shared/privateer/events.ts';
import { TROUBLE } from '../../shared/privateer/faults.ts';
import { called, ill, nameOf, troubles, type Motor } from '../../shared/privateer/motor.ts';
import { colourOf } from '../../shared/privateer/paint.ts';
import { START } from '../../game/privateer.ts';
import { capital, many, pounds, type Line, type Shell, type Tab } from './kit.ts';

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

export interface Tip { k: string; note: string; tab: Tab; row?: string }

export class Desk {
  constructor(private sh: Shell) {}
  get mood(): string { const { book } = this.sh, m = book.motor; return mood(book.money, book.motors.length, book.week, !m ? 'petrol' : CAR_SPEC[m.id].electric ? null : lineOf(m.id).diesel ? 'diesel' : 'petrol'); }
  private shelf(): string { const { book } = this.sh, cups = CLASSES.filter(c => (book.best[c.id] ?? 9) < 4).length + CUPS.filter(c => book.cabinet[c]?.won).length, cars = Object.keys(book.album).length; return cups ? `${capital(many(cups, 'cup'))}, ${many(cars, 'car')} in the album` : cars ? `No cups. ${capital(many(cars, 'photograph'))} of ${cars === 1 ? 'a car' : 'cars'}` : 'A clock, and dust'; }
  /** the next thing worth doing */
  next(): Tip {
    const { book } = this.sh, e = book.event, m = book.motor;
    if (e) { const n = e.times.length, all = book.roads(e).length; return { k: e.service ? 'Back to the service park' : 'The starter is waiting', note: `${book.nameOf(e)}${all > 1 ? `, road ${n + 1} of ${all}` : ''}`, tab: 'service' }; }
    const frost = (why: string): Tip => ({ k: 'Drive for Mr Frost', note: `${why}. He pays up to ${pounds(wage(CONES))}`, tab: 'events', row: 'round' });
    if (book.broke) return frost(`No car in the paper for ${pounds(book.money)}`);
    if (!m) return { k: 'Buy a car', note: `${capital(many(book.ads.filter(a => !a.gone && a.ask <= book.money).length, 'car'))} in the paper for ${pounds(book.money)} or less`, tab: 'paper' };
    const fault = troubles(m).find(f => m.known.includes(f) && book.price(m, f) <= book.money);
    if (fault) return { k: 'Service the car', note: `${called(m, fault)}. ${pounds(book.price(m, fault))} to put it right`, tab: 'garage', row: fault };
    const cls = CLASSES[book.open - 1]!, test = levelFor(cls).tests.find(t => !book.has(t.id)), rally = levelFor(cls).rally;
    const short = (test ? cls.test : cls.entry) - book.money;
    if (short > 0) { // then a smaller one, if there is one that can be paid, and only then the van
      const why = `${pounds(short)} short for the ${test ? 'next test' : rally.name}`, can = CLASSES.slice(0, book.open).reverse().find(c => !book.bar('rally', levelFor(c).rally.id)), small = can && levelFor(can).rally;
      return small ? { k: small.name, note: `${why}. First prize here ${pounds(can.prizes[0]!)}`, tab: 'calendar', row: small.id } : this.meanwhile(why) ?? frost(why);
    }
    if (test) return { k: `${cls.name} licence`, note: `${many(levelFor(cls).tests.filter(t => !book.has(t.id)).length, 'test')} to pass, ${pounds(cls.test)} each`.replace(/^./, c => c.toUpperCase()), tab: 'events', row: test.id };
    const weeks = book.until(cls), then = `${rally.name} ${weeks === 1 ? 'next weekend' : `in ${many(weeks, 'week')}`}`; if (weeks) return this.meanwhile(then) ?? frost(then);
    const missing = checks(cls, m).filter(c => !c.ok && !c.unsure).length;
    return { k: rally.name, note: missing ? `The scrutineer will miss ${many(missing, 'thing')}` : `Entry ${pounds(cls.entry)}, first prize ${pounds(book.prizes('rally', rally.id)[0]!)}`, tab: 'calendar', row: rally.id };
  }
  /** what can be driven this weekend while the rally one would like is not on, or too dear */
  private meanwhile(why: string): Tip | null {
    const { book } = this.sh, kind = (['cross', 'sprint'] as const).find(k => !book.bar(k, 'l')); return kind ? { k: book.nameOf({ kind, id: 'l' }).replace(/^./, c => c.toUpperCase()), note: `${why}. First prize here ${pounds(book.prizes(kind, 'l')[0]!)}`, tab: 'calendar', row: kind } : null;
  }
  home(): Line[] {
    const { sh, sh: { book } } = this, m = book.motor, cls = CLASSES[book.open - 1]!, free = book.ads.filter(a => !a.gone), calls = book.motors.filter(x => book.callerFor(x)).length, known = m ? troubles(m).filter(f => m.known.includes(f)) : [];
    return [
      { id: 'paper', k: 'The paper', note: `${capital(many(free.length, 'car'))} for sale${calls ? `, and ${many(calls, 'caller')} about yours` : ''}`, v: free.length ? `from ${pounds(Math.min(...free.map(a => a.ask)))}` : '', ok: () => sh.go('paper') },
      { id: 'garage', k: 'The garage', note: m ? `${nameOf(m.id)}, ${colourOf(m.paint)}. ${stateOf(m)}.` : 'Empty, apart from a bicycle', v: known.length ? pounds(known.reduce((s, f) => s + (ill(m!, f) >= TROUBLE ? book.price(m!, f) : 0), 0)) : '', ok: () => sh.go('garage') },
      { id: 'tuner', k: 'Tuning shop', note: m ? 'Parts, fitting and a run on the bench' : 'Bring a car', ok: () => sh.go('tuner') },
      { id: 'club', k: 'Motor club', note: `${cls.name} licence. ${levelFor(cls).tests.filter(t => book.has(t.id)).length} of 4 tests, ${Math.min(SIGNATURES, book.signatures(cls))} of ${SIGNATURES} rallies`, ok: () => sh.go('events') },
      { id: 'frost', k: 'Ice-cream round', note: 'Mr Frost has a van and a bad back', v: `up to ${pounds(wage(CONES))}`, ok: () => sh.go('events', 'round') },
      { id: 'cups', k: 'Cup cabinet', note: this.shelf(), ok: () => sh.go('cups') },
      { id: 'bank', k: 'Bank statement', note: 'Reads like a diary', ok: () => sh.go('bank') },
    ];
  }
  get over(): Line { return { id: 'over', k: 'Start over', cls: 'mild', ...(this.sh.book.broke ? { note: `Or sweep up, and find another tin with ${pounds(START)} in it` } : {}), ok: () => this.sh.go('over') }; }
}
