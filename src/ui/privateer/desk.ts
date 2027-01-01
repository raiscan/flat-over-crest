/** The desk: what there is, what is on, and what happened last. */
import { CAR_SPEC } from '../../contracts.ts';
import { lineOf } from '../../shared/privateer/cars.ts';
import { CLASSES, CUPS, NEED, SIGNATURES, checks, levelFor, needOf, wage, CONES } from '../../shared/privateer/events.ts';
import { TROUBLE } from '../../shared/privateer/faults.ts';
import { called, card, ill, nameOf, troubles, type Motor } from '../../shared/privateer/motor.ts';
import { colourOf } from '../../shared/privateer/paint.ts';
import { stageOf } from './journey.ts';
import { RAID } from '../../shared/privateer/raid.ts';
import { RACES } from '../../shared/privateer/strip.ts';
import { rating } from '../../sim/workshop.ts';
import { START, type Privateer } from '../../game/privateer.ts';
import { capital, many, pounds, type Line, type Shell, type Tab } from './kit.ts';

// If every remaining test goes well at the first attempt.
export function firstBill(book: Privateer): number {
  const c = CLASSES[0];
  return book.signatures(c) ? 0 : levelFor(c).tests.filter(t => !book.has(t.id)).length * c.test + c.entry;
}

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
export const stateOf = (m: Motor): string => { const known = troubles(m).filter(f => m.known.includes(f)); return known.length ? `${capital(many(known.length, 'fault'))} on the job card` : card(m).length ? 'Only wear on the job card' : 'Nothing on the job card'; };

export interface Tip { k: string; note: string; tab: Tab; row?: string }

