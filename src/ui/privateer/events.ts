/** What is on: the sprint of the week, the ice-cream round, tests and rallies; and the bank statement. */
import type { Test } from '../../shared/career.ts';
import { CLASSES, CONES, EXAM, SILVER, classOf, nextRound, NEED, PURIST, SIGNATURES, calm, checks, levelFor, needOf, passMark, wage, type Class } from '../../shared/privateer/events.ts';
import { mile, newFit, type Motor } from '../../shared/privateer/motor.ts';
import { RACES } from '../../shared/privateer/strip.ts';
import { purist } from '../../shared/privateer/tech.ts';
import type { Kind } from '../../game/privateer.ts';
import { CAR_SPEC, type StageSpec } from '../../contracts.ts';
import { RING, TOURS, tourOf, type Tour } from '../../shared/privateer/arcade.ts';
import { add, clear, h, toggle, type Child } from '../dom.ts';
import { distance, placeWord, speedValue, stageTime } from '../format.ts';
import { icon } from '../glyphs.ts';
import { Split, canPractise, accounts, finished, many, pounds, roadLine, say, signed, star, tick, title, type Line, type Press, type Row, type Shell } from './kit.ts';
import { itinerary, stageOf } from './journey.ts';
import { lanes, programme } from './programme.ts';

export const WHY = { graphics: 'Reload before driving', busy: 'One thing at a time', closed: 'Not open yet', licence: 'Needs all four tests', date: 'Not this weekend', car: 'Needs a car', bike: 'Needs a motorbike', only: 'Not this kind of car', season: 'Another car has begun this', scrutineer: 'Not with this car', money: 'Not enough money' } as const;
/** what the scrutineer lets through and what not, and what he says about the first thing that is missing */
export function scrutineer(cls: Class, m: Motor | null | undefined): Child[] {
  if (!cls.needs.length) return [say('No scrutineer. They look at the car, and then at the sky.', 'dim')]; if (!m) return [say('The scrutineer would like to see a car.', 'dim')]; const all = checks(cls, m), first = all.find(c => !c.ok && !c.unsure);
  return [h('ul', 'pv-checks', ...all.map(c => { const seen = c.id === 'sills' || c.id === 'exhaust', ok = c.ok || c.unsure; return h('li', ok ? '' : 'no', tick(ok), needOf(c.id, m.id).name, seen && ok && c.id === 'sills' ? h('small', '', 'as far as you know') : null); })), first ? h('p', 'quote', `\u201c${needOf(first.id, m.id).no}\u201d`) : null];
}
/** and the way from his "no" to where it can be put right */
export function remedy(sh: Shell, cls: Class): Press {
  const { part, fault } = NEED[checks(cls, sh.book.motor!).find(c => !c.ok && !c.unsure)!.id];
  if (fault === 'exhaust' && sh.book.motor?.kit?.tail === 'open') return { label: 'Put the silencer back', act: () => sh.go('tuner', 'open') };
  return part ? { label: 'To the tuning shop', act: () => sh.go('tuner', part) } : { label: 'Not with this car. To the job card', act: () => sh.go('garage', fault) };
}
/** what a test asks for */
export function wants(cls: Class, t: Test, units: 'mph' | 'kmh', fine = false): string {
  const mark = passMark(cls, t, fine); switch (t.goal) {
    case 'bumps': return mark ? `At most ${many(mark, 'bump')}` : 'Without a single bump'; case 'flicks': return `At least ${many(mark, 'flick')}`; case 'jump': return `${Number(mark.toFixed(3))} metres through the air`;
    case 'speed': return `${speedValue(mark, units)} ${units === 'mph' ? 'mph' : 'km/h'} at some point`; case 'stop': return `Standing still between the flags after ${mark.toFixed(1)} s`; default: return `${mark.toFixed(1)} s or quicker`;
  }
}

