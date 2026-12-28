/**
 * A list down the left whose rows have a strip of things along the foot. Up and down change the row, left and right walk along the strip that belongs to it, with an arrow at
 * either end for as long as there is more. Every row remembers where one was. What stands in the middle, and the card beside it, are the business of the page.
 */
import type { Ctx } from './core.ts';
import { css } from './css.ts';
import { add, clear, h, toggle, type Child } from './dom.ts';
import { Rows, arrow, type Line, type Row } from './privateer/kit.ts';
import type { NavInput } from './types.ts';

export interface Tile {
  id: string; /** big */ name: string; /** small, under it */ note?: string; /** in the corner: a price, a tick */ mark?: Child;
  /** drawn above the words, each time the shelf is laid out */ face?: () => Child; cls?: string;
}
export interface Shelf {
  id: string; name: string; note?: string; /** before the name */ mark?: Child; /** at the end of the row */ v?: Child; cls?: string; tiles: readonly Tile[];
  /** the tile one meets first: the car one owns, the step that comes next */ from?: string;
}
export interface CrossbarEvents { /** another thing is looked at */ focus(shelf: Shelf, tile: Tile | undefined): void; /** it has been pressed */ ok(shelf: Shelf, tile: Tile): void }

export class Crossbar {
  readonly el = h('div', 'foc-cross'); readonly rows: Rows; private foot = h('div', 'cross-foot'); private strip = h('div', 'cross-tiles'); private ends: HTMLElement[];
  private shelves: readonly Shelf[] = []; private index = 0; private at = new Map<string, string>(); private tileEls: HTMLElement[] = [];
  constructor(private ctx: Ctx, private on: CrossbarEvents) {
    this.rows = new Rows(ctx, { focus: l => this.lay(l), ok: l => { if (l.ok) { ctx.host.sound('select'); l.ok(); } else this.press(); } });
    this.ends = ([-1, 1] as const).map(d => arrow(d, () => { if (this.shelf && this.rows.line?.id !== this.shelf.id) this.rows.at(this.shelf.id); if (this.step(this.place + d)) ctx.host.sound('move'); }));
    this.foot.append(this.ends[0]!, this.strip, this.ends[1]!); this.el.append(this.rows.el, this.foot);
    // Fingers and a trackpad can pan in either list. A plain wheel runs along the shelf too.
    this.strip.addEventListener('wheel', e => {
      if (e.ctrlKey || e.shiftKey || e.deltaX || !e.deltaY || this.strip.scrollWidth <= this.strip.clientWidth) return;
      e.preventDefault(); this.strip.scrollLeft += e.deltaY * (e.deltaMode === 2 ? this.strip.clientWidth : e.deltaMode ? this.strip.clientHeight / 3 : 1);
    }, { passive: false });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.reveal()).observe(this.strip);
  }
  get shelf(): Shelf | undefined { return this.shelves[this.index]; }
  get tile(): Tile | undefined { return this.shelf?.tiles[this.place]; }
  private get place(): number {
    const s = this.shelf; if (!s) return 0;
    const id = this.at.get(s.id), i = s.tiles.findIndex(t => t.id === id);
    return i >= 0 ? i : Math.max(0, s.tiles.findIndex(t => t.id === s.from));
  }

  /** other shelves, or the same with other things on them: whoever was somewhere is still there, if there is such a place. `above`: rows of their own at the top of the list */
  set(shelves: readonly Shelf[], above: Row[] = []): void {
    const was = this.shelf?.id; this.shelves = shelves; this.index = Math.max(0, shelves.findIndex(s => s.id === was));
    this.rows.set([...above, ...shelves.map((s): Line => ({ id: s.id, k: s.name, note: s.note, mark: s.mark, v: s.v, cls: s.cls, strip: true, turn: d => this.step(this.place + d) }))]);
    if (!shelves.length) clear(this.strip);
  }
  /** goes to a shelf, and to a thing on it */
  go(shelf: string, tile?: string): void { if (!this.shelves.some(s => s.id === shelf)) return; if (tile !== undefined) this.at.set(shelf, tile); this.rows.at(shelf); }

  private step(i: number): boolean { const s = this.shelf; if (!s || !s.tiles[i] || i === this.place) return false; this.at.set(s.id, s.tiles[i]!.id); this.mark(); return true; }
  /** a row without things of its own leaves the strip as it was, and out of reach */
  private lay(l: Line): void {
    const i = this.shelves.findIndex(s => s.id === l.id), s = this.shelves[i >= 0 ? this.index = i : this.index]; toggle(this.foot, 'off', i < 0);
    clear(this.strip); this.strip.scrollLeft = 0; this.tileEls = (s?.tiles ?? []).map((t, i) => {
      const el = h('button', `cross-tile ${t.cls ?? ''}`, t.face ? h('div', 'face', t.face()) : null, h('b', '', t.name), t.note ? h('small', '', t.note) : null, t.mark ? h('span', 'mark', t.mark) : null); el.type = 'button';
      el.addEventListener('click', () => { if (this.rows.line?.id !== s!.id) this.rows.at(s!.id); if (i === this.place) this.press(); else if (this.step(i)) this.ctx.host.sound('move'); }); return el;
    }); add(this.strip, this.tileEls); this.mark();
  }
  private mark(): void {
    const s = this.shelf; if (!s) return; const { place } = this; this.tileEls.forEach((e, i) => { toggle(e, 'is-focus', i === place); e.setAttribute('aria-pressed', String(i === place)); });
    toggle(this.ends[0]!, 'end', place <= 0); toggle(this.ends[1]!, 'end', place >= s.tiles.length - 1); this.reveal(); this.on.focus(s, s.tiles[place]);
  }
  private reveal(): void {
    const tile = this.tileEls[this.place], { strip } = this; if (!tile) return;
    // leave a neighbour in sight, or a sliver when the window is too small for three
    const start = tile.offsetLeft, length = tile.offsetWidth, room = strip.clientWidth, edge = Math.min(length, Math.max(0, (room - length) / 2));
    strip.scrollLeft = Math.max(0, Math.min(start - edge, Math.max(strip.scrollLeft, start + length + edge - room)));
  }
  private press(): void { const s = this.shelf, t = this.tile; if (s && t) { this.ctx.host.sound('select'); this.on.ok(s, t); } }

  nav(input: NavInput): boolean { return this.rows.nav(input); }
}

