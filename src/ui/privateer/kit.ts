/** What the privateer's pages are made of: rows with a card beside them, buttons that ask once more before anything dear, and the figures. */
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
export interface Shell { ctx: Ctx; book: Privateer; /** another page, and the row somebody has come for */ go(tab: Tab, row?: string): void; /** the start line, for this */ line(kind: Kind, id: string): void; /** something has been bought, sold or mended: money and prompts again */ changed(): void; /** this car stands behind the page */ show(m: Motor | null): void; /** all of it from the beginning */ renew(): void }
export interface Page { readonly el: HTMLElement; enter(row?: string): void; nav(input: NavInput): boolean; prompts(): PromptDef[]; /** one step inside: Back leads out of that first */ readonly deep?: boolean }

export const pounds = (n: number): string => `${n < 0 ? '\u2212' : ''}\u00a3${Math.abs(Math.round(n)).toLocaleString('en-GB')}`;
export const signed = (n: number): string => (n > 0 ? '+' : '') + pounds(n);
export const many = (n: number, one: string, more = one + 's'): string => `${n === 0 ? 'no' : n === 1 ? 'one' : n < 10 ? ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n - 2] : n} ${n === 1 ? one : more}`;
/** what opens the class above this one */
export const finished = (below: Class): string => { const { name } = levelFor(below).rally; return many(SIGNATURES, `finished ${name}`, `finished ${name.replace(/y$/, 'ie')}s`); };
/** 'one, two and three' */
export const listed = (all: readonly string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
export const capital = (t: string): string => t.slice(0, 1).toUpperCase() + t.slice(1);
/** what is under the wheels there */
export const groundOf = (r: StageSpec): string => ({ gravel: 'gravel', road: 'tarmac', snow: 'snow' })[suits(r).tyres];
export const roadLine = (r: StageSpec, units: 'mph' | 'kmh'): string => `${distance(r.length, units)} of ${groundOf(r)}, ${LOOK_NAME[r.look].toLowerCase()}`;
export { placeWord };

export interface Line {
  id: string; k: Child; /** small, under or beside it */ note?: string; v?: Child; cls?: string;
  /** left and right change it */ turn?: (dir: -1 | 1) => void;
  /** what the card shows */ card?: () => { body: Child[]; buttons?: Press[] };
  /** pressed, when there is no card with buttons */ ok?: () => void;
}
export type Row = Line | { head: string; right?: string };
const isLine = (r: Row): r is Line => 'id' in r;

/** A list that scrolls. With a mouse a row is clicked, not only passed over: on the way to the card nobody loses it */
export class Rows {
  readonly el = h('div', 'pv-rows');
  private lines: Line[] = []; private els: HTMLElement[] = []; index = 0;
  /** `hover`: rows that lead somewhere follow the mouse, as in the main menu */
  constructor(private ctx: Ctx, private on: { focus?: (l: Line) => void; ok: (l: Line) => void }, private hover = false) {}
  set(rows: Row[]): void {
    const was = this.lines[this.index]?.id, at = this.index, scroll = this.el.scrollTop; clear(this.el); this.lines = []; this.els = [];
    for (const r of rows) {
      if (!isLine(r)) { this.el.appendChild(h('div', 'pv-head', h('span', '', r.head), r.right ? h('b', '', r.right) : null)); continue; }
      const i = this.lines.length, chev = (dir: -1 | 1) => { const b = h('button', 'chev', icon(dir < 0 ? 'left' : 'right')); b.type = 'button'; b.addEventListener('click', e => { e.stopPropagation(); this.focus(i, false); ctx.host.sound('move'); r.turn!(dir); }); return b; }, { ctx } = this;
      const el = h('div', `pv-row ${r.cls ?? ''}`, h('div', 'k', r.k, r.note ? h('small', '', r.note) : null), h('div', 'v', r.turn ? chev(-1) : null, r.v ?? null, r.turn ? chev(1) : null));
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
    const el = this.els[i]!, box = this.el, top = el.offsetTop, room = box.clientHeight; if (i === 0) box.scrollTop = 0; else if (top < box.scrollTop + el.offsetHeight) box.scrollTop = Math.max(0, top - el.offsetHeight); else if (top + el.offsetHeight * 2 > box.scrollTop + room) box.scrollTop = top + el.offsetHeight * 2 - room;
    this.on.focus?.(this.lines[i]!);
  }
  nav(input: NavInput): boolean {
    const l = this.line; if (input === 'up') this.focus(this.index - 1); else if (input === 'down') this.focus(this.index + 1);
    else if ((input === 'left' || input === 'right') && l?.turn) { this.ctx.host.sound('move'); l.turn(input === 'left' ? -1 : 1); } else if (input === 'ok' && l) this.on.ok(l); else return false; return true;
  }
}

export interface Press { label: string; act: () => void; /** asked before it is done */ sure?: string; /** grey, with the reason in the label */ off?: boolean; /** minutes it takes */ plan?: number; cls?: string }
export class Buttons {
  readonly el = h('div', 'pv-buttons'); private items: Press[] = []; private els: HTMLButtonElement[] = []; private index = 0; private armed = -1; live = false;
  /** the button that would be pressed now */ on: ((b: Press | undefined) => void) | null = null;
  constructor(private ctx: Ctx) {}
  get count(): number { return this.items.length; }
  /** nothing would happen if it were pressed now */ get dead(): boolean { return !!this.items[this.index]?.off; }
  set(items: Press[] = []): void { clear(this.el); this.items = items; this.armed = -1; this.index = Math.max(0, items.findIndex(b => !b.off)); this.els = items.map((b, i) => { const el = h('button', 'pv-press' + (b.off ? ' off' : '') + (b.cls ? ' ' + b.cls : ''), b.label); el.type = 'button'; el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.on?.(b); }); el.addEventListener('click', e => { e.stopPropagation(); if (this.index !== i) { this.calm(); this.index = i; } this.press(); }); this.el.appendChild(el); return el; }); this.draw(); }
  focus(on: boolean): void { this.live = on; if (!on) this.calm(); this.draw(); }
  private calm(): void { if (this.armed >= 0) { this.els[this.armed]!.textContent = this.items[this.armed]!.label; toggle(this.els[this.armed]!, 'armed', false); this.armed = -1; } }
  private draw(): void { this.els.forEach((e, i) => toggle(e, 'is-focus', this.live && i === this.index)); this.on?.(this.items[this.index]); }
  press(): void {
    const b = this.items[this.index]; if (!b) return; if (b.off) { this.ctx.host.sound('back'); return; }
    if (b.sure && this.armed !== this.index) { this.calm(); this.armed = this.index; this.els[this.index]!.textContent = b.sure; toggle(this.els[this.index]!, 'armed', true); this.ctx.host.sound('move'); return; }
    this.ctx.host.sound('select'); this.armed = -1; b.act();
  }
  nav(input: NavInput): boolean {
    const n = this.items.length, dir = input === 'left' || input === 'up' ? -1 : input === 'right' || input === 'down' ? 1 : 0;
    if (dir) { this.calm(); this.index = (this.index + dir + n) % n; this.ctx.host.sound('move'); this.draw(); } else if (input === 'ok') this.press(); else return false; return true;
  }
}

