/** The wall calendar: the first row turns to one of four weekends, below it stands what is held on it. The four sheets hang beside the list. Whoever drives in one thing has missed the others. */
import { AHEAD, climbName, richer, type Weekend } from '../../shared/privateer/calendar.ts';
import { SIGNATURES, levelFor, type Class } from '../../shared/privateer/events.ts';
import { CAMP, RAID, untilRaid } from '../../shared/privateer/raid.ts';
import { OPEN_DAY } from '../../shared/privateer/strip.ts';
import { add, clear, h, toggle } from '../dom.ts';
import { distance } from '../format.ts';
import { itinerary } from './journey.ts';
import { Offers } from './events.ts';
import { capital, listed, many, placeWord, pounds, roadName, say, title, type Press, type Row } from './kit.ts';
import { programme } from './programme.ts';

export const WHEN = ['This weekend', 'Next weekend', 'In two weeks', 'In three weeks'] as const;

export class CalendarPage extends Offers {
  private strip = h('div', 'pv-weeks'); /** which of the four */ private on = 0; private week = 0;
  constructor(...a: ConstructorParameters<typeof Offers>) { super(a[0], 'pv-calendar'); this.el.prepend(this.strip); }

  /** the four sheets; a small mark for what is big, so that one sees it from the desk */
  private sheets(): void {
    const { book, ctx } = this.sh; clear(this.strip);
    add(this.strip, Array.from({ length: AHEAD }, (_, i) => { const w = book.weekend(i), desert = !untilRaid(book.seed, w.week), held = Number(desert) + w.rallies.length + Number(!!w.cross) + Number(!!(w.climb ?? w.strip)), more = w.clash && !desert && w.rallies.length < 2, line = (kind: string, text: string) => h('span', kind, text), el = h('button', 'sheet', h('div', 'top', h('b', '', `Week ${w.week}`), h('small', '', WHEN[i]!)), desert ? line('rally raid', w.raid ? RAID : RAID + ' · Club') : null, ...[...w.rallies].reverse().map(c => line('rally', levelFor(c).rally.name)), w.cross ? line('cross', w.cross.road.name) : null, w.climb ? line('cross', climbName(w.climb)) : w.strip ? line('cross', OPEN_DAY) : null, held > 4 ? null /* no room, and there is one every weekend */ : line('sprint', i || more && held > 2 /* the note stands beside it */ ? 'A sprint' : `${w.sprint.road.name} sprint`), more ? h('i', '', 'More prize money') : null);
      el.type = 'button'; toggle(el, 'is-on', i === this.on); el.addEventListener('click', () => { ctx.host.sound('move'); this.turn(i); this.rows.at('week'); }); return el; }));
  }
  private turn(i: number): void { this.on = i; this.sheets(); this.redraw(); }
  /** the way in, or how long it still takes */
  private way(kind: 'rally' | 'sprint' | 'cross' | 'raid' | 'climb' | 'strip', id: string): Press[] { return this.on ? [{ label: WHEN[this.on]!, off: true, act: () => {} }] : this.press(kind, id, 'To the start line'); }