/** what the calendar and the page of tests have in common */
export abstract class Offers extends Split {
  /** only Mr Frost's van sets off at once; everything else comes by the start line, where the car can still be looked at */
  protected go(kind: Kind, id: string): void { const { sh } = this; if (kind !== 'round') sh.line(kind, id); else if (sh.book.enter(kind, id)) { sh.changed(); sh.ctx.host.privateer.drive(); } }
  protected press(kind: Kind, id: string, label: string): Press[] {
    const { sh, sh: { book } } = this, why = book.bar(kind, id);
    if (why === 'car') return [book.broke ? { label: 'No car. Ice-cream round', act: () => sh.go('events', 'round') } : { label: 'No car. Read the paper', act: () => sh.go('paper') }];
    if (why === 'licence') return [{ label: 'To the licence tests', act: () => sh.go('events', levelFor(book.classFor(kind, id)).tests.find(t => !book.has(t.id))?.id) }];
    if (why === 'season') return this.other(tourOf(kind, id)!, () => this.redraw());
    return [why === 'scrutineer' ? remedy(this.sh, book.classFor(kind, id)) : why ? { label: why === 'money' ? `${pounds(book.fee(kind, id) - book.money)} short` : WHY[why], off: true, act: () => {} } : { label, act: () => this.go(kind, id) }];
  }
  protected roads(list: readonly StageSpec[]): Child { const { units } = this.sh.ctx.settings(); const { marks } = this.sh.book; return h('ol', 'pv-roads', ...list.map(r => h('li', '', h('b', '', r.name), h('span', '', roadLine(r, units)), marks[r.id] ? h('i', '', stageTime(marks[r.id]!.time)) : null))); }
  /** on the bench: this car, and what the class is reckoned with */
  protected beside(cls: Class, ceiling?: number): Child {
    const { sh } = this, m = sh.book.motor; if (!m) return null; const s = (x: number) => (Number.isFinite(x) ? `${x.toFixed(1)} s` : 'never'), miles = sh.ctx.settings().units === 'mph';
    const get = (x: Motor & { ceiling?: number }) => {
      const b = sh.ctx.host.privateer.bench(x);
      return [miles ? b.sixty.sprint : b.sprint, mile(x.id,x.parts)[0]];
    };
    const mine = get({ ...m, ceiling }), usual = get({ ...m, ...cls.ref, fit:newFit(), kit:undefined, knobs:undefined });
    const rows = [miles ? '0 to 60 mph, gravel' : '0 to 100 km/h, gravel'];
    if (!ceiling && !m.kit && !m.knobs && mine[1] && usual[1]) rows.push('A mile of gravel, in good order');
    return h('div', 'pv-beside', h('span', '', ''), h('small', '', 'Your car'), h('small', '', `Usual in ${cls.name}`), ...rows.flatMap((name, i) => [h('span', '', name), h('b', mine[i]! > usual[i]! * [1.06, 1.01][i]! ? 'worse' : mine[i]! < usual[i]! * [0.97, 0.995][i]! ? 'better' : '', s(mine[i]!)), h('b', '', s(usual[i]!))]));
  }
  protected prizes(list: readonly number[]): Child { return h('div', 'pv-prizes', ...list.map((p, i) => h('span', '', h('small', '', placeWord(i + 1)), pounds(p)))); }
  /** the scrutineer first, when there is something he will not let through: under the prizes nobody would find it */
  protected terms(cls: Class, rest: Child[]): Child[] { const m = this.sh.book.motor, look = scrutineer(cls, m); return m && checks(cls, m).some(c => !c.ok && !c.unsure) ? [...look, ...rest] : [...rest, ...look]; }
  protected extra(): Child { const m = this.sh.book.motor; return m && purist(m) ? say(`Nothing on this car helps: ${Math.round(PURIST * 100)}% more prize money.`, 'dim') : null; }
  protected price(first: number, entry: number): Child { return h('span', '', h('i', '', `first ${pounds(first)}`), ` ${pounds(entry)}`); }
  /** the three races of the arcade, in the words of the calendar and the start line */
  protected arcade(): Line[] {
    const { sh: { book } } = this, { foe, road } = book.challenge, line = (kind: Kind, id: string, row: string, k: string, note: string, words: Child[]): Line => ({ id: row, k, note, v: this.price(book.prizes(kind, id)[0]!, book.fee(kind, id)), card: () => ({ body: [title(k, note), ...words, ...this.terms(book.classFor(kind, id), [])], buttons: this.press(kind, id, 'To the start line') }) });
    const tour = (t: Tour, kind: Kind, id: string, row: string) => { const { name, roads } = TOURS[t], { done } = book.tours[t], next = book.ahead(t); return line(kind, id, row, name, `${done.length} of ${book.tourRoads(t).length} ${roads} done`, [...this.stakes(kind, id), kind === 'gold' ? this.roads([next]) : say(`Next: ${next.name}.`), kind === 'gold' ? null : programme(book, book.classFor(kind, id))]); };
    return [line('duel', 'w', 'duel', 'Rival', `${foe.name}, on ${road.name}`, [...this.stakes('duel', 'w'), this.roads([road])]), tour('rwc', 'gold', 'w', 'gold'), ...(book.tourRoads('rxwc').length ? [tour('rxwc', 'cross', RING, RING)] : [])];
  }
  /** what has to be done there, and what for */
  protected stakes(kind: Kind, id: string): Child[] {
    const { sh: { book } } = this, first = pounds(book.prizes(kind, id)[0]!), tour = tourOf(kind, id); if (kind === 'strip') return book.lane ? lanes(book.lane, book) : []; if (kind === 'duel') return [say(`${book.challenge.foe.name} in a ${CAR_SPEC[book.challenge.foe.car].name}, side by side. The winner takes ${first}. The other one drives home.`), say(`Your car sets the pace: ${book.league.name} class. A quicker one brings a quicker race, and more money.`, 'dim')]; if (!tour) return [];
    const { name, prize, sum, roads } = TOURS[tour], { car } = book.tours[tour], of = book.tourRoads(tour).length;
    return [say(kind === 'gold' ? `Beat ${stageTime(book.goldTime(book.ahead(tour)))} for gold and ${first}. Slower brings nothing, and you may come again.` : `Win the final, and the circuit is done. Any other place is paid too, but you have to come again.`), say(`All ${of} ${roads} with one car: ${pounds(sum)}${book.gifts.has(tour) ? '' : `, and a new ${CAR_SPEC[prize].name}`}.${car ? ` This ${name} belongs to the ${CAR_SPEC[car].name}.` : ''}`, 'dim')];
  }
  /** the way out when a championship was begun with another car: that car, or from nought with this one */
  protected other(tour: Tour, then: () => void): Press[] {
    const { sh, sh: { book } } = this, { car, done } = book.tours[tour], at = book.motors.findIndex(m => m.id === car);
    return [...(at < 0 ? [] : [{ label: `Take the ${CAR_SPEC[car!].name}`, act: () => { book.choose(at); sh.show(null); then(); } }]), { label: 'Begin again with this one', sure: `Lose ${many(done.length, 'road')}?`, act: () => { book.afresh(tour); then(); } }];
  }
  protected underWay(): Row {
    const { sh, sh: { book } } = this, e = book.event!;
    if (e.kind === 'raid') return { id: 'on', cls: 'big', k: book.nameOf(e), note: stageOf(e.times.length), card: () => ({ body: [title(book.road!.name, stageOf(e.times.length)), itinerary(sh, true)], buttons: [{ label: e.service ? 'Back to the camp' : 'To the start', act: () => sh.go('service') }] }) };
    return { id: 'on', cls: 'big', k: book.nameOf(e), note: e.kind === 'strip' ? RACES[e.times.length] : 'Under way', card: () => ({ body: [title(book.nameOf(e), 'Under way'), e.kind === 'cross' ? programme(book, classOf(e.id)) : null, say('The others are waiting, and drinking your tea.')], buttons: [{ label: 'Go on', act: () => sh.go('service') }] }) };
  }
  protected sprint(): Row {
    const { book } = this.sh, { club, sprint: w } = book;
    const cup = club ? SILVER[club][0] + ' · Round ' + (nextRound(book.cabinet[club]) + 1) : '';
    return { id: 'sprint', k: `${w.road.name} sprint`, note: cup || (w.only ? `${w.only.name}. ${w.cls.name} class` : `${w.cls.name} class. One road, one morning`), v: this.price(w.prizes[0]!, w.entry), card: () => ({ body: [title(`${w.road.name} sprint`, `${w.only ? `${w.only.name}, ` : ''}${w.cls.name} class`), club ? say(cup) : null, w.only ? h('p', 'want', w.only.line) : say('One road, seven others, home for lunch. Another road next week.'), ...this.terms(w.cls, [this.roads([w.road]), this.prizes(w.prizes)])], buttons: this.press('sprint', 'l', 'To the start line') }) };
  }
}

