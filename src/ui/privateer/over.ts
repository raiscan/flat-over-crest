/** Starting over: a handbill with everything that goes, and two buttons in the far corner. Nothing here lies where the finger was that opened it: that was a row on the left, or a button near the top. */
import { LEVELS } from '../../shared/career.ts';
import { CLASSES } from '../../shared/privateer/events.ts';
import { mileage, nameOf } from '../../shared/privateer/motor.ts';
import { colourOf } from '../../shared/privateer/paint.ts';
import { START } from '../../game/privateer.ts';
import type { PromptDef } from '../core.ts';
import { add, clear, h } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { Buttons, capital, many, pounds, say, title, type Page, type Shell } from './kit.ts';

export class OverPage implements Page {
  readonly el: HTMLElement; private bill = h('div', 'pv-paper pv-bill'); private card = h('div', 'pv-card'); private buttons: Buttons;
  constructor(private sh: Shell) { this.buttons = new Buttons(sh.ctx); this.el = h('div', 'pv-page pv-overpage', this.bill, this.card, this.buttons.el); }
  enter(): void {
    const { sh, sh: { book } } = this, tests = LEVELS.flatMap(l => l.tests).filter(t => book.has(t.id)).length, papers = CLASSES.filter(c => book.licensed(c)).map(c => c.name), rallies = CLASSES.reduce((n, c) => n + book.signatures(c), 0);
    const lots: [string, string][] = [...book.motors.map((m): [string, string] => [`${m.year} ${nameOf(m.id)}, ${colourOf(m.paint)}, ${mileage(m, sh.ctx.settings().units)}`, pounds(book.worth(m))]), ['Biscuit tin, with what is left in it', pounds(book.money)],
      ...(papers.length ? [[papers.length > 1 ? 'Licences' : 'Licence', papers.join(', ')] as [string, string]] : tests ? [['Towards a licence', many(tests, 'test')] as [string, string]] : []), ...(rallies ? [['Finished rallies', String(rallies)] as [string, string]] : []), ['Bank statement, well thumbed', many(book.week, 'week')]];
    clear(this.bill); add(this.bill, [h('div', 'mast', h('small', '', 'Saturday'), h('b', '', 'House clearance'), h('small', '', 'no reserve')), h('div', 'news', 'By order of the owner, who has had enough of it'), ...lots.map(([what, sum], i) => h('div', 'lot', h('small', '', `Lot ${i + 1}`), h('span', '', what), h('b', '', capital(sum)))), h('div', 'box', h('b', '', 'Not for sale: '), 'the normal career with its cars, coins and medals, and everything under Options.')]);
    clear(this.card); add(this.card, [h('div', 'pv-body', title('Start over', 'From the first week'), say('All of this goes: cars, money, licences, finished rallies. Nobody can bring it back.'), say(`Then there is a biscuit tin with ${pounds(START)} in it, and a new paper on the mat.`))]);
    this.buttons.set([{ label: 'Leave it as it is', act: () => sh.go('desk') }, { label: 'Start over', cls: 'grave', act: () => sh.renew() }]); this.buttons.focus(true);
  }
  nav(input: NavInput): boolean { if (input !== 'up' && input !== 'down') return this.buttons.nav(input); this.bill.scrollBy({ top: (input === 'up' ? -1 : 1) * this.bill.clientHeight * 0.4, behavior: 'smooth' }); return true; }
  prompts(): PromptDef[] { return [{ nav: 'ok', label: 'Do it', only: 'keys' }, { nav: 'left', label: 'Choose' }]; }
}
