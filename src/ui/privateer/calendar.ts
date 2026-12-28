/** The wall calendar: four weekends side by side, and below them what is held on the one that is chosen. Whoever drives in one thing has missed the others. */
import { AHEAD, richer, type Weekend } from '../../shared/privateer/calendar.ts';
import { SIGNATURES, levelFor, type Class } from '../../shared/privateer/events.ts';
import type { PromptDef } from '../core.ts';
import { add, clear, h, toggle } from '../dom.ts';
import { distance } from '../format.ts';
import type { NavInput } from '../types.ts';
import { Offers } from './events.ts';
import { capital, long, many, placeWord, say, title, type Press, type Row } from './kit.ts';
import { programme } from './programme.ts';

const WHEN = ['This weekend', 'Next weekend', 'In two weeks', 'In three weeks'] as const;

export class CalendarPage extends Offers {
  private strip = h('div', 'pv-weeks'); /** which of the four */ private on = 0;
  constructor(...a: ConstructorParameters<typeof Offers>) { super(a[0], 'pv-calendar'); this.el.prepend(this.strip); }

  /** the four sheets; a small mark for what is big, so that one sees it from the desk */
  private sheets(): void {
    const { book, ctx } = this.sh; clear(this.strip);
    add(this.strip, Array.from({ length: AHEAD }, (_, i) => { const w = book.weekend(i), line = (kind: string, text: string) => h('span', kind, text), el = h('button', 'sheet', h('div', 'top', h('b', '', `Week ${w.week}`), h('small', '', WHEN[i]!)), ...[...w.rallies].reverse().map(c => line('rally', levelFor(c).rally.name)), w.cross ? line('cross', w.cross.road.name) : null, line('sprint', i ? 'A sprint' : `${w.sprint.road.name} sprint`), w.clash ? h('i', '', 'More prize money') : null);
      el.type = 'button'; toggle(el, 'is-on', i === this.on); el.addEventListener('click', () => { if (i === this.on) return; ctx.host.sound('move'); this.turn(i); }); return el; }));
  }
  private turn(i: number): void { this.on = i; this.buttons.focus(false); this.sheets(); this.redraw(); this.rows.focus(0, false); }
  /** the way in, or how long it still takes */
  private way(kind: 'rally' | 'sprint' | 'cross', id: string): Press[] { return this.on ? [{ label: WHEN[this.on]!, off: true, act: () => {} }] : this.press(kind, id, 'To the start line'); }

  protected lines(): Row[] {
    const { sh, sh: { book, ctx }, on } = this, units = ctx.settings().units, w: Weekend = book.weekend(on), rows: Row[] = [], better = (cls: Class) => w.clash && cls === w.cross!.cls, pay = (list: readonly number[], more: boolean) => (more ? richer(list) : list);
    if (book.event) rows.push(this.underWay()); rows.push({ head: WHEN[on]!, right: `Week ${w.week}` });
    if (w.clash) rows.push({ head: 'Two clubs want you, and both pay a quarter more' });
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
    if (on) rows.push({ id: 'sprint', k: 'A sprint', cls: 'mild', note: w.sprint.road.name, card: () => ({ body: [title(w.sprint.road.name + ' sprint', WHEN[on]), say('The club may still lend the start flag to another village.'), this.roads([w.sprint.road]), this.prizes(w.sprint.prizes)], buttons: this.way('sprint', 'l') }) });
    else {
      rows.push(this.sprint());
      if (!book.event && book.club) rows.push({ id: 'ordinary', k: 'Back to the original sprint', note: 'Leave the cup for another week', ok: () => { book.invite(null); this.enter('sprint'); } });
      rows.push({ head: 'Any week' }, { id: 'tests', k: 'Licence tests', note: 'The examiner is always there', ok: () => sh.go('events') }, { id: 'round', k: 'Ice-cream round', note: 'So is Mr Frost', ok: () => sh.go('events', 'round') });
    }
    return rows;
  }
  enter(row?: string): void { const [day, id] = row?.includes('/') ? row.split('/') : ['0', row]; this.on = Number(day); this.sheets(); super.enter(id); if (id === '') this.rows.focus(0, false); }
  nav(input: NavInput): boolean {
    // Left and right turn the calendar. Step inside a long card to read it with up and down.
    if (input === 'ok' && !this.deep && long(this.body)) {
      this.buttons.focus(true); this.sh.ctx.host.sound('move'); this.sh.changed(); return true;
    }
    if ((input === 'left' || input === 'right') && !this.buttons.live) { this.sh.ctx.host.sound('move'); this.turn((this.on + (input === 'left' ? AHEAD - 1 : 1)) % AHEAD); return true; } return super.nav(input);
  }
  prompts(): PromptDef[] {
    const prompts = super.prompts().filter(p => p.nav !== 'left');
    if (this.deep) return prompts;
    if (long(this.body)) return [{ nav: 'ok', label: 'Read on', only: 'keys' }, { nav: 'left', label: 'Weekend' }];
    return [...prompts, { nav: 'left', label: 'Weekend' }];
  }
}