/** a card with more to say than there is room for: how it is read without a mouse */
export const long = (body: HTMLElement): boolean => body.scrollHeight > body.clientHeight + 6;
export function leaf(body: HTMLElement, dir: -1 | 1): boolean { if (!long(body)) return false; body.scrollBy({ top: dir * body.clientHeight * 0.7, behavior: 'smooth' }); return true; }
export const READ: PromptDef = { nav: 'up', label: 'Read on', only: 'keys' };

/** a list on the left, and beside it a card about the row that is chosen, with buttons */
export abstract class Split implements Page {
  readonly el: HTMLElement; protected rows: Rows; protected card = h('div', 'pv-card'); protected body = h('div', 'pv-body'); protected buttons: Buttons;
  constructor(protected sh: Shell, cls = '') {
    this.buttons = new Buttons(sh.ctx); this.card.append(this.body, this.buttons.el);
    this.rows = new Rows(sh.ctx, { focus: l => { this.buttons.focus(false); this.fill(l); sh.changed(); }, ok: l => this.into(l) }); this.el = h('div', 'pv-page pv-split ' + cls, this.rows.el, this.card);
  }
  protected abstract lines(): Row[];
  protected redraw(): void { const live = this.buttons.live, was = this.rows.line?.id; this.rows.set(this.lines()); /* never on the button of another row: a second press would buy something */ if (live && this.buttons.count > 1 && this.rows.line?.id === was) this.buttons.focus(true); this.sh.changed(); }
  protected fill(l: Line): void { const c = l.card?.(); clear(this.body); toggle(this.card, 'empty', !c); if (c) add(this.body, c.body); this.buttons.set(c?.buttons); this.body.scrollTop = 0; toggle(this.card, 'long', long(this.body)); }
  get deep(): boolean { return this.buttons.live; }
  private into(l: Line): void { if (this.buttons.count === 1) this.buttons.press(); else if (this.buttons.count) { this.buttons.focus(true); this.sh.ctx.host.sound('move'); this.sh.changed(); } else if (l.ok) { this.sh.ctx.host.sound('select'); l.ok(); } }
  enter(row?: string): void { this.buttons.focus(false); this.redraw(); this.rows.at(row); }
  nav(input: NavInput): boolean {
    if (this.buttons.live) { if (input === 'back') { this.sh.ctx.host.sound('back'); this.buttons.focus(false); this.sh.changed(); return true; } if (input === 'up' || input === 'down') { if (leaf(this.body, input === 'up' ? -1 : 1)) return true; this.buttons.focus(false); return this.rows.nav(input); } const done = this.buttons.nav(input); this.sh.changed(); return done; }
    if ((input === 'left' || input === 'right') && !this.rows.line?.turn && leaf(this.body, input === 'left' ? -1 : 1)) return true; return this.rows.nav(input);
  }
  prompts(): PromptDef[] {
    const l = this.rows.line; if (this.buttons.live) return [...(this.buttons.dead ? [] : [{ nav: 'ok', label: 'Do it', only: 'keys' } as const]), { nav: 'left', label: 'Choose' }, ...(long(this.body) ? [READ] : []), { nav: 'back', label: 'Back', only: 'keys' }];
    return [...(this.buttons.count > 1 || (this.buttons.count ? !this.buttons.dead : l?.ok) ? [{ nav: 'ok', label: this.buttons.count > 1 ? 'What to do' : 'Do it', only: 'keys' } as const] : []), ...(l?.turn ? [{ nav: 'left', label: 'Change' } as const] : long(this.body) ? [{ ...READ, nav: 'left' } as const] : [])];
  }
}

