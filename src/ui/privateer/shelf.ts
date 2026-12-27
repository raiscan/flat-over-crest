/** The mantelpiece: a cup for every class, an album with every car that has stood in the garage, and what all of it has cost. */
import { CLASSES, levelFor } from '../../shared/privateer/events.ts';
import { LINES, forSale } from '../../shared/privateer/cars.ts';
import { nameOf } from '../../shared/privateer/motor.ts';
import type { RallyCar } from '../../contracts.ts';
import type { PromptDef } from '../core.ts';
import { add, clear, h } from '../dom.ts';
import { trophy } from '../glyphs.ts';
import { distance } from '../format.ts';
import type { NavInput } from '../types.ts';
import { READ, leaf, long, facts, finished, many, placeWord, pounds, signed, star, type Page, type Shell } from './kit.ts';

export class ShelfPage implements Page {
  readonly el = h('div', 'pv-page pv-shelfpage');
  constructor(private sh: Shell) {}
  enter(): void {
    const { book, ctx } = this.sh, { units } = ctx.settings(), far = (miles: number) => distance(miles * 1609, units), sums = (p: keyof typeof book.sums) => book.sums[p] ?? 0, all = Object.keys(LINES).filter(id => forSale().includes(id as RallyCar) || book.album[id as RallyCar] !== undefined) as RallyCar[], had = all.filter(id => book.album[id] !== undefined).length;
    const how = (c: (typeof CLASSES)[number]) => { const best = book.best[c.id], won = book.won[c.id] ?? 0; return won > 1 ? `Won ${many(won, 'time').replace('two times', 'twice')}` : won ? 'Won' : best ? `Best place: ${placeWord(best)}` : CLASSES.indexOf(c) < book.open ? 'Still to be won' : `After ${finished(CLASSES[CLASSES.indexOf(c) - 1]!)}`; };
    clear(this.el); add(this.el, [
      h('div', 'pv-shelf', ...CLASSES.map(c => { const best = book.best[c.id] ?? 9; return h('div', '', trophy(best < 4 ? ((4 - best) as 1 | 2 | 3) : 0)); })),
      h('div', 'pv-labels', ...CLASSES.map(c => h('div', '', h('b', '', levelFor(c).rally.name, book.honoured(c) ? star() : null), h('small', '', how(c))))),
      h('div', 'pv-album', h('div', 'pv-head', h('span', '', 'The album'), h('b', '', `${had} of ${all.length} cars`)), h('div', 'cars', ...all.map(id => { const miles = book.album[id]; return h('div', miles === undefined ? 'no' : '', h('span', '', nameOf(id)), miles === undefined ? null : h('b', '', miles < 0.1 ? 'not driven yet' : far(miles))); }))),
      h('div', 'pv-sums', h('div', 'pv-head', h('span', '', 'What it has cost so far'), h('b', '', many(book.week, 'week'))), facts([
        { k: 'Prizes', v: signed(sums('prizes')) }, { k: 'Mr Frost\u2019s wages', v: signed(sums('wages')) }, { k: 'Cars, bought and sold', v: signed(sums('cars')) }, { k: 'Parts', v: signed(sums('parts')) }, { k: 'Mending', v: signed(sums('mending')) }, { k: 'Entries and examiners', v: signed(sums('fees')) }, { k: 'In the tin', v: pounds(book.money) }])),
    ]);
  }
  private get list() { return this.el.querySelector<HTMLElement>('.cars')!; }
  nav(key: NavInput): boolean { return (key === 'up' || key === 'down') && leaf(this.list, key === 'up' ? -1 : 1); }
  prompts(): PromptDef[] { return long(this.list) ? [READ] : []; }
}
