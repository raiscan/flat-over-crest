/** What the privateer's pages are made of: a list on the left, a card on the right with buttons that ask once more before anything dear, and the figures. One gets about in the same way on all of them. */
import { hillById } from '../../shared/climb.ts';
import { isStrip, wordFor } from '../../shared/strip.ts';
import type { StageSpec } from '../../contracts.ts';
import { suits } from '../../shared/fit.ts';
import { SIGNATURES, levelFor, type Class } from '../../shared/privateer/events.ts';
import type { Kind, Privateer } from '../../game/privateer.ts';
import type { Motor } from '../../shared/privateer/motor.ts';
import type { Ctx, PromptDef } from '../core.ts';
import { add, clear, h, s, toggle, type Child } from '../dom.ts';
import { LOOK_NAME, distance, placeWord } from '../format.ts';
import { icon } from '../glyphs.ts';
import type { NavInput } from '../types.ts';

export type Tab = 'map' | 'dealer' | 'tuner' | 'cups' | 'desk' | 'paper' | 'garage' | 'setup' | 'calendar' | 'events' | 'bank' | 'line' | 'service' | 'over' | 'shelf';
export const canPractise = (sh: Shell) => !!sh.practise && !!sh.book.motor && !sh.book.event && !sh.book.noPicture;
export interface Shell { ctx: Ctx; practise?(test?: string): void; book: Privateer; /** another page, and the row somebody has come for */ go(tab: Tab, row?: string): void; /** the start line, for this */ line(kind: Kind, id: string): void; /** something has been bought, sold or mended: money and prompts again */ changed(): void; /** this car stands behind the page */ show(m: Motor | null): void; /** all of it from the beginning */ renew(): void }
export interface Page {
  readonly el: HTMLElement; enter(row?: string): void; leave?(): void; /** the shoulders never come here: they belong to the headings */ nav(input: NavInput): boolean;
  /** made with `foot`; the way back from the list and the headings are added outside */ prompts(): PromptDef[];
  /** the marker is on the right: Back leads to the list first */ readonly deep?: boolean;
}
/** The line at the foot. What moves, what changes, what is done and what leads back stand in this order on every page */
export const foot = (says: Partial<Record<'up' | 'left' | 'ok' | 'back', string | false>>): PromptDef[] => (['up', 'left', 'ok', 'back'] as const).flatMap(nav => (says[nav] ? [{ nav, label: says[nav], ...(nav === 'back' ? {} : { only: 'keys' as const }) }] : []));