/** a name and a figure, in two columns; `then`: what it would become */
export interface Fact { k: string; v: string; then?: string; better?: boolean; worse?: boolean }
export const facts = (list: (Fact | null | false)[]): HTMLElement => h('dl', 'pv-facts', ...list.flatMap(f => (f ? [h('dt', f.then === f.v ? 'same' : '', f.k), h('dd', f.then === f.v ? 'same' : f.worse ? 'worse' : '', f.v, f.then !== undefined && f.then !== f.v ? h('span', f.better === false ? 'worse' : 'better', '  \u2192  ' + f.then) : null)] : [])));
export const title = (big: string, small?: string): HTMLElement => h('div', 'pv-title', h('b', '', big), small ? h('small', '', small) : null);
export const say = (text: string, cls = ''): HTMLElement => h('p', cls, text);
/** little boxes, so many of them full */
export const pips = (full: number, all: number): HTMLElement => h('span', 'pv-pips', ...Array.from({ length: all }, (_, i) => h('i', i < full ? 'on' : '')));
/** with distinction */
export const star = (): SVGSVGElement => s('svg', { class: 'foc-ico', viewBox: '0 0 100 100', 'aria-hidden': 'true' }, s('path', { fill: 'currentColor', d: 'M50 6L62 38L96 39L69 60L79 93L50 73L21 93L31 60L4 39L38 38Z' }));
export const tick = (ok: boolean): HTMLElement => h('span', 'pv-tick' + (ok ? ' yes' : ' no'), icon(ok ? 'check' : 'dot'));