  protected lines(): Row[] {
    const { sh, sh: { book, ctx }, on } = this, units = ctx.settings().units, w: Weekend = book.weekend(on), rows: Row[] = [], better = (cls: Class) => w.clash && cls === w.cross!.cls, pay = (list: readonly number[], more: boolean) => (more ? richer(list) : list);
    const held = [...(w.raid ? [RAID] : []), ...[...w.rallies].reverse().map(c => levelFor(c).rally.name), ...(w.cross ? [`${w.cross.road.name} rallycross`] : []), ...(w.climb ? [climbName(w.climb)] : w.strip ? [OPEN_DAY] : []), on ? 'a sprint' : `${w.sprint.road.name} sprint`];
    rows.push({ id: 'week', cls: 'date', k: WHEN[on]!, v: `Week ${w.week}`, turn: d => this.turn((on + d + AHEAD) % AHEAD),
      card: () => ({ body: [title(WHEN[on]!, `Week ${w.week}`), say(`${capital(listed(held))}.`), w.clash ? h('p', 'want', 'Two clubs want you, and both pay a quarter more') : null, say(on ? 'Nothing can be entered before it is time.' : 'Whoever drives in one thing has missed the others.', 'dim')] }) });
    if (book.event) rows.push(this.underWay());
    if (book.open < 2 && !untilRaid(book.seed, w.week)) rows.push({ id: 'raid', k: RAID, cls: 'mild', note: 'Still closed · Club class', card: () => ({ body: [title(RAID, 'Still closed'), say('Finish the Village Cup twice to open the Club class. Then pack a spare pair of socks.'), itinerary(sh)] }) });
    if (w.raid && book.event?.kind !== 'raid') { // once in ten weeks
      const { cls, entry, prizes } = w.raid, { best } = book.raids; rows.push({ id: 'raid', k: RAID, note: best ? `Best place: ${placeWord(best)}` : 'Eight stages, once in ten weeks', v: this.price(prizes[0]!, entry), cls: on ? 'mild' : 'big',
        card: () => ({ body: [title(RAID, `${cls.name} class · Entry ${pounds(entry)}`), say(`Each stage once. ${CAMP} minutes in camp each night. What you cannot mend comes along.`), ...this.terms(cls, [itinerary(sh), this.prizes(prizes)])], buttons: this.way('raid', cls.id).map(b => ({ ...b, step: true })) }) });
    }
    for (const cls of [...w.rallies].reverse()) {
      const { rally, tests } = levelFor(cls), n = tests.filter(t => book.has(t.id)).length, best = book.best[cls.id], prizes = pay(cls.prizes, better(cls)), signed = book.signatures(cls);
      rows.push({ id: rally.id, k: rally.name, note: `${capital(many(rally.roads.length, 'road'))}${n < 4 ? `. Licence: ${n} of 4 tests` : best ? `. Best so far: ${placeWord(best)}` : ''}`, v: this.price(prizes[0]!, cls.entry), cls: n < 4 || on ? 'mild' : '',
        card: () => ({ body: [title(rally.name, n < 4 ? `For drivers with a ${cls.name} licence` : `${cls.minutes} minutes of service between the roads`), say(cls.line), signed < SIGNATURES && cls.id !== 'w' ? say(`Finished: ${signed} of ${SIGNATURES}. That opens the next class.`, 'dim') : null, ...this.terms(cls, [this.roads(rally.roads), this.prizes(prizes)])], buttons: this.way('rally', rally.id) }) });
    }
    if (!book.event && book.request && on === book.due(book.request)) rows.push({ id: 'usual', k: 'Back to the usual rallies', ok: () => { book.askFor(); this.turn(on); } });
    if (w.cross) {
      const { cls, road, entry } = w.cross, prizes = pay(w.cross.prizes, w.clash); rows.push({ id: 'cross', k: `${road.name} rallycross`, note: `${cls.name} class. Qualifying and a final`, v: this.price(prizes[0]!, entry), cls: on ? 'mild' : '',
        card: () => ({ body: [title(`${road.name} rallycross`), programme(book, cls, w.week), say(`${cls.name} class, ${distance(road.length, units)} a lap. One lap for your place on the grid, with the joker closed. Then four for the money: take the joker, the long way round, once.`), h('p', 'want', 'Whatever you lean on is on your bill'), ...this.terms(cls, [this.prizes(prizes)])], buttons: this.way('cross', 'l') }) });
    }
    if (w.climb) {
      const { cls, hill, entry, prizes, down } = w.climb, name = climbName(w.climb); rows.push({ id: 'climb', k: name, note: `${cls.name} class. Motorbikes only`, v: this.price(prizes[0]!, entry), cls: on ? 'mild' : '',
        card: () => ({ body: [title(name, 'Motorbikes only'), say(down ? 'You against seven cheeses. First to the chalk wins. Three tries, and the best place counts.' : `${hill.going}. Three tries, and the highest counts. Over the top, the quickest wins.`), say(down ? 'Go easy on the brakes. Even a tumble counts.' : hill.hint, 'dim'), ...this.terms(cls, [this.prizes(prizes)])], buttons: this.way('climb', 'l') }) });
    }
    if (w.strip) {
      const { cls, road, entry, prizes } = book.dayOn(w.strip); rows.push({ id: 'strip', k: OPEN_DAY, note: `${roadName(road, units)}. Any car, no questions`, v: this.price(prizes[0]!, entry), cls: on ? 'mild' : '',
        card: () => ({ body: [title(OPEN_DAY, `Drag races on the old airfield`), say('Eight cars, two at a time. Three wins, and the purse is yours. One lost race, and you may help with the chairs.'), say('The slower car leaves first. The club has a stopwatch for that.', 'dim'), say(`Your car sets the class: ${cls.name}.`, 'dim'), this.prizes(prizes)], buttons: this.way('strip', 'l') }) });
    }
    if (on) rows.push({ id: 'sprint', k: 'A sprint', cls: 'mild', note: w.sprint.road.name, card: () => ({ body: [title(w.sprint.road.name + ' sprint', WHEN[on]), say('The club may still lend the start flag to another village.'), this.roads([w.sprint.road]), this.prizes(w.sprint.prizes)], buttons: this.way('sprint', 'l') }) });
    else {
      rows.push(this.sprint());
      if (!book.event && book.club) rows.push({ id: 'ordinary', k: 'Back to the original sprint', note: 'Leave the cup for another week', ok: () => { book.invite(null); this.enter('sprint'); } });
      rows.push({ head: 'Any week' }, { id: 'tests', k: 'Licence tests', note: 'The examiner is always there', ok: () => sh.go('events') }, { id: 'round', k: 'Ice-cream round', note: 'So is Mr Frost', ok: () => sh.go('events', 'round') });
      if (book.arcade && !book.event) rows.push({ head: 'The arcade' }, ...this.arcade());
    }
    return rows;
  }
  /** 'lr', or with the weekend in front of it: '1/lr'. Nothing behind the stroke: the weekend itself. Without either the page is as one has left it, until the week is over */
  enter(row?: string): void {
    const { week } = this.sh.book, [day, id] = row?.includes('/') ? row.split('/') : [undefined, row], fresh = this.week !== week; this.week = week;
    if (day || row || fresh) this.on = Number(day ?? 0); this.sheets(); super.enter(id || (day ? 'week' : undefined)); if (!row && fresh) this.rows.focus(!this.sh.book.event && this.sh.book.open < 2 && !untilRaid(this.sh.book.seed, week) ? 2 : 1, false);
  }
}