export class Desk {
  constructor(private sh: Shell) {}
  get mood(): string {
    const { book } = this.sh, m = book.motor, left = firstBill(book);
    if (!book.broke && left) {
      if (!m) return `Keep ${pounds(left)} for the licence and the Village Cup.`;
      if (book.money < left) return 'The van pays even if every cone melts.';
      if (book.licensed(CLASSES[0])) return 'Two finishes in the Village Cup open Club class.';
      return 'A test takes a week. So does the ice-cream round.';
    }
    if (m && book.open === 1) return 'Finish the Village Cup once more for Club class.';
    if (m && book.open === 2 && book.motors.length === 1 && lineOf(m.id).humble) return 'The dealers take your car in part exchange.';
    return mood(book.money, book.motors.length, book.week, !m ? 'petrol' : CAR_SPEC[m.id].electric ? null : lineOf(m.id).diesel ? 'diesel' : 'petrol');
  }
  private shelf(): string { const { book } = this.sh, cups = CLASSES.filter(c => (book.best[c.id] ?? 9) < 4).length + CUPS.filter(c => book.cabinet[c]?.won).length, cars = Object.keys(book.album).length; return cups ? `${capital(many(cups, 'cup'))}, ${many(cars, 'car')} in the album` : cars ? `No cups. ${capital(many(cars, 'photograph'))} of ${cars === 1 ? 'a car' : 'cars'}` : 'A clock, and dust'; }
  /** the next thing worth doing */
  next(): Tip {
    const { book } = this.sh, e = book.event, m = book.motor;
    if (e) { const n = e.times.length, all = book.roads(e).length; return { k: e.service ? e.kind === 'raid' ? 'Back to the camp' : 'Back to the service park' : 'The starter is waiting', note: e.kind === 'raid' ? `${stageOf(n)} · ${book.road!.name}` : `${book.nameOf(e)}${e.kind === 'strip' ? `, ${RACES[n]!.toLowerCase()}` : all > 1 ? `, road ${n + 1} of ${all}` : ''}`, tab: 'service' }; }
    const frost = (why: string): Tip => ({ k: 'Drive for Mr Frost', note: `${why}. He pays up to ${pounds(wage(CONES))}`, tab: 'events', row: 'round' });
    if (book.broke) return frost(`No car in the paper for ${pounds(book.money)}`);
    if (!m) return { k: 'Buy a car', note: `${capital(many(book.ads.filter(a => !a.gone && a.ask <= book.money).length, 'car'))} in the paper for ${pounds(book.money)} or less`, tab: 'paper' };
    const reserve = firstBill(book);
    const fault = troubles(m).find(f => m.known.includes(f) && !['body', 'lamp', 'sills', 'exhaust'].includes(f) && book.price(m, f) <= book.money - (f === 'engine' ? 0 : reserve));
    if (fault) return { k: 'Service the car', note: `${called(m, fault)}. ${pounds(book.price(m, fault))} to put it right`, tab: 'garage', row: fault };
    const cls = CLASSES[book.open - 1]!, test = levelFor(cls).tests.find(t => !book.has(t.id)), rally = levelFor(cls).rally;
    const short = (test ? cls.test : cls.entry) - book.money;
    const earn = (why: string): Tip => {
      const can = CLASSES.slice(0, book.open).reverse().find(c => !book.bar('rally', levelFor(c).rally.id)), small = can && levelFor(can).rally;
      return small ? { k: small.name, note: `${why}. First prize here ${pounds(book.prizes('rally', small.id)[0]!)}`, tab: 'calendar', row: small.id } : this.meanwhile(why) ?? frost(why);
    };
    if (short > 0) return earn(`${pounds(short)} short for the ${test ? 'next test' : rally.name}`);
    // The jump is all run-up. In a standard first car another fee can buy the same short landing.
    if (test?.goal === 'jump' && book.marks[test.road.id]?.id === m.id) {
      const cost = rating(m) <= 70 ? book.priceOf(m, 'engine') : 0;
      if (cost && cost + cls.test > book.money) return earn(`${pounds(cost + cls.test - book.money)} short for more power and a test`);
      if (cost) return { k: 'Tuning shop', note: `More pull for the jump, ${pounds(cost)}. Keep ${pounds(cls.test)} for the test`, tab: 'tuner', row: 'engine' };
      const tyres = book.price(m, 'tyres');
      if (card(m).includes('tyres') && tyres + cls.test <= book.money)
        return { k: 'Service the car', note: `Fresh tyres for the run-up, ${pounds(tyres)}`, tab: 'garage', row: 'tyres' };
    }
    if (test) {
      const left = levelFor(cls).tests.filter(t => !book.has(t.id)).length;
      return { k: `${cls.name} licence`, note: `${capital(many(left, 'test'))} to pass, ${pounds(cls.test)}${left > 1 ? ' each' : ''}`, tab: 'events', row: test.id };
    }
    const missing = checks(cls, m).find(c => !c.ok && !c.unsure);
    if (missing) {
      const { part, fault } = NEED[missing.id], name = fault ? called(m, fault) : needOf(missing.id, m.id).name;
      if (fault === 'exhaust' && m.kit?.tail === 'open') return { k: 'Put the silencer back', note: `For the ${rally.name}`, tab: 'tuner', row: 'open' };
      const cost = part ? book.priceOf(m, part) : book.price(m, fault!);
      if (cost + cls.entry > book.money) return earn(`${pounds(cost + cls.entry - book.money)} short for ${name.toLowerCase()} and entry`);
      return { k: part ? 'Tuning shop' : 'Service the car', note: `${name} for the ${rally.name}, ${pounds(cost)}`, tab: part ? 'tuner' : 'garage', row: part ?? fault };
    }
    const long = book.raid; if (long && !book.bar('raid', long.cls.id)) return { k: RAID, note: `Once in ten weeks. Entry ${pounds(long.entry)}, first prize ${pounds(long.prizes[0]!)}`, tab: 'calendar', row: 'raid' };
    const weeks = book.until(cls), then = `${rally.name} ${weeks === 1 ? 'next weekend' : `in ${many(weeks, 'week')}`}`; if (weeks) return this.meanwhile(then) ?? frost(then);
    return { k: rally.name, note: `Entry ${pounds(cls.entry)}, first prize ${pounds(book.prizes('rally', rally.id)[0]!)}`, tab: 'calendar', row: rally.id };
  }
  /** what can be driven this weekend while the rally one would like is not on, or too dear */
  private meanwhile(why: string): Tip | null {
    const { book } = this.sh;
    // A single road while waiting for the first rally, before asking for seven laps.
    const order = book.signatures(CLASSES[0]) ? ['cross', 'sprint'] as const : ['sprint', 'cross'] as const;
    const kind = order.find(k => !book.bar(k, 'l'));
    return kind ? { k: book.nameOf({ kind, id: 'l' }).replace(/^./, c => c.toUpperCase()), note: `${why}. First prize here ${pounds(book.prizes(kind, 'l')[0]!)}`, tab: 'calendar', row: kind } : null;
  }
  home(): Line[] {
    const { sh, sh: { book } } = this, m = book.motor, cls = CLASSES[book.open - 1]!, free = book.ads.filter(a => !a.gone), calls = book.motors.filter(x => book.callerFor(x)).length, known = m ? troubles(m).filter(f => m.known.includes(f)) : [];
    return [
      { id: 'paper', k: 'The paper', note: `${capital(many(free.length, 'car'))} for sale${calls ? `, and ${many(calls, 'caller')} about yours` : ''}`, v: free.length ? `from ${pounds(Math.min(...free.map(a => a.ask)))}` : '', ok: () => sh.go('paper') },
      { id: 'garage', k: 'The garage', note: m ? `${nameOf(m.id)}, ${colourOf(m.paint)}. ${stateOf(m)}.` : 'Empty, apart from a bicycle', v: known.length ? pounds(known.reduce((s, f) => s + (ill(m!, f) >= TROUBLE ? book.price(m!, f) : 0), 0)) : '', /* straight to the job card, if there is something on it */ ok: () => sh.go('garage', book.motor ? card(book.motor)[0] : undefined) },
      { id: 'tuner', k: 'Tuning shop', note: m ? 'Look for the half-price parts this week' : 'Bring a car', ok: () => sh.go('tuner') },
      { id: 'club', k: 'Motor club', note: `${cls.name} licence. ${levelFor(cls).tests.filter(t => book.has(t.id)).length} of 4 tests, ${Math.min(SIGNATURES, book.signatures(cls))} of ${SIGNATURES} rallies`, ok: () => sh.go('events') },
      { id: 'frost', k: 'Ice-cream round', note: 'Mr Frost has a van and a bad back', v: `up to ${pounds(wage(CONES))}`, ok: () => sh.go('events', 'round') },
      { id: 'cups', k: 'Cup cabinet', note: this.shelf(), ok: () => sh.go('cups') },
      { id: 'bank', k: 'Bank statement', note: 'Reads like a diary', ok: () => sh.go('bank') },
    ];
  }
  get over(): Line { return { id: 'over', k: 'Start over', cls: 'mild', ...(this.sh.book.broke ? { note: `Or sweep up, and find another tin with ${pounds(START)} in it` } : {}), ok: () => this.sh.go('over') }; }
}
