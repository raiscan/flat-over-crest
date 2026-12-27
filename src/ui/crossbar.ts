/**
 * A crossbar: shelves down the left, and the things on the chosen one side by side along the foot. Up and down change the shelf, left and right the thing, and every
 * shelf remembers where one was. What stands in the middle, and the card beside it, are the business of the page.
 */
import type { Ctx } from './core.ts';
import { css } from './css.ts';
import { add, clear, h, toggle, type Child } from './dom.ts';
import type { NavInput } from './types.ts';

export interface Tile {
  id: string; /** big */ name: string; /** small, under it */ note?: string; /** in the corner: a price, a tick */ mark?: Child;
  /** drawn above the words, each time the shelf is laid out */ face?: () => Child; cls?: string;
}
export interface Shelf {
  id: string; name: string; note?: string; mark?: Child; cls?: string; tiles: readonly Tile[];
  /** the tile one meets first: the car one owns, the step that comes next */ from?: string;
}
export interface CrossbarEvents { /** another thing is looked at */ focus(shelf: Shelf, tile: Tile | undefined): void; /** it has been pressed */ ok(shelf: Shelf, tile: Tile): void }

export class Crossbar {
  readonly el = h('div', 'foc-cross'); private rows = h('div', 'cross-rows'); private strip = h('div', 'cross-tiles');
  private shelves: readonly Shelf[] = []; private index = 0; private at = new Map<string, string>(); private rowEls: HTMLElement[] = []; private tileEls: HTMLElement[] = [];
  constructor(private ctx: Ctx, private on: CrossbarEvents) {
    this.el.append(this.rows, this.strip);
    // Fingers and a trackpad can pan in either list. A plain wheel runs along the shelf too.
    this.strip.addEventListener('wheel', e => {
      if (e.ctrlKey || e.shiftKey || e.deltaX || !e.deltaY || this.strip.scrollWidth <= this.strip.clientWidth) return;
      e.preventDefault(); this.strip.scrollLeft += e.deltaY * (e.deltaMode === 2 ? this.strip.clientWidth : e.deltaMode ? this.strip.clientHeight / 3 : 1);
    }, { passive: false });
    if (typeof ResizeObserver !== 'undefined') { const observer = new ResizeObserver(() => this.reveal()); observer.observe(this.rows); observer.observe(this.strip); }
  }
  get shelf(): Shelf | undefined { return this.shelves[this.index]; }
  get tile(): Tile | undefined { return this.shelf?.tiles[this.place]; }
  private get place(): number {
    const s = this.shelf; if (!s) return 0;
    const id = this.at.get(s.id), i = s.tiles.findIndex(t => t.id === id);
    return i >= 0 ? i : Math.max(0, s.tiles.findIndex(t => t.id === s.from));
  }

  /** other shelves, or the same with other things on them: whoever was somewhere is still there, if there is such a place */
  set(shelves: readonly Shelf[]): void {
    const was = this.shelf?.id, scroll = this.rows.scrollTop; this.shelves = shelves; this.index = Math.max(0, shelves.findIndex(s => s.id === was)); clear(this.rows);
    this.rowEls = shelves.map((s, i) => { const el = h('button', `cross-row ${s.cls ?? ''}`, h('span', 'k', s.name, s.note ? h('small', '', s.note) : null), h('span', 'v', s.mark ?? null)); el.type = 'button'; el.addEventListener('click', () => this.turn(i)); this.rows.appendChild(el); return el; });
    this.rows.scrollTop = scroll; this.lay();
  }
  /** goes to a shelf, and to a thing on it */
  go(shelf: string, tile?: string): void { const i = this.shelves.findIndex(s => s.id === shelf); if (i < 0) return; this.index = i; if (tile !== undefined) this.at.set(shelf, tile); this.lay(); }

  private turn(i: number): void { const n = this.shelves.length; if (n < 2 || (i + n) % n === this.index) return; this.index = (i + n) % n; this.ctx.host.sound('move'); this.lay(); }
  private step(i: number): void { const s = this.shelf; if (!s || !s.tiles[i] || i === this.place) return; this.at.set(s.id, s.tiles[i]!.id); this.ctx.host.sound('move'); this.mark(); }
  private lay(): void {
    const s = this.shelf; clear(this.strip); this.strip.scrollLeft = 0; this.tileEls = (s?.tiles ?? []).map((t, i) => {
      const el = h('button', `cross-tile ${t.cls ?? ''}`, t.face ? h('div', 'face', t.face()) : null, h('b', '', t.name), t.note ? h('small', '', t.note) : null, t.mark ? h('span', 'mark', t.mark) : null); el.type = 'button';
      el.addEventListener('click', () => { if (i !== this.place) this.step(i); else this.press(); }); return el;
    }); add(this.strip, this.tileEls); this.rowEls.forEach((e, i) => choose(e, 'is-on', i === this.index)); this.mark();
  }
  private mark(): void {
    const s = this.shelf; if (!s) return; const { place } = this; this.tileEls.forEach((e, i) => choose(e, 'is-focus', i === place));
    this.reveal(); this.on.focus(s, s.tiles[place]);
  }
  private reveal(): void {
    const row = this.rowEls[this.index], tile = this.tileEls[this.place];
    if (row) this.rows.scrollTop = keep(this.rows.scrollTop, row.offsetTop, row.offsetHeight, this.rows.clientHeight);
    if (tile) this.strip.scrollLeft = keep(this.strip.scrollLeft, tile.offsetLeft, tile.offsetWidth, this.strip.clientWidth);
  }
  private press(): void { const s = this.shelf, t = this.tile; if (s && t) { this.ctx.host.sound('select'); this.on.ok(s, t); } }

