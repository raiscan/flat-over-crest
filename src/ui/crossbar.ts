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
  constructor(private ctx: Ctx, private on: CrossbarEvents) { this.el.append(this.rows, this.strip); }
  get shelf(): Shelf | undefined { return this.shelves[this.index]; }
  get tile(): Tile | undefined { return this.shelf?.tiles[this.place]; }
  private get place(): number { const s = this.shelf; if (!s) return 0; const i = s.tiles.findIndex(t => t.id === (this.at.get(s.id) ?? s.from)); return Math.max(0, i); }

  /** other shelves, or the same with other things on them: whoever was somewhere is still there, if there is such a place */
  set(shelves: readonly Shelf[]): void {
    const was = this.shelf?.id; this.shelves = shelves; this.index = Math.max(0, shelves.findIndex(s => s.id === was)); clear(this.rows);
    this.rowEls = shelves.map((s, i) => { const el = h('button', `cross-row ${s.cls ?? ''}`, h('span', 'k', s.name, s.note ? h('small', '', s.note) : null), h('span', 'v', s.mark ?? null)); el.type = 'button'; el.addEventListener('click', () => this.turn(i)); this.rows.appendChild(el); return el; });
    this.lay();
  }
  /** goes to a shelf, and to a thing on it */
  go(shelf: string, tile?: string): void { const i = this.shelves.findIndex(s => s.id === shelf); if (i < 0) return; this.index = i; if (tile !== undefined) this.at.set(shelf, tile); this.lay(); }

  private turn(i: number): void { const n = this.shelves.length; if (!n || i === this.index) return; this.index = (i + n) % n; this.ctx.host.sound('move'); this.lay(); }
  private step(i: number): void { const s = this.shelf; if (!s || !s.tiles[i] || i === this.place) return; this.at.set(s.id, s.tiles[i]!.id); this.ctx.host.sound('move'); this.mark(); }
  private lay(): void {
    const s = this.shelf; clear(this.strip); this.tileEls = (s?.tiles ?? []).map((t, i) => {
      const el = h('button', `cross-tile ${t.cls ?? ''}`, t.face ? h('div', 'face', t.face()) : null, h('b', '', t.name), t.note ? h('small', '', t.note) : null, t.mark ? h('span', 'mark', t.mark) : null); el.type = 'button';
      el.addEventListener('click', () => { if (i !== this.place) this.step(i); else this.press(); }); return el;
    }); add(this.strip, this.tileEls); this.rowEls.forEach((e, i) => toggle(e, 'is-on', i === this.index)); this.mark();
  }
  private mark(): void {
    const s = this.shelf; if (!s) return; const { place } = this; this.tileEls.forEach((e, i) => toggle(e, 'is-focus', i === place));
    const row = this.rowEls[this.index], tile = this.tileEls[place]; if (row) keep(this.rows, row, 'scrollTop', 'offsetTop', 'offsetHeight', 'clientHeight'); if (tile) keep(this.strip, tile, 'scrollLeft', 'offsetLeft', 'offsetWidth', 'clientWidth'); this.on.focus(s, s.tiles[place]);
  }
  private press(): void { const s = this.shelf, t = this.tile; if (s && t) { this.ctx.host.sound('select'); this.on.ok(s, t); } }

  nav(input: NavInput): boolean {
    if (input === 'up') this.turn(this.index - 1); else if (input === 'down') this.turn((this.index + 1) % Math.max(1, this.shelves.length)); else if (input === 'left') this.step(this.place - 1); else if (input === 'right') this.step(this.place + 1); else if (input === 'ok') this.press(); else return false; return true;
  }
}
/** the chosen one in sight, with one more beside it */
function keep(box: any, el: any, scroll: string, from: string, long: string, room: string): void { const a = el[from] - el[long], b = el[from] + 2 * el[long] - box[room]; if (box[scroll] > a) box[scroll] = Math.max(0, a); else if (box[scroll] < b) box[scroll] = b; }

export const CROSSBAR_CSS = css`
.foc-cross button { text-align: left; color: inherit; pointer-events: auto; }
.cross-rows { position: absolute; left: 0; top: 0; bottom: 0; width: 430u; overflow-y: auto; scrollbar-width: none; pointer-events: auto; padding: 0 0 30u; }
.cross-rows::-webkit-scrollbar, .cross-tiles::-webkit-scrollbar { display: none; }
.cross-row { position: relative; display: flex; align-items: center; width: 100%; min-height: 62u; padding: 6u 16u 6u 20u; border-bottom: var(--hairline) solid var(--faint); opacity: .72; transition: opacity .15s; }
.cross-row::before { content: ''; position: absolute; left: 0; top: 10u; bottom: 10u; width: 6u; background: var(--sig); transform: scaleY(0); transition: transform .18s var(--ease); }
.cross-row.is-on { opacity: 1; background: linear-gradient(90deg, rgba(243,240,232,.13), rgba(243,240,232,.02)); } .cross-row.is-on::before { transform: scaleY(1); }
.cross-row .k { flex: 1; min-width: 0; font: 600 33u/1.05 'FOC Cond', sans-serif; letter-spacing: .02em; } .cross-row .k small { display: block; margin-top: 2u; font: 400 20u/1.15 'FOC Text', sans-serif; letter-spacing: 0; color: var(--dim); }
.cross-row .v { font: 600 25u/1 'FOC Cond', sans-serif; color: var(--dim); }
.cross-tiles { position: absolute; left: 470u; right: 0; bottom: 0; display: flex; gap: 14u; overflow-x: auto; scrollbar-width: none; pointer-events: auto; }
.cross-tile { position: relative; flex: none; width: 320u; min-height: 124u; padding: 14u 18u 12u; background: rgba(9,11,12,.8); border-top: 5u solid transparent; transition: background .15s; }
.cross-tile.is-focus { border-color: var(--sig); background: rgba(30,32,33,.94); }
.cross-tile b { display: block; font: 600 30u/1.05 'FOC Cond', sans-serif; letter-spacing: .02em; } .cross-tile small { display: block; margin-top: 4u; font-size: 20u; line-height: 1.2; color: var(--dim); }
.cross-tile .mark { position: absolute; right: 14u; top: 12u; font: 600 24u/1.1 'FOC Cond', sans-serif; color: var(--sig); }
`;