/** licences, and the ice-cream round: what is there in every week */
export class EventsPage extends Offers {
  private week = 0;
  /** once a week it opens at what comes next, after that where one has left it */
  enter(row?: string): void {
    const { book } = this.sh, cls = CLASSES[book.open - 1], fresh = this.week !== book.week; this.week = book.week;
    const next = levelFor(cls).tests.find(t => !book.has(t.id));
    super.enter(row ?? (!fresh ? undefined : book.event ? 'on' : book.motor && book.money >= cls.test ? next?.id : 'round'));
  }
  protected lines(): Row[] {
    const { book, ctx } = this.sh, units = ctx.settings().units, open = book.open;
    const rows: Row[] = book.event ? [this.underWay()] : [];
    const klass = (cls: Class, i: number): Row[] => {
      const level = levelFor(cls), n = level.tests.filter(t => book.has(t.id)).length, signed = book.signatures(cls);
      return [{ head: `${cls.name} class`, right: n < 4 ? `Licence: ${n} of 4` : i + 1 < CLASSES.length && signed < SIGNATURES ? `Finished: ${signed} of ${SIGNATURES}` : 'Licensed' },
        ...level.tests.map((t): Row => { const got = book.has(t.id), fine = book.shines(t.id); return { id: t.id, k: EXAM[t.id]![0], note: fine ? 'Passed with distinction' : got ? 'Passed' : 'Licence test', v: got ? h('span', fine ? 'pv-star' : 'pv-tick', fine ? star() : icon('check')) : pounds(cls.test), cls: got ? 'mild' : '',
          card: () => ({ body: [title(EXAM[t.id]![0], `${cls.name} licence test`), h('p', 'quote', `\u201c${EXAM[t.id]![1]}\u201d`), h('p', 'want', wants(cls, t, units)), t.goal === 'jump' ? say('Take a long run at the brow. Short gears help on the way up.') : null, h('p', 'fine', star(), `${wants(cls, t, units, true)}: with distinction`), this.roads([t.road]), book.honoured(cls) ? null : say(`All four with distinction: a name on the board of honour, and ${pounds(cls.honours)}.`, 'dim')], buttons: [
            ...this.press('test', t.id, `To the start line, ${pounds(cls.test)}`),
            ...(canPractise(this.sh) ? [{ label: 'Practise first', act: () => this.sh.practise!(t.id) }] : []),
          ] }) }; })];
    };
    rows.push({ head: 'Any week' },
      { id: 'round', k: 'Ice-cream round', note: 'No car needed, no money needed', v: `to ${pounds(wage(CONES))}`, card: () => ({ body: [title('Ice-cream round', `Mr Frost\u2019s van, ${distance(book.round.length, units)}`), say(`${CONES} cones, ordered and paid for. Drive as if your grandmother held them. After ${calm(book.round)} seconds the first ones begin to drip.`), this.roads([book.round]), h('p', 'want', `${pounds(wage(0))}, and a bit for each cone that arrives`)], buttons: this.press('round', 'l', 'Take the van') }) });
    for (let i = open - 1; i >= 0; i--) rows.push(...klass(CLASSES[i]!, i));
    const next = CLASSES[open]; if (next) rows.push({ head: 'Later' }, { id: 'later', k: `${next.name} class`, cls: 'mild', note: `Opens with ${finished(CLASSES[open - 1]!)}`, card: () => ({ body: [title(`${next.name} class`, 'Not yet'), say(next.line), say(`The entry is ${pounds(next.entry)}, the winner gets ${pounds(next.prizes[0]!)}. They want to see ${many(SIGNATURES, 'finished rally', 'finished rallies')} of the class below, no matter in which place.`)] }) });
    return rows;
  }
}