export const CROSSBAR_CSS = css`
.foc-cross { position: absolute; inset: 0; pointer-events: none; }
.cross-foot { position: absolute; left: var(--by); right: 0; bottom: 0; display: flex; align-items: stretch; gap: 6u; }
.cross-foot > .chev { flex: none; width: 34u; height: auto; } .cross-foot > .chev:not(.end) { opacity: 1; } .cross-foot > .chev.end { opacity: .16; }
.cross-foot.off > .chev { opacity: .16; } .cross-foot.off .cross-tile { opacity: .62; }
.cross-tiles { flex: 1; min-width: 0; position: relative; display: flex; gap: 12u; overflow: auto hidden; touch-action: pan-x; overscroll-behavior: contain; pointer-events: auto; scrollbar-width: none; } .cross-tiles::-webkit-scrollbar { display: none; }
.cross-tile { position: relative; flex: none; width: 320u; min-height: 116u; display: grid; grid-template-columns: 1fr auto; grid-template-rows: 1fr auto auto; align-items: center; gap: 5u 10u; padding: 10u 18u 14u; text-align: left; color: inherit; pointer-events: auto; background: rgba(10,12,13,.88); border-top: 5u solid var(--hair); transition: background .15s; }
.cross-tile.is-focus { border-color: var(--sig); background: #303131; }
.cross-tile .face { grid-area: 1 / 1 / 2 / -1; }
.cross-tile b { grid-area: 2 / 1 / 3 / -1; font: 600 31u/1.06 'FOC Cond', sans-serif; letter-spacing: .012em; }
.cross-tile small { grid-area: 3 / 1; font-size: 21u; line-height: 1.12; color: var(--dim); }
.cross-tile .mark { grid-area: 3 / 2; font: 600 26u/1.1 'FOC Cond', sans-serif; white-space: nowrap; }
.cross-tile.is-focus .mark { color: var(--sig); }
@media (hover:hover) { .cross-tile:not(.is-focus):hover { background: #222426; border-color: var(--ink); } }
.foc.compact .cross-foot { gap: 3u; } .foc.compact .cross-foot > .chev { width: 24u; } .foc.compact .cross-tiles { gap: 9u; } .foc.compact .cross-tile { width: 278u; min-height: 88u; padding: 5u 12u 9u; gap: 3u 8u; }
.foc.compact .cross-tile b { font-size: 26u; } .foc.compact .cross-tile small { font-size: 19u; } .foc.compact .cross-tile .mark { font-size: 22u; }
`;