export const pounds = (n: number): string => `${n < 0 ? '\u2212' : ''}\u00a3${Math.abs(Math.round(n)).toLocaleString('en-GB')}`;
export const signed = (n: number): string => (n > 0 ? '+' : '') + pounds(n);
export const many = (n: number, one: string, more = one + 's'): string => `${n === 0 ? 'no' : n === 1 ? 'one' : n < 10 ? ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n - 2] : n} ${n === 1 ? one : more}`;
/** what opens the class above this one */
export const finished = (below: Class): string => { const { name } = levelFor(below).rally; return many(SIGNATURES, `finished ${name}`, `finished ${name.replace(/y$/, 'ie')}s`); };
/** 'one, two and three' */
export const listed = (all: readonly string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
export const capital = (t: string): string => t.slice(0, 1).toUpperCase() + t.slice(1);
/** what is under the wheels there */
export const groundOf = (r: StageSpec): string => r.place === 'dunes' || r.place === 'storm' ? 'sand' : r.place === 'salt' ? 'salt' : r.place === 'medina' ? 'hard earth' : ({ gravel: 'gravel', road: 'tarmac', snow: 'snow' })[suits(r).tyres];
/** a length of the strip is called by its miles or its metres */
export const roadName = (r: StageSpec, units: 'mph' | 'kmh'): string => isStrip(r) ? wordFor(r, units === 'mph') : r.name;
export const roadLine = (r: StageSpec, units: 'mph' | 'kmh'): string => isStrip(r) ? `Concrete, dead straight, ${LOOK_NAME[r.look].toLowerCase()}` : r.hill ? `${hillById(r.id)?.going}, ${LOOK_NAME[r.look].toLowerCase()}` : `${distance(r.length, units)} of ${groundOf(r)}, ${LOOK_NAME[r.look].toLowerCase()}`;
export { placeWord };

export interface Line {
  id: string; k: Child; /** small, under it */ note?: string; v?: Child; /** drawn before the words */ mark?: Child; cls?: string;
  /** left and right change it; false: there was nothing more on that side */ turn?: (dir: -1 | 1) => void | boolean; /** its arrows are at the ends of the strip */ strip?: boolean;
  /** what the card shows */ card?: () => Sheet;
  /** pressed, when there is no card with buttons */ ok?: () => void;
}
export interface Sheet { body: Child[]; buttons?: Press[] }
export type Row = Line | { head: string; right?: string };
const isLine = (r: Row): r is Line => 'id' in r;
export const arrow = (dir: -1 | 1, act: () => void): HTMLButtonElement => { const b = h('button', 'chev', icon(dir < 0 ? 'left' : 'right')); b.type = 'button'; b.addEventListener('click', e => { e.stopPropagation(); act(); }); return b; };

/** The list on the left of every page. Up and down move, left and right change what the row has to change. With a mouse a row is clicked, not only passed over: on the way to the card nobody loses it */
export class Rows {
  readonly el = h('div', 'pv-rows');
  private lines: Line[] = []; private els: HTMLElement[] = []; index = 0;
  /** `hover`: rows that lead somewhere follow the mouse, as in the main menu */
  constructor(private ctx: Ctx, private on: { focus?: (l: Line) => void; ok: (l: Line) => void }, private hover = false) {
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.reveal()).observe(this.el);
    this.el.addEventListener('scroll', () => toggle(this.el, 'above', this.el.scrollTop > 3), { passive: true });
  }
  set(rows: Row[]): void {
    const was = this.lines[this.index]?.id, at = this.index, scroll = this.el.scrollTop; clear(this.el); this.lines = []; this.els = [];
    for (const r of rows) {
      if (!isLine(r)) { this.el.appendChild(h('div', 'pv-head', h('span', '', r.head), r.right ? h('b', '', r.right) : null)); continue; }
      const i = this.lines.length, { ctx } = this, end = (dir: -1 | 1) => (r.turn && !r.strip ? arrow(dir, () => { this.focus(i, false); this.turn(dir); }) : null);
      const el = h('div', `pv-row ${r.cls ?? ''}`, r.mark ? h('div', 'm', r.mark) : null, h('div', 'k', r.k, r.note ? h('small', '', r.note) : null), h('div', 'v', end(-1), r.v ?? null, end(1)));
      if (this.hover) el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.focus(i, false); });
      el.addEventListener('click', () => { this.focus(i); if (this.hover || (r.ok && !r.card)) { ctx.host.sound('select'); this.on.ok(r); } });
      this.lines.push(r); this.els.push(el); this.el.appendChild(el);
    }
    const same = this.lines.findIndex(l => l.id === was); this.el.scrollTop = scroll; this.focus(same >= 0 ? same : Math.min(at, Math.max(0, this.lines.length - 1)), false);
  }
  get line(): Line | undefined { return this.lines[this.index]; }
  at(id?: string): void { const i = this.lines.findIndex(l => l.id === id); if (i >= 0) this.focus(i, false); }
  focus(i: number, sound = true): void {
    const n = this.lines.length; if (!n) return; i = (i + n) % n; if (sound && i !== this.index) this.ctx.host.sound('move'); this.index = i; this.els.forEach((e, k) => toggle(e, 'is-focus', k === i));
    this.reveal(); this.on.focus?.(this.lines[i]!);
  }
  private reveal(): void {
    const el = this.els[this.index], box = this.el; if (!el) return; const top = el.offsetTop, height = el.offsetHeight, room = box.clientHeight;
    const edge = Math.min(height, Math.max(0, (room - height) / 2));
    box.scrollTop = this.index === 0 ? 0 : Math.max(0, Math.min(top - edge, Math.max(box.scrollTop, top + height + edge - room)));
  }
  turn(dir: -1 | 1): void { if (this.line?.turn?.(dir) !== false) this.ctx.host.sound('move'); }
  nav(input: NavInput): boolean {
    const l = this.line; if (input === 'up') this.focus(this.index - 1); else if (input === 'down') this.focus(this.index + 1);
    else if (input === 'left' || input === 'right') { if (l?.turn) this.turn(input === 'left' ? -1 : 1); } else if (input === 'ok' && l) this.on.ok(l); else return false; return true;
  }
}