/** The bank statement, the newest at the top. The list has its weeks, and all of them together; there is nothing to press here */
export class BankPage extends Split {
  private sheet = h('div', 'pv-bank'); private parts = new Map<string, HTMLElement>();
  constructor(sh: Shell) { super(sh, 'pv-bankpage'); this.el.append(this.sheet); }
  protected lines(): Row[] {
    const { book } = this.sh, weeks = [...new Set(book.diary.map(e => e.week))].reverse();
    clear(this.sheet); this.parts.clear(); add(this.sheet, [h('div', 'mast', h('b', '', 'Crest & District Penny Bank'), h('small', '', `Week ${book.week}. Balance ${pounds(book.money)}.`))]);
    const rows = weeks.map((week): Row => {
      const all = book.diary.filter(e => e.week === week).reverse(), sum = all.reduce((n, e) => n + e.sum, 0), part = h('div', 'part', ...all.map((e, i) => h('div', 'line', h('span', 'w', i ? '' : `Week ${week}`), h('span', 't', e.text), h('span', 'n' + (e.sum > 0 ? ' in' : ''), e.sum ? signed(e.sum) : ''), h('span', 'n', pounds(e.left)))));
      this.parts.set('week' + week, part); this.sheet.appendChild(part); return { id: 'week' + week, k: `Week ${week}`, v: sum ? signed(sum) : '' };
    });
    const all = h('div', 'part all', h('div', 'line', h('span', 'w', 'So far'), h('span', 't', `What ${many(book.week, 'week')} ${book.week === 1 ? 'has' : 'have'} cost`)), accounts(book)); this.parts.set('all', all); add(this.sheet, [all, h('div', 'end', 'The Penny Bank wishes you a safe journey.')]);
    return [{ head: 'Statement', right: pounds(book.money) }, ...rows, { head: 'And' }, { id: 'all', k: 'All of it together' }];
  }
  protected chosen(l: Line): void {
    for (const [id, el] of this.parts) toggle(el, 'on', id === l.id); const el = this.parts.get(l.id), box = this.sheet; if (!el) return;
    box.scrollTop = this.rows.index ? Math.max(0, Math.min(el.offsetTop - 20, Math.max(box.scrollTop, el.offsetTop + el.offsetHeight + 20 - box.clientHeight))) : 0;
  }
}