  nav(input: NavInput): boolean {
    if (input === 'up') this.turn(this.index - 1); else if (input === 'down') this.turn(this.index + 1); else if (input === 'left') this.step(this.place - 1); else if (input === 'right') this.step(this.place + 1); else if (input === 'ok') this.press(); else return false; return true;
  }
}
function choose(el: HTMLElement, cls: string, on: boolean): void { toggle(el, cls, on); el.setAttribute('aria-pressed', String(on)); }
/** Leave a neighbour in sight, or a sliver when the window is too small for three. */
function keep(scroll: number, start: number, length: number, room: number): number {
  const edge = Math.min(length, Math.max(0, (room - length) / 2));
  return Math.max(0, Math.min(start - edge, Math.max(scroll, start + length + edge - room)));
}

export const CROSSBAR_CSS = css`
.foc-cross { position: absolute; inset: 0; --rail: 408u; pointer-events: none; }
.foc-cross button { text-align: left; color: inherit; pointer-events: auto; }
.cross-rows, .cross-tiles { position: absolute; bottom: 0; overscroll-behavior: contain; pointer-events: auto; scrollbar-width: thin; scrollbar-color: rgba(243,240,232,.34) transparent; }
.cross-rows { left: 0; top: 0; width: var(--rail); overflow: hidden auto; touch-action: pan-y; padding-right: 10u; }
.cross-row { position: relative; display: flex; gap: 12u; align-items: center; width: 100%; min-height: 66u; padding: 8u 18u 8u 22u; border-bottom: var(--hairline) solid rgba(243,240,232,.16); }
.cross-row::before { content: ''; position: absolute; left: 0; top: 8u; bottom: 8u; width: 6u; background: var(--sig); transform: scaleY(0); transition: transform .18s var(--ease); }
.cross-row.is-on { background: linear-gradient(90deg, rgba(243,240,232,.19), rgba(243,240,232,.05)); } .cross-row.is-on::before { transform: scaleY(1); }
.cross-row .k { flex: 1; min-width: 0; font: 600 33u/1.05 'FOC Cond', sans-serif; letter-spacing: .02em; opacity: .8; }
.cross-row.is-on .k { opacity: 1; color: var(--sig); }
.cross-row .k small { display: block; margin-top: 3u; font: 400 20u/1.15 'FOC Text', sans-serif; letter-spacing: 0; color: var(--dim); }
.cross-row .v { font: 600 25u/1 'FOC Cond', sans-serif; color: var(--dim); } .cross-row .v:empty { display: none; }

.cross-tiles { left: calc(var(--rail) + 32u); right: 0; display: flex; gap: 12u; overflow: auto hidden; touch-action: pan-x; }
.cross-tile { position: relative; flex: none; width: 320u; min-height: 116u; display: grid; grid-template-columns: 1fr auto; grid-template-rows: 1fr auto auto; align-items: center; gap: 5u 10u; padding: 10u 18u 14u; background: rgba(10,12,13,.88); border-top: 5u solid var(--hair); transition: background .15s; }
.cross-tile.is-focus { border-color: var(--sig); background: #303131; }
.cross-tile .face { grid-area: 1 / 1 / 2 / -1; }
.cross-tile b { grid-area: 2 / 1 / 3 / -1; font: 600 31u/1.06 'FOC Cond', sans-serif; letter-spacing: .012em; }
.cross-tile small { grid-area: 3 / 1; font-size: 21u; line-height: 1.12; color: var(--dim); }
.cross-tile .mark { grid-area: 3 / 2; font: 600 26u/1.1 'FOC Cond', sans-serif; white-space: nowrap; }
.cross-tile.is-focus .mark { color: var(--sig); }
@media (hover:hover) { .cross-row:not(.is-on):hover { background: rgba(243,240,232,.1); } .cross-tile:not(.is-focus):hover { background: #222426; border-color: var(--ink); } }
.foc.compact .foc-cross { --rail: 300u; } .foc.compact .cross-row { min-height: 58u; padding: 7u 12u 7u 16u; } .foc.compact .cross-row .k { font-size: 27u; }
.foc.compact .cross-tiles { left: calc(var(--rail) + 18u); gap: 9u; } .foc.compact .cross-tile { width: 278u; min-height: 88u; padding: 5u 12u 9u; gap: 3u 8u; }
.foc.compact .cross-tile b { font-size: 26u; } .foc.compact .cross-tile small { font-size: 19u; } .foc.compact .cross-tile .mark, .foc.compact .cross-row .v { font-size: 22u; }
`;