export interface Press { label: string; /** OK in the list only lights it up: it costs money or time */ step?: boolean; act: () => void; /** asked before it is done */ sure?: string; /** grey, with the reason in the label */ off?: boolean; /** minutes it takes */ plan?: number; cls?: string }
export class Buttons {
  readonly el = h('div', 'pv-buttons'); private items: Press[] = []; private els: HTMLButtonElement[] = []; private index = 0; private armed = -1; live = false;
  /** the button that would be pressed now */ on: ((b: Press | undefined) => void) | null = null; /** a click has made one ask */ asked: (() => void) | null = null;
  constructor(private ctx: Ctx) {}
  get count(): number { return this.items.length; }
  /** nothing would happen if it were pressed now */ get dead(): boolean { return !!this.items[this.index]?.off; }
  /** it asks once more */ get asks(): boolean { const b = this.items[this.index]; return !!(b?.sure || b?.step); }
  set(items: Press[] = []): void { clear(this.el); this.items = items; this.armed = -1; this.index = Math.max(0, items.findIndex(b => !b.off)); this.els = items.map((b, i) => { const el = h('button', 'pv-press' + (b.off ? ' off' : '') + (b.cls ? ' ' + b.cls : ''), b.label); el.type = 'button'; el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.on?.(b); }); el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.draw(); }); el.addEventListener('click', e => { e.stopPropagation(); if (this.index !== i) { this.calm(); this.index = i; } this.draw(); /* the clock shows what this one takes */ this.press(); if (this.armed === i) this.asked?.(); }); this.el.appendChild(el); return el; }); this.draw(); }
  focus(on: boolean): void { this.live = on; if (!on) this.calm(); this.draw(); }
  private calm(): void { if (this.armed >= 0) { this.els[this.armed]!.textContent = this.items[this.armed]!.label; toggle(this.els[this.armed]!, 'armed', false); this.armed = -1; } }
  private draw(): void { this.els.forEach((e, i) => toggle(e, 'is-focus', this.live && i === this.index)); this.on?.(this.items[this.index]); }
  /** true: it has been done, and not only asked */
  press(): boolean {
    const b = this.items[this.index]; if (!b) return false; if (b.off) { this.ctx.host.sound('back'); return false; }
    if (b.sure && this.armed !== this.index) { this.calm(); this.armed = this.index; this.els[this.index]!.textContent = b.sure; toggle(this.els[this.index]!, 'armed', true); this.ctx.host.sound('move'); return false; }
    this.ctx.host.sound('select'); this.armed = -1; b.act(); return true;
  }
  nav(input: NavInput): boolean {
    const n = this.items.length, dir = input === 'left' || input === 'up' ? -1 : input === 'right' || input === 'down' ? 1 : 0;
    if (dir) { if (n < 2) return true; this.calm(); this.index = (this.index + dir + n) % n; this.ctx.host.sound('move'); this.draw(); } else if (input === 'ok') this.press(); else return false; return true;
  }
}

/** more to say than there is room for: up and down read on */
export const long = (body: HTMLElement): boolean => body.scrollHeight > body.clientHeight + 6;
export function leaf(body: HTMLElement, dir: -1 | 1): boolean { if (!long(body)) return false; body.scrollBy({ top: dir * body.clientHeight * 0.7, behavior: 'smooth' }); return true; }

/** The card on the right: what there is to say, and the buttons under it. Left and right walk along the buttons, up and down read on, Back leads to the list */
export class Card {
  readonly el = h('div', 'pv-card'); readonly body = h('div', 'pv-body'); readonly buttons: Buttons;
  /** Something has just been done here. Until the marker is moved, the next OK in the list goes to the button and does not press it: a second press would buy something */ private done = false;
  /** `step`: OK in the list always goes to the buttons first, even to a single one */
  constructor(private sh: Pick<Shell, 'ctx' | 'changed'>, private step = false) { this.buttons = new Buttons(sh.ctx); this.el.append(this.body, this.buttons.el); /* then Back takes the question away, and not the page */ this.buttons.asked = () => { if (!this.live) { this.buttons.focus(true); this.hint(); sh.changed(); } }; }
  get live(): boolean { return this.buttons.live; }
  get long(): boolean { return long(this.body); }
  /** a hand that has moved knows where it is */ calm(): void { this.done = false; this.hint(); }
  /** OK in the list presses the button from there. Never one that asks once more: a car is bought, sold or given up on a button that has lit up first */
  private get direct(): boolean { return this.buttons.count === 1 && !this.buttons.asks && !this.step && !this.done && !this.long; }
  /** and that can be seen on the button */ private hint(): void { toggle(this.el, 'direct', this.direct && !this.buttons.dead && !this.live); }
  fill(c?: Sheet): void { this.buttons.focus(false); toggle(this.el, 'long', false); clear(this.body); toggle(this.el, 'empty', !c); if (c) add(this.body, c.body); this.buttons.set(c?.buttons); this.body.scrollTop = 0; toggle(this.el, 'long', this.long); this.hint(); }
  go(on: boolean): void { this.buttons.focus(on); this.hint(); this.sh.ctx.host.sound(on ? 'move' : 'back'); this.sh.changed(); }
  /** OK in the list. A single button is pressed from there, unless there is more to read first */
  into(): boolean {
    if (!this.buttons.count && !this.long) return false;
    if (this.direct) { this.done = this.buttons.press(); this.hint(); } else this.go(true); return true;
  }
  nav(input: NavInput): boolean {
    if (input === 'back') { this.go(false); return true; }
    if ((input === 'up' || input === 'down') && leaf(this.body, input === 'up' ? -1 : 1)) return true;
    if (input === 'ok') { this.done = this.buttons.press(); this.hint(); this.sh.changed(); return true; }
    const did = this.buttons.nav(input); this.sh.changed(); return did;
  }
  /** what OK does in the list, as far as this card has a say */
  says(): string | false { const { count, dead } = this.buttons; return count > 1 || (count && (this.step || this.done || this.buttons.asks)) ? 'What to do' : this.long ? 'Read on' : count === 1 && !dead && 'Do it'; }
  prompts(): PromptDef[] { return foot({ up: this.long && 'Read on', left: this.buttons.count > 1 && 'Choose', ok: this.buttons.count > 0 && !this.buttons.dead && 'Do it', back: 'List' }); }
}

/** a list on the left, and beside it a card about the row that is chosen */
export abstract class Split implements Page {
  readonly el: HTMLElement; protected rows: Rows; protected card: Card;
  constructor(protected sh: Shell, cls = '', step = false) {
    this.card = new Card(sh, step); this.rows = new Rows(sh.ctx, { focus: l => { this.chosen(l); this.card.fill(l.card?.()); sh.changed(); }, ok: l => this.into(l) }); this.el = h('div', 'pv-page pv-split ' + cls, this.rows.el, this.card.el);
  }
  protected abstract lines(): Row[];
  /** another row has the marker, just before its card is written */ protected chosen(_: Line): void {}
  protected redraw(): void { this.rows.set(this.lines()); this.sh.changed(); }
  get deep(): boolean { return this.card.live; }
  protected into(l: Line): void { if (this.card.into()) return; if (l.ok) { this.sh.ctx.host.sound('select'); l.ok(); } else if (l.turn) this.rows.turn(1); }
  enter(row?: string): void { this.card.calm(); this.redraw(); this.rows.at(row); }
  nav(input: NavInput): boolean { if (this.deep) return this.card.nav(input); if (input !== 'ok') this.card.calm(); return this.rows.nav(input); }
  prompts(): PromptDef[] { const l = this.rows.line; return this.deep ? this.card.prompts() : foot({ up: 'Move', left: !!l?.turn && 'Change', ok: this.card.says() || (!!l?.ok && 'Go') }); }
}

/** a name and a figure, in two columns; `then`: what it would become */
export interface Fact { k: string; v: string; then?: string; better?: boolean; worse?: boolean }
export const facts = (list: (Fact | null | false)[]): HTMLElement => h('dl', 'pv-facts', ...list.flatMap(f => (f ? [h('dt', f.then === f.v ? 'same' : '', f.k), h('dd', f.then === f.v ? 'same' : f.worse ? 'worse' : '', f.v, f.then !== undefined && f.then !== f.v ? h('span', f.better === false ? 'worse' : 'better', '  \u2192  ' + f.then) : null)] : [])));
/** what the career has cost and brought so far, by purpose */
export const accounts = (book: Privateer): HTMLElement => { const sums = (p: keyof typeof book.sums) => signed(book.sums[p] ?? 0); return facts([{ k: 'Prizes', v: sums('prizes') }, { k: 'Mr Frost\u2019s wages', v: sums('wages') }, { k: 'Cars, bought and sold', v: sums('cars') }, { k: 'Parts', v: sums('parts') }, { k: 'Mending', v: sums('mending') }, { k: 'Entries and examiners', v: sums('fees') }, { k: 'In the tin', v: pounds(book.money) }]); };
export const title = (big: string, small?: string): HTMLElement => h('div', 'pv-title', h('b', '', big), small ? h('small', '', small) : null);
export const say = (text: string, cls = ''): HTMLElement => h('p', cls, text);
/** little boxes, so many of them full */
export const pips = (full: number, all: number): HTMLElement => h('span', 'pv-pips', ...Array.from({ length: all }, (_, i) => h('i', i < full ? 'on' : '')));
/** with distinction */
export const star = (): SVGSVGElement => s('svg', { class: 'foc-ico', viewBox: '0 0 100 100', 'aria-hidden': 'true' }, s('path', { fill: 'currentColor', d: 'M50 6L62 38L96 39L69 60L79 93L50 73L21 93L31 60L4 39L38 38Z' }));
export const tick = (ok: boolean): HTMLElement => h('span', 'pv-tick' + (ok ? ' yes' : ' no'), icon(ok ? 'check' : 'dot'));
